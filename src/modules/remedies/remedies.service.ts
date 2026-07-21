import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Remedy } from '../../common/database/schemas/remedy.schema';
import { Kundali } from '../../common/database/schemas/kundali.schema';

@Injectable()
export class RemediesService {
  constructor(
    @InjectModel(Remedy.name) private remedyModel: Model<Remedy>,
    @InjectModel(Kundali.name) private kundaliModel: Model<Kundali>,
  ) {}

  async getGenericRemedies(sign: string) {
    const remedies = await this.remedyModel.find({ zodiacSign: sign }).exec();

    const generalRemedies = await this.remedyModel.find({ zodiacSign: null }).limit(10).exec();

    return { success: true, data: [...remedies, ...generalRemedies] };
  }

  async getPersonalizedRemedies(kundaliId: string) {
    const kundali = await this.kundaliModel.findById(kundaliId).exec();
    if (!kundali) throw new NotFoundException('Kundali not found');

    const chartData = kundali.chartData as any;
    const doshas = kundali.doshas as any[];
    const planets = chartData?.planets || [];

    // Find weak/debilitated planets
    const weakPlanets = planets.filter(
      (p: any) => p.dignity === 'DEBILITATED' || p.dignity === 'ENEMY',
    );

    const remedies: any[] = [];

    // Get remedies for weak planets
    for (const planet of weakPlanets) {
      const planetRemedies = await this.remedyModel.find({ planet: planet.planet }).exec();
      remedies.push(
        ...planetRemedies.map((r: any) => ({
          ...r,
          reason: `${planet.planet} is ${planet.dignity.toLowerCase()} in your chart`,
          priority: planet.dignity === 'DEBILITATED' ? 'HIGH' : 'MEDIUM',
          relatedWeakPlanet: planet.planet,
        })),
      );
    }

    // Get remedies for active doshas
    for (const dosha of doshas) {
      if (dosha.isPresent) {
        remedies.push(
          ...dosha.remedies.map((r: string) => ({
            name: r,
            category: 'REMEDY',
            description: `Remedy for ${dosha.name}`,
            reason: dosha.description,
            priority: dosha.severity === 'HIGH' ? 'HIGH' : 'MEDIUM',
            relatedDosha: dosha.name,
          })),
        );
      }
    }

    return { success: true, data: remedies };
  }
}
