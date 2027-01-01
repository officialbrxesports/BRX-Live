import { AuthForm, SetupNotice } from "@/app/auth/auth-form";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default function ResetPasswordPage() {
  return (
    <section className="auth-wrap">
      <div className="intro"><span className="eyebrow">Fresh start</span><h1>Choose a password that’s yours.</h1><p>Set a new password to secure your BRX Live account.</p></div>
      <div className="card"><span className="eyebrow">Account security</span><h2>Set a new password</h2><p className="card-copy">Use at least 8 characters. You’ll be signed in when it’s saved.</p>{!isSupabaseConfigured() && <SetupNotice />}<AuthForm kind="reset" /></div>
    </section>
  );
}
