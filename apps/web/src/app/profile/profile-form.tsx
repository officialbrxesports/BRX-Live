"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { updateProfile, type ActionState } from "@/app/auth/actions";
import { AvatarCropper } from "./avatar-cropper";

const initialActionState: ActionState = { message: "" };
const USERNAME_PATTERN = /^(?!\.)(?!.*\.\.)(?!.*\.$)[a-z0-9_.]{3,30}$/;

export function ProfileForm({ username, displayName, bio, onSaved }: { username: string; displayName: string; bio: string; onSaved: () => void }) {
  const [state, formAction, pending] = useActionState(updateProfile, initialActionState);
  const [values, setValues] = useState({ username, displayName, bio });
  const [picked, setPicked] = useState<File | null>(null);
  const [avatar, setAvatar] = useState<File | null>(null);
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    if (state.message && !state.error) onSaved();
  }, [state, onSaved]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (values.username && !USERNAME_PATTERN.test(values.username)) {
      setLocalError("Username: 3–30 characters. Letters a–z, numbers, _ and . only. No dot at the start or end, and no two dots together.");
      return;
    }
    setLocalError("");
    const data = new FormData(event.currentTarget);
    if (avatar) data.set("avatar", avatar);
    startTransition(() => formAction(data));
  }

  return (
    <form onSubmit={submit}>
      <label className="field">Username
        <input className="input" name="username" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={30} placeholder="your_name" value={values.username}
          onChange={(event) => setValues({ ...values, username: event.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, "") })} />
      </label>
      <label className="field">Name
        <input className="input" name="display_name" autoComplete="name" placeholder="Any style: ★ 𝓝𝓲𝓴 ★" value={values.displayName}
          onChange={(event) => setValues({ ...values, displayName: event.target.value })} />
      </label>
      <label className="field">Bio
        <textarea className="textarea" name="bio" maxLength={500} placeholder="About you, and your links (https://…)" value={values.bio}
          onChange={(event) => setValues({ ...values, bio: event.target.value })} />
        <span className="char-count">{values.bio.length}/500</span>
      </label>
      {picked ? (
        <AvatarCropper file={picked} onCancel={() => setPicked(null)} onDone={(cropped) => { setAvatar(cropped); setPicked(null); }} />
      ) : (
        <label className="field">Profile photo
          <input className="file-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            if (file.size > 10 * 1024 * 1024) { setLocalError("Choose an image of 10 MB or smaller."); return; }
            setLocalError("");
            setPicked(file);
          }} />
          {avatar && <span className="card-copy">Photo ready. Press Save changes.</span>}
        </label>
      )}
      {(localError || state.error) && <p className="message message-error" role="alert">{localError || state.message}</p>}
      <button className="button button-full" type="submit" disabled={pending || Boolean(picked)}>{pending ? "Saving…" : "Save changes"}</button>
    </form>
  );
}
