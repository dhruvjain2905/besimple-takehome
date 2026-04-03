import { NextRequest } from 'next/server';
import { createServerClient } from '@/lib/supabase';
import type { EvaluationRow, EvaluationOverrideRow, Verdict } from '@/lib/types';

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const supabase = createServerClient();

  const judgeIds = sp.get('judgeIds')?.split(',').filter(Boolean);
  const templateIds = sp.get('templateIds')?.split(',').filter(Boolean);
  const verdicts = sp.get('verdicts')?.split(',').filter(Boolean);
  const queueId = sp.get('queueId') || null;

  const { data: rawEvals, error } = await supabase
    .from('evaluations')
    .select('*')
    .eq('status', 'completed')
    .order('created_at', { ascending: false });

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  let evals = (rawEvals || []) as EvaluationRow[];

  if (judgeIds?.length) {
    evals = evals.filter((e) => judgeIds.includes(e.judge_id));
  }
  if (templateIds?.length) {
    evals = evals.filter((e) => templateIds.includes(e.template_id));
  }
  if (verdicts?.length) {
    evals = evals.filter((e) => e.verdict !== null && verdicts.includes(e.verdict));
  }

  // Fetch related data in parallel (including overrides)
  const uniqueJudgeIds = [...new Set(evals.map((e) => e.judge_id))];
  const uniqueQuestionIds = [...new Set(evals.map((e) => e.question_id))];
  const uniqueSubmissionIds = [...new Set(evals.map((e) => e.submission_id))];
  const evalIds = evals.map((e) => e.id);

  const [judgesRes, questionsRes, submissionsRes, overridesRes] = await Promise.all([
    uniqueJudgeIds.length > 0
      ? supabase.from('judges').select('id, name, model, provider').in('id', uniqueJudgeIds)
      : Promise.resolve({ data: [] as { id: string; name: string; model: string; provider: string }[] }),
    uniqueQuestionIds.length > 0
      ? supabase.from('questions').select('id, template_id, question_text, question_type').in('id', uniqueQuestionIds)
      : Promise.resolve({ data: [] as { id: string; template_id: string; question_text: string; question_type: string }[] }),
    uniqueSubmissionIds.length > 0
      ? supabase.from('submissions').select('id, queue_id').in('id', uniqueSubmissionIds)
      : Promise.resolve({ data: [] as { id: string; queue_id: string }[] }),
    evalIds.length > 0
      ? supabase.from('evaluation_overrides').select('*').in('evaluation_id', evalIds)
      : Promise.resolve({ data: [] as EvaluationOverrideRow[] }),
  ]);

  const judgeMap = new Map((judgesRes.data || []).map((j) => [j.id, j]));
  const questionMap = new Map((questionsRes.data || []).map((q) => [q.id, q]));
  const submissionMap = new Map((submissionsRes.data || []).map((s) => [s.id, s]));
  const overrideMap = new Map(
    ((overridesRes.data || []) as EvaluationOverrideRow[]).map((o) => [o.evaluation_id, o])
  );

  // Enrich evaluations with joins + effective verdict
  let enriched = evals.map((e) => {
    const override = overrideMap.get(e.id) || null;
    const effective_verdict = override ? override.override_verdict : e.verdict;
    return {
      ...e,
      effective_verdict,
      judges: judgeMap.get(e.judge_id) || null,
      questions: questionMap.get(e.question_id) || null,
      submissions: submissionMap.get(e.submission_id) || null,
      override,
    };
  });

  // Filter by queue if requested
  if (queueId) {
    enriched = enriched.filter((e) => e.submissions?.queue_id === queueId);
  }

  // Stats use effective verdict
  const total = enriched.length;
  const passCount = enriched.filter((e) => e.effective_verdict === 'pass').length;
  const failCount = enriched.filter((e) => e.effective_verdict === 'fail').length;
  const inconclusiveCount = enriched.filter((e) => e.effective_verdict === 'inconclusive').length;
  const passRate = total > 0 ? Math.round((passCount / total) * 100) : 0;
  const overrideCount = enriched.filter((e) => e.override !== null).length;

  // Also fetch failed evaluations summary (judges that errored out)
  const { data: failedEvals } = await supabase
    .from('evaluations')
    .select('judge_id, error')
    .eq('status', 'failed');

  const failedByJudge = new Map<string, { count: number; sample_error: string }>();
  for (const fe of (failedEvals || []) as { judge_id: string; error: string | null }[]) {
    if (!failedByJudge.has(fe.judge_id)) {
      failedByJudge.set(fe.judge_id, { count: 0, sample_error: fe.error || 'Unknown error' });
    }
    failedByJudge.get(fe.judge_id)!.count++;
  }

  // Get names for failed judges not already in judgeMap
  const failedJudgeIds = [...failedByJudge.keys()].filter((id) => !judgeMap.has(id));
  if (failedJudgeIds.length > 0) {
    const { data: fj } = await supabase.from('judges').select('id, name, model, provider').in('id', failedJudgeIds);
    for (const j of (fj || []) as { id: string; name: string; model: string; provider: string }[]) {
      judgeMap.set(j.id, j);
    }
  }

  const failedJudges = Array.from(failedByJudge.entries()).map(([judgeId, info]) => ({
    judge_id: judgeId,
    judge_name: judgeMap.get(judgeId)?.name || judgeId,
    judge_model: judgeMap.get(judgeId)?.model || '',
    judge_provider: judgeMap.get(judgeId)?.provider || '',
    failed_count: info.count,
    sample_error: info.sample_error.slice(0, 200),
  }));

  return Response.json({
    evaluations: enriched,
    stats: { total, passCount, failCount, inconclusiveCount, passRate, overrideCount },
    failedJudges,
  });
}
