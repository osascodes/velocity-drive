import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  attachSessionCookie,
  hashPassword,
  signSessionToken,
} from '../../../../lib/server/auth';
import { sanitizeUser, UserRecord, withDatabaseLock } from '../../../../lib/server/db';
import { isValidRentalLocation } from '../../../../data/locations';
import { noteRegisteredUser, withApi } from '../../../../lib/server/request-store';

async function handlePost(req: NextRequest) {
  try {
    const body = await req.json();
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const preferredLocation =
      typeof body.preferredLocation === 'string' &&
      isValidRentalLocation(body.preferredLocation)
        ? body.preferredLocation
        : 'Beverly Hills, CA';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, message: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    if (name.length < 2) {
      return NextResponse.json(
        { success: false, message: 'Full name must be at least 2 characters.' },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { success: false, message: 'Password must be at least 8 characters long.' },
        { status: 400 }
      );
    }

    const result = await withDatabaseLock((db) => {
      const existing = db.users.find((u) => u.email.toLowerCase() === email);
      if (existing) {
        return { conflict: true as const };
      }

      const now = new Date().toISOString();
      // Always enforce CUSTOMER role and LIVE environment for public registration
      const newUser: UserRecord = {
        id: `user-${crypto.randomUUID()}`,
        email,
        passwordHash: hashPassword(password),
        name,
        phone,
        preferredLocation,
        role: 'CUSTOMER',
        environment: 'LIVE',
        isDemo: false,
        createdAt: now,
        updatedAt: now,
      };

      db.users.push(newUser);
      noteRegisteredUser(newUser.id);
      return { conflict: false as const, user: newUser };
    });

    if (result.conflict) {
      return NextResponse.json(
        { success: false, message: 'An account with this email already exists.' },
        { status: 409 }
      );
    }

    const token = signSessionToken({
      userId: result.user.id,
      email: result.user.email,
      name: result.user.name,
      role: 'CUSTOMER',
      environment: 'LIVE',
      isDemo: false,
    });

    const response = NextResponse.json(
      {
        success: true,
        message: 'Account created successfully.',
        token,
        user: sanitizeUser(result.user),
      },
      { status: 201 }
    );
    attachSessionCookie(response, token);
    return response;
  } catch {
    return NextResponse.json(
      { success: false, message: 'Unable to complete registration.' },
      { status: 400 }
    );
  }
}

export const POST = withApi(handlePost);
