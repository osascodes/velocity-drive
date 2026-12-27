import { NextRequest } from 'next/server';
import { getSessionFromRequest, isWorkspaceId, SessionPayload } from './auth';
import {
  Workspace,
  ensureWorkspace,
  readDatabase,
  VelocityDatabase,
} from './db';
import { ApprovalSettings, AppNotification, Booking, Car } from '../../types';

export interface ScopedCollection {
  environment: 'LIVE' | 'DEMO';
  workspaceId?: string;
  cars: Car[];
  bookings: Booking[];
  notifications: AppNotification[];
  approvalSettings: ApprovalSettings;
  workspace?: Workspace;
}

export function resolveSessionAndVerifyUser(req: NextRequest): SessionPayload | null {
  const session = getSessionFromRequest(req);
  if (!session) return null;

  const db = readDatabase();
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) return null;

  if (user.role !== session.role || user.environment !== session.environment) {
    return null;
  }
  if (user.environment === 'DEMO' && !isWorkspaceId(session.workspaceId)) {
    return null;
  }
  if (user.environment === 'LIVE' && session.isDemo) {
    return null;
  }

  return session;
}

export function getScopedData(
  db: VelocityDatabase,
  session: SessionPayload | null
): ScopedCollection {
  if (session?.environment === 'DEMO') {
    if (!isWorkspaceId(session.workspaceId)) {
      throw new Error('Quick-access session is missing a workspace.');
    }
    const workspace = ensureWorkspace(db, session.workspaceId);
    return {
      environment: 'DEMO',
      workspaceId: session.workspaceId,
      cars: workspace.cars,
      bookings: workspace.bookings,
      notifications: workspace.notifications,
      approvalSettings: workspace.approvalSettings,
      workspace,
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
