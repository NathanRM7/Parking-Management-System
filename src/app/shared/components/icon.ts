import { Component, ElementRef, effect, inject, input } from '@angular/core';
import {
  Ban,
  Bike,
  Blocks,
  Box,
  Building2,
  CalendarCheck,
  CalendarPlus,
  Camera,
  CameraOff,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clock,
  Download,
  Eye,
  Grid3x3,
  History,
  IconNode,
  Inbox,
  IndianRupee,
  Info,
  KeyRound,
  LayoutDashboard,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Network,
  Pencil,
  Plus,
  Power,
  Printer,
  QrCode,
  RotateCcw,
  ScanLine,
  Search,
  Settings2,
  ShieldCheck,
  SquareParking,
  Trash2,
  Upload,
  Users,
  Wrench,
  X,
  createElement,
} from 'lucide';

const ICONS: Record<string, IconNode> = {
  ban: Ban,
  bike: Bike,
  blocks: Blocks,
  box: Box,
  'building-2': Building2,
  'calendar-check': CalendarCheck,
  'calendar-plus': CalendarPlus,
  camera: Camera,
  'camera-off': CameraOff,
  car: Car,
  check: Check,
  'chevron-down': ChevronDown,
  'chevron-left': ChevronLeft,
  'chevron-right': ChevronRight,
  'circle-alert': CircleAlert,
  'circle-check': CircleCheck,
  clock: Clock,
  download: Download,
  eye: Eye,
  'grid-3x3': Grid3x3,
  history: History,
  inbox: Inbox,
  'indian-rupee': IndianRupee,
  info: Info,
  'key-round': KeyRound,
  'layout-dashboard': LayoutDashboard,
  'log-in': LogIn,
  'log-out': LogOut,
  mail: Mail,
  'map-pin': MapPin,
  menu: Menu,
  network: Network,
  pencil: Pencil,
  plus: Plus,
  power: Power,
  printer: Printer,
  'qr-code': QrCode,
  'rotate-ccw': RotateCcw,
  'scan-line': ScanLine,
  search: Search,
  'settings-2': Settings2,
  'shield-check': ShieldCheck,
  'square-parking': SquareParking,
  'trash-2': Trash2,
  upload: Upload,
  users: Users,
  wrench: Wrench,
  x: X,
};

export const ICON_NAMES = Object.keys(ICONS);

/** Lucide icon. Only the icons listed above are bundled. */
@Component({
  selector: 'app-icon',
  template: '',
  styles: ':host { display: inline-flex; flex: none; vertical-align: -0.15em; }',
  host: { 'aria-hidden': 'true' },
})
export class Icon {
  readonly name = input.required<string>();
  readonly size = input(18);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    effect(() => {
      const svg = createElement(ICONS[this.name()] ?? Box, {
        width: this.size(),
        height: this.size(),
      });
      this.host.nativeElement.replaceChildren(svg);
    });
  }
}
