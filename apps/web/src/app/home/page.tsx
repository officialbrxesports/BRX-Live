import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

async function HomeContent() {
  if (!isSupabaseConfigured()) {
    return <section><span className="eyebrow">BRX Live</span><h1 className="page-heading">Your community starts here.</h1><div className="setup-callout">Connect Supabase in <code>apps/web/.env.local</code> to sign in and open your home page.</div><Link className="button" href="/login">Go to log in</Link></section>;
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("display_name, username").eq("id", user.id).maybeSingle();
  const name = profile?.display_name || profile?.username || user.email?.split("@")[0] || "there";

  return (
    <section className="home-layout">
      <div>
        <span className="eyebrow">Your community, your pace</span>
        <h1 className="home-title">Good to see you,<br /><span>{name}.</span></h1>
        <p className="lead">This is your home base. Your profile is ready whenever you want to make it your own.</p>
        <Link className="button" href="/profile">View and edit your profile <span aria-hidden="true">↗</span></Link>
      </div>
      <aside className="home-panel">
        <span className="eyebrow">Getting started</span>
        <h2>Make yourself at home</h2>
        <p>Add a username, a little about yourself, and a photo so people know it’s you.</p>
        <Link className="text-link" href="/profile">Set up your profile →</Link>
      </aside>
    </section>
  );
}

export default function HomePage() {
  return <Suspense fallback={<div className="loading" aria-busy="true">Loading your home…</div>}><HomeContent /></Suspense>;
}
