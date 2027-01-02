import Link from 'next/link';
import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';
import { SetupNotice } from '@/app/auth/auth-form';
import { GoLive } from './go-live';
import { Suspense } from 'react';

async function GoLiveContent() {
  if (!isSupabaseConfigured()) return <section><h1 className="page-heading">Go live</h1><SetupNotice /></section>;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/go-live');
  const { data: profile } = await supabase.from('profiles').select('username').eq('id', user.id).maybeSingle();
  if (!profile?.username) return <section><h1 className="page-heading">Choose a username first</h1><p className="lead">Viewers find your stream through your username.</p><Link className="button" href="/profile">Set up profile</Link></section>;
  return <GoLive />;
}

export default function GoLivePage() {
  return <Suspense fallback={<div className="loading" aria-busy="true">Loading creator studio…</div>}><GoLiveContent /></Suspense>;
}
