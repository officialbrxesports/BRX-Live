"use client";

import { useActionState, useState } from "react";
import { updateProfile, type ActionState } from "@/app/auth/actions";

const initialActionState: ActionState = { message: "" };

export function ProfileForm({
  username,
  displayName,
  bio,
}: {
  username: string;
  displayName: string;
  bio: string;
}) {
  const [state, formAction, pending] = useActionState(updateProfile, initialActionState);
  const [fileError, setFileError] = useState("");

  return (
    <form action={formAction} className="card">
      <span className="eyebrow">Make it yours</span>
      <h2>Edit profile</h2>
      <p className="card-copy">Your username is how people can find you.</p>
      <label className="field">Username<input className="input" name="username" autoComplete="username" defaultValue={username} minLength={3} maxLength={30} pattern="[a-z0-9_]{3,30}" placeholder="your_name" /></label>
      <label className="field">Display name<input className="input" name="display_name" autoComplete="name" defaultValue={displayName} maxLength={80} placeholder="Your name" /></label>
      <label className="field">Bio<textarea className="textarea" name="bio" defaultValue={bio} maxLength={300} placeholder="A few words about you" /></label>
      <label className="field">Profile photo <span className="card-copy">JPEG, PNG, WebP, or GIF · up to 2 MB</span><input className="file-input" name="avatar" type="file" onChange={(event) => { const tooBig = (event.target.files?.[0]?.size ?? 0) > 2 * 1024 * 1024; setFileError(tooBig ? "Choose an image of 2 MB or smaller." : ""); if (tooBig) event.target.value = ""; }} accept="image/jpeg,image/png,image/webp,image/gif" /></label>
      {fileError && <p className="message message-error" role="alert">{fileError}</p>}
      <button className="button button-full" type="submit" disabled={pending}>{pending ? "Saving…" : "Save changes"}</button>
      {state.message && <p className={`message${state.error ? " message-error" : ""}`} role={state.error ? "alert" : "status"}>{state.message}</p>}
    </form>
  );
}
