// ─── Input JSON shape (what the user uploads) ───

export interface RawSubmission {
  id: string;
  queueId: string;
  labelingTaskId: string;
  createdAt: number; // epoch ms
  questions: RawQuestion[];
  answers: Record<string, RawAnswer>;
}

export interface RawQuestion {
  rev: number;
  data: {
    id: string;
    questionType: string;
    questionText: string;
  };
}

export interface RawAnswer {
  choice?: string;
  reasoning?: string;
  [key: string]: unknown; // free-form answers may have other fields
}

// ─── Database row types ───

export interface QueueRow {
  id: string;
  name: string;
  created_at: string;
}

export interface SubmissionRow {
  id: string;
  queue_id: string;
  labeling_task_id: string;
  submitted_at: string;
  raw_json: RawSubmission;
  created_at: string;
}

export interface QuestionRow {
  id: string;
  template_id: string;
  submission_id: string;
  rev: number;
  question_type: string;
  question_text: string;
}

export interface AnswerRow {
  id: string;
  submission_id: string;
  question_id: string;
  template_id: string;
  raw_data: RawAnswer;
  created_at: string;
}

export type Provider = 'openai' | 'anthropic' | 'gemini';
export type Verdict = 'pass' | 'fail' | 'inconclusive';

export interface JudgeRow {
  id: string;
  name: string;
  system_prompt: string;
  model: string;
  provider: Provider;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface JudgeAssignmentRow {
  id: string;
  queue_id: string;
  template_id: string;
  judge_id: string;
  created_at: string;
}

export type EvalRunStatus = 'running' | 'completed' | 'failed';
export type EvalStatus = 'pending' | 'completed' | 'failed';

export interface EvaluationRunRow {
  id: string;
  queue_id: string;
  status: EvalRunStatus;
  total_planned: number;
  total_completed: number;
  total_failed: number;
  created_at: string;
  completed_at: string | null;
}

export interface EvaluationRow {
  id: string;
  run_id: string;
  submission_id: string;
  question_id: string;
  template_id: string;
  judge_id: string;
  verdict: Verdict | null;
  reasoning: string | null;
  status: EvalStatus;
  error: string | null;
  created_at: string;
}

// ─── API payload types ───

export interface JudgeCreatePayload {
  name: string;
  system_prompt: string;
  model: string;
  provider: Provider;
}

export interface JudgeUpdatePayload {
  name?: string;
  system_prompt?: string;
  model?: string;
  provider?: Provider;
  active?: boolean;
}

export interface AssignmentUpsertPayload {
  queue_id: string;
  assignments: {
    template_id: string;
    judge_ids: string[];
  }[];
}

export interface RunEvaluationPayload {
  queue_id: string;
}

// ─── Override types ───

export interface EvaluationOverrideRow {
  id: string;
  evaluation_id: string;
  original_verdict: Verdict;
  override_verdict: Verdict;
  reason: string;
  overridden_by: string;
  created_at: string;
}

// ─── Enriched evaluation (returned by API) ───

export interface EnrichedEvaluation {
  id: string;
  run_id: string;
  submission_id: string;
  question_id: string;
  template_id: string;
  judge_id: string;
  verdict: Verdict;
  reasoning: string;
  status: EvalStatus;
  error: string | null;
  created_at: string;
  effective_verdict: Verdict;
  judges: { id: string; name: string; model: string; provider: string } | null;
  questions: { id: string; template_id: string; question_text: string; question_type: string } | null;
  submissions: { id: string; queue_id: string } | null;
  override: EvaluationOverrideRow | null;
}

// ─── Calibration types ───

export interface CalibrationJudgePair {
  judge_a: { id: string; name: string };
  judge_b: { id: string; name: string };
  agreement_rate: number;
  cohens_kappa: number;
  total_shared: number;
  agreements: number;
}

export interface CalibrationDisagreement {
  submission_id: string;
  template_id: string;
  question_text: string;
  verdicts: {
    judge_id: string;
    judge_name: string;
    verdict: Verdict;
    reasoning: string;
    evaluation_id: string;
  }[];
}

export interface CalibrationData {
  overall_agreement_rate: number;
  total_multi_judge_pairs: number;
  agreement_count: number;
  disagreement_count: number;
  judge_pairs: CalibrationJudgePair[];
  disagreements: CalibrationDisagreement[];
}
