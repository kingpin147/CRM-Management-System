import { beforeEach, describe, expect, it, vi } from 'vitest'
import prisma from '@/lib/prisma'
import { createCustomer } from './actions'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

function customerFormData() {
  const formData = new FormData()
  formData.set('fullName', 'Test Customer')
  formData.set('contactNumber', '03123456789')
  formData.set('city', 'Lahore')
  formData.set('address', '123 Main Road')
  formData.set('customerType', 'RESIDENTIAL')
  formData.set('cnic', '352029031637')
  formData.set('systemSizeKw', '1 - 5 kW')
  formData.set('packageTier', 'Basic')
  formData.set('billingType', 'Monthly')
  formData.set('monitoringTime', 'Grid Tied')
  formData.set('inverterImages', '[]')
  formData.set('panelImages', '[]')
  formData.set('batteryImages', '[]')
  return formData
}

describe('createCustomer system details', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(prisma.customer.findMany).mockResolvedValue([])
    vi.mocked(prisma.customer.create).mockResolvedValue({ id: 'customer-1' } as never)
  })

  it('does not create system details when the signup contains only customer details', async () => {
    await createCustomer(customerFormData())

    const data = vi.mocked(prisma.customer.create).mock.calls[0][0].data
    expect(data.solarSystem).toBeUndefined()
  })

  it('does not fill unselected system fields when some system details are supplied', async () => {
    const formData = customerFormData()
    formData.set('meterType', 'Green Meter')

    await createCustomer(formData)

    const data = vi.mocked(prisma.customer.create).mock.calls[0][0].data
    const system = data.solarSystem?.create
    expect(system?.meterType).toBe('Green Meter')
    expect(system?.netMetering).toBeNull()
    expect(system?.zeroExportDevice).toBeNull()
    expect(system?.inverterType).toBe('')
    expect(system?.noOfInverters).toBe(0)
  })
})
