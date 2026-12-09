import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/prisma', () => ({
  default: {
    customer: {
      findUnique: vi.fn(),
    },
  },
}))

import prisma from '@/lib/prisma'
import { isFocConnection, shouldSuppressFocNotification } from './foc-notification-policy'

describe('FOC notification policy', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('recognizes FOC status and FOC billing type', () => {
    expect(isFocConnection({ status: 'FOC_CONNECTION' })).toBe(true)
    expect(isFocConnection({ status: 'CONNECTION_ACTIVE', packagePlan: { billingType: 'FOC' } })).toBe(true)
  })

  it('does not recognize non-FOC or incomplete customers as FOC', () => {
    expect(isFocConnection({ status: 'CONNECTION_ACTIVE', packagePlan: { billingType: 'Monthly' } })).toBe(false)
    expect(isFocConnection({ status: 'CONNECTION_ACTIVE' })).toBe(false)
  })

  it('suppresses only automated notifications for FOC customers', async () => {
    vi.mocked(prisma.customer.findUnique).mockResolvedValue({
      status: 'FOC_CONNECTION',
      packagePlan: { billingType: 'FOC' },
    } as never)

    await expect(shouldSuppressFocNotification('customer-1', true)).resolves.toBe(true)
    await expect(shouldSuppressFocNotification('customer-1', false)).resolves.toBe(false)
  })

  it('allows non-FOC and missing customer records, including zero-balance data if not returned', async () => {
    vi.mocked(prisma.customer.findUnique)
      .mockResolvedValueOnce({ status: 'CONNECTION_ACTIVE', packagePlan: { billingType: 'Monthly' } } as never)
      .mockResolvedValueOnce(null)

    await expect(shouldSuppressFocNotification('non-foc', true)).resolves.toBe(false)
    await expect(shouldSuppressFocNotification('missing', true)).resolves.toBe(false)
  })

  it('bypasses the customer lookup for manual and broadcast sends', async () => {
    await expect(shouldSuppressFocNotification('customer-1', false)).resolves.toBe(false)
    expect(prisma.customer.findUnique).not.toHaveBeenCalled()
  })
})
