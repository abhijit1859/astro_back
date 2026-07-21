import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';
import { HoroscopePeriod, ZodiacSign } from '../enums';

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class Horoscope extends Document {
  @Prop({ type: String, enum: ZodiacSign, required: true })
  sign: ZodiacSign;

  @Prop({ type: String, enum: HoroscopePeriod, required: true })
  period: HoroscopePeriod;

  @Prop({ type: Date, required: true })
  date: Date;

  @Prop({ type: String, required: true })
  content: string;

  @Prop({ type: Number })
  luckyNumber?: number;

  @Prop({ type: String })
  luckyColor?: string;

  @Prop({ type: String })
  mood?: string;

  @Prop({ type: String, enum: ZodiacSign })
  compatibility?: ZodiacSign;

  @Prop({ type: Number })
  rating?: number;

  @Prop({ type: MongooseSchema.Types.Mixed })
  predictions?: any; // Additional predictions data
}

export const HoroscopeSchema = SchemaFactory.createForClass(Horoscope);

// Indexes
HoroscopeSchema.index({ sign: 1, period: 1, date: 1 }, { unique: true });
HoroscopeSchema.index({ sign: 1, period: 1 });
HoroscopeSchema.index({ date: -1 });
