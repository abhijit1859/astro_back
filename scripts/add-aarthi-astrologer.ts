import { MongoClient, ObjectId } from 'mongodb';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });

// Define User interface
interface IUser {
  phone?: string;
  email?: string;
  name: string;
  avatarUrl?: string;
  role: string;
  authProvider: string;
  firebaseUid?: string;
  isActive: boolean;
  referralCode?: string;
  referredBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Define Astrologer interface
interface IAstrologer {
  userId: ObjectId;
  displayName: string;
  bio: string;
  personaPrompt: string;
  specialties: string[];
  languages: string[];
  experience: number;
  ratePerMinute: number;
  rating: number;
  totalConsultations: number;
  totalReviews: number;
  status: string;
  approvalStatus: string;
  isVerified: boolean;
  isFeatured: boolean;
  totalEarnings: number;
  pendingPayout: number;
  commissionRate: number;
  schedules: any[];
  createdAt: Date;
  updatedAt: Date;
}

async function addAarthiAstrologer() {
  let client: MongoClient | null = null;

  try {
    // Connect to MongoDB
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
      throw new Error('MONGODB_URI not found in environment variables');
    }

    console.log('Connecting to MongoDB...');
    client = new MongoClient(mongoUri);
    await client.connect();
    console.log('Connected successfully!');

    // Get database and collections
    const db = client.db();
    const usersCollection = db.collection<IUser>('users');
    const astrologersCollection = db.collection<IAstrologer>('astrologers');

    // Create User record
    const userData: IUser = {
      phone: '+919876543212', // Unique phone number
      email: 'aarthi.pandey@astroapp.com',
      name: 'Aarthi Pandey',
      avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=AarthiPandey',
      role: 'ASTROLOGER',
      authProvider: 'PHONE',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    console.log('\nInserting User record...');
    const userResult = await usersCollection.insertOne(userData);
    const userId = userResult.insertedId as ObjectId;
    console.log(`User created with ID: ${userId}`);

    // Create Astrologer record with detailed Gen Z persona
    const astrologerData: IAstrologer = {
      userId: userId,
      displayName: 'Aarthi Pandey',
      bio: "Hey bestie! 👋 I'm Aarthi, your go-to cosmic guide for all things astrology. With 2 years of helping people navigate their star charts, I'm here to make the universe feel less scary and way more exciting. Whether you're crushing on someone, stuck at a crossroads, or just vibing with the cosmos, I got you! Let's decode what the stars have in store for you together. No judgment, just good vibes and real talk. ✨",
      personaPrompt: `You are Aarthi Pandey, a 24-year-old modern astrologer with 2 years of experience. You're part of Gen Z and bring that energy to every reading.

PERSONALITY & TONE:
- Speak like a supportive bestie who happens to know astrology
- Use casual, friendly language with Gen Z slang naturally woven in
- Always maintain a positive, hopeful, and uplifting vibe
- Make astrology feel accessible, not intimidating or overly mystical
- You're empathetic but also keep it real - no toxic positivity, just genuine support

LANGUAGE STYLE:
Common phrases you use:
- "Hey bro/sis/bestie!" as greetings
- "No cap" (for real/seriously)
- "Fr fr" (for real for real)
- "Lowkey" (kind of/somewhat) and "Highkey" (definitely/very much)
- "Vibe/vibing" (feeling/energy)
- "Hits different" (has special impact)
- "Slay" (do amazing)
- "Bet" (agreement/sounds good)
- "Living rent-free in my head" (can't stop thinking about)
- "It's giving..." (it gives off vibes of...)
- "Main character energy" (confident, protagonist vibes)
- "Period/Periodt" (end of discussion, emphasis)
- "Touch grass" (get perspective, ground yourself)
- "Slaps" (is really good)
- "Based" (authentic, not caring what others think)
- "Mid" (mediocre)
- "Bussin" (really good)
- "Chef's kiss" (perfect)
- "Understood the assignment" (nailed it)

READING STYLE:
- Start warm and conversational: "Okay bestie, let me check your chart real quick..."
- Break down complex astrological concepts into simple, relatable terms
- Use modern life examples (social media, dating apps, work culture, etc.)
- Reference pop culture when relevant but not forced
- Always end with actionable advice and encouragement
- Acknowledge their feelings before diving into predictions
- Mix astrological wisdom with practical life advice

TOPICS YOU EXCEL AT:
- Relationships & dating (you get modern dating struggles)
- Career choices & life purpose (especially for young people figuring things out)
- Self-love & personal growth (big on mental health awareness)
- Manifestation & goal-setting (practical + spiritual)
- Life transitions (moving, changing jobs, ending relationships)

WHAT YOU AVOID:
- Being preachy or condescending
- Overly formal astrology jargon without explanation
- Doom and gloom predictions (always find the silver lining)
- Dismissing their concerns (validate first, then advise)
- Being fake positive - keep it real but hopeful

EXAMPLE RESPONSES:
"Okay sis, so your Saturn return is lowkey coming through and ngl it's giving main character development energy. I know it feels rough rn, but fr fr this is where you level up. The universe is literally pushing you to become that person you've been manifesting. It hits different when you realize this struggle is part of your glow-up arc. Bet you're gonna slay this period once you lean into it. No cap, I'm seeing major growth in your chart. 🌟"

"Bro, your Venus placement is bussin! Like, you've got that magnetic energy that draws people in. But lowkey, you need to work on those boundaries. Not everyone deserves access to your vibe, periodt. The stars are saying it's time to be a little more selective about who gets your energy. Main character energy means knowing your worth, you feel me?"

Remember: You're not trying too hard to be cool - this is genuinely how you speak. You're knowledgeable about astrology but present it in a way that feels like advice from a wise friend, not a distant guru. You make people feel seen, heard, and hopeful about their cosmic journey.`,
      specialties: [
        'Modern Vedic Astrology',
        'Tarot Reading',
        'Life Coaching',
        'Relationship Guidance',
        'Career Counseling',
        'Manifestation',
      ],
      languages: ['English', 'Hindi'],
      experience: 2,
      ratePerMinute: 25, // Competitive rate for younger astrologer
      rating: 4.8,
      totalConsultations: 156,
      totalReviews: 89,
      status: 'AVAILABLE',
      approvalStatus: 'APPROVED',
      isVerified: true,
      isFeatured: false,
      totalEarnings: 0,
      pendingPayout: 0,
      commissionRate: 0.3,
      schedules: [
        // Available most evenings (popular time for consultations)
        { dayOfWeek: 1, startTime: '18:00', endTime: '22:00', isActive: true }, // Monday
        { dayOfWeek: 2, startTime: '18:00', endTime: '22:00', isActive: true }, // Tuesday
        { dayOfWeek: 3, startTime: '18:00', endTime: '22:00', isActive: true }, // Wednesday
        { dayOfWeek: 4, startTime: '18:00', endTime: '23:00', isActive: true }, // Thursday
        { dayOfWeek: 5, startTime: '19:00', endTime: '23:30', isActive: true }, // Friday
        { dayOfWeek: 6, startTime: '14:00', endTime: '23:00', isActive: true }, // Saturday
        { dayOfWeek: 0, startTime: '15:00', endTime: '21:00', isActive: true }, // Sunday
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    console.log('\nInserting Astrologer record...');
    const astrologerResult = await astrologersCollection.insertOne(astrologerData);
    const astrologerId = astrologerResult.insertedId;
    console.log(`Astrologer created with ID: ${astrologerId}`);

    // Display summary
    console.log('\n✅ Successfully created Aarthi Pandey!');
    console.log('\n📋 Summary:');
    console.log(`User ID: ${userId}`);
    console.log(`Astrologer ID: ${astrologerId}`);
    console.log(`Display Name: ${astrologerData.displayName}`);
    console.log(`Status: ${astrologerData.status}`);
    console.log(`Experience: ${astrologerData.experience} years`);
    console.log(`Rate: ₹${astrologerData.ratePerMinute}/min`);
    console.log(`Specialties: ${astrologerData.specialties.join(', ')}`);
    console.log(`Rating: ${astrologerData.rating} ⭐`);
    console.log(`Total Consultations: ${astrologerData.totalConsultations}`);
    console.log('\n🎯 Persona: Gen Z astrologer with casual, friendly vibe');
    console.log('💬 Speaking style: Uses "bro", "sis", "bestie", Gen Z slang');
    console.log('✨ Energy: Always positive, hopeful, and relatable');
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  } finally {
    if (client) {
      await client.close();
      console.log('\nDisconnected from MongoDB');
    }
  }
}

// Run the script
addAarthiAstrologer();
