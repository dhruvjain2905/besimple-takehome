import type { EvaluationInput, EvaluationOutput } from './types';
import type { Verdict } from '../types';

const VALID_VERDICTS: Verdict[] = ['pass', 'fail', 'inconclusive'];

export function buildUserPrompt(input: EvaluationInput): string {
  return [
    `Evaluate the following answer to a question.`,
    ``,
    `Question Type: ${input.questionType}`,
    `Question: ${input.questionText}`,
    ``,
    `Answer: ${JSON.stringify(input.answer)}`,
    ``,
    `Based on the rubric in your system instructions, evaluate this answer.`,
    `You MUST respond with a JSON object containing exactly two fields:`,
    `- "verdict": one of "pass", "fail", or "inconclusive"`,
    `- "reasoning": a short explanation (1-3 sentences) for your verdict`,
  ].join('\n');
}

export function parseVerdictResponse(raw: string): EvaluationOutput {
  // Try to extract JSON from the response
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error(`Could not parse JSON from LLM response: ${raw.slice(0, 200)}`);
  }

  const parsed = JSON.parse(jsonMatch[0]);

  const verdict = (parsed.verdict || '').toLowerCase().trim() as Verdict;
  if (!VALID_VERDICTS.includes(verdict)) {
    throw new Error(`Invalid verdict "${parsed.verdict}". Expected pass/fail/inconclusive.`);
  }

  const reasoning = String(parsed.reasoning || 'No reasoning provided.');

  return { verdict, reasoning };
}
