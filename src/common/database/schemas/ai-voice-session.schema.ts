import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';
import { AIVoiceStatus } from '@astroapp/shared';

@Schema({ timestamps: true })
export class AIVoiceSession extends Document {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true, index: true })
  userId: string;

  @Prop({ required: true })
  babaPersona: string;

  @Prop({
    required: true,
    enum: Object.values(AIVoiceStatus),
    default: AIVoiceStatus.PENDING,
  })
  status: AIVoiceStatus;

  @Prop({ default: 0 })
  durationSeconds: number;

  @Prop({ default: 0 })
  totalCost: number;

  @Prop({ type: Date, default: Date.now })
  lastBillingAt: Date;

  @Prop({
    type: [
      {
        role: { type: String, enum: ['user', 'assistant'], required: true },
        text: { type: String, required: true },
        audioUrl: { type: String },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    default: [],
  })
  transcript: Array<{
    role: 'user' | 'assistant';
    text: string;
    audioUrl?: string;
    timestamp: Date;
  }>;

  @Prop()
  openaiSessionId: string;

  createdAt: Date;
  updatedAt: Date;
}

export const AIVoiceSessionSchema = SchemaFactory.createForClass(AIVoiceSession);
