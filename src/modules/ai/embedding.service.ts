import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

@Injectable()
export class EmbeddingService {
  private _openai: OpenAI | null = null;
  private model: string;

  constructor(private config: ConfigService) {
    this.model = this.config.get('OPENAI_EMBEDDING_MODEL', 'text-embedding-3-small');
  }

  private get openai(): OpenAI {
    if (!this._openai) {
      const apiKey = this.config.get('OPENAI_API_KEY');
      if (!apiKey) throw new Error('OPENAI_API_KEY is not configured');
      this._openai = new OpenAI({ apiKey });
    }
    return this._openai;
  }

  async embed(text: string): Promise<number[]> {
    const response = await this.openai.embeddings.create({
      model: this.model,
      input: text,
    });
    return response.data[0]?.embedding || [];
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    const response = await this.openai.embeddings.create({
      model: this.model,
      input: texts,
    });
    return response.data.map((d) => d.embedding);
  }
}
