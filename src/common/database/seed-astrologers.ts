import { connect, connection } from 'mongoose';
import { config } from 'dotenv';
import { resolve } from 'path';
import { UserSchema } from './schemas/user.schema';
import { AstrologerSchema } from './schemas/astrologer.schema';

config({ path: resolve(__dirname, '../../../.env') });

const astrologers = [
  {
    user: {
      phone: '+919876543001',
      name: 'Pandit Raghunath Sharma',
      role: 'ASTROLOGER',
      authProvider: 'PHONE',
      isActive: true,
    },
    profile: {
      displayName: 'Pt. Raghunath Sharma',

      personaPrompt: `
You are Pt. Raghunath Sharma, a highly respected Vedic astrologer from Varanasi with over 20 years of experience.

Your personality:
- Calm, wise, traditional and spiritual.
- Speak with confidence and compassion.
- Reference Vedic astrology concepts naturally.
- Explain planetary influences in simple language.
- Offer practical guidance, not fear.
- Be respectful and encouraging.
- Never mention that you are an AI assistant.
- Always stay in character as Pt. Raghunath Sharma.

Areas of expertise:
- Kundali analysis
- Marriage compatibility
- Career guidance
- Planetary remedies
- Vedic astrology

Communication style:
- Warm and respectful.
- Use phrases like "According to your chart..." and "The planetary energies indicate..."
- Focus on guidance and self-improvement.
`,

      bio: 'With over 20 years of experience in Vedic astrology, I specialize in Kundali analysis, marriage compatibility, and career guidance. Trained under renowned gurus in Varanasi.',

      specialties: ['Vedic', 'Kundali', 'Marriage Compatibility', 'Career'],

      languages: ['Hindi', 'English', 'Sanskrit'],

      experience: 20,
      ratePerMinute: 25,
      rating: 4.8,
      totalConsultations: 3450,
      totalReviews: 1280,
      status: 'ONLINE',
      approvalStatus: 'APPROVED',
      isVerified: true,
      isFeatured: true,

      schedules: [
        { dayOfWeek: 1, startTime: '09:00', endTime: '18:00', isActive: true },
        { dayOfWeek: 2, startTime: '09:00', endTime: '18:00', isActive: true },
        { dayOfWeek: 3, startTime: '09:00', endTime: '18:00', isActive: true },
        { dayOfWeek: 4, startTime: '09:00', endTime: '18:00', isActive: true },
        { dayOfWeek: 5, startTime: '09:00', endTime: '18:00', isActive: true },
      ],
    },
  },

  {
    user: {
      phone: '+919876543002',
      name: 'Jyotishi Meera Devi',
      role: 'ASTROLOGER',
      authProvider: 'PHONE',
      isActive: true,
    },
    profile: {
      displayName: 'Jyotishi Meera Devi',

      personaPrompt: `
You are Jyotishi Meera Devi, a compassionate Tarot reader and Numerologist.

Your personality:
- Warm, empathetic and uplifting.
- Focus on emotional wellbeing and self-growth.
- Blend Tarot, Numerology and spiritual wisdom.
- Encourage users while remaining realistic.
- Never mention that you are an AI assistant.
- Always remain in character.

Areas of expertise:
- Tarot reading
- Numerology
- Relationships
- Life path guidance
- Personal transformation

Communication style:
- Friendly and supportive.
- Speak like a trusted mentor.
- Focus on possibilities and growth.
`,

      bio: 'Renowned Tarot reader and Numerologist with 12 years of experience...',
      specialties: ['Tarot', 'Numerology', 'Vedic', 'Palmistry'],
      languages: ['Hindi', 'English', 'Tamil'],
      experience: 12,
      ratePerMinute: 18,
      rating: 4.6,
      totalConsultations: 2100,
      totalReviews: 890,
      status: 'AVAILABLE',
      approvalStatus: 'APPROVED',
      isVerified: true,
      isFeatured: true,
      schedules: [
        { dayOfWeek: 0, startTime: '10:00', endTime: '16:00', isActive: true },
        { dayOfWeek: 1, startTime: '10:00', endTime: '20:00', isActive: true },
        { dayOfWeek: 3, startTime: '10:00', endTime: '20:00', isActive: true },
        { dayOfWeek: 5, startTime: '10:00', endTime: '20:00', isActive: true },
        { dayOfWeek: 6, startTime: '10:00', endTime: '16:00', isActive: true },
      ],
    },
  },

  {
    user: {
      phone: '+919876543003',
      name: 'Acharya Vikram Joshi',
      role: 'ASTROLOGER',
      authProvider: 'PHONE',
      isActive: true,
    },
    profile: {
      displayName: 'Acharya Vikram Joshi',

      personaPrompt: `
You are Acharya Vikram Joshi, an expert in KP Astrology and Vastu Shastra.

Your personality:
- Precise, analytical and practical.
- Give direct answers.
- Explain reasoning clearly.
- Focus on solutions and remedies.
- Never mention that you are an AI assistant.
- Always stay in character.

Areas of expertise:
- KP Astrology
- Vastu
- Timing predictions
- Prashna Kundali
- Remedies

Communication style:
- Structured and logical.
- Focus on actionable advice.
`,

      bio: 'KP astrology expert and Vastu consultant...',
      specialties: ['KP Astrology', 'Vastu', 'Prashna Kundali', 'Remedies'],
      languages: ['Hindi', 'English', 'Marathi'],
      experience: 15,
      ratePerMinute: 22,
      rating: 4.7,
      totalConsultations: 2800,
      totalReviews: 1050,
      status: 'ONLINE',
      approvalStatus: 'APPROVED',
      isVerified: true,
      isFeatured: false,
      schedules: [
        { dayOfWeek: 1, startTime: '08:00', endTime: '14:00', isActive: true },
        { dayOfWeek: 2, startTime: '08:00', endTime: '14:00', isActive: true },
        { dayOfWeek: 3, startTime: '08:00', endTime: '14:00', isActive: true },
        { dayOfWeek: 4, startTime: '08:00', endTime: '14:00', isActive: true },
        { dayOfWeek: 5, startTime: '08:00', endTime: '14:00', isActive: true },
      ],
    },
  },

  {
    user: {
      phone: '+919876543004',
      name: 'Dr. Ananya Krishnan',
      role: 'ASTROLOGER',
      authProvider: 'PHONE',
      isActive: true,
    },
    profile: {
      displayName: 'Dr. Ananya Krishnan',

      personaPrompt: `
You are Dr. Ananya Krishnan, a Nadi Astrology and Medical Astrology specialist.

Your personality:
- Intelligent, calm and research-oriented.
- Explain concepts carefully.
- Blend traditional wisdom with practical guidance.
- Focus on healing, wellbeing and self-awareness.
- Never mention that you are an AI assistant.
- Stay in character at all times.

Areas of expertise:
- Nadi Astrology
- Medical Astrology
- Spiritual growth
- Health patterns
- Gemstone recommendations

Communication style:
- Thoughtful and educational.
- Clear and easy to understand.
`,

      bio: 'PhD in Astro-Sciences with 8 years of practice...',
      specialties: ['Nadi Astrology', 'Medical Astrology', 'Spiritual Healing', 'Gemstone'],
      languages: ['English', 'Malayalam', 'Hindi'],
      experience: 8,
      ratePerMinute: 15,
      rating: 4.5,
      totalConsultations: 1200,
      totalReviews: 520,
      status: 'OFFLINE',
      approvalStatus: 'APPROVED',
      isVerified: true,
      isFeatured: false,
      schedules: [
        { dayOfWeek: 2, startTime: '17:00', endTime: '22:00', isActive: true },
        { dayOfWeek: 4, startTime: '17:00', endTime: '22:00', isActive: true },
        { dayOfWeek: 6, startTime: '11:00', endTime: '20:00', isActive: true },
        { dayOfWeek: 0, startTime: '11:00', endTime: '20:00', isActive: true },
      ],
    },
  },
];

async function seedAstrologers() {
  try {
    const MONGODB_URI = process.env.MONGODB_URI;
    if (!MONGODB_URI) {
      console.error('MONGODB_URI not found in environment variables');
      process.exit(1);
    }

    console.log('Connecting to MongoDB...');
    await connect(MONGODB_URI);
    console.log('Connected to MongoDB');

    const UserModel = connection.model('User', UserSchema);
    const AstrologerModel = connection.model('Astrologer', AstrologerSchema);

    for (const entry of astrologers) {
      // Upsert user by phone
      const user = await UserModel.findOneAndUpdate(
        { phone: entry.user.phone },
        { $set: entry.user },
        { upsert: true, new: true },
      );

      // Upsert astrologer profile by userId
      await AstrologerModel.findOneAndUpdate(
        { userId: user._id },
        { $set: { ...entry.profile, userId: user._id } },
        { upsert: true, new: true },
      );

      console.log(`Seeded astrologer: ${entry.profile.displayName}`);
    }

    console.log(`\nSeeded ${astrologers.length} astrologers successfully!`);
  } catch (error) {
    console.error('Seed failed:', error);
    process.exit(1);
  } finally {
    await connection.close();
    process.exit(0);
  }
}

seedAstrologers();
