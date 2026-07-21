import { Injectable } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import { v2 as Cloudinary } from 'cloudinary';

@Injectable()
export class CloudinaryService {
  private _cloudinary: typeof Cloudinary | null = null;

  constructor(private config: ConfigService) {}

  private get cloudinary() {
    if (!this._cloudinary) {
      const cloudName = this.config.get<string>('CLOUDINARY_CLOUD_NAME');

      const apiKey = this.config.get<string>('CLOUDINARY_API_KEY');

      const apiSecret = this.config.get<string>('CLOUDINARY_API_SECRET');

      if (!cloudName || !apiKey || !apiSecret) {
        throw new Error('Cloudinary credentials are missing');
      }

      Cloudinary.config({
        cloud_name: cloudName,

        api_key: apiKey,

        api_secret: apiSecret,
      });

      this._cloudinary = Cloudinary;
    }

    return this._cloudinary;
  }

  async uploadAudio(
    filePath: string,
    folder: string,
  ): Promise<{
    url: string;
    publicId: string;
  }> {
    const result = await this.cloudinary.uploader.upload(filePath, {
      resource_type: 'video',

      folder,
    });

    return {
      url: result.secure_url,

      publicId: result.public_id,
    };
  }

  async deleteAudio(publicId: string) {
    return this.cloudinary.uploader.destroy(publicId, {
      resource_type: 'video',
    });
  }
}
