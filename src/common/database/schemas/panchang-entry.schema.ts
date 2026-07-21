import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class PanchangEntry extends Document {
  @Prop({ type: Date, required: true, unique: true })
  date: Date;

  @Prop({ type: String })
  location?: string;

  @Prop({ type: MongooseSchema.Types.Mixed, required: true })
  data: any; // Full panchang data with tithi, nakshatra, yoga, karana

  @Prop({ type: MongooseSchema.Types.Mixed })
  festivals?: any; // Festival data for this date
}

export const PanchangEntrySchema = SchemaFactory.createForClass(PanchangEntry);
