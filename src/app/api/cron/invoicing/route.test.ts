import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { Prisma } from '@prisma/client'

vi.mock('@/lib/prisma', () => ({
  default: {
    customer: {
      findMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}))

vi.mock('@/utils/communication', () => ({
  sendInvoiceNotifications: vi.fn(),
}))

import prisma from '@/lib/prisma'
import { GET } from './route'

type InvoicingCustomer = Prisma.CustomerGetPayload<{
  include: {
    packagePlan: true
    invoices: { orderBy: { createdAt: 'desc' }; take: 1 }
  }
}>

describe('recurring FOC invoicing', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('creates neither an invoice nor a ledger entry for an active FOC customer', async () => {
    const focCustomer: InvoicingCustomer = {
      id: 'customer-1',
      customerCode: 'EG-001',
      customerType: 'RESIDENTIAL',
      status: 'CONNECTION_ACTIVE',
      fullName: 'FOC Customer',
      contactNumber: '03000000000',
      email: 'foc@example.com',
      pocNumber: null,
      cnic: null,
      cnicExpiry: null,
      passportNumber: null,
      ntnNumber: null,
      crfNumber: null,
      activationDate: new Date('2026-01-01'),
      signupDate: new Date('2026-01-01'),
      address: '',
      houseNumber: null,
      streetNumber: null,
      block: null,
      subArea: null,
      area: null,
      city: '',
      country: 'Pakistan',
      coordinates: null,
      cnicFrontUrl: null,
      cnicBackUrl: null,
      ntnDocumentUrl: null,
      accountExecutiveId: null,
      assignedInstallerId: null,
      packagePlan: {
        id: 'plan-1',
        customerId: 'customer-1',
        billingType: 'FOC',
        monitoringTime: '24 Hours',
        packageTier: 'Basic',
        isMonitoringPromo: false,
        systemSizeKw: '1 - 5 kW',
        nextBillingDate: null,
        freeMonths: 0,
        monthlyBasePrice: new Prisma.Decimal(3000),
        appliedDiscount: new Prisma.Decimal(0),
        salesTaxAmount: new Prisma.Decimal(150),
        onboardingFee: new Prisma.Decimal(0),
        totalAmount: new Prisma.Decimal(0),
      },
      invoices: [],
    }

    vi.mocked(prisma.customer.findMany).mockResolvedValue([focCustomer])

    const response = await GET(new NextRequest('http://localhost/api/cron/invoicing'))

    expect(response.status).toBe(200)
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })
})
