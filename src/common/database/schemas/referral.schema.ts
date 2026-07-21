import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

@Schema({ timestamps: true })
export class Referral extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  referrerId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  referredUserId: Types.ObjectId;

  @Prop({ type: String, required: true })
  referralCode: string;

  @Prop({ type: String, enum: ['REFERRAL_LOGIN', 'REFERRAL_BASE'], required: true })
  rewardType: string;

  @Prop({ type: Number, required: true })
  rewardAmount: number;

  @Prop({ type: String, enum: ['PENDING', 'COMPLETED', 'FAILED'], default: 'COMPLETED' })
  status: string;

  @Prop({ type: Date })
  completedAt?: Date;
}

export const ReferralSchema = SchemaFactory.createForClass(Referral);

// Indexes - compound unique prevents duplicate rewards
ReferralSchema.index({ referredUserId: 1, rewardType: 1 }, { unique: true });
ReferralSchema.index({ referrerId: 1 });
ReferralSchema.index({ referralCode: 1 });
