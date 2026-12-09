# FOC Billing and Notification Guard Design

## Intent

Prevent free-of-cost (FOC) customers from receiving automated invoices or automated messages, and ensure their invoice PDFs do not show a stale onboarding charge. Other zero-balance customers are unaffected, per the clarified scope.

## Goals

- Treat either `Customer.status === FOC_CONNECTION` or `PackagePlan.billingType === FOC` as FOC.
- Do not create recurring invoices for FOC plans.
- Persist a zero onboarding fee when an activated plan is changed to FOC.
- Render FOC invoice amounts without any onboarding fee, including for legacy plans with a stale fee.
- Suppress all automated WhatsApp/SMS and invoice-email notifications for FOC customers.

## Non-goals and constraints

- Do not suppress automated messages for non-FOC customers solely because their ledger balance is zero.
- Preserve manual messages, broadcasts, and manually created one-off charges.
- Do not modify or delete existing invoices or ledger entries.
- No database schema change is needed.
- The connected database did not contain a matching Afaq record, so the exact stored cause of that invoice cannot be verified from live data.

## Approaches

1. **Shared FOC guard (recommended):** Normalize FOC package fees, skip recurring FOC invoices, correct the PDF display, and enforce FOC suppression at the shared automated messaging paths (including email). Manual sends and explicit one-off charges remain available. This covers all requested automated channels while keeping the change aligned with FOC status/type.
2. **Billing-only guards:** Fix recurring invoices, billing reminders, and PDF amounts, but leave other automated notices (such as ticket and solar-report messages) untouched. This does not satisfy the request to block all automated messages for FOC accounts.
3. **Block all communications:** Also prevent manual and broadcast messages. This exceeds the request, which targets automated messages.

## Implementation direction

Use approach 1. FOC is recognized from either the customer status or package billing type, since an FOC plan can be attached to a customer whose status remains active. Add focused tests for FOC suppression, regular-customer behavior, and the zero onboarding fee in FOC invoice output.
