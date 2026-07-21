import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

@Schema({ timestamps: true })
export class PushToken extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: String, required: true })
  token: string;

  @Prop({ type: String, required: true })
  platform: string; // 'ios' | 'android' | 'web'

  @Prop({ type: String })
  deviceId?: string;

  @Prop({ type: Boolean, default: true })
  isActive: boolean;
}

export const PushTokenSchema = SchemaFactory.createForClass(PushToken);

// Indexes
PushTokenSchema.index({ userId: 1 });
PushTokenSchema.index({ token: 1 }, { unique: true });
PushTokenSchema.index({ deviceId: 1 });
