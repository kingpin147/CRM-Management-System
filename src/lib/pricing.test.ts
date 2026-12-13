import { describe, expect, it } from 'vitest'
import {
  calculatePackageBreakdown,
  getEligibleFreeMonths,
  isCustomCapacityTier,
  MONITORING_PROMO_PACKAGE,
} from './pricing'

describe('Monitoring Promo pricing', () => {
  it('calculates 1 - 5 kW Monthly (full rate) and Yearly (50% off) with 0 onboarding fee', () => {
    const monthly = calculatePackageBreakdown('1 - 5 kW', MONITORING_PROMO_PACKAGE, 'Monthly', 'Monitoring Only')
    expect(monthly.baseMonthlyRate).toBe(600)
    expect(monthly.discountPct).toBe(0)
    expect(monthly.priceAfterDiscount).toBe(600)
    expect(monthly.subscriptionSalesTax).toBe(30)
    expect(monthly.onboardingFee).toBe(0)
    expect(monthly.isOnboardingWaived).toBe(true)
    expect(monthly.grandTotal).toBe(630)

    const yearly = calculatePackageBreakdown('1 - 5 kW', MONITORING_PROMO_PACKAGE, 'Yearly', 'Monitoring Only')
    expect(yearly.months).toBe(12)
    expect(yearly.discountPct).toBe(50)
    expect(yearly.priceAfterDiscount).toBe(3600)
    expect(yearly.salesTax).toBe(180)
    expect(yearly.onboardingFee).toBe(0)
    expect(yearly.grandTotal).toBe(3780)
  })

  it('calculates exact kW tiers (6 kW, 15 kW, 30 kW) accurately', () => {
    expect(calculatePackageBreakdown('6 kW', MONITORING_PROMO_PACKAGE, 'Monthly').grandTotal).toBe(756)
    expect(calculatePackageBreakdown('6 kW', MONITORING_PROMO_PACKAGE, 'Yearly').grandTotal).toBe(4536)

    expect(calculatePackageBreakdown('15 kW', MONITORING_PROMO_PACKAGE, 'Monthly').grandTotal).toBe(1890)
    expect(calculatePackageBreakdown('15 kW', MONITORING_PROMO_PACKAGE, 'Yearly').grandTotal).toBe(11340)

    expect(calculatePackageBreakdown('30 kW', MONITORING_PROMO_PACKAGE, 'Monthly').grandTotal).toBe(3780)
    expect(calculatePackageBreakdown('30 kW', MONITORING_PROMO_PACKAGE, 'Yearly').grandTotal).toBe(22680)
  })

  it('hides free-month promos and treats 6 kW–30 kW as non-custom sizes', () => {
    expect(getEligibleFreeMonths('Monthly', MONITORING_PROMO_PACKAGE)).toBe(0)
    expect(getEligibleFreeMonths('Yearly', MONITORING_PROMO_PACKAGE)).toBe(0)
    expect(isCustomCapacityTier('6 kW')).toBe(false)
    expect(isCustomCapacityTier('30 kW')).toBe(false)
    expect(isCustomCapacityTier('31 kW & Above')).toBe(true)
  })
})
