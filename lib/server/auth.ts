import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { DataEnvironment, Role } from '../../types';

const JWT_SECRET =
  process.env.JWT_SECRET || 'velocity_drive_dev_secret_change_in_production_2026';

export const SESSION_COOKIE_NAME = 'vd_session';
export const DEMO_SCOPE_COOKIE_NAME = 'vd_demo_scope';

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: Role;
  environment: DataEnvironment;
  isDemo: boolean;
  demoScopeId?: string;
}

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(password: string, hash: string): boolean {
  return bcrypt.compareSync(password, hash);
}

export function signSessionToken(payload: SessionPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as SessionPayload;
    if (!decoded || !decoded.userId || !decoded.role || !decoded.environment) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function extractTokenFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookieToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return cookieToken || null;
}

export function getSessionFromRequest(req: NextRequest): SessionPayload | null {
  const token = extractTokenFromRequest(req);
  if (!token) return null;
  return verifySessionToken(token);
}

export function getOrCreateDemoScopeId(req: NextRequest): { scopeId: string; isNew: boolean } {
  const existing = req.cookies.get(DEMO_SCOPE_COOKIE_NAME)?.value;
  if (existing && /^demo-[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
    return { scopeId: existing, isNew: false };
  }
  const headerScope = req.headers.get('x-demo-scope');
  if (headerScope && /^demo-[a-zA-Z0-9_-]{8,64}$/.test(headerScope)) {
    return { scopeId: headerScope, isNew: false };
  }
  return {
    scopeId: `demo-${crypto.randomBytes(12).toString('hex')}`,
    isNew: true,
  };
}

export function attachSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export function attachDemoScopeCookie(res: NextResponse, scopeId: string): void {
  res.cookies.set(DEMO_SCOPE_COOKIE_NAME, scopeId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
}
