import { getAvailableProviders } from '@/lib/llm';

// Returns which LLM providers have API keys configured
export async function GET() {
  const providers = getAvailableProviders();

  // Model suggestions per provider
  const models: Record<string, string[]> = {
    openai: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo'],
    anthropic: ['claude-sonnet-4-20250514', 'claude-haiku-4-5-20251001'],
    gemini: ['gemini-2.0-flash', 'gemini-2.5-pro-preview-05-06'],
  };

  return Response.json({
    providers,
    models: Object.fromEntries(
      providers.map((p) => [p, models[p] || []])
    ),
  });
}
