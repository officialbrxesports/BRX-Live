'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { apiRequest } from '@/lib/live-api';
import { ReportButton } from '@/components/report-button';
import { canModerateStreamChat } from '@/lib/moderation-permissions';

type ChatMessage = { id: number | string; stream_id: string; user_id: string; body: string; created_at: string };
type Reaction = { id: number | string; user_id: string; emoji: string };
type ProfileName = { id: string; username: string | null; display_name: string | null };
const QUICK_REACTIONS = ['❤️', '😂', '🔥', '👏'];

export function LiveChat({ streamId, hostId }: { streamId: string; hostId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [userId, setUserId] = useState(''); const [messages, setMessages] = useState<ChatMessage[]>([]); const [names, setNames] = useState<Record<string, string>>({});
  const [reactions, setReactions] = useState<Reaction[]>([]); const [draft, setDraft] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [muted, setMuted] = useState<Record<string, boolean>>({});
  const isHost = canModerateStreamChat(userId, hostId);

  useEffect(() => {
    let active = true;
    const hydrateNames = async (ids: string[]) => {
      const unknown = [...new Set(ids)].filter((id) => id && !names[id]);
      if (!unknown.length) return;
      const { data } = await supabase.from('profiles').select('id,username,display_name').in('id', unknown);
      if (!active) return;
      setNames((current) => ({ ...current, ...Object.fromEntries((data ?? []).map((profile: ProfileName) => [profile.id, profile.display_name || `@${profile.username || profile.id.slice(0, 8)}`])) }));
    };
    void supabase.auth.getUser().then(({ data }) => { if (active) setUserId(data.user?.id ?? ''); });
    const channel = supabase.channel(`stream:${streamId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `stream_id=eq.${streamId}` }, ({ new: row }) => {
        const message = row as ChatMessage & { hidden?: boolean };
        if (!message.hidden) { setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message].slice(-100)); void hydrateNames([message.user_id]); }
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'stream_reactions', filter: `stream_id=eq.${streamId}` }, ({ new: row }) => setReactions((current) => [...current.slice(-19), row as Reaction]))
      .on('broadcast', { event: 'message_hidden' }, ({ payload }) => setMessages((current) => current.filter((message) => String(message.id) !== String(payload.messageId))))
      .subscribe((status) => {
        if (status !== 'SUBSCRIBED') return;
        void apiRequest<ChatMessage[]>(`/streams/${streamId}/chat`, undefined, 'GET').then((rows) => {
          if (active) {
            setMessages((current) => [...rows, ...current].filter((message, index, all) => all.findIndex((item) => item.id === message.id) === index).slice(-100));
            void hydrateNames(rows.map((item) => item.user_id));
          }
        }).catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'Chat is unavailable.'); });
      });
    return () => { active = false; void supabase.removeChannel(channel); };
    // Profile-name lookup is intentionally kept local to this subscription lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streamId, supabase]);

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!draft.trim() || busy) return; setBusy(true); setError('');
    try { const created = await apiRequest<ChatMessage>(`/streams/${streamId}/chat`, { message: draft }); setMessages((current) => current.some((item) => item.id === created.id) ? current : [...current, created].slice(-100)); setDraft(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Message could not be sent.'); }
    finally { setBusy(false); }
  }
  async function react(emoji: string) {
    try { await apiRequest(`/streams/${streamId}/reactions`, { emoji }); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Reaction could not be sent.'); }
  }
  async function hide(messageId: number | string) {
    try { await apiRequest(`/streams/${streamId}/chat/${messageId}/hide`); setMessages((current) => current.filter((message) => message.id !== messageId)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Message could not be hidden.'); }
  }
  async function toggleMute(viewerId: string) {
    try { const next = !muted[viewerId]; await apiRequest(`/streams/${streamId}/mutes/${viewerId}`, undefined, next ? 'POST' : 'DELETE'); setMuted((current) => ({ ...current, [viewerId]: next })); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Viewer mute could not be changed.'); }
  }

  return <section className="live-chat"><header className="chat-header"><div><span className="eyebrow">Live chat</span><h2>Say hello</h2></div><span className="chat-count">{messages.length} recent</span></header>
    <div className="reaction-row" aria-label="Send a reaction">{QUICK_REACTIONS.map((emoji) => <button className="reaction-button" key={emoji} type="button" onClick={() => void react(emoji)} aria-label={`React ${emoji}`}>{emoji}</button>)}<div className="reaction-feed" aria-live="polite">{reactions.slice(-8).map((reaction) => <span key={reaction.id}>{reaction.emoji}</span>)}</div></div>
    <div className="chat-messages" aria-live="polite">{messages.length === 0 && !error && <p className="empty-state">Be the first to say hello.</p>}{messages.map((message) => <article className="chat-message" key={message.id}><div className="chat-message-copy"><strong>{names[message.user_id] || `@${message.user_id.slice(0, 8)}`}</strong><time>{new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time><p>{message.body}</p></div><div className="chat-message-actions"><ReportButton type="message" targetId={message.id} label="Report" />{isHost && message.user_id !== hostId && <><button className="button button-quiet button-small" type="button" onClick={() => void hide(message.id)}>Hide</button><button className="button button-quiet button-small" type="button" onClick={() => void toggleMute(message.user_id)}>{muted[message.user_id] ? 'Unmute' : 'Mute'}</button></>}</div></article>)}</div>
    {error && <p className="message message-error" role="alert">{error}</p>}
    <form className="chat-compose" onSubmit={(event) => void send(event)}><input className="input" aria-label="Chat message" maxLength={500} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write a message…" /><button className="button button-small" disabled={busy || !draft.trim()}>{busy ? 'Sending…' : 'Send'}</button></form>
  </section>;
}
