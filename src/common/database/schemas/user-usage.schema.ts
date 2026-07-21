import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

@Schema({ timestamps: true })
export class UserUsage extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  userId: Types.ObjectId;

  @Prop({ type: Number, default: 0 })
  freeMinutesUsed: number;

  @Prop({ type: Number, default: 5 })
  freeMinutesLimit: number;

  @Prop({ type: Number, default: 0 })
  freeChatsUsed: number;

  @Prop({ type: Number, default: 5 })
  freeChatsLimit: number;

  @Prop({ type: Number, default: 1 })
  freeAudioSessionsLimit: number;

  @Prop({ type: Number, default: 0 })
  freeAudioSessionsUsed: number;

  @Prop({ type: Boolean, default: false })
  hasRechargedOnce: boolean;

  @Prop({ type: Date })
  firstRechargeAt?: Date;
}

export const UserUsageSchema = SchemaFactory.createForClass(UserUsage);
// Note: userId unique index is already created via @Prop({ unique: true })
