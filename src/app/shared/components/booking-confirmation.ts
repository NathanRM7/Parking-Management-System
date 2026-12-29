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
  template: `
    <div class="confirmation">
      <div class="qr-panel">
        @if (qr()) {
          <img
            [src]="qr()"
            width="220"
            height="220"
            [alt]="'QR code for booking ' + booking().id"
          />
        } @else {
          <div class="spinner-border text-primary" role="status"></div>
        }
        <code>{{ booking().id }}</code>
        <app-status-badge [value]="booking().status" />
      </div>
      <dl class="details">
        @for (row of details(); track row[0]) {
          <dt>{{ row[0] }}</dt>
          <dd>{{ row[1] }}</dd>
        }
      </dl>
    </div>

    <div class="form-actions">
      @if (qr() && isLive()) {
        <a class="btn btn-outline-secondary" [href]="qr()" [download]="booking().id + '.png'">
          <app-icon name="download" [size]="16" /> Download QR
        </a>
        <button type="button" class="btn btn-outline-secondary" (click)="preview()">
          <app-icon name="eye" [size]="16" /> {{ previewHtml() ? 'Hide' : 'Preview' }} email
        </button>
        <button
          type="button"
          class="btn btn-outline-primary"
          [disabled]="!booking().customerEmail"
          (click)="send()"
        >
          <app-icon name="mail" [size]="16" /> Send email
        </button>
      }
      <ng-content />
    </div>

    @if (previewHtml(); as html) {
      <iframe class="email-preview" title="Email preview" sandbox="" [srcdoc]="html"></iframe>
    }
  `,
  styles: ':host { display: block; }',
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
