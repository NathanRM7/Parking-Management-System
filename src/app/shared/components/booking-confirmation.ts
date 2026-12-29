import { Component, OnInit, inject, input, signal } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Booking } from '../../core/models';
import { EmailMessage, EmailService } from '../../core/services/email.service';
import { QRCodeService } from '../../core/services/qr-code.service';
import { ToastService } from '../../core/services/toast.service';
import { StatusBadge } from './basics';
import { Icon } from './icon';

/** Booking details with QR code and the (simulated) confirmation email. */
@Component({
  selector: 'app-booking-confirmation',
  imports: [StatusBadge, Icon],
  templateUrl: './booking-confirmation.html',
  styleUrl: './booking-confirmation.scss',
})
export class BookingConfirmation implements OnInit {
  readonly booking = input.required<Booking>();
  /** Send the email as soon as the screen opens (after a new booking). */
  readonly autoSend = input(false);

  private readonly qrCodes = inject(QRCodeService);
  private readonly email = inject(EmailService);
  private readonly toast = inject(ToastService);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly qr = signal('');
  protected readonly details = signal<[string, string][]>([]);
  protected readonly previewHtml = signal<SafeHtml | null>(null);

  async ngOnInit(): Promise<void> {
    this.details.set(this.email.bookingDetails(this.booking()));
    this.qr.set(await this.qrCodes.dataUrl(this.booking()));
    if (this.autoSend() && this.booking().customerEmail) this.send();
  }

  /** A finished or cancelled booking has nothing left to show at the gate. */
  protected isLive(): boolean {
    return !['CANCELLED', 'CHECKED_OUT'].includes(this.booking().status);
  }

  protected send(): void {
    this.email
      .send(this.message())
      .subscribe((sent) =>
        this.toast.success(`Confirmation email sent to ${sent.to} (simulated).`),
      );
  }

  protected preview(): void {
    // All user-entered values are escaped by EmailService and the frame is sandboxed.
    this.previewHtml.set(
      this.previewHtml() ? null : this.sanitizer.bypassSecurityTrustHtml(this.message().html),
    );
  }

  private message(): EmailMessage {
    return this.email.bookingEmail(this.booking(), this.qr());
  }
}
