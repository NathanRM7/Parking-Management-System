/** Domain models. Shapes mirror the request/response bodies expected from the future REST API. */

export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'TECHNICIAN' | 'CUSTOMER';
export type ActiveStatus = 'ACTIVE' | 'INACTIVE';
export type VehicleType = 'BIKE' | 'CAR';
export type SlotAvailability = 'AVAILABLE' | 'RESERVED' | 'OCCUPIED' | 'MAINTENANCE';
/** What the grid shows for a slot: derived from slot state plus bookings. */
export type SlotDisplayStatus = SlotAvailability | 'INACTIVE';
export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'CANCELLED';
export type PermissionAction = 'view' | 'add' | 'edit' | 'delete' | 'approve' | 'export';

export const PERMISSION_ACTIONS: readonly PermissionAction[] = [
  'view',
  'add',
  'edit',
  'delete',
  'approve',
  'export',
];

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  TECHNICIAN: 'Technician / Employee',
  CUSTOMER: 'Customer',
};

export interface Entity {
  id: string;
}

export interface Tenant extends Entity {
  name: string;
  code: string;
  address: string;
  contactPerson: string;
  contactPersonEmail: string;
  contactPersonPhone: string;
  email: string;
  contactNumber: string;
  status: ActiveStatus;
}

export interface SubTenant extends Entity {
  tenantId: string;
  name: string;
  address: string;
  contactPerson: string;
  contactPersonEmail: string;
  contactPersonPhone: string;
  email: string;
  phone: string;
  division: string;
  status: ActiveStatus;
}

export interface ParkingLocation extends Entity {
  tenantId: string;
  subTenantId: string | null;
  name: string;
  address: string;
  contactPerson: string;
  email: string;
  phone: string;
  totalCapacity: number;
  /** Customer bookings stay PENDING until a user with "approve" confirms them. */
  requiresApproval: boolean;
  status: ActiveStatus;
}

export interface ParkingSlot extends Entity {
  locationId: string;
  slotNumber: string;
  type: VehicleType;
  floor: string;
  status: ActiveStatus;
  availability: SlotAvailability;
}

export interface GridSlot {
  slot: ParkingSlot;
  status: SlotDisplayStatus;
  booking: Booking | null;
}

export interface User extends Entity {
  name: string;
  username: string;
  /** Mock authentication only. A real API never returns this. */
  password: string;
  email: string;
  phone: string;
  role: Role;
  tenantId: string | null;
  status: ActiveStatus;
}

export type SessionUser = Omit<User, 'password'>;

export interface Employee extends Entity {
  userId: string;
  employeeCode: string;
  designation: string;
  locationIds: string[];
}

export interface Customer extends Entity {
  userId: string;
  vehicleNumber: string;
  address: string;
  locationIds: string[];
}

export interface AppModule extends Entity {
  key: string;
  name: string;
  section: string;
  icon: string;
  path: string;
  description: string;
  roles: Role[];
  actions: PermissionAction[];
  sortOrder: number;
  isActive: boolean;
  /** Core modules cannot be deleted or deactivated, so nobody can be locked out. */
  isCore: boolean;
}

export interface PermissionGrant extends Entity {
  userId: string;
  moduleId: string;
  actions: PermissionAction[];
  grantedBy: string;
}

export interface Booking extends Entity {
  /** Random secret embedded in the QR code next to the booking ID. */
  reference: string;
  locationId: string;
  slotId: string;
  vehicleType: VehicleType;
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  vehicleNumber: string;
  entryAt: string;
  expectedExitAt: string;
  durationHours: number;
  amount: number;
  status: BookingStatus;
  actualEntryAt: string | null;
  actualExitAt: string | null;
  createdBy: string;
  createdAt: string;
}

export interface PricingSlab extends Entity {
  durationHours: number;
  amount: number;
  isActive: boolean;
}

export interface PriceQuote {
  requestedHours: number;
  slabHours: number;
  amount: number;
}

export interface CreateBookingRequest {
  locationId: string;
  slotId: string;
  vehicleType: VehicleType;
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  vehicleNumber: string;
  entryAt: string;
  durationHours: number;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: SessionUser;
}

export interface TimeWindow {
  start: Date;
  end: Date;
}

export interface CollectionMap {
  users: User;
  tenants: Tenant;
  subTenants: SubTenant;
  locations: ParkingLocation;
  slots: ParkingSlot;
  modules: AppModule;
  permissions: PermissionGrant;
  bookings: Booking;
  pricing: PricingSlab;
  employees: Employee;
  customers: Customer;
}

export type CollectionName = keyof CollectionMap;
