import { NextRequest, NextResponse } from 'next/server';
import { isWorkspaceId } from '../../../../lib/server/auth';
import { resolveSessionAndVerifyUser } from '../../../../lib/server/context';
import { createSeededWorkspace, withDatabaseLock } from '../../../../lib/server/db';

export async function POST(req: NextRequest) {
  const session = resolveSessionAndVerifyUser(req);
  if (!session || session.environment !== 'DEMO' || !isWorkspaceId(session.workspaceId)) {
    return NextResponse.json(
      { success: false, message: 'A quick-access session is required to reset this workspace.' },
      { status: 401 }
    );
  }

  const workspaceId = session.workspaceId;
  const workspace = await withDatabaseLock((db) => {
    const fresh = createSeededWorkspace(workspaceId);
    db.workspaces[workspaceId] = fresh;
    return fresh;
  });

  return NextResponse.json({
    success: true,
    message: 'This workspace was restored to its initial sample data. Registered accounts were not changed.',
    carsCount: workspace.cars.length,
    bookingsCount: workspace.bookings.length,
  });
}
