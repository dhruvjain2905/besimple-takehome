import Anthropic from '@anthropic-ai/sdk';
import type { LLMProvider, EvaluationInput, EvaluationOutput } from '../types';
import { buildUserPrompt, parseVerdictResponse } from '../utils';

const TIMEOUT_MS = 30_000;

export class AnthropicProvider implements LLMProvider {
  private client: Anthropic;
  private model: string;

  constructor(model: string) {
    this.client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    this.model = model;
  }

  async evaluate(input: EvaluationInput): Promise<EvaluationOutput> {
    const response = await this.client.messages.create(
      {
        model: this.model,
        max_tokens: 1024,
        system: input.systemPrompt,
        messages: [
          {
            role: 'user',
            content: buildUserPrompt(input) +
              '\n\nRespond with ONLY a JSON object: {"verdict": "pass"|"fail"|"inconclusive", "reasoning": "..."}',
          },
        ],
      },
      { signal: AbortSignal.timeout(TIMEOUT_MS) }
    );

    const textBlock = response.content.find((b) => b.type === 'text');
    if (!textBlock || textBlock.type !== 'text') {
      throw new Error('No text response from Anthropic');
    }

    return parseVerdictResponse(textBlock.text);
  }
}
