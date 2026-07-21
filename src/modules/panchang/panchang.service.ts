import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PanchangEntry } from '../../common/database/schemas/panchang-entry.schema';
import { AstrologyApiService } from '../../common/services/astrology-api.service';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const TITHIS = [
  'PRATIPADA',
  'DWITIYA',
  'TRITIYA',
  'CHATURTHI',
  'PANCHAMI',
  'SHASHTHI',
  'SAPTAMI',
  'ASHTAMI',
  'NAVAMI',
  'DASHAMI',
  'EKADASHI',
  'DWADASHI',
  'TRAYODASHI',
  'CHATURDASHI',
  'PURNIMA',
  'AMAVASYA',
];

@Injectable()
export class PanchangService {
  private readonly logger = new Logger(PanchangService.name);

  constructor(
    @InjectModel(PanchangEntry.name) private panchangEntryModel: Model<PanchangEntry>,
    private astrologyApi: AstrologyApiService,
  ) {}

  private parseTimeToDate(date: Date, timeStr?: string): Date {
    const result = new Date(date);
    if (!timeStr) {
      result.setHours(12, 0, 0, 0);
      return result;
    }
    // Parse time string like "06:15:30" or "06:15"
    const parts = timeStr.split(':');
    const hour = parseInt(parts[0] || '6', 10);
    const minute = parseInt(parts[1] || '0', 10);
    const second = parseInt(parts[2] || '0', 10);

    result.setHours(hour, minute, second, 0);
    return result;
  }

  async getPanchang(dateStr?: string, lat?: number, lng?: number) {
    const date = dateStr ? new Date(dateStr) : new Date();
    date.setHours(0, 0, 0, 0);
    const latitude = lat || 28.6139; // Default: Delhi
    const longitude = lng || 77.209;

    // Check pre-computed cache
    const cached = await this.panchangEntryModel.findOne({ date }).exec();
    if (cached) return { success: true, data: cached.data };

    // Build birth params for AstrologyAPI (using current date at 6 AM)
    const apiParams = this.astrologyApi.buildBirthParams(
      date.toISOString().split('T')[0]!,
      '06:00',
      latitude,
      longitude,
      '5.5', // IST timezone
    );

    // Fetch panchang data from API
    const apiPanchang = await this.astrologyApi.getBasicPanchang(apiParams);

    // Rahu Kaal calculation (based on day of week)
    const dayOfWeek = date.getDay();
    const rahuSlots = [7, 1, 6, 4, 5, 3, 2]; // Slots per weekday
    const slot = rahuSlots[dayOfWeek]!;

    // Parse sunrise from API for rahu kaal calculation
    const sunriseDate = this.parseTimeToDate(date, apiPanchang.sunrise || '06:00');
    const rahuKaalStart = new Date(sunriseDate);
    rahuKaalStart.setMinutes(rahuKaalStart.getMinutes() + slot * 90);
    const rahuKaalEnd = new Date(rahuKaalStart);
    rahuKaalEnd.setMinutes(rahuKaalEnd.getMinutes() + 90);

    // Map API response to our format
    const panchang = {
      date: date.toISOString().split('T')[0],
      location: { latitude, longitude, name: 'Delhi, India' },
      tithi: {
        name: apiPanchang.tithi?.toUpperCase() || 'UNKNOWN',
        paksha: apiPanchang.advanced_details?.paksha?.toUpperCase() || 'SHUKLA',
        endTime: new Date(date.getTime() + 12 * 3600000).toISOString(),
      },
      nakshatra: {
        name: apiPanchang.nakshatra || 'Unknown',
        pada: 1,
        endTime: new Date(date.getTime() + 18 * 3600000).toISOString(),
      },
      yoga: {
        name: apiPanchang.yog || 'Unknown',
        endTime: new Date(date.getTime() + 15 * 3600000).toISOString(),
      },
      karana: {
        name: apiPanchang.karan || 'Unknown',
        endTime: new Date(date.getTime() + 6 * 3600000).toISOString(),
      },
      var: WEEKDAYS[dayOfWeek] || apiPanchang.day,
      sunrise: this.parseTimeToDate(date, apiPanchang.sunrise).toISOString(),
      sunset: this.parseTimeToDate(date, apiPanchang.sunset).toISOString(),
      moonrise: this.parseTimeToDate(date, apiPanchang.moonrise).toISOString(),
      moonset: this.parseTimeToDate(date, apiPanchang.moonset).toISOString(),
      rahuKaal: { start: rahuKaalStart.toISOString(), end: rahuKaalEnd.toISOString() },
      gulikaKaal: { start: rahuKaalStart.toISOString(), end: rahuKaalEnd.toISOString() },
      yamagandam: { start: rahuKaalStart.toISOString(), end: rahuKaalEnd.toISOString() },
      abhijitMuhurat: {
        start: new Date(date.getTime() + 12 * 3600000).toISOString(),
        end: new Date(date.getTime() + 12.5 * 3600000).toISOString(),
      },
    };

    // Cache the result
    await this.panchangEntryModel
      .findOneAndUpdate({ date }, { date, data: panchang as any }, { upsert: true, new: true })
      .exec();

    return { success: true, data: panchang };
  }

  async getFestivals(month?: number, year?: number) {
    const m = month || new Date().getMonth() + 1;
    const y = year || new Date().getFullYear();

    const festivals = [
      {
        name: 'Makar Sankranti',
        date: `${y}-01-14`,
        description: 'Sun enters Capricorn',
        type: 'FESTIVAL',
      },
      {
        name: 'Maha Shivaratri',
        date: `${y}-03-08`,
        description: 'Night of Lord Shiva',
        type: 'FESTIVAL',
      },
      { name: 'Holi', date: `${y}-03-25`, description: 'Festival of Colors', type: 'FESTIVAL' },
      {
        name: 'Ram Navami',
        date: `${y}-04-06`,
        description: 'Birth of Lord Rama',
        type: 'FESTIVAL',
      },
      {
        name: 'Akshaya Tritiya',
        date: `${y}-05-01`,
        description: 'Auspicious day for new beginnings',
        type: 'MUHURAT',
      },
      {
        name: 'Guru Purnima',
        date: `${y}-07-21`,
        description: 'Honoring spiritual teachers',
        type: 'FESTIVAL',
      },
      {
        name: 'Raksha Bandhan',
        date: `${y}-08-19`,
        description: 'Bond of protection',
        type: 'FESTIVAL',
      },
      {
        name: 'Krishna Janmashtami',
        date: `${y}-08-26`,
        description: 'Birth of Lord Krishna',
        type: 'FESTIVAL',
      },
      {
        name: 'Ganesh Chaturthi',
        date: `${y}-09-07`,
        description: 'Birth of Lord Ganesha',
        type: 'FESTIVAL',
      },
      {
        name: 'Navratri',
        date: `${y}-10-03`,
        description: 'Nine nights of Goddess Durga',
        type: 'FESTIVAL',
      },
      {
        name: 'Dussehra',
        date: `${y}-10-12`,
        description: 'Victory of good over evil',
        type: 'FESTIVAL',
      },
      { name: 'Diwali', date: `${y}-11-01`, description: 'Festival of Lights', type: 'FESTIVAL' },
      {
        name: 'Ekadashi',
        date: `${y}-${String(m).padStart(2, '0')}-11`,
        description: 'Monthly fasting day',
        type: 'VRAT',
      },
      {
        name: 'Purnima',
        date: `${y}-${String(m).padStart(2, '0')}-15`,
        description: 'Full Moon',
        type: 'VRAT',
      },
    ];

    const filtered = festivals.filter((f) => {
      const fMonth = parseInt(f.date.split('-')[1]!);
      return fMonth === m;
    });

    return { success: true, data: filtered };
  }

  async findMuhurat(activity: string, startDate: string, endDate: string) {
    // Simplified muhurat finding
    const muhurats = [];
    const start = new Date(startDate);
    const end = new Date(endDate);

    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const dayOfWeek = d.getDay();
      const isAuspicious = [1, 3, 4, 5].includes(dayOfWeek); // Mon, Wed, Thu, Fri

      if (isAuspicious) {
        muhurats.push({
          activity,
          date: d.toISOString().split('T')[0],
          startTime: '06:30',
          endTime: '08:00',
          quality: dayOfWeek === 4 ? 'EXCELLENT' : 'GOOD',
        });
      }
    }

    return { success: true, data: muhurats.slice(0, 10) };
  }
}
