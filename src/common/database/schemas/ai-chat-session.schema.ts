import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

// Embedded AI message subdocument
@Schema({ _id: false, timestamps: { createdAt: true, updatedAt: false } })
export class AIChatMessage {
  @Prop({ type: String, required: true })
  role: string; // 'user' | 'assistant' | 'system'

  @Prop({ type: String, required: true })
  content: string;

  @Prop({
    type: String,
    enum: ['TEXT', 'VOICE'],
    default: 'TEXT',
  })
  type: string;

  @Prop({ type: String })
  audioUrl?: string;

  @Prop({ type: String })
  cloudinaryPublicId?: string;

  @Prop({
    type: String,
  })
  transcription?: string;

  @Prop({ type: Date, default: Date.now })
  createdAt: Date;
}

const AIChatMessageSchema = SchemaFactory.createForClass(AIChatMessage);

@Schema({ timestamps: true })
export class AIChatSession extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({
    type: String,
    ref: 'Astrologer',
    default: null,
    nullable: true,
  })
  astrologerId?: string | null;

  @Prop({ type: String })
  astrologerName?: string;

  @Prop({ type: String, default: 'New Chat' })
  title: string;

  @Prop({ type: String })
  topic?: string;

  @Prop({ type: Number, default: 0 })
  messageCount: number;

  @Prop({ type: [AIChatMessageSchema], default: [] })
  messages: AIChatMessage[];
}

export const AIChatSessionSchema = SchemaFactory.createForClass(AIChatSession);

// Indexes
AIChatSessionSchema.index({
  userId: 1,
  astrologerId: 1,
});

AIChatSessionSchema.index({
  userId: 1,
  astrologerId: 1,
  updatedAt: -1,
});

AIChatSessionSchema.index({ createdAt: -1 });

// Enable virtuals in JSON
AIChatSessionSchema.set('toJSON', { virtuals: true });
AIChatSessionSchema.set('toObject', { virtuals: true });
