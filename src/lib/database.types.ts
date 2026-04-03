// Supabase generated types (manual definition matching our schema)
// This gives us type safety on all supabase queries.

import type {
  QueueRow,
  SubmissionRow,
  QuestionRow,
  AnswerRow,
  JudgeRow,
  JudgeAssignmentRow,
  EvaluationRunRow,
  EvaluationRow,
  EvaluationOverrideRow,
} from './types';

export interface Database {
  public: {
    Tables: {
      queues: {
        Row: QueueRow;
        Insert: Omit<QueueRow, 'created_at'> & { created_at?: string };
        Update: Partial<QueueRow>;
      };
      submissions: {
        Row: SubmissionRow;
        Insert: Omit<SubmissionRow, 'created_at'> & { created_at?: string };
        Update: Partial<SubmissionRow>;
      };
      questions: {
        Row: QuestionRow;
        Insert: QuestionRow;
        Update: Partial<QuestionRow>;
      };
      answers: {
        Row: AnswerRow;
        Insert: Omit<AnswerRow, 'created_at'> & { created_at?: string };
        Update: Partial<AnswerRow>;
      };
      judges: {
        Row: JudgeRow;
        Insert: Omit<JudgeRow, 'id' | 'created_at' | 'updated_at' | 'active'> & {
          id?: string;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<JudgeRow>;
      };
      judge_assignments: {
        Row: JudgeAssignmentRow;
        Insert: Omit<JudgeAssignmentRow, 'id' | 'created_at'> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<JudgeAssignmentRow>;
      };
      evaluation_runs: {
        Row: EvaluationRunRow;
        Insert: Omit<EvaluationRunRow, 'id' | 'created_at' | 'total_completed' | 'total_failed' | 'completed_at'> & {
          id?: string;
          created_at?: string;
          total_completed?: number;
          total_failed?: number;
          completed_at?: string | null;
        };
        Update: Partial<EvaluationRunRow>;
      };
      evaluations: {
        Row: EvaluationRow;
        Insert: Omit<EvaluationRow, 'id' | 'created_at' | 'verdict' | 'reasoning' | 'error'> & {
          id?: string;
          created_at?: string;
          verdict?: string | null;
          reasoning?: string | null;
          error?: string | null;
        };
        Update: Partial<EvaluationRow>;
      };
      evaluation_overrides: {
        Row: EvaluationOverrideRow;
        Insert: Omit<EvaluationOverrideRow, 'id' | 'created_at' | 'overridden_by'> & {
          id?: string;
          created_at?: string;
          overridden_by?: string;
        };
        Update: Partial<EvaluationOverrideRow>;
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
}
