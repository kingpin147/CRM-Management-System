export interface PricingBreakdown {
  baseMonthlyRate: number
  months: number
  subtotalBeforeDiscount: number
  discountPct: number
  discountAmount: number
  priceAfterDiscount: number
  subscriptionSalesTax: number
  onboardingSalesTax: number
  salesTax: number
  onboardingFee: number
  isOnboardingWaived: boolean
  grandTotal: number
}

/**
 * Official Monthly Base Rates Matrix:
 *
 * Hybrid:
 * - 1-5 kW: Basic = 960 | Moderate = 1150 | Comprehensive = 1340
 * - 6-10 kW: Basic = 1440 | Moderate = 1730 | Comprehensive = 2020
 * - 11-15 kW: Basic = 1920 | Moderate = 2300 | Comprehensive = 2690
 * - 16-20 kW: Basic = 2400 | Moderate = 2880 | Comprehensive = 3360
 * - 21-25 kW: Basic = 3000 | Moderate = 3600 | Comprehensive = 4200
 * - 26-30 kW: Basic = 3600 | Moderate = 4320 | Comprehensive = 5040
 * - 31 kW & Above (30+ kW): 0 / Custom Quote
 *
 * Grid Tied:
 * - 1-5 kW: Basic = 800 | Moderate = 960 | Comprehensive = 1120
 * - 6-10 kW: Basic = 1200 | Moderate = 1440 | Comprehensive = 1680
 * - 11-15 kW: Basic = 1600 | Moderate = 1920 | Comprehensive = 2240
 * - 16-20 kW: Basic = 2000 | Moderate = 2400 | Comprehensive = 2800
 * - 21-25 kW: Basic = 2500 | Moderate = 3000 | Comprehensive = 3500
 * - 26-30 kW: Basic = 3000 | Moderate = 3600 | Comprehensive = 4200
 * - 31 kW & Above (30+ kW): 0 / Custom Quote
 */
export const PRICING_MATRIX: Record<
  'Hybrid' | 'Grid Tied',
  Record<string, Record<'Basic' | 'Moderate' | 'Comprehensive', number>>
> = {
  'Hybrid': {
    '1 - 5 kW': { Basic: 960, Moderate: 1150, Comprehensive: 1340 },
    '6 - 10 kW': { Basic: 1440, Moderate: 1730, Comprehensive: 2020 },
    '11 - 15 kW': { Basic: 1920, Moderate: 2300, Comprehensive: 2690 },
    '16 - 20 kW': { Basic: 2400, Moderate: 2880, Comprehensive: 3360 },
    '21 - 25 kW': { Basic: 3000, Moderate: 3600, Comprehensive: 4200 },
    '26 - 30 kW': { Basic: 3600, Moderate: 4320, Comprehensive: 5040 },
    '31 kW & Above': { Basic: 0, Moderate: 0, Comprehensive: 0 },
    '30 kW & Above': { Basic: 0, Moderate: 0, Comprehensive: 0 },
  },
  'Grid Tied': {
    '1 - 5 kW': { Basic: 800, Moderate: 960, Comprehensive: 1120 },
    '6 - 10 kW': { Basic: 1200, Moderate: 1440, Comprehensive: 1680 },
    '11 - 15 kW': { Basic: 1600, Moderate: 1920, Comprehensive: 2240 },
    '16 - 20 kW': { Basic: 2000, Moderate: 2400, Comprehensive: 2800 },
    '21 - 25 kW': { Basic: 2500, Moderate: 3000, Comprehensive: 3500 },
    '26 - 30 kW': { Basic: 3000, Moderate: 3600, Comprehensive: 4200 },
    '31 kW & Above': { Basic: 0, Moderate: 0, Comprehensive: 0 },
    '30 kW & Above': { Basic: 0, Moderate: 0, Comprehensive: 0 },
  },
}

export const MONITORING_PROMO_PACKAGE = 'Monitoring Promo'

export function isMonitoringPromo(packageTier?: string | null): boolean {
  return (packageTier || '').trim() === MONITORING_PROMO_PACKAGE
}

export function getMonitoringPromoFullRate(systemSizeKw?: string | null): number {
  const s = (systemSizeKw || '').trim().toLowerCase()
  if (!s || s === '1 - 5 kw' || s === '1-5 kw') return 600
  const match = s.match(/^(\d+)\s*kw/)
  if (match) {
    const kw = Number(match[1])
    if (kw >= 1 && kw <= 5) return 600
    if (kw >= 6 && kw <= 30) return kw * 120
  }
  return 600
}

export function isCustomCapacityTier(size?: string | null): boolean {
  if (!size) return false
  const s = size.trim().toLowerCase()
  if (s.startsWith('31') || s.includes('above')) return true
  const standardRanges = [
    '1 - 5 kw',
    '6 - 10 kw',
    '11 - 15 kw',
    '16 - 20 kw',
    '21 - 25 kw',
    '26 - 30 kw',
  ]
  if (standardRanges.includes(s)) return false
  if (/^([6-9]|[12]\d|30)\s*kw$/.test(s)) return false
  return true
}

export function getBaseMonthlyRate(
  systemSizeKw?: string | null,
  packageTier?: string | null,
  monitoringTime?: string | null
): number {
  let windowKey: 'Hybrid' | 'Grid Tied' = 'Hybrid'
  if (monitoringTime === '12 Hours' || monitoringTime === 'Hybrid') {
    windowKey = 'Hybrid'
  } else if (monitoringTime === '24 Hours' || monitoringTime === 'Grid Tied') {
    windowKey = 'Grid Tied'
  }

  const sizeKey = systemSizeKw || '1 - 5 kW'
  const tierKey = (packageTier || 'Basic') as 'Basic' | 'Moderate' | 'Comprehensive'

  const sizeTable = PRICING_MATRIX[windowKey]?.[sizeKey] || PRICING_MATRIX[windowKey]?.['1 - 5 kW']
  return sizeTable?.[tierKey] ?? 0
}

export function calculatePackageBreakdown(
  systemSizeKw?: string | null,
  packageTier?: string | null,
  billingType?: string | null,
  monitoringTime?: string | null,
  customBasePrice?: number | string | null,
  specialDiscountPct?: number | string | null
): PricingBreakdown {
  if (isMonitoringPromo(packageTier)) {
    const baseMonthlyRate = getMonitoringPromoFullRate(systemSizeKw)
    const isYearly = billingType === 'Yearly'
    const months = isYearly ? 12 : 1
    const subtotalBeforeDiscount = baseMonthlyRate * months
    const discountPct = isYearly ? 50 : 0
    const discountAmount = isYearly ? subtotalBeforeDiscount * 0.5 : 0
    const priceAfterDiscount = subtotalBeforeDiscount - discountAmount
    const subscriptionSalesTax = Math.round(priceAfterDiscount * 0.05)
    const onboardingFee = 0
    const onboardingSalesTax = 0
    const salesTax = subscriptionSalesTax
    const grandTotal = Math.round(priceAfterDiscount + salesTax)

    return {
      baseMonthlyRate,
      months,
      subtotalBeforeDiscount,
      discountPct,
      discountAmount,
      priceAfterDiscount,
      subscriptionSalesTax,
      onboardingSalesTax,
      salesTax,
      onboardingFee,
      isOnboardingWaived: true,
      grandTotal,
    }
  }

  const isCustom = isCustomCapacityTier(systemSizeKw)
  const numCustomPrice = customBasePrice !== undefined && customBasePrice !== null && customBasePrice !== ''
    ? Number(customBasePrice)
    : NaN

  let baseMonthlyRate = 0
  if (isCustom && !isNaN(numCustomPrice) && numCustomPrice >= 0) {
    baseMonthlyRate = numCustomPrice
  } else {
    baseMonthlyRate = getBaseMonthlyRate(systemSizeKw, packageTier, monitoringTime)
  }

  // Billing Cycles & Discount Percentages:
  // - Quarterly: 7% (3 months)
  // - Half Yearly: 15% (6 months)
  // - Yearly: 30% (12 months)
  // - FOC: 100% (12 months)
  let months = 1
  let discountPct = 0

  if (billingType === 'Quarterly') {
    months = 3
    discountPct = 7
  } else if (billingType === 'Half Yearly') {
    months = 6
    discountPct = 15
  } else if (billingType === 'Yearly') {
    months = 12
    discountPct = 30
  } else if (billingType === 'FOC') {
    months = 12
    discountPct = 100
  }

  // VIP / Family & Friends / Manager Discount (10%, 25%, 50% on Monthly billing or override)
  if (specialDiscountPct !== undefined && specialDiscountPct !== null && specialDiscountPct !== '') {
    const parsedSpecial = Number(specialDiscountPct)
    if (!isNaN(parsedSpecial) && parsedSpecial >= 0) {
      if (billingType === 'Monthly' || parsedSpecial > 0) {
        discountPct = parsedSpecial
      }
    }
  }

  const subtotalBeforeDiscount = baseMonthlyRate * months
  const discountAmount = subtotalBeforeDiscount * (discountPct / 100)
  const priceAfterDiscount = subtotalBeforeDiscount - discountAmount

  // On-Boarding Charges Rules:
  // - On-Boarding fee (PKR 3,000) is charged on all packages and billing cycles (not waived on Yearly)
  // - FOC: 0 (Waived)
  let onboardingFee = 3000
  let isOnboardingWaived = false

  if (billingType === 'FOC') {
    onboardingFee = 0
    isOnboardingWaived = true
  }

  // 5% PRA Sales Tax: Charged on both subscription and onboarding charges
  // - Subscription Sales Tax: 5% of priceAfterDiscount
  // - Onboarding Sales Tax: 5% of onboardingFee (PKR 150 on PKR 3,000; 0 when FOC/waived)
  const subscriptionSalesTax = Math.round(priceAfterDiscount * 0.05)
  const onboardingSalesTax = isOnboardingWaived ? 0 : Math.round(onboardingFee * 0.05)
  const salesTax = subscriptionSalesTax + onboardingSalesTax

  const grandTotal = billingType === 'FOC' ? 0 : Math.round(priceAfterDiscount + salesTax + onboardingFee)

  return {
    baseMonthlyRate,
    months,
    subtotalBeforeDiscount,
    discountPct,
    discountAmount,
    priceAfterDiscount,
    subscriptionSalesTax,
    onboardingSalesTax,
    salesTax,
    onboardingFee,
    isOnboardingWaived,
    grandTotal,
  }
}

/**
 * Returns the number of promotional free months available for a given billing cycle.
 * - Monthly or Quarterly: 1 Month Free
 * - Half Yearly or Yearly: 2 Months Free
 * - Others: 0
 */
export function getEligibleFreeMonths(
  billingType?: string | null,
  packageTier?: string | null
): number {
  if (isMonitoringPromo(packageTier)) return 0
  if (billingType === 'Monthly' || billingType === 'Quarterly') return 1
  if (billingType === 'Half Yearly' || billingType === 'Yearly') return 2
  return 0
}

/**
 * Calculates total coverage duration in months including promotional free months.
 */
export function calculateBillingDurationMonths(
  billingType?: string | null,
  freeMonths: number = 0
): number {
  let baseMonths = 1
  if (billingType === 'Quarterly') {
    baseMonths = 3
  } else if (billingType === 'Half Yearly') {
    baseMonths = 6
  } else if (billingType === 'Yearly' || billingType === 'FOC') {
    baseMonths = 12
  }

  const validFree = Math.max(0, Number(freeMonths) || 0)
  return baseMonths + validFree
}

/**
 * Calculates Next Billing Date based on start date, billing cycle, and promotional free months.
 */
export function calculateNextBillingDate(
  startDate?: Date | string | null,
  billingType?: string | null,
  freeMonths: number = 0
): Date {
  const base = startDate ? new Date(startDate) : new Date()
  const d = isNaN(base.getTime()) ? new Date() : new Date(base)
  const totalMonths = calculateBillingDurationMonths(billingType, freeMonths)
  d.setMonth(d.getMonth() + totalMonths)
  return d
}

