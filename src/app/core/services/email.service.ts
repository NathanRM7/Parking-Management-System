import { Injectable, inject } from '@angular/core';
import { Observable, delay, of } from 'rxjs';
import { Booking } from '../models';
import { formatDateTime, formatMoney, titleCase } from '../utils';
import { ParkingLocationService } from './parking-location.service';
import { ParkingSlotService } from './parking-slot.service';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
}

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Builds the confirmation email. Delivery is simulated until the backend sends mail. */
@Injectable({ providedIn: 'root' })
export class EmailService {
  private readonly locations = inject(ParkingLocationService);
  private readonly slots = inject(ParkingSlotService);

  bookingDetails(booking: Booking): [string, string][] {
    return [
      ['Booking ID', booking.id],
      ['Customer Name', booking.customerName],
      ['Vehicle Type', `${titleCase(booking.vehicleType)} (${booking.vehicleNumber})`],
      ['Parking Location', this.locations.nameOf(booking.locationId)],
      ['Slot Number', this.slots.numberOf(booking.slotId)],
      [
        'Booking Date',
        new Date(booking.entryAt).toLocaleDateString('en-IN', { dateStyle: 'medium' }),
      ],
      ['Entry Time', formatDateTime(booking.entryAt)],
      ['Expected Exit Time', formatDateTime(booking.expectedExitAt)],
      ['Amount', formatMoney(booking.amount)],
    ];
  }

  bookingEmail(booking: Booking, qrDataUrl: string): EmailMessage {
    const rows = this.bookingDetails(booking)
      .map(
        ([label, value]) =>
          `<tr><td style="padding:4px 16px 4px 0;color:#666">${label}</td><td style="padding:4px 0"><strong>${escapeHtml(value)}</strong></td></tr>`,
      )
      .join('');
    const heading =
      booking.status === 'PENDING'
        ? 'Your booking is awaiting approval'
        : 'Your booking is confirmed';
    return {
      to: booking.customerEmail,
      subject: `Parking booking ${booking.id}`,
      html: `<!doctype html><html><body style="font-family:system-ui,sans-serif;margin:16px">
<h2 style="margin:0 0 8px">${heading}</h2>
<p>Hello ${escapeHtml(booking.customerName)}, show this QR code at the gate.</p>
<table style="border-collapse:collapse">${rows}</table>
<p><img src="${qrDataUrl}" width="200" height="200" alt="Booking QR code"></p>
</body></html>`,
    };
  }

  send(message: EmailMessage): Observable<EmailMessage> {
    return of(message).pipe(delay(400));
  }
}
