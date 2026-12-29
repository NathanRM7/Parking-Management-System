# Smart Parking Management System

Angular 22 single page application for multi-tenant parking operations. This phase is
frontend only: data comes from JSON files and is kept in the browser's `localStorage`.

## Run

```bash
npm install
npm start                      # http://localhost:4200
npm test -- --watch=false      # business rule tests
npm run build                  # production build in dist/
```

## Demo accounts

| Role        | Username     | Password       | Tenant             |
| ----------- | ------------ | -------------- | ------------------ |
| Super Admin | `superadmin` | `Super@123`    | All                |
| Admin       | `admin`      | `Admin@123`    | Metro Mall Group   |
| Technician  | `tech`       | `Tech@123`     | Metro Mall Group   |
| Customer    | `customer`   | `Customer@123` | Metro Mall Group   |

`admin2`, `tech2` and `customer2` also exist, with the same password as their role.

Sample booking times are set relative to the moment the data is first loaded. If they look
stale, use **profile menu → Reset demo data**.

## Architecture

```
Component  →  Feature service  →  DataStore (signals)  →  DataProvider
                (business rules)                           ├─ MockDataProvider  (JSON + localStorage)
                                                           └─ HttpDataProvider  (REST)
```

```
src/
  environments/            apiBaseUrl, useMockData
  app/
    core/
      auth/                login, AuthService, mock and HTTP auth gateways
      data/                DataProvider, its two implementations, DataStore
      guards/              session, permission and role-based layout guards
      interceptors/        bearer token and error handling
      models/              typed domain model and request/response shapes
      services/            one service per module
      utils/
    shared/
      components/          data table, form, modal, dropdown, parking grid, charts, …
      dialogs/             confirmation dialog
      directives/          *appCan
      pipes/
    features/
      super-admin/         dashboard, tenants, sub-tenants, locations, admins, modules, permissions
      admin/               dashboard, slots, grid, bookings, pricing, users
      employee/            dashboard, QR scanner, check-in, check-out
      customer/            dashboard, search, booking, history
    layouts/               auth, admin (staff) and customer layouts
    mock-data/             one JSON file per collection
```

Each component keeps its class, template and styles in separate `.ts`, `.html` and `.scss`
files. `src/styles.scss` holds only the theme and classes shared by several components.

Components hold view state only. Rules such as double-booking prevention, check-in
validation and pricing live in `core/services`.

## Permissions

- A **module** (`modules.json`) is a screen: route, icon, the roles it can be given to and
  the permission types it supports. The sidebar is built from these; no component
  hardcodes menu items.
- A **grant** (`role-permissions.json`) gives one user a set of actions on one module.
- Super Admin assigns modules to Admins. Admins assign to their tenant's technicians and
  customers.
- A technician or customer never keeps more than their tenant's admins hold. Modules that
  admins cannot be given at all (the customer booking screens) are the exception.
- A new user starts with no modules until someone assigns them.
- A module added at runtime appears in menus with a placeholder page. To build its screen,
  add a route in `app.routes.ts` and set the module's `path`.

## Rules worth knowing

| Area       | Behaviour |
| ---------- | --------- |
| Pricing    | Smallest active slab covering the duration (`PricingService.quote`). Maximum duration is the largest slab. Slabs are shared by all tenants. |
| Overlap    | A slot cannot hold two pending, confirmed or checked-in bookings for overlapping times. |
| Grid "now" | A slot shows Reserved if a booking falls within the next hour. |
| Approval   | If a location requires it, customer bookings stay Pending until approved. |
| Check-in   | From 60 minutes before entry until the expected exit, and only into a free slot. |
| Overstay   | The slot stays Occupied until check-out. No extra charge is calculated. |
| QR code    | Holds the booking ID and a random reference. Staff may also type the booking ID. |

## Connecting the backend

1. Set `useMockData: false` and `apiBaseUrl` in `src/environments/`.
2. The API needs `POST /auth/login` returning `{ token, user }`, and
   `GET`, `POST`, `PATCH /{id}`, `DELETE /{id}` for: `users`, `tenants`, `sub-tenants`,
   `parking-locations`, `parking-slots`, `modules`, `permissions`, `bookings`,
   `pricing-slabs`, `employees`, `customers`.
3. Replace `EmailService.send` with a call to the mail endpoint.

Components do not change, but the server must take over everything the browser only
simulates today:

- **Security:** password hashing, real JWTs, and authorisation and tenant filtering on every
  request. Browser-side guards only control what is shown.
- **Integrity:** double-booking, check-in and check-out, price calculation and ID
  generation must run inside database transactions. Check-in currently updates the booking
  and the slot as two calls, so it needs a dedicated endpoint.
- **Scale:** every collection is loaded at sign-in and paged in the browser. Add server
  paging and filtering as data grows.

## Notes

- The camera scanner needs `localhost` or HTTPS. Uploading a QR image or typing the ID
  works everywhere.
- Mock data lives in one browser, so a booking made on a phone is not visible on a gate
  computer until there is a backend.
