import { AuthForm, SetupNotice } from "@/app/auth/auth-form";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default function ForgotPasswordPage() {
  return (
    <section className="auth-wrap">
      <div className="intro"><span className="eyebrow">Account recovery</span><h1>We’ll help you get back in.</h1><p>Enter the email on your account and we’ll send a secure password reset link.</p></div>
      <div className="card"><span className="eyebrow">Password help</span><h2>Reset your password</h2><p className="card-copy">The link will take you back to BRX Live to choose a new password.</p>{!isSupabaseConfigured() && <SetupNotice />}<AuthForm kind="forgot" /></div>
    </section>
  );
}
