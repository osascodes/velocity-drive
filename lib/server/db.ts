import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  AppNotification,
  ApprovalSettings,
  Booking,
  Car,
  Role,
  User,
} from '../../types';
import { INITIAL_CARS } from '../../data/cars';
import { hashPassword } from './auth';
import { getSnapshotContext, rememberWorkspace, snapshotMode } from './request-store';

export interface UserRecord extends User {
  passwordHash: string;
}

export interface PasswordResetRecord {
  id: string;
  token: string;
  email: string;
  expiresAt: string;
  used: boolean;
  createdAt: string;
}

export interface Workspace {
  workspaceId: string;
  cars: Car[];
  bookings: Booking[];
  notifications: AppNotification[];
  approvalSettings: ApprovalSettings;
  customerProfile: {
    name: string;
    email: string;
    phone: string;
    driverLicenseNumber: string;
    driverLicenseState: string;
    preferredLocation: string;
  };
  adminProfile: {
    name: string;
    email: string;
  };
  updatedAt: string;
}

export interface VelocityDatabase {
  users: UserRecord[];
  liveCars: Car[];
  liveBookings: Booking[];
  liveNotifications: AppNotification[];
  liveApprovalSettings: ApprovalSettings;
  workspaces: Record<string, Workspace>;
  passwordResets: PasswordResetRecord[];
  idempotencyRecords: Record<string, { bookingId: string; environment: string; createdAt: string }>;
}

const DATA_DIR = path.join(process.cwd(), '.velocity-data');
const DB_FILE = path.join(DATA_DIR, 'store.json');

let mutationQueue: Promise<unknown> = Promise.resolve();

interface CustomerIdentity {
  name: string;
  email: string;
  phone: string;
  driverLicenseNumber: string;
  driverLicenseState: string;
  preferredLocation: string;
}

interface AdminIdentity {
  name: string;
  email: string;
}

const QUICK_CUSTOMER: CustomerIdentity = {
  name: 'Julian Mercer',
  email: 'julian.mercer@velocitydrive.com',
  phone: '+1 (310) 555-0148',
  driverLicenseNumber: 'CA-D8492019',
  driverLicenseState: 'CA',
  preferredLocation: 'Beverly Hills, CA',
};

const QUICK_ADMIN: AdminIdentity = {
  name: 'Victoria Caldwell',
  email: 'victoria.caldwell.ops@velocitydrive.com',
};

export function buildIdentityEmail(name: string, role: Role): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
  return role === 'ADMIN'
    ? `${slug}.ops@velocitydrive.com`
    : `${slug}@velocitydrive.com`;
}

function isoDaysFromNow(offsetDays: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().split('T')[0];
}

function defaultApprovalSettings(): ApprovalSettings {
  return {
    approvalMode: 'HYBRID',
    autoApproveMaxDays: 7,
    autoApproveMaxAmount: 3500,
    requireReviewForConciergeDelivery: true,
    updatedAt: new Date().toISOString(),
  };
}

export function createSeededWorkspace(workspaceId: string): Workspace {
  const cars: Car[] = INITIAL_CARS.map((c) => ({
    ...c,
    images: [...c.images],
    features: [...c.features],
    maintenanceWindows: [...(c.maintenanceWindows || [])],
  }));

  const porsche = cars[0];
  const tesla = cars[1];
  const g63 = cars[2];

  const customer = { ...QUICK_CUSTOMER };
  const admin = { ...QUICK_ADMIN };

  const now = new Date().toISOString();
  const upcomingStart = isoDaysFromNow(3);
  const upcomingEnd = isoDaysFromNow(6);
  const pendingStart = isoDaysFromNow(10);
  const pendingEnd = isoDaysFromNow(14);
  const pastStart = isoDaysFromNow(-9);
  const pastEnd = isoDaysFromNow(-6);

  const bookings: Booking[] = [
    {
      id: `sb-book-1-${workspaceId.slice(-6)}`,
      bookingNumber: 'VD-9102-K',
      environment: 'DEMO',
      workspaceId,
      userId: 'demo-customer',
      userName: customer.name,
      userEmail: customer.email,
      carId: porsche.id,
      car: porsche,
      carSummary: {
        make: porsche.make,
        model: porsche.model,
        year: porsche.year,
        category: porsche.category,
        imageUrl: porsche.imageUrl,
        location: porsche.location,
      },
      startDate: upcomingStart,
      endDate: upcomingEnd,
      totalDays: 3,
      pricePerDay: porsche.pricePerDay,
      insuranceFee: 96,
      extrasFee: 45,
      deliveryFee: 0,
      taxFee: 110.1,
      totalAmount: 1211.1,
      securityDepositHold: porsche.securityDeposit ?? 1500,
      status: 'CONFIRMED',
      pickupLocation: 'Beverly Hills, CA',
      dropoffLocation: 'Beverly Hills, CA',
      deliveryType: 'HUB_PICKUP',
      insuranceTier: 'Premium',
      extras: ['Additional Driver'],
      requiresManualReview: false,
      paymentSimulation: {
        isSimulated: true,
        status: 'AUTHORIZED_SIMULATED',
        transactionId: 'SIM-TXN-984210',
        cardLast4: '4242',
        paymentMethodLabel: 'Simulated Visa ending in 4242',
        authorizedAt: now,
      },
      confirmationEmailSimulated: {
        isSimulated: true,
        recipient: customer.email,
        subject: 'Velocity Drive Confirmation — VD-9102-K',
        sentAt: now,
        previewText: 'Simulated confirmation for Porsche 911 Carrera S in Beverly Hills, CA.',
      },
      statusHistory: [
        {
          id: `hist-${crypto.randomUUID()}`,
          toStatus: 'CONFIRMED',
          changedBy: 'Automated Booking Engine',
          changedByRole: 'SYSTEM',
          reason: 'Eligible reservation auto-confirmed under hybrid rules.',
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `sb-book-2-${workspaceId.slice(-6)}`,
      bookingNumber: 'VD-7741-R',
      environment: 'DEMO',
      workspaceId,
      userId: 'demo-customer',
      userName: customer.name,
      userEmail: customer.email,
      carId: g63.id,
      car: g63,
      carSummary: {
        make: g63.make,
        model: g63.model,
        year: g63.year,
        category: g63.category,
        imageUrl: g63.imageUrl,
        location: g63.location,
      },
      startDate: pendingStart,
      endDate: pendingEnd,
      totalDays: 4,
      pricePerDay: g63.pricePerDay,
      insuranceFee: 72,
      extrasFee: 0,
      deliveryFee: 95,
      taxFee: 172.7,
      totalAmount: 1899.7,
      securityDepositHold: g63.securityDeposit ?? 2000,
      status: 'PENDING',
      pickupLocation: 'Miami, FL',
      dropoffLocation: 'Miami, FL',
      deliveryType: 'CONCIERGE_DELIVERY',
      deliveryAddress: '1 Hotel South Beach, 2341 Collins Ave, Miami Beach, FL',
      insuranceTier: 'Standard',
      extras: [],
      requiresManualReview: true,
      approvalReason:
        'Vehicle flagged for concierge pre-dispatch verification; White-glove doorstep delivery requires route & handover verification',
      paymentSimulation: {
        isSimulated: true,
        status: 'AUTHORIZED_SIMULATED',
        transactionId: 'SIM-TXN-662019',
        cardLast4: '4242',
        paymentMethodLabel: 'Simulated Visa ending in 4242',
        authorizedAt: now,
      },
      confirmationEmailSimulated: {
        isSimulated: true,
        recipient: customer.email,
        subject: 'Velocity Drive Review Pending — VD-7741-R',
        sentAt: now,
        previewText: 'Simulated concierge review notice for Mercedes-Benz G 63 AMG.',
      },
      statusHistory: [
        {
          id: `hist-${crypto.randomUUID()}`,
          toStatus: 'PENDING',
          changedBy: 'Hybrid Approval Engine',
          changedByRole: 'SYSTEM',
          reason: 'Vehicle flagged for concierge pre-dispatch verification.',
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `sb-book-3-${workspaceId.slice(-6)}`,
      bookingNumber: 'VD-4821-M',
      environment: 'DEMO',
      workspaceId,
      userId: 'demo-customer',
      userName: customer.name,
      userEmail: customer.email,
      carId: tesla.id,
      car: tesla,
      carSummary: {
        make: tesla.make,
        model: tesla.model,
        year: tesla.year,
        category: tesla.category,
        imageUrl: tesla.imageUrl,
        location: tesla.location,
      },
      startDate: pastStart,
      endDate: pastEnd,
      totalDays: 3,
      pricePerDay: tesla.pricePerDay,
      insuranceFee: 54,
      extrasFee: 0,
      deliveryFee: 0,
      taxFee: 77.4,
      totalAmount: 851.4,
      securityDepositHold: tesla.securityDeposit ?? 1200,
      status: 'COMPLETED',
      pickupLocation: 'San Francisco, CA',
      dropoffLocation: 'San Francisco, CA',
      deliveryType: 'HUB_PICKUP',
      insuranceTier: 'Standard',
      extras: [],
      requiresManualReview: false,
      paymentSimulation: {
        isSimulated: true,
        status: 'RELEASED_SIMULATED',
        transactionId: 'SIM-TXN-741982',
        cardLast4: '8819',
        paymentMethodLabel: 'Simulated Mastercard ending in 8819',
        authorizedAt: now,
      },
      confirmationEmailSimulated: {
        isSimulated: true,
        recipient: customer.email,
        subject: 'Velocity Drive Trip Completed — VD-4821-M',
        sentAt: now,
        previewText: 'Simulated trip receipt for Tesla Model S Plaid.',
      },
      statusHistory: [
        {
          id: `hist-${crypto.randomUUID()}`,
          toStatus: 'CONFIRMED',
          changedBy: 'Automated Booking Engine',
          changedByRole: 'SYSTEM',
          timestamp: now,
        },
        {
          id: `hist-${crypto.randomUUID()}`,
          fromStatus: 'CONFIRMED',
          toStatus: 'COMPLETED',
          changedBy: 'Velocity Concierge Ops',
          changedByRole: 'ADMIN',
          reason: 'Vehicle returned in pristine condition.',
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const notifications: AppNotification[] = [
    {
      id: `notif-1-${workspaceId.slice(-6)}`,
      userId: 'demo-customer',
      environment: 'DEMO',
      workspaceId,
      bookingId: bookings[0].id,
      bookingNumber: bookings[0].bookingNumber,
      type: 'BOOKING_CONFIRMED',
      title: 'Reservation Confirmed: Porsche 911 Carrera S',
      message: `Your upcoming pickup at Beverly Hills, CA (${upcomingStart}) is confirmed under reference ${bookings[0].bookingNumber}.`,
      read: false,
      createdAt: now,
    },
    {
      id: `notif-2-${workspaceId.slice(-6)}`,
      userId: 'demo-customer',
      environment: 'DEMO',
      workspaceId,
      bookingId: bookings[1].id,
      bookingNumber: bookings[1].bookingNumber,
      type: 'BOOKING_PENDING',
      title: 'Concierge Review Pending: Mercedes-Benz G 63 AMG',
      message: `Reference ${bookings[1].bookingNumber} is awaiting administrator review for flagship vehicle & doorstep delivery verification.`,
      read: false,
      createdAt: now,
    },
  ];

  return {
    workspaceId,
    cars,
    bookings,
    notifications,
    approvalSettings: defaultApprovalSettings(),
    customerProfile: { ...customer },
    adminProfile: { ...admin },
    updatedAt: now,
  };
}

function createInitialDatabase(): VelocityDatabase {
  const now = new Date().toISOString();
  const liveAdminPassword = process.env.ADMIN_SEED_PASSWORD || 'VelocityAdmin#2026';

  const users: UserRecord[] = [
    {
      id: 'user-live-admin',
      email: 'admin@velocitydrive.com',
      passwordHash: hashPassword(liveAdminPassword),
      name: 'Marcus Vance',
      role: 'ADMIN',
      environment: 'LIVE',
      isDemo: false,
      phone: '+1 (310) 555-0100',
      preferredLocation: 'Beverly Hills, CA',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-customer',
      email: 'member@velocitydrive.com',
      passwordHash: hashPassword('QuickCustomer#2026'),
      name: 'Guest Member',
      role: 'CUSTOMER',
      environment: 'DEMO',
      isDemo: true,
      phone: '+1 (310) 555-0148',
      driverLicenseNumber: 'CA-D8492019',
      driverLicenseState: 'CA',
      preferredLocation: 'Beverly Hills, CA',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo-admin',
      email: 'operations@velocitydrive.com',
      passwordHash: hashPassword('QuickAdmin#2026'),
      name: 'Operations Lead',
      role: 'ADMIN',
      environment: 'DEMO',
      isDemo: true,
      phone: '+1 (310) 555-0199',
      preferredLocation: 'Beverly Hills, CA',
      createdAt: now,
      updatedAt: now,
    },
  ];

  return {
    users,
    liveCars: INITIAL_CARS.map((c) => ({
      ...c,
      images: [...c.images],
      features: [...c.features],
      maintenanceWindows: [...(c.maintenanceWindows || [])],
    })),
    liveBookings: [],
    liveNotifications: [],
    liveApprovalSettings: defaultApprovalSettings(),
    workspaces: {},
    passwordResets: [],
    idempotencyRecords: {},
  };
}

let memoryDb: VelocityDatabase | null = null;

function getMemoryDb(): VelocityDatabase {
  if (!memoryDb) memoryDb = createInitialDatabase();
  return memoryDb;
}

function materializeSnapshot(): VelocityDatabase {
  const base = getMemoryDb();
  const ctx = getSnapshotContext();
  const workspace = ctx?.workspace ?? null;
  return {
    users: base.users,
    liveCars: base.liveCars,
    liveBookings: base.liveBookings,
    liveNotifications: base.liveNotifications,
    liveApprovalSettings: base.liveApprovalSettings,
    passwordResets: base.passwordResets,
    idempotencyRecords: base.idempotencyRecords,
    workspaces: workspace ? { [workspace.workspaceId]: workspace } : {},
  };
}

function isReadOnlyFsError(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  return code === 'EROFS' || code === 'EPERM' || code === 'EACCES' || code === 'ENOENT';
}

function ensureDbFile(): VelocityDatabase {
  if (snapshotMode()) return materializeSnapshot();
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_FILE)) {
      const initial = createInitialDatabase();
      fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
      return initial;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as VelocityDatabase & { demoSandboxes?: unknown };
    if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.liveCars)) {
      throw new Error('Invalid store format');
    }
    if (!parsed.workspaces || typeof parsed.workspaces !== 'object' || Array.isArray(parsed.workspaces)) {
      parsed.workspaces = {};
    }
    if (!Array.isArray(parsed.liveBookings)) parsed.liveBookings = [];
    if (!Array.isArray(parsed.liveNotifications)) parsed.liveNotifications = [];
    if (!parsed.liveApprovalSettings) parsed.liveApprovalSettings = defaultApprovalSettings();
    if (!Array.isArray(parsed.passwordResets)) parsed.passwordResets = [];
    if (!parsed.idempotencyRecords || typeof parsed.idempotencyRecords !== 'object') {
      parsed.idempotencyRecords = {};
    }
    delete parsed.demoSandboxes;
    return parsed;
  } catch (error) {
    if (isReadOnlyFsError(error) || error instanceof SyntaxError) {
      if (error instanceof SyntaxError) {
        const initial = createInitialDatabase();
        try {
          fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
          return initial;
        } catch (writeError) {
          if (!isReadOnlyFsError(writeError)) throw writeError;
        }
      }
      return materializeSnapshot();
    }
    throw error;
  }
}

function writeDbAtomic(db: VelocityDatabase): void {
  if (snapshotMode() || getSnapshotContext()?.enabled) return;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function readDatabase(): VelocityDatabase {
  if (getSnapshotContext()?.enabled) return materializeSnapshot();
  return ensureDbFile();
}

export function ensureWorkspace(db: VelocityDatabase, workspaceId: string): Workspace {
  if (!db.workspaces) db.workspaces = {};
  if (!db.workspaces[workspaceId]) {
    db.workspaces[workspaceId] = createSeededWorkspace(workspaceId);
  }
  const workspace = db.workspaces[workspaceId];
  if (!workspace.adminProfile?.name || !workspace.adminProfile.email) {
    workspace.adminProfile = { ...QUICK_ADMIN };
  }
  if (!workspace.customerProfile?.email) {
    workspace.customerProfile = {
      ...QUICK_CUSTOMER,
      ...workspace.customerProfile,
      email: workspace.customerProfile?.email || QUICK_CUSTOMER.email,
    };
  }
  rememberWorkspace(workspace);
  return workspace;
}

function publishSnapshotWorkspace(db: VelocityDatabase): void {
  const ctx = getSnapshotContext();
  if (!ctx?.enabled) return;
  const currentId = ctx.workspace?.workspaceId;
  if (currentId && db.workspaces[currentId]) {
    ctx.workspace = db.workspaces[currentId];
    return;
  }
  const keys = Object.keys(db.workspaces);
  if (keys.length === 1) ctx.workspace = db.workspaces[keys[0]];
}

export async function withDatabaseLock<T>(
  fn: (db: VelocityDatabase) => Promise<T> | T
): Promise<T> {
  const run = async (): Promise<T> => {
    if (getSnapshotContext()?.enabled) {
      const db = materializeSnapshot();
      const result = await fn(db);
      publishSnapshotWorkspace(db);
      return result;
    }
    const db = ensureDbFile();
    const result = await fn(db);
    writeDbAtomic(db);
    return result;
  };
  const next = mutationQueue.then(run, run);
  mutationQueue = next.catch(() => undefined);
  return next;
}

export function sanitizeUser(user: UserRecord, workspace?: Workspace): User {
  const { passwordHash: _ignored, ...safe } = user;
  if (user.isDemo && workspace) {
    if (user.role === 'CUSTOMER') {
      return {
        ...safe,
        name: workspace.customerProfile.name,
        email: workspace.customerProfile.email,
        phone: workspace.customerProfile.phone,
        driverLicenseNumber: workspace.customerProfile.driverLicenseNumber,
        driverLicenseState: workspace.customerProfile.driverLicenseState,
        preferredLocation: workspace.customerProfile.preferredLocation,
      };
    }
    if (user.role === 'ADMIN') {
      return {
        ...safe,
        name: workspace.adminProfile.name,
        email: workspace.adminProfile.email,
      };
    }
  }
  return safe;
}
