import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Kundali } from '../../common/database/schemas/kundali.schema';
import { BirthProfile } from '../../common/database/schemas/birth-profile.schema';
import { EphemerisService } from './ephemeris.service';
import { MatchingService } from './matching.service';
import { AiService } from '../ai/ai.service';
import { AstrologyApiService } from '../../common/services/astrology-api.service';
import { GenerateKundaliDto } from './dto/generate-kundali.dto';
import { MatchKundaliDto } from './dto/match-kundali.dto';
import { GeocodingService } from '../../common/services/geocoding.service';

@Injectable()
export class KundaliService {
  private readonly logger = new Logger(KundaliService.name);

  constructor(
    @InjectModel(Kundali.name) private kundaliModel: Model<Kundali>,
    @InjectModel(BirthProfile.name) private birthProfileModel: Model<BirthProfile>,
    private ephemeris: EphemerisService,
    private matching: MatchingService,
    private ai: AiService,
    private astrologyApi: AstrologyApiService,
    private geocoding: GeocodingService,
  ) {}

  private flattenKundali(doc: any) {
    const obj = doc.toJSON ? doc.toJSON() : { ...doc };
    if (obj.chartData) {
      obj.planets = obj.chartData.planets;
      obj.houses = obj.chartData.houses;
      obj.ascendant = obj.chartData.ascendant;
      delete obj.chartData;
    }
    return obj;
  }

  private normalizeSign(sign: string): string {
    const signMap: Record<string, string> = {
      Aries: 'ARIES',
      Taurus: 'TAURUS',
      Gemini: 'GEMINI',
      Cancer: 'CANCER',
      Leo: 'LEO',
      Virgo: 'VIRGO',
      Libra: 'LIBRA',
      Scorpio: 'SCORPIO',
      Sagittarius: 'SAGITTARIUS',
      Capricorn: 'CAPRICORN',
      Aquarius: 'AQUARIUS',
      Pisces: 'PISCES',
    };
    return signMap[sign] || sign.toUpperCase();
  }

  private normalizePlanet(name: string): string {
    const planetMap: Record<string, string> = {
      Sun: 'SUN',
      Moon: 'MOON',
      Mars: 'MARS',
      Mercury: 'MERCURY',
      Jupiter: 'JUPITER',
      Venus: 'VENUS',
      Saturn: 'SATURN',
      Rahu: 'RAHU',
      Ketu: 'KETU',
    };
    return planetMap[name] || name.toUpperCase();
  }

  private mapApiPlanetsToOurFormat(apiPlanets: any[]): any[] {
    return apiPlanets
      .filter((p) => p.name !== 'Ascendant')
      .map((p) => ({
        planet: this.normalizePlanet(p.name),
        sign: this.normalizeSign(p.sign),
        house: p.house,
        degree: p.normDegree || p.fullDegree,
        nakshatra: p.nakshatra?.toUpperCase() || '',
        nakshatraPada: p.nakshatra_pad || 0,
        isRetrograde: p.isRetro === 'true' || p.isRetro === true,
        nakshatraLord: p.nakshatraLord?.toUpperCase() || '',
      }));
  }

  private buildHousesFromPlanets(apiPlanets: any[]): any[] {
    const signLords: Record<string, string> = {
      ARIES: 'MARS',
      TAURUS: 'VENUS',
      GEMINI: 'MERCURY',
      CANCER: 'MOON',
      LEO: 'SUN',
      VIRGO: 'MERCURY',
      LIBRA: 'VENUS',
      SCORPIO: 'MARS',
      SAGITTARIUS: 'JUPITER',
      CAPRICORN: 'SATURN',
      AQUARIUS: 'SATURN',
      PISCES: 'JUPITER',
    };

    const houses = Array.from({ length: 12 }, (_, i) => ({
      house: i + 1,
      houseNumber: i + 1,
      sign: '',
      lord: '',
      planets: [] as string[],
    }));

    apiPlanets.forEach((p) => {
      if (p.house >= 1 && p.house <= 12) {
        houses[p.house - 1].planets.push(this.normalizePlanet(p.name));
        if (!houses[p.house - 1].sign) {
          const sign = this.normalizeSign(p.sign);
          houses[p.house - 1].sign = sign;
          houses[p.house - 1].lord = signLords[sign] || 'SUN';
        }
      }
    });

    return houses;
  }

  private mapApiDashasToOurFormat(majorDashas: any[]): any[] {
    if (!Array.isArray(majorDashas)) return [];

    return majorDashas.map((d) => ({
      planet: this.normalizePlanet(d.planet || d.dasha || ''),
      startDate: d.start || '',
      endDate: d.end || '',
    }));
  }

  async generate(userId: string, dto: GenerateKundaliDto) {
    let birthData: {
      dateOfBirth: string;
      timeOfBirth: string;
      latitude: number;
      longitude: number;
      timezone: string;
      birthProfileId?: string;
    };

    if (dto.birthProfileId) {
      const profile = await this.birthProfileModel.findById(dto.birthProfileId).exec();
      if (!profile) throw new NotFoundException('Birth profile not found');
      birthData = {
        dateOfBirth: profile.dateOfBirth.toISOString().split('T')[0]!,
        timeOfBirth: profile.timeOfBirth,
        latitude: profile.latitude,
        longitude: profile.longitude,
        timezone: profile.timezone,
        birthProfileId: profile._id.toString(),
      };
    } else {
      // Auto-geocode placeOfBirth for manual submissions if placeOfBirth is provided
      let lat = dto.latitude;
      let lon = dto.longitude;
      let tz = dto.timezone;

      if (dto.placeOfBirth) {
        try {
          const coords = await this.geocoding.geocode(dto.placeOfBirth);
          if (coords) {
            lat = coords.latitude;
            lon = coords.longitude;
            tz = coords.timezone;
          }
        } catch (err) {
          this.logger.error(
            `Geocoding failed during manual kundali generation: ${(err as any).message}`,
          );
        }
      }

      birthData = {
        dateOfBirth: dto.dateOfBirth!,
        timeOfBirth: dto.timeOfBirth!,
        latitude: lat!,
        longitude: lon!,
        timezone: tz!,
      };
    }

    // Build birth params for AstrologyAPI
    const apiParams = this.astrologyApi.buildBirthParams(
      birthData.dateOfBirth,
      birthData.timeOfBirth,
      birthData.latitude,
      birthData.longitude,
      birthData.timezone,
    );

    // Fetch data from AstrologyAPI
    const [apiPlanets, apiAstroDetails, currentDasha, majorDashas] = await Promise.all([
      this.astrologyApi.getPlanets(apiParams),
      this.astrologyApi.getAstroDetails(apiParams),
      this.astrologyApi.getCurrentVDasha(apiParams),
      this.astrologyApi.getMajorVDasha(apiParams),
    ]);

    // Map API planets to our format
    const planets = this.mapApiPlanetsToOurFormat(apiPlanets);

    // Map ascendant from API
    const apiAscendant = apiPlanets.find((p) => p.name === 'Ascendant');
    const ascendant = {
      sign: apiAscendant
        ? this.normalizeSign(apiAscendant.sign)
        : this.normalizeSign(String(apiAstroDetails.ascendant)),
      degree: apiAscendant ? apiAscendant.normDegree || apiAscendant.fullDegree || 0 : 0,
    };

    // Build houses from planets (group by house)
    const houses = this.buildHousesFromPlanets(apiPlanets);

    // Map dashas from API
    const dashas = this.mapApiDashasToOurFormat(majorDashas);

    // Use EphemerisService for yoga/dosha detection (using API planet data)
    const yogas = this.ephemeris.detectYogas(planets, houses);
    const doshas = this.ephemeris.detectDoshas(planets, houses, ascendant);

    const kundali = await this.kundaliModel.create({
      userId,
      birthProfileId: birthData.birthProfileId || dto.birthProfileId || undefined,
      chartData: JSON.parse(JSON.stringify({ planets, houses, ascendant })),
      dashas,
      yogas,
      doshas,
      ashtakavarga: this.ephemeris.calculateAshtakavarga(planets),
    });

    // Queue async AI interpretation
    this.ai.generateInterpretation(kundali._id.toString()).catch(console.error);

    return { success: true, data: this.flattenKundali(kundali) };
  }

  async getKundali(userId: string, id: string) {
    const kundali = await this.kundaliModel.findById(id).populate('birthProfileId').exec();
    if (!kundali) throw new NotFoundException('Kundali not found');
    return { success: true, data: this.flattenKundali(kundali) };
  }

  async getInterpretation(kundaliId: string) {
    const interpretation = await this.ai.getOrGenerateInterpretation(kundaliId);
    return { success: true, data: { interpretation } };
  }

  async listKundalis(userId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [kundalis, total] = await Promise.all([
      this.kundaliModel
        .find({ userId })
        .populate('birthProfileId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.kundaliModel.countDocuments({ userId }).exec(),
    ]);
    return {
      success: true,
      data: kundalis.map((k) => this.flattenKundali(k)),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async matchKundalis(userId: string, dto: MatchKundaliDto) {
    const result = await this.matching.performMatch(dto);
    return { success: true, data: result };
  }
}
