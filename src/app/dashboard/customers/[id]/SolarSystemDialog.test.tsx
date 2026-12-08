import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SolarSystemDialog } from './SolarSystemDialog'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}))

vi.mock('./actions', () => ({
  saveSolarSystem: vi.fn(),
}))

describe('SolarSystemDialog', () => {
  it('leaves unspecified system details blank', () => {
    render(<SolarSystemDialog customerId="customer-1" />)
    fireEvent.click(screen.getByRole('button', { name: '+ Add Solar System Specs' }))

    for (const label of [
      'Type',
      'PV DG Controller',
      'Datalogger',
      'Meter Type',
      'Meter Phase',
      'Net Metering / Net Billing',
      'Zero Export Device',
      'Lightning Arrestor',
      'Energy Analyzer',
    ]) {
      const labelElement = screen.getByText(label, { exact: true })
      const select = labelElement.parentElement?.querySelector('select')
      expect(select).not.toBeNull()
      expect((select as HTMLSelectElement).value).toBe('')
    }

    const inverterCountLabel = screen.getByText('No. of Inverters *', { exact: true })
    const inverterCount = inverterCountLabel.parentElement?.querySelector('input')
    expect(inverterCount).not.toBeNull()
    expect((inverterCount as HTMLInputElement).value).toBe('')
  })
})
