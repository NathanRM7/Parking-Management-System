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
  templateUrl: './booking-verification.html',
  styleUrl: './booking-verification.scss',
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
