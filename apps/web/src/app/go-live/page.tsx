import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';
import { SetupNotice } from '@/app/auth/auth-form';
import { GoLive } from './go-live';
import { Suspense } from 'react';

async function GoLiveContent() {
  if (!isSupabaseConfigured()) return <section><h1 className="page-heading">Go live</h1><SetupNotice /></section>;
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) redirect('/login?next=/go-live');
  return <GoLive />;
}

export default function GoLivePage() {
  return <Suspense fallback={<div className="loading" aria-busy="true">Loading creator studio…</div>}><GoLiveContent /></Suspense>;
}
