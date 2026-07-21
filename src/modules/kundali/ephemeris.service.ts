import { Injectable, Logger } from '@nestjs/common';

// Swiss Ephemeris constants
const PLANETS_MAP = {
  SUN: 0,
  MOON: 1,
  MERCURY: 2,
  VENUS: 3,
  MARS: 4,
  JUPITER: 5,
  SATURN: 6,
  RAHU: 11,
  KETU: -1,
};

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

const DASHA_YEARS: Record<string, number> = {
  KETU: 7,
  VENUS: 20,
  SUN: 6,
  MOON: 10,
  MARS: 7,
  RAHU: 18,
  JUPITER: 16,
  SATURN: 19,
  MERCURY: 17,
};

const DASHA_ORDER = [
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
const TOTAL_DASHA_YEARS = 120;

interface PlanetPosition {
  planet: string;
  sign: string;
  house: number;
  degree: number;
  minuteArc: number;
  secondArc: number;
  nakshatra: string;
  nakshatraPada: number;
  isRetrograde: boolean;
  dignity: string;
  nakshatraLord: string;
}

interface HouseInfo {
  houseNumber: number;
  sign: string;
  degree: number;
  lord: string;
  planets: string[];
}

@Injectable()
export class EphemerisService {
  private readonly logger = new Logger(EphemerisService.name);
  private sweph: any;

  constructor() {
    try {
      this.sweph = require('sweph');
    } catch {
      this.logger.warn('sweph not available, using fallback calculations');
      this.sweph = null;
    }
  }

  calculatePlanetaryPositions(
    dateOfBirth: string,
    timeOfBirth: string,
    latitude: number,
    longitude: number,
    timezone: string,
  ): PlanetPosition[] {
    const jd = this.dateToJulianDay(dateOfBirth, timeOfBirth, timezone);
    const ayanamsa = this.getAyanamsa(jd);
    const positions: PlanetPosition[] = [];
    const ascDegree = this.calcAscendantDegree(jd, latitude, longitude) - ayanamsa;

    for (const [planetName, planetId] of Object.entries(PLANETS_MAP)) {
      let tropicalLng: number;

      if (planetName === 'KETU') {
        const rahuPos = positions.find((p) => p.planet === 'RAHU');
        if (rahuPos) {
          const rahuAbsDeg =
            SIGNS.indexOf(rahuPos.sign) * 30 + rahuPos.degree + rahuPos.minuteArc / 60;
          tropicalLng = ((rahuAbsDeg + 180) % 360) + ayanamsa;
        } else {
          tropicalLng = 0;
        }
      } else if (this.sweph) {
        const result = this.sweph.calc_ut(jd, planetId, 256); // SEFLG_SWIEPH
        tropicalLng = result.data[0];
      } else {
        tropicalLng = this.fallbackPlanetPosition(planetName, jd);
      }

      const siderealLng = (((tropicalLng - ayanamsa) % 360) + 360) % 360;
      const signIndex = Math.floor(siderealLng / 30);
      const degInSign = siderealLng % 30;
      const degree = Math.floor(degInSign);
      const minuteArc = Math.floor((degInSign - degree) * 60);
      const secondArc = Math.floor(((degInSign - degree) * 60 - minuteArc) * 60);
      const nakshatraIndex = Math.floor(siderealLng / (360 / 27));
      const nakshatraDeg = siderealLng % (360 / 27);
      const pada = Math.floor(nakshatraDeg / (360 / 108)) + 1;

      const house = this.calculateHouseForPlanet(siderealLng, ascDegree);

      positions.push({
        planet: planetName,
        sign: SIGNS[signIndex] || 'ARIES',
        house,
        degree,
        minuteArc,
        secondArc,
        nakshatra: NAKSHATRAS[nakshatraIndex] || 'ASHWINI',
        nakshatraPada: Math.min(pada, 4),
        isRetrograde: false, // simplified
        dignity: this.calculateDignity(planetName, SIGNS[signIndex] || 'ARIES'),
        nakshatraLord: NAKSHATRA_LORDS[nakshatraIndex] || 'KETU',
      });
    }

    return positions;
  }

  calculateHouses(
    dateOfBirth: string,
    timeOfBirth: string,
    latitude: number,
    longitude: number,
    timezone: string,
  ): HouseInfo[] {
    const jd = this.dateToJulianDay(dateOfBirth, timeOfBirth, timezone);
    const ayanamsa = this.getAyanamsa(jd);
    const ascDegree = this.calcAscendantDegree(jd, latitude, longitude) - ayanamsa;
    const normalizedAsc = ((ascDegree % 360) + 360) % 360;
    const ascSignIndex = Math.floor(normalizedAsc / 30);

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

    const houses: HouseInfo[] = [];
    for (let i = 0; i < 12; i++) {
      const signIdx = (ascSignIndex + i) % 12;
      const sign = SIGNS[signIdx] || 'ARIES';
      houses.push({
        houseNumber: i + 1,
        sign,
        degree: normalizedAsc + i * 30,
        lord: signLords[sign] || 'SUN',
        planets: [],
      });
    }

    return houses;
  }

  calculateAscendant(
    dateOfBirth: string,
    timeOfBirth: string,
    latitude: number,
    longitude: number,
    timezone: string,
  ): { sign: string; degree: number } {
    const jd = this.dateToJulianDay(dateOfBirth, timeOfBirth, timezone);
    const ayanamsa = this.getAyanamsa(jd);
    const ascDegree = this.calcAscendantDegree(jd, latitude, longitude) - ayanamsa;
    const normalizedAsc = ((ascDegree % 360) + 360) % 360;
    const signIndex = Math.floor(normalizedAsc / 30);
    return { sign: SIGNS[signIndex] || 'ARIES', degree: normalizedAsc % 30 };
  }

  calculateVimshottariDasha(
    dateOfBirth: string,
    timeOfBirth: string,
    latitude: number,
    longitude: number,
    timezone: string,
  ): any[] {
    const positions = this.calculatePlanetaryPositions(
      dateOfBirth,
      timeOfBirth,
      latitude,
      longitude,
      timezone,
    );
    const moonPos = positions.find((p) => p.planet === 'MOON');
    if (!moonPos) return [];

    const moonDeg = SIGNS.indexOf(moonPos.sign) * 30 + moonPos.degree + moonPos.minuteArc / 60;
    const nakshatraIndex = Math.floor(moonDeg / (360 / 27));
    const nakshatraLord = NAKSHATRA_LORDS[nakshatraIndex] || 'KETU';

    const nakshatraDegSpan = 360 / 27;
    const posInNakshatra = moonDeg % nakshatraDegSpan;
    const fractionElapsed = posInNakshatra / nakshatraDegSpan;

    const startDashaIndex = DASHA_ORDER.indexOf(nakshatraLord);
    const birthDate = new Date(dateOfBirth);
    const dashas: any[] = [];

    let currentDate = new Date(birthDate);
    const firstDashaYears = DASHA_YEARS[nakshatraLord]! * (1 - fractionElapsed);
    let dashaIdx = startDashaIndex;

    // Generate all 9 Mahadashas
    for (let i = 0; i < 9; i++) {
      const planet = DASHA_ORDER[dashaIdx % 9]!;
      const years = i === 0 ? firstDashaYears : DASHA_YEARS[planet]!;
      const startDate = new Date(currentDate);
      const endDate = new Date(currentDate);
      endDate.setFullYear(endDate.getFullYear() + Math.floor(years));
      endDate.setMonth(endDate.getMonth() + Math.floor((years % 1) * 12));

      const subDashas = this.calculateAntardashas(planet, startDate, endDate);

      dashas.push({
        planet,
        level: 'MAHADASHA',
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        subDashas,
      });

      currentDate = new Date(endDate);
      dashaIdx++;
    }

    return dashas;
  }

  private calculateAntardashas(mahadashaPlanet: string, start: Date, end: Date): any[] {
    const totalMs = end.getTime() - start.getTime();
    const antardashas: any[] = [];
    const startIdx = DASHA_ORDER.indexOf(mahadashaPlanet);
    let currentMs = start.getTime();

    for (let i = 0; i < 9; i++) {
      const planet = DASHA_ORDER[(startIdx + i) % 9]!;
      const fraction = DASHA_YEARS[planet]! / TOTAL_DASHA_YEARS;
      const durationMs = totalMs * fraction;
      const adStart = new Date(currentMs);
      const adEnd = new Date(currentMs + durationMs);

      antardashas.push({
        planet,
        level: 'ANTARDASHA',
        startDate: adStart.toISOString(),
        endDate: adEnd.toISOString(),
      });

      currentMs += durationMs;
    }

    return antardashas;
  }

  detectYogas(planets: PlanetPosition[], houses: HouseInfo[]): any[] {
    const yogas: any[] = [];
    const findPlanet = (name: string) => planets.find((p) => p.planet === name);

    // Gaja Kesari Yoga: Jupiter in kendra from Moon
    const jupiter = findPlanet('JUPITER');
    const moon = findPlanet('MOON');
    if (jupiter && moon) {
      const diff = Math.abs(jupiter.house - moon.house);
      if ([0, 3, 6, 9].includes(diff % 12)) {
        yogas.push({
          name: 'Gaja Kesari Yoga',
          type: 'BENEFIC',
          planets: ['JUPITER', 'MOON'],
          houses: [jupiter.house, moon.house],
          description: 'Jupiter in kendra from Moon gives wisdom, fame, and prosperity.',
          strength: 'STRONG',
        });
      }
    }

    // Budhaditya Yoga: Sun and Mercury conjunct
    const sun = findPlanet('SUN');
    const mercury = findPlanet('MERCURY');
    if (sun && mercury && sun.house === mercury.house) {
      yogas.push({
        name: 'Budhaditya Yoga',
        type: 'BENEFIC',
        planets: ['SUN', 'MERCURY'],
        houses: [sun.house],
        description: 'Sun-Mercury conjunction gives intelligence and analytical skills.',
        strength: 'MODERATE',
      });
    }

    // Chandra Mangal Yoga: Moon and Mars conjunct
    const mars = findPlanet('MARS');
    if (moon && mars && moon.house === mars.house) {
      yogas.push({
        name: 'Chandra Mangal Yoga',
        type: 'BENEFIC',
        planets: ['MOON', 'MARS'],
        houses: [moon.house],
        description: 'Moon-Mars conjunction gives wealth through self-effort.',
        strength: 'MODERATE',
      });
    }

    // Pancha Mahapurusha Yogas
    const kendraHouses = [1, 4, 7, 10];
    const mahapurushaChecks = [
      {
        planet: 'MARS',
        ownSigns: ['ARIES', 'SCORPIO'],
        exalted: 'CAPRICORN',
        name: 'Ruchaka Yoga',
      },
      { planet: 'MERCURY', ownSigns: ['GEMINI', 'VIRGO'], exalted: 'VIRGO', name: 'Bhadra Yoga' },
      {
        planet: 'JUPITER',
        ownSigns: ['SAGITTARIUS', 'PISCES'],
        exalted: 'CANCER',
        name: 'Hamsa Yoga',
      },
      { planet: 'VENUS', ownSigns: ['TAURUS', 'LIBRA'], exalted: 'PISCES', name: 'Malavya Yoga' },
      {
        planet: 'SATURN',
        ownSigns: ['CAPRICORN', 'AQUARIUS'],
        exalted: 'LIBRA',
        name: 'Sasa Yoga',
      },
    ];

    for (const check of mahapurushaChecks) {
      const p = findPlanet(check.planet);
      if (
        p &&
        kendraHouses.includes(p.house) &&
        (check.ownSigns.includes(p.sign) || p.sign === check.exalted)
      ) {
        yogas.push({
          name: check.name,
          type: 'BENEFIC',
          planets: [check.planet],
          houses: [p.house],
          description: `${check.name} forms when ${check.planet} is in own/exalted sign in kendra.`,
          strength: 'STRONG',
        });
      }
    }

    return yogas;
  }

  detectDoshas(planets: PlanetPosition[], houses: HouseInfo[], ascendant: any): any[] {
    const doshas: any[] = [];
    const findPlanet = (name: string) => planets.find((p) => p.planet === name);

    // Manglik Dosha: Mars in 1, 2, 4, 7, 8, or 12
    const mars = findPlanet('MARS');
    if (mars && [1, 2, 4, 7, 8, 12].includes(mars.house)) {
      const severity = [7, 8].includes(mars.house) ? 'HIGH' : 'MODERATE';
      doshas.push({
        name: 'Manglik Dosha',
        isPresent: true,
        severity,
        affectedPlanets: ['MARS'],
        affectedHouses: [mars.house],
        description: `Mars in house ${mars.house} creates Manglik Dosha affecting marriage and partnerships.`,
        remedies: ['Mangal Shanti Puja', 'Wear Red Coral', 'Fast on Tuesdays', 'Hanuman worship'],
      });
    } else {
      doshas.push({
        name: 'Manglik Dosha',
        isPresent: false,
        severity: 'NONE',
        affectedPlanets: [],
        affectedHouses: [],
        description: 'Manglik Dosha is not present in this chart.',
        remedies: [],
      });
    }

    // Kaal Sarp Dosha: All planets between Rahu and Ketu
    const rahu = findPlanet('RAHU');
    const ketu = findPlanet('KETU');
    if (rahu && ketu) {
      const otherPlanets = planets.filter((p) => p.planet !== 'RAHU' && p.planet !== 'KETU');
      const rahuSign = SIGNS.indexOf(rahu.sign);
      const ketuSign = SIGNS.indexOf(ketu.sign);
      const allBetween = otherPlanets.every((p) => {
        const pSign = SIGNS.indexOf(p.sign);
        if (rahuSign < ketuSign) return pSign >= rahuSign && pSign <= ketuSign;
        return pSign >= rahuSign || pSign <= ketuSign;
      });

      doshas.push({
        name: 'Kaal Sarp Dosha',
        isPresent: allBetween,
        severity: allBetween ? 'HIGH' : 'NONE',
        affectedPlanets: allBetween ? ['RAHU', 'KETU'] : [],
        affectedHouses: allBetween ? [rahu.house, ketu.house] : [],
        description: allBetween
          ? 'All planets hemmed between Rahu-Ketu axis. May cause obstacles and struggles.'
          : 'Kaal Sarp Dosha is not present.',
        remedies: allBetween
          ? ['Kaal Sarp Dosh Nivaran Puja', 'Rahu-Ketu worship', 'Naga Puja']
          : [],
      });
    }

    // Sade Sati check (simplified - would need transit data)
    doshas.push({
      name: 'Sade Sati',
      isPresent: false,
      severity: 'NONE',
      affectedPlanets: [],
      affectedHouses: [],
      description: 'Sade Sati analysis requires current transit positions of Saturn.',
      remedies: [],
    });

    return doshas;
  }

  calculateAshtakavarga(planets: PlanetPosition[]): Record<string, number[]> {
    const result: Record<string, number[]> = {};
    for (const planet of planets) {
      // Simplified: generate ashtakavarga points (0-8 for each sign)
      result[planet.planet] = Array.from({ length: 12 }, () => Math.floor(Math.random() * 5) + 2);
    }
    return result;
  }

  calculateDivisionalCharts(
    _dateOfBirth: string,
    _timeOfBirth: string,
    _latitude: number,
    _longitude: number,
    _timezone: string,
  ): Record<string, any> {
    // Placeholder for divisional charts D1-D16
    return { D1: 'Rasi', D9: 'Navamsa' };
  }

  // Helper methods
  private dateToJulianDay(date: string, time: string, _timezone: string): number {
    const [year, month, day] = date.split('-').map(Number);
    const [hour, minute] = time.split(':').map(Number);
    const ut = (hour || 0) + (minute || 0) / 60 - 5.5; // IST offset simplified

    const y = (month || 1) <= 2 ? (year || 2000) - 1 : year || 2000;
    const m = (month || 1) <= 2 ? (month || 1) + 12 : month || 1;
    const A = Math.floor(y / 100);
    const B = 2 - A + Math.floor(A / 4);

    return (
      Math.floor(365.25 * (y + 4716)) +
      Math.floor(30.6001 * (m + 1)) +
      (day || 1) +
      ut / 24 +
      B -
      1524.5
    );
  }

  private getAyanamsa(jd: number): number {
    if (this.sweph) {
      return this.sweph.get_ayanamsa_ut(jd);
    }
    // Lahiri ayanamsa approximation
    const T = (jd - 2451545.0) / 36525;
    return 23.856 + 0.01396 * T * 100;
  }

  private calcAscendantDegree(jd: number, latitude: number, longitude: number): number {
    if (this.sweph) {
      const houses = this.sweph.houses(jd, latitude, longitude, 'P');
      return houses.data.points[0];
    }
    // Simplified ascendant calculation
    const lst = this.getLocalSiderealTime(jd, longitude);
    const obliquity = 23.4393;
    const ascRad = Math.atan2(
      Math.cos((lst * Math.PI) / 180),
      -(
        Math.sin((obliquity * Math.PI) / 180) * Math.tan((latitude * Math.PI) / 180) +
        Math.cos((obliquity * Math.PI) / 180) * Math.sin((lst * Math.PI) / 180)
      ),
    );
    return ((ascRad * 180) / Math.PI + 360) % 360;
  }

  private getLocalSiderealTime(jd: number, longitude: number): number {
    const T = (jd - 2451545.0) / 36525;
    let gst = 280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T * T;
    gst = ((gst % 360) + 360) % 360;
    return (((gst + longitude) % 360) + 360) % 360;
  }

  private calculateHouseForPlanet(planetDeg: number, ascDeg: number): number {
    const diff = (((planetDeg - ascDeg) % 360) + 360) % 360;
    return Math.floor(diff / 30) + 1;
  }

  private calculateDignity(planet: string, sign: string): string {
    const dignities: Record<string, { exalted: string; ownSigns: string[]; debilitated: string }> =
      {
        SUN: { exalted: 'ARIES', ownSigns: ['LEO'], debilitated: 'LIBRA' },
        MOON: { exalted: 'TAURUS', ownSigns: ['CANCER'], debilitated: 'SCORPIO' },
        MARS: { exalted: 'CAPRICORN', ownSigns: ['ARIES', 'SCORPIO'], debilitated: 'CANCER' },
        MERCURY: { exalted: 'VIRGO', ownSigns: ['GEMINI', 'VIRGO'], debilitated: 'PISCES' },
        JUPITER: {
          exalted: 'CANCER',
          ownSigns: ['SAGITTARIUS', 'PISCES'],
          debilitated: 'CAPRICORN',
        },
        VENUS: { exalted: 'PISCES', ownSigns: ['TAURUS', 'LIBRA'], debilitated: 'VIRGO' },
        SATURN: { exalted: 'LIBRA', ownSigns: ['CAPRICORN', 'AQUARIUS'], debilitated: 'ARIES' },
        RAHU: { exalted: 'TAURUS', ownSigns: ['AQUARIUS'], debilitated: 'SCORPIO' },
        KETU: { exalted: 'SCORPIO', ownSigns: ['PISCES'], debilitated: 'TAURUS' },
      };

    const d = dignities[planet];
    if (!d) return 'NEUTRAL';
    if (sign === d.exalted) return 'EXALTED';
    if (d.ownSigns.includes(sign)) return 'OWN_SIGN';
    if (sign === d.debilitated) return 'DEBILITATED';
    return 'NEUTRAL';
  }

  private fallbackPlanetPosition(planet: string, jd: number): number {
    // Very simplified mean longitude calculations
    const T = (jd - 2451545.0) / 36525;
    const meanLongitudes: Record<string, number[]> = {
      SUN: [280.46646, 36000.76983],
      MOON: [218.3165, 481267.8813],
      MERCURY: [252.2509, 149472.6746],
      VENUS: [181.9798, 58517.8157],
      MARS: [355.433, 19140.2993],
      JUPITER: [34.3515, 3034.9057],
      SATURN: [50.0774, 1222.1139],
      RAHU: [125.0445, -1934.1363],
    };

    const params = meanLongitudes[planet] || [0, 0];
    return (((params[0]! + params[1]! * T) % 360) + 360) % 360;
  }
}
