import { NextRequest } from 'next/server';
import { createServerClient } from '@/lib/supabase';
import type { JudgeCreatePayload } from '@/lib/types';

export async function GET() {
  const supabase = createServerClient();

  const { data, error } = await supabase
    .from('judges')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }

  return Response.json(data);
}

export async function POST(request: NextRequest) {
  try {
    const body: JudgeCreatePayload = await request.json();

    if (!body.name || !body.system_prompt || !body.model || !body.provider) {
      return Response.json(
        { error: 'name, system_prompt, model, and provider are required' },
        { status: 400 }
      );
    }

    const supabase = createServerClient();

    const { data, error } = await supabase
      .from('judges')
      .insert({
        name: body.name,
        system_prompt: body.system_prompt,
        model: body.model,
        provider: body.provider,
      })
      .select()
      .single();

    if (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }

    return Response.json(data, { status: 201 });
  } catch {
    return Response.json({ error: 'Invalid request body' }, { status: 400 });
  }
}
