import { createClient } from '@/lib/supabase/client';

const configuredUrl = process.env.NEXT_PUBLIC_API_URL?.trim() || 'http://localhost:4000';
// A phone opening the site by the PC's IP must call the API on that same IP.
const apiBase = () => typeof window === 'undefined' ? configuredUrl : configuredUrl.replace('//localhost', `//${window.location.hostname}`);

export async function apiRequest<T>(path: string, body?: unknown, method: 'GET' | 'POST' | 'DELETE' = 'POST'): Promise<T> {
  const { data: { session } } = await createClient().auth.getSession();
  if (!session?.access_token) throw new Error('Sign in to access live streaming.');
  const response = await fetch(`${apiBase()}${path}`, {
    method,
    headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    let message = 'The live streaming request failed.';
    try { const payload = await response.json() as { message?: string }; if (payload.message) message = payload.message; } catch { /* Use the safe fallback. */ }
    throw new Error(message);
  }
  return response.status === 204 ? undefined as T : await response.json() as T;
}
