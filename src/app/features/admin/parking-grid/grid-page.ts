import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GridSlot } from '../../../core/models';
import { BookingService } from '../../../core/services/booking.service';
import { ParkingLocationService } from '../../../core/services/parking-location.service';
import { PermissionService } from '../../../core/services/permission.service';
import { EmptyState, PageHeader, StatusBadge } from '../../../shared/components/basics';
import { Dropdown } from '../../../shared/components/dropdown';
import { namedOptions } from '../../../shared/components/form-options';
import { Modal } from '../../../shared/components/modal';
import { ParkingGrid } from '../../../shared/components/parking-grid';
import { DateTimePipe, LabelPipe } from '../../../shared/pipes/format.pipes';

@Component({
  selector: 'app-grid-page',
  imports: [
    PageHeader,
    Dropdown,
    ParkingGrid,
    Modal,
    StatusBadge,
    EmptyState,
    LabelPipe,
    DateTimePipe,
    RouterLink,
  ],
  templateUrl: './grid-page.html',
})
export class GridPage {
  protected readonly locations = inject(ParkingLocationService);
  protected readonly permissions = inject(PermissionService);
  private readonly bookings = inject(BookingService);

  protected readonly types = [
    { value: 'BIKE', label: 'Bike only' },
    { value: 'CAR', label: 'Car only' },
  ];
  protected readonly options = computed(() => namedOptions(this.locations.visible()));
  protected readonly locationId = linkedSignal(() => this.locations.visible()[0]?.id ?? '');
  protected readonly type = signal('');
  protected readonly selectedId = signal<string | null>(null);

  private readonly all = computed(() => this.bookings.grid(this.locationId()));
  protected readonly slots = computed(() =>
    this.all().filter((g) => !this.type() || g.slot.type === this.type()),
  );
  protected readonly selected = computed<GridSlot | undefined>(() =>
    this.all().find((g) => g.slot.id === this.selectedId()),
  );
}
