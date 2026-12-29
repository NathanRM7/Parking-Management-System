import { Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { QRCodeService } from '../../../core/services/qr-code.service';
import { EmptyState, PageHeader } from '../../../shared/components/basics';
import { Icon } from '../../../shared/components/icon';
import { BookingVerification } from '../gate/booking-verification';

const SCAN_INTERVAL_MS = 250;

@Component({
  selector: 'app-qr-scanner',
  imports: [PageHeader, Icon, BookingVerification, EmptyState],
  templateUrl: './qr-scanner.html',
  styleUrl: './qr-scanner.scss',
})
export class QrScanner {
  private readonly qrCodes = inject(QRCodeService);
  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');

  protected readonly scanning = signal(false);
  protected readonly starting = signal(false);
  protected readonly error = signal('');
  protected readonly bookingId = signal('');

  private readonly canvas = document.createElement('canvas');
  private stream: MediaStream | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.stop();
    });
  }

  protected lookup(text: string): void {
    if (!text.trim()) return;
    try {
      this.bookingId.set(this.qrCodes.resolve(text).id);
      this.error.set('');
    } catch (error) {
      this.bookingId.set('');
      this.error.set((error as Error).message);
    }
  }

  protected async start(): Promise<void> {
    this.error.set('');
    if (!navigator.mediaDevices?.getUserMedia) {
      this.error.set('This browser cannot use the camera here. Enter the Booking ID instead.');
      return;
    }
    this.starting.set(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      if (this.destroyed) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      const video = this.video().nativeElement;
      video.srcObject = stream;
      await video.play();
      this.scanning.set(true);
      await this.tick();
    } catch {
      this.stop();
      this.error.set('Camera unavailable or permission denied. Enter the Booking ID instead.');
    } finally {
      this.starting.set(false);
    }
  }

  protected stop(): void {
    clearTimeout(this.timer);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.scanning.set(false);
  }

  protected async scanFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const image = await createImageBitmap(file);
      const text = await this.decode(image, image.width, image.height);
      if (text) this.lookup(text);
      else this.error.set('No QR code found in that image.');
    } catch {
      this.error.set('That file could not be read as an image.');
    }
  }

  private async tick(): Promise<void> {
    if (!this.stream) return;
    const video = this.video().nativeElement;
    const text = video.videoWidth
      ? await this.decode(video, video.videoWidth, video.videoHeight)
      : null;
    if (!this.stream) return;
    if (text) {
      this.stop();
      this.lookup(text);
      return;
    }
    this.timer = setTimeout(() => void this.tick(), SCAN_INTERVAL_MS);
  }

  private async decode(
    source: CanvasImageSource,
    width: number,
    height: number,
  ): Promise<string | null> {
    const { default: jsQR } = await import('jsqr');
    this.canvas.width = width;
    this.canvas.height = height;
    const context = this.canvas.getContext('2d', { willReadFrequently: true })!;
    context.drawImage(source, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height);
    return jsQR(pixels.data, width, height)?.data || null;
  }
}
