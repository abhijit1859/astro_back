import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types, Schema as MongooseSchema } from 'mongoose';

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class Kundali extends Document {
  @Prop({ type: Types.ObjectId, ref: 'BirthProfile' })
  birthProfileId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.Mixed, required: true })
  chartData: any; // Full planetary positions, houses, etc.

  @Prop({ type: MongooseSchema.Types.Mixed, required: true })
  dashas: any; // Vimshottari dasha tree

  @Prop({ type: MongooseSchema.Types.Mixed, required: true })
  yogas: any; // Detected yogas

  @Prop({ type: MongooseSchema.Types.Mixed, required: true })
  doshas: any; // Detected doshas

  @Prop({ type: MongooseSchema.Types.Mixed })
  ashtakavarga?: any; // Ashtakavarga data

  @Prop({ type: MongooseSchema.Types.Mixed })
  divisionalCharts?: any; // D1-D16 charts
}

export const KundaliSchema = SchemaFactory.createForClass(Kundali);

// Indexes
KundaliSchema.index({ userId: 1 });
KundaliSchema.index({ birthProfileId: 1 });

// Virtual for relationships
KundaliSchema.virtual('interpretations', {
  ref: 'InterpretationCache',
  localField: '_id',
  foreignField: 'kundaliId',
});

KundaliSchema.virtual('matchesA', {
  ref: 'KundaliMatch',
  localField: '_id',
  foreignField: 'kundaliAId',
});

KundaliSchema.virtual('matchesB', {
  ref: 'KundaliMatch',
  localField: '_id',
  foreignField: 'kundaliBId',
});

KundaliSchema.virtual('reports', {
  ref: 'Report',
  localField: '_id',
  foreignField: 'kundaliId',
});

// Enable virtuals in JSON
KundaliSchema.set('toJSON', { virtuals: true });
KundaliSchema.set('toObject', { virtuals: true });
