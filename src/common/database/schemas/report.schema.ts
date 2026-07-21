import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { ReportType, ReportStatus } from '../enums';

@Schema({ timestamps: true })
export class Report extends Document {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: String, enum: ReportType, required: true })
  type: ReportType;

  @Prop({ type: String, enum: ReportStatus, default: ReportStatus.QUEUED })
  status: ReportStatus;

  @Prop({ type: String, required: true })
  referenceId: string; // kundaliId or matchId

  @Prop({ type: Types.ObjectId, ref: 'Kundali' })
  kundaliId?: Types.ObjectId;

  @Prop({ type: String })
  downloadUrl?: string;

  @Prop({ type: String })
  pdfUrl?: string;

  @Prop({ type: Number })
  pageCount?: number;

  @Prop({ type: String })
  error?: string;

  @Prop({ type: Date })
  completedAt?: Date;
}

export const ReportSchema = SchemaFactory.createForClass(Report);

// Enable virtuals in JSON
ReportSchema.set('toJSON', { virtuals: true });
ReportSchema.set('toObject', { virtuals: true });

// Indexes
ReportSchema.index({ userId: 1 });
ReportSchema.index({ status: 1 });
ReportSchema.index({ type: 1 });
ReportSchema.index({ userId: 1, createdAt: -1 });
