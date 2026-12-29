# Lam Đêm · Midnight Navy

Use the [approved snapshot](prototype/lam-dem.html) for visual comparisons. Both panes use the same final light surface style. Earlier CSS declarations and the browser presentation frame are not additional app themes.

## Roles from the rendered design

| Role | Reference |
| --- | --- |
| Canvas, inset, divider | white, #F1F5FB, #E5EBF2 |
| Main and secondary text | #162235 and #526176 |
| Summary | #10213D with upper-right #24467C glow, white amounts and #D2DEEF labels |
| Action and selection | #244EDB, white foreground on the central action |
| Remaining, over limit, error | #99F2DF and #FFC2B7 on navy, #B42332 on white |

Keep the folded mark beside the month, bold aligned amounts and smaller currency units. Reference CSS uses 18 px side padding, a 24 px summary radius, 26–34 px headline and 52 px central action with 18 px corners. Adapt to available width and text size.

## Screen map and draft English copy

| Navigation in order | Hierarchy and paths |
| --- | --- |
| Sổ / Ledger | Month and search → Đã chi / Spent or Đã thu / Income → amount, remaining or over budget and usage ring for unfiltered expenses → compact chart → dated rows. Tap balance for Budget or a row to edit and confirm removal. |
| Ngân sách / Budget | Month, spent against limit, progress and category breakdown → edit limit → save or return. |
| Ghi / Add | Central action opens entry with Chi / Expense or Thu / Income, amount, category, date and optional description. Return to Ledger on save. |
| Định kỳ / Recurring | Open amount and calendar, Đã trả / Paid and Dự kiến cả tháng / Monthly forecast → upcoming cards and history → detail, reminder, record or link payment, skip or undo. Offer plan creation, alerts and prior-period comparison. |
| Phân tích / Analysis | Monthly category distribution → category → matching transactions. Keep totals and labels available alongside graphics. |

## Native targets for validation

Show an add action when empty and a clear-filter action for no matches. Keep loading distinct from zero. Preserve the draft and focus the first error on failure. Return from detail to the prior filter and scroll position. Mark overdue, trial ending, skipped and paid in words. Pair Còn / Remaining and Vượt / Over with amounts. Use Lưu / Save and Hủy / Cancel consistently.

Allow long names to wrap and amounts to occupy a separate line. Keep currency and sign visible with the keyboard up. Provide a readable alternative to every chart, announce selected tabs, label icon controls and exclude decorative graphics from focus. On Android target 48 dp touch areas, 4.5:1 normal text contrast and 3:1 large text contrast. Verify with TalkBack, enlarged text and real keyboard navigation. The HTML cannot certify these properties.
