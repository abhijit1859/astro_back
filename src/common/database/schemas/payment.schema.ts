import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types, Schema as MongooseSchema } from 'mongoose';
import { PaymentStatus } from '../enums';

@Schema({ timestamps: true })
export class Payment extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: Number, required: true })
  amount: number;

  @Prop({ type: String, default: 'INR' })
  currency: string;

  @Prop({ type: String, enum: PaymentStatus, default: PaymentStatus.PENDING })
  status: PaymentStatus;

  @Prop({ type: String, unique: true, sparse: true })
  razorpayOrderId?: string;

  @Prop({ type: String, unique: true, sparse: true })
  razorpayPaymentId?: string;

  @Prop({ type: String })
  razorpaySignature?: string;

  @Prop({ type: String, unique: true, sparse: true })
  receipt?: string;

  @Prop({ type: MongooseSchema.Types.Mixed })
  metadata?: any;

  @Prop({ type: String })
  failureReason?: string;
}

export const PaymentSchema = SchemaFactory.createForClass(Payment);

// Indexes
PaymentSchema.index({ userId: 1 });
PaymentSchema.index({ status: 1 });
PaymentSchema.index({ razorpayOrderId: 1 }, { unique: true, sparse: true });
PaymentSchema.index({ razorpayPaymentId: 1 }, { unique: true, sparse: true });
PaymentSchema.index({ receipt: 1 }, { unique: true, sparse: true });
PaymentSchema.index({ createdAt: -1 });
