import { createClient } from '@supabase/supabase-js';

// Server-side Supabase client (uses service role key, bypasses RLS).
// We skip the Database generic intentionally — our row types in types.ts
// are the source of truth, applied via explicit casts at query boundaries.
// This avoids Supabase's overly-strict chained-filter inference issues
// (resolves to `never` with .select().eq().in() chains).
export function createServerClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

// Client-side Supabase client (uses anon key, respects RLS)
export function createBrowserClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
