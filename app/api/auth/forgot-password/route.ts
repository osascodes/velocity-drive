import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { withDatabaseLock } from '../../../../lib/server/db';
import { withApi } from '../../../../lib/server/request-store';

async function handlePost(req: NextRequest) {
  try {
    const body = await req.json();
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, message: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    const resetPreview = await withDatabaseLock((db) => {
      const user = db.users.find(
        (u) => u.email.toLowerCase() === email && !u.isDemo && u.environment === 'LIVE'
      );
      if (!user) {
        return null;
      }

      const token = `VDR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const now = Date.now();
      db.passwordResets.push({
        id: crypto.randomUUID(),
        token,
        email: user.email,
        expiresAt: new Date(now + 1000 * 60 * 15).toISOString(),
        used: false,
        createdAt: new Date(now).toISOString(),
      });
      return {
        isSimulated: true as const,
        recipient: user.email,
        resetCode: token,
        expiresInMinutes: 15,
      };
    });

    return NextResponse.json({
      success: true,
      isSimulatedEmail: true,
      message:
        'External email delivery is disabled in this environment. If an eligible customer account exists, a simulated reset code has been generated below.',
      simulatedOutbox: resetPreview,
    });
  } catch {
    return NextResponse.json(
      { success: false, message: 'Could not process password reset request.' },
      { status: 400 }
    );
  }
}

export const POST = withApi(handlePost);
