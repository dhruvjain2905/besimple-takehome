import { NextRequest } from 'next/server';
import { createServerClient } from '@/lib/supabase';
import type { Verdict, EvaluationOverrideRow } from '@/lib/types';

const VALID_VERDICTS: Verdict[] = ['pass', 'fail', 'inconclusive'];

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { evaluation_id, override_verdict, reason } = body as {
      evaluation_id: string;
      override_verdict: Verdict;
      reason: string;
    };

    if (!evaluation_id || !override_verdict || !reason?.trim()) {
      return Response.json(
        { error: 'evaluation_id, override_verdict, and reason are required' },
        { status: 400 }
      );
    }

    if (!VALID_VERDICTS.includes(override_verdict)) {
      return Response.json(
        { error: `Invalid verdict. Must be one of: ${VALID_VERDICTS.join(', ')}` },
        { status: 400 }
      );
    }

    const supabase = createServerClient();

    // Fetch the evaluation to get original verdict
    const { data: evalRow, error: evalError } = await supabase
      .from('evaluations')
      .select('id, verdict')
      .eq('id', evaluation_id)
      .single();

    if (evalError || !evalRow) {
      return Response.json({ error: 'Evaluation not found' }, { status: 404 });
    }

    const original_verdict = (evalRow as { id: string; verdict: Verdict }).verdict;

    // Upsert override (one per evaluation)
    const { data: override, error: overrideError } = await supabase
      .from('evaluation_overrides')
      .upsert(
        {
          evaluation_id,
          original_verdict,
          override_verdict,
          reason: reason.trim(),
        },
        { onConflict: 'evaluation_id' }
      )
      .select('*')
      .single();

    if (overrideError) throw overrideError;

    return Response.json(override as EvaluationOverrideRow);
  } catch (error) {
    console.error('Override error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const evaluationId = request.nextUrl.searchParams.get('evaluation_id');
    if (!evaluationId) {
      return Response.json({ error: 'evaluation_id is required' }, { status: 400 });
    }

    const supabase = createServerClient();

    const { error } = await supabase
      .from('evaluation_overrides')
      .delete()
      .eq('evaluation_id', evaluationId);

    if (error) throw error;

    return Response.json({ success: true });
  } catch (error) {
    console.error('Delete override error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return Response.json({ error: message }, { status: 500 });
  }
}
