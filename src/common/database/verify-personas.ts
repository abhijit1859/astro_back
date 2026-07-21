import { connect, connection } from 'mongoose';
import { config } from 'dotenv';
import { resolve } from 'path';
import { AstrologerSchema } from './schemas/astrologer.schema';

config({ path: resolve(__dirname, '../../../.env') });

async function verifyPersonas() {
  try {
    const MONGODB_URI = process.env.MONGODB_URI;
    if (!MONGODB_URI) {
      console.error('MONGODB_URI not found in environment variables');
      process.exit(1);
    }

    console.log('Connecting to MongoDB...');
    await connect(MONGODB_URI);
    console.log('Connected to MongoDB\n');

    const AstrologerModel = connection.model('Astrologer', AstrologerSchema);
    const UserModel = connection.model('User', require('./schemas/user.schema').UserSchema);

    const astrologers = await AstrologerModel.find().populate('userId', 'name phone');

    console.log('=== ASTROLOGER PERSONA VERIFICATION ===\n');

    for (const astrologer of astrologers) {
      const user = astrologer.userId as any;
      console.log(`📋 ${astrologer.displayName}`);
      console.log(`   ID: ${astrologer._id}`);
      console.log(`   Phone: ${user?.phone || 'N/A'}`);
      console.log(`   Specialties: ${astrologer.specialties.join(', ')}`);
      console.log(`   Experience: ${astrologer.experience} years`);
      console.log(`   ✅ Persona Prompt: ${astrologer.personaPrompt ? 'PRESENT' : 'MISSING'}`);

      if (astrologer.personaPrompt) {
        console.log(`   📏 Length: ${astrologer.personaPrompt.length} characters`);
        console.log(`   📝 Preview: ${astrologer.personaPrompt.substring(0, 150)}...`);
      }
      console.log('\n');
    }

    console.log(`Total astrologers: ${astrologers.length}`);
    console.log(`With persona prompts: ${astrologers.filter((a) => a.personaPrompt).length}`);
  } catch (error) {
    console.error('Verification failed:', error);
    process.exit(1);
  } finally {
    await connection.close();
    process.exit(0);
  }
}

verifyPersonas();
