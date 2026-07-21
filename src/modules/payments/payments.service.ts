import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as crypto from 'crypto';
import { Payment } from '../../common/database/schemas/payment.schema';
import { WalletService } from '../wallet/wallet.service';
import { ReferralService } from '../referral/referral.service';
import { RECHARGE_PACKS } from '@astroapp/shared';
import { TransactionType } from '../../common/database/enums/transaction.enum';

@Injectable()
export class PaymentsService {
  private _razorpay: any = null;
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private config: ConfigService,
    @InjectModel(Payment.name) private paymentModel: Model<Payment>,
    private wallet: WalletService,
    private referral: ReferralService,
  ) {}

  private get isPaymentBypassed(): boolean {
    const paymentBypass = this.config.get('PAYMENT_BYPASS');
    return (
      paymentBypass === 'true' ||
      (paymentBypass !== 'false' && this.config.get('BYPASS') === 'true')
    );
  }

  private get razorpay() {
    if (!this._razorpay) {
      const Razorpay = require('razorpay');
      this._razorpay = new Razorpay({
        key_id: this.config.get('RAZORPAY_KEY_ID', ''),
        key_secret: this.config.get('RAZORPAY_KEY_SECRET', ''),
      });
    }
    return this._razorpay;
  }

  async createOrder(userId: string, amount: number) {
    if (amount < 50 || amount > 50000) {
      throw new BadRequestException('Amount must be between ₹50 and ₹50,000');
    }

    const receipt = `rcpt_${userId.slice(-6)}_${Date.now()}`;

    if (this.isPaymentBypassed) {
      const fakeOrderId = `bypass_order_${Date.now()}`;
      await this.paymentModel.create({
        userId,
        amount,
        currency: 'INR',
        status: 'SUCCEEDED',
        razorpayOrderId: fakeOrderId,
        receipt,
      });
      const pack = RECHARGE_PACKS.find((p) => Math.round(p.amount) === Math.round(amount));
      const bonus = pack ? pack.bonus : 0;
      const creditAmount = amount + bonus;
      const description =
        bonus > 0
          ? `Wallet recharge (bypass mode) (₹${amount} + ₹${bonus} Bonus)`
          : 'Wallet recharge (bypass mode)';
      await this.wallet.addBalance(userId, creditAmount, description, TransactionType.RECHARGE);
      await this.referral.checkAndRewardFirstRecharge(userId);
      this.logger.log(
        `[BYPASS] Payment skipped, balance added: ${creditAmount} (Bonus: ${bonus}) for user ${userId}`,
      );
      return {
        success: true,
        data: {
          orderId: fakeOrderId,
          amount: creditAmount,
          currency: 'INR',
          keyId: 'bypass_key',
          bypassed: true,
        },
      };
    }

    const order = await this.razorpay.orders.create({
      amount: Math.round(amount * 100), // Razorpay expects paise
      currency: 'INR',
      receipt,
      notes: { userId },
    });

    await this.paymentModel.create({
      userId,
      amount,
      currency: 'INR',
      status: 'PENDING',
      razorpayOrderId: order.id,
      receipt,
    });

    return {
      success: true,
      data: {
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        keyId: this.config.get('RAZORPAY_KEY_ID', ''),
      },
    };
  }

  async verifyPayment(
    userId: string,
    razorpayOrderId: string,
    razorpayPaymentId: string,
    razorpaySignature: string,
  ) {
    const payment = await this.paymentModel.findOne({ razorpayOrderId }).exec();
    if (!payment) throw new BadRequestException('Payment not found');

    // Idempotency: if already succeeded, return early
    if (payment.status === 'SUCCEEDED') {
      return { success: true, message: 'Payment already verified' };
    }

    // Verify signature
    const expectedSignature = crypto
      .createHmac('sha256', this.config.get('RAZORPAY_KEY_SECRET', ''))
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    if (expectedSignature !== razorpaySignature) {
      await this.paymentModel
        .findByIdAndUpdate(payment._id, {
          status: 'FAILED',
          failureReason: 'Invalid signature',
        })
        .exec();
      throw new BadRequestException('Invalid payment signature');
    }

    // Update payment record
    await this.paymentModel
      .findByIdAndUpdate(payment._id, {
        status: 'SUCCEEDED',
        razorpayPaymentId,
        razorpaySignature,
      })
      .exec();

    // Credit wallet with recharge packs bonus integration
    const pack = RECHARGE_PACKS.find((p) => Math.round(p.amount) === Math.round(payment.amount));
    const bonus = pack ? pack.bonus : 0;
    const creditAmount = payment.amount + bonus;
    const description =
      bonus > 0
        ? `Wallet recharge via Razorpay (₹${payment.amount} + ₹${bonus} Bonus)`
        : 'Wallet recharge via Razorpay';

    await this.wallet.addBalance(
      payment.userId.toString(),
      creditAmount,
      description,
      TransactionType.RECHARGE,
    );

    // Check for first recharge referral reward
    await this.referral.checkAndRewardFirstRecharge(payment.userId.toString());

    this.logger.log(
      `Payment verified: ${razorpayOrderId}, amount: ${payment.amount}, credited: ${creditAmount} (Bonus: ${bonus})`,
    );

    return { success: true, message: 'Payment verified successfully' };
  }

  async handleWebhook(body: any, signature: string, rawBody?: Buffer) {
    const webhookSecret = this.config.get('RAZORPAY_WEBHOOK_SECRET', '');

    const dataToVerify = rawBody ? rawBody.toString('utf8') : JSON.stringify(body);

    // Verify webhook signature
    const expectedSignature = crypto
      .createHmac('sha256', webhookSecret)
      .update(dataToVerify)
      .digest('hex');

    if (expectedSignature !== signature) {
      throw new BadRequestException('Invalid webhook signature');
    }

    const event = body.event;
    const payload = body.payload;

    switch (event) {
      case 'payment.captured': {
        const paymentEntity = payload.payment.entity;
        await this.handlePaymentCaptured(paymentEntity);
        break;
      }
      case 'payment.failed': {
        const paymentEntity = payload.payment.entity;
        await this.handlePaymentFailed(paymentEntity);
        break;
      }
      case 'refund.created': {
        const refundEntity = payload.refund.entity;
        await this.handleRefund(refundEntity);
        break;
      }
    }

    return { received: true };
  }

  private async handlePaymentCaptured(paymentEntity: any) {
    const orderId = paymentEntity.order_id;
    const payment = await this.paymentModel.findOne({ razorpayOrderId: orderId }).exec();
    if (!payment || payment.status === 'SUCCEEDED') return;

    await this.paymentModel
      .findByIdAndUpdate(payment._id, {
        status: 'SUCCEEDED',
        razorpayPaymentId: paymentEntity.id,
      })
      .exec();

    const pack = RECHARGE_PACKS.find((p) => Math.round(p.amount) === Math.round(payment.amount));
    const bonus = pack ? pack.bonus : 0;
    const creditAmount = payment.amount + bonus;
    const description =
      bonus > 0
        ? `Wallet recharge via Webhook (₹${payment.amount} + ₹${bonus} Bonus)`
        : 'Wallet recharge via Razorpay';

    await this.wallet.addBalance(
      payment.userId.toString(),
      creditAmount,
      description,
      TransactionType.RECHARGE,
    );
    await this.referral.checkAndRewardFirstRecharge(payment.userId.toString());
    this.logger.log(
      `Webhook: Payment captured for order ${orderId}, credited: ${creditAmount} (Bonus: ${bonus})`,
    );
  }

  private async handlePaymentFailed(paymentEntity: any) {
    const orderId = paymentEntity.order_id;
    await this.paymentModel
      .updateMany(
        { razorpayOrderId: orderId },
        { status: 'FAILED', failureReason: paymentEntity.error_description },
      )
      .exec();
    this.logger.warn(`Webhook: Payment failed for order ${orderId}`);
  }

  private async handleRefund(refundEntity: any) {
    const paymentId = refundEntity.payment_id;
    const payment = await this.paymentModel.findOne({ razorpayPaymentId: paymentId }).exec();
    if (!payment) return;

    if (payment.status === 'REFUNDED') return;

    await this.paymentModel.findByIdAndUpdate(payment._id, { status: 'REFUNDED' }).exec();
    const refundAmount = refundEntity.amount / 100; // Convert paise to rupees

    // Deduct the refunded amount from the user's wallet
    await this.wallet.deductBalance(
      payment.userId.toString(),
      refundAmount,
      `Refund reversal: payment ${paymentId} refunded`,
      TransactionType.REFUND,
    );
    this.logger.log(
      `Webhook: Refund processed for payment ${paymentId}, deducted: ${refundAmount}`,
    );
  }
}
