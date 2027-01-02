import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { createClient } from '@/lib/supabase/server';
import { MarkRead } from './mark-read';

type Item = { id: string; data: { streamId?: string; hostName?: string; title?: string }; read_at: string | null; created_at: string };

async function List() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/notifications');
  const { data, error } = await supabase.from('notifications').select('id,data,read_at,created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(30);
  if (error) return <p className="empty-state error-state">Notifications couldn’t be loaded.</p>;
  const items = (data ?? []) as Item[];
  if (!items.length) return <p className="empty-state">Nothing yet. Follow creators to hear when they go live.</p>;
  return (
    <>
      <MarkRead ids={items.filter((item) => !item.read_at).map((item) => item.id)} />
      <div className="live-card-list">
        {items.map((item) => (
          <Link className="live-card" href={`/live/${item.data.streamId}`} key={item.id}>
            {!item.read_at && <span className="live-pill">NEW</span>}
            <strong>{item.data.hostName} went live</strong>
            <span>{item.data.title}</span>
            <span>{new Date(item.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })}</span>
          </Link>
        ))}
      </div>
    </>
  );
}

export default function NotificationsPage() {
  return (
    <section className="directory-page">
      <span className="eyebrow">Your updates</span>
      <h1 className="page-heading">Notifications</h1>
      <Suspense fallback={<p className="loading">Loading notifications…</p>}><List /></Suspense>
    </section>
  );
}
