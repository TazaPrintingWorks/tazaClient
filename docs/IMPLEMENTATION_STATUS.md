# Taza Operations implementation status

## Connected workflows

- Responsive English/Amharic sign-in page connected to the API's login, refresh,
  and logout routes. Access tokens stay in memory; refresh uses the API's
  HttpOnly cookie.
- Session restore, protected routes, permission-based navigation, role-aware
  financial display, and access-denied states.
- API-backed client directory with search, client-type filters, server-side pagination, creation, and detail/history pages.
- Authorized client profile editing with normalized phone/TIN duplicate checks and audit-log entries.
- Supplied Taza logo used in the sign-in branding, workspace navigation, and browser tab icon.
- API-backed order list/filter, detail/timeline, and create pages.
- Permission-controlled staff directory, account creation/editing, role-to-floor assignment, soft deactivation, and audited access changes for System Administrators and First Managers.
- Desktop workspace navigation and four-item mobile floor navigation for
  production tickets, floor inventory, output logging, and alerts.
- Local server startup now creates `server/.env` with unique local JWT secrets
  when the file is absent. It does not create MySQL credentials or an account.

## Routes

The client uses the database permission keys returned at sign-in. A route is
not shown in navigation unless the current user has its permission.

| Route | Current behavior |
|---|---|
| `/login` | Working API-backed sign-in |
| `/dashboard` | API-backed role-scoped KPIs, production-stage counts, and permission-filtered order attention queue |
| `/orders` | API-backed list and status filter |
| `/orders/new` | API-backed order intake |
| `/orders/:id` | API-backed details and status timeline |
| `/clients` | API-backed directory, search, type filter, pagination, and creation |
| `/clients/:id` | API-backed profile, recent orders, and permission-protected profile editing |
| `/design-queue` | API-backed design and approval queue, with private proof preview/download and order detail actions |
| `/floor-tickets` | API-backed floor-scoped ticket queue; tickets open to assignment and detail actions |
| `/floor-tickets/:ticketId` | Ticket assignment, start/pause/resume/complete, private sample photo upload, and append-only output logging |
| `/inventory` | Live stock balances, low-stock indicators, item/location setup, receipts, transfers, damage/count approvals, ledger history, and mass-ticket material requirements/reservations |
| `/floor-inventory` | Floor-scoped balances, transfer sending/receipt, damage reports, and physical stock counts |
| `/billing` | Invoice issuance, payment collection, cheque tracking, receivable aging, credit authorization, and signed partial delivery |
| `/reports` | Date-filtered operational reports and permission-gated financial summaries with CSV export |
| `/audit-log` | Permission-protected, searchable audit history with cursor pagination |
| `/settings` | API-backed language/calendar preferences, notification categories, Telegram link and browser push controls |
| `/output-logger` | Queue of in-progress tickets linking directly to their output form |
| `/alerts` | Persistent notification history, unread state, and mark-as-read controls |
| Unknown paths | Not found |

The dashboard now selects a distinct API scope and page composition for each of the nine roles. First Manager receives the executive view; Second Manager receives the operations queue; Designer receives assigned design work; Accountant receives permitted finance queues; floor leads receive their floor queue; operators receive only their assigned tickets; System Administrator receives account-health information. Designers and floor staff do not receive financial aggregates. Profile editing and Settings are connected for all roles. Persistent in-app notifications, role/floor recipient selection, SSE unread counters, Telegram linking, browser push subscriptions, and personal notification preferences are implemented. Telegram and browser push still require the optional server-side credentials and public HTTPS configuration described in the Milestone 12 guide.

## Local API setup

Run the API from `server/` using `npm run dev`. On first run, it creates
`server/.env` using fresh JWT secrets. Set `DATABASE_URL` in that file to the
real MySQL connection details, then apply the checked-in migration and seed an
initial administrator as described in [the server setup guide](../../server/README.md).
The MySQL username/password and database schema are separate values; use an
existing MySQL account and a schema that exists locally. Database-backed
sign-in cannot work until MySQL is configured, migrated, and seeded with an
account. The default seed creates only the System Administrator; bootstrap a
separate `FIRST_MANAGER` account with the server guide's `INITIAL_MANAGER_*`
variables to access order and client operations.

## Validation

The checks listed below were recorded in the supplied project snapshot before
Development Milestone 01. They are baseline history, not a claim that the new
Milestone 01 code has completed a full npm build in this editing environment.
- Client `npm run typecheck` — passed.
- Client `npm run build` — passed.
- Server `npm run typecheck` and `npm run build` — passed.
- Server `npm test` — 16 tests passed.
- Prisma schema validation — passed with a temporary local-format
  `DATABASE_URL`; no database connection or migration was attempted.
- Server `npm run dev` — auto-created ignored local environment with fresh
  JWT secrets and started; `GET /health` returned `{ "ok": true }`.
- Browser smoke check — sign-in page rendered, Amharic switch changed copy,
  and visiting a protected order route without a session redirected to login.

The auto-generated `server/.env` may contain example MySQL connection values
until you replace them with your actual credentials. The connection string's
username and password must be valid MySQL credentials; `taza_operations` is
the schema name, not a MySQL login. Do not commit this file.

## Development milestone 01 — Live dashboard

- Added `GET /api/dashboard/summary`, protected by `dashboard:read`.
- Added manager/accountant/design/floor/admin scopes for aggregate queries.
- Restricted designers to assigned orders and floor roles to their floor's order category.
- Returned attention item names only when `orders:read` is present.
- The endpoint returns no financial values; Addis Ababa local-day boundaries are used for the Due Today KPI.
- Added the live dashboard UI, production-stage bars, retry/loading/error states, and English/Amharic copy.
- Added unit tests for dashboard scoping and Addis business-day calculations.

The milestone source files are included in the accompanying project package. The full npm build/test suite must be run on a machine with the package dependencies installed.


## Development milestone 02 — Client directory and profile completion

- Added `PUT /api/clients/:id` with partial updates and server-side validation.
- Added `clients:update` permission for the first manager, second manager, and accountant roles.
- Preserved unique normalized phone/TIN values and return `409 CLIENT_DUPLICATE` when another client already owns an identifier.
- Added the separate `clients:credit_limit:write` check for any credit-limit update.
- Added immutable `CLIENT_UPDATED` audit entries with before/after values for changed fields.
- Added server-side client-type filtering and connected it to the directory page.
- Added 20-record pagination controls and bilingual UI labels.
- Added the supplied Taza mark and wordmark in the signed-in shell, sign-in page, and favicon.
- Added schema validation tests for partial updates, field clearing, empty updates, invalid email values, and type changes.

### Validation performed for milestone 02

- TypeScript syntax transpilation: 43 `.ts` / `.tsx` source and test files checked with zero syntax errors.
- Full server/client typecheck, Vitest execution, and Vite production build were not completed in this environment because package installation did not finish. Run those commands locally after `npm install`.
- No new database tables or columns were added. Run `npm run db:seed` after updating the server source so the new `clients:update` role grants are inserted into the existing `role_permissions` table.

## Development milestone 03 — CRM and order intake increment

- Extended each new print line with validated width, height, dimension unit, and substrate fields.
- Added the S–3XL garment size matrix; the UI derives the piece total and the API verifies it against the line quantity.
- Added mixed print/garment line support for multi-item orders and display of saved specifications on order details.
- Persisted specifications in the existing nullable `OrderLine.specification` JSON column; no database migration is required.
- VAT and withholding remain manually entered and are not calculated.

### Remaining milestone 03 work

- Linked printing/garment jobs were added with the Milestone 04 order workbench increment; duplicate-to-draft is still pending.
- Richer order search/filtering and bilingual quotation/PDF output are still pending.
- Client statements remain unavailable until invoice and payment records exist; no billing totals are fabricated.

### Validation for this increment

- Server order-schema tests cover print dimensions, garment size totals, item/specification consistency, and mixed-category orders.
- The client production build and server typecheck/build passed; all 50 server tests passed after the Milestone 04 increment.
- Prisma schema validation passed. The order-links migration was applied and `prisma migrate status` reports the database schema is up to date.
- API `/health` and `/ready` endpoints both returned HTTP 200 after migration; application sign-in and seeded-account behavior were not exercised.

## Development milestone 04 — Order lifecycle and order detail

- Added a server-enforced order action endpoint; the client never submits a destination status.
- Added role/permission checks for quotation, deposit request, design queueing, designer assignment, design start, hold, resume, and cancellation.
- Added the BEFORE_PRODUCTION deposit blocker at the mass-production boundary; material, proof, design/sample approval, ticket, output, billing, and delivery dependencies remain blocked until their source records exist.
- Added a database row lock around each workflow action to serialize concurrent transitions.
- Added append-only status-history and audit events for each accepted action.
- Added canonical, symmetric Printing/Garment order links with same-client/category validation, manager-only API access, paired timeline entries, and paired audit records.
- Added the `order_links` migration; apply it with `npm run db:deploy` before using department links.
- Order detail now shows the documented lifecycle, assigned designer, linked work, visible dependency blockers, available actions, and a confirmation form for notes/assignment.
- At the Milestone 04 increment, later stages were blocked until supporting records existed; Milestone 05 now connects proof uploads and design approval.
- Fixed the reported unused `workspaceRoutes` import in `WorkspacePages.tsx`.

## Development milestone 05 — Design files and client approval

- Added private streamed uploads for JPG/PNG/PDF proofs and approval evidence (50 MB maximum) and AI/PSD/CDR source files (200 MB maximum), with content-signature checks, SHA-256 metadata, and WebP previews.
- Added immutable, per-order file versions, authenticated original/thumbnail endpoints, and designer assignment checks; file storage is not statically served.
- Added client design-approval requests with logged communication channel, pending/decision history, evidence attachments, 72-hour stalled flags, and atomic status/audit updates.
- Approved proof versions are locked; a requested change or rejection increments the design revision count and requires a newer proof version before resubmission.
- Added a bilingual design queue, private proof gallery/download, upload controls, approval decision form, and revision history to order details.
- Added a Second Manager-only sample-stage skip action with a mandatory audit justification. Sample ticket/proof generation remains for the production milestone.
- Added `approvals:record` for managers and designers. Apply the additive `20261217000000_design_files_approvals` migration and rerun `npm run db:seed` to persist that permission grant.

### Validation for milestone 05

- Server: all 58 tests passed; typecheck and production build passed.
- Client: typecheck and production build passed.
- Prisma schema validation passed and the Prisma client was regenerated.
- The M05 migration was not applied to a database in this work session. Confirm `DATABASE_URL` targets the intended local development database, then run `npm run db:deploy` and `npm run db:seed` from `server/`. The API/database integration path should be smoke-tested after that migration is applied.

### Remaining Milestone 04 dependencies

- Material reservation, billing, and delivery records remain for later milestones; the workflow keeps mass tickets from starting until the inventory module can confirm reservations.

## Development milestone 06 — Floor production and output

- Added `ProductionTicket` and append-only `ProductionOutput` records with an additive Prisma migration.
- Added manager workflow actions that generate one sample ticket per order line after design approval, request sample approval only after every current-revision ticket is complete with a photo, and prepare mass tickets only after sample approval and the configured deposit gate.
- Mass tickets are intentionally created in `WAITING_MATERIALS`; they cannot be assigned, started, or output-logged until Milestone 07 implements verifiable material reservations.
- Added floor-scoped ticket listing/detail, active-worker assignment, required pause explanations, controlled start/resume/completion, and output bounds checked under row locks.
- Added JPG/PNG-only sample-photo uploads with content-signature validation, private authenticated delivery, and completion gates.
- Added good/scrap output recording, garment size breakdown validation against each order line, and audit entries for ticket actions, assignments, photos, and output.
- Added bilingual responsive floor-ticket detail and output logger pages. Floor endpoints return operational line/ticket values only; no order totals, payment status, or prices are selected.
- Added the additive `20261218000000_floor_production` migration. It has not been applied to a database in this work session.

### Validation for milestone 06 increment

- Server Prisma generation and schema validation passed.
- Server TypeScript typecheck passed; 67 tests passed across 15 files.
- Client production build passed.
- Database migration, API/database integration, and browser sign-in smoke tests were not run because they require a verified MySQL connection and credentials. Confirm the target database, then run `npm run db:deploy` from `server/`.

## Development milestone 07 — Inventory and material control

- Added inventory items and store/floor locations with scoped balance views and configurable reorder levels.
- Added locked on-hand/reserved balances and an append-only movement ledger for receipts, reservations, issues, transfers, damage holds/write-offs, and count adjustments.
- Added transfer dispatch with receiver acceptance/rejection; dispatched stock leaves the source immediately and is restored if rejected.
- Added floor damage reports with stock held from allocation while pending; only first/second managers can approve or reject damage and count adjustments.
- Added physical stock counts with snapshot/stale-count protection and a guard against reconciling below reserved quantities.
- Added manually configured material requirements per mass-production ticket because current order data has no product-to-material BOM mapping. Reservations must exactly cover requirements before a ticket leaves `WAITING_MATERIALS`; all material must be issued before the production start action succeeds.
- Added inventory manager and floor pages with bilingual forms, request workflows, stock alerts, movement history, and the persisted desktop sidebar collapse/expand control.
- Added permission grants `inventory:manage`, `inventory:approve`, and `inventory:workflow:manage`. Run `npm run db:seed` after migrations to persist them.
- Added the additive `20261219000000_inventory_materials` migration. It has not been applied to a database. Do not deploy until the MySQL authentication issue is resolved and the target database is confirmed.

### Validation for milestone 07 increment

- Prisma schema validation passed.
- Client typecheck and production build passed.
- Server typecheck and production build passed; all 70 tests passed across 16 files.
- Prisma client generation was blocked when Windows could not replace the query-engine DLL in use by active workspace API processes. The generated type declarations were current enough for server typecheck; rerun `npm run db:generate` after stopping the API processes.
- Database migration, API/database integration, and authenticated browser workflows remain unverified because they require a verified MySQL connection. Apply the migration and rerun seed only after confirming the destination database.

## Development milestone 08 — Billing, cheques, credit, and delivery

- Added append-only deposit/final invoices and payment entries. Deposit invoice
  amounts are entered per order; final invoices are calculated only after every
  mass-production ticket is complete, and invoice totals cannot exceed the
  order total.
- Added cash, bank-transfer, and cheque collection. Cheques follow a
  received/deposited/cleared-or-bounced event sequence; a bounce creates a
  linked immutable reversal and reopens the collectible balance.
- Added manager-only order credit authorizations with expiry, reason, per-order
  due checks, client credit-limit enforcement across concurrently authorized
  orders, and audit records. Expired authorizations no longer satisfy gates.
- Connected deposit workflow gates to the actual deposit-invoice balance and
  valid authorization rather than requiring full-order payment status. Orders
  with on-delivery terms do not require a deposit.
- Added receivable aging and a bilingual Billing page for invoices, collections,
  cheque actions, credit authorizations, and dispatch readiness. Existing
  order-financial permission boundaries are preserved.
- Added partial delivery drafts bounded by completed good production output,
  private in-database signature capture with PNG validation and SHA-256
  integrity metadata, bilingual print/save-to-PDF delivery notes, draft
  cancellation, and closure only after all produced good quantities are
  delivered. Invoice collections remain available after closure.
- Added the additive `20261220000000_billing_delivery` migration and billing
  permissions. Run `npm run db:seed` after migrations to persist permission
  grants.
- The sidebar toggle is a hamburger `Menu` control with its saved collapsed
  state retained.

### Validation for milestone 08 increment

- Prisma schema validation and client production build passed.
- Server typecheck/build passed; 75 tests across 17 files passed, including
  focused cheque lifecycle and deposit-gate coverage.
- Prisma client generation succeeded. The four pending design, production,
  inventory, and billing migrations were deployed to the configured local
  `taza_operations` database after connection readiness was confirmed.
- API liveness/readiness were verified after deployment. Application sign-in
  and authenticated billing/browser flows were not exercised.

## Development milestone 09 — Audit history and responsive navigation

- Added a permission-protected `GET /api/audit` endpoint with bounded cursor
  pagination and action/entity-type search.
- Audit responses intentionally omit the stored diff and IP address; access
  is restricted by the existing `audit:read` permission.
- Connected `/audit-log` to the new endpoint with localized search, Addis
  Ababa timestamps, and load-more pagination.
- Added date-bounded operational reports and financial aggregates. Financial
  reports require both `reports:read` and `orders:read:financial`; results are
  aggregate-only and do not include client/order financial details.
- Connected `/reports` to date filters and CSV export, with all date ranges
  interpreted in Addis Ababa and capped at 366 inclusive days.
- On mobile, the sidebar is a vertical icon rail with the Taza logo and
  navigation icons; the top-bar hamburger opens a labeled navigation drawer
  without changing the saved desktop collapse preference. Duplicate sidebar
  identity display is removed; the avatar remains in the top-right corner. The
  hamburger sits beside the page title on desktop and mobile.
- Order detail sections for lifecycle, design files, approval history, line
  items, and linked work are presented as keyboard-navigable tabs. Design and
  approval tabs remain permission-gated. On narrow screens, the timeline and
  financial summary stay side by side, with compact two-column layouts for
  linked orders, approval records, financial values, uploads, and file cards.
- Replaced the local-only attention list with a persistent notification inbox backed by MySQL. Each notification is stored separately for its recipient, so read state is private to the signed-in account.
- Added authenticated `GET /api/notifications`, `GET /api/notifications/unread-count`, `GET /api/notifications/stream`, `PATCH /api/notifications/:id/read`, and `PATCH /api/notifications/read-all` endpoints. List pagination is bounded and cursors are verified against the current user.
- Added a private Server-Sent Events stream with a 25-second keep-alive, initial unread count, notification-created events, read-state events, and immediate unread-count broadcasts. The frontend uses authenticated `fetch` streaming because native `EventSource` cannot send the app's bearer token.
- The top-bar bell now displays a server-backed unread badge (`99+` cap), receives real-time count changes across open sessions, and falls back to periodic refresh when SSE is disconnected.
- Added a full `/alerts` inbox page with bilingual title/message display, Addis Ababa timestamps, individual read controls, bulk mark-as-read, and safe same-origin navigation links.
- Added notification events for order creation and workflow changes, design proof uploads, production assignment/pause/completion, inventory transfer and damage review, invoice issuance, payments, and bounced cheques. Financial notifications target office roles only and omit amounts; floor notifications are role/floor scoped and contain no financial data.
- Added the `notifications:read` database permission to all nine system roles. Run `npm run db:seed` after the migration so existing role-permission records receive this grant.
- Telegram/push delivery, personal notification preferences, scheduled reminders, XLSX/PDF exports, PWA support, secure file proxy, and deployment adapters remain for later work.

### Validation for milestone 09 increment

- Server build and typecheck passed; all 79 tests across 19 files passed,
  including audit privacy/pagination and report-period validation.
- Client production build passed.
- After the mobile rail and local notification read-state changes, client
  TypeScript checking and production build passed.
- After moving the navigation toggle, adding order-detail tabs, and tightening
  compact-screen layouts, client TypeScript checking and production build passed.
- All six Prisma migrations are applied to the configured local database;
  `/health` and `/ready` returned HTTP 200.
- Audit and both report endpoints returned HTTP 401 without a session, as
  expected. An authenticated browser workflow was not exercised.

## Development milestone 10 — Staff account and access management

- Added a protected `/users` staff directory and management page using the existing workspace router and navigation.
- Added `GET /api/users`, `POST /api/users`, and `PATCH /api/users/:id` with bounded pagination, search, role/floor/status filters, strict Zod request schemas, and safe user serializers.
- Granted `users:read`, `users:create`, `users:update`, and `users:deactivate` only to `SYSTEM_ADMIN` and `FIRST_MANAGER`; all permissions remain database-backed and must be seeded.
- `SYSTEM_ADMIN` can administer all role IDs. `FIRST_MANAGER` can create/manage Designers, Accountants, Printing Leads/Operators, and Garment Leads/Operators, but cannot create/manage First Manager, Second Manager, or System Administrator accounts.
- Enforced server-side role-to-floor mapping: office roles -> `OFFICE`, printing roles -> `PRINTING`, garment roles -> `GARMENT`. The browser cannot submit a floor assignment.
- Added server validation for full name, normalized lowercase username, optional Ethiopian/international phone number, password complexity, known role IDs, allowed management scope, bounded list queries, and unexpected fields.
- Passwords are bcrypt-hashed and never returned. Phone values are normalized for uniqueness; unique-index races return a safe `409 USER_IDENTIFIER_CONFLICT` response.
- Account updates are audited. Deactivation is a soft lock, not deletion; role/status changes revoke outstanding refresh sessions, self role changes/deactivation are blocked, and the last active System Administrator cannot be demoted or disabled.
- Staff cannot be deactivated or moved to another role while they still own active design orders or non-completed production tickets; those assignments must be transferred first.
- Added English/Amharic user-management labels and a restrained responsive management form/table using the existing Taza UI system.
- No database schema migration is required. Run `npm run db:seed` after deploying this source to add staff-management permission grants.

### Validation for milestone 10

- Added unit tests for the full role-to-floor matrix, manager role hierarchy, password policy, strict create/update schemas, username normalization, and bounded list filters.
- Static TypeScript transpilation checked 87 implementation/test `.ts` and `.tsx` files with zero syntax diagnostics; all relative source imports resolved.
- English and Amharic dictionaries have 455 matching keys with no missing translations.
- Full dependency-backed typecheck, Vitest execution, and production builds were not completed here: `npm ci --offline` reported an uncached Zod package, and the online install timed out. Run the documented commands on the local development machine.
- No Prisma migration is needed. Apply the new database-backed staff permissions with `npm run db:seed` from `server/`.



## Development milestone 11 — Persistent notifications and real-time alerts

- Added the `Notification` model and MySQL migration `20261221000000_persistent_notifications`. Notification history is retained per recipient and cascades only when a user account is permanently removed (normal staff deactivation remains a soft lock).
- Added authenticated, user-scoped inbox/list/count/read APIs and validated bounded pagination. Foreign notification IDs and foreign cursors are not accepted.
- Added authenticated SSE delivery. The stream sends an initial count, pushes each new notification and updated count, and uses a 25-second heartbeat for shared-hosting compatibility.
- Replaced browser-local notification read state with database read timestamps. Badge count is real-time across a user's open sessions and has a 30-second polling fallback while SSE is offline.
- Connected order, design, production, inventory, and finance events to bilingual notification templates. Floor leads are filtered by their assigned floor; designers and operators receive only work-related messages; finance events are restricted to office roles and never include monetary amounts in notification payloads.
- Added `/alerts` with persistent history, individual/bulk read actions, localized message display, and same-origin link validation.
- Added tests for inbox query limits, strict query validation, notification ID validation, and notification permission grants for all supported roles.

### Migration and local validation for milestone 11

- Apply the new migration using `npm run db:deploy` from `server/`, then run `npm run db:generate` and `npm run db:seed` to add `notifications:read` to existing role permissions.
- Server/client full typecheck, Vitest, and production build must be run after dependency installation on the development machine. No database connection or live multi-browser SSE integration test was available in this editing environment.


## Development milestone 12 — Role workspaces, profile, settings, Telegram and Web Push

- Split the dashboard API and client page by role: executive management, operations, designer, accountant, printing lead/operator, garment lead/operator, and system administration. The First Manager and Second Manager have separate data scopes and workspace layouts.
- Floor operators receive only their own assigned production tickets; floor leads receive their own floor's ticket queue. Designer work is filtered to orders assigned to the current designer. Finance aggregates are limited to finance-authorized office roles.
- Added self-service `/profile` for all roles: full name and phone updates, read-only username/role/floor, duplicate phone protection, current-password verification, strong new-password validation, other-session revocation, and audit entries.
- Replaced the unavailable `/settings` page with persisted account preferences for language, calendar, external notification categories, Telegram, and browser push. All nine roles have `profile:read`, `settings:read`, and `settings:update` permissions.
- Added `UserPreference`, `TelegramAccount`, `TelegramLinkToken`, and `WebPushSubscription` models with migration `20261222000000_profile_preferences_integrations`.
- Added one-time, ten-minute Telegram linking, private-chat-only account binding, webhook-secret verification, unlink support, and audit records.
- Added VAPID configuration validation, a key-generation script, browser push subscriptions, RFC 8291 payload encryption, expired-endpoint cleanup, and audit records. Push delivery failures cannot undo the persistent in-app notification.
- Preserved per-user persistent notifications and authenticated SSE. New notification and unread-count events update every active session for that user; all nine roles have a private inbox permission. Notifications are selected server-side by role and floor.
- Added Ethiopian/Gregorian date formatting according to each user's saved preference across dashboard, orders, design queue, order detail, alerts, inventory, production history, audit log, and delivery note screens.
- Added dashboard-scope tests for First Manager, Second Manager, Accountant, System Administrator, Designer, and floor roles; added permission checks for profile/settings access for all supported roles.

### Validation for milestone 12

- Static TypeScript/TSX transpilation covered 100 non-declaration implementation, test, and script files with zero syntax diagnostics; relative TypeScript imports resolved.
- English and Amharic dictionaries contain 553 matching keys with no duplicate keys.
- The date formatter was exercised in the available Intl runtime for Gregorian and Ethiopic calendar output.
- Full dependency-backed typecheck, Vitest, Vite build, Prisma validation, and live integrations were not run in this container because npm dependencies could not be installed from the available cache/registry. Run the full command set in `README_Milestone_12.md` on the local development computer.
- Apply the new migration using `npm run db:deploy`, generate Prisma Client, and seed the updated permission grants before testing. Telegram and browser push require optional server environment configuration.

## Development milestone 14 — Display preferences, CRM/order completion, reminders, and PWA polish

- Extended `UserPreference` with persisted `fontSize` (`SMALL`, `MEDIUM`, `LARGE`, `EXTRA_LARGE`), `fontFamily` (`INTER`, `SYSTEM`, `SERIF`, `MONO`), and `theme` (`LIGHT`, `SLATE`, `DARK`), backed by additive migration `20261223000000_display_preferences`.
- Converted the header/sign-in `LanguageSwitch` into a dropdown list and added text/font size, font family, and theme controls to `Settings > Display Preferences` with live preview and theme/typography CSS scaling across the app.
- Added server-side order search (`orderNumber`, client name, line description), category filter, and 25-row pagination on `GET /api/orders` and `OrdersPage`.
- Added atomic order duplication to draft (`POST /api/orders/:id/duplicate`) with fresh `TZ-YYYY-NNNNN` numbering, timeline, audit entry, and role-scoped notifications.
- Added permission-gated bilingual quotation print/PDF preview (`GET /api/orders/:id/quotation`, restricted to `orders:read:financial`) and read-only client financial statements (`GET /api/clients/:id/statement`, restricted to `clients:read:financial` and `orders:read:financial`).
- Added deduplicated 72-hour stalled-approval and overdue-invoice reminder sweeps (`POST /api/notifications/reminders/run` and `npm run jobs:reminders`).
- Added `manifest.webmanifest`, service worker registration, read-only offline caching for floor tickets and floor balances, and an offline workspace banner.
- Fixed `/reports` and `/audit-log` route descriptions, `SignInPage` non-401 API error display, empty `creditLimit` validation edge cases, and duplicate error output in `ProductionTicketPage`.

## Development milestone 15 — Expanded display options, Order Kanban/draft editing, suppliers, client materials, and analytics

- Expanded `Settings > Display Preferences` with 6 text/font sizes (`XS`, `SMALL`, `MEDIUM`, `LARGE`, `EXTRA_LARGE`, `HUGE`), 7 font families (`INTER`, `PLUS_JAKARTA`, `IBM_PLEX`, `ROBOTO`, `SYSTEM`, `SERIF`, `MONO` with `Noto Sans Ethiopic` preserved), 6 workspace themes (`LIGHT`, `WARM`, `SLATE`, `FOREST`, `DARK`, `HIGH_CONTRAST`), and a live bilingual preview panel via additive migration `20261224000000_display_expansion_and_milestone_15`.
- Fixed `SettingsPage` unmount cleanup so live previews revert only when leaving Settings without saving, and reset `OrderDetailPage` tab/modal state when navigating between linked orders.
- Added List / Kanban Board toggle, client filter, and overdue-only filter to `OrdersPage` and `GET /api/orders`.
- Added draft order editing (`PATCH /api/orders/:id` restricted to `PENDING_REVIEW` orders) and client-supplied material receipt logging (`GET/POST /api/orders/:id/client-materials`, strictly isolated from Taza inventory balances) on `OrderDetailPage`.
- Added the `Supplier` directory (`POST /api/inventory/suppliers`), optional supplier selection on `POST /api/inventory/stock-in`, and supplier attribution in `InventoryPages` movement history.
- Expanded `GET /api/reports/operations`, `GET /api/reports/financial`, and `ReportsPage` with revision counts, floor good/scrap output totals, store/floor stock summaries, sales by category, sales by client, aged receivables buckets (0–30, 31–60, 61–90, 90+ days), CSV export, and Print / Save PDF support.

## Development milestone 16 — Material variance, cancellation settlement, turnaround analytics, and go-live CSV imports

- Added additive schema migration `20261225000000_milestone_16_variance_cancellation` with `MATERIAL_RETURN` in `InventoryMovementType`, optional `ticketId` on `InventoryMovement`, `CancellationSettlementDecision` (`REFUND`, `RETAINED`), and `CancellationSettlement`.
- Added post-production material usage adjustments (`POST /api/inventory/tickets/:ticketId/usage-adjustment` for `EXTRA_ISSUE` and bounded `RETURN`), planned-vs-actual ticket usage in `GET /api/production/tickets/:ticketId` (non-financial) and `ProductionTicketPage`, order-level usage summary in `GET /api/orders/:id` and `OrderDetailPage`, and ticket usage summaries in `GET /api/inventory/mass-tickets` / `InventoryPages`.
- Added cancelled order financial settlement tracking (`CancellationSettlement`) in `GET /api/billing/overview` and `POST /api/billing/orders/:orderId/cancellation-settlement` (`BillingPage`), bounded by net collected settled payments and restricted to managers/accountants.
- Extended `GET /api/reports/operations` and `ReportsPage` (plus CSV export) with `phaseTurnaroundHours` (`designAvgHours`, `sampleAvgHours`, `productionAvgHours`, `totalCycleAvgHours`), `damageSummary`, and `materialVariance`.
- Added go-live bulk CSV import endpoints (`POST /api/clients/import` and `POST /api/inventory/import`) and CSV import forms on `ClientsPage` and `InventoryPages`.

## Development milestone 17 — CRM completeness, shortage auto-allocation, early delivery closure, Excel export, and deployment readiness

- Extended `Client` via additive migration `20261226000000_milestone_17_operational_completeness` with optional `contactPerson`, `whatsappHandle`, `telegramHandle`, `address`, and `notes`, exposed across `clients.routes.ts`, `ClientsPage`, and `ClientDetailPage`.
- Added automatic oldest-deadline-first shortage allocation (`FR-MAT-04`) when `STOCK_IN` or bulk stock import replenishes items needed by `WAITING_MATERIALS` mass tickets, transitioning fully covered tickets to `QUEUED` and notifying managers and floor leads; added single-crossing `LOW_STOCK` and `OUT_OF_STOCK` notifications (`FR-INV-08`).
- Added manager-only partial-delivery closure with justification (`POST /api/billing/orders/:orderId/close-with-reason`) and `DeliveryOrderCard` closure UI in `BillingPage`.
- Built zero-dependency multi-worksheet OOXML workbook exporter (`server/src/lib/xlsxBuilder.ts`) and `GET /api/reports/export.xlsx` (omitting financial sheets unless `orders:read:financial` is granted), wired to **Export Excel (.xlsx)** on `ReportsPage`.
- Added desktop top-bar quick order search (syncing `/orders?search=...`), top-bar Gregorian/Ethiopian calendar quick switch, non-mutable critical alert notice in `SettingsPage`, plus cPanel Passenger (`server/app.cjs`), VPS `server/Dockerfile`, expanded `server/.env.example`, and `server/DEPLOYMENT.md`.

## Development milestone 18 — Cancellation stock release, fiscal payment vouchers, designer self-assign/Kanban, and floor proof context

- Added atomic `MaterialReservation` release (`RESERVATION_RELEASE` movements + `inventory_balances.reserved` decrement, leaving already `ISSUED` stock intact) inside `POST /api/orders/:id/actions/cancel` (`FR-MAT-10`).
- Added `claim_design` workflow action and deadline-sorted unassigned design exposure (`GET /api/design/queue`) so active designers can self-assign unassigned `DESIGN_QUEUED` orders (`FR-DES-02`), plus List / Kanban Board columns on `DesignQueuePage`.
- Added additive migration `20261227000000_milestone_18_fiscal_voucher` adding optional `fiscalReceiptNumber`, `vatAmount`, and `withholdingAmount` on `Payment`, manual tax/receipt entry fields on `PaymentForm`, and printable bilingual Fiscal Payment Vouchers on `BillingPage`.
- Extended `production.routes.ts` and `ProductionTicketPage` with non-financial ticket context (`clientName`, `deliveryDeadline`) and floor-safe approved design proof preview/download endpoints (`GET /api/production/tickets/:ticketId/approved-proof` and `/thumbnail`).
- Updated approval decision handling (`resolveApprovalDecisionStatus` / `resolveResumeTargetStatus`) so `CHANGES_REQUESTED` loops back for rework while `REJECTED` places the order `ON_HOLD` (resumable back to design/sample work by managers), and added root [README.md](../../README.md) and [docs/README.md](../../docs/README.md).
