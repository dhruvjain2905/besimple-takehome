'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import type {
  Verdict,
  EnrichedEvaluation,
  CalibrationData,
  EvaluationOverrideRow,
} from '@/lib/types';
import { VerdictChart } from '@/components/VerdictChart';
import { CalibrationMatrix } from '@/components/CalibrationMatrix';
import { OverrideRateChart } from '@/components/OverrideRateChart';
import { OverrideModal } from '@/components/OverrideModal';
import { EvaluationDetailModal } from '@/components/EvaluationDetailModal';

// ─── Helpers ────────────────────────────────────────────────────────────────

const VERDICT_OPTIONS: Verdict[] = ['pass', 'fail', 'inconclusive'];

function Spinner() {
  return (
    <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-copper border-t-transparent" />
  );
}

function verdictBadgeClass(v: Verdict) {
  if (v === 'pass') return 'text-pass bg-pass/10 border-pass/20';
  if (v === 'fail') return 'text-fail bg-fail/10 border-fail/20';
  return 'text-inconclusive bg-inconclusive/10 border-inconclusive/20';
}

// ─── Page ───────────────────────────────────────────────────────────────────

export default function ResultsPage() {
  // Data
  const [allEvaluations, setAllEvaluations] = useState<EnrichedEvaluation[]>([]);
  const [calibration, setCalibration] = useState<CalibrationData | null>(null);
  const [failedJudges, setFailedJudges] = useState<{
    judge_id: string; judge_name: string; judge_model: string; judge_provider: string;
    failed_count: number; sample_error: string;
  }[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters (all multi-select)
  const [activeQueues, setActiveQueues] = useState<Set<string>>(new Set());
  const [activeJudges, setActiveJudges] = useState<Set<string>>(new Set());
  const [activeQuestions, setActiveQuestions] = useState<Set<string>>(new Set());
  const [activeVerdicts, setActiveVerdicts] = useState<Set<Verdict>>(new Set());

  // Modals
  const [detailEvalId, setDetailEvalId] = useState<string | null>(null);
  const [overrideEvalId, setOverrideEvalId] = useState<string | null>(null);

  // Table
  const [evalsLimit, setEvalsLimit] = useState(50);

  // ─── Data Loading ───────────────────────────────────────────────────────

  const loadData = useCallback(async () => {
    setLoading(true);
    const [evalsRes, calibRes] = await Promise.all([
      fetch('/api/evaluations'),
      fetch(`/api/evaluations/calibration`),
    ]);

    if (evalsRes.ok) {
      const data = await evalsRes.json();
      setAllEvaluations(data.evaluations);
      setFailedJudges(data.failedJudges || []);
    }
    if (calibRes.ok) {
      setCalibration(await calibRes.json());
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // ─── Derived Data ─────────────────────────────────────────────────────

  // Queue list
  const queues = useMemo(() => {
    const set = new Set<string>();
    allEvaluations.forEach((e) => {
      if (e.submissions?.queue_id) set.add(e.submissions.queue_id);
    });
    return Array.from(set).sort();
  }, [allEvaluations]);

  // Filter pipeline
  const filtered = useMemo(() => {
    let result = allEvaluations;
    if (activeQueues.size > 0) {
      result = result.filter((e) => e.submissions?.queue_id && activeQueues.has(e.submissions.queue_id));
    }
    if (activeJudges.size > 0) {
      result = result.filter((e) => activeJudges.has(e.judge_id));
    }
    if (activeQuestions.size > 0) {
      result = result.filter((e) => activeQuestions.has(e.template_id));
    }
    if (activeVerdicts.size > 0) {
      result = result.filter((e) => activeVerdicts.has(e.effective_verdict));
    }
    return result;
  }, [allEvaluations, activeQueues, activeJudges, activeQuestions, activeVerdicts]);

  // Stats (use effective verdict)
  const stats = useMemo(() => {
    const total = filtered.length;
    const passCount = filtered.filter((e) => e.effective_verdict === 'pass').length;
    const failCount = filtered.filter((e) => e.effective_verdict === 'fail').length;
    const inconclusiveCount = filtered.filter((e) => e.effective_verdict === 'inconclusive').length;
    const overrideCount = filtered.filter((e) => e.override !== null).length;
    return {
      total,
      passCount,
      failCount,
      inconclusiveCount,
      passRate: total > 0 ? Math.round((passCount / total) * 100) : 0,
      overrideCount,
      overrideRate: total > 0 ? Math.round((overrideCount / total) * 100) : 0,
    };
  }, [filtered]);

  // Filtered WITHOUT judge filter (so all judges stay visible in the picker)
  const filteredExceptJudge = useMemo(() => {
    let result = allEvaluations;
    if (activeQueues.size > 0) result = result.filter((e) => e.submissions?.queue_id && activeQueues.has(e.submissions.queue_id));
    if (activeQuestions.size > 0) result = result.filter((e) => activeQuestions.has(e.template_id));
    if (activeVerdicts.size > 0) result = result.filter((e) => activeVerdicts.has(e.effective_verdict));
    return result;
  }, [allEvaluations, activeQueues, activeQuestions, activeVerdicts]);

  // Filtered WITHOUT question filter (so all questions stay visible in the picker)
  const filteredExceptQuestion = useMemo(() => {
    let result = allEvaluations;
    if (activeQueues.size > 0) result = result.filter((e) => e.submissions?.queue_id && activeQueues.has(e.submissions.queue_id));
    if (activeJudges.size > 0) result = result.filter((e) => activeJudges.has(e.judge_id));
    if (activeVerdicts.size > 0) result = result.filter((e) => activeVerdicts.has(e.effective_verdict));
    return result;
  }, [allEvaluations, activeQueues, activeJudges, activeVerdicts]);

  // Judge performance (uses filteredExceptJudge so all judges remain clickable)
  const judgeData = useMemo(() => {
    const map = new Map<string, {
      id: string; name: string; model: string; provider: string;
      pass: number; fail: number; inconclusive: number; total: number; overrides: number;
    }>();
    filteredExceptJudge.forEach((e) => {
      const id = e.judge_id;
      const name = e.judges?.name || id;
      if (!map.has(id)) {
        map.set(id, {
          id, name, model: e.judges?.model || '', provider: e.judges?.provider || '',
          pass: 0, fail: 0, inconclusive: 0, total: 0, overrides: 0,
        });
      }
      const entry = map.get(id)!;
      entry.total++;
      if (e.effective_verdict === 'pass') entry.pass++;
      else if (e.effective_verdict === 'fail') entry.fail++;
      else entry.inconclusive++;
      if (e.override) entry.overrides++;
    });
    return Array.from(map.values())
      .map((v) => ({
        ...v,
        passRate: v.total > 0 ? Math.round((v.pass / v.total) * 100) : 0,
        overrideRate: v.total > 0 ? Math.round((v.overrides / v.total) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [filteredExceptJudge]);

  // Question difficulty (uses filteredExceptQuestion so all questions remain clickable)
  const questionData = useMemo(() => {
    const map = new Map<string, {
      text: string; type: string; pass: number; fail: number; inconclusive: number; total: number;
    }>();
    filteredExceptQuestion.forEach((e) => {
      const text = e.questions?.question_text || e.template_id;
      const type = e.questions?.question_type || '';
      if (!map.has(e.template_id)) {
        map.set(e.template_id, { text, type, pass: 0, fail: 0, inconclusive: 0, total: 0 });
      }
      const entry = map.get(e.template_id)!;
      entry.total++;
      if (e.effective_verdict === 'pass') entry.pass++;
      else if (e.effective_verdict === 'fail') entry.fail++;
      else entry.inconclusive++;
    });
    return Array.from(map.entries())
      .map(([id, v]) => ({
        templateId: id,
        ...v,
        passRate: v.total > 0 ? Math.round((v.pass / v.total) * 100) : 0,
        failRate: v.total > 0 ? Math.round((v.fail / v.total) * 100) : 0,
      }))
      .sort((a, b) => a.passRate - b.passRate); // hardest first
  }, [filteredExceptQuestion]);

  // Annotator (submission) leaderboard
  const annotatorData = useMemo(() => {
    const map = new Map<string, {
      pass: number; fail: number; inconclusive: number; total: number;
    }>();
    filtered.forEach((e) => {
      if (!map.has(e.submission_id)) {
        map.set(e.submission_id, { pass: 0, fail: 0, inconclusive: 0, total: 0 });
      }
      const entry = map.get(e.submission_id)!;
      entry.total++;
      if (e.effective_verdict === 'pass') entry.pass++;
      else if (e.effective_verdict === 'fail') entry.fail++;
      else entry.inconclusive++;
    });
    return Array.from(map.entries())
      .map(([id, v]) => ({
        submissionId: id,
        ...v,
        passRate: v.total > 0 ? Math.round((v.pass / v.total) * 100) : 0,
      }))
      .sort((a, b) => b.passRate - a.passRate);
  }, [filtered]);

  // Override rate per judge (for chart)
  const overrideRateData = useMemo(() => {
    return judgeData
      .filter((j) => j.overrides > 0)
      .map((j) => ({
        judgeName: j.name,
        judgeId: j.id,
        totalEvals: j.total,
        overrideCount: j.overrides,
        overrideRate: j.overrideRate,
      }));
  }, [judgeData]);

  // Recent overrides for audit trail
  const recentOverrides = useMemo(() => {
    return filtered
      .filter((e) => e.override !== null)
      .sort((a, b) => new Date(b.override!.created_at).getTime() - new Date(a.override!.created_at).getTime())
      .slice(0, 20);
  }, [filtered]);

  // ─── Modal targets ────────────────────────────────────────────────────

  const detailEval = detailEvalId ? allEvaluations.find((e) => e.id === detailEvalId) : null;
  const overrideEval = overrideEvalId ? allEvaluations.find((e) => e.id === overrideEvalId) : null;

  // ─── Override handlers ────────────────────────────────────────────────

  const handleOverrideSubmit = async (verdict: Verdict, reason: string) => {
    if (!overrideEvalId) return;
    const res = await fetch('/api/evaluations/overrides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ evaluation_id: overrideEvalId, override_verdict: verdict, reason }),
    });
    if (res.ok) {
      const override: EvaluationOverrideRow = await res.json();
      setAllEvaluations((prev) =>
        prev.map((e) =>
          e.id === overrideEvalId
            ? { ...e, override, effective_verdict: override.override_verdict }
            : e
        )
      );
    }
  };

  const handleOverrideRevert = async () => {
    if (!overrideEvalId) return;
    const res = await fetch(`/api/evaluations/overrides?evaluation_id=${overrideEvalId}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setAllEvaluations((prev) =>
        prev.map((e) =>
          e.id === overrideEvalId
            ? { ...e, override: null, effective_verdict: e.verdict }
            : e
        )
      );
    }
  };

  // Filter helpers
  const filterCount = [activeQueues.size > 0, activeJudges.size > 0, activeQuestions.size > 0, activeVerdicts.size > 0].filter(Boolean).length;
  const clearFilters = () => {
    setActiveQueues(new Set());
    setActiveJudges(new Set());
    setActiveQuestions(new Set());
    setActiveVerdicts(new Set());
  };

  const toggleJudgeFilter = (id: string) => {
    setActiveJudges((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleQuestionFilter = (id: string) => {
    setActiveQuestions((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleQueueFilter = (id: string) => {
    setActiveQueues((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleVerdictFilter = (v: Verdict) => {
    setActiveVerdicts((prev) => {
      const next = new Set(prev);
      if (next.has(v)) next.delete(v); else next.add(v);
      return next;
    });
  };

  // ─── Loading / Empty states ───────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-3 py-32 text-muted">
        <Spinner /> Loading results...
      </div>
    );
  }

  if (allEvaluations.length === 0) {
    return (
      <div className="mx-auto max-w-md px-6 py-24 text-center">
        <div className="mb-4 text-5xl">📋</div>
        <h1 className="mb-2 text-3xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>
          No Evaluations Yet
        </h1>
        <p className="mb-6 text-muted">Run AI judges on a queue to see results here.</p>
        <a
          href="/"
          className="inline-block rounded-xl bg-gradient-to-br from-copper to-copper-light px-6 py-3 font-bold text-white shadow-lg shadow-copper/25 transition-all hover:shadow-xl hover:-translate-y-0.5"
        >
          Go to Queues
        </a>
      </div>
    );
  }

  const topAnnotator = annotatorData[0];
  const bottomAnnotator = annotatorData.length > 1 ? annotatorData[annotatorData.length - 1] : null;

  // ─── Dashboard ────────────────────────────────────────────────────────

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      {/* ── Header + Filters ── */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-4xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>
            Results Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted">
            {allEvaluations.length} evaluations across {queues.length} queue{queues.length !== 1 ? 's' : ''}
          </p>
        </div>
        {filterCount > 0 && (
          <button
            onClick={clearFilters}
            className="flex items-center gap-2 rounded-xl border border-copper-border bg-copper-bg/50 px-4 py-2 text-sm font-semibold text-copper transition-all hover:bg-copper-bg"
          >
            {filterCount} filter{filterCount !== 1 ? 's' : ''} active
            <span className="text-copper/60">✕</span>
          </button>
        )}
      </div>

      {/* ── Queue Tabs (multi-select) ── */}
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <button
          onClick={() => setActiveQueues(new Set())}
          className={`rounded-xl px-4 py-2 text-sm font-bold transition-all ${
            activeQueues.size === 0
              ? 'bg-copper text-white shadow-md shadow-copper/25'
              : 'border border-border bg-card hover:border-copper-border'
          }`}
        >
          All Queues
        </button>
        {queues.map((q) => (
          <button
            key={q}
            onClick={() => toggleQueueFilter(q)}
            className={`rounded-xl px-4 py-2 text-sm font-bold transition-all ${
              activeQueues.has(q)
                ? 'bg-copper text-white shadow-md shadow-copper/25'
                : 'border border-border bg-card hover:border-copper-border'
            }`}
          >
            {q}
          </button>
        ))}
      </div>

      {/* ── Failed Judges Warning ── */}
      {failedJudges.length > 0 && (
        <div className="mb-6 rounded-2xl border border-fail/30 bg-fail/5 p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fail/15 text-fail text-sm font-bold">!</span>
            <div className="flex-1">
              <p className="font-bold text-fail">
                {failedJudges.length} judge{failedJudges.length !== 1 ? 's' : ''} had evaluation failures
              </p>
              <p className="mt-1 text-xs text-muted">
                These judges were assigned but all their evaluations errored out. Their results are not included in the dashboard.
              </p>
              <div className="mt-3 space-y-2">
                {failedJudges.map((fj) => (
                  <div key={fj.judge_id} className="flex items-center gap-3 rounded-xl border border-fail/20 bg-card px-4 py-2.5">
                    <div className="flex-1 min-w-0">
                      <span className="text-sm font-semibold">{fj.judge_name}</span>
                      <span className="ml-2 text-xs text-muted">{fj.judge_provider} / {fj.judge_model}</span>
                    </div>
                    <span className="shrink-0 rounded-full bg-fail/10 px-2.5 py-0.5 text-xs font-bold text-fail">
                      {fj.failed_count} failed
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted">
                Re-run evaluations after fixing the issue (e.g. API quota, invalid key) to include these judges.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── KPI Summary ── */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Pass Rate</p>
          <p className={`text-3xl font-bold ${
            stats.passRate >= 70 ? 'text-pass' : stats.passRate >= 40 ? 'text-inconclusive' : 'text-fail'
          }`}>{stats.passRate}%</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Total</p>
          <p className="text-3xl font-bold text-copper">{stats.total}</p>
        </div>
        {VERDICT_OPTIONS.map((v) => {
          const count = v === 'pass' ? stats.passCount : v === 'fail' ? stats.failCount : stats.inconclusiveCount;
          const color = v === 'pass' ? 'text-pass' : v === 'fail' ? 'text-fail' : 'text-inconclusive';
          return (
            <button
              key={v}
              onClick={() => toggleVerdictFilter(v)}
              className={`rounded-2xl border p-5 text-left shadow-sm transition-all ${
                activeVerdicts.has(v)
                  ? 'border-copper bg-copper-bg/30'
                  : 'border-border bg-card hover:border-copper-border'
              }`}
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-muted capitalize">{v}</p>
              <p className={`text-3xl font-bold ${color}`}>{count}</p>
            </button>
          );
        })}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Overridden</p>
          <p className={`text-3xl font-bold ${stats.overrideCount > 0 ? 'text-copper' : 'text-muted'}`}>
            {stats.overrideCount}
          </p>
        </div>
      </div>

      {/* ── Annotator Spotlight ── */}
      {annotatorData.length > 0 && (
        <div className="mb-6 grid gap-3 sm:grid-cols-2">
          {/* Top performer */}
          {topAnnotator && (
            <div className="rounded-2xl border border-pass/30 bg-pass/5 p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-pass/15 text-pass text-sm font-bold">★</span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-pass">Top Performer</p>
                  <p className="font-mono text-xs text-muted">{topAnnotator.submissionId}</p>
                </div>
              </div>
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-3xl font-bold text-pass">{topAnnotator.passRate}%</p>
                  <p className="text-xs text-muted">pass rate</p>
                </div>
                <div className="flex gap-2 text-xs">
                  <span className="rounded-full bg-pass/10 px-2 py-0.5 text-pass font-semibold">{topAnnotator.pass} pass</span>
                  <span className="rounded-full bg-fail/10 px-2 py-0.5 text-fail font-semibold">{topAnnotator.fail} fail</span>
                  {topAnnotator.inconclusive > 0 && (
                    <span className="rounded-full bg-inconclusive/10 px-2 py-0.5 text-inconclusive font-semibold">{topAnnotator.inconclusive} ?</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Needs attention */}
          {bottomAnnotator && bottomAnnotator.passRate < 100 && (
            <div className="rounded-2xl border border-fail/30 bg-fail/5 p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-fail/15 text-fail text-sm font-bold">!</span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-fail">Needs Attention</p>
                  <p className="font-mono text-xs text-muted">{bottomAnnotator.submissionId}</p>
                </div>
              </div>
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-3xl font-bold text-fail">{bottomAnnotator.passRate}%</p>
                  <p className="text-xs text-muted">pass rate</p>
                </div>
                <div className="flex gap-2 text-xs">
                  <span className="rounded-full bg-pass/10 px-2 py-0.5 text-pass font-semibold">{bottomAnnotator.pass} pass</span>
                  <span className="rounded-full bg-fail/10 px-2 py-0.5 text-fail font-semibold">{bottomAnnotator.fail} fail</span>
                  {bottomAnnotator.inconclusive > 0 && (
                    <span className="rounded-full bg-inconclusive/10 px-2 py-0.5 text-inconclusive font-semibold">{bottomAnnotator.inconclusive} ?</span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Charts Row ── */}
      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        {/* Verdict Distribution */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h3 className="mb-4 text-xs font-bold uppercase tracking-wider text-muted">
            Verdict Distribution
          </h3>
          <VerdictChart stats={stats} />
          {stats.overrideCount > 0 && (
            <p className="mt-3 text-center text-xs text-copper font-semibold">
              {stats.overrideCount} verdict{stats.overrideCount !== 1 ? 's' : ''} overridden by humans
            </p>
          )}
        </div>

        {/* Judge Performance */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-muted">
            Judge Performance
          </h3>
          <p className="mb-3 text-[10px] text-muted">Click to filter (multi-select)</p>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {judgeData.map((judge) => {
              const isActive = activeJudges.has(judge.id);
              return (
                <button
                  key={judge.id}
                  onClick={() => toggleJudgeFilter(judge.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                    isActive
                      ? 'border-copper bg-copper-bg'
                      : 'border-border hover:border-copper-border'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-semibold truncate">{judge.name}</span>
                      <span className={`text-sm font-bold ${
                        judge.passRate >= 70 ? 'text-pass' : judge.passRate >= 40 ? 'text-inconclusive' : 'text-fail'
                      }`}>
                        {judge.passRate}%
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-border">
                      <div className="flex h-full">
                        <div className="bg-pass transition-all" style={{ width: `${judge.total > 0 ? (judge.pass / judge.total) * 100 : 0}%` }} />
                        <div className="bg-fail transition-all" style={{ width: `${judge.total > 0 ? (judge.fail / judge.total) * 100 : 0}%` }} />
                        <div className="bg-inconclusive transition-all" style={{ width: `${judge.total > 0 ? (judge.inconclusive / judge.total) * 100 : 0}%` }} />
                      </div>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[10px] text-muted">
                      <span>{judge.model}</span>
                      {judge.overrides > 0 && (
                        <span className="text-copper font-semibold">{judge.overrideRate}% overridden</span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Question Difficulty */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-muted">
            Question Difficulty
          </h3>
          <p className="mb-3 text-[10px] text-muted">Sorted hardest-first &middot; Click to filter (multi-select)</p>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {questionData.map((q) => {
              const isActive = activeQuestions.has(q.templateId);
              const difficulty = q.passRate >= 80 ? 'Easy' : q.passRate >= 50 ? 'Medium' : 'Hard';
              const diffColor = q.passRate >= 80 ? 'text-pass bg-pass/10' : q.passRate >= 50 ? 'text-inconclusive bg-inconclusive/10' : 'text-fail bg-fail/10';
              return (
                <button
                  key={q.templateId}
                  onClick={() => toggleQuestionFilter(q.templateId)}
                  className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-all ${
                    isActive
                      ? 'border-copper bg-copper-bg'
                      : 'border-border hover:border-copper-border'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{q.text}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${diffColor}`}>
                        {difficulty}
                      </span>
                      <span className={`text-xs font-bold ${
                        q.passRate >= 70 ? 'text-pass' : q.passRate >= 40 ? 'text-inconclusive' : 'text-fail'
                      }`}>
                        {q.passRate}% pass
                      </span>
                      <span className="text-[10px] text-muted">{q.total} evals</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Inter-Rater Reliability ── */}
      {calibration && (
        <div className="mb-6 rounded-2xl border border-border bg-card p-6 shadow-sm animate-fade-in-up">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold">Inter-Rater Reliability</h3>
              <p className="mt-0.5 text-xs text-muted">
                How often do different AI judges agree on the same answer? This is the key quality metric for annotation pipelines.
              </p>
            </div>
            {calibration.total_multi_judge_pairs > 0 && (
              <div className={`rounded-xl px-4 py-2 text-center ${
                calibration.overall_agreement_rate >= 80 ? 'bg-pass/10' :
                calibration.overall_agreement_rate >= 60 ? 'bg-inconclusive/10' : 'bg-fail/10'
              }`}>
                <p className={`text-2xl font-bold ${
                  calibration.overall_agreement_rate >= 80 ? 'text-pass' :
                  calibration.overall_agreement_rate >= 60 ? 'text-inconclusive' : 'text-fail'
                }`}>
                  {calibration.overall_agreement_rate}%
                </p>
                <p className="text-[10px] font-semibold text-muted uppercase">Agreement</p>
              </div>
            )}
          </div>
          <CalibrationMatrix
            data={calibration}
            onResolve={(evalId) => setOverrideEvalId(evalId)}
          />
        </div>
      )}

      {/* ── Human Override Audit Trail ── */}
      {recentOverrides.length > 0 && (
        <div className="mb-6 grid gap-4 lg:grid-cols-3">
          {/* Override rate per judge */}
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-muted">
              Override Rate by Judge
            </h3>
            <p className="mb-3 text-[10px] text-muted">High rate = prompt needs tuning</p>
            <OverrideRateChart
              data={overrideRateData}
              onJudgeClick={(id) => toggleJudgeFilter(id)}
            />
          </div>

          {/* Recent overrides table */}
          <div className="lg:col-span-2 rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-5 py-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                Override Audit Trail
              </h3>
              <span className="text-xs text-muted">{recentOverrides.length} override{recentOverrides.length !== 1 ? 's' : ''}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-background/50 text-left text-[10px] font-semibold uppercase tracking-wider text-muted">
                    <th className="px-4 py-2">Submission</th>
                    <th className="px-4 py-2">Original</th>
                    <th className="px-4 py-2">Override</th>
                    <th className="px-4 py-2">Reason</th>
                    <th className="px-4 py-2">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOverrides.map((ev) => (
                    <tr
                      key={ev.id}
                      onClick={() => setDetailEvalId(ev.id)}
                      className="cursor-pointer border-b border-border/40 transition-colors hover:bg-copper-bg/10"
                    >
                      <td className="px-4 py-2.5 font-mono text-xs">{ev.submission_id}</td>
                      <td className="px-4 py-2.5">
                        <span className={`rounded-full border px-2 py-0.5 text-xs font-bold capitalize line-through opacity-60 ${verdictBadgeClass(ev.verdict)}`}>
                          {ev.verdict}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`rounded-full border px-2 py-0.5 text-xs font-bold capitalize ${verdictBadgeClass(ev.effective_verdict)}`}>
                          {ev.effective_verdict}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted max-w-48 truncate">
                        {ev.override?.reason}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted whitespace-nowrap">
                        {ev.override ? new Date(ev.override.created_at).toLocaleDateString() : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── Annotator Leaderboard ── */}
      {annotatorData.length > 1 && (
        <div className="mb-6 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                Annotator Leaderboard
              </h3>
              <p className="mt-0.5 text-[10px] text-muted">
                Submissions ranked by pass rate
              </p>
            </div>
            <div className="rounded-lg bg-copper-bg px-3 py-1.5 text-xs font-bold text-copper">
              {annotatorData.length} submissions
            </div>
          </div>
          <div className="overflow-hidden rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-background text-left text-[10px] font-semibold uppercase tracking-wider text-muted">
                  <th className="px-4 py-2.5 w-10">#</th>
                  <th className="px-4 py-2.5">Submission</th>
                  <th className="px-4 py-2.5 text-center">Pass Rate</th>
                  <th className="px-4 py-2.5 text-center">Pass</th>
                  <th className="px-4 py-2.5 text-center">Fail</th>
                  <th className="px-4 py-2.5 text-center">Inconclusive</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody>
                {annotatorData.map((a, i) => (
                  <tr key={a.submissionId} className="border-b border-border/50 last:border-b-0 hover:bg-copper-bg/10 transition-colors">
                    <td className="px-4 py-2.5">
                      <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                        i < 3 ? 'bg-copper/15 text-copper' : 'bg-border text-muted'
                      }`}>
                        {i + 1}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs">{a.submissionId}</td>
                    <td className="px-4 py-2.5 text-center">
                      <div className="inline-flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-border">
                          <div
                            className={`h-full rounded-full ${
                              a.passRate >= 70 ? 'bg-pass' : a.passRate >= 40 ? 'bg-inconclusive' : 'bg-fail'
                            }`}
                            style={{ width: `${a.passRate}%` }}
                          />
                        </div>
                        <span className={`text-xs font-bold ${
                          a.passRate >= 70 ? 'text-pass' : a.passRate >= 40 ? 'text-inconclusive' : 'text-fail'
                        }`}>
                          {a.passRate}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-center text-xs text-pass font-semibold">{a.pass}</td>
                    <td className="px-4 py-2.5 text-center text-xs text-fail font-semibold">{a.fail}</td>
                    <td className="px-4 py-2.5 text-center text-xs text-inconclusive font-semibold">{a.inconclusive}</td>
                    <td className="px-4 py-2.5">
                      {a.passRate < 50 && (
                        <span className="rounded-full bg-fail/10 px-2 py-0.5 text-[10px] font-bold text-fail uppercase">
                          Needs Review
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── All Evaluations Table ── */}
      <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
            All Evaluations
          </h3>
          <span className="text-xs text-muted">
            Showing {Math.min(evalsLimit, filtered.length)} of {filtered.length}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="py-12 text-center text-muted">
            <p className="font-semibold">No evaluations match current filters</p>
            <button onClick={clearFilters} className="mt-2 text-sm text-copper hover:underline">
              Clear all filters
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-background/50 text-left text-[10px] font-semibold uppercase tracking-wider text-muted">
                    <th className="px-5 py-2.5">Submission</th>
                    <th className="px-5 py-2.5">Question</th>
                    <th className="px-5 py-2.5">Judge</th>
                    <th className="px-5 py-2.5">Verdict</th>
                    <th className="px-5 py-2.5">Reasoning</th>
                    <th className="px-5 py-2.5">Date</th>
                    <th className="px-5 py-2.5 w-24">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.slice(0, evalsLimit).map((ev) => {
                    const hasOverride = !!ev.override;
                    return (
                      <tr
                        key={ev.id}
                        onClick={() => setDetailEvalId(ev.id)}
                        className="cursor-pointer border-b border-border/40 transition-colors hover:bg-copper-bg/10"
                      >
                        <td className="px-5 py-3 font-mono text-xs">{ev.submission_id}</td>
                        <td className="px-5 py-3 text-xs max-w-40">
                          <span className="line-clamp-1">
                            {ev.questions?.question_text || ev.template_id}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <span className="rounded-md bg-copper-bg px-2 py-0.5 text-xs font-semibold text-copper">
                            {ev.judges?.name || 'Unknown'}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-1.5">
                            {hasOverride && (
                              <span className={`rounded-full border px-2 py-0.5 text-xs font-bold capitalize line-through opacity-40 ${verdictBadgeClass(ev.verdict)}`}>
                                {ev.verdict}
                              </span>
                            )}
                            <span className={`rounded-full border px-2 py-0.5 text-xs font-bold capitalize ${verdictBadgeClass(ev.effective_verdict)}`}>
                              {ev.effective_verdict}
                            </span>
                            {hasOverride && (
                              <span className="text-[10px] text-copper font-semibold" title="Human override">
                                ✎
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3 text-xs text-muted max-w-80">
                          <span className="line-clamp-1">
                            {hasOverride ? ev.override?.reason : ev.reasoning}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-xs text-muted whitespace-nowrap">
                          {new Date(ev.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-5 py-3">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setOverrideEvalId(ev.id);
                            }}
                            className="rounded-lg border border-border px-2.5 py-1 text-[10px] font-semibold transition-colors hover:border-copper hover:text-copper"
                          >
                            {hasOverride ? 'Edit' : 'Override'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {filtered.length > evalsLimit && (
              <button
                onClick={() => setEvalsLimit((l) => l + 50)}
                className="w-full border-t border-border py-3 text-sm font-semibold text-muted transition-colors hover:text-copper"
              >
                Load more ({filtered.length - evalsLimit} remaining)
              </button>
            )}
          </>
        )}
      </div>

      {/* ── Modals ── */}
      {detailEval && (
        <EvaluationDetailModal
          evaluation={detailEval}
          onClose={() => setDetailEvalId(null)}
          onOverride={() => {
            setDetailEvalId(null);
            setOverrideEvalId(detailEval.id);
          }}
        />
      )}

      {overrideEval && (
        <OverrideModal
          evaluation={overrideEval}
          existingOverride={overrideEval.override}
          onSubmit={handleOverrideSubmit}
          onRevert={handleOverrideRevert}
          onClose={() => setOverrideEvalId(null)}
        />
      )}
    </div>
  );
}
