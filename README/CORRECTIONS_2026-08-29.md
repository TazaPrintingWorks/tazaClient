# Corrections 2026-08-29

- I corrected the local Vite proxy so `/api/v1/*` stays intact and targets Node on port 5000.
- I made profile layout match the Machine Management style with two responsive columns; the profile picture and personal information are one combined left section.
- I keep profile-picture URLs usable in both local and production environments and proxy `/static/*` locally.
- I made payment-method fields conditional: only PAID shows payment method; only PAID + Bank Transfer shows bank account; only PAID + Cash/Cheque shows receiver name.
- I clear obsolete payment fields automatically when status or payment method changes.
- I load only active transfer accounts from the Payment & Pricing API and display backend bank/account numbers.
- I made the Jobs page use the dedicated global `/jobs/stats` API instead of nonexistent table metadata for status cards.
- I made the job list API return the nested pricing/customer/machine shapes expected by the client so totals and finance values are real.
- I fixed ReportTable so incomplete API data cannot crash the component with `.map` on undefined.
- I added CREDIT to the client payment status options to match the backend enum.
