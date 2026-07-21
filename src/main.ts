import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  try {
    logger.log('Starting AstroApp server...');

    const app = await NestFactory.create(AppModule, {
      logger: ['log', 'error', 'warn', 'debug', 'verbose'],
      rawBody: true,
    });

    const corsBypass = process.env.CORS_BYPASS === 'true';
    app.enableCors({
      origin: corsBypass
        ? '*'
        : process.env.CORS_ORIGINS?.split(',') || [
            'http://localhost:8081',
            'http://localhost:5173',
          ],
      credentials: !corsBypass,
    });

    app.use(
      helmet({
        crossOriginResourcePolicy: { policy: 'cross-origin' },
      }),
    );

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );

    app.useGlobalFilters(new AllExceptionsFilter());
    app.setGlobalPrefix('api/v1', {
      exclude: ['health', 'webhook/pay'],
    });

    const config = new DocumentBuilder()
      .setTitle('AstroApp API')
      .setDescription('Vedic Astrology Platform API')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);

    const port = process.env.PORT || process.env.APP_PORT || 3001;

    logger.log(`Attempting to bind to port ${port} on 0.0.0.0...`);
    await app.listen(port, '0.0.0.0');

    logger.log(`✅ Server successfully started on port ${port}`);
    logger.log(`🌐 API available at http://0.0.0.0:${port}/api/v1`);
    logger.log(`📚 Swagger docs at http://0.0.0.0:${port}/api/docs`);
    logger.log(`💚 Health check at http://0.0.0.0:${port}/health`);
  } catch (error) {
    logger.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

bootstrap().catch((error) => {
  console.error('Fatal error during bootstrap:', error);
  process.exit(1);
});
