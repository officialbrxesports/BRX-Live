'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '@/lib/live-api';
import { canShowBanControls } from '@/lib/moderation-permissions';

type Report = { id: string; reporter_id: string | null; target_type: 'user' | 'stream' | 'message'; target_id: string; reason: string; created_at: string };
export function AdminConsole({ canBan }: { canBan: boolean }) {
  const [reports, setReports] = useState<Report[]>([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [reasons, setReasons] = useState<Record<string, string>>({}); const [busy, setBusy] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setReports(await apiRequest<Report[]>('/admin/reports', undefined, 'GET')); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load reports.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, [load]);
  async function action(report: Report, kind: 'resolve' | 'hide' | 'end' | 'ban' | 'unban') {
    const key = `${report.id}:${kind}`; setBusy(key); setError('');
    try {
      if (kind === 'resolve') await apiRequest(`/admin/reports/${report.id}/resolve`);
      if (kind === 'hide') await apiRequest(`/admin/messages/${report.target_id}/hide`);
      if (kind === 'end') await apiRequest(`/admin/streams/${report.target_id}/end`);
      if (kind === 'ban') await apiRequest(`/admin/users/${report.target_id}/ban`, { reason: reasons[report.id]?.trim() });
      if (kind === 'unban') await apiRequest(`/admin/users/${report.target_id}/ban`, undefined, 'DELETE');
      if (kind !== 'resolve') await apiRequest(`/admin/reports/${report.id}/resolve`);
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Moderation action failed.'); }
    finally { setBusy(''); }
  }
  return <section className="admin-page"><span className="eyebrow">Trust & safety</span><h1 className="page-heading">Moderation queue</h1><p className="lead">Review reports and take action. Every moderation action is recorded.</p>
    {loading && <p className="loading" aria-busy="true">Loading reports…</p>}{error && <p className="message message-error" role="alert">{error}</p>}
    {!loading && !error && reports.length === 0 && <p className="empty-state">The report queue is clear.</p>}
    <div className="report-list">{reports.map((report) => <article className="report-card" key={report.id}><header><span className="report-type">{report.target_type} report</span><time>{new Date(report.created_at).toLocaleString()}</time></header><p className="report-reason">{report.reason}</p><p className="report-target">Target: <code>{report.target_id}</code></p><div className="report-actions">
      {report.target_type === 'message' && <button className="button button-quiet button-small" disabled={busy !== ''} onClick={() => void action(report, 'hide')}>{busy === `${report.id}:hide` ? 'Hiding…' : 'Hide message'}</button>}
      {report.target_type === 'stream' && <button className="button button-quiet button-small" disabled={busy !== ''} onClick={() => void action(report, 'end')}>{busy === `${report.id}:end` ? 'Ending…' : 'End stream'}</button>}
      {canShowBanControls(canBan) && report.target_type === 'user' && <><input className="input ban-reason" minLength={5} maxLength={500} placeholder="Ban reason" value={reasons[report.id] || ''} onChange={(event) => setReasons((current) => ({ ...current, [report.id]: event.target.value }))} /><button className="button button-danger button-small" disabled={busy !== '' || (reasons[report.id] || '').trim().length < 5} onClick={() => void action(report, 'ban')}>{busy === `${report.id}:ban` ? 'Banning…' : 'Ban user'}</button><button className="button button-quiet button-small" disabled={busy !== ''} onClick={() => void action(report, 'unban')}>Unban user</button></>}
      <button className="button button-quiet button-small" disabled={busy !== ''} onClick={() => void action(report, 'resolve')}>{busy === `${report.id}:resolve` ? 'Resolving…' : 'Resolve report'}</button>
    </div></article>)}</div>
  </section>;
}
