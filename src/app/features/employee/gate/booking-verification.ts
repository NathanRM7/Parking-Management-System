import { Component, computed, inject, input, signal } from '@angular/core';
import { BookingService } from '../../../core/services/booking.service';
import { ParkingLocationService } from '../../../core/services/parking-location.service';
import { ParkingSlotService } from '../../../core/services/parking-slot.service';
import { PermissionService } from '../../../core/services/permission.service';
import { ToastService } from '../../../core/services/toast.service';
import { StatusBadge } from '../../../shared/components/basics';
import { Icon } from '../../../shared/components/icon';
import { DateTimePipe, LabelPipe, MoneyPipe } from '../../../shared/pipes/format.pipes';

/** Shows a booking to the gate staff with its check-in / check-out actions. */
@Component({
  selector: 'app-booking-verification',
  imports: [StatusBadge, Icon, DateTimePipe, LabelPipe, MoneyPipe],
  template: `
    @if (booking(); as b) {
      <dl class="details">
        <dt>Booking ID</dt>
        <dd>{{ b.id }} <app-status-badge [value]="b.status" /></dd>
        <dt>Customer</dt>
        <dd>{{ b.customerName }} · {{ b.customerPhone }}</dd>
        <dt>Vehicle</dt>
        <dd>{{ b.vehicleType | label }} · {{ b.vehicleNumber }}</dd>
        <dt>Location</dt>
        <dd>{{ locations.nameOf(b.locationId) }}</dd>
        <dt>Assigned slot</dt>
        <dd>
          {{ slots.numberOf(b.slotId) }}
          @if (slotStatus(); as status) {
            <app-status-badge [value]="status" />
          }
        </dd>
        <dt>Booked</dt>
        <dd>{{ b.entryAt | dateTime }} – {{ b.expectedExitAt | dateTime }}</dd>
        <dt>Actual entry</dt>
        <dd>{{ b.actualEntryAt | dateTime }}</dd>
        <dt>Actual exit</dt>
        <dd>{{ b.actualExitAt | dateTime }}</dd>
        <dt>Amount</dt>
        <dd>{{ b.amount | money }}</dd>
      </dl>

      @if (problem(); as message) {
        <div class="alert alert-warning" role="alert">{{ message }}</div>
      }

      <div class="form-actions">
        <button
          type="button"
          class="btn btn-success btn-lg"
          [disabled]="busy() || !!inProblem() || !canCheckIn()"
          (click)="checkIn()"
        >
          <app-icon name="log-in" /> Check IN
        </button>
        <button
          type="button"
          class="btn btn-danger btn-lg"
          [disabled]="busy() || !!outProblem() || !canCheckOut()"
          (click)="checkOut()"
        >
          <app-icon name="log-out" /> Check OUT
        </button>
      </div>
    }
  `,
  styles: ':host { display: block; }',
})
export class BookingVerification {
  readonly bookingId = input.required<string>();

  private readonly bookings = inject(BookingService);
  private readonly permissions = inject(PermissionService);
  private readonly toast = inject(ToastService);
  protected readonly locations = inject(ParkingLocationService);
  protected readonly slots = inject(ParkingSlotService);

  protected readonly busy = signal(false);
  protected readonly booking = computed(() => this.bookings.byId(this.bookingId()));
  protected readonly slotStatus = computed(() => {
    const slot = this.slots.byId(this.booking()?.slotId ?? '');
    return slot && this.bookings.slotStatus(slot);
  });
  protected readonly inProblem = computed(() => {
    const booking = this.booking();
    return booking ? this.bookings.checkInProblem(booking) : null;
  });
  protected readonly outProblem = computed(() => {
    const booking = this.booking();
    return booking ? this.bookings.checkOutProblem(booking) : null;
  });
  /** The reason worth showing: check-out for parked vehicles, check-in otherwise. */
  protected readonly problem = computed(() =>
    this.booking()?.status === 'CHECKED_IN' ? this.outProblem() : this.inProblem(),
  );

  protected readonly canCheckIn = computed(
    () => this.permissions.can('qr-scanner', 'edit') || this.permissions.can('check-in', 'edit'),
  );
  protected readonly canCheckOut = computed(
    () => this.permissions.can('qr-scanner', 'edit') || this.permissions.can('check-out', 'edit'),
  );

  protected checkIn(): void {
    this.act(this.bookings.checkIn(this.bookingId()), 'Vehicle checked in.');
  }

  protected checkOut(): void {
    this.act(this.bookings.checkOut(this.bookingId()), 'Vehicle checked out.');
  }

  private act(work: ReturnType<BookingService['checkIn']>, message: string): void {
    this.busy.set(true);
    work.subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.success(message);
      },
      error: (error: Error) => {
        this.busy.set(false);
        this.toast.error(error.message);
      },
    });
  }
}
