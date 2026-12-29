# Product requirements · v1

One person recording everyday purchases needs to answer “What have I spent, how much room is left, and which charges still need my attention?” The opening Ledger must answer the first two questions without requiring a recurring plan.

## Product direction

Deliver one offline-first React Native application on Android for v1. Plan iOS separately after Android validation.

1. Open Ledger, capture an expense or income and check the result in dated history.
2. Compare monthly expenses with a limit. Inspect spending by category and return to the transactions that explain it.
3. Track recurring fees including subscriptions. Review scheduled costs separately, set a reminder and confirm what actually happened.
4. Support Vietnamese and English throughout v1. Display Sổ Kỳ in Vietnamese and Tallybook in English.

## Proposed boundaries

Start empty, with no required account, permission or tutorial. Prioritize offline entry for one person. Offer a monthly limit independent of income. Include bills, other repeat expenses, trials and annual payments in the initial validation. Defer bank connections, exchange, automatic payment, provider cancellation, shared ledgers, personalized advice and cloud sync. The owner has settled VND only and device-only storage without backup, so losing the device loses the data. The other boundaries and the [behavioral details](spec.md) await confirmation.

A useful first session ends when someone can explain their remaining budget after entering a purchase and can resolve a bill already recorded without entering it twice. Observe this with invented data in each language. Record confusion about forecast amounts, cancellation or duplicate entry before expanding scope. No usability result is available yet.
