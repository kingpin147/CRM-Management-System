# FOC Billing and Notification Guard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stop recurring invoices and automated notifications for FOC customers and prevent stale onboarding fees from appearing on FOC invoices.

**Architecture:** Add one shared FOC policy for customer status/package checks and automated-notification eligibility. Use it at the recurring invoice loop and WhatsApp transport, and apply the same guard to invoice email dispatch. Normalize the FOC onboarding fee when saving a plan and override stale fees when rendering an FOC invoice.

**Tech Stack:** Next.js route handlers/server actions, Prisma, TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-09-foc-billing-notifications-design.md`

## Global Constraints

- Treat either `Customer.status === FOC_CONNECTION` or `PackagePlan.billingType === FOC` as FOC.
- Do not create recurring invoices for FOC plans.
- Suppress all automated WhatsApp/SMS and invoice-email notifications for FOC customers.
- Do not suppress automated messages for non-FOC customers solely because their ledger balance is zero.
- Preserve manual messages, broadcasts, and manually created one-off charges.
- Do not modify or delete existing invoices or ledger entries.
- No database schema change is needed.

## Review Focus

- Active customer with FOC billing type: recurring cron must not create invoice or ledger rows; cover in Task 1.
- Stale onboarding fee on an FOC plan: PDF must not show it, while non-FOC onboarding charges remain unchanged; cover in Task 1.
- Active plan changed to FOC: stored onboarding fee must become zero even when its previous value was 3,000; cover in Task 1.
- FOC customer with status-only classification: automated notification must be suppressed; cover in Task 2.
- Non-FOC zero-balance customer and FOC manual/broadcast sends: retain current sending behavior; cover in Task 2.

---

### Task 1: Suppress automated notifications for FOC customers

**Files:**
- Create: `src/lib/foc-notification-policy.ts`
- Create: `src/lib/foc-notification-policy.test.ts`
- Modify: `src/lib/whatsapp.ts`
- Create: `src/lib/whatsapp.test.ts`
- Modify: `src/utils/communication.ts`
- Create: `src/utils/communication.test.ts`

**Interfaces:**
- `isFocConnection(customer: { status: string; packagePlan?: { billingType: string } | null }): boolean`
- `shouldSuppressFocNotification(customerId: string | undefined, automated: boolean): Promise<boolean>`
- The WhatsApp template and text senders call the policy before dispatch; manual and broadcast types pass `automated: false`.
- `sendInvoiceNotifications` checks the same policy before attempting WhatsApp or email delivery.

- [ ] **Step 1: Write failing policy and transport tests**

Test that status `FOC_CONNECTION` and package billing type `FOC` are FOC; that non-FOC and missing customer records are not suppressed; and that manual/broadcast messages bypass suppression. Test that neither WhatsApp sender reaches `fetch` for FOC, while non-FOC zero-balance customers are not suppressed. Test that FOC invoice notifications do not call the WhatsApp or email providers.

- [ ] **Step 2: Run the focused tests and confirm they fail**

Run: `npm test -- --run src/lib/foc-notification-policy.test.ts src/lib/whatsapp.test.ts src/utils/communication.test.ts`
Expected: FAIL because the shared policy and sender guards do not exist yet.

- [ ] **Step 3: Implement the shared policy**

In `foc-notification-policy.ts`, query only customer status and package billing type; do not query or gate on ledger balance. Return a suppression decision only for automated notifications to an FOC customer.

- [ ] **Step 4: Apply the policy at every automated outbound path**

Guard both WhatsApp send functions before external dispatch and guard `sendInvoiceNotifications` before either channel can send. Return explicit unsuccessful results for suppressed sends.

- [ ] **Step 5: Run Task 1 tests**

Run: `npm test -- --run src/lib/foc-notification-policy.test.ts src/lib/whatsapp.test.ts src/utils/communication.test.ts`
Expected: PASS, including allowed sends for non-FOC zero-balance customers and manual/broadcast FOC sends.

### Task 2: Correct FOC invoice generation and display

**Files:**
- Modify: `src/app/dashboard/customers/[id]/actions.ts`
- Modify: `src/app/api/cron/invoicing/route.ts`
- Modify: `src/app/api/invoice/[id]/InvoiceDocument.tsx`
- Create: `src/app/api/cron/invoicing/route.test.ts`
- Create: `src/app/api/invoice/[id]/InvoiceDocument.test.tsx`
- Create: `src/app/dashboard/customers/[id]/actions.test.ts`

**Interfaces:**
- The recurring cron uses `isFocConnection(customer)` from Task 1 before creating an invoice.
- `createPackagePlan` persists `onboardingFee: 0` whenever `billingType === 'FOC'`.
- `InvoiceDocument` treats the onboarding fee as zero whenever package billing type is FOC, regardless of a stale stored fee.

- [ ] **Step 1: Write a failing test for FOC plan edits**

Test `createPackagePlan` with an activated existing plan whose onboarding fee is 3000, change its billing type to FOC, and assert the `packagePlan.upsert` update has `onboardingFee: 0`.

- [ ] **Step 2: Run the focused test and confirm it fails**

Run: `npm test -- --run "src/app/dashboard/customers/[id]/actions.test.ts"`
Expected: FAIL because the existing activated-plan path retains its previous onboarding fee.

- [ ] **Step 3: Write failing tests for recurring FOC invoices and PDF display**

In `route.test.ts`, return an active customer with a FOC package plan and assert the route creates neither invoice nor ledger entry. In `InvoiceDocument.test.tsx`, render an FOC invoice with a stale 3000 onboarding fee and assert the charge is absent; also assert a non-FOC invoice still displays its configured onboarding fee.

- [ ] **Step 4: Run those tests and confirm they fail**

Run: `npm test -- --run "src/app/api/cron/invoicing/route.test.ts" "src/app/api/invoice/[id]/InvoiceDocument.test.tsx"`
Expected: FAIL because the cron does not inspect billing type and the PDF can display the stale fee.

- [ ] **Step 5: Implement the FOC billing corrections**

Set the effective onboarding fee to zero for FOC in `createPackagePlan`, skip FOC customers before the recurring cron's invoice transaction, and make FOC PDF rendering ignore any stored onboarding fee.

- [ ] **Step 6: Run Task 2 tests**

Run: `npm test -- --run "src/app/dashboard/customers/[id]/actions.test.ts" "src/app/api/cron/invoicing/route.test.ts" "src/app/api/invoice/[id]/InvoiceDocument.test.tsx"`
Expected: PASS for all three files.

### Final verification

- [ ] Run: `npm test -- --run`
- [ ] Run: `npm run lint -- --no-cache`
- [ ] Confirm the diff contains no database migration and no edits to existing invoice or ledger records.
