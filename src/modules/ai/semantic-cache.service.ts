import { Injectable, Logger } from '@nestjs/common';

/**
 * Semantic cache service - DISABLED FOR MVP
 * This requires MongoDB Atlas Vector Search which can be enabled later.
 * For now, this service is stubbed to always return null/void.
 */
@Injectable()
export class SemanticCacheService {
  private readonly logger = new Logger(SemanticCacheService.name);

  constructor() {
    this.logger.warn('SemanticCacheService is disabled - vector search not configured for MongoDB');
  }

  async findSimilar(
    embedding: number[],
    category: string,
    threshold: number = 0.92,
  ): Promise<string | null> {
    // Disabled for MVP - would need MongoDB Atlas Vector Search
    return null;
  }

  async store(
    query: string,
    response: string,
    embedding: number[],
    category: string,
  ): Promise<void> {
    // Disabled for MVP - would need MongoDB Atlas Vector Search
    return;
  }
}
