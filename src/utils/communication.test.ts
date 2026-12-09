import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/prisma', () => ({
  default: {
    communicationLog: { create: vi.fn() },
  },
}))

vi.mock('@/lib/foc-notification-policy', () => ({
  shouldSuppressFocNotification: vi.fn(),
}))

vi.mock('@/lib/whatsapp', () => ({
  sendWhatsAppTemplate: vi.fn(),
  sendWhatsAppText: vi.fn(),
  formatWhatsAppPhone: vi.fn(),
}))

vi.mock('./brevo', () => ({
  sendInvoiceEmail: vi.fn(),
}))

import { shouldSuppressFocNotification } from '@/lib/foc-notification-policy'
import { sendWhatsAppTemplate } from '@/lib/whatsapp'
import { sendInvoiceEmail } from './brevo'
import { sendInvoiceNotifications } from './communication'

describe('invoice notification FOC suppression', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('does not call WhatsApp or email providers for FOC customers', async () => {
    vi.mocked(shouldSuppressFocNotification).mockResolvedValue(true)

    const result = await sendInvoiceNotifications({
      customer: {
        id: 'foc-1',
        fullName: 'FOC Customer',
        contactNumber: '03123456789',
        email: 'foc@example.com',
      },
      invoice: {
        id: 'invoice-1',
        invoiceNumber: 'INV-1',
        totalAmount: 0,
        dueDate: new Date('2026-12-15'),
        billingPeriod: new Date('2026-12-01'),
      },
    })

    expect(result.whatsapp).toMatchObject({ success: false })
    expect(result.email).toMatchObject({ success: false })
    expect(sendWhatsAppTemplate).not.toHaveBeenCalled()
    expect(sendInvoiceEmail).not.toHaveBeenCalled()
  })

  it('allows invoice notifications for non-FOC zero-balance customers', async () => {
    vi.mocked(shouldSuppressFocNotification).mockResolvedValue(false)
    vi.mocked(sendWhatsAppTemplate).mockResolvedValue({ success: true, wamid: 'wamid.test', error: undefined })
    vi.mocked(sendInvoiceEmail).mockResolvedValue({ success: true, messageId: 'email.test' })

    await sendInvoiceNotifications({
      customer: {
        id: 'non-foc-zero',
        fullName: 'Zero Balance Customer',
        contactNumber: '03123456789',
        email: 'zero@example.com',
      },
      invoice: {
        id: 'invoice-2',
        invoiceNumber: 'INV-2',
        totalAmount: 0,
        dueDate: new Date('2026-12-15'),
        billingPeriod: new Date('2026-12-01'),
      },
    })

    expect(sendWhatsAppTemplate).toHaveBeenCalledOnce()
    expect(sendInvoiceEmail).toHaveBeenCalledOnce()
  })
})
