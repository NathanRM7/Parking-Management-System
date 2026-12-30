import { Type } from '@angular/core';
import { Route, Routes } from '@angular/router';
import {
  authGuard,
  guestGuard,
  homeRedirectGuard,
  permissionGuard,
  roleMatch,
} from './core/guards/auth.guards';
import { ScreenData, screenData } from './core/data/screen-data';
import { PermissionAction } from './core/models';

type Loader = () => Promise<Type<unknown>>;

/** A lazy screen protected by a module permission, with the data it reads. */
const page = (
  path: string,
  module: string,
  load: ScreenData[],
  loadComponent: Loader,
  action: PermissionAction = 'view',
): Route => ({
  path,
  loadComponent,
  data: { module, action, load },
  canActivate: [permissionGuard],
  resolve: { loaded: screenData },
});

/** Bookings, their slots and the locations the user works with. */
const BOOKINGS: ScreenData[] = ['bookings', 'slots', 'locations', 'assignment'];
/** Also whether each location's tenant and sub-tenant are active. */
const BOOKABLE: ScreenData[] = [...BOOKINGS, 'tenants', 'subTenants'];
const BOOKING_FORM: ScreenData[] = [...BOOKABLE, 'pricing', 'customers', 'users'];

const bookingScreen: Loader = () =>
  import('./features/customer/booking/booking-screen').then((m) => m.BookingScreen);

const screens: Routes = [
  { path: '', pathMatch: 'full', canActivate: [homeRedirectGuard], children: [] },

  // Super Admin
  page(
    'super-admin/dashboard',
    'sa-dashboard',
    ['tenants', 'subTenants', 'locations', 'slots', 'users'],
    () =>
      import('./features/super-admin/dashboard/super-admin-dashboard').then(
        (m) => m.SuperAdminDashboard,
      ),
  ),
  page('super-admin/tenants', 'tenants', ['tenants', 'subTenants', 'locations', 'users'], () =>
    import('./features/super-admin/tenant-management/tenant-list').then((m) => m.TenantList),
  ),
  page('super-admin/sub-tenants', 'sub-tenants', ['subTenants', 'tenants', 'locations'], () =>
    import('./features/super-admin/sub-tenant-management/sub-tenant-list').then(
      (m) => m.SubTenantList,
    ),
  ),
  page('super-admin/admins', 'admin-users', ['users', 'tenants', 'permissions'], () =>
    import('./features/super-admin/admin-user-management/admin-user-list').then(
      (m) => m.AdminUserList,
    ),
  ),
  page('super-admin/modules', 'modules', ['modules', 'permissions'], () =>
    import('./features/super-admin/module-management/module-list').then((m) => m.ModuleList),
  ),
  page('permissions', 'permissions', ['users', 'modules', 'permissions'], () =>
    import('./features/super-admin/permission-management/permission-matrix').then(
      (m) => m.PermissionMatrix,
    ),
  ),
  page(
    'locations',
    'locations',
    ['locations', 'tenants', 'subTenants', 'slots', 'bookings', 'employees', 'customers'],
    () =>
      import('./features/super-admin/parking-location-management/location-list').then(
        (m) => m.LocationList,
      ),
  ),

  // Admin and operations
  page('admin/dashboard', 'admin-dashboard', BOOKINGS, () =>
    import('./features/admin/dashboard/admin-dashboard').then((m) => m.AdminDashboard),
  ),
  page(
    'admin/users',
    'users',
    ['users', 'employees', 'customers', 'locations', 'tenants', 'permissions'],
    () => import('./features/admin/user-management/user-management').then((m) => m.UserManagement),
  ),
  page('admin/slots', 'parking-slots', BOOKINGS, () =>
    import('./features/admin/parking-slots/slot-list').then((m) => m.SlotList),
  ),
  page('admin/grid', 'parking-grid', BOOKINGS, () =>
    import('./features/admin/parking-grid/grid-page').then((m) => m.GridPage),
  ),
  page('admin/bookings', 'bookings', BOOKINGS, () =>
    import('./features/admin/booking-management/booking-list').then((m) => m.BookingList),
  ),
  page('admin/bookings/new', 'bookings', BOOKING_FORM, bookingScreen, 'add'),
  page('pricing', 'pricing', ['pricing'], () =>
    import('./features/admin/pricing-management/pricing-list').then((m) => m.PricingList),
  ),

  // Technician / Employee
  page('employee/dashboard', 'employee-dashboard', BOOKINGS, () =>
    import('./features/employee/dashboard/employee-dashboard').then((m) => m.EmployeeDashboard),
  ),
  page('employee/scanner', 'qr-scanner', BOOKINGS, () =>
    import('./features/employee/qr-scanner/qr-scanner').then((m) => m.QrScanner),
  ),
  page('employee/check-in', 'check-in', BOOKINGS, () =>
    import('./features/employee/check-in/check-in').then((m) => m.CheckIn),
  ),
  page('employee/check-out', 'check-out', BOOKINGS, () =>
    import('./features/employee/check-out/check-out').then((m) => m.CheckOut),
  ),

  // Customer
  page('customer/dashboard', 'customer-dashboard', BOOKABLE, () =>
    import('./features/customer/dashboard/customer-dashboard').then((m) => m.CustomerDashboard),
  ),
  page('customer/search', 'parking-search', [...BOOKABLE, 'pricing'], () =>
    import('./features/customer/parking-search/parking-search').then((m) => m.ParkingSearch),
  ),
  page('customer/book', 'booking', BOOKING_FORM, bookingScreen),
  page('customer/history', 'booking-history', BOOKINGS, () =>
    import('./features/customer/booking-history/booking-history').then((m) => m.BookingHistory),
  ),

  {
    path: 'm/:moduleKey',
    canActivate: [permissionGuard],
    data: { load: ['modules'] },
    resolve: { loaded: screenData },
    loadComponent: () => import('./shared/components/system-pages').then((m) => m.CustomModulePage),
  },
  {
    path: 'no-access',
    loadComponent: () => import('./shared/components/system-pages').then((m) => m.NoAccessPage),
  },
  { path: '**', redirectTo: '' },
];

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./layouts/auth-layout/auth-layout').then((m) => m.AuthLayout),
    children: [{ path: '', loadComponent: () => import('./core/auth/login').then((m) => m.Login) }],
  },
  {
    path: '',
    canMatch: [roleMatch('CUSTOMER')],
    canActivate: [authGuard],
    loadComponent: () =>
      import('./layouts/customer-layout/customer-layout').then((m) => m.CustomerLayout),
    children: screens,
  },
  {
    path: '',
    canMatch: [roleMatch('SUPER_ADMIN', 'ADMIN', 'TECHNICIAN')],
    canActivate: [authGuard],
    loadComponent: () => import('./layouts/admin-layout/admin-layout').then((m) => m.AdminLayout),
    children: screens,
  },
  { path: '**', redirectTo: 'login' },
];
