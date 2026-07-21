import { diskStorage } from 'multer';

import { extname } from 'path';

import { BadRequestException } from '@nestjs/common';

import { v4 as uuid } from 'uuid';

import { Request } from 'express';

export const audioMulterConfig = {
  storage: diskStorage({
    destination: './temp',

    filename: (
      req: Request,

      file: Express.Multer.File,

      cb: (error: Error | null, filename: string) => void,
    ) => {
      const uniqueName = `${uuid()}${extname(file.originalname)}`;

      cb(null, uniqueName);
    },
  }),

  fileFilter: (
    req: Request,

    file: Express.Multer.File,

    cb: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    const allowedMimeTypes = [
      'audio/wav',

      'audio/x-wav',

      'audio/mpeg',

      'audio/mp3',

      'audio/webm',

      'audio/ogg',

      'audio/mp4',

      'audio/m4a',

      'audio/x-m4a',
    ];

    if (!allowedMimeTypes.includes(file.mimetype)) {
      return cb(new BadRequestException('Invalid audio format'), false);
    }

    cb(null, true);
  },

  limits: {
    fileSize: 25 * 1024 * 1024,
  },
};
