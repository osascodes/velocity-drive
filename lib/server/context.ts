import { NextRequest } from 'next/server';
import { getSessionFromRequest, SessionPayload } from './auth';
import {
  DemoSandbox,
  ensureDemoSandbox,
  readDatabase,
  VelocityDatabase,
} from './db';
import { ApprovalSettings, AppNotification, Booking, Car } from '../../types';

export interface ScopedCollection {
  environment: 'LIVE' | 'DEMO';
  demoScopeId?: string;
  cars: Car[];
  bookings: Booking[];
  notifications: AppNotification[];
  approvalSettings: ApprovalSettings;
  sandbox?: DemoSandbox;
}

export function resolveSessionAndVerifyUser(req: NextRequest): SessionPayload | null {
  const session = getSessionFromRequest(req);
  if (!session) return null;

  const db = readDatabase();
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) return null;

  // Enforce authoritative role & environment from database record
  if (user.role !== session.role || user.environment !== session.environment) {
    return null;
  }
  if (user.environment === 'DEMO' && !session.demoScopeId) {
    return null;
  }

  return session;
}

export function getScopedData(
  db: VelocityDatabase,
  session: SessionPayload | null
): ScopedCollection {
  if (session && session.environment === 'DEMO' && session.demoScopeId) {
    const sandbox = ensureDemoSandbox(db, session.demoScopeId);
    return {
      environment: 'DEMO',
      demoScopeId: session.demoScopeId,
      cars: sandbox.cars,
      bookings: sandbox.bookings,
      notifications: sandbox.notifications,
      approvalSettings: sandbox.approvalSettings,
      sandbox,
    };
  }

  return {
    environment: 'LIVE',
    cars: db.liveCars,
    bookings: db.liveBookings,
    notifications: db.liveNotifications,
    approvalSettings: db.liveApprovalSettings,
  };
}
