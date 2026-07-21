import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../../common/redis/redis.service';

export type OtpSendResult = {
  provider: 'msg91' | 'twilio';
  referenceId?: string;
  otp?: string;
};

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly redis: RedisService,
  ) {}

  async storeOtp(phone: string, otp: string, ttl = 300): Promise<void> {
    await this.redis.set(`otp:${phone}`, otp, ttl);
  }

  async getOtp(phone: string): Promise<string | null> {
    return await this.redis.get(`otp:${phone}`);
  }

  async deleteOtp(phone: string): Promise<void> {
    await this.redis.del(`otp:${phone}`);
  }

  async generateAndSend(phone: string): Promise<OtpSendResult> {
    let provider = this.config.get<'msg91' | 'twilio'>('OTP_PROVIDER', 'msg91');
    if (provider !== 'msg91' && provider !== 'twilio') {
      provider = 'msg91';
    }

    const bypass = this.config.get('BYPASS') === 'true';

    if (bypass) {
      const otp = '1234';
      console.log(`[BYPASS] OTP for ${phone}: ${otp}`);
      await this.storeOtp(phone, otp, 300);
      return { provider, otp };
    }

    // Cooldown check (30 seconds)
    const cooldownKey = `otp:cooldown:${phone}`;
    const hasCooldown = await this.redis.exists(cooldownKey);
    if (hasCooldown) {
      throw new BadRequestException('Please wait 30 seconds before requesting another OTP.');
    }

    // Rate limiting (5 sends per hour)
    const sendsKey = `otp:sends:${phone}`;
    const sendsCount = parseInt((await this.redis.get(sendsKey)) || '0', 10);
    if (sendsCount >= 5) {
      throw new BadRequestException('Maximum 5 OTP requests per hour exceeded.');
    }

    const isDev =
      this.config.get('NODE_ENV') === 'development' || this.config.get('APP_ENV') === 'development';
    const otp = Math.floor(1000 + Math.random() * 9000).toString();

    if (isDev) {
      console.log(`[DEV] OTP for ${phone}: ${otp}`);
      await this.storeOtp(phone, otp, 300);
      // Set cooldown and increment sends
      await this.redis.set(cooldownKey, 'true', 30);
      const nextSends = await this.redis.incr(sendsKey);
      if (nextSends === 1) {
        await this.redis.expire(sendsKey, 3600);
      }
      return { provider, otp };
    }

    let referenceId: string | undefined;

    if (provider === 'msg91') {
      throw new BadRequestException('MSG91 Widget flow is handled on the client side.');
    } else {
      // Twilio Flow (sends the generated OTP)
      await this.storeOtp(phone, otp, 300);
      referenceId = await this.sendViaTwilio(phone, otp);
    }

    // Set cooldown and increment sends after successful API send
    await this.redis.set(cooldownKey, 'true', 30);
    const nextSends = await this.redis.incr(sendsKey);
    if (nextSends === 1) {
      await this.redis.expire(sendsKey, 3600);
    }

    return {
      provider,
      referenceId,
    };
  }

  async verifyOtp(phone: string, otp: string): Promise<boolean> {
    const bypass = this.config.get('BYPASS') === 'true';
    if (bypass) {
      const isValid = otp === '1234';
      if (isValid) {
        await this.deleteOtp(phone);
        await this.redis.del(`otp:attempts:${phone}`);
      }
      return isValid;
    }

    // Verification attempts rate limiting (max 5 verification attempts)
    const attemptsKey = `otp:attempts:${phone}`;
    const attemptsCount = parseInt((await this.redis.get(attemptsKey)) || '0', 10);
    if (attemptsCount >= 5) {
      throw new BadRequestException('Too many verification attempts. Please request a new OTP.');
    }

    // Increment attempts
    const nextAttempts = await this.redis.incr(attemptsKey);
    if (nextAttempts === 1) {
      await this.redis.expire(attemptsKey, 300);
    }

    let provider = this.config.get<'msg91' | 'twilio'>('OTP_PROVIDER', 'msg91');
    if (provider !== 'msg91' && provider !== 'twilio') {
      provider = 'msg91';
    }

    const isDev =
      this.config.get('NODE_ENV') === 'development' || this.config.get('APP_ENV') === 'development';

    let isValid = false;

    if (isDev) {
      const storedOtp = await this.getOtp(phone);
      isValid = storedOtp !== null && otp === storedOtp;
    } else if (provider === 'msg91') {
      throw new BadRequestException('MSG91 Widget flow is handled on the client side.');
    } else {
      const storedOtp = await this.getOtp(phone);
      isValid = storedOtp !== null && otp === storedOtp;
    }

    if (isValid) {
      await this.deleteOtp(phone);
      await this.redis.del(attemptsKey);
      return true;
    }

    return false;
  }

  async verifyMsg91AccessToken(accessToken: string): Promise<string> {
    const authKey = this.config.get('MSG91_AUTH_KEY');
    if (!authKey) {
      throw new Error('MSG91 Auth Key is required.');
    }

    const endpoints = [
      {
        url: 'https://api.msg91.com/api/v5/widget/verifyAccessToken',
        useHeader: true,
        bodyBuilder: (token: string) => ({ 'access-token': token }),
      },
      {
        url: 'https://control.msg91.com/api/v5/widget/verifyAccessToken',
        useHeader: false,
        bodyBuilder: (token: string) => ({ authkey: authKey, 'access-token': token }),
      },
    ];

    let lastError: any = null;

    for (let i = 0; i < endpoints.length; i++) {
      const endpoint = endpoints[i];
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        };
        if (endpoint.useHeader) {
          headers['authkey'] = authKey;
        }

        const response = await fetch(endpoint.url, {
          method: 'POST',
          headers,
          body: JSON.stringify(endpoint.bodyBuilder(accessToken)),
        });

        const responseText = await response.text().catch(() => '');

        // Check if IP is not whitelisted (MSG91 uses HTTP status 418 or returns error message)
        const isIpNotWhitelisted =
          response.status === 418 ||
          responseText.toLowerCase().includes('ip not whitelisted') ||
          responseText.toLowerCase().includes('ip_not_whitelisted');

        if (isIpNotWhitelisted) {
          this.logger.error(
            `MSG91 API error: Server IP address is not whitelisted. Status: ${response.status}. Response: ${responseText}`,
          );
          throw new BadRequestException(
            `MSG91 Token Verification failed: Server IP address is not whitelisted in the MSG91 console. Please whitelist this server's IP.`,
          );
        }

        let data: any = null;
        try {
          data = JSON.parse(responseText);
        } catch {
          data = { message: responseText || 'Empty or invalid JSON response' };
        }

        const isSuccess =
          data.type === 'success' || data.status === 'success' || (data.data && data.data.verified);
        if (response.ok && isSuccess) {
          let phone = null;
          if (data.data && data.data.identifier) {
            phone = data.data.identifier;
          } else if (data.data && data.data.mobile) {
            phone = data.data.mobile;
          } else if (data.message && typeof data.message === 'string' && data.message.length > 5) {
            const lowerMessage = data.message.toLowerCase();
            if (
              !lowerMessage.includes('success') &&
              !lowerMessage.includes('verified') &&
              !lowerMessage.includes('token')
            ) {
              phone = data.message;
            }
          }

          if (phone) {
            return phone.startsWith('+') ? phone : `+${phone}`;
          }
          throw new BadRequestException('Phone number not found in verified token data.');
        } else {
          lastError = data.message || JSON.stringify(data) || responseText;
        }
      } catch (err: any) {
        if (err instanceof BadRequestException) {
          throw err;
        }
        lastError = err?.message || String(err);
      }
    }

    const friendlyError =
      typeof lastError === 'string' &&
      (lastError === 'server message' || lastError.toLowerCase().includes('server message'))
        ? 'Invalid or expired OTP'
        : lastError;
    throw new BadRequestException(`MSG91 Token Verification failed: ${friendlyError}`);
  }

  private async sendViaTwilio(phone: string, otp: string): Promise<string> {
    const accountSid = this.config.get('TWILIO_ACCOUNT_SID');
    const authToken = this.config.get('TWILIO_AUTH_TOKEN');
    const fromNumber = this.config.get('TWILIO_PHONE_NUMBER');

    if (!accountSid || !authToken || !fromNumber) {
      throw new Error('Twilio credentials and from number are required.');
    }

    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
        },
        body: new URLSearchParams({
          To: phone,
          From: fromNumber,
          Body: `Your Vyaasa App verification code is: ${otp}. Valid for 5 minutes.`,
        }),
      },
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new BadRequestException(
        `Twilio error: ${response.statusText} - ${JSON.stringify(data)}`,
      );
    }

    return data.sid || '';
  }
}
