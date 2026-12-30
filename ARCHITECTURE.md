# Application architecture

The owner selected feature-first MVVM in one offline-first application. The following layout and interfaces are proposed. Keep one package and add features as milestones need them.

| Boundary | Responsibility |
| --- | --- |
| app | Wire navigation, locale, repositories, clock and device services. Complete migration before exposing records. |
| features/ledger, budget, recurring, analysis | Each feature owns screens and a view-model hook. Ledger owns entry editing. Recurring owns reminder choices. |
| shared/rules | Pure TypeScript parsing, checked arithmetic, date expansion and projections. No device, UI or database imports. |
| shared/ui | Lam Đêm design tokens and presentational components (button, labelled input, transaction row). No device, data or feature imports, and no colour outside the tokens. |
| data | Repository operations, SQLite queries, constraints and migrations following the [data model](DATA_MODEL.md). |
| platform | Clock and time zone, notification bridge, lifecycle events and OS backup settings. Implement Android first and add iOS behind the same contracts. |

## Record an expense

1. The Ledger view renders the hook's loading, empty, ready or error state. Send user actions to the hook. Keep the editable amount as text.
2. The hook validates through shared rules, retains the draft on failure and submits a stable operation ID to the repository. Trigger saves from explicit actions only. A render or effect replay must never create a record.
3. The repository validates against current stored state and commits once. SQLite is authoritative. After commit invalidate affected month queries across features, including the old month on edit. Discard late reads from obsolete filters. Reopening reconstructs state from local records without network access.
4. Show localized validation or persistence errors and offer retry. If refresh alone fails, retry the read without replaying the write. Keep navigation and view state out of persisted totals.

## Resolve an occurrence

Use one repository operation across Ledger and Recurring for payment, link or undo. Budget and Analysis read actual entries directly. A reminder tap loads the current occurrence by ID and offers review only. Reconcile OS requests after commit, independently of financial success. The [delivery checks](docs/delivery.md) cover the device boundary. Use fake clocks and notification adapters for rule tests and real SQLite for constraint and migration tests.
