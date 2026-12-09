# Customer Ledger Display Order

## Intent

Show customer ledger rows in chronological order so older charges appear above newer payments. This makes the visible balance progression easier to follow.

## Approaches

- **Oldest first (selected):** invoice charged yesterday appears above payment recorded today. The table follows the chronology of ledger activity.
- **Newest first:** keeps the current order, with the latest activity at the top. This does not match the requested invoice-then-payment sequence.

## Scope and constraints

- Change only the customer details page's on-screen ledger table ordering.
- Do not modify ledger entries, balances, invoice/payment records, or ordering in PDF/CSV exports.
- Preserve all existing row formatting and behavior.
- The implementation may use the existing Prisma query/order conventions.
