import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User } from '../../common/database/schemas/user.schema';
import { Wallet } from '../../common/database/schemas/wallet.schema';
import { RedisService } from '../../common/redis/redis.service';
import { OtpService } from './otp.service';
import { AuthProvider } from '../../common/database/enums/user.enum';
import { UsageService } from '../usage/usage.service';
import { ReferralService } from '../referral/referral.service';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private userModel: Model<User>,
    @InjectModel(Wallet.name) private walletModel: Model<Wallet>,
    private jwt: JwtService,
    private config: ConfigService,
    private redis: RedisService,
    private otpService: OtpService,
    private usageService: UsageService,
    private referralService: ReferralService,
  ) {}

  async sendOtp(phone: string) {
    const result = await this.otpService.generateAndSend(phone);
    return {
      success: true,
      message: 'OTP sent successfully',
      ...result,
    };
  }

  async verifyOtp(phone: string, otp: string) {
    const isValid = await this.otpService.verifyOtp(phone, otp);
    if (!isValid) {
      throw new UnauthorizedException('Invalid or expired OTP');
    }

    let user = await this.userModel.findOne({ phone }).exec();
    const isNewUser = !user;

    if (!user) {
      user = await this.userModel.create({
        phone,
        authProvider: AuthProvider.PHONE,
      });

      // Create wallet for new user
      await this.walletModel.create({
        userId: user._id.toString(),
        balance: 0,
        transactions: [],
      });

      // Create usage record and referral code for new user
      await this.usageService.createUsage(user._id.toString());
      await this.referralService.generateReferralCode(user._id.toString());
    }

    const userId = user._id.toString();
    const tokens = await this.generateTokens(userId, user.role);
    await this.redis.set(`refresh:${userId}`, tokens.refreshToken, 7 * 24 * 60 * 60);

    return {
      success: true,
      data: { user, tokens, isNewUser },
    };
  }

  private async registerOrLoginMsg91(phone: string) {
    let user = await this.userModel.findOne({ phone }).exec();
    const isNewUser = !user;

    if (!user) {
      user = await this.userModel.create({
        phone,
        authProvider: AuthProvider.PHONE,
      });

      // Create wallet for new user
      await this.walletModel.create({
        userId: user._id.toString(),
        balance: 0,
        transactions: [],
      });

      // Create usage record and referral code for new user
      await this.usageService.createUsage(user._id.toString());
      await this.referralService.generateReferralCode(user._id.toString());
    }

    const userId = user._id.toString();
    const tokens = await this.generateTokens(userId, user.role);
    await this.redis.set(`refresh:${userId}`, tokens.refreshToken, 7 * 24 * 60 * 60);

    return {
      success: true,
      data: { user, tokens, isNewUser },
    };
  }

  async verifyMsg91AccessToken(accessToken: string) {
    const phone = await this.otpService.verifyMsg91AccessToken(accessToken);
    return this.registerOrLoginMsg91(phone);
  }

  async refreshToken(refreshToken: string) {
    try {
      const payload = this.jwt.verify(refreshToken, {
        secret: this.config.get('JWT_REFRESH_SECRET'),
      });

      const storedToken = await this.redis.get(`refresh:${payload.sub}`);
      if (storedToken !== refreshToken) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      const user = await this.userModel.findById(payload.sub).exec();
      if (!user || !user.isActive) {
        throw new UnauthorizedException('User not found or inactive');
      }

      const userId = user._id.toString();
      const tokens = await this.generateTokens(userId, user.role);
      await this.redis.set(`refresh:${userId}`, tokens.refreshToken, 7 * 24 * 60 * 60);

      return { success: true, data: { tokens } };
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async socialLogin(idToken: string, provider: 'GOOGLE' | 'APPLE') {
    // In production, verify the Firebase ID token
    // const decodedToken = await admin.auth().verifyIdToken(idToken);
    // For now, we'll use a placeholder
    const decodedToken = { uid: idToken, email: '', name: '' } as any;

    let user = await this.userModel.findOne({ firebaseUid: decodedToken.uid }).exec();

    const isNewUser = !user;

    if (!user) {
      user = await this.userModel.create({
        firebaseUid: decodedToken.uid,
        email: decodedToken.email,
        name: decodedToken.name || '',
        authProvider: provider as AuthProvider,
      });

      // Create wallet for new user
      await this.walletModel.create({
        userId: user._id.toString(),
        balance: 0,
        transactions: [],
      });

      // Create usage record and referral code for new user
      await this.usageService.createUsage(user._id.toString());
      await this.referralService.generateReferralCode(user._id.toString());
    }

    const userId = user._id.toString();
    const tokens = await this.generateTokens(userId, user.role);
    await this.redis.set(`refresh:${userId}`, tokens.refreshToken, 7 * 24 * 60 * 60);

    return { success: true, data: { user, tokens, isNewUser } };
  }

  async logout(userId: string) {
    await this.redis.del(`refresh:${userId}`);
    return { success: true, message: 'Logged out successfully' };
  }

  private async generateTokens(userId: string, role: string) {
    const payload = { sub: userId, role };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(payload),
      this.jwt.signAsync(payload, {
        secret: this.config.get('JWT_REFRESH_SECRET'),
        expiresIn: this.config.get('JWT_REFRESH_EXPIRY', '7d'),
      }),
    ]);

    return { accessToken, refreshToken };
  }

  async getConfig() {
    const bypass = this.config.get('BYPASS') === 'true';
    const isDev =
      this.config.get('NODE_ENV') === 'development' || this.config.get('APP_ENV') === 'development';

    // Fall back to standard flow (non-MSG91) in bypass or dev modes to use local/console OTP logic
    const otpProvider =
      bypass || isDev ? 'twilio' : this.config.get<'msg91' | 'twilio'>('OTP_PROVIDER', 'msg91');

    return {
      success: true,
      data: {
        otpProvider,
        msg91WidgetId: this.config.get<string>('MSG91_WIDGET_ID'),
        msg91WidgetToken:
          this.config.get<string>('MSG91_FRONTEND_TOKEN') ||
          this.config.get<string>('MSG91_TOKEN_AUTH') ||
          this.config.get<string>('MSG91_AUTH_KEY'),
      },
    };
  }

  async validateUser(userId: string) {
    return this.userModel.findById(userId).exec();
  }
}
