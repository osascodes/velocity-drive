import { NextRequest, NextResponse } from 'next/server';
import {
  attachSessionCookie,
  createWorkspaceId,
  signSessionToken,
} from '../../../../lib/server/auth';
import {
  ensureWorkspace,
  sanitizeUser,
  withDatabaseLock,
} from '../../../../lib/server/db';
import { Role } from '../../../../types';
import { withApi } from '../../../../lib/server/request-store';

async function handlePost(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const requestedRole: Role = body.role === 'ADMIN' ? 'ADMIN' : 'CUSTOMER';
    const workspaceId = createWorkspaceId();

    const { user, workspace } = await withDatabaseLock((db) => {
      const targetUserId = requestedRole === 'ADMIN' ? 'demo-admin' : 'demo-customer';
      const quickUser = db.users.find((u) => u.id === targetUserId && u.isDemo);
      if (!quickUser) {
        throw new Error('Quick-access account unavailable');
      }

      const created = ensureWorkspace(db, workspaceId);
      return { user: quickUser, workspace: created };
    });

    const safeUser = sanitizeUser(user, workspace);
    const token = signSessionToken({
      userId: user.id,
      email: safeUser.email,
      name: safeUser.name,
      role: user.role,
      environment: 'DEMO',
      isDemo: true,
      workspaceId,
    });

    const response = NextResponse.json({
      success: true,
      message:
        requestedRole === 'ADMIN'
          ? `Signed in to an isolated Admin workspace as ${safeUser.name}.`
          : `Signed in to an isolated Customer workspace as ${safeUser.name}.`,
      token,
      user: safeUser,
    });

    attachSessionCookie(response, token);
    return response;
  } catch (error) {
    console.error('Quick-access session failed:', error instanceof Error ? error.message : error);
    return NextResponse.json(
      { success: false, message: 'Failed to start quick-access session.' },
      { status: 500 }
    );
  }
}

export const POST = withApi(handlePost);
