import { NextRequest, NextResponse } from 'next/server';
import {
  attachDemoScopeCookie,
  getOrCreateDemoScopeId,
} from '../../../../lib/server/auth';
import { resolveSessionAndVerifyUser } from '../../../../lib/server/context';
import {
  createSeededDemoSandbox,
  withDatabaseLock,
} from '../../../../lib/server/db';

export async function POST(req: NextRequest) {
  const session = resolveSessionAndVerifyUser(req);

  // Only reset the caller's own isolated DEMO sandbox; never touch LIVE records
  const scopeId =
    session?.environment === 'DEMO' && session.demoScopeId
      ? session.demoScopeId
      : getOrCreateDemoScopeId(req).scopeId;

  const sandbox = await withDatabaseLock((db) => {
    const fresh = createSeededDemoSandbox(scopeId);
    db.demoSandboxes[scopeId] = fresh;
    return fresh;
  });

  const response = NextResponse.json({
    success: true,
    message: 'Session workspace restored to its initial state without affecting live data.',
    demoScopeId: scopeId,
    carsCount: sandbox.cars.length,
    bookingsCount: sandbox.bookings.length,
  });

  attachDemoScopeCookie(response, scopeId);
  return response;
}
