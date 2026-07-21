import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { RemedyCategory, ZodiacSign } from '../enums';

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class Remedy extends Document {
  @Prop({ type: String, required: true })
  name: string;

  @Prop({ type: String, enum: RemedyCategory, required: true })
  category: RemedyCategory;

  @Prop({ type: String })
  planet?: string;

  @Prop({ type: String, enum: ZodiacSign })
  zodiacSign?: ZodiacSign;

  @Prop({ type: String, required: true })
  description: string;

  @Prop({ type: String, required: true })
  howToUse: string;

  @Prop({ type: [String], default: [] })
  benefits: string[];

  @Prop({ type: String })
  imageUrl?: string;

  @Prop({ type: String })
  instructions?: string;
}

export const RemedySchema = SchemaFactory.createForClass(Remedy);

// Indexes
RemedySchema.index({ category: 1 });
RemedySchema.index({ planet: 1 });
RemedySchema.index({ zodiacSign: 1 });
