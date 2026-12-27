import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { DataEnvironment, Role } from '../../types';

const JWT_SECRET =
  process.env.JWT_SECRET || 'velocity_drive_dev_secret_change_in_production_2026';

export const SESSION_COOKIE_NAME = 'vd_session';

/**
 * Older builds stored a reusable workspace id in this cookie for 30 days.
 * Logout did not clear it, so the next quick-access login reattached the
 * previous workspace. It is no longer read. Auth responses delete it.
 */
export const LEGACY_DEMO_SCOPE_COOKIE = 'vd_demo_scope';

const WORKSPACE_ID_PATTERN = /^ws_[a-f0-9]{24}$/;

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: Role;
  environment: DataEnvironment;
  isDemo: boolean;
  workspaceId?: string;
}

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(password: string, hash: string): boolean {
  return bcrypt.compareSync(password, hash);
}

export function createWorkspaceId(): string {
  return `ws_${crypto.randomBytes(12).toString('hex')}`;
}

export function isWorkspaceId(value: unknown): value is string {
  return typeof value === 'string' && WORKSPACE_ID_PATTERN.test(value);
}

export function signSessionToken(payload: SessionPayload): string {
  const claims = payload as SessionPayload & { iat?: number; exp?: number };
  const { iat: _issuedAt, exp: _expiresAt, ...clean } = claims;
  return jwt.sign(clean, JWT_SECRET, { expiresIn: '7d' });
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as SessionPayload;
    if (!decoded?.userId || !decoded.role || !decoded.environment) {
      return null;
    }
    if (decoded.environment === 'DEMO' && !isWorkspaceId(decoded.workspaceId)) {
      return null;
    }
    if (decoded.environment === 'LIVE') {
      return { ...decoded, workspaceId: undefined };
    }
    return decoded;
  } catch {
    return null;
  }
}

function tokenIssuedAt(token: string): number {
  const decoded = jwt.decode(token);
  if (decoded && typeof decoded === 'object' && typeof decoded.iat === 'number') {
    return decoded.iat;
  }
  return 0;
}

/**
 * Bearer and the httpOnly session cookie can disagree after a new login:
 * localStorage may still hold the previous quick-access token while
 * Set-Cookie already carries the new one (or the reverse). The newer
 * valid token is the latest authenticated workspace. A stale bearer must
 * not win just because it is sent in Authorization.
 */
export function extractTokenFromRequest(req: NextRequest): string | null {
  const header = req.headers.get('authorization');
  const bearer =
    header && header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const cookie = req.cookies.get(SESSION_COOKIE_NAME)?.value || '';

  if (bearer && cookie && bearer !== cookie) {
    const bearerSession = verifySessionToken(bearer);
    const cookieSession = verifySessionToken(cookie);
    if (bearerSession && cookieSession) {
      return tokenIssuedAt(cookie) >= tokenIssuedAt(bearer) ? cookie : bearer;
    }
    if (cookieSession) return cookie;
    if (bearerSession) return bearer;
    return null;
  }

  if (bearer) return bearer;
  return cookie || null;
}

export function getSessionFromRequest(req: NextRequest): SessionPayload | null {
  const token = extractTokenFromRequest(req);
  if (!token) return null;
  return verifySessionToken(token);
}

function sessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  };
}

export function attachSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions(60 * 60 * 24 * 7));
  clearLegacyScopeCookie(res);
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, '', sessionCookieOptions(0));
  clearLegacyScopeCookie(res);
}

export function clearLegacyScopeCookie(res: NextResponse): void {
  res.cookies.set(LEGACY_DEMO_SCOPE_COOKIE, '', sessionCookieOptions(0));
}
