import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { BirthProfile } from '../../common/database/schemas/birth-profile.schema';
import { KundaliMatch } from '../../common/database/schemas/kundali-match.schema';
import { EphemerisService } from './ephemeris.service';
import { AstrologyApiService } from '../../common/services/astrology-api.service';
import { MatchKundaliDto } from './dto/match-kundali.dto';

const NAKSHATRAS = [
  'ASHWINI',
  'BHARANI',
  'KRITTIKA',
  'ROHINI',
  'MRIGASHIRA',
  'ARDRA',
  'PUNARVASU',
  'PUSHYA',
  'ASHLESHA',
  'MAGHA',
  'PURVA_PHALGUNI',
  'UTTARA_PHALGUNI',
  'HASTA',
  'CHITRA',
  'SWATI',
  'VISHAKHA',
  'ANURADHA',
  'JYESHTHA',
  'MOOLA',
  'PURVA_ASHADHA',
  'UTTARA_ASHADHA',
  'SHRAVANA',
  'DHANISHTA',
  'SHATABHISHA',
  'PURVA_BHADRAPADA',
  'UTTARA_BHADRAPADA',
  'REVATI',
];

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

// Varna order (4 groups of 3 signs)
const VARNA = ['BRAHMIN', 'KSHATRIYA', 'VAISHYA', 'SHUDRA'];
const SIGN_VARNA: Record<string, string> = {
  CANCER: 'BRAHMIN',
  SCORPIO: 'BRAHMIN',
  PISCES: 'BRAHMIN',
  LEO: 'KSHATRIYA',
  SAGITTARIUS: 'KSHATRIYA',
  ARIES: 'KSHATRIYA',
  TAURUS: 'VAISHYA',
  VIRGO: 'VAISHYA',
  CAPRICORN: 'VAISHYA',
  GEMINI: 'SHUDRA',
  LIBRA: 'SHUDRA',
  AQUARIUS: 'SHUDRA',
};

// Yoni animals per nakshatra
const NAKSHATRA_YONI = [
  'HORSE',
  'ELEPHANT',
  'GOAT',
  'SERPENT',
  'SERPENT',
  'DOG',
  'CAT',
  'GOAT',
  'CAT',
  'RAT',
  'RAT',
  'COW',
  'BUFFALO',
  'TIGER',
  'BUFFALO',
  'TIGER',
  'DEER',
  'DEER',
  'DOG',
  'MONKEY',
  'MONGOOSE',
  'MONKEY',
  'LION',
  'HORSE',
  'LION',
  'COW',
  'ELEPHANT',
];

// Gana classification
const NAKSHATRA_GANA = [
  'DEVA',
  'MANUSHYA',
  'RAKSHASA',
  'MANUSHYA',
  'DEVA',
  'MANUSHYA',
  'DEVA',
  'DEVA',
  'RAKSHASA',
  'RAKSHASA',
  'MANUSHYA',
  'MANUSHYA',
  'DEVA',
  'RAKSHASA',
  'DEVA',
  'RAKSHASA',
  'DEVA',
  'RAKSHASA',
  'RAKSHASA',
  'MANUSHYA',
  'MANUSHYA',
  'DEVA',
  'RAKSHASA',
  'RAKSHASA',
  'MANUSHYA',
  'MANUSHYA',
  'DEVA',
];

// Nadi classification
const NAKSHATRA_NADI = [
  'VATA',
  'PITTA',
  'KAPHA',
  'KAPHA',
  'PITTA',
  'VATA',
  'VATA',
  'PITTA',
  'KAPHA',
  'KAPHA',
  'PITTA',
  'VATA',
  'VATA',
  'PITTA',
  'KAPHA',
  'KAPHA',
  'PITTA',
  'VATA',
  'VATA',
  'PITTA',
  'KAPHA',
  'KAPHA',
  'PITTA',
  'VATA',
  'VATA',
  'PITTA',
  'KAPHA',
];

const NAKSHATRA_LORDS = [
  'KETU',
  'VENUS',
  'SUN',
  'MOON',
  'MARS',
  'RAHU',
  'JUPITER',
  'SATURN',
  'MERCURY',
  'KETU',
  'VENUS',
  'SUN',
  'MOON',
  'MARS',
  'RAHU',
  'JUPITER',
  'SATURN',
  'MERCURY',
  'KETU',
  'VENUS',
  'SUN',
  'MOON',
  'MARS',
  'RAHU',
  'JUPITER',
  'SATURN',
  'MERCURY',
];

@Injectable()
export class MatchingService {
  constructor(
    @InjectModel(BirthProfile.name) private birthProfileModel: Model<BirthProfile>,
    @InjectModel(KundaliMatch.name) private kundaliMatchModel: Model<KundaliMatch>,
    private ephemeris: EphemerisService,
    private astrologyApi: AstrologyApiService,
  ) {}

  async performMatch(dto: MatchKundaliDto) {
    let kootas: any[];
    let totalScore: number;
    let marsHouseA: number = 1;
    let marsHouseB: number = 1;

    if (dto.profileAId && dto.profileBId) {
      const profileA = await this.birthProfileModel.findById(dto.profileAId).exec();
      const profileB = await this.birthProfileModel.findById(dto.profileBId).exec();
      if (!profileA || !profileB) throw new Error('Profile not found');

      // Build birth params for AstrologyAPI
      const paramsA = this.astrologyApi.buildBirthParams(
        profileA.dateOfBirth.toISOString().split('T')[0]!,
        profileA.timeOfBirth,
        profileA.latitude,
        profileA.longitude,
        profileA.timezone,
      );
      const paramsB = this.astrologyApi.buildBirthParams(
        profileB.dateOfBirth.toISOString().split('T')[0]!,
        profileB.timeOfBirth,
        profileB.latitude,
        profileB.longitude,
        profileB.timezone,
      );

      // Get Ashtakoota scores from API
      const matchData = await this.astrologyApi.getMatchAshtakootPoints(paramsA, paramsB);

      // Map API koota scores to our format
      kootas = matchData.scores.map((k) => ({
        name: k.description?.split(' ')[0] || 'Unknown',
        maxPoints: k.total_points,
        obtainedPoints: k.received_points,
        description: k.description,
      }));

      totalScore = matchData.total || kootas.reduce((sum, k) => sum + k.obtainedPoints, 0);

      // Get Mars house positions for Manglik check
      const [planetsA, planetsB] = await Promise.all([
        this.astrologyApi.getPlanets(paramsA),
        this.astrologyApi.getPlanets(paramsB),
      ]);

      const marsA = planetsA.find((p) => p.name === 'Mars');
      const marsB = planetsB.find((p) => p.name === 'Mars');
      marsHouseA = marsA?.house || 1;
      marsHouseB = marsB?.house || 1;
    } else {
      // Use provided birth details (simplified for brevity)
      throw new Error('Direct birth details matching not supported. Please use profile IDs.');
    }

    const manglik = this.checkManglik(marsHouseA, marsHouseB);

    const match = await this.kundaliMatchModel.create({
      kundaliAId: dto.profileAId || '',
      kundaliBId: dto.profileBId || '',
      totalScore,
      kootaScores: kootas,
      manglikData: manglik,
    });

    return {
      id: match._id.toString(),
      totalScore,
      maxScore: 36,
      kootas,
      manglikCompatibility: manglik,
    };
  }

  private calculateAshtakoota(moonA: any, moonB: any): any[] {
    return [
      this.calculateVarna(moonA.sign, moonB.sign),
      this.calculateVashya(moonA.sign, moonB.sign),
      this.calculateTara(moonA.nakshatraIndex, moonB.nakshatraIndex),
      this.calculateYoni(moonA.nakshatraIndex, moonB.nakshatraIndex),
      this.calculateGrahaMaitri(moonA.sign, moonB.sign),
      this.calculateGana(moonA.nakshatraIndex, moonB.nakshatraIndex),
      this.calculateBhakoot(moonA.sign, moonB.sign),
      this.calculateNadi(moonA.nakshatraIndex, moonB.nakshatraIndex),
    ];
  }

  private calculateVarna(signA: string, signB: string) {
    const varnaA = VARNA.indexOf(SIGN_VARNA[signA] || 'SHUDRA');
    const varnaB = VARNA.indexOf(SIGN_VARNA[signB] || 'SHUDRA');
    const points = varnaA <= varnaB ? 1 : 0;
    return {
      name: 'Varna',
      maxPoints: 1,
      obtainedPoints: points,
      description: 'Spiritual/ego compatibility',
    };
  }

  private calculateVashya(signA: string, signB: string) {
    const vashyaGroups: Record<string, string> = {
      ARIES: 'CHATUSHPAD',
      LEO: 'VANCHAR',
      TAURUS: 'CHATUSHPAD',
      CANCER: 'JALACHAR',
      SAGITTARIUS: 'VANCHAR',
      GEMINI: 'DWIPAD',
      VIRGO: 'DWIPAD',
      LIBRA: 'DWIPAD',
      AQUARIUS: 'DWIPAD',
      CAPRICORN: 'CHATUSHPAD',
      SCORPIO: 'KEETA',
      PISCES: 'JALACHAR',
    };
    const groupA = vashyaGroups[signA];
    const groupB = vashyaGroups[signB];
    const points = groupA === groupB ? 2 : 1;
    return {
      name: 'Vashya',
      maxPoints: 2,
      obtainedPoints: points,
      description: 'Mutual attraction/dominance',
    };
  }

  private calculateTara(nakIdxA: number, nakIdxB: number) {
    const diff = (((nakIdxB - nakIdxA) % 9) + 9) % 9;
    const auspicious = [0, 1, 2, 3, 5, 7];
    const points = auspicious.includes(diff) ? 3 : 0;
    return {
      name: 'Tara',
      maxPoints: 3,
      obtainedPoints: points,
      description: 'Destiny/health compatibility',
    };
  }

  private calculateYoni(nakIdxA: number, nakIdxB: number) {
    const yoniA = NAKSHATRA_YONI[nakIdxA];
    const yoniB = NAKSHATRA_YONI[nakIdxB];
    const points = yoniA === yoniB ? 4 : 2;
    return {
      name: 'Yoni',
      maxPoints: 4,
      obtainedPoints: points,
      description: 'Physical/sexual compatibility',
    };
  }

  private calculateGrahaMaitri(signA: string, signB: string) {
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
    const lordA = signLords[signA];
    const lordB = signLords[signB];
    const points = lordA === lordB ? 5 : 3;
    return {
      name: 'Graha Maitri',
      maxPoints: 5,
      obtainedPoints: points,
      description: 'Mental compatibility',
    };
  }

  private calculateGana(nakIdxA: number, nakIdxB: number) {
    const ganaA = NAKSHATRA_GANA[nakIdxA];
    const ganaB = NAKSHATRA_GANA[nakIdxB];
    let points = 0;
    if (ganaA === ganaB) points = 6;
    else if (
      (ganaA === 'DEVA' && ganaB === 'MANUSHYA') ||
      (ganaA === 'MANUSHYA' && ganaB === 'DEVA')
    )
      points = 5;
    else if (ganaA === 'MANUSHYA' && ganaB === 'MANUSHYA') points = 5;
    else points = 0;
    return {
      name: 'Gana',
      maxPoints: 6,
      obtainedPoints: points,
      description: 'Temperament compatibility',
    };
  }

  private calculateBhakoot(signA: string, signB: string) {
    const idxA = SIGNS.indexOf(signA);
    const idxB = SIGNS.indexOf(signB);
    const diff = (((idxB - idxA) % 12) + 12) % 12;
    const inauspicious = [1, 5, 6, 8, 11]; // 2/12, 6/8, 5/9 etc
    const points = inauspicious.includes(diff) ? 0 : 7;
    return {
      name: 'Bhakoot',
      maxPoints: 7,
      obtainedPoints: points,
      description: 'Love/financial compatibility',
    };
  }

  private calculateNadi(nakIdxA: number, nakIdxB: number) {
    const nadiA = NAKSHATRA_NADI[nakIdxA];
    const nadiB = NAKSHATRA_NADI[nakIdxB];
    const points = nadiA !== nadiB ? 8 : 0;
    return {
      name: 'Nadi',
      maxPoints: 8,
      obtainedPoints: points,
      description: 'Health/genetic compatibility',
    };
  }

  private checkManglik(marsHouseA: number, marsHouseB: number) {
    const manglikHouses = [1, 2, 4, 7, 8, 12];
    const aManglik = manglikHouses.includes(marsHouseA);
    const bManglik = manglikHouses.includes(marsHouseB);
    const isCompatible = (aManglik && bManglik) || (!aManglik && !bManglik);
    const exceptions: string[] = [];
    if (aManglik && bManglik)
      exceptions.push('Both partners are Manglik, which cancels the dosha.');

    return {
      profileAManglik: aManglik,
      profileBManglik: bManglik,
      isCompatible,
      exceptions,
    };
  }
}
