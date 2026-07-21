import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Horoscope, BirthProfile } from '../../common/database/schemas';
import { AiService } from '../ai/ai.service';
import { AstrologyApiService } from '../../common/services/astrology-api.service';

const SIGNS = [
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

// Zodiac sign date ranges (month-day)
const ZODIAC_RANGES = [
  { sign: 'CAPRICORN', start: [12, 22], end: [1, 19] },
  { sign: 'AQUARIUS', start: [1, 20], end: [2, 18] },
  { sign: 'PISCES', start: [2, 19], end: [3, 20] },
  { sign: 'ARIES', start: [3, 21], end: [4, 19] },
  { sign: 'TAURUS', start: [4, 20], end: [5, 20] },
  { sign: 'GEMINI', start: [5, 21], end: [6, 20] },
  { sign: 'CANCER', start: [6, 21], end: [7, 22] },
  { sign: 'LEO', start: [7, 23], end: [8, 22] },
  { sign: 'VIRGO', start: [8, 23], end: [9, 22] },
  { sign: 'LIBRA', start: [9, 23], end: [10, 22] },
  { sign: 'SCORPIO', start: [10, 23], end: [11, 21] },
  { sign: 'SAGITTARIUS', start: [11, 22], end: [12, 21] },
];

@Injectable()
export class HoroscopeService {
  private readonly logger = new Logger(HoroscopeService.name);
  private generatingToday = false; // Lock to prevent concurrent generation

  constructor(
    @InjectModel(Horoscope.name) private horoscopeModel: Model<Horoscope>,
    @InjectModel(BirthProfile.name) private birthProfileModel: Model<BirthProfile>,
    private ai: AiService,
    private astrologyApi: AstrologyApiService,
  ) {}

  async getHoroscope(sign: string, period: string, date?: string) {
    const targetDate = date ? new Date(date) : new Date();
    targetDate.setHours(0, 0, 0, 0);

    let horoscope = await this.horoscopeModel
      .findOne({
        sign: sign as any,
        period: period as any,
        date: targetDate,
      })
      .exec();

    if (horoscope) {
      return { success: true, data: horoscope };
    }

    // If not found and requesting today's daily horoscope, auto-generate just this sign
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const isToday = targetDate.getTime() === today.getTime();
    const isDaily = period.toUpperCase() === 'DAILY';

    if (!horoscope && isToday && isDaily) {
      this.logger.log(`Horoscope not found for ${sign}, generating from AstrologyAPI...`);

      try {
        horoscope = await this.generateSingleHoroscope(sign);
        return { success: true, data: horoscope };
      } catch (error) {
        this.logger.error('Failed to auto-generate horoscope', error);
        return {
          success: false,
          message: 'Failed to generate horoscope. Please try again later.',
          data: null,
        };
      }
    }

    return { success: true, data: null, message: 'Horoscope not yet generated for this date' };
  }

  async getTodayAllHoroscopes() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let horoscopes = await this.horoscopeModel
      .find({
        period: 'DAILY',
        date: today,
      })
      .exec();

    // If no horoscopes exist for today, generate them automatically
    if (horoscopes.length === 0) {
      this.logger.log('No horoscopes found for today, triggering automatic generation...');

      try {
        await this.generateDailyHoroscopes();

        // Fetch again after generation
        horoscopes = await this.horoscopeModel
          .find({
            period: 'DAILY',
            date: today,
          })
          .exec();
      } catch (error) {
        this.logger.error('Failed to auto-generate horoscopes', error);
        return {
          success: false,
          message: "Failed to generate today's horoscopes. Please try again later.",
          data: [],
        };
      }
    }

    return {
      success: true,
      data: horoscopes,
      count: horoscopes.length,
    };
  }

  async getTodayMyHoroscope(userId: string) {
    // Find user's default birth profile
    let birthProfile = await this.birthProfileModel.findOne({ userId, isDefault: true }).exec();

    if (!birthProfile) {
      // Fallback to any birth profile if no default is set
      birthProfile = await this.birthProfileModel.findOne({ userId }).sort({ createdAt: 1 }).exec();

      if (!birthProfile) {
        throw new NotFoundException(
          'No birth profile found. Please add your birth details in your profile.',
        );
      }
    }

    // Calculate zodiac sign from birth date
    const zodiacSign = this.calculateZodiacSign(birthProfile.dateOfBirth);

    // Get today's horoscope for that sign
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let horoscope = await this.horoscopeModel
      .findOne({
        sign: zodiacSign,
        period: 'DAILY',
        date: today,
      })
      .exec();

    // If no horoscope exists for today, generate them automatically
    if (!horoscope) {
      this.logger.log(
        `No horoscope found for ${zodiacSign} today, triggering automatic generation...`,
      );

      try {
        await this.generateDailyHoroscopes();

        // Fetch again after generation
        horoscope = await this.horoscopeModel
          .findOne({
            sign: zodiacSign,
            period: 'DAILY',
            date: today,
          })
          .exec();
      } catch (error) {
        this.logger.error('Failed to auto-generate horoscopes', error);
        return {
          success: false,
          message: "Failed to generate today's horoscope. Please try again later.",
          data: null,
          zodiacSign,
        };
      }
    }

    return {
      success: true,
      data: horoscope,
      zodiacSign,
    };
  }

  private calculateZodiacSign(birthDate: Date): string {
    const month = birthDate.getMonth() + 1; // getMonth() returns 0-11
    const day = birthDate.getDate();

    for (const range of ZODIAC_RANGES) {
      const [startMonth, startDay] = range.start;
      const [endMonth, endDay] = range.end;

      // Handle signs that span across year boundary (e.g., Capricorn)
      if (startMonth > endMonth) {
        if ((month === startMonth && day >= startDay) || (month === endMonth && day <= endDay)) {
          return range.sign;
        }
      } else {
        if (
          (month === startMonth && day >= startDay) ||
          (month === endMonth && day <= endDay) ||
          (month > startMonth && month < endMonth)
        ) {
          return range.sign;
        }
      }
    }

    return 'ARIES'; // Fallback
  }

  private formatPredictions(predictions: any): string {
    const sections = [];

    if (predictions.personal_life) {
      sections.push(`Personal Life: ${predictions.personal_life}`);
    }
    if (predictions.profession) {
      sections.push(`Career: ${predictions.profession}`);
    }
    if (predictions.health) {
      sections.push(`Health: ${predictions.health}`);
    }
    if (predictions.emotions) {
      sections.push(`Emotions: ${predictions.emotions}`);
    }
    if (predictions.travel) {
      sections.push(`Travel: ${predictions.travel}`);
    }
    if (predictions.luck) {
      sections.push(`Luck: ${predictions.luck}`);
    }

    return sections.join('\n\n');
  }

  /**
   * Generate horoscope for a single zodiac sign
   */
  async generateSingleHoroscope(sign: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const signMapping: Record<string, string> = {
      ARIES: 'aries',
      TAURUS: 'taurus',
      GEMINI: 'gemini',
      CANCER: 'cancer',
      LEO: 'leo',
      VIRGO: 'virgo',
      LIBRA: 'libra',
      SCORPIO: 'scorpio',
      SAGITTARIUS: 'sagittarius',
      CAPRICORN: 'capricorn',
      AQUARIUS: 'aquarius',
      PISCES: 'pisces',
    };

    try {
      const apiSign = signMapping[sign] || sign.toLowerCase();
      const predictions = await this.astrologyApi.getDailyHoroscope(apiSign);

      // Combine predictions into readable content
      const content = this.formatPredictions(predictions);

      const horoscope = await this.horoscopeModel.create({
        sign: sign as any,
        period: 'DAILY',
        date: today,
        content,
        predictions, // Store raw API predictions
        luckyNumber: Math.floor(Math.random() * 99) + 1,
        luckyColor: ['Red', 'Blue', 'Green', 'Yellow', 'Purple', 'Orange', 'White', 'Pink'][
          Math.floor(Math.random() * 8)
        ],
        mood: ['Happy', 'Energetic', 'Calm', 'Focused', 'Creative', 'Romantic'][
          Math.floor(Math.random() * 6)
        ],
        rating: Math.floor(Math.random() * 3) + 3,
      });

      this.logger.log(`Generated horoscope for ${sign}`);
      return horoscope;
    } catch (error) {
      this.logger.error(
        `Failed to generate horoscope for ${sign}:`,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  @Cron('0 2 * * *') // Daily at 2 AM
  async generateDailyHoroscopes() {
    // Check if already generating to prevent concurrent generation
    if (this.generatingToday) {
      this.logger.log('Generation already in progress, skipping...');
      return {
        success: true,
        message: 'Generation already in progress',
        inProgress: true,
      };
    }

    this.logger.log('Generating daily horoscopes...');
    this.generatingToday = true;

    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const existing = await this.horoscopeModel.findOne({ period: 'DAILY', date: today }).exec();
      if (existing) {
        this.logger.log('Daily horoscopes already exist for today');
        return {
          success: true,
          message: 'Daily horoscopes already exist for today',
          alreadyExists: true,
        };
      }

      // Generate horoscopes for all 12 signs using AstrologyAPI
      const created = [];
      const signMapping: Record<string, string> = {
        ARIES: 'aries',
        TAURUS: 'taurus',
        GEMINI: 'gemini',
        CANCER: 'cancer',
        LEO: 'leo',
        VIRGO: 'virgo',
        LIBRA: 'libra',
        SCORPIO: 'scorpio',
        SAGITTARIUS: 'sagittarius',
        CAPRICORN: 'capricorn',
        AQUARIUS: 'aquarius',
        PISCES: 'pisces',
      };

      for (const sign of SIGNS) {
        try {
          const apiSign = signMapping[sign] || sign.toLowerCase();
          const predictions = await this.astrologyApi.getDailyHoroscope(apiSign);

          // Combine predictions into readable content
          const content = this.formatPredictions(predictions);

          const horoscope = await this.horoscopeModel.create({
            sign: sign as any,
            period: 'DAILY',
            date: today,
            content,
            predictions, // Store raw API predictions
            luckyNumber: Math.floor(Math.random() * 99) + 1,
            luckyColor: ['Red', 'Blue', 'Green', 'Yellow', 'Purple', 'Orange', 'White', 'Pink'][
              Math.floor(Math.random() * 8)
            ],
            mood: ['Happy', 'Energetic', 'Calm', 'Focused', 'Creative', 'Romantic'][
              Math.floor(Math.random() * 6)
            ],
            rating: Math.floor(Math.random() * 3) + 3,
          });
          created.push(horoscope);
        } catch (error) {
          this.logger.error(
            `Failed to generate horoscope for ${sign}:`,
            error instanceof Error ? error.message : 'Unknown error',
          );
          // Continue with other signs even if one fails
        }
      }

      this.logger.log(`Daily horoscopes generated successfully: ${created.length} signs`);
      return {
        success: true,
        message: 'Daily horoscopes generated successfully',
        data: created,
        count: created.length,
      };
    } catch (error) {
      this.logger.error('Failed to generate daily horoscopes', error);
      return {
        success: false,
        message: 'Failed to generate daily horoscopes',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    } finally {
      this.generatingToday = false;
    }
  }

  @Cron('0 1 * * 1') // Weekly on Monday at 1 AM
  async generateWeeklyHoroscopes() {
    this.logger.log('Generating weekly horoscopes...');
    const monday = new Date();
    monday.setHours(0, 0, 0, 0);

    try {
      const horoscopes = await this.ai.generateHoroscopes(
        'weekly',
        monday.toISOString().split('T')[0]!,
      );
      for (const [sign, content] of horoscopes) {
        await this.horoscopeModel
          .findOneAndUpdate(
            { sign: sign as any, period: 'WEEKLY', date: monday },
            { content },
            { upsert: true, new: true },
          )
          .exec();
      }
    } catch (error) {
      this.logger.error('Failed to generate weekly horoscopes', error);
    }
  }
}
