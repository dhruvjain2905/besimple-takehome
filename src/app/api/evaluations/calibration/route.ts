import { NextRequest } from 'next/server';
import { createServerClient } from '@/lib/supabase';
import type { Verdict, CalibrationData, CalibrationJudgePair, CalibrationDisagreement } from '@/lib/types';

interface EvalRow {
  id: string;
  submission_id: string;
  template_id: string;
  question_id: string;
  judge_id: string;
  verdict: Verdict;
  reasoning: string | null;
}

interface JudgeInfo {
  id: string;
  name: string;
}

interface QuestionInfo {
  id: string;
  question_text: string;
}

export async function GET(request: NextRequest) {
  try {
    const queueId = request.nextUrl.searchParams.get('queueId') || null;
    const supabase = createServerClient();

    // Fetch completed evaluations
    const { data: rawEvals, error: evalError } = await supabase
      .from('evaluations')
      .select('id, submission_id, template_id, question_id, judge_id, verdict, reasoning')
      .eq('status', 'completed')
      .not('verdict', 'is', null);

    if (evalError) throw evalError;
    let evals = (rawEvals || []) as EvalRow[];

    // Filter by queue if needed
    if (queueId && evals.length > 0) {
      const subIds = [...new Set(evals.map((e) => e.submission_id))];
      const { data: subs } = await supabase
        .from('submissions')
        .select('id, queue_id')
        .in('id', subIds);
      const queueSubs = new Set(
        ((subs || []) as { id: string; queue_id: string }[])
          .filter((s) => s.queue_id === queueId)
          .map((s) => s.id)
      );
      evals = evals.filter((e) => queueSubs.has(e.submission_id));
    }

    // Fetch judge names
    const judgeIds = [...new Set(evals.map((e) => e.judge_id))];
    const { data: rawJudges } = judgeIds.length > 0
      ? await supabase.from('judges').select('id, name').in('id', judgeIds)
      : { data: [] };
    const judgeMap = new Map(
      ((rawJudges || []) as JudgeInfo[]).map((j) => [j.id, j])
    );

    // Fetch question texts
    const questionIds = [...new Set(evals.map((e) => e.question_id))];
    const { data: rawQuestions } = questionIds.length > 0
      ? await supabase.from('questions').select('id, question_text').in('id', questionIds)
      : { data: [] };
    const questionMap = new Map(
      ((rawQuestions || []) as QuestionInfo[]).map((q) => [q.id, q])
    );

    // Group by (submission_id, template_id) — same answer evaluated by multiple judges
    const groups = new Map<string, EvalRow[]>();
    for (const e of evals) {
      const key = `${e.submission_id}::${e.template_id}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(e);
    }

    // Only keep groups with 2+ judges
    const multiJudgeGroups = [...groups.entries()].filter(([, rows]) => rows.length >= 2);

    let agreementCount = 0;
    let disagreementCount = 0;
    const disagreements: CalibrationDisagreement[] = [];

    // Track pairwise data for Cohen's Kappa
    const pairData = new Map<string, { verdicts_a: Verdict[]; verdicts_b: Verdict[] }>();

    for (const [, rows] of multiJudgeGroups) {
      const verdicts = rows.map((r) => r.verdict);
      const allSame = verdicts.every((v) => v === verdicts[0]);

      if (allSame) {
        agreementCount++;
      } else {
        disagreementCount++;
        disagreements.push({
          submission_id: rows[0].submission_id,
          template_id: rows[0].template_id,
          question_text: questionMap.get(rows[0].question_id)?.question_text || rows[0].template_id,
          verdicts: rows.map((r) => ({
            judge_id: r.judge_id,
            judge_name: judgeMap.get(r.judge_id)?.name || r.judge_id,
            verdict: r.verdict,
            reasoning: r.reasoning || '',
            evaluation_id: r.id,
          })),
        });
      }

      // Build pairwise comparisons
      for (let i = 0; i < rows.length; i++) {
        for (let j = i + 1; j < rows.length; j++) {
          const [a, b] = [rows[i].judge_id, rows[j].judge_id].sort();
          const pairKey = `${a}::${b}`;
          if (!pairData.has(pairKey)) {
            pairData.set(pairKey, { verdicts_a: [], verdicts_b: [] });
          }
          const pair = pairData.get(pairKey)!;
          // Ensure consistent ordering: lower id = rater A
          if (rows[i].judge_id <= rows[j].judge_id) {
            pair.verdicts_a.push(rows[i].verdict);
            pair.verdicts_b.push(rows[j].verdict);
          } else {
            pair.verdicts_a.push(rows[j].verdict);
            pair.verdicts_b.push(rows[i].verdict);
          }
        }
      }
    }

    // Compute Cohen's Kappa for each judge pair
    const categories: Verdict[] = ['pass', 'fail', 'inconclusive'];
    const judgePairs: CalibrationJudgePair[] = [];

    for (const [pairKey, data] of pairData.entries()) {
      const [judgeAId, judgeBId] = pairKey.split('::');
      const n = data.verdicts_a.length;
      if (n === 0) continue;

      // Observed agreement
      let agreements = 0;
      for (let i = 0; i < n; i++) {
        if (data.verdicts_a[i] === data.verdicts_b[i]) agreements++;
      }
      const po = agreements / n;

      // Expected agreement by chance
      let pe = 0;
      for (const cat of categories) {
        const propA = data.verdicts_a.filter((v) => v === cat).length / n;
        const propB = data.verdicts_b.filter((v) => v === cat).length / n;
        pe += propA * propB;
      }

      const kappa = pe === 1 ? 1 : (po - pe) / (1 - pe);

      judgePairs.push({
        judge_a: { id: judgeAId, name: judgeMap.get(judgeAId)?.name || judgeAId },
        judge_b: { id: judgeBId, name: judgeMap.get(judgeBId)?.name || judgeBId },
        agreement_rate: Math.round(po * 100),
        cohens_kappa: Math.round(kappa * 100) / 100,
        total_shared: n,
        agreements,
      });
    }

    const totalPairs = multiJudgeGroups.length;
    const overallRate = totalPairs > 0
      ? Math.round((agreementCount / totalPairs) * 100)
      : 100;

    const result: CalibrationData = {
      overall_agreement_rate: overallRate,
      total_multi_judge_pairs: totalPairs,
      agreement_count: agreementCount,
      disagreement_count: disagreementCount,
      judge_pairs: judgePairs.sort((a, b) => b.total_shared - a.total_shared),
      disagreements: disagreements.sort((a, b) => b.verdicts.length - a.verdicts.length),
    };

    return Response.json(result);
  } catch (error) {
    console.error('Calibration error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return Response.json({ error: message }, { status: 500 });
  }
}
