import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { Booking, TimeWindow, VehicleType } from '../../../core/models';
import { BookingService } from '../../../core/services/booking.service';
import { CustomerService } from '../../../core/services/customer.service';
import { ParkingLocationService } from '../../../core/services/parking-location.service';
import { PermissionService } from '../../../core/services/permission.service';
import { PricingService } from '../../../core/services/pricing.service';
import { ToastService } from '../../../core/services/toast.service';
import { UserService } from '../../../core/services/user.service';
import { addHours, combineDateTime, localDate, localTime } from '../../../core/utils';
import { EmptyState, PageHeader } from '../../../shared/components/basics';
import { BookingConfirmation } from '../../../shared/components/booking-confirmation';
import { Dropdown } from '../../../shared/components/dropdown';
import { namedOptions } from '../../../shared/components/form-options';
import { Icon } from '../../../shared/components/icon';
import { ParkingGrid } from '../../../shared/components/parking-grid';
import { DateTimePipe, MoneyPipe } from '../../../shared/pipes/format.pipes';

/** Next 5-minute mark from now. */
const nextSlotTime = (): Date => new Date(Math.ceil(Date.now() / 300_000) * 300_000);

/** Booking workflow, shared by customers and staff. */
@Component({
  selector: 'app-booking-screen',
  imports: [
    PageHeader,
    Dropdown,
    ParkingGrid,
    ReactiveFormsModule,
    BookingConfirmation,
    EmptyState,
    Icon,
    MoneyPipe,
    DateTimePipe,
    RouterLink,
  ],
  templateUrl: './booking-screen.html',
  styleUrl: './booking-screen.scss',
})
export class BookingScreen {
  /** Optional query parameters used by "Book" links. */
  readonly location = input<string>();
  readonly type = input<string>();
  readonly slot = input<string>();

  private readonly auth = inject(AuthService);
  private readonly bookings = inject(BookingService);
  private readonly customers = inject(CustomerService);
  private readonly users = inject(UserService);
  private readonly locations = inject(ParkingLocationService);
  private readonly permissions = inject(PermissionService);
  private readonly toast = inject(ToastService);
  protected readonly pricing = inject(PricingService);

  protected readonly isCustomer = computed(() => this.auth.user()?.role === 'CUSTOMER');
  protected readonly canBook = computed(() =>
    this.permissions.can(this.isCustomer() ? 'booking' : 'bookings', 'add'),
  );
  protected readonly today = localDate();
  protected readonly types: VehicleType[] = ['BIKE', 'CAR'];

  protected readonly locationOptions = computed(() => namedOptions(this.locations.bookable()));
  protected readonly locationId = linkedSignal(() => {
    const open = this.locations.bookable();
    return open.find((l) => l.id === this.location())?.id ?? open[0]?.id ?? '';
  });
  protected readonly vehicleType = linkedSignal<VehicleType>(() =>
    this.type() === 'BIKE' ? 'BIKE' : 'CAR',
  );
  protected readonly date = signal(localDate(nextSlotTime()));
  protected readonly time = signal(localTime(nextSlotTime()));
  protected readonly hours = signal(1);
  protected readonly slotId = linkedSignal(() => this.slot() ?? '');
  protected readonly submitting = signal(false);
  protected readonly confirmed = signal<Booking | null>(null);

  protected readonly durations = computed(() =>
    Array.from({ length: this.pricing.maxHours() }, (_, i) => ({
      value: String(i + 1),
      label: `${i + 1} hour${i ? 's' : ''}`,
    })),
  );
  protected readonly quote = computed(() => this.pricing.quote(this.hours()));

  protected readonly window = computed<TimeWindow | null>(() => {
    const start = combineDateTime(this.date(), this.time());
    return Number.isNaN(start.getTime()) ? null : { start, end: addHours(start, this.hours()) };
  });
  protected readonly inPast = computed(() => {
    const window = this.window();
    return !!window && window.start.getTime() < Date.now() - 15 * 60_000;
  });

  protected readonly grid = computed(() => {
    const window = this.window();
    if (!window) return [];
    return this.bookings
      .grid(this.locationId(), window)
      .filter((g) => g.slot.type === this.vehicleType());
  });
  protected readonly freeCount = computed(
    () => this.grid().filter((g) => g.status === 'AVAILABLE').length,
  );
  /** Drops the selection when a change makes the slot unavailable. */
  protected readonly selected = computed(() =>
    this.grid().find((g) => g.slot.id === this.slotId() && g.status === 'AVAILABLE'),
  );

  protected readonly customerId = signal('');
  protected readonly customerOptions = computed(() => {
    const tenant = this.locations.byId(this.locationId())?.tenantId;
    return this.customers.customers().flatMap((c) => {
      const user = this.users.byId(c.userId);
      return user && user.tenantId === tenant && user.status === 'ACTIVE'
        ? [{ value: c.id, label: `${user.name} (${c.vehicleNumber})` }]
        : [];
    });
  });

  protected readonly form = inject(FormBuilder).nonNullable.group({
    customerName: ['', [Validators.required, Validators.pattern(/.*\S.*/)]],
    customerPhone: ['', [Validators.required, Validators.pattern(/^\+?[0-9 ()-]{7,15}$/)]],
    customerEmail: ['', [Validators.required, Validators.email]],
    vehicleNumber: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9 -]{4,15}$/)]],
  });

  constructor() {
    if (this.auth.user()?.role === 'CUSTOMER') this.fill(this.customers.current()?.id ?? '');
  }

  protected fill(customerId: string): void {
    this.customerId.set(customerId);
    const customer = this.customers.byId(customerId);
    const user = customer && this.users.byId(customer.userId);
    this.form.setValue({
      customerName: user?.name ?? '',
      customerPhone: user?.phone ?? '',
      customerEmail: user?.email ?? '',
      vehicleNumber: customer?.vehicleNumber ?? '',
    });
  }

  protected invalid(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return control.touched && control.invalid;
  }

  protected submit(): void {
    const item = this.selected();
    const window = this.window();
    if (this.form.invalid) this.form.markAllAsTouched();
    if (!item || !window) {
      this.toast.error('Select an available slot.');
      return;
    }
    if (this.form.invalid) return;
    const details = this.form.getRawValue();
    this.submitting.set(true);
    this.bookings
      .create({
        ...details,
        vehicleNumber: details.vehicleNumber.toUpperCase(),
        locationId: this.locationId(),
        slotId: item.slot.id,
        vehicleType: this.vehicleType(),
        customerId: this.customerId() || null,
        entryAt: window.start.toISOString(),
        durationHours: this.hours(),
      })
      .subscribe({
        next: (booking) => {
          this.submitting.set(false);
          this.confirmed.set(booking);
          this.toast.success(
            booking.status === 'PENDING' ? 'Booking submitted for approval.' : 'Booking confirmed.',
          );
        },
        error: (error: Error) => {
          this.submitting.set(false);
          this.toast.error(error.message);
        },
      });
  }

  protected another(): void {
    this.confirmed.set(null);
    this.slotId.set('');
    if (!this.isCustomer()) this.fill('');
  }
}
