import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { ChatSessionStatus } from '../enums';

@Schema({ timestamps: true })
export class ChatSession extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Astrologer', required: true })
  astrologerId: Types.ObjectId;

  @Prop({ type: String, enum: ChatSessionStatus, default: ChatSessionStatus.PENDING })
  status: ChatSessionStatus;

  @Prop({ type: Date })
  startTime?: Date;

  @Prop({ type: Date })
  startedAt?: Date; // Alias for startTime

  @Prop({ type: Date })
  endTime?: Date;

  @Prop({ type: Date })
  endedAt?: Date; // Alias for endTime

  @Prop({ type: Number, default: 0 })
  duration: number; // in minutes

  @Prop({ type: Number, required: true })
  costPerMinute: number;

  @Prop({ type: Number })
  ratePerMinute?: number; // Alias for costPerMinute

  @Prop({ type: Number, default: 0 })
  totalCost: number;

  @Prop({ type: Number, min: 0, max: 5 })
  rating?: number;

  @Prop({ type: String })
  review?: string;

  @Prop({ type: Boolean, default: false })
  isFreeSession: boolean;
}

export const ChatSessionSchema = SchemaFactory.createForClass(ChatSession);

// Indexes
ChatSessionSchema.index({ userId: 1 });
ChatSessionSchema.index({ astrologerId: 1 });
ChatSessionSchema.index({ status: 1 });
ChatSessionSchema.index({ createdAt: -1 });

// Virtual for messages
ChatSessionSchema.virtual('messages', {
  ref: 'Message',
  localField: '_id',
  foreignField: 'sessionId',
});

// Enable virtuals in JSON
ChatSessionSchema.set('toJSON', { virtuals: true });
ChatSessionSchema.set('toObject', { virtuals: true });
