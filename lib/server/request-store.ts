import { AsyncLocalStorage } from 'async_hooks';
import crypto from 'crypto';
import { gzipSync, gunzipSync } from 'zlib';
import { NextRequest, NextResponse } from 'next/server';
import type { Workspace } from './db';

const JWT_SECRET =
  process.env.JWT_SECRET || 'velocity_drive_dev_secret_change_in_production_2026';

export const WORKSPACE_HEADER = 'x-vd-workspace';

const MAX_ENCODED_LENGTH = 120_000;
const MAX_COMPRESSED_BYTES = 80_000;
const MAX_JSON_BYTES = 400_000;

type SnapshotContext = {
  enabled: boolean;
  workspace: Workspace | null;
};

const contexts = new AsyncLocalStorage<SnapshotContext>();

export function snapshotMode(): boolean {
  return process.env.VD_STORE === 'snapshot' || process.env.VERCEL === '1';
}

export function getSnapshotContext(): SnapshotContext | undefined {
  return contexts.getStore();
}

export function rememberWorkspace(workspace: Workspace | null): void {
  const ctx = contexts.getStore();
  if (ctx?.enabled) ctx.workspace = workspace;
}

function isWorkspace(value: unknown): value is Workspace {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<Workspace>;
  return (
    typeof record.workspaceId === 'string' &&
    Array.isArray(record.cars) &&
    Array.isArray(record.bookings) &&
    Array.isArray(record.notifications) &&
    !!record.customerProfile &&
    !!record.adminProfile &&
    !!record.approvalSettings
  );
}

export function encodeWorkspace(workspace: Workspace): string {
  const payload = gzipSync(JSON.stringify(workspace)).toString('base64url');
  const signature = crypto.createHmac('sha256', JWT_SECRET).update(payload).digest('base64url');
  return `${signature}.${payload}`;
}

export function decodeWorkspace(token: string | null | undefined): Workspace | null {
  if (!token || token.length > MAX_ENCODED_LENGTH || !token.includes('.')) return null;
  const dot = token.indexOf('.');
  const signature = token.slice(0, dot);
  const payload = token.slice(dot + 1);
  if (!signature || !payload || payload.length > MAX_ENCODED_LENGTH) return null;
  const expected = crypto.createHmac('sha256', JWT_SECRET).update(payload).digest('base64url');
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null;
  try {
    const compressed = Buffer.from(payload, 'base64url');
    if (compressed.length > MAX_COMPRESSED_BYTES) return null;
    const json = gunzipSync(compressed);
    if (json.length > MAX_JSON_BYTES) return null;
    const parsed = JSON.parse(json.toString('utf8'));
    return isWorkspace(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function readWorkspaceHeader(req: NextRequest): Workspace | null {
  return decodeWorkspace(req.headers.get(WORKSPACE_HEADER));
}

function exportWorkspace(): string | null {
  const ctx = contexts.getStore();
  if (!ctx?.enabled || !ctx.workspace) return null;
  return encodeWorkspace(ctx.workspace);
}

function responseHeaders(response: Response, encoded: string): Headers {
  const headers = new Headers();
  response.headers.forEach((value, key) => {
    if (key.toLowerCase() === 'set-cookie') return;
    headers.append(key, value);
  });
  const setCookies =
    typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
  for (const cookie of setCookies) headers.append('set-cookie', cookie);
  headers.delete('content-length');
  headers.delete('content-encoding');
  headers.set(WORKSPACE_HEADER, encoded);
  headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  return headers;
}

export function withApi<A extends unknown[]>(
  handler: (...args: A) => Promise<Response>
): (...args: A) => Promise<Response> {
  return async (...args: A) => {
    if (!snapshotMode()) return handler(...args);

    const req = args[0] as NextRequest | undefined;
    const incoming =
      req && typeof req.headers?.get === 'function' ? readWorkspaceHeader(req) : null;

    return contexts.run({ enabled: true, workspace: incoming }, async () => {
      const response = await handler(...args);
      const encoded = exportWorkspace();
      if (!encoded) return response;

      const headers = responseHeaders(response, encoded);
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        return new NextResponse(response.body, { status: response.status, headers });
      }

      const data = await response.json().catch(() => null);
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        return NextResponse.json(data, { status: response.status, headers });
      }
      const updatedAt = contexts.getStore()?.workspace?.updatedAt;
      headers.delete('content-type');
      return NextResponse.json(
        {
          ...data,
          workspaceState: encoded,
          ...(updatedAt ? { workspaceUpdatedAt: updatedAt } : {}),
        },
        { status: response.status, headers }
      );
    });
  };
}
