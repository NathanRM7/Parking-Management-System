import { Injectable, inject } from '@angular/core';
import { toDataURL } from 'qrcode';
import { Booking } from '../models';
import { BookingService } from './booking.service';

const PREFIX = 'PMS';

@Injectable({ providedIn: 'root' })
export class QRCodeService {
  private readonly bookings = inject(BookingService);

  /** Only the ID and a secret reference go into the code, never personal data. */
  payload(booking: Booking): string {
    return `${PREFIX}|${booking.id}|${booking.reference}`;
  }

  dataUrl(booking: Booking): Promise<string> {
    return toDataURL(this.payload(booking), { width: 240, margin: 1 });
  }

  /**
   * Finds the booking for scanned text. A scanned code must carry the matching
   * reference; a bare booking ID is accepted for manual entry at the gate.
   */
  resolve(text: string): Booking {
    const parts = text.trim().split('|');
    if (parts.length === 1) {
      const booking = this.bookings.byId(parts[0]);
      if (booking) return booking;
      throw new Error(`No booking found for "${parts[0].slice(0, 40)}".`);
    }
    const [prefix, id, reference] = parts;
    const booking = prefix === PREFIX ? this.bookings.byId(id) : undefined;
    if (!booking || booking.reference !== reference) {
      throw new Error('Invalid QR code. It does not match any booking.');
    }
    return booking;
  }
}
