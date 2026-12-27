import { NextRequest, NextResponse } from 'next/server';
import {
  getScopedData,
  resolveSessionAndVerifyUser,
} from '../../../lib/server/context';
import { readDatabase, withDatabaseLock } from '../../../lib/server/db';
import { withApi } from '../../../lib/server/request-store';

async function handleGet(req: NextRequest) {
  const session = resolveSessionAndVerifyUser(req);
  if (!session) {
    return NextResponse.json(
      { success: false, message: 'Authentication required.' },
      { status: 401 }
    );
  }

  const db = readDatabase();
  const scoped = getScopedData(db, session);

  const userNotifications = scoped.notifications.filter(
    (n) =>
      n.userId === session.userId &&
      n.environment === scoped.environment &&
      (scoped.environment === 'LIVE' || n.workspaceId === scoped.workspaceId)
  );

  return NextResponse.json({
    success: true,
    unreadCount: userNotifications.filter((n) => !n.read).length,
    data: userNotifications,
  });
}

async function handlePatch(req: NextRequest) {
  const session = resolveSessionAndVerifyUser(req);
  if (!session) {
    return NextResponse.json(
      { success: false, message: 'Authentication required.' },
      { status: 401 }
    );
  }

  let notificationId: string | undefined;
  try {
    const body = await req.json();
    if (typeof body?.id === 'string') {
      notificationId = body.id;
    }
  } catch {
    // Mark all read if no body
  }

  await withDatabaseLock((db) => {
    const scoped = getScopedData(db, session);
    for (const n of scoped.notifications) {
      if (n.userId !== session.userId) continue;
      if (!notificationId || n.id === notificationId) {
        n.read = true;
      }
    }
    if (scoped.workspace) scoped.workspace.updatedAt = new Date().toISOString();
  });

  return NextResponse.json({
    success: true,
    message: 'Notifications marked as read.',
  });
}

export const GET = withApi(handleGet);
export const PATCH = withApi(handlePatch);
