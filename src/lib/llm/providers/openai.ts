import OpenAI from 'openai';
import type { LLMProvider, EvaluationInput, EvaluationOutput } from '../types';
import { buildUserPrompt, parseVerdictResponse } from '../utils';

const TIMEOUT_MS = 30_000;

export class OpenAIProvider implements LLMProvider {
  private client: OpenAI;
  private model: string;

  constructor(model: string) {
    this.client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    this.model = model;
  }

  async evaluate(input: EvaluationInput): Promise<EvaluationOutput> {
    const response = await this.client.chat.completions.create(
      {
        model: this.model,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: input.systemPrompt },
          { role: 'user', content: buildUserPrompt(input) },
        ],
        temperature: 0.2,
        max_tokens: 1024,
      },
      { signal: AbortSignal.timeout(TIMEOUT_MS) }
    );

    const content = response.choices[0]?.message?.content;
    if (!content) throw new Error('Empty response from OpenAI');

    return parseVerdictResponse(content);
  }
}
