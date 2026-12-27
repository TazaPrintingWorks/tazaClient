# FastAPI → Node parity audit

I compared the uploaded FastAPI backend, the Node migration, the deployed-host Node bundle, and the React client contract.

## High-impact mismatches I fixed

| Area | Problem found | Resolution |
|---|---|---|
| Finance Overview | Node update had removed `/pricing-payments/finance-overview`; Finance therefore rendered empty KPI/chart sections. | Restored the endpoint with the Python preset/range logic, expense fallback, VAT/non-VAT totals, payment-method split, recent rows, quick summary, and status counts. |
| Finance pricing APIs | Price-list, payment-account, expense-category, expense, payment-status-history, and payment soft-delete APIs were missing. | Added all client/Python contract endpoints. |
| VAT | Node treated `vat_rate` as an arbitrary percentage; Python uses a fixed 15% VAT rule for VAT-enabled pricing. | Node now stores/calculates `0.15` when VAT is enabled. |
| Job status | Client/Node/Python used three different status-update paths. | Added exact FastAPI `/jobs/update-job-order-status/:id/status` and retained the shorter Node alias. |
| Job writes | Node directly changed `available_quantity` without recording a stock ledger movement. | Job creation now records the matching `OUT` movement inside the same DB transaction. |
| Stock movements | Only basic IN/OUT were implemented; adjustment/history/dashboard/report endpoints were missing. | Added atomic IN/OUT/ADJUSTMENT, weighted-average cost, history, dashboard, and report APIs. |
| Stock item permissions | Node reused category permission for item operations. | Item CRUD now uses the Python `register_stock_in` permission. |
| Customers | Restore/jobs/payment-history contracts were missing. | Added the endpoints used by the client and corrected customer permission enforcement. |
| Machines | Pagination/filter shape and performance analytics were incomplete. | Added Python-compatible pagination, status/type validation, and performance analytics. |
| Employees | Node lacked employee creation and enum validation. | Added creation, role/status validation, update/deactivate permission checks. |
| Auth | Registration had a `phone`/`aphone` bug; password reset returned 501. | Fixed phone handling and migrated OTP-based password reset. |
| Profile | Profile picture endpoint was missing. | Added multipart upload and absolute static URL response. |
| Permissions | Bulk role update was missing and admin fallback could bypass Python's permission model. | Added bulk update and aligned pending/suspended read-only behavior. |
| Reports | Several Python report routes were missing. | Added finance, expected-income, revenue, VAT, and customer-report endpoints used by the React client. |
| Notifications/Audit/Backup | Migrated host bundle had real implementations, but node-update still had placeholder compatibility responses. | Wired real implementations and removed 501 placeholders. |
| React API contract | Register trailing slash, job status path, job update method, and stock category paths did not consistently match Node/FastAPI. | Corrected the client endpoint map and changed job update to PATCH. |
| React job state | `jobService` silently fell back to localStorage when API calls failed. | Removed the second local database path so the Node backend is the source of truth. |

## Important data finding

The supplied Node database check showed these application tables empty at the time of the migration audit:

- `customers = 0`
- `job_orders = 0`
- `pricing_records = 0`
- `payment_records = 0`
- `machines = 0`
- `prices = 0`
- `stock_items = 1`
- `employees = 2`
- `audit_logs = 49`

So the API/UI fixes reproduce the Python behavior, but they cannot manufacture the business rows shown in the Python screenshot. Those rows must exist in the intended PostgreSQL database for the Finance page to display non-zero values.

## Validation

- All Node `.js` files pass `node --check`.
- All migrated Node route modules import successfully when the project environment is supplied.
- The React files changed in this pass pass JavaScript syntax checks.
- A full React production build was not completed because dependency installation from the uploaded client bundle timed out in the execution environment; no build output was claimed as newly generated.
## Customer search/pagination runtime fix

- The Customer list contract now accepts both FastAPI-style `page`/`itemPerPage` and Node-style `skip`/`limit` parameters.
- Search uses separate PostgreSQL bind parameters for `full_name`, `phone`, and `customer_id` and returns `items`, `list`, and `data` aliases so the existing migrated screens consume the same rows safely.
