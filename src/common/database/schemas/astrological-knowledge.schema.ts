import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';

@Schema({ timestamps: true })
export class AstrologicalKnowledge extends Document {
  @Prop({ type: String, required: true })
  category: string; // e.g., 'planet_in_sign', 'planet_in_house', 'yoga', 'dosha'

  @Prop({ type: String, required: true })
  key: string; // e.g., 'sun_in_aries', 'kaal_sarp_dosha'

  @Prop({ type: String, required: true })
  title: string;

  @Prop({ type: String, required: true })
  description: string;

  @Prop({ type: String })
  content?: string; // Alias for description

  @Prop({ type: MongooseSchema.Types.Mixed })
  details?: any; // Additional structured data
}

export const AstrologicalKnowledgeSchema = SchemaFactory.createForClass(AstrologicalKnowledge);

// Indexes
AstrologicalKnowledgeSchema.index({ category: 1 });
AstrologicalKnowledgeSchema.index({ key: 1 }, { unique: true });
AstrologicalKnowledgeSchema.index({ category: 1, key: 1 }, { unique: true });
