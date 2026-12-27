import { NextRequest, NextResponse } from 'next/server';
import {
  attachSessionCookie,
  signSessionToken,
  verifyPassword,
} from '../../../../lib/server/auth';
import { readDatabase, retainRegisteredAccount, sanitizeUser } from '../../../../lib/server/db';
import { activatePendingAccount, peekPendingAccount, withApi } from '../../../../lib/server/request-store';

async function handlePost(req: NextRequest) {
  try {
    const body = await req.json();
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !password) {
      return NextResponse.json(
        { success: false, message: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const pending = peekPendingAccount(email);
    const db = readDatabase();
    const memoryUser = db.users.find((u) => u.email.toLowerCase() === email && !u.isDemo);
    const user = pending?.user || memoryUser;

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { success: false, message: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    if (pending) activatePendingAccount();
    retainRegisteredAccount(user.id);

    const token = signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      environment: user.environment,
      isDemo: false,
    });

    const response = NextResponse.json({
      success: true,
      message: 'Signed in successfully.',
      token,
      user: sanitizeUser(user),
    });
    attachSessionCookie(response, token);
    return response;
  } catch {
    return NextResponse.json(
      { success: false, message: 'Authentication failed.' },
      { status: 400 }
    );
  }
}

export const POST = withApi(handlePost);
