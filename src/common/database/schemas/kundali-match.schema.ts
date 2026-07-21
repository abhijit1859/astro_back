import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types, Schema as MongooseSchema } from 'mongoose';

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class KundaliMatch extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Kundali', required: true })
  kundaliAId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Kundali', required: true })
  kundaliBId: Types.ObjectId;

  @Prop({ type: Number, required: true })
  totalScore: number;

  @Prop({ type: Number, default: 36 })
  maxScore: number;

  @Prop({ type: MongooseSchema.Types.Mixed, required: true })
  kootaScores: any; // Individual koota breakdowns

  @Prop({ type: MongooseSchema.Types.Mixed, required: true })
  manglikData: any; // Manglik compatibility details

  @Prop({ type: String })
  interpretation?: string;
}

export const KundaliMatchSchema = SchemaFactory.createForClass(KundaliMatch);

// Enable virtuals in JSON
KundaliMatchSchema.set('toJSON', { virtuals: true });
KundaliMatchSchema.set('toObject', { virtuals: true });

// Indexes
KundaliMatchSchema.index({ kundaliAId: 1 });
KundaliMatchSchema.index({ kundaliBId: 1 });
KundaliMatchSchema.index({ kundaliAId: 1, kundaliBId: 1 }, { unique: true });
