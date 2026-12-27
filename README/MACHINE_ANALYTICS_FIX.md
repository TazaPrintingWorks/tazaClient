# Machine analytics fix — 2026-08-29

I fixed the client-side analytics payload mismatch that caused `MachinePerformanceAnalytics.jsx` to call `.map()` on `undefined`.

## Root cause
The Node endpoint `GET /api/v1/machines/analytics/performance` currently returns `{ rows: [...] }`, while the client expected `{ machines: [...] }` and older FastAPI-compatible field names.

## Changes
- Normalize `rows`, `machines`, or direct-array payloads in `machineService.js`.
- Normalize revenue and turnaround field names between Node/FastAPI shapes.
- Guard `MachinePerformanceAnalytics.jsx` against missing/non-array payloads.
- Normalize machine status analytics because the Node endpoint currently returns an array while the widget expects an object.
- Guard `ReportTable.jsx` against non-array `columns`, `rows`, and `footer` so incomplete API responses do not crash the page.

No mock data was added.
