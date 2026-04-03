import { NextRequest } from 'next/server';
import { createServerClient } from '@/lib/supabase';
import type { AssignmentUpsertPayload } from '@/lib/types';

export async function GET(request: NextRequest) {
  const queueId = request.nextUrl.searchParams.get('queueId');
  if (!queueId) {
    return Response.json({ error: 'queueId is required' }, { status: 400 });
  }

  const supabase = createServerClient();

  const { data, error } = await supabase
    .from('judge_assignments')
    .select('*, judges(*)')
    .eq('queue_id', queueId);

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  return Response.json(data);
}

export async function PUT(request: NextRequest) {
  try {
    const body: AssignmentUpsertPayload = await request.json();
    const { queue_id, assignments } = body;

    if (!queue_id || !assignments) {
      return Response.json(
        { error: 'queue_id and assignments are required' },
        { status: 400 }
      );
    }

    const supabase = createServerClient();

    // Delete all existing assignments for this queue
    const { error: deleteError } = await supabase
      .from('judge_assignments')
      .delete()
      .eq('queue_id', queue_id);

    if (deleteError) throw deleteError;

    // Insert new assignments
    const rows = assignments.flatMap((a) =>
      a.judge_ids.map((judgeId) => ({
        queue_id,
        template_id: a.template_id,
        judge_id: judgeId,
      }))
    );

    if (rows.length > 0) {
      const { error: insertError } = await supabase
        .from('judge_assignments')
        .insert(rows);

      if (insertError) throw insertError;
    }

    return Response.json({ success: true, count: rows.length });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return Response.json({ error: message }, { status: 500 });
  }
}
