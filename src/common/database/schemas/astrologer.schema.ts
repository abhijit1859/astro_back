import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types, Schema as MongooseSchema } from 'mongoose';
import { AstrologerStatus, AstrologerApprovalStatus } from '../enums';

// Embedded schedule subdocument
@Schema({ _id: false })
export class AstrologerSchedule {
  @Prop({ type: Number, required: true, min: 0, max: 6 })
  dayOfWeek: number; // 0=Sunday, 6=Saturday

  @Prop({ type: String, required: true })
  startTime: string; // HH:mm

  @Prop({ type: String, required: true })
  endTime: string; // HH:mm

  @Prop({ type: Boolean, default: true })
  isActive: boolean;
}

const AstrologerScheduleSchema = SchemaFactory.createForClass(AstrologerSchedule);

@Schema({ timestamps: true })
export class Astrologer extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, unique: true })
  userId: Types.ObjectId;

  @Prop({ type: String, required: true })
  displayName: string;

  @Prop({ type: String })
  bio?: string;

  @Prop({ type: String })
  personaPrompt?: string;

  @Prop({ type: [String], default: [] })
  specialties: string[];

  @Prop({ type: [String], default: [] })
  languages: string[];

  @Prop({ type: Number, default: 0 })
  experience: number;

  @Prop({ type: Number, required: true })
  ratePerMinute: number;

  @Prop({ type: Number, default: 0 })
  rating: number;

  @Prop({ type: Number, default: 0 })
  totalConsultations: number;

  @Prop({ type: Number, default: 0 })
  totalReviews: number;

  @Prop({ type: String, enum: AstrologerStatus, default: AstrologerStatus.OFFLINE })
  status: AstrologerStatus;

  @Prop({ type: String, enum: AstrologerApprovalStatus, default: AstrologerApprovalStatus.PENDING })
  approvalStatus: AstrologerApprovalStatus;

  @Prop({ type: Boolean, default: false })
  isVerified: boolean;

  @Prop({ type: Boolean, default: false })
  isFeatured: boolean;

  @Prop({ type: Number, default: 0 })
  totalEarnings: number;

  @Prop({ type: Number, default: 0 })
  pendingPayout: number;

  @Prop({ type: Number, default: 0.3 })
  commissionRate: number; // 30% platform commission

  @Prop({ type: [AstrologerScheduleSchema], default: [] })
  schedules: AstrologerSchedule[];
}

export const AstrologerSchema = SchemaFactory.createForClass(Astrologer);

// Indexes
AstrologerSchema.index({ userId: 1 }, { unique: true });
AstrologerSchema.index({ status: 1 });
AstrologerSchema.index({ approvalStatus: 1 });
AstrologerSchema.index({ rating: -1 });
AstrologerSchema.index({ specialties: 1 });

// Virtual for chat sessions
AstrologerSchema.virtual('chatSessions', {
  ref: 'ChatSession',
  localField: '_id',
  foreignField: 'astrologerId',
});

// Enable virtuals in JSON
AstrologerSchema.set('toJSON', { virtuals: true });
AstrologerSchema.set('toObject', { virtuals: true });
