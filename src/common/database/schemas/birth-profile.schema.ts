import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { Gender } from '../enums';

@Schema({ timestamps: true })
export class BirthProfile extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: String, required: true })
  name: string;

  @Prop({ type: Date, required: true })
  dateOfBirth: Date;

  @Prop({ type: String, required: true })
  timeOfBirth: string;

  @Prop({ type: String, required: true })
  placeOfBirth: string;

  @Prop({ type: Number, required: true })
  latitude: number;

  @Prop({ type: Number, required: true })
  longitude: number;

  @Prop({ type: String, required: true })
  timezone: string;

  @Prop({ type: String, enum: Gender, required: true })
  gender: Gender;

  @Prop({ type: Boolean, default: false })
  isDefault: boolean;
}

export const BirthProfileSchema = SchemaFactory.createForClass(BirthProfile);

// Indexes
BirthProfileSchema.index({ userId: 1 });

// Virtual for kundalis
BirthProfileSchema.virtual('kundalis', {
  ref: 'Kundali',
  localField: '_id',
  foreignField: 'birthProfileId',
});

// Enable virtuals in JSON
BirthProfileSchema.set('toJSON', { virtuals: true });
BirthProfileSchema.set('toObject', { virtuals: true });
