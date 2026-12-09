import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/prisma', () => ({
  default: {
    communicationLog: { create: vi.fn() },
  },
}))

vi.mock('./foc-notification-policy', () => ({
  shouldSuppressFocNotification: vi.fn(),
}))

import { shouldSuppressFocNotification } from './foc-notification-policy'
import { sendWhatsAppTemplate, sendWhatsAppText } from './whatsapp'

describe('WhatsApp FOC suppression', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.WHATSAPP_PHONE_NUMBER_ID = 'phone-id'
    process.env.WHATSAPP_ACCESS_TOKEN = 'access-token'
  })

  it('does not fetch for automated FOC template or text sends', async () => {
    vi.mocked(shouldSuppressFocNotification).mockResolvedValue(true)
    const fetchSpy = vi.spyOn(globalThis, 'fetch')

    const template = await sendWhatsAppTemplate({
      customerId: 'foc-1',
      recipientPhone: '03123456789',
      templateName: 'monthly_invoice_dispatch',
      type: 'INVOICE',
    })
    const text = await sendWhatsAppText({
      customerId: 'foc-1',
      recipientPhone: '03123456789',
      message: 'Reminder',
      type: 'DUE_REMINDER',
    })

    expect(template.success).toBe(false)
    expect(text.success).toBe(false)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('allows non-FOC zero-balance customers and manual/broadcast sends', async () => {
    vi.mocked(shouldSuppressFocNotification).mockResolvedValue(false)
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ messages: [{ id: 'wamid.test' }] }),
    } as Response)

    await expect(sendWhatsAppTemplate({
      customerId: 'non-foc-zero',
      recipientPhone: '03123456789',
      templateName: 'monthly_invoice_dispatch',
      type: 'INVOICE',
    })).resolves.toMatchObject({ success: true })

    await sendWhatsAppText({
      customerId: 'foc-1',
      recipientPhone: '03123456789',
      message: 'Manual',
      type: 'MANUAL',
    })
    await sendWhatsAppTemplate({
      customerId: 'foc-1',
      recipientPhone: '03123456789',
      templateName: 'broadcast',
      type: 'BROADCAST',
    })

    expect(fetchSpy).toHaveBeenCalledTimes(3)
  })
})
