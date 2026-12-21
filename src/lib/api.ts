import { auth } from './firebase.ts';

let memoryToken: string | null = null;

export function setMemorySessionToken(token: string | null) {
  memoryToken = token;
}

export function getMemorySessionToken(): string | null {
  return memoryToken;
}

export async function getActiveAuthToken(): Promise<string | null> {
  if (memoryToken) return memoryToken;
  try {
    await auth.authStateReady();
    if (auth.currentUser) {
      return await auth.currentUser.getIdToken();
    }
  } catch {
    return null;
  }
  return null;
}

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'KANAPIX');
  if (options.body && typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const token = await getActiveAuthToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}
