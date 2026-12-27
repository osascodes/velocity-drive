import { NextRequest, NextResponse } from 'next/server';
import {
  attachDemoScopeCookie,
  attachSessionCookie,
  getOrCreateDemoScopeId,
  signSessionToken,
} from '../../../../lib/server/auth';
import {
  buildIdentityEmail,
  ensureDemoSandbox,
  generateRandomIdentityName,
  sanitizeUser,
  withDatabaseLock,
} from '../../../../lib/server/db';
import { Role } from '../../../../types';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const requestedRole: Role = body.role === 'ADMIN' ? 'ADMIN' : 'CUSTOMER';
    const { scopeId } = getOrCreateDemoScopeId(req);

    const { user, sandbox } = await withDatabaseLock((db) => {
      const targetUserId = requestedRole === 'ADMIN' ? 'demo-admin' : 'demo-customer';
      const quickUser = db.users.find((u) => u.id === targetUserId && u.isDemo);
      if (!quickUser) {
        throw new Error('Quick-access account unavailable');
      }
      const sb = ensureDemoSandbox(db, scopeId);

      // Automatically generate a fresh random name whenever quick login is used
      if (requestedRole === 'CUSTOMER') {
        const nextName = generateRandomIdentityName(
          'CUSTOMER',
          sb.demoCustomerProfile.name
        );
        const nextEmail = buildIdentityEmail(nextName, 'CUSTOMER');
        sb.demoCustomerProfile.name = nextName;
        sb.demoCustomerProfile.email = nextEmail;
        for (const b of sb.bookings) {
          if (b.userId === 'demo-customer') {
            b.userName = nextName;
            b.userEmail = nextEmail;
          }
        }
      } else {
        const nextAdminName = generateRandomIdentityName(
          'ADMIN',
          sb.demoAdminProfile?.name
        );
        sb.demoAdminProfile = {
          name: nextAdminName,
          email: buildIdentityEmail(nextAdminName, 'ADMIN'),
        };
      }
      sb.updatedAt = new Date().toISOString();

      return { user: quickUser, sandbox: sb };
    });

    const safeUser = sanitizeUser(user, sandbox);
    const token = signSessionToken({
      userId: user.id,
      email: safeUser.email,
      name: safeUser.name,
      role: user.role,
      environment: 'DEMO',
      isDemo: true,
      demoScopeId: scopeId,
    });

    const response = NextResponse.json({
      success: true,
      message:
        requestedRole === 'ADMIN'
          ? `Signed in to isolated Admin workspace as ${safeUser.name}.`
          : `Signed in to isolated Customer workspace as ${safeUser.name}.`,
      token,
      demoScopeId: scopeId,
      user: safeUser,
    });

    attachDemoScopeCookie(response, scopeId);
    attachSessionCookie(response, token);
    return response;
  } catch {
    return NextResponse.json(
      { success: false, message: 'Failed to start quick-access session.' },
      { status: 500 }
    );
  }
}
