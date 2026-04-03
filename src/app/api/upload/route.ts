import { NextRequest } from 'next/server';
import { createServerClient } from '@/lib/supabase';
import type { RawSubmission } from '@/lib/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate input is an array
    if (!Array.isArray(body)) {
      return Response.json(
        { error: 'Expected a JSON array of submissions' },
        { status: 400 }
      );
    }

    const submissions: RawSubmission[] = body;
    const supabase = createServerClient();

    // Collect unique queue IDs
    const queueIds = [...new Set(submissions.map((s) => s.queueId))];

    // Upsert queues
    const { error: queueError } = await supabase.from('queues').upsert(
      queueIds.map((id) => ({ id, name: id })),
      { onConflict: 'id' }
    );
    if (queueError) throw queueError;

    // Process each submission
    for (const sub of submissions) {
      // Upsert submission
      const { error: subError } = await supabase.from('submissions').upsert(
        {
          id: sub.id,
          queue_id: sub.queueId,
          labeling_task_id: sub.labelingTaskId,
          submitted_at: new Date(sub.createdAt).toISOString(),
          raw_json: sub,
        },
        { onConflict: 'id' }
      );
      if (subError) throw subError;

      // Process questions and answers
      for (const q of sub.questions) {
        const templateId = q.data.id;

        // Upsert question
        const { data: questionRow, error: qError } = await supabase
          .from('questions')
          .upsert(
            {
              template_id: templateId,
              submission_id: sub.id,
              rev: q.rev,
              question_type: q.data.questionType,
              question_text: q.data.questionText,
            },
            { onConflict: 'submission_id,template_id' }
          )
          .select('id')
          .single();
        if (qError) throw qError;

        // Upsert answer if it exists
        const answer = sub.answers[templateId];
        if (answer && questionRow) {
          // Delete existing answer for this question, then insert fresh
          await supabase
            .from('answers')
            .delete()
            .eq('question_id', questionRow.id);

          const { error: aError } = await supabase.from('answers').insert({
            submission_id: sub.id,
            question_id: questionRow.id,
            template_id: templateId,
            raw_data: answer,
          });
          if (aError) throw aError;
        }
      }
    }

    return Response.json({
      message: `Imported ${submissions.length} submissions across ${queueIds.length} queue(s).`,
      queues: queueIds,
      submissionCount: submissions.length,
    });
  } catch (error) {
    console.error('Upload error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return Response.json({ error: message }, { status: 500 });
  }
}
