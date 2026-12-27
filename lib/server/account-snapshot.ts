import crypto from 'crypto';
import { AppNotification, Booking } from '../../types';
import type { UserRecord } from './db';

const JWT_SECRET =
  process.env.JWT_SECRET || 'velocity_drive_dev_secret_change_in_production_2026';

const MAX_ENCODED_LENGTH = 150_000;
const MAX_JSON_BYTES = 400_000;

export interface AccountSnapshot {
  user: UserRecord;
  bookings: Booking[];
  notifications: AppNotification[];
  idempotency: Record<string, { bookingId: string; environment: string; createdAt: string }>;
  updatedAt: string;
}

function encryptionKey(): Buffer {
  return crypto.createHash('sha256').update(`${JWT_SECRET}\0vd-account-v1`).digest();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isLiveUser(value: unknown): value is UserRecord {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    /^user-[0-9a-f-]{8,}$/i.test(value.id) &&
    typeof value.email === 'string' &&
    value.email.includes('@') &&
    typeof value.passwordHash === 'string' &&
    value.passwordHash.length >= 20 &&
    typeof value.name === 'string' &&
    (value.role === 'CUSTOMER' || value.role === 'ADMIN') &&
    value.environment === 'LIVE' &&
    value.isDemo !== true
  );
}

function isOwnBooking(value: unknown, userId: string): value is Booking {
  if (!isRecord(value)) return false;
  return value.userId === userId && value.environment === 'LIVE' && typeof value.id === 'string';
}

function isOwnNotification(value: unknown, userId: string): value is AppNotification {
  if (!isRecord(value)) return false;
  return value.userId === userId && value.environment === 'LIVE' && typeof value.id === 'string';
}

export function encodeAccount(account: AccountSnapshot): string {
  const slim: AccountSnapshot = {
    ...account,
    bookings: account.bookings.map((booking) => {
      const { car: _car, ...rest } = booking;
      return rest as Booking;
    }),
  };
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(slim), 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64url');
}

export function decodeAccount(token: string | null | undefined): AccountSnapshot | null {
  if (!token || token.length > MAX_ENCODED_LENGTH) return null;
  try {
    const raw = Buffer.from(token, 'base64url');
    if (raw.length < 12 + 16 + 2) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const encrypted = raw.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), iv);
    decipher.setAuthTag(tag);
    const json = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    if (json.length > MAX_JSON_BYTES) return null;
    const parsed = JSON.parse(json.toString('utf8')) as Partial<AccountSnapshot>;
    if (!isLiveUser(parsed.user) || !Array.isArray(parsed.bookings) || !Array.isArray(parsed.notifications)) {
      return null;
    }
    const userId = parsed.user.id;
    const idempotency: AccountSnapshot['idempotency'] = {};
    if (isRecord(parsed.idempotency)) {
      for (const [key, value] of Object.entries(parsed.idempotency)) {
        if (!key.startsWith(`LIVE:${userId}:`) || !isRecord(value) || typeof value.bookingId !== 'string') {
          continue;
        }
        idempotency[key] = {
          bookingId: value.bookingId,
          environment: 'LIVE',
          createdAt: typeof value.createdAt === 'string' ? value.createdAt : new Date(0).toISOString(),
        };
      }
    }
    return {
      user: {
        ...parsed.user,
        environment: 'LIVE',
        isDemo: false,
        email: parsed.user.email.toLowerCase(),
      },
      bookings: parsed.bookings.filter((booking) => isOwnBooking(booking, userId)),
      notifications: parsed.notifications.filter((notification) => isOwnNotification(notification, userId)),
      idempotency,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date(0).toISOString(),
    };
  } catch {
    return null;
  }
}
