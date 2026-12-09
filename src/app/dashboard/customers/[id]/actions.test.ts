import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

vi.mock('@/lib/prisma', () => ({
  default: {
    packagePlan: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
    customer: {
      findUnique: vi.fn(),
    },
  },
}))

vi.mock('@/lib/sync-initial-billing', () => ({
  syncPreActivationBilling: vi.fn(),
}))

import prisma from '@/lib/prisma'
import { createPackagePlan } from './actions'

describe('createPackagePlan FOC billing', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('persists an onboarding fee of zero when an activated plan changes to FOC', async () => {
    vi.mocked(prisma.packagePlan.findUnique).mockResolvedValue({
      onboardingFee: 3000,
    } as never)
    vi.mocked(prisma.customer.findUnique).mockResolvedValue({
      activationDate: new Date('2026-01-01'),
      status: 'CONNECTION_ACTIVE',
    } as never)
    vi.mocked(prisma.packagePlan.upsert).mockResolvedValue({} as never)

    const formData = new FormData()
    formData.set('customerId', 'customer-1')
    formData.set('systemSizeKw', '1 - 5 kW')
    formData.set('packageTier', 'Basic')
    formData.set('billingType', 'FOC')
    formData.set('monitoringTime', 'Grid Tied')
    formData.set('freeMonths', '0')
    formData.set('monthlyBasePrice', '3000')
    formData.set('appliedDiscount', '0')

    await createPackagePlan(formData)

    expect(prisma.packagePlan.upsert).toHaveBeenCalled()
    const upsert = vi.mocked(prisma.packagePlan.upsert).mock.calls[0][0]
    expect(upsert.update.onboardingFee).toBe(0)
  })
})
