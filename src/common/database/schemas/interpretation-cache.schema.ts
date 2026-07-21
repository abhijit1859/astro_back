import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types, Schema as MongooseSchema } from 'mongoose';

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class InterpretationCache extends Document {
  @Prop({ type: Types.ObjectId, ref: 'Kundali', required: true })
  kundaliId: Types.ObjectId;

  @Prop({ type: String, required: true })
  category: string; // e.g., 'planet_in_sign', 'planet_in_house', 'yoga', etc.

  @Prop({ type: String, required: true })
  prompt: string;

  @Prop({ type: String, required: true })
  promptHash: string; // SHA256 hash for quick lookup

  @Prop({ type: String, required: true })
  interpretation: string;

  @Prop({ type: String })
  content?: string; // Alias for interpretation (for compatibility)

  @Prop({ type: String })
  cacheKey?: string; // Cache key for exact matching

  @Prop({ type: String })
  cacheType?: string; // Type of cache entry

  @Prop({ type: Number, default: 0 })
  hitCount?: number; // Cache hit counter

  @Prop({ type: MongooseSchema.Types.Mixed })
  metadata?: any; // Additional data like model used, tokens, etc.
}

export const InterpretationCacheSchema = SchemaFactory.createForClass(InterpretationCache);

// Indexes
InterpretationCacheSchema.index({ kundaliId: 1 });
InterpretationCacheSchema.index({ category: 1 });
InterpretationCacheSchema.index({ promptHash: 1 }, { unique: true });
InterpretationCacheSchema.index({ kundaliId: 1, category: 1 });
