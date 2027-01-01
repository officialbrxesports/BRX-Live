'use client';

import { useState } from 'react';
import { apiRequest } from '@/lib/live-api';

export function ReportButton({ type, targetId, label = 'Report' }: { type: 'user' | 'stream' | 'message'; targetId: string | number; label?: string }) {
  const [open, setOpen] = useState(false); const [reason, setReason] = useState(''); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage('');
    try { await apiRequest('/reports', { type, targetId: String(targetId), reason }); setMessage('Report submitted.'); setOpen(false); setReason(''); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Could not submit report.'); }
    finally { setBusy(false); }
  }
  return <span className="report-control"><button className="button button-quiet button-small" type="button" onClick={() => setOpen((value) => !value)}>{label}</button>{open && <form className="report-form" onSubmit={(event) => void submit(event)}><label className="field">Reason<textarea className="input" minLength={5} maxLength={500} required value={reason} onChange={(event) => setReason(event.target.value)} /></label><button className="button button-small" disabled={busy}>{busy ? 'Sending…' : 'Submit report'}</button></form>}{message && <span className="report-result" role="status">{message}</span>}</span>;
}
