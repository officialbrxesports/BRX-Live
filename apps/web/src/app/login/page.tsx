import Link from "next/link";
import { Suspense } from "react";
import { AuthForm, SetupNotice } from "@/app/auth/auth-form";
import { isSupabaseConfigured } from "@/lib/supabase/config";

async function LoginContent({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const params = await searchParams;
  return (
    <section className="auth-wrap">
      <div className="intro">
        <span className="eyebrow">Your people, in real time</span>
        <h1>Good things happen when you show up.</h1>
        <p>A calmer place to catch up, share what you’re into, and go live with the people who get it.</p>
        <div className="intro-note"><span className="online-dots" aria-hidden="true"><i /><i /><i /></span><span>Small rooms. Real conversations.</span></div>
      </div>
      <div className="card">
        <span className="eyebrow">Welcome back</span>
        <h2>Log in to BRX Live</h2>
        <p className="card-copy">Pick up where your community left off.</p>
        {!isSupabaseConfigured() && <SetupNotice />}
        {params.error === "callback" && <p className="message message-error" role="alert">That email link could not be verified. Request a fresh link and try again.</p>}
        <AuthForm kind="login" next={params.next} />
        <p className="form-foot"><Link className="text-link" href="/forgot-password">Forgot your password?</Link></p>
      </div>
    </section>
  );
}

export default function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  return <Suspense fallback={<div className="loading" aria-busy="true">Loading sign in…</div>}><LoginContent searchParams={searchParams} /></Suspense>;
}
