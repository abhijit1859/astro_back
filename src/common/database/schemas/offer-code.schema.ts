import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class OfferCode extends Document {
  @Prop({ type: String, required: true, unique: true })
  code: string;

  @Prop({ type: String, required: true })
  discountType: string; // 'PERCENTAGE' | 'FLAT'

  @Prop({ type: Number, required: true })
  discountValue: number;

  @Prop({ type: Number, default: 0 })
  minAmount: number;

  @Prop({ type: Number })
  maxDiscount?: number;

  @Prop({ type: Number })
  maxUses?: number;

  @Prop({ type: Number, default: 0 })
  currentUses: number;

  @Prop({ type: Date, required: true })
  validFrom: Date;

  @Prop({ type: Date, required: true })
  validTo: Date;

  @Prop({ type: Boolean, default: true })
  isActive: boolean;
}

export const OfferCodeSchema = SchemaFactory.createForClass(OfferCode);

// Indexes
OfferCodeSchema.index({ isActive: 1, validFrom: 1, validTo: 1 });
