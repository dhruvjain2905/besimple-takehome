import type { Verdict } from '../types';

export interface EvaluationInput {
  systemPrompt: string;
  questionText: string;
  questionType: string;
  answer: Record<string, unknown>;
}

export interface EvaluationOutput {
  verdict: Verdict;
  reasoning: string;
}

export interface LLMProvider {
  evaluate(input: EvaluationInput): Promise<EvaluationOutput>;
}
