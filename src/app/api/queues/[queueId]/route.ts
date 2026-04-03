import { NextRequest } from 'next/server';
import { createServerClient } from '@/lib/supabase';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ queueId: string }> }
) {
  const { queueId } = await params;
  const supabase = createServerClient();

  // Get the queue
  const { data: queue, error: qError } = await supabase
    .from('queues')
    .select('*')
    .eq('id', queueId)
    .single();

  if (qError) {
    return Response.json({ error: 'Queue not found' }, { status: 404 });
  }

  // Get submissions with their questions and answers
  const { data: submissions, error: sError } = await supabase
    .from('submissions')
    .select('*')
    .eq('queue_id', queueId)
    .order('submitted_at', { ascending: true });

  if (sError) {
    return Response.json({ error: sError.message }, { status: 500 });
  }

  // Get unique question templates for this queue
  const submissionIds = submissions.map((s) => s.id);

  let questions: { template_id: string; question_type: string; question_text: string }[] = [];
  if (submissionIds.length > 0) {
    const { data: allQuestions, error: questionError } = await supabase
      .from('questions')
      .select('template_id, question_type, question_text')
      .in('submission_id', submissionIds);

    if (questionError) {
      return Response.json({ error: questionError.message }, { status: 500 });
    }

    // Deduplicate by template_id
    const seen = new Set<string>();
    questions = (allQuestions || []).filter((q) => {
      if (seen.has(q.template_id)) return false;
      seen.add(q.template_id);
      return true;
    });
  }

  return Response.json({
    queue,
    submissions,
    questionTemplates: questions,
  });
}
