import { NextRequest, NextResponse } from 'next/server';
import {
  attachSessionCookie,
  createWorkspaceId,
  signSessionToken,
} from '../../../../lib/server/auth';
import {
  buildIdentityEmail,
  ensureWorkspace,
  generateRandomIdentityName,
  sanitizeUser,
  withDatabaseLock,
} from '../../../../lib/server/db';
import { Role } from '../../../../types';

export async function POST(req: NextRequest) {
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
      if (requestedRole === 'CUSTOMER') {
        const nextName = generateRandomIdentityName('CUSTOMER', created.customerProfile.name);
        const nextEmail = buildIdentityEmail(nextName, 'CUSTOMER');
        created.customerProfile.name = nextName;
        created.customerProfile.email = nextEmail;
        for (const booking of created.bookings) {
          if (booking.userId === 'demo-customer') {
            booking.userName = nextName;
            booking.userEmail = nextEmail;
          }
        }
      } else {
        const nextAdminName = generateRandomIdentityName('ADMIN', created.adminProfile?.name);
        created.adminProfile = {
          name: nextAdminName,
          email: buildIdentityEmail(nextAdminName, 'ADMIN'),
        };
      }
      created.updatedAt = new Date().toISOString();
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
  } catch {
    return NextResponse.json(
      { success: false, message: 'Failed to start quick-access session.' },
      { status: 500 }
    );
  }
}
