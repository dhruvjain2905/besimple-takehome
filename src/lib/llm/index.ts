import type { Provider } from '../types';
import type { LLMProvider } from './types';
import { OpenAIProvider } from './providers/openai';
import { AnthropicProvider } from './providers/anthropic';
import { GeminiProvider } from './providers/gemini';

const PROVIDER_KEY_MAP: Record<Provider, string> = {
  openai: 'OPENAI_API_KEY',
  anthropic: 'ANTHROPIC_API_KEY',
  gemini: 'GEMINI_API_KEY',
};

export function getProvider(provider: Provider, model: string): LLMProvider {
  const envKey = PROVIDER_KEY_MAP[provider];
  if (!process.env[envKey]) {
    throw new Error(
      `Missing API key for ${provider}. Set ${envKey} in your environment.`
    );
  }

  switch (provider) {
    case 'openai':
      return new OpenAIProvider(model);
    case 'anthropic':
      return new AnthropicProvider(model);
    case 'gemini':
      return new GeminiProvider(model);
    default:
      throw new Error(`Unknown provider: ${provider}`);
  }
}

export function getAvailableProviders(): Provider[] {
  return (['openai', 'anthropic', 'gemini'] as Provider[]).filter(
    (p) => !!process.env[PROVIDER_KEY_MAP[p]]
  );
}
