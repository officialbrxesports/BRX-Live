import { CreatorDirectory } from "@/components/creator-directory";
import { SetupNotice } from "@/app/auth/auth-form";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Suspense } from "react";

async function LiveStreams() {
  const supabase = await createClient();
  const { data: streams, error } = await supabase.from('streams').select('id,host_id,title,started_at').eq('status', 'live').order('started_at', { ascending: false }).limit(12);
  if (error) return <p className="empty-state error-state">Live streams couldn’t be loaded right now.</p>;
  if (!streams?.length) return <p className="empty-state">No one is live right now. Check back soon.</p>;
  const { data: profiles } = await supabase.from('profiles').select('id,username,display_name').in('id', streams.map((stream) => stream.host_id));
  const byId = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
  const visible = streams.filter((stream) => byId.get(stream.host_id)?.username);
  if (!visible.length) return <p className="empty-state">No creators are live right now.</p>;
  return <div className="live-card-list">{visible.map((stream) => { const host = byId.get(stream.host_id)!; return <Link className="live-card" href={`/live/${stream.id}`} key={stream.id}><span className="live-pill">LIVE</span><strong>{stream.title}</strong><span>by {host.display_name || `@${host.username}`}</span><span className="live-watch-link">Watch →</span></Link>; })}</div>;
}

export default function ExplorePage() {
  return (
    <section className="directory-page">
      <span className="eyebrow">Meet the community</span>
      <h1 className="page-heading">Explore creators</h1>
      <p className="lead">A fresh look at creators who’ve recently joined BRX Live.</p>
      {!isSupabaseConfigured() ? <SetupNotice /> : <CreatorDirectory mode="explore" />}
      <section className="live-streams-empty" aria-labelledby="live-streams-heading">
        <div><span className="eyebrow">Live now</span><h2 id="live-streams-heading">Live streams</h2></div>
        <p>Find a creator and drop into their stream.</p>
        {!isSupabaseConfigured() ? <span className="empty-badge">Connect Supabase to load live streams</span> : <Suspense fallback={<p className="loading" aria-busy="true">Loading live streams…</p>}><LiveStreams /></Suspense>}
      </section>
    </section>
  );
}
