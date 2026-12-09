# Customer Ledger Display Order Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Display customer ledger rows oldest-first so yesterday's invoice appears above today's payment.

**Architecture:** Change the Prisma relation ordering used by the customer details page from descending to ascending `createdAt`. Leave record data, balances, row formatting, and other exports unchanged.

**Tech Stack:** Next.js, TypeScript, Prisma, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-09-customer-ledger-order-design.md`

## Global Constraints

- Change only the customer details page's on-screen ledger table ordering.
- Do not modify ledger entries, balances, invoice/payment records, or ordering in PDF/CSV exports.
- Preserve all existing row formatting and behavior.
- The implementation may use the existing Prisma query/order conventions.

## Review Focus

- Equal `createdAt` timestamps: retain Prisma's natural tie order; no extra tie-breaker was requested.
- Invoice display dates may use `billingPeriod`: confirm this does not change the required order for the reported invoice/payment case.
- PDF and CSV exports: confirm their ordering is not changed by the page query edit.
- Ledger balances and amounts: confirm the change is display-only and does not mutate data.
- Existing access controls and row formatting: confirm they remain untouched.

---

### Task 1: Show customer ledger oldest-first

**Files:**
- Modify: `src/app/dashboard/customers/[id]/page.tsx` — `customer.ledgerEntries` Prisma include ordering.

**Interfaces:**
- Consumes: the existing `customer.ledgerEntries` query and table rendering.
- Produces: the same ledger data, returned in ascending `createdAt` order for the on-screen table.

- [ ] **Step 1: Change the ledger query order**

  Set only `ledgerEntries.orderBy.createdAt` to `'asc'`. Do not change the invoice, transaction, ticket, or other relation ordering.

- [ ] **Step 2: Verify the project**

  Run `npx tsc --noEmit` and `npm test -- --run`.
  Expected: type-check succeeds and the complete existing test suite passes.

- [ ] **Step 3: Review the diff**

  Confirm the production diff is limited to the ledger relation order in `page.tsx`; PDF/CSV ordering and records remain unchanged.
