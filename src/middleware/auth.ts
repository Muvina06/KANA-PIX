import type { NextFunction, Request, Response } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { parseCookieHeader, verifySessionToken } from '../lib/auth-crypto.ts';

export interface VerifiedIdentity {
  uid: string;
  email: string;
  username?: string;
  provider: 'firebase' | 'local';
}

export interface AuthRequest extends Request {
  identity?: VerifiedIdentity;
}

export const SESSION_COOKIE_NAME = 'kanapix_session';

export async function verifyTokenString(token: string): Promise<VerifiedIdentity | null> {
  if (!token) return null;

  // Check local signed session token first (prefix "kp.")
  if (token.startsWith('kp.')) {
    const payload = verifySessionToken(token);
    if (!payload) return null;
    return {
      uid: payload.uid,
      email: payload.email,
      username: payload.username,
      provider: 'local',
    };
  }

  // Otherwise verify Firebase ID token against Google's public certs
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    return {
      uid: decoded.uid,
      email: decoded.email ?? `${decoded.uid}@kanapix.local`,
      username: decoded.name || decoded.email?.split('@')[0],
      provider: 'firebase',
    };
  } catch {
    return null;
  }
}

export async function extractIdentity(req: Request): Promise<VerifiedIdentity | null> {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    const id = await verifyTokenString(token);
    if (id) return id;
  }

  const cookies = parseCookieHeader(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    const id = await verifyTokenString(cookieToken);
    if (id) return id;
  }

  return null;
}

function isSameOriginMutation(req: Request): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return true;
  if (req.headers.authorization?.startsWith('Bearer ')) return true;
  if (req.headers['x-requested-with'] === 'KANAPIX') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host.split(',')[0].trim()) return true;
    } catch {
      return false;
    }
  }
  return false;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!isSameOriginMutation(req)) {
    res.status(403).json({ error: 'Forbidden request origin' });
    return;
  }

  const identity = await extractIdentity(req);
  if (!identity) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }

  req.identity = identity;
  next();
};
