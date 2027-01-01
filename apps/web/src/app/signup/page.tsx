import { AuthForm, SetupNotice } from "@/app/auth/auth-form";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default function SignupPage() {
  return (
    <section className="auth-wrap">
      <div className="intro">
        <span className="eyebrow">A little more together</span>
        <h1>Your corner of the internet, <span>with your people.</span></h1>
        <p>Make a home for your community. Start with an account, then shape a profile that feels like you.</p>
        <div className="intro-note"><span className="online-dots" aria-hidden="true"><i /><i /><i /></span><span>Built for the moments worth sharing.</span></div>
      </div>
      <div className="card">
        <span className="eyebrow">Join the community</span>
        <h2>Create your account</h2>
        <p className="card-copy">You can set a username and profile photo after signing in.</p>
        {!isSupabaseConfigured() && <SetupNotice />}
        <AuthForm kind="signup" />
      </div>
    </section>
  );
}
