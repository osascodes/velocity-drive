import { NextRequest, NextResponse } from 'next/server';
import { hashPassword } from '../../../../lib/server/auth';
import { withDatabaseLock } from '../../../../lib/server/db';
import { withApi } from '../../../../lib/server/request-store';

async function handlePost(req: NextRequest) {
  try {
    const body = await req.json();
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const resetCode = typeof body.resetCode === 'string' ? body.resetCode.trim().toUpperCase() : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (!email || !resetCode || newPassword.length < 8) {
      return NextResponse.json(
        {
          success: false,
          message: 'Valid email, reset code, and new password (8+ characters) are required.',
        },
        { status: 400 }
      );
    }

    const result = await withDatabaseLock((db) => {
      const record = db.passwordResets.find(
        (r) =>
          r.email.toLowerCase() === email &&
          r.token === resetCode &&
          !r.used &&
          new Date(r.expiresAt).getTime() > Date.now()
      );
      if (!record) {
        return { ok: false as const, message: 'Invalid or expired reset code.' };
      }

      const user = db.users.find(
        (u) => u.email.toLowerCase() === email && !u.isDemo
      );
      if (!user) {
        return { ok: false as const, message: 'Account not found.' };
      }

      user.passwordHash = hashPassword(newPassword);
      user.updatedAt = new Date().toISOString();
      record.used = true;
      return { ok: true as const };
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Password updated successfully. You may now sign in.',
    });
  } catch {
    return NextResponse.json(
      { success: false, message: 'Failed to reset password.' },
      { status: 400 }
    );
  }
}

export const POST = withApi(handlePost);
