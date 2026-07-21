import { MongoClient, ObjectId } from 'mongodb';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });

async function verifyAarthi() {
  let client: MongoClient | null = null;

  try {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
      throw new Error('MONGODB_URI not found in environment variables');
    }

    console.log('Connecting to MongoDB...');
    client = new MongoClient(mongoUri);
    await client.connect();
    console.log('Connected successfully!\n');

    const db = client.db();

    // Query User record
    const user = await db.collection('users').findOne({
      email: 'aarthi.pandey@astroapp.com',
    });

    if (user) {
      console.log('✅ User Record Found:');
      console.log(JSON.stringify(user, null, 2));
      console.log('\n' + '='.repeat(80) + '\n');

      // Query Astrologer record
      const astrologer = await db.collection('astrologers').findOne({
        userId: user._id,
      });

      if (astrologer) {
        console.log('✅ Astrologer Record Found:');
        console.log(JSON.stringify(astrologer, null, 2));

        console.log('\n' + '='.repeat(80));
        console.log('✅ VERIFICATION COMPLETE - Both records exist in database!');
        console.log('='.repeat(80));
      } else {
        console.log('❌ Astrologer record not found for user');
      }
    } else {
      console.log('❌ User record not found');
    }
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

verifyAarthi();
