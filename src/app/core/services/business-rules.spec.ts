import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthGateway, MockAuthGateway } from '../auth/auth-gateway';
import { AuthService } from '../auth/auth.service';
import { DataProvider } from '../data/data-provider';
import { DataStore } from '../data/data-store';
import { MockDataProvider } from '../data/mock-data-provider';
import { CreateBookingRequest, CollectionName } from '../models';
import { BookingService } from './booking.service';
import { ParkingLocationService } from './parking-location.service';
import { ParkingSlotService } from './parking-slot.service';
import { PermissionService } from './permission.service';
import { PricingService } from './pricing.service';
import { QRCodeService } from './qr-code.service';

environment.mockLatencyMs = 0;

const run = <T>(work: Observable<T>): Promise<T> => firstValueFrom(work);

const EVERYTHING: CollectionName[] = [
  'users',
  'tenants',
  'subTenants',
  'locations',
  'slots',
  'modules',
  'permissions',
  'bookings',
  'pricing',
  'employees',
  'customers',
];

async function signIn(username: string, password: string): Promise<void> {
  await run(TestBed.inject(AuthService).login({ username, password }));
  await run(TestBed.inject(DataStore).load(EVERYTHING));
}

const inHours = (hours: number): string => new Date(Date.now() + hours * 3_600_000).toISOString();

const request = (changes: Partial<CreateBookingRequest> = {}): CreateBookingRequest => ({
  locationId: 'loc-1',
  slotId: 'loc-1-C05',
  vehicleType: 'CAR',
  customerId: null,
  customerName: 'Test Person',
  customerPhone: '9876543210',
  customerEmail: 'test@parking.example',
  vehicleNumber: 'TN01ZZ0001',
  entryAt: inHours(0),
  durationHours: 2,
  ...changes,
});

beforeEach(() => {
  localStorage.clear();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: DataProvider, useClass: MockDataProvider },
      { provide: AuthGateway, useClass: MockAuthGateway },
    ],
  });
});

describe('pricing', () => {
  it('charges the smallest slab covering the duration', async () => {
    await signIn('admin', 'Admin@123');
    const pricing = TestBed.inject(PricingService);
    expect([1, 2, 3, 4, 5, 8].map((h) => pricing.quote(h)?.amount)).toEqual([
      50, 100, 250, 250, 600, 600,
    ]);
    expect(pricing.quote(9)).toBeNull();
    expect(pricing.quote(0)).toBeNull();
  });
});

describe('authentication', () => {
  it('rejects a wrong password', async () => {
    await expect(signIn('admin', 'nope')).rejects.toThrow('Invalid username or password.');
  });
});

describe('booking', () => {
  beforeEach(() => signIn('admin', 'Admin@123'));

  it('creates a priced booking and blocks an overlapping one', async () => {
    const service = TestBed.inject(BookingService);
    const first = await run(service.create(request({ durationHours: 3 })));
    expect(first.id).toMatch(/^BK-\d{8}-[A-Z0-9]{5}$/);
    expect(first.amount).toBe(250);
    await expect(run(service.create(request({ entryAt: inHours(1) })))).rejects.toThrow(
      'not available',
    );
    const later = await run(service.create(request({ entryAt: inHours(3) })));
    expect(later.status).toBe('CONFIRMED');
  });

  it('refuses maintenance, held, inactive, past and mismatched slots', async () => {
    const service = TestBed.inject(BookingService);
    for (const slotId of ['loc-1-B11', 'loc-1-B12']) {
      await expect(run(service.create(request({ slotId, vehicleType: 'BIKE' })))).rejects.toThrow();
    }
    await expect(run(service.create(request({ slotId: 'loc-1-C08' })))).rejects.toThrow();
    await expect(run(service.create(request({ entryAt: inHours(-2) })))).rejects.toThrow('past');
    await expect(run(service.create(request({ vehicleType: 'BIKE' })))).rejects.toThrow();
  });

  it('cannot book at another tenant’s location', async () => {
    await expect(
      run(
        TestBed.inject(BookingService).create(
          request({ locationId: 'loc-3', slotId: 'loc-3-C05' }),
        ),
      ),
    ).rejects.toThrow('not accepting');
  });
});

describe('gate', () => {
  beforeEach(() => signIn('tech', 'Tech@123'));

  it('runs check-in then check-out once each and updates the slot', async () => {
    const service = TestBed.inject(BookingService);
    const slots = TestBed.inject(ParkingSlotService);
    const id = 'BK-DEMO-1003';
    await expect(run(service.checkOut(id))).rejects.toThrow('not checked in');
    await run(service.checkIn(id));
    expect(service.byId(id)?.actualEntryAt).toBeTruthy();
    expect(slots.byId('loc-1-C02')?.availability).toBe('OCCUPIED');
    await expect(run(service.checkIn(id))).rejects.toThrow('already checked in');
    await run(service.checkOut(id));
    expect(service.byId(id)?.status).toBe('CHECKED_OUT');
    expect(slots.byId('loc-1-C02')?.availability).toBe('AVAILABLE');
    await expect(run(service.checkIn(id))).rejects.toThrow('already been completed');
  });

  it('rejects check-in when the slot holds another vehicle', async () => {
    const service = TestBed.inject(BookingService);
    await run(TestBed.inject(DataStore).update('slots', 'loc-1-C02', { availability: 'OCCUPIED' }));
    await expect(run(service.checkIn('BK-DEMO-1003'))).rejects.toThrow('occupied');
  });

  it('accepts only QR codes carrying the right reference', () => {
    const qr = TestBed.inject(QRCodeService);
    const booking = TestBed.inject(BookingService).byId('BK-DEMO-1003')!;
    expect(qr.resolve(qr.payload(booking)).id).toBe(booking.id);
    expect(qr.resolve('bk-demo-1003').id).toBe(booking.id);
    expect(() => qr.resolve(`PMS|${booking.id}|forged`)).toThrow('Invalid QR code');
    expect(() => qr.resolve('https://example.com')).toThrow();
  });
});

describe('permissions', () => {
  it('builds the menu from grants and scopes data by role', async () => {
    await signIn('customer', 'Customer@123');
    const paths = TestBed.inject(PermissionService)
      .menu()
      .flatMap((s) => s.items.map((i) => i.path));
    expect(paths).toContain('/customer/book');
    expect(paths).not.toContain('/super-admin/tenants');
    expect(
      TestBed.inject(ParkingLocationService)
        .visible()
        .map((l) => l.id),
    ).toEqual(['loc-1', 'loc-2']);
    expect(
      TestBed.inject(BookingService)
        .visible()
        .every((b) => b.customerId === 'cus-1'),
    ).toBe(true);
  });

  it('removes a right downstream when the admin loses it', async () => {
    await signIn('tech', 'Tech@123');
    const permissions = TestBed.inject(PermissionService);
    expect(permissions.can('bookings', 'add')).toBe(true);
    await run(
      TestBed.inject(DataStore).update('permissions', 'grt-usr-ad1-bookings', {
        actions: ['view'],
      }),
    );
    expect(permissions.can('bookings', 'add')).toBe(false);
    expect(permissions.can('bookings', 'view')).toBe(true);
  });

  it('stops an admin from granting more than they hold or editing another tenant', async () => {
    await signIn('admin', 'Admin@123');
    const permissions = TestBed.inject(PermissionService);
    const users = TestBed.inject(DataStore).select('users')();
    const tech = users.find((u) => u.username === 'tech')!;
    await run(permissions.save(tech, new Map([['mod-pricing', new Set(['view', 'export'])]])));
    expect(permissions.effective(tech).get('pricing')).toEqual(new Set(['view']));
    const otherTenant = users.find((u) => u.username === 'tech2')!;
    await expect(run(permissions.save(otherTenant, new Map()))).rejects.toThrow();
  });
});
