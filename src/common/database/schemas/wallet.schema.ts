import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { TransactionType, TransactionStatus } from '../enums';

// Embedded transaction subdocument
@Schema({ _id: true, timestamps: { createdAt: true, updatedAt: false } })
export class Transaction {
  @Prop({ type: String, enum: TransactionType, required: true })
  type: TransactionType;

  @Prop({ type: Number, required: true })
  amount: number;

  @Prop({ type: Number, required: true })
  balance: number; // Balance after transaction

  @Prop({ type: String, enum: TransactionStatus, default: TransactionStatus.COMPLETED })
  status: TransactionStatus;

  @Prop({ type: String, required: true })
  description: string;

  @Prop({ type: String })
  referenceId?: string;

  @Prop({ type: Date, default: Date.now })
  createdAt: Date;
}

const TransactionSchema = SchemaFactory.createForClass(Transaction);

@Schema({ timestamps: true })
export class Wallet extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  userId: Types.ObjectId;

  @Prop({ type: Number, default: 0 })
  balance: number;

  @Prop({ type: String, default: 'INR' })
  currency: string;

  @Prop({ type: [TransactionSchema], default: [] })
  transactions: Transaction[];
}

export const WalletSchema = SchemaFactory.createForClass(Wallet);

// Indexes
WalletSchema.index({ userId: 1 }, { unique: true });
WalletSchema.index({ 'transactions.type': 1 });
WalletSchema.index({ 'transactions.createdAt': -1 });
