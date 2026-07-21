import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';

interface BirthData {
  day: number;
  month: number;
  year: number;
  hour: number;
  min: number;
  lat: number;
  lon: number;
  tzone: number;
}

interface DailyHoroscopePrediction {
  personal_life: string;
  profession: string;
  health: string;
  emotions: string;
  travel: string;
  luck: string;
}

interface PlanetData {
  name: string;
  fullDegree: number;
  normDegree: number;
  speed: number;
  isRetro: string;
  sign: string;
  signLord: string;
  nakshatra: string;
  nakshatraLord: string;
  nakshatra_pad: number;
  house: number;
}

interface AstroDetails {
  ascendant: number;
  Varna: string;
  Vashya: string;
  Yoni: string;
  Gan: string;
  Nadi: string;
  SignLord: string;
  sign: string;
  Naksahtra: string;
  NaksahtraLord: string;
  Charan: number;
  Yog: string;
  Karan: string;
  Tithi: string;
}

interface DashaEntry {
  planet: string;
  start: string;
  end: string;
}

interface KootaScore {
  description: string;
  male_koot_attribute: string;
  female_koot_attribute: string;
  total_points: number;
  received_points: number;
}

interface MatchingData {
  m_day: number;
  m_month: number;
  m_year: number;
  m_hour: number;
  m_min: number;
  m_lat: number;
  m_lon: number;
  m_tzone: number;
  f_day: number;
  f_month: number;
  f_year: number;
  f_hour: number;
  f_min: number;
  f_lat: number;
  f_lon: number;
  f_tzone: number;
}

interface PanchangData {
  tithi: string;
  nakshatra: string;
  yog: string;
  karan: string;
  sunrise: string;
  sunset: string;
  moonrise: string;
  moonset: string;
  vedic_sunrise: string;
  vedic_sunset: string;
  day: string;
  advanced_details?: {
    tithi_number: number;
    nakshatra_number: number;
    rashi: string;
    paksha: string;
  };
}

@Injectable()
export class AstrologyApiService {
  private readonly logger = new Logger(AstrologyApiService.name);
  private readonly apiClient: AxiosInstance;
  private readonly baseUrl = 'https://json.astrologyapi.com/v1';

  constructor(private configService: ConfigService) {
    const apiToken = this.configService.get<string>('ASTROLOGY_API_TOKEN');

    if (!apiToken) {
      this.logger.warn('ASTROLOGY_API_TOKEN not configured - AstrologyAPI calls will fail');
    }

    this.apiClient = axios.create({
      baseURL: this.baseUrl,
      headers: {
        'x-astrologyapi-key': apiToken || '',
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });

    // Response interceptor for error handling
    this.apiClient.interceptors.response.use(
      (response) => response,
      (error) => {
        this.logger.error(`AstrologyAPI request failed: ${error.message}`, error.response?.data);
        throw error;
      },
    );
  }

  private getTimezoneOffset(timeZone: string, date: Date = new Date()): number {
    try {
      const tzString = date.toLocaleString('en-US', { timeZone });
      const localDate = new Date(tzString);
      const utcDate = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }));
      const diffMs = localDate.getTime() - utcDate.getTime();
      const offsetHours = diffMs / (1000 * 60 * 60);
      return Math.round(offsetHours * 10) / 10;
    } catch (err) {
      this.logger.error(
        `Failed to calculate timezone offset for ${timeZone}: ${(err as any).message}`,
      );
      return 5.5; // Fallback to Indian Standard Time
    }
  }

  /**
   * Helper method to build birth data parameters from user input
   */
  buildBirthParams(
    dateOfBirth: string, // YYYY-MM-DD
    timeOfBirth: string, // HH:MM
    lat: number,
    lon: number,
    timezone: string, // e.g., "5.5" or "Asia/Kolkata"
  ): BirthData {
    const [year, month, day] = dateOfBirth.split('-').map(Number);
    const [hour, min] = timeOfBirth.split(':').map(Number);

    let tzone = parseFloat(timezone);
    if (isNaN(tzone)) {
      const date = new Date(year, month - 1, day, hour, min);
      tzone = this.getTimezoneOffset(timezone, date);
    }

    return {
      day,
      month,
      year,
      hour,
      min,
      lat,
      lon,
      tzone,
    };
  }

  /**
   * Get daily horoscope prediction for a zodiac sign
   * @param zodiacName - lowercase zodiac sign (e.g., "aries", "taurus")
   */
  async getDailyHoroscope(zodiacName: string): Promise<DailyHoroscopePrediction> {
    try {
      this.logger.log(`[APIUSAGE] Fetching daily horoscope for: ${zodiacName}`);
      const response = await this.apiClient.post(
        `/sun_sign_prediction/daily/${zodiacName.toLowerCase()}`,
        { timezone: 5.5 },
      );

      const data = response.data;
      this.logger.log(`[APIUSAGE] ✓ Successfully fetched daily horoscope for: ${zodiacName}`);

      return {
        personal_life: data.prediction?.personal_life || '',
        profession: data.prediction?.profession || '',
        health: data.prediction?.health || '',
        emotions: data.prediction?.emotions || '',
        travel: data.prediction?.travel || '',
        luck: data.prediction?.luck || '',
      };
    } catch (error) {
      this.logger.error(
        `[APIUSAGE] ✗ Failed to fetch daily horoscope for ${zodiacName}:`,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  /**
   * Get planetary positions for birth data
   */
  async getPlanets(birthData: BirthData): Promise<PlanetData[]> {
    try {
      this.logger.log(
        `[APIUSAGE] Fetching planets for: ${birthData.year}-${birthData.month}-${birthData.day}`,
      );
      const response = await this.apiClient.post('/planets', birthData);
      this.logger.log(
        `[APIUSAGE] ✓ Successfully fetched planets (${response.data?.length || 0} planets)`,
      );
      return response.data || [];
    } catch (error) {
      this.logger.error(
        `[APIUSAGE] ✗ Failed to fetch planets:`,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  /**
   * Get astrological details (ascendant, nakshatra, etc.)
   */
  async getAstroDetails(birthData: BirthData): Promise<AstroDetails> {
    try {
      this.logger.log(
        `[APIUSAGE] Fetching astro details for: ${birthData.year}-${birthData.month}-${birthData.day}`,
      );
      const response = await this.apiClient.post('/astro_details', birthData);
      this.logger.log(`[APIUSAGE] ✓ Successfully fetched astro details`);
      return response.data || {};
    } catch (error) {
      this.logger.error(
        `[APIUSAGE] ✗ Failed to fetch astro details:`,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  /**
   * Get current Vimshottari Dasha
   */
  async getCurrentVDasha(birthData: BirthData): Promise<any> {
    try {
      this.logger.log(
        `[APIUSAGE] Fetching current vdasha for: ${birthData.year}-${birthData.month}-${birthData.day}`,
      );
      const response = await this.apiClient.post('/current_vdasha', birthData);
      this.logger.log(`[APIUSAGE] ✓ Successfully fetched current vdasha`);
      return response.data || {};
    } catch (error) {
      this.logger.error(
        `[APIUSAGE] ✗ Failed to fetch current vdasha:`,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  /**
   * Get all major Vimshottari Dasha periods
   */
  async getMajorVDasha(birthData: BirthData): Promise<DashaEntry[]> {
    try {
      this.logger.log(
        `[APIUSAGE] Fetching major vdasha for: ${birthData.year}-${birthData.month}-${birthData.day}`,
      );
      const response = await this.apiClient.post('/major_vdasha', birthData);
      this.logger.log(
        `[APIUSAGE] ✓ Successfully fetched major vdasha (${response.data?.length || 0} periods)`,
      );
      return response.data || [];
    } catch (error) {
      this.logger.error(
        `[APIUSAGE] ✗ Failed to fetch major vdasha:`,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  /**
   * Get Ashtakoota matching points for compatibility
   */
  async getMatchAshtakootPoints(
    maleData: BirthData,
    femaleData: BirthData,
  ): Promise<{ total: number; scores: KootaScore[] }> {
    try {
      this.logger.log(
        `[APIUSAGE] Fetching Ashtakoota match for: ${maleData.year}-${maleData.month}-${maleData.day} & ${femaleData.year}-${femaleData.month}-${femaleData.day}`,
      );
      const matchingData: MatchingData = {
        m_day: maleData.day,
        m_month: maleData.month,
        m_year: maleData.year,
        m_hour: maleData.hour,
        m_min: maleData.min,
        m_lat: maleData.lat,
        m_lon: maleData.lon,
        m_tzone: maleData.tzone,
        f_day: femaleData.day,
        f_month: femaleData.month,
        f_year: femaleData.year,
        f_hour: femaleData.hour,
        f_min: femaleData.min,
        f_lat: femaleData.lat,
        f_lon: femaleData.lon,
        f_tzone: femaleData.tzone,
      };

      const response = await this.apiClient.post('/match_ashtakoot_points', matchingData);
      const data = response.data;

      let totalPoints = 0;
      if (data.total) {
        if (typeof data.total === 'object') {
          totalPoints = data.total.received_points || 0;
        } else {
          totalPoints = Number(data.total) || 0;
        }
      }

      this.logger.log(
        `[APIUSAGE] ✓ Successfully fetched Ashtakoota match (score: ${totalPoints}/36)`,
      );

      return {
        total: totalPoints,
        scores: data.koota || [],
      };
    } catch (error) {
      this.logger.error(
        `[APIUSAGE] ✗ Failed to fetch match ashtakoot points:`,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }

  /**
   * Get basic panchang for a date and location
   */
  async getBasicPanchang(birthData: BirthData): Promise<PanchangData> {
    try {
      this.logger.log(
        `[APIUSAGE] Fetching basic panchang for: ${birthData.year}-${birthData.month}-${birthData.day} (${birthData.lat}, ${birthData.lon})`,
      );
      const response = await this.apiClient.post('/basic_panchang', birthData);
      this.logger.log(`[APIUSAGE] ✓ Successfully fetched basic panchang`);
      return response.data || {};
    } catch (error) {
      this.logger.error(
        `[APIUSAGE] ✗ Failed to fetch basic panchang:`,
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    }
  }
}
