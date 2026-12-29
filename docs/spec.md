# Acceptance specification · revision 1

These are proposed checks for the [product direction](prd.md). Use the [screen map](../DESIGN.md) for labels. Each row describes a starting condition, an action and an observable result. Apply AC-04 to all mutations. Stable IDs survive reordering.

## Ledger and analysis

| ID | Scenario and check |
| --- | --- |
| AC-01 | On clean launch show empty Ledger for the local month. Add a Food expense and income for today. Each appears once under its own toggle after restart. Order newest local dates first, breaking ties by newest creation. Search by description and clear a no-match query to recover the list. |
| AC-02 | Paste zero, negative, fractional VND, malformed grouping and an amount above the agreed bound into entry, limit, plan and payment fields. Block save, explain inline and allow correction without silent truncation. Accept the positive maximum and reject any operation overflowing a checked aggregate. Reject invalid dates and future actuals. |
| AC-03 | From a dated expense change month and category. Remove it from old totals and add it once to the new month and category. Cancel removal to retain it, then confirm to remove it. A time zone change preserves its recorded calendar date. |
| AC-04 | Interrupt a save before commit. Keep prior records and totals intact, show a retryable error on a live form and retain its draft. Cancel writes nothing. Retry after an uncertain commit or double tap Save and observe one durable result. |
| AC-05 | Without a limit offer setup. Set a monthly limit below, equal to and above spending. Show overage, zero and remaining respectively on Budget and unfiltered Ledger. Remaining equals limit less actual expenses. Income, scheduled amounts and filters never change this calculation. |
| AC-06 | From a populated month open Analysis and drill into a category. Rows sum to its subtotal and all expense categories reconcile to spending. Back restores the month. With no expenses show an empty report and no percentage. |

Store money in checked integer minor units. Group by currency if multiple currencies ship. Use local calendar months including first and last dates. Keep category independent of recurrence type.

## Recurring fees

| ID | Scenario and check |
| --- | --- |
| AC-07 | Create a named plan with estimate, type, cycle, first due date and explicit reminder choice. Reject blank names or past starts. Filter subscriptions separately from bills. A trial shows its first paid date and full estimate without posting an expense. Monthly Jan 31, 2027 moves to Feb 28 then Mar 31. Annual Feb 29, 2028 returns to Feb 29 in 2032 after clamped years. |
| AC-08 | Advance across a due date. Upcoming becomes due today then overdue, still actionable and separate from upcoming. For each month show paid by actual payment date plus all open estimates due that month as the recurring forecast. Include overdue once and annual fees in full. A clock change creates no actual. |
| AC-09 | On an open item record a different actual amount or confirm a link to an existing unlinked same-currency expense. Record creates one expense. Link preserves amount, category and date. Atomically enforce one expense per occurrence and vice versa. Remove its estimate and alert. Reject stale or duplicate submissions and refresh. A May fee paid in April or June counts only in its payment month. |
| AC-10 | Preview and confirm undo on a paid item. Keep a manually linked expense and remove only its link. Delete a payment-created expense on undo. Reopen the eligible occurrence once. Require undo before deleting a linked expense. Cancel preserves both sides. |
| AC-11 | Skip one open period and remove its forecast and alert without moving the next anchor. Undo restores an eligible period. Preview future edits and replace only future open dates, preserving resolved slots and history. End tracking after warning that provider service continues. Retire future open dates and all alerts, retain overdue items and never restart an ended series on undo. |
| AC-12 | With linked expenses show recurring share as linked spending divided by total spending in that month, or a dash for zero denominator. Compare each payment only to the immediately preceding paid slot of the same plan, currency and cycle. Exclude missing or skipped predecessors from both sums and explain why. Label variable differences as spending changes. |

## Reminders and trust

| ID | Scenario and check |
| --- | --- |
| AC-13 | Choose no reminder and see no permission prompt. Select a lead and local time to preview a dated alert. Request permission only when enabling. On denial show unavailable status, settings recovery and usable in-app due list. Never present a past alert as scheduled. |
| AC-14 | With permission, observe a real alert and open its occurrence. Change time zone, reboot and edit timing. Verify one current pending alert per eligible occurrence and no obsolete delivery. Paid, skipped or ended items cancel pending alerts. A stale tap opens safe current status without writing money. Surface scheduling failures and offer retry. |
| AC-15 | Repeat core flows in Vietnamese and English, switch language and restart offline. Preserve records and numeric values, localize dates, amounts, errors, alerts and accessible names. Verify the [native targets](../DESIGN.md) on narrow and larger phones without clipped values or unreachable Save. |
| AC-16 | With device-only storage selected, explain uninstall and device loss before reliance on storage. Verify offline persistence, no sensitive logs or notification previews by default and no unintended backup. Interrupt a schema upgrade and recover the prior readable store or show a safe recovery path without silently initializing an empty ledger. |
