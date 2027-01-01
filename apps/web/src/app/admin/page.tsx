import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';
import { AdminConsole } from './admin-console';

async function AdminContent() {
  if (!isSupabaseConfigured()) redirect('/login?next=/admin');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/admin');
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) redirect('/home');
  const apiUrl = process.env.NEXT_PUBLIC_API_URL?.trim() || 'http://localhost:4000';
  let access: { allowed: boolean; canBan: boolean } | null = null;
  let response: Response;
  try {
    response = await fetch(`${apiUrl}/admin/access`, { headers: { Authorization: `Bearer ${session.access_token}` }, cache: 'no-store' });
  } catch {
    return <section className="admin-page"><h1 className="page-heading">Moderation</h1><p className="message message-error">The moderation API is unavailable. Please try again.</p></section>;
  }
  if (!response.ok) redirect('/home');
  access = await response.json() as { allowed: boolean; canBan: boolean };
  if (!access?.allowed) redirect('/home');
  return <AdminConsole canBan={access.canBan} />;
}

export default function AdminPage() {
  return <Suspense fallback={<div className="loading" aria-busy="true">Checking moderation access…</div>}><AdminContent /></Suspense>;
}
