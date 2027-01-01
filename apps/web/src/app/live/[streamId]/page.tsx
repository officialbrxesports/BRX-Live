import { notFound } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';
import { LivePlayer } from './player';
import { Suspense } from 'react';

async function LiveContent({ params }: { params: Promise<{ streamId: string }> }) {
  if (!isSupabaseConfigured()) return <section><h1 className="page-heading">Live stream</h1><p className="empty-state">Connect Supabase to view streams.</p></section>;
  const { streamId } = await params;
  const supabase = await createClient();
  const { data: stream } = await supabase.from('streams').select('id,host_id,title,status,started_at,ended_at').eq('id', streamId).maybeSingle();
  if (!stream) notFound();
  const { data: host } = await supabase.from('profiles').select('username,display_name,avatar_url').eq('id', stream.host_id).maybeSingle();
  return <LivePlayer stream={{ ...stream, host }} />;
}

export default function LivePage({ params }: { params: Promise<{ streamId: string }> }) {
  return <Suspense fallback={<div className="loading" aria-busy="true">Loading live stream…</div>}><LiveContent params={params} /></Suspense>;
}
