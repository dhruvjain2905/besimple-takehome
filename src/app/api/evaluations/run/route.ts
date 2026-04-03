import { NextRequest } from 'next/server';
import { createServerClient } from '@/lib/supabase';
import { getProvider } from '@/lib/llm';
import type { JudgeRow, Provider } from '@/lib/types';

const CONCURRENCY = 5;

// Lean row types for what we select
interface SubRow { id: string }
interface AssRow { template_id: string; judge_id: string }
interface QRow { id: string; template_id: string; submission_id: string; question_type: string; question_text: string }
interface ARow { question_id: string; raw_data: Record<string, unknown> }
interface RunRow { id: string }
interface EvalIdRow { id: string }

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const queue_id = body.queue_id as string;
    if (!queue_id) {
      return Response.json({ error: 'queue_id is required' }, { status: 400 });
    }

    const supabase = createServerClient();

    // 1. Get all submissions in the queue
    const { data: rawSubs, error: subError } = await supabase
      .from('submissions')
      .select('id')
      .eq('queue_id', queue_id);
    if (subError) throw subError;
    const submissions = (rawSubs || []) as SubRow[];
    if (submissions.length === 0) {
      return Response.json({ error: 'No submissions found in this queue' }, { status: 400 });
    }

    // 2. Get judge assignments for this queue
    const { data: rawAss, error: assError } = await supabase
      .from('judge_assignments')
      .select('template_id, judge_id')
      .eq('queue_id', queue_id);
    if (assError) throw assError;
    const assignments = (rawAss || []) as AssRow[];
    if (assignments.length === 0) {
      return Response.json({ error: 'No judges assigned to questions in this queue' }, { status: 400 });
    }

    // 3. Get all questions for these submissions
    const submissionIds = submissions.map((s) => s.id);
    const { data: rawQ, error: qError } = await supabase
      .from('questions')
      .select('id, template_id, submission_id, question_type, question_text')
      .in('submission_id', submissionIds);
    if (qError) throw qError;
    const questions = (rawQ || []) as QRow[];

    // 4. Get all answers
    const questionIds = questions.map((q) => q.id);
    let answers: ARow[] = [];
    if (questionIds.length > 0) {
      const { data: rawA, error: aError } = await supabase
        .from('answers')
        .select('question_id, raw_data')
        .in('question_id', questionIds);
      if (aError) throw aError;
      answers = (rawA || []) as ARow[];
    }

    const answerMap = new Map(answers.map((a) => [a.question_id, a.raw_data]));

    // 5. Get judge details
    const judgeIds = [...new Set(assignments.map((a) => a.judge_id))];
    const { data: rawJudges, error: jError } = await supabase
      .from('judges')
      .select('*')
      .in('id', judgeIds);
    if (jError) throw jError;
    const judges = ((rawJudges || []) as JudgeRow[]).filter((j) => j.active);

    const judgeMap = new Map(judges.map((j) => [j.id, j]));

    // 6. Build evaluation tasks
    const assignmentsByTemplate = new Map<string, string[]>();
    for (const a of assignments) {
      const existing = assignmentsByTemplate.get(a.template_id) || [];
      existing.push(a.judge_id);
      assignmentsByTemplate.set(a.template_id, existing);
    }

    interface EvalTask {
      submission_id: string;
      question_id: string;
      template_id: string;
      judge: JudgeRow;
      questionText: string;
      questionType: string;
      answer: Record<string, unknown>;
    }

    const tasks: EvalTask[] = [];
    for (const q of questions) {
      const judgeIdsForTemplate = assignmentsByTemplate.get(q.template_id) || [];
      for (const jId of judgeIdsForTemplate) {
        const judge = judgeMap.get(jId);
        if (!judge) continue;

        tasks.push({
          submission_id: q.submission_id,
          question_id: q.id,
          template_id: q.template_id,
          judge,
          questionText: q.question_text,
          questionType: q.question_type,
          answer: answerMap.get(q.id) || {},
        });
      }
    }

    if (tasks.length === 0) {
      return Response.json(
        { error: 'No evaluation tasks to run (check that assigned judges are active)' },
        { status: 400 }
      );
    }

    // 7. Create evaluation run
    const { data: rawRun, error: runError } = await supabase
      .from('evaluation_runs')
      .insert({ queue_id, status: 'running', total_planned: tasks.length })
      .select('id')
      .single();
    if (runError) throw runError;
    const run = rawRun as RunRow;

    // 8. Create pending evaluation records
    const evalInserts = tasks.map((t) => ({
      run_id: run.id,
      submission_id: t.submission_id,
      question_id: t.question_id,
      template_id: t.template_id,
      judge_id: t.judge.id,
      status: 'pending' as const,
    }));

    const { data: rawEvalRows, error: evalError } = await supabase
      .from('evaluations')
      .insert(evalInserts)
      .select('id');
    if (evalError) throw evalError;
    const evalRows = (rawEvalRows || []) as EvalIdRow[];

    // 9. Process in background, return immediately
    processEvaluations(supabase, run.id, tasks, evalRows).catch(
      (err) => console.error('Background evaluation error:', err)
    );

    return Response.json({
      runId: run.id,
      totalPlanned: tasks.length,
      message: `Started evaluation run with ${tasks.length} tasks`,
    });
  } catch (error) {
    console.error('Run evaluation error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return Response.json({ error: message }, { status: 500 });
  }
}

async function processEvaluations(
  supabase: ReturnType<typeof createServerClient>,
  runId: string,
  tasks: {
    submission_id: string;
    question_id: string;
    template_id: string;
    judge: JudgeRow;
    questionText: string;
    questionType: string;
    answer: Record<string, unknown>;
  }[],
  evalRows: { id: string }[]
) {
  let completed = 0;
  let failed = 0;

  for (let i = 0; i < tasks.length; i += CONCURRENCY) {
    const batch = tasks.slice(i, i + CONCURRENCY);
    const batchEvalIds = evalRows.slice(i, i + CONCURRENCY);

    const promises = batch.map(async (task, batchIdx) => {
      const evalId = batchEvalIds[batchIdx].id;
      try {
        const provider = getProvider(task.judge.provider as Provider, task.judge.model);
        const result = await provider.evaluate({
          systemPrompt: task.judge.system_prompt,
          questionText: task.questionText,
          questionType: task.questionType,
          answer: task.answer,
        });

        await supabase
          .from('evaluations')
          .update({ verdict: result.verdict, reasoning: result.reasoning, status: 'completed' })
          .eq('id', evalId);

        completed++;
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Unknown error';
        await supabase
          .from('evaluations')
          .update({ status: 'failed', error: errorMsg })
          .eq('id', evalId);

        failed++;
      }

      await supabase
        .from('evaluation_runs')
        .update({ total_completed: completed, total_failed: failed })
        .eq('id', runId);
    });

    await Promise.all(promises);
  }

  await supabase
    .from('evaluation_runs')
    .update({
      status: failed === tasks.length ? 'failed' : 'completed',
      total_completed: completed,
      total_failed: failed,
      completed_at: new Date().toISOString(),
    })
    .eq('id', runId);
}
