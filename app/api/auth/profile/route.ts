import { NextRequest, NextResponse } from 'next/server';
import { resolveSessionAndVerifyUser } from '../../../../lib/server/context';
import {
  attachSessionCookie,
  hashPassword,
  signSessionToken,
  verifyPassword,
} from '../../../../lib/server/auth';
import {
  buildIdentityEmail,
  ensureWorkspace,
  sanitizeUser,
  withDatabaseLock,
} from '../../../../lib/server/db';
import { isValidRentalLocation } from '../../../../data/locations';
import { withApi } from '../../../../lib/server/request-store';

async function handlePatch(req: NextRequest) {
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

      if (session.environment === 'DEMO' && session.workspaceId) {
        if (newPassword) {
          return {
            error: 'Quick-access session passwords cannot be modified.',
            status: 403 as const,
          };
        }
        const workspace = ensureWorkspace(db, session.workspaceId);
        if (session.role === 'CUSTOMER') {
          if (name) {
            workspace.customerProfile.name = name;
            workspace.customerProfile.email = buildIdentityEmail(name, 'CUSTOMER');
          }
          if (phone !== undefined) workspace.customerProfile.phone = phone;
          if (driverLicenseNumber !== undefined)
            workspace.customerProfile.driverLicenseNumber = driverLicenseNumber;
          if (driverLicenseState !== undefined)
            workspace.customerProfile.driverLicenseState = driverLicenseState;
          if (preferredLocation)
            workspace.customerProfile.preferredLocation = preferredLocation;
          for (const booking of workspace.bookings) {
            if (booking.userId === 'demo-customer' && name) {
              booking.userName = workspace.customerProfile.name;
              booking.userEmail = workspace.customerProfile.email;
            }
          }
        } else if (name) {
          workspace.adminProfile = {
            name,
            email: buildIdentityEmail(name, 'ADMIN'),
          };
        }
        workspace.updatedAt = new Date().toISOString();
        return { user: sanitizeUser(user, workspace) };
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
      email: result.user.email,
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

export const PATCH = withApi(handlePatch);
