import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

@Injectable()
export class GeocodingService {
  private readonly logger = new Logger(GeocodingService.name);

  constructor(private configService: ConfigService) {}

  async geocode(
    place: string,
  ): Promise<{ latitude: number; longitude: number; timezone: string } | null> {
    if (!place || place.trim() === '') return null;

    // 1. Try Google Geocoding first if key is configured
    const googleKey =
      this.configService.get<string>('GOOGLE_MAPS_API_KEY') ||
      this.configService.get<string>('GOOGLE_PLACES_API_KEY');
    if (
      googleKey &&
      googleKey !== 'your-google-maps-api-key' &&
      googleKey !== 'your-google-places-api-key'
    ) {
      try {
        this.logger.log(`Geocoding with Google API: ${place}`);
        const response = await axios.get('https://maps.googleapis.com/maps/api/geocode/json', {
          params: { address: place, key: googleKey },
        });

        if (response.data?.status === 'OK' && response.data.results?.[0]) {
          const location = response.data.results[0].geometry.location;
          const lat = location.lat;
          const lon = location.lng;

          // Fetch Timezone via Google Timezone API
          let timezone = 'Asia/Kolkata'; // Fallback
          try {
            const timestamp = Math.floor(Date.now() / 1000);
            const tzResponse = await axios.get(
              'https://maps.googleapis.com/maps/api/timezone/json',
              {
                params: { location: `${lat},${lon}`, timestamp, key: googleKey },
              },
            );
            if (tzResponse.data?.status === 'OK') {
              timezone = tzResponse.data.timeZoneId;
            }
          } catch (tzErr) {
            this.logger.error('Failed to fetch Google Timezone:', (tzErr as any).message);
          }

          return { latitude: lat, longitude: lon, timezone };
        }
      } catch (err) {
        this.logger.error(
          `Google Geocoding failed: ${(err as any).message}. Falling back to OSM...`,
        );
      }
    }

    // 2. Fallback to Nominatim (OpenStreetMap) + TimeAPI.io
    try {
      this.logger.log(`Geocoding with Nominatim: ${place}`);
      const osmResponse = await axios.get('https://nominatim.openstreetmap.org/search', {
        params: { q: place, format: 'json', limit: 1 },
        headers: { 'User-Agent': 'VyaasaAstrologyApp/1.0' },
      });

      if (osmResponse.data && osmResponse.data.length > 0) {
        const result = osmResponse.data[0];
        const lat = parseFloat(result.lat);
        const lon = parseFloat(result.lon);

        // Fetch timezone using TimeAPI.io coordinate lookup
        let timezone = 'Asia/Kolkata'; // Default
        try {
          const tzResponse = await axios.get('https://timeapi.io/api/TimeZone/coordinate', {
            params: { latitude: lat, longitude: lon },
          });
          if (tzResponse.data?.timeZone) {
            timezone = tzResponse.data.timeZone;
          }
        } catch (tzErr) {
          this.logger.error(`TimeAPI timezone lookup failed: ${(tzErr as any).message}`);
        }

        this.logger.log(
          `Osm Geocode success: ${place} -> lat: ${lat}, lon: ${lon}, timezone: ${timezone}`,
        );
        return { latitude: lat, longitude: lon, timezone };
      }
    } catch (err) {
      this.logger.error(`OSM Geocoding failed: ${(err as any).message}`);
    }

    return null;
  }
}
