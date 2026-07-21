import { connect, connection } from 'mongoose';
import { config } from 'dotenv';
import { resolve } from 'path';
import { AstrologicalKnowledgeSchema } from './schemas/astrological-knowledge.schema';
import { RemedySchema } from './schemas/remedy.schema';
import { OfferCodeSchema } from './schemas/offer-code.schema';

// Load environment variables from .env file
config({ path: resolve(__dirname, '../../../.env') });

async function seed() {
  try {
    const MONGODB_URI = process.env.MONGODB_URI;

    if (!MONGODB_URI) {
      console.error('❌ MONGODB_URI not found in environment variables');
      console.error('Please add MONGODB_URI to your .env file');
      process.exit(1);
    }

    console.log('Connecting to MongoDB...');
    await connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB successfully');

    // Register models
    const AstrologicalKnowledgeModel = connection.model(
      'AstrologicalKnowledge',
      AstrologicalKnowledgeSchema,
    );
    const RemedyModel = connection.model('Remedy', RemedySchema);
    const OfferCodeModel = connection.model('OfferCode', OfferCodeSchema);

    // Seed Astrological Knowledge
    console.log('Seeding Astrological Knowledge...');
    const planets = [
      'SUN',
      'MOON',
      'MARS',
      'MERCURY',
      'JUPITER',
      'VENUS',
      'SATURN',
      'RAHU',
      'KETU',
    ];
    const signs = [
      'ARIES',
      'TAURUS',
      'GEMINI',
      'CANCER',
      'LEO',
      'VIRGO',
      'LIBRA',
      'SCORPIO',
      'SAGITTARIUS',
      'CAPRICORN',
      'AQUARIUS',
      'PISCES',
    ];

    const knowledgeData = [];

    // Planet in Sign combinations
    for (const planet of planets) {
      for (const sign of signs) {
        knowledgeData.push({
          category: 'planet_in_sign',
          key: `${planet}_IN_${sign}`,
          title: `${planet} in ${sign}`,
          content: `General interpretation of ${planet} placed in ${sign} sign.`,
          details: {
            strength: 'moderate',
            effects: ['characteristic trait 1', 'characteristic trait 2'],
          },
        });
      }
    }

    // Planet in House combinations - Complete Vedic Astrology Data
    const planetHouseData = [
      // SUN IN HOUSES
      {
        category: 'planet_in_house',
        key: 'SUN_HOUSE_1',
        title: 'Sun in House 1',
        content:
          'Sun in 1st house creates a magnetic presence with strong leadership qualities and commanding confidence. These individuals have a charismatic personality, logical approach to problems, and natural authority. They possess robust health but should watch for heart and eye issues.',
        details: {
          area: 'self_personality',
          influences: [
            'Strong leadership abilities',
            'Magnetic personality and charisma',
            'High confidence and self-worth',
            'Natural authority and determination',
            'Success in government or entrepreneurship',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'SUN_HOUSE_2',
        title: 'Sun in House 2',
        content:
          'Sun in 2nd house brings self-made wealth through leadership and self-effort. The native possesses authoritative speech, becomes a pillar of their family, and values traditional family structures. Financial gains come through public speaking, teaching, or administrative roles.',
        details: {
          area: 'wealth_family',
          influences: [
            'Self-made wealth accumulation',
            'Authoritative and influential speech',
            'Strong family values and traditions',
            'Father influences financial matters',
            'Success in teaching and public speaking',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'SUN_HOUSE_3',
        title: 'Sun in House 3',
        content:
          'Sun in 3rd house creates fearless individuals with excellent communication skills and self-made success. They possess exceptional courage, strong physical and mental strength, and leadership among siblings. Creative fields like writing, media, journalism, and politics bring fulfillment.',
        details: {
          area: 'communication_courage',
          influences: [
            'Exceptional courage and bravery',
            'Strong communication abilities',
            'Leadership role among siblings',
            'Success in media and journalism',
            'Self-made achievements through determination',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'SUN_HOUSE_4',
        title: 'Sun in House 4',
        content:
          'Sun in 4th house provides strong roots, property gains, and emotional stability. The native has a strong bond with mother who may be authoritative, seeks prestigious residences, and finds success in real estate, agriculture, education, or psychology.',
        details: {
          area: 'home_mother',
          influences: [
            'Property and real estate gains',
            'Strong maternal bond',
            'Emotional stability and inner peace',
            'Success in education and psychology',
            'Prestigious home environment',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'SUN_HOUSE_5',
        title: 'Sun in House 5',
        content:
          'Sun in 5th house blesses with creative genius, high intelligence, and dramatic expression. These individuals excel in entertainment, politics, teaching, and creative arts. They are blessed with talented children and have good luck in investments and speculative ventures.',
        details: {
          area: 'creativity_children',
          influences: [
            'Creative genius and artistic talents',
            'High intelligence and wisdom',
            'Talented and successful children',
            'Good fortune in investments',
            'Success in entertainment and politics',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'SUN_HOUSE_6',
        title: 'Sun in House 6',
        content:
          'Sun in 6th house grants power to defeat enemies and overcome obstacles through leadership in service. These natives excel in healthcare, law enforcement, military, and legal professions. They have strong recovery ability but should watch digestive health.',
        details: {
          area: 'service_health',
          influences: [
            'Victory over enemies and obstacles',
            'Strong problem-solving abilities',
            'Success in healthcare and law',
            'Leadership in service roles',
            'Strong health recovery power',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'SUN_HOUSE_7',
        title: 'Sun in House 7',
        content:
          'Sun in 7th house brings a prominent, authoritative spouse and success in business partnerships. The native gains public recognition, excels in law, consultancy, diplomacy, and public relations. Late marriages tend to be more stable.',
        details: {
          area: 'partnership_marriage',
          influences: [
            'Prominent and prestigious spouse',
            'Success in business partnerships',
            'Public recognition and fame',
            'Natural diplomatic abilities',
            'Excellence in law and consultancy',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'SUN_HOUSE_8',
        title: 'Sun in House 8',
        content:
          "Sun in 8th house creates interest in occult sciences and transformation power. The native benefits from inheritance, spouse's wealth, insurance, and legacies. They excel in research, psychology, surgery, and investigation with ability to reinvent themselves.",
        details: {
          area: 'transformation_mysteries',
          influences: [
            'Interest in occult and mysteries',
            'Inheritance and legacy gains',
            'Power of transformation',
            'Success in research and surgery',
            'Ability to overcome major life crises',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'SUN_HOUSE_9',
        title: 'Sun in House 9',
        content:
          'Sun in 9th house is highly auspicious, bringing spiritual inclination, higher wisdom, and moral values. The native has excellent relationship with father, success in teaching, law, philosophy, publishing, and favorable foreign travel opportunities.',
        details: {
          area: 'fortune_higher_learning',
          influences: [
            'Strong spiritual inclination',
            'Higher education and wisdom',
            'Excellent father relationship',
            'Success in teaching and law',
            'Favorable foreign opportunities',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'SUN_HOUSE_10',
        title: 'Sun in House 10',
        content:
          'Sun in 10th house virtually guarantees career success and public fame. The native achieves authority positions, excels in government, politics, CEO roles, medicine, and law. This placement brings exceptional career excellence and public recognition.',
        details: {
          area: 'career_public_status',
          influences: [
            'Exceptional career success',
            'Authority and leadership positions',
            'Public fame and recognition',
            'Government and political success',
            'Natural management abilities',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'SUN_HOUSE_11',
        title: 'Sun in House 11',
        content:
          'Sun in 11th house brings abundant material gains, influential connections, and fulfillment of desires. The native enjoys multiple income sources, elite social circles, wealth expansion, and support from elder siblings.',
        details: {
          area: 'gains_social_networks',
          influences: [
            'Abundant material gains',
            'Multiple income sources',
            'Influential social connections',
            'Elder sibling support',
            'Fulfillment of desires',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'SUN_HOUSE_12',
        title: 'Sun in House 12',
        content:
          'Sun in 12th house creates a deeply spiritual person focused on liberation and moksha. The native finds success in hospitals, ashrams, foreign lands, research, and charitable work. They prefer introspection over public recognition and possess strong meditative qualities.',
        details: {
          area: 'liberation_spirituality',
          influences: [
            'Deep spiritual focus',
            'Interest in moksha and liberation',
            'Success in foreign lands',
            'Charitable nature',
            'Preference for solitude and meditation',
          ],
        },
      },

      // MOON IN HOUSES
      {
        category: 'planet_in_house',
        key: 'MOON_HOUSE_1',
        title: 'Moon in House 1',
        content:
          'Moon in 1st house creates charming, sensitive personalities with attractive appearance and emotional intelligence. These individuals are naturally empathetic, possess strong intuitive abilities, and excel in public-facing careers like counseling, hospitality, and psychology.',
        details: {
          area: 'self_personality',
          influences: [
            'Charming and attractive personality',
            'High emotional intelligence',
            'Strong intuitive abilities',
            'Sensitive and empathetic nature',
            'Success in counseling and hospitality',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'MOON_HOUSE_2',
        title: 'Moon in House 2',
        content:
          'Moon in 2nd house produces fluctuating but improving finances, particularly after marriage. The native has melodious speech, natural talent for communication and languages, and finds success in food industry, language-based work, and family businesses.',
        details: {
          area: 'wealth_family',
          influences: [
            'Fluctuating but growing wealth',
            'Melodious and sweet speech',
            'Talent in languages',
            'Financial improvement after marriage',
            'Success in food and communication',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'MOON_HOUSE_3',
        title: 'Moon in House 3',
        content:
          'Moon in 3rd house grants creative writing abilities and emotional courage. The native is self-made, excels in journalism, performing arts, and social media careers. They possess artistic communication skills and succeed through their own efforts.',
        details: {
          area: 'communication_courage',
          influences: [
            'Creative writing talents',
            'Emotional courage',
            'Self-made success',
            'Excellence in journalism',
            'Success in performing arts and media',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'MOON_HOUSE_4',
        title: 'Moon in House 4',
        content:
          'Moon in 4th house is its natural home, creating deep emotional connection to home, mother, and motherland. This placement brings property gains, mental peace, emotional stability, and success in real estate, agriculture, and education.',
        details: {
          area: 'home_mother',
          influences: [
            'Deep connection to home and mother',
            'Property and land gains',
            'Mental peace and stability',
            'Success in real estate',
            'Strong emotional foundation',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'MOON_HOUSE_5',
        title: 'Moon in House 5',
        content:
          'Moon in 5th house blesses with artistic talents and romantic nature. The native has strong bonds with children, natural creativity, and finds success in creative arts, entertainment, teaching, and speculative businesses related to women and children.',
        details: {
          area: 'creativity_children',
          influences: [
            'Strong artistic talents',
            'Romantic and creative nature',
            'Deep bonds with children',
            'Success in entertainment',
            'Natural teaching abilities',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'MOON_HOUSE_6',
        title: 'Moon in House 6',
        content:
          'Moon in 6th house creates service-oriented individuals with resilience despite health challenges. They excel in nursing, healthcare, social work, and emotional support services. Success comes through dedication to helping others.',
        details: {
          area: 'service_health',
          influences: [
            'Strong service orientation',
            'Resilience in health matters',
            'Success in nursing and healthcare',
            'Natural caregiver abilities',
            'Excellence in social work',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'MOON_HOUSE_7',
        title: 'Moon in House 7',
        content:
          'Moon in 7th house attracts emotionally supportive and caring spouses. The native succeeds in public businesses, hospitality, and ventures involving women or children. They have natural diplomatic abilities and harmonious partnerships.',
        details: {
          area: 'partnership_marriage',
          influences: [
            'Emotionally supportive spouse',
            'Success in public businesses',
            'Excellence in hospitality',
            'Harmonious partnerships',
            'Natural diplomatic skills',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'MOON_HOUSE_8',
        title: 'Moon in House 8',
        content:
          'Moon in 8th house grants psychic abilities and mystical interests. The native succeeds in psychology, research, occult sciences, and gains through inheritance from spouse or mother. They possess deep emotional intensity and transformative healing abilities.',
        details: {
          area: 'transformation_mysteries',
          influences: [
            'Strong psychic abilities',
            'Interest in mysticism',
            'Success in psychology',
            'Inheritance through spouse/mother',
            'Deep emotional transformation',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'MOON_HOUSE_9',
        title: 'Moon in House 9',
        content:
          'Moon in 9th house is highly auspicious, bringing good fortune, spiritual inclination, and higher wisdom. The native has strong intuition, success in higher education, teaching, spiritual guidance, and favorable foreign travel experiences.',
        details: {
          area: 'fortune_higher_learning',
          influences: [
            'Good fortune and luck',
            'Strong spiritual inclination',
            'Success in higher education',
            'Natural teaching abilities',
            'Favorable foreign experiences',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'MOON_HOUSE_10',
        title: 'Moon in House 10',
        content:
          'Moon in 10th house brings public recognition and popularity. The native succeeds in careers involving masses, women, or public welfare. Mother influences professional growth positively, and success comes through emotional connection with public.',
        details: {
          area: 'career_public_status',
          influences: [
            'Public recognition and fame',
            'Success with masses',
            'Mother influences career',
            'Excellence in public welfare',
            'Popularity in profession',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'MOON_HOUSE_11',
        title: 'Moon in House 11',
        content:
          'Moon in 11th house is favorable for multiple incomes and strong social networks. The native enjoys success in group ventures, businesses related to women or public service, and has emotionally supportive friendships and social connections.',
        details: {
          area: 'gains_social_networks',
          influences: [
            'Multiple income sources',
            'Strong social networks',
            'Success in group ventures',
            'Supportive friendships',
            'Public service success',
          ],
        },
      },
      {
        category: 'planet_in_house',
        key: 'MOON_HOUSE_12',
        title: 'Moon in House 12',
        content:
          'Moon in 12th house creates deeply spiritual, introspective personalities with rich imagination. The native finds success in spiritual organizations, hospitals, charitable work, and foreign lands. They prefer privacy and have strong meditative qualities.',
        details: {
          area: 'liberation_spirituality',
          influences: [
            'Deep spirituality',
            'Strong imagination',
            'Success in foreign lands',
            'Excellence in charitable work',
            'Preference for solitude',
          ],
        },
      },

      // MARS IN HOUSES (continuing...)
    ];

    knowledgeData.push(...planetHouseData);

    // Yogas
    const yogas = [
      {
        key: 'GAJA_KESARI',
        title: 'Gaja Kesari Yoga',
        content: 'Moon and Jupiter in mutual kendras bring wealth and wisdom.',
      },
      {
        key: 'RAJ_YOGA',
        title: 'Raj Yoga',
        content: 'Combination of trikona and kendra lords brings prosperity and authority.',
      },
      {
        key: 'DHANA_YOGA',
        title: 'Dhana Yoga',
        content: 'Wealth-giving yoga formed by lords of wealth houses.',
      },
      {
        key: 'NEECHA_BHANGA',
        title: 'Neecha Bhanga Raj Yoga',
        content: 'Cancellation of debilitation bringing elevated status.',
      },
    ];

    for (const yoga of yogas) {
      knowledgeData.push({
        category: 'yoga',
        key: yoga.key,
        title: yoga.title,
        content: yoga.content,
        details: { type: 'benefic' },
      });
    }

    // Doshas
    const doshas = [
      {
        key: 'MANGLIK',
        title: 'Manglik Dosha',
        content: 'Mars in 1st, 4th, 7th, 8th, or 12th house affects marriage.',
      },
      {
        key: 'KAAL_SARP',
        title: 'Kaal Sarp Dosha',
        content: 'All planets between Rahu and Ketu create obstacles.',
      },
      {
        key: 'PITRA',
        title: 'Pitra Dosha',
        content: 'Afflictions to Sun and 9th house indicate ancestral karma.',
      },
      {
        key: 'GRAHAN',
        title: 'Grahan Dosha',
        content: 'Sun or Moon conjunct Rahu/Ketu causes eclipsed effects.',
      },
    ];

    for (const dosha of doshas) {
      knowledgeData.push({
        category: 'dosha',
        key: dosha.key,
        title: dosha.title,
        content: dosha.content,
        details: { type: 'malefic' },
      });
    }

    await AstrologicalKnowledgeModel.bulkWrite(
      knowledgeData.map((item) => ({
        updateOne: {
          filter: { key: item.key },
          update: { $set: item },
          upsert: true,
        },
      })),
    );
    console.log(`Seeded ${knowledgeData.length} astrological knowledge entries`);

    // Seed Remedies
    console.log('Seeding Remedies...');
    const remedies = [
      {
        category: 'GEMSTONE',
        name: 'Ruby (Manik)',
        description: 'Strengthens Sun, brings vitality and confidence.',
        benefits: ['Enhances leadership', 'Improves health', 'Boosts confidence'],
        instructions: 'Wear in gold ring on Sunday morning on ring finger.',
      },
      {
        category: 'GEMSTONE',
        name: 'Pearl (Moti)',
        description: 'Strengthens Moon, promotes emotional stability.',
        benefits: ['Calms mind', 'Improves sleep', 'Enhances intuition'],
        instructions: 'Wear in silver ring on Monday morning on little finger.',
      },
      {
        category: 'GEMSTONE',
        name: 'Red Coral (Moonga)',
        description: 'Strengthens Mars, boosts energy and courage.',
        benefits: ['Increases energy', 'Reduces anger', 'Protects from enemies'],
        instructions: 'Wear in copper/gold ring on Tuesday morning on ring finger.',
      },
      {
        category: 'MANTRA',
        name: 'Gayatri Mantra',
        description: 'Universal mantra for spiritual growth and Sun strengthening.',
        benefits: ['Spiritual awakening', 'Mental clarity', 'Divine protection'],
        instructions: 'Chant 108 times daily at sunrise facing east.',
      },
      {
        category: 'MANTRA',
        name: 'Mahamrityunjaya Mantra',
        description: 'Powerful mantra for health, longevity, and overcoming obstacles.',
        benefits: ['Healing', 'Protection', 'Overcoming fear of death'],
        instructions: 'Chant 108 times daily, especially during illness or difficulty.',
      },
      {
        category: 'CHARITY',
        name: 'Donate on Saturdays',
        description: 'Give food, clothes, or money to poor on Saturdays to strengthen Saturn.',
        benefits: ['Reduces Saturn malefic effects', 'Brings blessings', 'Improves karma'],
        instructions: 'Donate black sesame seeds, iron items, or oil to needy on Saturdays.',
      },
      {
        category: 'RITUAL',
        name: 'Hanuman Puja',
        description: 'Worship Lord Hanuman to strengthen Mars and remove obstacles.',
        benefits: ['Courage', 'Protection', 'Success in endeavors'],
        instructions: 'Visit Hanuman temple on Tuesdays and Saturdays, offer sindoor and oil.',
      },
      {
        category: 'RITUAL',
        name: 'Navagraha Puja',
        description: 'Worship all nine planets to balance planetary influences.',
        benefits: ['Harmonizes all planetary energies', 'Overall well-being', 'Success'],
        instructions: 'Perform during eclipses or on specific muhurat days with priest.',
      },
      {
        category: 'FASTING',
        name: 'Monday Fast',
        description: 'Fast on Mondays to strengthen Moon and receive Lord Shiva blessings.',
        benefits: ['Mental peace', 'Emotional stability', 'Fulfillment of desires'],
        instructions: 'Consume only fruits and milk, break fast after sunset prayers.',
      },
      {
        category: 'FASTING',
        name: 'Thursday Fast',
        description: 'Fast on Thursdays for Jupiter blessings, wisdom, and prosperity.',
        benefits: ['Wisdom', 'Wealth', 'Knowledge', 'Good fortune'],
        instructions: 'Wear yellow, eat banana/gram, worship with turmeric.',
      },
      {
        category: 'LIFESTYLE',
        name: 'Surya Namaskar',
        description: 'Sun salutations to strengthen Sun and improve health.',
        benefits: ['Physical fitness', 'Vitality', 'Mental clarity', 'Sun strengthening'],
        instructions: 'Perform 12 rounds daily at sunrise facing east.',
      },
    ];

    await RemedyModel.bulkWrite(
      remedies.map((item) => ({
        updateOne: {
          filter: { name: item.name },
          update: { $set: item } as any,
          upsert: true,
        },
      })),
    );
    console.log(`Seeded ${remedies.length} remedies`);

    // Seed Offer Codes
    console.log('Seeding Offer Codes...');
    const offers = [
      {
        code: 'WELCOME50',
        type: 'PERCENTAGE',
        value: 50,
        maxUses: 1000,
        usedCount: 0,
        validFrom: new Date(),
        validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year from now
        isActive: true,
      },
      {
        code: 'FIRST100',
        type: 'FIXED',
        value: 100,
        maxUses: 500,
        usedCount: 0,
        validFrom: new Date(),
        validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        isActive: true,
      },
    ];

    await OfferCodeModel.bulkWrite(
      offers.map((item) => ({
        updateOne: {
          filter: { code: item.code },
          update: { $set: item },
          upsert: true,
        },
      })),
    );
    console.log(`Seeded ${offers.length} offer codes`);

    console.log('✅ Seed completed successfully!');
  } catch (error) {
    console.error('❌ Seed failed:', error);
    process.exit(1);
  } finally {
    await connection.close();
    console.log('Disconnected from MongoDB');
    process.exit(0);
  }
}

// Run seed
seed();
