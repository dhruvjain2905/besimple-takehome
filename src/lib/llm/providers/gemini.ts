import { GoogleGenAI } from '@google/genai';
import type { LLMProvider, EvaluationInput, EvaluationOutput } from '../types';
import { buildUserPrompt, parseVerdictResponse } from '../utils';

const TIMEOUT_MS = 30_000;

export class GeminiProvider implements LLMProvider {
  private client: GoogleGenAI;
  private model: string;

  constructor(model: string) {
    this.client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
    this.model = model;
  }

  async evaluate(input: EvaluationInput): Promise<EvaluationOutput> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const response = await this.client.models.generateContent({
        model: this.model,
        contents: buildUserPrompt(input) +
          '\n\nRespond with ONLY a JSON object: {"verdict": "pass"|"fail"|"inconclusive", "reasoning": "..."}',
        config: {
          systemInstruction: input.systemPrompt,
          temperature: 0.2,
          maxOutputTokens: 1024,
          responseMimeType: 'application/json',
          abortSignal: controller.signal,
        },
      });

      const text = response.text;
      if (!text) throw new Error('Empty response from Gemini');

      return parseVerdictResponse(text);
    } finally {
      clearTimeout(timer);
    }
  }
}
