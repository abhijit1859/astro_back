import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel, InjectConnection } from '@nestjs/mongoose';
import { Model, Connection, Types } from 'mongoose';
import { Wallet } from '../../common/database/schemas/wallet.schema';
import { TransactionType, TransactionStatus } from '../../common/database/enums/transaction.enum';

@Injectable()
export class WalletService {
  constructor(
    @InjectModel(Wallet.name) private walletModel: Model<Wallet>,
    @InjectConnection() private connection: Connection,
    private config: ConfigService,
  ) {}

  private get isPaymentBypassed(): boolean {
    const paymentBypass = this.config.get('PAYMENT_BYPASS');
    return (
      paymentBypass === 'true' ||
      (paymentBypass !== 'false' && this.config.get('BYPASS') === 'true')
    );
  }

  async getWallet(userId: string) {
    const wallet = await this.walletModel.findOne({ userId }).exec();
    if (!wallet) throw new NotFoundException('Wallet not found');
    return { success: true, data: wallet };
  }

  async getTransactions(userId: string, page = 1, limit = 20, type?: string) {
    const wallet = await this.walletModel.findOne({ userId }).exec();
    if (!wallet) throw new NotFoundException('Wallet not found');

    // Transactions are embedded in wallet document
    let transactions = wallet.transactions || [];

    // Filter by type if specified
    if (type) {
      transactions = transactions.filter((t) => t.type === type);
    }

    // Sort by createdAt desc
    transactions.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    // Paginate
    const total = transactions.length;
    const skip = (page - 1) * limit;
    const paginatedTransactions = transactions.slice(skip, skip + limit);

    return {
      success: true,
      data: paginatedTransactions,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async addBalance(
    userId: string,
    rawAmount: number,
    description: string,
    type: TransactionType = TransactionType.RECHARGE,
  ) {
    const roundAmount = (val: number): number => Math.round((val + Number.EPSILON) * 100) / 100;
    const amount = roundAmount(rawAmount);
    const session = await this.connection.startSession();

    try {
      const result = await session.withTransaction(async () => {
        let wallet = await this.walletModel.findOne({ userId }).session(session).exec();
        if (!wallet) {
          wallet = new this.walletModel({ userId, balance: 0, transactions: [] });
        }

        wallet.balance = roundAmount(wallet.balance + amount);
        wallet.transactions.push({
          _id: new Types.ObjectId(),
          type,
          amount,
          balance: wallet.balance,
          status: TransactionStatus.COMPLETED,
          description,
          createdAt: new Date(),
        } as any);

        await wallet.save({ session });
        return wallet;
      });

      return result;
    } finally {
      await session.endSession();
    }
  }

  async deductBalance(
    userId: string,
    rawAmount: number,
    description: string,
    type: TransactionType = TransactionType.CHAT_CHARGE,
  ) {
    const roundAmount = (val: number): number => Math.round((val + Number.EPSILON) * 100) / 100;
    const amount = roundAmount(rawAmount);
    const session = await this.connection.startSession();

    try {
      const result = await session.withTransaction(async () => {
        const wallet = await this.walletModel.findOne({ userId }).session(session).exec();
        const bypass = this.isPaymentBypassed;

        if (!wallet) {
          throw new BadRequestException('Wallet not found');
        }

        if (!bypass && wallet.balance < amount) {
          throw new BadRequestException('Insufficient balance');
        }

        wallet.balance = roundAmount(wallet.balance - amount);
        wallet.transactions.push({
          _id: new Types.ObjectId(),
          type,
          amount: -amount,
          balance: wallet.balance,
          status: TransactionStatus.COMPLETED,
          description,
          createdAt: new Date(),
        } as any);

        await wallet.save({ session });
        return wallet;
      });

      return result;
    } finally {
      await session.endSession();
    }
  }

  async checkMinBalance(userId: string, minAmount: number): Promise<boolean> {
    if (this.isPaymentBypassed) return true;
    const wallet = await this.walletModel.findOne({ userId }).exec();
    return !!wallet && wallet.balance >= minAmount;
  }
}
