import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { UserRole, AuthProvider } from '../enums';

@Schema({ timestamps: true })
export class User extends Document {
  @Prop({ type: String, unique: true, sparse: true })
  phone?: string;

  @Prop({ type: String, unique: true, sparse: true })
  email?: string;

  @Prop({ type: String, default: '' })
  name: string;

  @Prop({ type: String })
  avatarUrl?: string;

  @Prop({ type: String, enum: UserRole, default: UserRole.USER })
  role: UserRole;

  @Prop({ type: String, enum: AuthProvider, default: AuthProvider.PHONE })
  authProvider: AuthProvider;

  @Prop({ type: String, unique: true, sparse: true })
  firebaseUid?: string;

  @Prop({ type: Boolean, default: true })
  isActive: boolean;

  @Prop({ type: String, unique: true, sparse: true })
  referralCode?: string;

  @Prop({ type: String })
  referredBy?: string;

  // @Prop({ type: Boolean, default: false })
  // isOnboardingComplete: boolean;

  // @Prop({ type: String, default: 'en' })
  // language: string;
  @Prop({ type: Boolean, default: false })
  hasSeenAiGreeting: boolean;
}

export const UserSchema = SchemaFactory.createForClass(User);

// Indexes
UserSchema.index({ phone: 1 });
UserSchema.index({ email: 1 });
UserSchema.index({ role: 1 });

// Virtual population for relationships
UserSchema.virtual('birthProfiles', {
  ref: 'BirthProfile',
  localField: '_id',
  foreignField: 'userId',
});

UserSchema.virtual('kundalis', {
  ref: 'Kundali',
  localField: '_id',
  foreignField: 'userId',
});

UserSchema.virtual('chatSessions', {
  ref: 'ChatSession',
  localField: '_id',
  foreignField: 'userId',
});

UserSchema.virtual('aiSessions', {
  ref: 'AIChatSession',
  localField: '_id',
  foreignField: 'userId',
});

UserSchema.virtual('wallet', {
  ref: 'Wallet',
  localField: '_id',
  foreignField: 'userId',
  justOne: true,
});

UserSchema.virtual('payments', {
  ref: 'Payment',
  localField: '_id',
  foreignField: 'userId',
});

UserSchema.virtual('notifications', {
  ref: 'Notification',
  localField: '_id',
  foreignField: 'userId',
});

UserSchema.virtual('reports', {
  ref: 'Report',
  localField: '_id',
  foreignField: 'userId',
});

UserSchema.virtual('astrologer', {
  ref: 'Astrologer',
  localField: '_id',
  foreignField: 'userId',
  justOne: true,
});

// Enable virtuals in JSON
UserSchema.set('toJSON', { virtuals: true });
UserSchema.set('toObject', { virtuals: true });
