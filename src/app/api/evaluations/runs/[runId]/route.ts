import { NextRequest } from 'next/server';
import { createServerClient } from '@/lib/supabase';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ runId: string }> }
) {
  const { runId } = await params;
  const supabase = createServerClient();

  const { data, error } = await supabase
    .from('evaluation_runs')
    .select('*')
    .eq('id', runId)
    .single();

  if (error) {
    return Response.json({ error: 'Run not found' }, { status: 404 });
  }

  return Response.json(data);
}
