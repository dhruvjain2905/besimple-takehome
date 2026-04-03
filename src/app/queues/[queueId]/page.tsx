'use client';

import { useState, useEffect, useCallback, useRef, use } from 'react';
import Link from 'next/link';
import type { JudgeRow, EvaluationRunRow } from '@/lib/types';

interface QuestionTemplate {
  template_id: string;
  question_type: string;
  question_text: string;
}

interface QueueDetail {
  queue: { id: string; name: string };
  submissions: { id: string; submitted_at: string; labeling_task_id: string }[];
  questionTemplates: QuestionTemplate[];
}

interface AssignmentRow {
  id: string;
  template_id: string;
  judge_id: string;
}

// ─── Small reusable components ───────────────────────────────────────────────

function Spinner({ size = 'sm' }: { size?: 'sm' | 'md' }) {
  const cls = size === 'md' ? 'h-6 w-6' : 'h-4 w-4';
  return (
    <span
      className={`inline-block ${cls} animate-spin rounded-full border-2 border-copper border-t-transparent`}
    />
  );
}

function SectionHeading({
  step,
  title,
  description,
}: {
  step: number;
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-copper text-xs font-bold text-white">
        {step}
      </div>
      <div>
        <h2 className="text-lg font-bold leading-tight">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
    </div>
  );
}

// ─── Judge Assignment Card ────────────────────────────────────────────────────

function JudgeAssignmentCard({
  template,
  judges,
  assignedJudgeIds,
  onToggle,
  saving,
}: {
  template: QuestionTemplate;
  judges: JudgeRow[];
  assignedJudgeIds: Set<string>;
  onToggle: (templateId: string, judgeId: string) => void;
  saving: boolean;
}) {
  const assignedCount = assignedJudgeIds.size;

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm transition-all hover:shadow-md">
      {/* Template info */}
      <div className="mb-4 border-b border-border pb-4">
        <div className="mb-1 flex items-center justify-between gap-2">
          <p className="font-mono text-xs font-semibold text-muted">{template.template_id}</p>
          {assignedCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-copper-bg px-2 py-0.5 text-xs font-semibold text-copper">
              {assignedCount} judge{assignedCount !== 1 ? 's' : ''} assigned
            </span>
          )}
        </div>
        <p className="text-sm font-semibold leading-snug">{template.question_text}</p>
        <p className="mt-1 text-xs text-muted capitalize">{template.question_type.replace(/_/g, ' ')}</p>
      </div>

      {/* Judge checkboxes */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {judges.map((judge) => {
          const isAssigned = assignedJudgeIds.has(judge.id);
          return (
            <button
              key={judge.id}
              onClick={() => onToggle(template.template_id, judge.id)}
              disabled={saving}
              className={`flex items-center gap-2.5 rounded-xl border-2 px-3 py-2.5 text-left text-sm transition-all duration-150 disabled:cursor-wait ${
                isAssigned
                  ? 'border-copper bg-copper-bg'
                  : 'border-border hover:border-copper-border hover:bg-copper-bg/30'
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 text-xs transition-colors ${
                  isAssigned ? 'border-copper bg-copper text-white' : 'border-border'
                }`}
              >
                {isAssigned ? '✓' : ''}
              </span>
              <div className="min-w-0">
                <p className="truncate font-semibold">{judge.name}</p>
                <p className="truncate text-xs text-muted">{judge.model}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Run Status Panel ─────────────────────────────────────────────────────────

function RunStatusPanel({ run }: { run: EvaluationRunRow }) {
  const done = run.total_completed + run.total_failed;
  const pct = run.total_planned > 0 ? (done / run.total_planned) * 100 : 0;
  const isRunning = run.status === 'running';

  return (
    <div className="mt-8 animate-fade-in-up rounded-2xl border border-border bg-card p-6 shadow-sm">
      <SectionHeading
        step={3}
        title="Run Status"
        description={isRunning ? 'Evaluations are in progress…' : 'Run complete.'}
      />

      {/* Progress bar */}
      <div className="mb-5 overflow-hidden rounded-full bg-border" style={{ height: '10px' }}>
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            run.total_failed > 0 && !isRunning
              ? 'bg-gradient-to-r from-copper to-fail'
              : 'bg-gradient-to-r from-copper to-copper-light'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="mb-2 flex items-center justify-between text-sm text-muted">
        <span>
          {isRunning ? 'Running…' : run.status === 'completed' ? 'Complete' : 'Stopped'}
        </span>
        <span className="font-semibold">
          {done} / {run.total_planned}
        </span>
      </div>

      {/* Stats grid */}
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-copper-bg/60 px-3 py-3">
          <p className="text-2xl font-bold text-copper">{run.total_planned}</p>
          <p className="text-xs text-muted">Planned</p>
        </div>
        <div className="rounded-xl bg-pass/8 px-3 py-3">
          <p className="text-2xl font-bold text-pass">{run.total_completed}</p>
          <p className="text-xs text-muted">Completed</p>
        </div>
        <div className="rounded-xl bg-fail/8 px-3 py-3">
          <p className="text-2xl font-bold text-fail">{run.total_failed}</p>
          <p className="text-xs text-muted">Failed</p>
        </div>
      </div>

      {!isRunning && (
        <div className="mt-5 text-center">
          <Link
            href="/results"
            className="inline-block rounded-xl bg-copper px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-copper/25 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-copper/35"
          >
            View Results →
          </Link>
        </div>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function QueueDetailPage({
  params,
}: {
  params: Promise<{ queueId: string }>;
}) {
  const { queueId } = use(params);

  const [data, setData] = useState<QueueDetail | null>(null);
  const [judges, setJudges] = useState<JudgeRow[]>([]);
  const [assignments, setAssignments] = useState<Map<string, Set<string>>>(new Map());
  const [saving, setSaving] = useState(false);
  const [saveQueued, setSaveQueued] = useState(false);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [runStatus, setRunStatus] = useState<EvaluationRunRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [submissionsExpanded, setSubmissionsExpanded] = useState(false);

  const loadData = useCallback(async () => {
    const [queueRes, judgesRes, assignRes] = await Promise.all([
      fetch(`/api/queues/${queueId}`),
      fetch('/api/judges'),
      fetch(`/api/judge-assignments?queueId=${queueId}`),
    ]);

    if (queueRes.ok) setData(await queueRes.json());
    if (judgesRes.ok) {
      const allJudges: JudgeRow[] = await judgesRes.json();
      setJudges(allJudges.filter((j) => j.active));
    }
    if (assignRes.ok) {
      const rows: AssignmentRow[] = await assignRes.json();
      const map = new Map<string, Set<string>>();
      for (const row of rows) {
        if (!map.has(row.template_id)) map.set(row.template_id, new Set());
        map.get(row.template_id)!.add(row.judge_id);
      }
      setAssignments(map);
    }

    setLoading(false);
  }, [queueId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Auto-save assignments with debounce
  const buildPayload = useCallback(
    (currentAssignments: Map<string, Set<string>>) => ({
      queue_id: queueId,
      assignments: Array.from(currentAssignments.entries()).map(([template_id, judgeSet]) => ({
        template_id,
        judge_ids: Array.from(judgeSet),
      })),
    }),
    [queueId]
  );

  const persistAssignments = useCallback(
    async (currentAssignments: Map<string, Set<string>>) => {
      setSaving(true);
      try {
        await fetch('/api/judge-assignments', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(buildPayload(currentAssignments)),
        });
      } finally {
        setSaving(false);
        setSaveQueued(false);
      }
    },
    [buildPayload]
  );

  const toggleAssignment = (templateId: string, judgeId: string) => {
    setAssignments((prev) => {
      const next = new Map(prev);
      if (!next.has(templateId)) next.set(templateId, new Set());
      const set = new Set(next.get(templateId)!);
      if (set.has(judgeId)) {
        set.delete(judgeId);
      } else {
        set.add(judgeId);
      }
      next.set(templateId, set);

      // Debounce auto-save (750 ms)
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      setSaveQueued(true);
      saveTimeoutRef.current = setTimeout(() => {
        persistAssignments(next);
      }, 750);

      return next;
    });
  };

  const runEvaluations = async () => {
    setRunning(true);
    setRunError(null);
    setRunStatus(null);

    // Flush any pending save first
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    await persistAssignments(assignments);

    const res = await fetch('/api/evaluations/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ queue_id: queueId }),
    });

    if (!res.ok) {
      const err = await res.json();
      setRunError(err.error || 'Failed to start evaluation run.');
      setRunning(false);
      return;
    }

    const { runId } = await res.json();

    const poll = async () => {
      const statusRes = await fetch(`/api/evaluations/runs/${runId}`);
      if (!statusRes.ok) return;
      const status: EvaluationRunRow = await statusRes.json();
      setRunStatus(status);
      if (status.status === 'running') {
        setTimeout(poll, 1500);
      } else {
        setRunning(false);
      }
    };
    poll();
  };

  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const totalAssigned = Array.from(assignments.values()).reduce(
    (sum, s) => sum + s.size,
    0
  );

  // ─── Loading state ───────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center py-36 text-muted gap-3">
        <Spinner size="md" />
        <span>Loading queue…</span>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-20 text-center">
        <p className="text-2xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>Queue not found</p>
        <p className="mt-2 text-muted">This queue may have been deleted or the URL is incorrect.</p>
        <Link href="/" className="mt-6 inline-block rounded-xl bg-copper px-5 py-2.5 font-bold text-white transition-all hover:-translate-y-0.5">
          ← Back to Home
        </Link>
      </div>
    );
  }

  const SUBMISSION_PREVIEW_LIMIT = 5;
  const visibleSubmissions = submissionsExpanded
    ? data.submissions
    : data.submissions.slice(0, SUBMISSION_PREVIEW_LIMIT);
  const hasMore = data.submissions.length > SUBMISSION_PREVIEW_LIMIT;

  // ─── Main render ─────────────────────────────────────────────────────────

  return (
    <div className="mx-auto max-w-5xl px-6 py-12">

      {/* ─── Header ─── */}
      <div className="mb-10 animate-fade-in-up">
        <Link href="/" className="inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-copper">
          ← Back to queues
        </Link>

        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1
              className="text-5xl font-bold text-copper"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {data.queue.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
              <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1">
                📋 {data.submissions.length} submission{data.submissions.length !== 1 ? 's' : ''}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1">
                ❓ {data.questionTemplates.length} question template{data.questionTemplates.length !== 1 ? 's' : ''}
              </span>
              {totalAssigned > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-copper-border bg-copper-bg px-3 py-1 text-copper">
                  ⚖️ {totalAssigned} assignment{totalAssigned !== 1 ? 's' : ''}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            <button
              onClick={runEvaluations}
              disabled={running || totalAssigned === 0}
              className="rounded-xl bg-gradient-to-br from-copper to-copper-light px-7 py-3 font-bold text-white shadow-lg shadow-copper/25 transition-all hover:shadow-xl hover:shadow-copper/35 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {running ? (
                <span className="flex items-center gap-2">
                  <Spinner />
                  Running…
                </span>
              ) : (
                '▶ Run AI Judges'
              )}
            </button>
            {totalAssigned === 0 && !running && (
              <p className="text-xs text-muted">Assign judges below to enable</p>
            )}
          </div>
        </div>

        {runError && (
          <div className="mt-4 rounded-xl border border-fail/30 bg-fail/8 p-4 text-sm text-fail">
            {runError}
          </div>
        )}
      </div>

      {/* ─── Section 1: Submissions ─── */}
      <div className="mb-8 animate-fade-in-up rounded-2xl border border-border bg-card p-6 shadow-sm" style={{ animationDelay: '0.05s', animationFillMode: 'both' }}>
        <SectionHeading
          step={1}
          title="Submissions"
          description="All annotation submissions in this queue."
        />

        {data.submissions.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-border py-8 text-center text-muted">
            <p className="font-semibold">No submissions yet</p>
          </div>
        ) : (
          <>
            <div className="overflow-hidden rounded-xl border border-border">
              <table className="w-full text-sm">
                <thead className="bg-background">
                  <tr className="border-b border-border text-left">
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted">Submission ID</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted">Task</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted">Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleSubmissions.map((sub, i) => (
                    <tr
                      key={sub.id}
                      className={`border-b border-border/50 transition-colors hover:bg-copper-bg/30 ${
                        i === visibleSubmissions.length - 1 ? 'border-b-0' : ''
                      }`}
                    >
                      <td className="px-4 py-3 font-mono text-xs text-muted">{sub.id}</td>
                      <td className="px-4 py-3 text-xs">{sub.labeling_task_id}</td>
                      <td className="px-4 py-3 text-xs text-muted">
                        {new Date(sub.submitted_at).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {hasMore && (
              <button
                onClick={() => setSubmissionsExpanded((v) => !v)}
                className="mt-3 w-full rounded-xl border border-border py-2.5 text-sm font-semibold text-muted transition-all hover:border-copper hover:text-copper"
              >
                {submissionsExpanded
                  ? '↑ Show fewer'
                  : `↓ Show all ${data.submissions.length} submissions`}
              </button>
            )}
          </>
        )}
      </div>

      {/* ─── Section 2: Judge Assignments ─── */}
      <div className="mb-8 animate-fade-in-up rounded-2xl border border-border bg-card p-6 shadow-sm" style={{ animationDelay: '0.1s', animationFillMode: 'both' }}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <SectionHeading
            step={2}
            title="Judge Assignments"
            description="Select which judges should evaluate each question type. Changes auto-save."
          />
          <div className="shrink-0 text-right text-xs text-muted">
            {saving ? (
              <span className="inline-flex items-center gap-1 text-copper">
                <Spinner />
                Saving…
              </span>
            ) : saveQueued ? (
              <span className="text-muted">Pending save…</span>
            ) : (
              <span className="text-pass">✓ Saved</span>
            )}
          </div>
        </div>

        {judges.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-border py-10 text-center text-muted">
            <p className="font-semibold">No active judges</p>
            <p className="mt-1 text-sm">
              <Link href="/judges" className="text-copper underline hover:text-copper-light">
                Create judges
              </Link>{' '}
              to assign them here.
            </p>
          </div>
        ) : data.questionTemplates.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-border py-10 text-center text-muted">
            <p className="font-semibold">No question templates found</p>
            <p className="mt-1 text-sm">This queue has no question templates to assign judges to.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {data.questionTemplates.map((qt, i) => (
              <div
                key={qt.template_id}
                className="animate-fade-in-up"
                style={{ animationDelay: `${0.12 + i * 0.05}s`, animationFillMode: 'both' }}
              >
                <JudgeAssignmentCard
                  template={qt}
                  judges={judges}
                  assignedJudgeIds={assignments.get(qt.template_id) ?? new Set()}
                  onToggle={toggleAssignment}
                  saving={saving}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ─── Section 3: Run Status (only when active) ─── */}
      {runStatus && <RunStatusPanel run={runStatus} />}
    </div>
  );
}
