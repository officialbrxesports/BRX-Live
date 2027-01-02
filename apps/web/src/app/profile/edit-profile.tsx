'use client';

import { useCallback, useRef, useState } from 'react';
import { ProfileForm } from './profile-form';

export function EditProfile(props: { username: string; displayName: string; bio: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => dialog.current?.close(), []);

  return (
    <>
      <button className="button button-small edit-profile-button" type="button" onClick={() => { setOpen(true); dialog.current?.showModal(); }}>Edit profile</button>
      <dialog ref={dialog} className="edit-dialog" onClose={() => setOpen(false)} aria-label="Edit profile">
        <div className="edit-dialog-head">
          <h2>Edit profile</h2>
          <button className="button button-quiet button-small" type="button" onClick={close}>Close</button>
        </div>
        {open && <ProfileForm {...props} onSaved={close} />}
      </dialog>
    </>
  );
}
