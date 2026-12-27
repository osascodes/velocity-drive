import { NextRequest, NextResponse } from 'next/server';
import { resolveSessionAndVerifyUser } from '../../../../lib/server/context';
import {
  attachSessionCookie,
  hashPassword,
  signSessionToken,
  verifyPassword,
} from '../../../../lib/server/auth';
import {
  ensureDemoSandbox,
  sanitizeUser,
  withDatabaseLock,
} from '../../../../lib/server/db';
import { isValidRentalLocation } from '../../../../data/locations';

export async function PATCH(req: NextRequest) {
  const session = resolveSessionAndVerifyUser(req);
  if (!session) {
    return NextResponse.json(
      { success: false, message: 'Authentication required.' },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const name = typeof body.name === 'string' ? body.name.trim() : undefined;
    const phone = typeof body.phone === 'string' ? body.phone.trim() : undefined;
    const driverLicenseNumber =
      typeof body.driverLicenseNumber === 'string'
        ? body.driverLicenseNumber.trim().toUpperCase()
        : undefined;
    const driverLicenseState =
      typeof body.driverLicenseState === 'string'
        ? body.driverLicenseState.trim().toUpperCase().slice(0, 2)
        : undefined;
    const preferredLocation =
      typeof body.preferredLocation === 'string' &&
      isValidRentalLocation(body.preferredLocation)
        ? body.preferredLocation
        : undefined;

    const currentPassword =
      typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword =
      typeof body.newPassword === 'string' ? body.newPassword : '';

    if (name !== undefined && name.length < 2) {
      return NextResponse.json(
        { success: false, message: 'Name must be at least 2 characters.' },
        { status: 400 }
      );
    }

    const result = await withDatabaseLock((db) => {
      const user = db.users.find((u) => u.id === session.userId);
      if (!user) {
        return { error: 'User account not found.', status: 404 as const };
      }

      if (session.environment === 'DEMO' && session.demoScopeId) {
        if (newPassword) {
          return {
            error: 'Quick-access session passwords cannot be modified.',
            status: 403 as const,
          };
        }
        const sandbox = ensureDemoSandbox(db, session.demoScopeId);
        if (session.role === 'CUSTOMER') {
          if (name) sandbox.demoCustomerProfile.name = name;
          if (phone !== undefined) sandbox.demoCustomerProfile.phone = phone;
          if (driverLicenseNumber !== undefined)
            sandbox.demoCustomerProfile.driverLicenseNumber = driverLicenseNumber;
          if (driverLicenseState !== undefined)
            sandbox.demoCustomerProfile.driverLicenseState = driverLicenseState;
          if (preferredLocation)
            sandbox.demoCustomerProfile.preferredLocation = preferredLocation;
          sandbox.updatedAt = new Date().toISOString();
        }
        return { user: sanitizeUser(user, sandbox) };
      }

      if (newPassword) {
        if (!currentPassword || !verifyPassword(currentPassword, user.passwordHash)) {
          return {
            error: 'Current password is incorrect.',
            status: 400 as const,
          };
        }
        if (newPassword.length < 8) {
          return {
            error: 'New password must be at least 8 characters.',
            status: 400 as const,
          };
        }
        user.passwordHash = hashPassword(newPassword);
      }

      if (name) user.name = name;
      if (phone !== undefined) user.phone = phone;
      if (driverLicenseNumber !== undefined)
        user.driverLicenseNumber = driverLicenseNumber;
      if (driverLicenseState !== undefined)
        user.driverLicenseState = driverLicenseState;
      if (preferredLocation) user.preferredLocation = preferredLocation;
      user.updatedAt = new Date().toISOString();

      return { user: sanitizeUser(user) };
    });

    if ('error' in result) {
      return NextResponse.json(
        { success: false, message: result.error },
        { status: result.status }
      );
    }

    const token = signSessionToken({
      ...session,
      name: result.user.name,
    });

    const response = NextResponse.json({
      success: true,
      message: 'Profile updated successfully.',
      token,
      user: result.user,
    });
    attachSessionCookie(response, token);
    return response;
  } catch {
    return NextResponse.json(
      { success: false, message: 'Failed to update profile.' },
      { status: 400 }
    );
  }
}
