import { NextRequest, NextResponse } from 'next/server';
import { resolveSessionAndVerifyUser } from '../../../../lib/server/context';
import { ensureWorkspace, readDatabase, sanitizeUser } from '../../../../lib/server/db';
import { withApi } from '../../../../lib/server/request-store';

async function handleGet(req: NextRequest) {
  const session = resolveSessionAndVerifyUser(req);
  if (!session) {
    return NextResponse.json({ success: false, user: null }, { status: 200 });
  }

  const db = readDatabase();
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) {
    return NextResponse.json({ success: false, user: null }, { status: 200 });
  }

  const workspace =
    session.environment === 'DEMO' && session.workspaceId
      ? ensureWorkspace(db, session.workspaceId)
      : undefined;

  return NextResponse.json({
    success: true,
    user: sanitizeUser(user, workspace),
  });
}

export const GET = withApi(handleGet);
