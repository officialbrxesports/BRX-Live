import Constants from 'expo-constants';
import { supabase } from './supabase';

// In development the API runs on the same PC that serves the app.
const host = Constants.expoConfig?.hostUri?.split(':')[0];
export const apiUrl = process.env.EXPO_PUBLIC_API_URL || `http://${host ?? 'localhost'}:4000`;

export async function apiRequest<T>(path: string, body?: unknown, method: 'GET' | 'POST' = 'POST'): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('Please log in again.');
  let response: Response;
  try {
    response = await fetch(`${apiUrl}${path}`, {
      method,
      headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error(`The server at ${apiUrl} is not reachable. Run “pnpm dev:api” and use the same Wi-Fi.`);
  }
  const payload = (await response.json().catch(() => null)) as { message?: string } | null;
  if (!response.ok) throw new Error(payload?.message ?? 'The request failed.');
  return payload as T;
}
