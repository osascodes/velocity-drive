import { spawn } from 'node:child_process';
import { shouldKeepWorkspaceRevision } from '../lib/workspace-revision.mjs';

const failures = [];

function check(name, cond, detail) {
  if (!cond) failures.push(`${name}${detail ? `: ${detail}` : ''}`);
  else console.log('PASS', name);
}

check('newer workspace revision replaces the current one', shouldKeepWorkspaceRevision('2026-01-01T00:00:00.000Z', '2026-01-02T00:00:00.000Z'));
check('older workspace revision is ignored', !shouldKeepWorkspaceRevision('2026-01-02T00:00:00.000Z', '2026-01-01T00:00:00.000Z'));
check('first snapshot is accepted', shouldKeepWorkspaceRevision('', '2026-01-01T00:00:00.000Z'));

function applyCookies(res, jar) {
  const lines = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  for (const line of lines) {
    const [pair] = line.split(';');
    const eq = pair.indexOf('=');
    if (eq < 0) continue;
    const name = pair.slice(0, eq).trim();
    const value = pair.slice(eq + 1).trim();
    if (!value) delete jar[name];
    else jar[name] = value;
  }
}

function cookieHeader(jar) {
  return Object.entries(jar)
    .map(([key, value]) => `${key}=${value}`)
    .join('; ');
}

class Visitor {
  constructor() {
    this.token = null;
    this.workspace = null;
    this.revision = '';
    this.account = null;
    this.accountRevision = '';
    this.jar = {};
  }

  async call(base, path, { method = 'GET', body, token = this.token, jar = this.jar, snapshot = this.workspace, account = this.account, save = true } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    const cookie = cookieHeader(jar);
    if (cookie) headers.Cookie = cookie;
    if (token) headers.Authorization = `Bearer ${token}`;
    if (snapshot) headers['x-vd-workspace'] = snapshot;
    if (account) headers['x-vd-account'] = account;
    const res = await fetch(`${base}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    });
    applyCookies(res, jar);
    const data = await res.json();
    if (save && data && typeof data.workspaceState === 'string') {
      const incoming = typeof data.workspaceUpdatedAt === 'string' ? data.workspaceUpdatedAt : '';
      if (shouldKeepWorkspaceRevision(this.revision, incoming)) {
        this.workspace = data.workspaceState;
        if (incoming) this.revision = incoming;
      }
    }
    if (save && data && typeof data.accountState === 'string') {
      const incoming = typeof data.accountUpdatedAt === 'string' ? data.accountUpdatedAt : '';
      if (shouldKeepWorkspaceRevision(this.accountRevision, incoming)) {
        this.account = data.accountState;
        if (incoming) this.accountRevision = incoming;
      }
    }
    return { status: res.status, data, cache: res.headers.get('cache-control') || '' };
  }
}

function iso(offset) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().split('T')[0];
}

async function login(base, role, visitor = new Visitor()) {
  const res = await visitor.call(base, '/api/auth/demo', {
    method: 'POST',
    body: { role },
    token: null,
    snapshot: null,
  });
  if (!res.data.success || !res.data.token) {
    throw new Error(`${role} login failed ${res.status} ${JSON.stringify(res.data)}`);
  }
  visitor.token = res.data.token;
  return { visitor, res };
}

function startServer(port, env) {
  const childEnv = { ...process.env, NODE_ENV: 'production' };
  delete childEnv.VERCEL;
  delete childEnv.VD_STORE;
  Object.assign(childEnv, env);
  return spawn('npx', ['next', 'start', '-p', String(port), '-H', '127.0.0.1'], {
    cwd: new URL('..', import.meta.url).pathname,
    env: childEnv,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

async function waitForHealth(base, child) {
  for (let i = 0; i < 40; i++) {
    if (child.exitCode != null) throw new Error(`server exited ${child.exitCode}`);
    try {
      const res = await fetch(`${base}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`server did not become ready at ${base}`);
}

function stop(child) {
  if (!child?.pid) return;
  try {
    process.kill(-child.pid, 'SIGTERM');
  } catch {
    try {
      child.kill('SIGTERM');
    } catch {
      // already exited
    }
  }
}

async function runSnapshotSuite(baseA, baseB) {
  const first = (await login(baseA, 'CUSTOMER')).visitor;
  const mine = await first.call(baseA, '/api/bookings/my');
  const notes = await first.call(baseA, '/api/notifications');
  const me = await first.call(baseA, '/api/auth/me');
  const fleet = await first.call(baseA, '/api/cars');
  check('fresh customer has no reservations', (mine.data.data || []).length === 0, String((mine.data.data || []).length));
  check('fresh customer has no notifications', (notes.data.data || []).length === 0 && notes.data.unreadCount === 0);
  check('fresh customer profile is the default', me.data.user?.name === 'Julian Mercer' && me.data.user?.email === 'julian.mercer@velocitydrive.com', `${me.data.user?.name} ${me.data.user?.email}`);
  check('fresh customer keeps the vehicle catalogue', (fleet.data.data || []).length >= 8, String((fleet.data.data || []).length));
  check('api responses are not stored', /no-store/i.test(mine.cache), mine.cache);
  const catalogueSize = (fleet.data.data || []).length;
  const car = fleet.data.data?.[0];

  const profile = await first.call(baseA, '/api/auth/profile', {
    method: 'PATCH',
    body: { name: 'Amina Cole', phone: '+1 (415) 555-0133' },
  });
  check('customer profile change is accepted', profile.data.success === true && profile.data.user?.name === 'Amina Cole', JSON.stringify(profile.data));
  check('renamed email stays consistent', profile.data.user?.email === 'amina.cole@velocitydrive.com', profile.data.user?.email);

  const booking = await first.call(baseA, '/api/bookings', {
    method: 'POST',
    body: {
      carId: car.id,
      startDate: iso(30),
      endDate: iso(33),
      pickupLocation: car.location,
      deliveryType: 'HUB_PICKUP',
      insuranceTier: 'Basic',
      extras: [],
    },
  });
  check('customer reservation is created', booking.data.success === true, JSON.stringify(booking.data));
  const bookingNumber = booking.data.data?.bookingNumber;
  const afterBook = await first.call(baseA, '/api/bookings/my');
  const afterNotes = await first.call(baseA, '/api/notifications');
  check('reservation is visible in the same workspace', (afterBook.data.data || []).some((item) => item.bookingNumber === bookingNumber));
  check('reservation creates a notification', (afterNotes.data.data || []).length > 0);

  const second = (await login(baseB, 'CUSTOMER')).visitor;
  const secondMine = await second.call(baseB, '/api/bookings/my');
  const secondNotes = await second.call(baseB, '/api/notifications');
  const secondMe = await second.call(baseB, '/api/auth/me');
  check('second visitor has no reservations', (secondMine.data.data || []).length === 0);
  check('second visitor has no notifications', (secondNotes.data.data || []).length === 0);
  check('second visitor does not see the first reservation', !(secondMine.data.data || []).some((item) => item.bookingNumber === bookingNumber));
  check('second visitor starts from the default profile', secondMe.data.user?.name === 'Julian Mercer' && secondMe.data.user?.phone === '+1 (310) 555-0148');

  const secondProfile = await second.call(baseB, '/api/auth/profile', {
    method: 'PATCH',
    body: { phone: '+1 (212) 555-0177' },
  });
  check('second visitor can change only their profile', secondProfile.data.user?.phone === '+1 (212) 555-0177');

  const firstStill = await first.call(baseA, '/api/auth/me');
  const firstBookings = await first.call(baseA, '/api/bookings/my');
  check('first workspace keeps its profile', firstStill.data.user?.name === 'Amina Cole' && firstStill.data.user?.phone === '+1 (415) 555-0133', `${firstStill.data.user?.name} ${firstStill.data.user?.phone}`);
  check('first workspace keeps its reservation', (firstBookings.data.data || []).some((item) => item.bookingNumber === bookingNumber));

  const crossed = await second.call(baseB, '/api/bookings/my', { snapshot: first.workspace, save: false });
  check('another visitor snapshot cannot be applied to this session', !(crossed.data.data || []).some((item) => item.bookingNumber === bookingNumber));

  const tampered = `${(first.workspace || 'abc').slice(0, -1)}x`;
  const forged = await first.call(baseA, '/api/bookings/my', { snapshot: tampered, save: false });
  check('invalid snapshot is rejected', !(forged.data.data || []).some((item) => item.bookingNumber === bookingNumber));
  const stillThere = await first.call(baseA, '/api/bookings/my');
  check('rejected snapshot does not erase the saved workspace', (stillThere.data.data || []).some((item) => item.bookingNumber === bookingNumber));

  const reset = await first.call(baseA, '/api/demo/reset', { method: 'POST' });
  check('reset is confirmed by the server', reset.data.success === true && reset.data.bookingsCount === 0 && reset.data.notificationsCount === 0, JSON.stringify(reset.data));
  const resetMe = await first.call(baseA, '/api/auth/me');
  const resetMine = await first.call(baseA, '/api/bookings/my');
  const resetNotes = await first.call(baseA, '/api/notifications');
  const resetFleet = await first.call(baseA, '/api/cars');
  check('reset restores the default customer', resetMe.data.user?.name === 'Julian Mercer' && resetMe.data.user?.email === 'julian.mercer@velocitydrive.com' && resetMe.data.user?.phone === '+1 (310) 555-0148', `${resetMe.data.user?.name} ${resetMe.data.user?.phone}`);
  check('reset clears reservations', (resetMine.data.data || []).length === 0);
  check('reset clears notifications', (resetNotes.data.data || []).length === 0 && resetNotes.data.unreadCount === 0);
  check('reset keeps the vehicle catalogue', (resetFleet.data.data || []).length === catalogueSize, String((resetFleet.data.data || []).length));

  const refreshed = await first.call(baseB, '/api/bookings/my');
  const refreshedMe = await first.call(baseB, '/api/auth/me');
  check('reset survives a request to another instance', (refreshed.data.data || []).length === 0 && refreshedMe.data.user?.name === 'Julian Mercer');

  const secondAfter = await second.call(baseA, '/api/auth/me');
  check('reset does not change the other visitor', secondAfter.data.user?.phone === '+1 (212) 555-0177', secondAfter.data.user?.phone);

  await first.call(baseA, '/api/auth/logout', { method: 'POST', save: false });
  check('logout clears the session cookie', !first.jar.vd_session, JSON.stringify(first.jar));
  const fresh = new Visitor();
  const freshLogin = await login(baseA, 'CUSTOMER', fresh);
  const freshMine = await fresh.call(baseA, '/api/bookings/my');
  check('a new session after logout is empty', freshLogin.visitor.token !== first.token && (freshMine.data.data || []).length === 0);

  const admin = (await login(baseA, 'ADMIN')).visitor;
  const overview = await admin.call(baseA, '/api/admin/overview');
  check('fresh admin has no reservations', (overview.data.bookings || []).length === 0);
  check('fresh admin is the default operator', overview.data.isQuickAccess === true);
  const adminMe = await admin.call(baseA, '/api/auth/me');
  check('admin profile is Victoria Caldwell', adminMe.data.user?.name === 'Victoria Caldwell' && adminMe.data.user?.email === 'victoria.caldwell.ops@velocitydrive.com');
  const created = await admin.call(baseA, '/api/cars', {
    method: 'POST',
    body: { make: 'Isolation', model: 'Probe', pricePerDay: 410, location: 'Beverly Hills, CA' },
  });
  check('admin can add a vehicle', created.data.success === true, JSON.stringify(created.data));
  const settings = await admin.call(baseA, '/api/admin/settings', {
    method: 'PATCH',
    body: { autoApproveMaxAmount: 2222 },
  });
  check('admin can change approval settings', settings.data.data?.autoApproveMaxAmount === 2222, JSON.stringify(settings.data));
  const adminReset = await admin.call(baseA, '/api/demo/reset', { method: 'POST' });
  const adminAfter = await admin.call(baseB, '/api/admin/overview');
  check('admin reset succeeds', adminReset.data.success === true, JSON.stringify(adminReset.data));
  check('admin reset removes the added vehicle', !(adminAfter.data.cars || []).some((item) => item.make === 'Isolation'));
  check('admin reset restores approval settings', adminAfter.data.approvalSettings?.autoApproveMaxAmount === 3500, String(adminAfter.data.approvalSettings?.autoApproveMaxAmount));
  check('admin reset leaves no reservations', (adminAfter.data.bookings || []).length === 0);
  check('admin workspace does not contain the customer reservation', !(adminAfter.data.bookings || []).some((item) => item.bookingNumber === bookingNumber));

  const adminOne = (await login(baseA, 'ADMIN')).visitor;
  const probe = await adminOne.call(baseA, '/api/cars', {
    method: 'POST',
    body: { make: 'Stale', model: 'Probe', pricePerDay: 410, location: 'Beverly Hills, CA' },
  });
  check('stale-session vehicle was added', probe.data.success === true);
  adminOne.jar.vd_demo_scope = 'demo-legacylegacylegacy';
  await adminOne.call(baseA, '/api/auth/logout', { method: 'POST', save: false });
  check('logout clears the legacy scope cookie', !adminOne.jar.vd_demo_scope, JSON.stringify(adminOne.jar));
  const adminTwo = (await login(baseA, 'ADMIN', new Visitor())).visitor;
  const mixed = await adminTwo.call(baseA, '/api/admin/overview', {
    token: adminOne.token,
    jar: adminTwo.jar,
    snapshot: adminTwo.workspace,
    save: false,
  });
  check('stale bearer loses to the newer session', !(mixed.data.cars || []).some((item) => item.make === 'Stale'));
  const oldOnly = await adminOne.call(baseA, '/api/admin/overview', { jar: {}, snapshot: adminOne.workspace, save: false });
  check('the older token still opens only its own workspace', (oldOnly.data.cars || []).some((item) => item.make === 'Stale'));

  const email = `member.${Date.now()}@example.com`;
  const member = new Visitor();
  const registered = await member.call(baseA, '/api/auth/register', {
    method: 'POST',
    body: { name: 'Live Member', email, password: 'LivePass#2026', phone: '+1 (212) 555-0101' },
    token: null,
    snapshot: null,
  });
  check('registered account is created', registered.data.success === true && registered.data.user?.name === 'Live Member', JSON.stringify(registered.data));
  check('registered account is returned to the browser', typeof registered.data.accountState === 'string' && registered.data.accountState.length > 20);
  member.token = registered.data.token;
  const memberMe = await member.call(baseA, '/api/auth/me');
  check('registered session stays authenticated', memberMe.data.success === true && memberMe.data.user?.email === email, JSON.stringify(memberMe.data));
  const memberMine = await member.call(baseA, '/api/bookings/my');
  check('registered account has no demo reservations', (memberMine.data.data || []).length === 0);
  const liveFleet = await member.call(baseA, '/api/cars');
  const liveCar = liveFleet.data.data?.[0];
  const reserve = async (base, startOffset) =>
    member.call(base, '/api/bookings', {
      method: 'POST',
      body: {
        carId: liveCar.id,
        startDate: iso(startOffset),
        endDate: iso(startOffset + 2),
        pickupLocation: liveCar.location,
        deliveryType: 'HUB_PICKUP',
        insuranceTier: 'Standard',
        extras: [],
      },
    });
  const firstLive = await reserve(baseA, 120);
  check('registered reservation is created', firstLive.status === 201 && firstLive.data.success === true, JSON.stringify(firstLive.data));
  const stillAuthed = await member.call(baseA, '/api/auth/me');
  check('first reservation does not drop the registered session', stillAuthed.data.user?.id === memberMe.data.user?.id && stillAuthed.data.user?.email === email);
  const secondLive = await reserve(baseB, 130);
  check('second reservation does not ask the registered user to sign in again', secondLive.status === 201 && secondLive.data.success === true, `${secondLive.status} ${JSON.stringify(secondLive.data)}`);
  const refreshedMember = await member.call(baseB, '/api/auth/me');
  check('refresh on another instance keeps the registered session', refreshedMember.data.user?.id === memberMe.data.user?.id && refreshedMember.data.user?.email === email, JSON.stringify(refreshedMember.data));
  const thirdLive = await reserve(baseA, 140);
  check('third reservation after refresh stays authenticated', thirdLive.status === 201 && thirdLive.data.success === true, `${thirdLive.status} ${JSON.stringify(thirdLive.data)}`);
  const liveNumber = firstLive.data.data?.bookingNumber;
  const numbers = [firstLive.data.data?.bookingNumber, secondLive.data.data?.bookingNumber, thirdLive.data.data?.bookingNumber];
  const userId = memberMe.data.user?.id;
  const owned = await member.call(baseB, '/api/bookings/my');
  const ownedRows = owned.data.data || [];
  check(
    'all three reservations belong to the same registered account',
    numbers.every((number) => ownedRows.some((item) => item.bookingNumber === number && item.userId === userId && item.userEmail === email)),
    JSON.stringify(ownedRows.map((item) => item.bookingNumber))
  );

  const otherEmail = `other.${Date.now()}@example.com`;
  const other = new Visitor();
  const otherReg = await other.call(baseB, '/api/auth/register', {
    method: 'POST',
    body: { name: 'Other Member', email: otherEmail, password: 'OtherPass#2026' },
    token: null,
    snapshot: null,
    account: null,
  });
  other.token = otherReg.data.token;
  const otherMine = await other.call(baseA, '/api/bookings/my');
  check('another registered account cannot see those reservations', otherReg.data.success === true && !(otherMine.data.data || []).some((item) => numbers.includes(item.bookingNumber)));
  const stolen = await other.call(baseB, '/api/bookings/my', { account: member.account, save: false });
  check('another account cannot apply the first account snapshot', stolen.data.user?.email !== email && !(stolen.data.data || []).some((item) => numbers.includes(item.bookingNumber)));

  const anonymous = await member.call(baseB, '/api/bookings', {
    method: 'POST',
    token: null,
    jar: {},
    save: false,
    body: {
      carId: liveCar.id,
      startDate: iso(150),
      endDate: iso(152),
      pickupLocation: liveCar.location,
      deliveryType: 'HUB_PICKUP',
      insuranceTier: 'Basic',
      extras: [],
    },
  });
  check('account snapshot alone cannot create a reservation', anonymous.status === 401, String(anonymous.status));

  await member.call(baseA, '/api/auth/logout', { method: 'POST' });
  member.token = null;
  const signedOut = await member.call(baseB, '/api/auth/me', { token: null, jar: {} });
  const signedOutBooking = await member.call(baseB, '/api/bookings/my', { token: null, jar: {} });
  check('logout ends the registered session', !member.jar.vd_session && !signedOut.data.user && signedOutBooking.status === 401, `${signedOutBooking.status} ${JSON.stringify(signedOut.data)}`);

  const relogin = await member.call(baseB, '/api/auth/login', {
    method: 'POST',
    token: null,
    body: { email, password: 'LivePass#2026' },
  });
  check('the same browser can sign in again on another instance', relogin.data.success === true && relogin.data.user?.email === email, JSON.stringify(relogin.data));
  member.token = relogin.data.token;
  const afterLogin = await member.call(baseA, '/api/bookings/my');
  check('sign-in again restores the same reservations', numbers.every((number) => (afterLogin.data.data || []).some((item) => item.bookingNumber === number)));

  const demo = new Visitor();
  demo.account = member.account;
  await login(baseB, 'CUSTOMER', demo);
  const demoMine = await demo.call(baseA, '/api/bookings/my');
  const memberAfterDemo = await member.call(baseB, '/api/bookings/my');
  check('demo login stays independent of the registered account', !(demoMine.data.data || []).some((item) => numbers.includes(item.bookingNumber)) && demoMine.data.success === true);
  check('demo login does not remove the registered reservations', numbers.every((number) => (memberAfterDemo.data.data || []).some((item) => item.bookingNumber === number)));

  const quickAdmin = (await login(baseB, 'ADMIN')).visitor;
  const quickOverview = await quickAdmin.call(baseB, '/api/admin/overview');
  check('quick-access admin cannot see the registered reservation', !(quickOverview.data.bookings || []).some((item) => item.bookingNumber === liveNumber));
}

async function runFileSuite(base) {
  const visitor = (await login(base, 'CUSTOMER')).visitor;
  const before = await visitor.call(base, '/api/bookings/my');
  check('file-mode fresh workspace is empty', (before.data.data || []).length === 0);
  const fleet = await visitor.call(base, '/api/cars');
  const car = fleet.data.data?.[0];
  const booking = await visitor.call(base, '/api/bookings', {
    method: 'POST',
    body: {
      carId: car.id,
      startDate: iso(50),
      endDate: iso(53),
      pickupLocation: car.location,
      deliveryType: 'HUB_PICKUP',
      insuranceTier: 'Basic',
      extras: [],
    },
  });
  check('file-mode reservation is created', booking.data.success === true, JSON.stringify(booking.data));
  const reset = await visitor.call(base, '/api/demo/reset', { method: 'POST' });
  const after = await visitor.call(base, '/api/bookings/my');
  const me = await visitor.call(base, '/api/auth/me');
  check('file-mode reset clears the reservation', reset.data.success === true && (after.data.data || []).length === 0, JSON.stringify(reset.data));
  check('file-mode reset restores the profile', me.data.user?.name === 'Julian Mercer');

  const email = `file.${Date.now()}@example.com`;
  const member = new Visitor();
  const registered = await member.call(base, '/api/auth/register', {
    method: 'POST',
    body: { name: 'File Member', email, password: 'FilePass#2026' },
    token: null,
    snapshot: null,
    account: null,
  });
  member.token = registered.data.token;
  const liveFleet = await member.call(base, '/api/cars');
  const liveCar = liveFleet.data.data?.[0];
  const book = (offset) =>
    member.call(base, '/api/bookings', {
      method: 'POST',
      body: {
        carId: liveCar.id,
        startDate: iso(offset),
        endDate: iso(offset + 2),
        pickupLocation: liveCar.location,
        deliveryType: 'HUB_PICKUP',
        insuranceTier: 'Basic',
        extras: [],
      },
    });
  const first = await book(160);
  const second = await book(170);
  const mine = await member.call(base, '/api/bookings/my');
  const session = await member.call(base, '/api/auth/me');
  check('file-mode registered user can reserve twice', registered.data.success === true && first.data.success === true && second.data.success === true, JSON.stringify(second.data));
  check('file-mode second reservation keeps the session', session.data.user?.email === email && (mine.data.data || []).length === 2);
}

const serverA = startServer(3410, { VD_STORE: 'snapshot' });
const serverB = startServer(3411, { VERCEL: '1' });
let fileServer;

try {
  await waitForHealth('http://127.0.0.1:3410', serverA);
  await waitForHealth('http://127.0.0.1:3411', serverB);
  await runSnapshotSuite('http://127.0.0.1:3410', 'http://127.0.0.1:3411');
  stop(serverA);
  stop(serverB);
  fileServer = startServer(3412, {});
  await waitForHealth('http://127.0.0.1:3412', fileServer);
  await runFileSuite('http://127.0.0.1:3412');
} catch (error) {
  failures.push(error instanceof Error ? error.stack || error.message : String(error));
} finally {
  stop(serverA);
  stop(serverB);
  stop(fileServer);
}

console.log(failures.length ? `\nFAILED ${failures.length}` : '\nALL PASSED');
for (const failure of failures) console.log('FAIL', failure);
process.exit(failures.length ? 1 : 0);
