import React from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@react-pdf/renderer', () => {
  const Element = ({ children }: { children?: React.ReactNode }) => React.createElement('div', null, children)
  return {
    Document: Element,
    Page: Element,
    Text: Element,
    View: Element,
    StyleSheet: { create: <T,>(styles: T) => styles },
    Image: () => React.createElement('img'),
    Svg: Element,
    Path: Element,
    Rect: Element,
    Circle: Element,
  }
})

import { InvoiceDocument } from './InvoiceDocument'

describe('InvoiceDocument FOC onboarding fee', () => {
  it('does not display a stale onboarding fee for an FOC invoice', () => {
    render(
      <InvoiceDocument
        customer={{
          customerCode: 'EG-001',
          fullName: 'FOC Customer',
          packagePlan: {
            billingType: 'FOC',
            onboardingFee: 3000,
            monthlyBasePrice: 3000,
            salesTaxAmount: 150,
            totalAmount: 3150,
            packageTier: 'Basic',
            systemSizeKw: '1 - 5 kW',
          },
          invoices: [],
        }}
        invoice={{
          id: 'invoice-1',
          invoiceNumber: 'INV-202612-001',
          billingPeriod: new Date('2026-12-01'),
          createdAt: new Date('2026-12-01'),
          amount: 3000,
          salesTax: 150,
          totalAmount: 3150,
          status: 'UNPAID',
        }}
      />,
    )

    expect(screen.queryByText('On-Boarding Fee:')).toBeNull()
    expect(screen.getByText('Total:').parentElement?.textContent).toBe('Total:3,150.00')
  })

  it('does not display a stale onboarding fee for a status-only FOC customer', () => {
    render(
      <InvoiceDocument
        customer={{
          customerCode: 'EG-005',
          fullName: 'Status-only FOC Customer',
          status: 'FOC_CONNECTION',
          packagePlan: {
            billingType: 'Monthly',
            onboardingFee: 3000,
            monthlyBasePrice: 3000,
            salesTaxAmount: 150,
            totalAmount: 6150,
            packageTier: 'Basic',
            systemSizeKw: '1 - 5 kW',
          },
          invoices: [],
        }}
        invoice={{
          id: 'invoice-status-only-foc',
          invoiceNumber: 'INV-202612-005',
          billingPeriod: new Date('2026-12-01'),
          createdAt: new Date('2026-12-01'),
          amount: 6000,
          salesTax: 150,
          totalAmount: 6150,
          status: 'UNPAID',
        }}
      />,
    )

    expect(screen.queryByText('On-Boarding Fee:')).toBeNull()
  })

  it('renders a legacy zero-total FOC invoice as zero in the summary and billing history', () => {
    const invoice = {
      id: 'invoice-legacy-foc',
      invoiceNumber: 'INV-202612-003',
      billingPeriod: new Date('2026-12-01'),
      createdAt: new Date('2026-12-01'),
      amount: 3000,
      salesTax: 150,
      totalAmount: 0,
      status: 'UNPAID',
    }

    render(
      <InvoiceDocument
        customer={{
          customerCode: 'EG-003',
          fullName: 'Legacy FOC Customer',
          packagePlan: {
            billingType: 'FOC',
            onboardingFee: 3000,
            monthlyBasePrice: 3000,
            salesTaxAmount: 150,
            totalAmount: 3150,
            packageTier: 'Basic',
            systemSizeKw: '1 - 5 kW',
          },
          invoices: [invoice],
        }}
        invoice={invoice}
      />,
    )

    expect(screen.queryByText('On-Boarding Fee:')).toBeNull()
    expect(screen.getByText('Total:').parentElement?.textContent).toBe('Total:0.00')
    expect(document.body.textContent).not.toContain('3,000.00')
    expect(screen.getAllByText('INV-202612-003')[1].parentElement?.children[2].textContent).toBe('0.00')
  })

  it('keeps positive one-off FOC invoices visible as charges', () => {
    render(
      <InvoiceDocument
        customer={{
          customerCode: 'EG-004',
          fullName: 'FOC One-Off Customer',
          packagePlan: {
            billingType: 'FOC',
            onboardingFee: 3000,
            monthlyBasePrice: 0,
            salesTaxAmount: 0,
            totalAmount: 0,
            packageTier: 'Basic',
            systemSizeKw: '1 - 5 kW',
          },
          invoices: [],
        }}
        invoice={{
          id: 'invoice-one-off-foc',
          invoiceNumber: 'INV-202612-004',
          billingPeriod: new Date('2026-12-02'),
          createdAt: new Date('2026-12-02'),
          amount: 3000,
          salesTax: 0,
          totalAmount: 3000,
          status: 'UNPAID',
        }}
      />,
    )

    expect(screen.getByText('Total:').parentElement?.textContent).toBe('Total:3,000.00')
  })

  it('still displays a configured onboarding fee for a non-FOC invoice', () => {
    render(
      <InvoiceDocument
        customer={{
          customerCode: 'EG-002',
          fullName: 'Monthly Customer',
          packagePlan: {
            billingType: 'Monthly',
            onboardingFee: 3000,
            monthlyBasePrice: 3000,
            salesTaxAmount: 150,
            totalAmount: 3150,
            packageTier: 'Basic',
            systemSizeKw: '1 - 5 kW',
          },
          invoices: [],
        }}
        invoice={{
          id: 'invoice-2',
          invoiceNumber: 'INV-202612-002',
          billingPeriod: new Date('2026-12-01'),
          createdAt: new Date('2026-12-01'),
          amount: 3000,
          salesTax: 150,
          totalAmount: 3150,
          status: 'UNPAID',
        }}
      />,
    )

    expect(screen.getByText('On-Boarding Fee:')).not.toBeNull()
  })
})
