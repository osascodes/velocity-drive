import { NextRequest, NextResponse } from 'next/server';
import { isWorkspaceId } from '../../../../lib/server/auth';
import { resolveSessionAndVerifyUser } from '../../../../lib/server/context';
import { createSeededWorkspace, withDatabaseLock } from '../../../../lib/server/db';
import { rememberWorkspace, withApi } from '../../../../lib/server/request-store';

async function handlePost(req: NextRequest) {
  const session = resolveSessionAndVerifyUser(req);
  if (!session || session.environment !== 'DEMO' || !isWorkspaceId(session.workspaceId)) {
    return NextResponse.json(
      { success: false, message: 'A quick-access session is required to reset this workspace.' },
      { status: 401 }
    );
  }

  try {
    const workspaceId = session.workspaceId;
    const workspace = await withDatabaseLock((db) => {
      const fresh = createSeededWorkspace(workspaceId);
      db.workspaces[workspaceId] = fresh;
      rememberWorkspace(fresh);
      return fresh;
    });

    return NextResponse.json({
      success: true,
      message:
        'This private session was reset. Reservations, notifications, and profile changes were cleared. Registered accounts were not changed.',
      carsCount: workspace.cars.length,
      bookingsCount: workspace.bookings.length,
      notificationsCount: workspace.notifications.length,
    });
  } catch (error) {
    console.error('Workspace reset failed:', error instanceof Error ? error.message : error);
    return NextResponse.json(
      { success: false, message: 'Reset failed. This session was not changed.' },
      { status: 500 }
    );
  }
}

export const POST = withApi(handlePost);
