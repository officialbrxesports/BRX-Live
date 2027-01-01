"use client";

import Link from "next/link";
import { useActionState } from "react";
import { logIn, resetPassword, sendPasswordReset, signUp } from "@/app/auth/actions";
import type { ActionState } from "@/app/auth/actions";

type FormKind = "login" | "signup" | "forgot" | "reset";

const actions: Record<FormKind, (state: ActionState, formData: FormData) => Promise<ActionState>> = {
  login: logIn,
  signup: signUp,
  forgot: sendPasswordReset,
  reset: resetPassword,
};
const initialActionState: ActionState = { message: "" };

const buttons: Record<FormKind, string> = {
  login: "Log in",
  signup: "Create account",
  forgot: "Send reset link",
  reset: "Save new password",
};

export function AuthForm({ kind, next = "/home" }: { kind: FormKind; next?: string }) {
  const [state, formAction, pending] = useActionState(actions[kind], initialActionState);

  return (
    <form action={formAction}>
      {kind === "signup" && (
        <label className="field">Display name <input className="input" name="display_name" autoComplete="name" maxLength={80} placeholder="How people will know you" /></label>
      )}
      {(kind === "login" || kind === "signup" || kind === "forgot") && (
        <label className="field">Email address <input className="input" name="email" type="email" autoComplete="email" required placeholder="you@example.com" /></label>
      )}
      {(kind === "login" || kind === "signup" || kind === "reset") && (
        <label className="field">{kind === "reset" ? "New password" : "Password"}<input className="input" name="password" type="password" autoComplete={kind === "login" ? "current-password" : "new-password"} minLength={8} required placeholder="At least 8 characters" /></label>
      )}
      {kind === "reset" && (
        <label className="field">Confirm new password <input className="input" name="confirm_password" type="password" autoComplete="new-password" minLength={8} required placeholder="Enter it again" /></label>
      )}
      {kind === "login" && <input type="hidden" name="next" value={next} />}
      {kind === "login" && <div className="form-row"><span>New to BRX Live?</span><Link className="text-link" href="/signup">Create an account</Link></div>}
      <button className="button button-full" type="submit" disabled={pending}>
        {pending ? <><span aria-hidden="true">◌</span> Working…</> : buttons[kind]}
      </button>
      {state.message && <p className={`message${state.error ? " message-error" : ""}`} role={state.error ? "alert" : "status"}>{state.message}</p>}
      {kind === "signup" && <p className="form-foot">Already have an account? <Link className="text-link" href="/login">Log in</Link></p>}
      {kind === "forgot" && <p className="form-foot"><Link className="text-link" href="/login">Back to log in</Link></p>}
    </form>
  );
}

export function SetupNotice() {
  return (
    <div className="setup-callout" role="status">
      <strong>Connect your Supabase project to continue.</strong> Add its project URL and publishable key to <code>apps/web/.env.local</code>, then restart the web app.
    </div>
  );
}

