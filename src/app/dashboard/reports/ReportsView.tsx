'use client'

import * as React from 'react'
import Link from 'next/link'
import { useSearchParams, useRouter } from 'next/navigation'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DateInput } from '@/components/ui/date-input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { SectionHeader } from '@/components/ui/section-header'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Search, RotateCcw, Zap, Receipt, Users, CheckCircle2, Clock, AlertTriangle, FileSpreadsheet, ChevronDown, Cpu, Battery, Sun, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react'
import { formatDate } from '@/lib/utils'
import { postTransaction, deleteTransaction } from '@/app/dashboard/billing-cpm/actions'

type CustomerRecord = {
  id: string
  customerCode: string
  fullName: string
  customerType: string
  contactNumber: string
  pocNumber?: string | null
  email: string | null
  cnic: string
  crfNumber: string | null
  status: string
  activationDate?: string | null
  signupDate: string | null
  address: string
  houseNumber?: string | null
  houseNo?: string | null
  streetNumber?: string | null
  streetNo?: string | null
  block?: string | null
  subArea?: string | null
  area?: string | null
  city: string
  solarSystem: any | null
  packagePlan: any | null
  invoices: any[]
  ledgerEntries: any[]
  customerHistory?: any[]
  transactions: any[]
  accountExecutive?: { id?: string; fullName: string; role?: string } | null
  assignedInstaller?: { id?: string; fullName: string; role?: string } | null
  accountExecutiveName?: string
}

const STATUS_OPTIONS = [
  { key: 'SIGNUP_GENERATED', label: 'Sign up Generated' },
  { key: 'PENDING_PAYMENT_VERIFICATION', label: 'Pending For Payment Verification' },
  { key: 'PENDING_ACTIVATION', label: 'Pending For Activation' },
  { key: 'PENDING_IP_NOC', label: 'Pending NOC' },
  { key: 'CONNECTION_ACTIVE', label: 'Connection Active' },
  { key: 'NON_PAYMENT_BLOCKED', label: 'Non Payment Blocked' },
  { key: 'TEMPORARY_BLOCKED', label: 'Temporary Blocked' },
  { key: 'PERMANENT_DISCONNECTION', label: 'Permanent Disconnection' },
  { key: 'FOC_CONNECTION', label: 'FOC Connection' },
  { key: 'IN_HOUSE_CONNECTION', label: 'In House Connection' },
]

function formatCustomerId(code?: string | null): string {
  if (!code) return ''
  const digits = code.replace(/\D/g, '')
  return digits || code.replace(/^[A-Za-z]+-/, '')
}

function formatCrf(crf?: string | null, code?: string | null): string {
  if (crf && crf.trim()) {
    return crf.startsWith('CRF-') ? crf : `CRF-${crf.replace(/^CRF/i, '').replace(/^-+/, '')}`
  }
  if (code) {
    const digits = code.replace(/\D/g, '')
    if (digits) return `CRF-${digits}`
  }
  return ''
}

type SortConfig = { key: string; direction: 'asc' | 'desc' } | null

function SortableHead({
  label,
  sortKey,
  sortConfig,
  onSort,
  align = 'left',
  className = '',
  rowSpan,
}: {
  label: string
  sortKey: string
  sortConfig: SortConfig
  onSort: (key: string) => void
  align?: 'left' | 'right'
  className?: string
  rowSpan?: number
}) {
  const isActive = sortConfig?.key === sortKey
  const Icon = isActive ? (sortConfig.direction === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown
  return (
    <TableHead rowSpan={rowSpan} className={`${align === 'right' ? 'text-right' : ''} ${className}`}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1.5 hover:text-slate-900 cursor-pointer transition-colors ${
          align === 'right' ? 'flex-row-reverse' : ''
        }`}
      >
        <span>{label}</span>
        <Icon className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-blue-600' : 'text-blue-500/80'}`} />
      </button>
    </TableHead>
  )
}

function getCustomerSortValue(c: CustomerRecord, key: string): string | number {
  switch (key) {
    case 'customerId': return Number(formatCustomerId(c.customerCode || c.id)) || 0
    case 'crf': return formatCrf(c.crfNumber, c.customerCode)
    case 'fullName': return c.fullName || ''
    case 'subArea': return c.subArea || ''
    case 'area': return c.area || ''
    case 'city': return c.city || ''
    case 'ae': return c.accountExecutive?.fullName || c.accountExecutiveName || ''
    case 'installer': return c.assignedInstaller?.fullName || ''
    case 'package': return c.packagePlan?.packageTier || ''
    case 'customerType': return c.customerType || ''
    case 'systemType': return c.solarSystem?.systemType || ''
    case 'billingType': return c.packagePlan?.billingType || ''
    case 'signupDate': return new Date(c.signupDate || 0).getTime()
    case 'activation': return new Date(c.activationDate || c.solarSystem?.systemInstallationDate || 0).getTime()
    case 'status': return c.status || ''
    case 'inverterBrand': return c.solarSystem?.inverterBrand || ''
    case 'inverterCount': return Number(c.solarSystem?.inverterCount || 0)
    case 'batteryBrand': return c.solarSystem?.batteryBrand || ''
    case 'batteryCount': return Number(c.solarSystem?.batteryCount || 0)
    case 'panelBrand': return c.solarSystem?.panelBrand || ''
    case 'panelCount': return Number(c.solarSystem?.panelCount || 0)
    case 'totalWattage': return Number(c.solarSystem?.totalCapacityWatts || 0)
    default: return ''
  }
}

function getReportStatusBadgeClass(status?: string | null): string {
  const s = (status || '').toUpperCase()
  if (s === 'CONNECTION_ACTIVE' || s === 'ACTIVE' || s === 'POSTED') {
    return 'rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border-emerald-200'
  }
  if (s.includes('PENDING') || s === 'TEMPORARY_BLOCKED' || s === 'SIGNUP_GENERATED') {
    return 'rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-amber-50 text-amber-800 border-amber-200'
  }
  if (s.includes('BLOCKED') || s.includes('DISCONNECTION')) {
    return 'rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-rose-50 text-rose-700 border-rose-200'
  }
  return 'rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-slate-100 text-slate-700 border-slate-200'
}

function getInverterSerials(c: CustomerRecord): string[] {
  if (c.solarSystem?.inverterSerials && Array.isArray(c.solarSystem.inverterSerials) && c.solarSystem.inverterSerials.length > 0) {
    return c.solarSystem.inverterSerials.filter(Boolean)
  }
  if (c.solarSystem?.inverterSerial) {
    return c.solarSystem.inverterSerial.split(',').map((s: string) => s.trim()).filter(Boolean)
  }
  return []
}

function getBatterySerials(c: CustomerRecord): string[] {
  if (c.solarSystem?.batterySerials && Array.isArray(c.solarSystem.batterySerials) && c.solarSystem.batterySerials.length > 0) {
    return c.solarSystem.batterySerials.filter(Boolean)
  }
  if (c.solarSystem?.batterySerial) {
    return c.solarSystem.batterySerial.split(',').map((s: string) => s.trim()).filter(Boolean)
  }
  return []
}

/**
 * Compute Customer Receivable financials for a billing month (YYYY-MM string).
 *
 * Logic (as per business rules):
 *  - billingMonth defaults to the current month if not provided.
 *  - CURRENT   = the invoice whose billingPeriod falls in billingMonth (1st of that month).
 *  - ARREARS   = sum of unpaid balances on ALL invoices from months BEFORE billingMonth.
 *  - ADJUSTMENT = net of debit-note/credit-note LedgerEntries whose date falls within billingMonth.
 *                 Debit notes increase the amount owed; credit notes reduce it.
 *  - PAYMENT COLLECTION = sum of payment LedgerEntry credits (invoiceId-linked) whose date falls
 *                         within billingMonth (Sep 1 – Sep 30 for a Sep billing run).
 *  - BALANCE = ARREARS + CURRENT + netAdjustment − PAYMENT COLLECTION
 */
function computeCustomerFinancials(c: CustomerRecord, billingMonth?: string) {
  // Determine the billing month window: default to current month
  const now = new Date()
  const targetMonth = billingMonth || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const [ymYear, ymMonth] = targetMonth.split('-').map(Number)

  // Start/end of billing month (inclusive)
  const monthStart = new Date(ymYear, ymMonth - 1, 1, 0, 0, 0, 0)
  const monthEnd   = new Date(ymYear, ymMonth, 0, 23, 59, 59, 999) // last day of month

  const invoices = Array.isArray(c.invoices)
    ? [...c.invoices].sort((a: any, b: any) =>
        new Date(a.createdAt || a.dueDate || a.billingPeriod || 0).getTime() -
        new Date(b.createdAt || b.dueDate || b.billingPeriod || 0).getTime()
      )
    : []

  // CURRENT: invoice whose billingPeriod (or dueDate/createdAt) is within billingMonth
  const currentInvoice = invoices.find((inv: any) => {
    const d = new Date(inv.billingPeriod || inv.dueDate || inv.createdAt || 0)
    return d >= monthStart && d <= monthEnd
  }) ?? null
  const current = currentInvoice ? Number(currentInvoice.totalAmount || currentInvoice.amount || 0) : 0

  // ARREARS: unpaid balances on invoices from BEFORE billingMonth, grouped by age.
  const arrearsByAge = invoices.reduce((totals: { arrears30: number; arrears60: number; arrears90: number }, inv: any) => {
    const d = new Date(inv.billingPeriod || inv.dueDate || inv.createdAt || 0)
    if (d >= monthStart) return totals // skip current month and future
    if (inv.status === 'PAID') return totals
    const invTotal = Number(inv.totalAmount || inv.amount || 0)
    const invPaid  = Number(inv.paidAmount || 0)
    const outstanding = Math.max(0, invTotal - invPaid)
    const ageInDays = Math.floor((monthStart.getTime() - d.getTime()) / 86400000)
    if (ageInDays >= 90) totals.arrears90 += outstanding
    else if (ageInDays >= 60) totals.arrears60 += outstanding
    else if (ageInDays >= 30) totals.arrears30 += outstanding
    return totals
  }, { arrears30: 0, arrears60: 0, arrears90: 0 })
  const arrears = arrearsByAge.arrears30 + arrearsByAge.arrears60 + arrearsByAge.arrears90

  // ADJUSTMENT: net of debit/credit notes posted within billingMonth
  let adjDebit = 0
  let adjCredit = 0
  ;(c.ledgerEntries || []).forEach((le: any) => {
    const narr = (le.narration || '').toLowerCase()
    const isAdj = narr.includes('debit note') || narr.includes('credit note') ||
                  narr.includes('adjustment') || narr.includes('adj') ||
                  narr.includes('discount') || narr.includes('reversal')
    if (!isAdj) return
    const leDate = new Date(le.date || le.createdAt || 0)
    if (leDate >= monthStart && leDate <= monthEnd) {
      adjDebit  += Number(le.debit  || 0)
      adjCredit += Number(le.credit || 0)
    }
  })

  let adjustmentText = '0'
  let netAdjustment = 0
  if (adjDebit > adjCredit) {
    netAdjustment = adjDebit - adjCredit
    adjustmentText = `+${Math.round(netAdjustment)} Debit`
  } else if (adjCredit > adjDebit) {
    netAdjustment = -(adjCredit - adjDebit)
    adjustmentText = `-${Math.round(adjCredit - adjDebit)} Credit`
  }

  // PAYMENT COLLECTION: all non-adjustment payment credits posted within billingMonth
  // (includes both invoice-linked payments and signup / CPM posted payments where invoiceId is null)
  const paymentCollection = (c.ledgerEntries || []).reduce((sum: number, le: any) => {
    const credit = Number(le.credit || 0)
    if (credit <= 0) return sum
    const narr = (le.narration || '').toLowerCase()
    const isAdj = narr.includes('debit note') || narr.includes('credit note') ||
                  narr.includes('adjustment') || narr.includes('adj') ||
                  narr.includes('discount') || narr.includes('reversal')
    if (isAdj) return sum
    const leDate = new Date(le.date || le.createdAt || 0)
    if (leDate >= monthStart && leDate <= monthEnd) {
      return sum + credit
    }
    return sum
  }, 0)

  // BALANCE = Arrears + Current + netAdjustment (signed) − Payments
  const balanceAmount = arrears + current + netAdjustment - paymentCollection

  return {
    arrears30:         Math.round(arrearsByAge.arrears30),
    arrears60:         Math.round(arrearsByAge.arrears60),
    arrears90:         Math.round(arrearsByAge.arrears90),
    totalArrears:      Math.round(arrears),
    current:           Math.round(current),
    paymentCollection: Math.round(paymentCollection),
    adjustmentText,
    netAdjustment:     Math.round(netAdjustment),
    balanceAmount:     Math.round(balanceAmount),
  }
}

type AdjustmentRow = {
  customer: CustomerRecord
  ledgerEntry: {
    id: string
    narration: string
    debit: number
    credit: number
    date: string | null
    invoiceId: string | null
  }
}

type PaymentRow = {
  customer: CustomerRecord
  transaction: {
    id: string
    amount: number
    paymentMethod: string
    status: string
    createdAt: string | null
    refNumber?: string | null
    description?: string | null
    updatedBy?: string | null
  }
}

type BillingMetric = { houses: number; amount: number }
type BillingGroup = {
  arrears90: BillingMetric
  arrears60: BillingMetric
  arrears30: BillingMetric
  totalArrears: BillingMetric
  current: BillingMetric
  total: BillingMetric
}
type BillingSummary = {
  name: string
  target: BillingGroup
  adjustment: BillingGroup
  revisedTarget: BillingGroup
  paymentCollection: BillingGroup
  balance: BillingGroup
}

type IncentiveRow = {
  name: string
  numberOfSales: number
  incentiveAmount: number
  secondLastMonth: number
  lastMonth: number
  selectedMonth: number
  totalIncentive: number
}

const emptyBillingMetric = (): BillingMetric => ({ houses: 0, amount: 0 })
const emptyBillingGroup = (): BillingGroup => ({
  arrears90: emptyBillingMetric(),
  arrears60: emptyBillingMetric(),
  arrears30: emptyBillingMetric(),
  totalArrears: emptyBillingMetric(),
  current: emptyBillingMetric(),
  total: emptyBillingMetric(),
})

const billingColumns = ['House', 'Arrears 90 Days', 'Arrears 60 Days', 'Arrears 30 Days', 'Total Arrears', 'Current', 'Total'] as const
type BillingColumn = typeof billingColumns[number]
function billingMetric(group: BillingGroup, column: BillingColumn): BillingMetric {
  if (column === 'House') return group.total
  if (column === 'Arrears 90 Days') return group.arrears90
  if (column === 'Arrears 60 Days') return group.arrears60
  if (column === 'Arrears 30 Days') return group.arrears30
  if (column === 'Total Arrears') return group.totalArrears
  if (column === 'Current') return group.current
  return group.total
}

export function ReportsView({ 
  customers, 
  users = [],
  initialView = 'status',
  userRole = 'SUPER_ADMIN'
}: { 
  customers: CustomerRecord[]
  users?: any[]
  initialView?: string 
  userRole?: string
}) {
  const searchParams = useSearchParams()
  const router = useRouter()
  const viewParam = searchParams.get('view') || initialView || 'status'

  // Map URL parameter to active category ID
  const activeCategory = React.useMemo(() => {
    switch (viewParam.toLowerCase()) {
      case 'status': return 'STATUS'
      case 'sales': return 'SALES'
      case 'receivable': return 'RECEIVABLE'
      case 'adjustment': return 'ADJUSTMENT'
      case 'payments': return 'PAYMENTS'
      case 'billing': return 'BILLING'
      case 'sales-incentive': return 'SALES_INCENTIVE'
      case 'om-incentive': return 'OM_INCENTIVE'
      case 'register': return 'REGISTER'
      case 'connectivity': return 'CONNECTIVITY'
      case 'system-brands':
      case 'system_brands':
      case 'inverter-brands':
      case 'inverter_brands':
      case 'battery-brands':
      case 'battery_brands':
      case 'panel-brands':
      case 'panel_brands': return 'SYSTEM_BRANDS'
      default: return 'STATUS'
    }
  }, [viewParam])

  const isBrandReport = activeCategory === 'SYSTEM_BRANDS'

  const [hasSearched, setHasSearched] = React.useState(false)
  const [selectedStatus, setSelectedStatus] = React.useState<string>('ALL')
  const [selectedAdjustmentType, setSelectedAdjustmentType] = React.useState<string>('ALL')
  const [selectedCustomerType, setSelectedCustomerType] = React.useState<string>('ALL')
  const [selectedAccountExecutive, setSelectedAccountExecutive] = React.useState<string>('ALL')
  const [selectedCity, setSelectedCity] = React.useState<string>('ALL')
  const [selectedArea, setSelectedArea] = React.useState<string>('ALL')
  const [selectedSubArea, setSelectedSubArea] = React.useState<string>('ALL')
  const [dateFrom, setDateFrom] = React.useState<string>('')
  const [dateTo, setDateTo] = React.useState<string>('')
  const [searchQuery, setSearchQuery] = React.useState<string>('')
  // RECEIVABLE: false = hide zero balance (show only due), true = show all including zero
  const [includeZeroNegative, setIncludeZeroNegative] = React.useState<boolean>(false)
  // RECEIVABLE: Invoice month filter (YYYY-MM format)
  const [invoiceMonth, setInvoiceMonth] = React.useState<string>(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  })
  // SALES: expanded AE name for drill-down
  const [expandedAE, setExpandedAE] = React.useState<string | null>(null)
  const [sortConfig, setSortConfig] = React.useState<SortConfig>(null)

  React.useEffect(() => {
    setSortConfig(null)
  }, [activeCategory])

  const toggleSort = React.useCallback((key: string) => {
    setSortConfig((prev) => {
      if (prev?.key === key) {
        return { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
      }
      return { key, direction: 'asc' }
    })
  }, [])

  const sortList = React.useCallback(
    <T,>(items: T[], getVal: (item: T, key: string) => string | number): T[] => {
      if (!sortConfig) return items
      const dir = sortConfig.direction === 'asc' ? 1 : -1
      return [...items].sort((a, b) => {
        const av = getVal(a, sortConfig.key)
        const bv = getVal(b, sortConfig.key)
        if (typeof av === 'number' && typeof bv === 'number') {
          return (av - bv) * dir
        }
        return String(av ?? '').localeCompare(String(bv ?? ''), undefined, { numeric: true }) * dir
      })
    },
    [sortConfig]
  )

  const [appliedFilters, setAppliedFilters] = React.useState<{
    status: string
    customerType: string
    accountExecutive: string
    city: string
    area: string
    subArea: string
    dateFrom: string
    dateTo: string
    searchQuery: string
    includeZeroNegative: boolean
    invoiceMonth: string
    adjustmentType: string
  }>({
    status: 'ALL',
    customerType: 'ALL',
    accountExecutive: 'ALL',
    city: 'ALL',
    area: 'ALL',
    subArea: 'ALL',
    dateFrom: '',
    dateTo: '',
    searchQuery: '',
    includeZeroNegative: false,
    invoiceMonth: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`,
    adjustmentType: 'ALL',
  })

  // Unique Lists for Dropdowns
  const cities = React.useMemo(() => {
    return Array.from(new Set(customers.map((c) => c.city).filter(Boolean))).sort()
  }, [customers])

  const areas = React.useMemo(() => {
    return Array.from(new Set(customers.map((c) => c.area).filter(Boolean))).sort()
  }, [customers])

  const subAreas = React.useMemo(() => {
    return Array.from(new Set(customers.map((c) => c.subArea).filter(Boolean))).sort()
  }, [customers])

  const customerTypes = React.useMemo(() => {
    return Array.from(new Set(customers.map((c) => c.customerType).filter(Boolean))).sort()
  }, [customers])

  const aeOptions = React.useMemo(() => {
    const names = new Set(
      users
        .filter((u) => u.role === 'SALES' && u.fullName && u.fullName.trim())
        .map((u) => u.fullName.trim())
    )
    if (names.size === 0) {
      customers.forEach((c) => {
        if (c.accountExecutive?.role === 'SALES' && c.accountExecutive?.fullName) {
          names.add(c.accountExecutive.fullName.trim())
        }
      })
    }
    return Array.from(names).sort()
  }, [customers, users])

  // Category counts
  const categoryCounts = React.useMemo(() => {
    return {
      STATUS: customers.length,
      SALES: customers.filter((c) => c.packagePlan !== null).length,
      CONNECTIVITY: customers.filter((c) => ['CONNECTION_ACTIVE', 'FOC_CONNECTION', 'IN_HOUSE_CONNECTION'].includes(c.status)).length,
      RECEIVABLE: customers.filter((c) => {
        const { balanceAmount } = computeCustomerFinancials(c)
        return (c.status || '').toUpperCase() === 'CONNECTION_ACTIVE' && c.packagePlan && balanceAmount > 0
      }).length,
      ADJUSTMENT: customers.filter((c) =>
        c.ledgerEntries && c.ledgerEntries.some((l: any) => {
          const narr = (l.narration || '').toLowerCase()
          return narr.includes('debit note') || narr.includes('credit note')
        })
      ).length,
      PAYMENTS: customers.reduce((sum, c) => {
        const postedCount = (c.ledgerEntries || []).filter((le: any) => {
          if (Number(le.credit || 0) <= 0) return false
          const narr = (le.narration || '').toLowerCase()
          return !(
            narr.includes('debit note') ||
            narr.includes('credit note') ||
            narr.includes('adjustment') ||
            narr.includes('adj') ||
            narr.includes('discount') ||
            narr.includes('reversal')
          )
        }).length
        const unpostedOrDeletedCount = (c.transactions || []).filter(
          (t: any) =>
            (t.status === 'UNPOSTED_PAYMENT' || t.status === 'DELETED') &&
            Number(t.amount || 0) > 0
        ).length
        return sum + postedCount + unpostedOrDeletedCount
      }, 0),
      BILLING: customers.filter((c) => Boolean(c.packagePlan)).length,
      SALES_INCENTIVE: customers.filter((c) => Boolean(c.packagePlan)).length,
      OM_INCENTIVE: customers.filter((c) => Boolean(c.solarSystem?.lastAuditDate)).length,
      SYSTEM_BRANDS: customers.filter((c) => ['CONNECTION_ACTIVE', 'FOC_CONNECTION', 'IN_HOUSE_CONNECTION'].includes(c.status) && Boolean(c.solarSystem?.inverterBrand || c.solarSystem?.batteryBrand || c.solarSystem?.panelBrand)).length,
      REGISTER: customers.length,
    }
  }, [customers])

// CONNECTIVITY REPORT COMPUTATION
  const connectivityData = React.useMemo(() => {
    let openingBalance = 0
    let newSale = 0
    let tempBlocked = 0
    let permBlocked = 0
    let nonPaymentBlocked = 0

    const now = new Date()
    const selectedDate = new Date(appliedFilters.invoiceMonth + '-01')
    const monthStart = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1)
    let monthEnd = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1, 0, 23, 59, 59, 999)

    // Capping at current local date/time if selected month is the active month
    if (selectedDate.getFullYear() === now.getFullYear() && selectedDate.getMonth() === now.getMonth()) {
      monthEnd = now
    }

    const isActive = (s: string) => ['CONNECTION_ACTIVE', 'FOC_CONNECTION', 'IN_HOUSE_CONNECTION'].includes(s)
    const isTemp = (s: string) => s === 'TEMPORARY_BLOCKED'
    const isPerm = (s: string) => s === 'PERMANENT_DISCONNECTION'
    const isNonPay = (s: string) => s === 'NON_PAYMENT_BLOCKED'

    customers.forEach(c => {
      if (appliedFilters.city !== 'ALL' && c.city?.toLowerCase() !== appliedFilters.city.toLowerCase()) return
      if (appliedFilters.area !== 'ALL' && c.area?.toLowerCase() !== appliedFilters.area.toLowerCase()) return
      if (appliedFilters.subArea !== 'ALL' && c.subArea?.toLowerCase() !== appliedFilters.subArea.toLowerCase()) return

      let statusAtStart = ''
      const isActivatedBeforeMonth = c.activationDate && new Date(c.activationDate) < monthStart
      const isActivatedDuringMonth = c.activationDate && new Date(c.activationDate) >= monthStart && new Date(c.activationDate) <= monthEnd

      if (isActivatedBeforeMonth) {
        statusAtStart = 'CONNECTION_ACTIVE'
        // Find all status changes before this month (using h.newStatus to catch bulk updates)
        const pastHistories = (c.customerHistory || []).filter((h: any) => h.newStatus && new Date(h.createdAt) < monthStart)
        if (pastHistories.length > 0) {
          const lastHistory = pastHistories[pastHistories.length - 1]
          statusAtStart = lastHistory.newStatus
        }
        if (isActive(statusAtStart)) {
          openingBalance++
        }
      }

      if (isActivatedDuringMonth) {
        newSale++
        statusAtStart = 'CONNECTION_ACTIVE'
      }

      // If never activated before or during this month, skip
      if (!isActivatedBeforeMonth && !isActivatedDuringMonth) {
        return
      }

      let statusAtEnd = statusAtStart
      // Find all status changes during the month
      const monthHistories = (c.customerHistory || []).filter((h: any) => h.newStatus && new Date(h.createdAt) >= monthStart && new Date(h.createdAt) <= monthEnd)
      
      if (monthHistories.length > 0) {
        statusAtEnd = monthHistories[monthHistories.length - 1].newStatus
      } else if (isActivatedDuringMonth) {
        statusAtEnd = c.status || 'CONNECTION_ACTIVE' 
      }

      const wasActiveStart = isActive(statusAtStart)
      const wasActiveEnd = isActive(statusAtEnd)

      if (wasActiveStart && !wasActiveEnd) {
        // Active -> Blocked
        if (isTemp(statusAtEnd)) tempBlocked++
        else if (isPerm(statusAtEnd)) permBlocked++
        else if (isNonPay(statusAtEnd)) nonPaymentBlocked++
      } else if (!wasActiveStart && wasActiveEnd) {
        // Blocked -> Active
        if (isTemp(statusAtStart)) tempBlocked--
        else if (isPerm(statusAtStart)) permBlocked--
        else if (isNonPay(statusAtStart)) nonPaymentBlocked--
      } else if (!wasActiveStart && !wasActiveEnd && statusAtStart !== statusAtEnd) {
        // Blocked A -> Blocked B
        if (isTemp(statusAtStart)) tempBlocked--
        else if (isPerm(statusAtStart)) permBlocked--
        else if (isNonPay(statusAtStart)) nonPaymentBlocked--

        if (isTemp(statusAtEnd)) tempBlocked++
        else if (isPerm(statusAtEnd)) permBlocked++
        else if (isNonPay(statusAtEnd)) nonPaymentBlocked++
      }
    })

    const totalBlocked = tempBlocked + permBlocked + nonPaymentBlocked
    const netActive = openingBalance + newSale - totalBlocked

    return { openingBalance, newSale, tempBlocked, permBlocked, nonPaymentBlocked, totalBlocked, netActive }
  }, [customers, appliedFilters])

  // Filtered dataset - only computed after user clicks search
  const filteredCustomers = React.useMemo(() => {
    if (!hasSearched) return []

    return customers.filter((c) => {
      // Category-specific base conditions
      if (activeCategory === 'SALES' && !c.packagePlan) return false
      if (activeCategory === 'SYSTEM_BRANDS') {
        if (!['CONNECTION_ACTIVE', 'FOC_CONNECTION', 'IN_HOUSE_CONNECTION'].includes(c.status)) return false
        if (!c.solarSystem?.inverterBrand && !c.solarSystem?.batteryBrand && !c.solarSystem?.panelBrand) return false
      }
      
      if (activeCategory === 'RECEIVABLE') {
        // RECEIVABLE: only CONNECTION_ACTIVE customers
        const statusUpper = (c.status || '').toUpperCase()
        if (statusUpper !== 'CONNECTION_ACTIVE') return false

        // Must have a package plan to have a bill
        if (!c.packagePlan) return false

        const { balanceAmount } = computeCustomerFinancials(c, appliedFilters.invoiceMonth)
        // Default (unchecked): show ALL active customers including zero balance
        // Checked: hide zero/negative balance — show only those with outstanding due
        if (appliedFilters.includeZeroNegative && balanceAmount <= 0) return false
      }

      if (activeCategory === 'ADJUSTMENT') {
        // ADJUSTMENT uses filteredAdjustmentRows (per-LedgerEntry expansion), not filteredCustomers.
        // Skip this customer from filteredCustomers when ADJUSTMENT is active.
        return false
      }

      if (activeCategory === 'PAYMENTS') {
        // PAYMENTS uses filteredPaymentRows (per-transaction expansion), not filteredCustomers.
        return false
      }

      if (activeCategory === 'BILLING') return false

      // Status Dropdown Filter
      if ((activeCategory !== 'SALES' && activeCategory !== 'CONNECTIVITY') && activeCategory !== 'RECEIVABLE' && appliedFilters.status !== 'ALL' && c.status !== appliedFilters.status) return false

      // Location filters
      if (appliedFilters.city !== 'ALL' && c.city?.toLowerCase() !== appliedFilters.city.toLowerCase()) return false
      if (appliedFilters.area !== 'ALL' && c.area?.toLowerCase() !== appliedFilters.area.toLowerCase()) return false
      if (appliedFilters.subArea !== 'ALL' && c.subArea?.toLowerCase() !== appliedFilters.subArea.toLowerCase()) return false

      // Filters only for non-brand categories
      if (!isBrandReport) {
        // Customer Type Dropdown Filter
        if ((activeCategory !== 'SALES' && activeCategory !== 'CONNECTIVITY') && activeCategory !== 'RECEIVABLE' && appliedFilters.customerType !== 'ALL' && c.customerType?.toUpperCase() !== appliedFilters.customerType.toUpperCase()) return false

        // Account Executive Filter
        if ((activeCategory !== 'SALES' && activeCategory !== 'CONNECTIVITY') && activeCategory !== 'RECEIVABLE' && appliedFilters.accountExecutive !== 'ALL') {
          const name = (c.accountExecutive?.fullName || c.accountExecutiveName || 'Unassigned').toLowerCase()
          if (name !== appliedFilters.accountExecutive.toLowerCase()) return false
        }

        // Date filter (only for non-RECEIVABLE categories)
        if (activeCategory !== 'RECEIVABLE') {
          // For SALES, filter by signupDate or activationDate
          const refDate = c.signupDate || c.activationDate
          if (appliedFilters.dateFrom && refDate) {
            if (new Date(refDate) < new Date(appliedFilters.dateFrom)) return false
          }
          if (appliedFilters.dateTo && refDate) {
            const to = new Date(appliedFilters.dateTo)
            to.setHours(23, 59, 59, 999)
            if (new Date(refDate) > to) return false
          }
        }

        // Search query (supports live typing after report is loaded)
        const activeSearch = (searchQuery || appliedFilters.searchQuery).trim()
        if (activeCategory !== 'SALES' && activeCategory !== 'CONNECTIVITY' && activeSearch) {
          const q = activeSearch.toLowerCase()
          const match =
            c.fullName?.toLowerCase().includes(q) ||
            c.customerCode?.toLowerCase().includes(q) ||
            c.crfNumber?.toLowerCase().includes(q) ||
            c.contactNumber?.toLowerCase().includes(q) ||
            c.pocNumber?.toLowerCase().includes(q) ||
            c.cnic?.toLowerCase().includes(q) ||
            c.address?.toLowerCase().includes(q) ||
            c.city?.toLowerCase().includes(q) ||
            c.area?.toLowerCase().includes(q) ||
            c.customerType?.toLowerCase().includes(q) ||
            c.packagePlan?.packageTier?.toLowerCase().includes(q)
          if (!match) return false
        }
      }

      return true
    })
  }, [customers, activeCategory, hasSearched, appliedFilters, isBrandReport])

  const filteredAdjustmentRows = React.useMemo((): AdjustmentRow[] => {
    if (!hasSearched || activeCategory !== 'ADJUSTMENT') return []

    const rows: AdjustmentRow[] = []

    for (const c of customers) {
      if (appliedFilters.city !== 'ALL' && c.city?.toLowerCase() !== appliedFilters.city.toLowerCase()) continue
      if (appliedFilters.area !== 'ALL' && c.area?.toLowerCase() !== appliedFilters.area.toLowerCase()) continue
      if (appliedFilters.subArea !== 'ALL' && c.subArea?.toLowerCase() !== appliedFilters.subArea.toLowerCase()) continue

      if (appliedFilters.dateFrom && c.signupDate) {
        if (new Date(c.signupDate) < new Date(appliedFilters.dateFrom)) continue
      }
      if (appliedFilters.dateTo && c.signupDate) {
        const to = new Date(appliedFilters.dateTo)
        to.setHours(23, 59, 59, 999)
        if (new Date(c.signupDate) > to) continue
      }

      if (appliedFilters.searchQuery.trim()) {
        const q = appliedFilters.searchQuery.toLowerCase().trim()
        const match =
          c.fullName?.toLowerCase().includes(q) ||
          c.customerCode?.toLowerCase().includes(q) ||
          c.crfNumber?.toLowerCase().includes(q) ||
          c.contactNumber?.toLowerCase().includes(q) ||
          c.pocNumber?.toLowerCase().includes(q) ||
          c.cnic?.toLowerCase().includes(q)
        if (!match) continue
      }

      for (const le of c.ledgerEntries || []) {
        const narr = (le.narration || '').toLowerCase()
        const isDebitNote = narr.includes('debit note')
        const isCreditNote = narr.includes('credit note')
        if (!isDebitNote && !isCreditNote) continue

        const type = appliedFilters.adjustmentType
        if (type === 'DEBIT_NOTE' && !isDebitNote) continue
        if (type === 'CREDIT_NOTE' && !isCreditNote) continue

        rows.push({
          customer: c,
          ledgerEntry: {
            id: le.id,
            narration: le.narration,
            debit: Number(le.debit || 0),
            credit: Number(le.credit || 0),
            date: le.date || le.createdAt || null,
            invoiceId: le.invoiceId || null,
          },
        })
      }
    }

    return rows
  }, [customers, activeCategory, hasSearched, appliedFilters])

  // Unposted payment selection & posting state (Payments Report)
  const [selectedUnpostedIds, setSelectedUnpostedIds] = React.useState<string[]>([])
  const [isPostingPayments, setIsPostingPayments] = React.useState(false)
  const [postFeedback, setPostFeedback] = React.useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const toggleUnpostedSelection = (txId: string) => {
    setSelectedUnpostedIds((prev) =>
      prev.includes(txId) ? prev.filter((id) => id !== txId) : [...prev, txId]
    )
  }

  const handlePostSelectedPayments = async () => {
    if (selectedUnpostedIds.length === 0 || isPostingPayments) return
    setIsPostingPayments(true)
    setPostFeedback(null)
    let postedCount = 0
    const errors: string[] = []
    for (const txId of selectedUnpostedIds) {
      const res = await postTransaction(txId)
      if (res?.success) {
        postedCount++
      } else {
        errors.push(res?.error || 'Failed to post transaction.')
      }
    }
    setIsPostingPayments(false)
    setSelectedUnpostedIds([])
    if (postedCount > 0) {
      setPostFeedback({
        type: errors.length > 0 ? 'error' : 'success',
        text: `Posted ${postedCount} payment(s) to Customer Ledger.${errors.length > 0 ? ` ${errors.length} failed: ${errors[0]}` : ''}`,
      })
      router.refresh()
    } else if (errors.length > 0) {
      setPostFeedback({ type: 'error', text: errors[0] })
    }
  }

  const handleDeleteSelectedPayments = async () => {
    if (selectedUnpostedIds.length === 0 || isPostingPayments) return
    setIsPostingPayments(true)
    setPostFeedback(null)
    let deletedCount = 0
    const errors: string[] = []
    for (const txId of selectedUnpostedIds) {
      const res = await deleteTransaction(txId)
      if (res?.success) {
        deletedCount++
      } else {
        errors.push(res?.error || 'Failed to delete transaction.')
      }
    }
    setIsPostingPayments(false)
    setSelectedUnpostedIds([])
    if (deletedCount > 0) {
      setPostFeedback({
        type: errors.length > 0 ? 'error' : 'success',
        text: `Marked ${deletedCount} payment(s) as DELETED.${errors.length > 0 ? ` ${errors.length} failed: ${errors[0]}` : ''}`,
      })
      router.refresh()
    } else if (errors.length > 0) {
      setPostFeedback({ type: 'error', text: errors[0] })
    }
  }

  // Per-payment rows for Payments Report (Unposted Transactions + Posted LedgerEntries)
  const filteredPaymentRows = React.useMemo((): PaymentRow[] => {
    if (!hasSearched || activeCategory !== 'PAYMENTS') return []

    const rows: PaymentRow[] = []

    for (const c of customers) {
      // Location filters
      if (appliedFilters.city !== 'ALL' && c.city?.toLowerCase() !== appliedFilters.city.toLowerCase()) continue
      if (appliedFilters.area !== 'ALL' && c.area?.toLowerCase() !== appliedFilters.area.toLowerCase()) continue
      if (appliedFilters.subArea !== 'ALL' && c.subArea?.toLowerCase() !== appliedFilters.subArea.toLowerCase()) continue

      const q = appliedFilters.searchQuery.trim().toLowerCase()
      const customerMatches =
        !q ||
        c.fullName?.toLowerCase().includes(q) ||
        c.customerCode?.toLowerCase().includes(q) ||
        c.crfNumber?.toLowerCase().includes(q) ||
        c.contactNumber?.toLowerCase().includes(q) ||
        c.pocNumber?.toLowerCase().includes(q) ||
        c.cnic?.toLowerCase().includes(q)

      // 1. Unposted & Deleted payment transactions (Receipt # PRV-... generated immediately on entry)
      for (const t of c.transactions || []) {
        if (t.status !== 'UNPOSTED_PAYMENT' && t.status !== 'DELETED') continue
        const amount = Number(t.amount || 0)
        if (amount <= 0) continue

        const generatedRef = `PRV-${String(t.id).slice(0, 8).toUpperCase()}`
        if (!customerMatches && !generatedRef.toLowerCase().includes(q)) continue

        const txDate = new Date(t.createdAt || t.date || 0)
        if (appliedFilters.dateFrom && txDate < new Date(appliedFilters.dateFrom)) continue
        if (appliedFilters.dateTo) {
          const to = new Date(appliedFilters.dateTo)
          to.setHours(23, 59, 59, 999)
          if (txDate > to) continue
        }

        const parts = (t.paymentMethod || '').split('|')
        const isStructured = parts[0] === 'PAYMENT'
        const cleanMode = isStructured ? (parts[1] || 'Cash') : (parts[0]?.trim() || 'Cash')
        const updatedBy = isStructured
          ? (parts[2] || c.accountExecutive?.fullName || c.accountExecutiveName || null)
          : (c.accountExecutive?.fullName || c.accountExecutiveName || null)
        const cleanDesc = isStructured
          ? (parts.slice(3).join(' | ').trim() || 'Pending Finance Verification')
          : (parts.slice(1).join(' | ').trim() || 'Pending Finance Verification')

        rows.push({
          customer: c,
          transaction: {
            id: t.id,
            amount,
            paymentMethod: cleanMode,
            status: t.status === 'DELETED' ? 'DELETED' : 'UNPOSTED',
            createdAt: t.createdAt || t.date || null,
            refNumber: generatedRef,
            description: cleanDesc,
            updatedBy,
          },
        })
      }

      // 2. Posted payment LedgerEntries (credit > 0, excluding credit-note/adjustment entries)
      for (const le of c.ledgerEntries || []) {
        const credit = Number(le.credit || 0)
        if (credit <= 0) continue

        const narr = le.narration || ''
        const narrLower = narr.toLowerCase()
        const isAdj =
          narrLower.includes('debit note') ||
          narrLower.includes('credit note') ||
          narrLower.includes('adjustment') ||
          narrLower.includes('adj') ||
          narrLower.includes('discount') ||
          narrLower.includes('reversal')
        if (isAdj) continue

        const receiptRef = le.refNumber || null
        if (!customerMatches && !(receiptRef && receiptRef.toLowerCase().includes(q))) continue

        const payDate = new Date(le.date || le.createdAt || 0)
        if (appliedFilters.dateFrom && payDate < new Date(appliedFilters.dateFrom)) continue
        if (appliedFilters.dateTo) {
          const to = new Date(appliedFilters.dateTo)
          to.setHours(23, 59, 59, 999)
          if (payDate > to) continue
        }

        // Extract clean payment mode from narration (e.g. "(Cash)", "(Bank Transfer)", "via IBFT")
        const extractedMode =
          narr.match(/\(([^)]+)\)/)?.[1]?.trim() ||
          narr.match(/\bvia\s+([^|\-:]+)/i)?.[1]?.trim() ||
          'Cash/Bank'

        rows.push({
          customer: c,
          transaction: {
            id: le.id,
            amount: credit,
            paymentMethod: extractedMode,
            status: 'POSTED',
            createdAt: le.date || le.createdAt || null,
            refNumber: receiptRef,
            description: narr || null,
            updatedBy: c.accountExecutive?.fullName || c.accountExecutiveName || null,
          },
        })
      }
    }

    // Show UNPOSTED entries at the top so Finance sees pending items first
    return rows.sort((a, b) => {
      if (a.transaction.status === 'UNPOSTED' && b.transaction.status !== 'UNPOSTED') return -1
      if (a.transaction.status !== 'UNPOSTED' && b.transaction.status === 'UNPOSTED') return 1
      return new Date(b.transaction.createdAt || 0).getTime() - new Date(a.transaction.createdAt || 0).getTime()
    })
  }, [customers, activeCategory, hasSearched, appliedFilters])

  const billingSummaryRows = React.useMemo((): BillingSummary[] => {
    if (!hasSearched || activeCategory !== 'BILLING') return []

    const summaries = new Map<string, BillingSummary>()
    for (const c of customers) {
      if (!c.packagePlan) continue
      if (appliedFilters.city !== 'ALL' && c.city?.toLowerCase() !== appliedFilters.city.toLowerCase()) continue
      if (appliedFilters.area !== 'ALL' && c.area?.toLowerCase() !== appliedFilters.area.toLowerCase()) continue
      if (appliedFilters.subArea !== 'ALL' && c.subArea?.toLowerCase() !== appliedFilters.subArea.toLowerCase()) continue
      if (appliedFilters.dateFrom && c.signupDate && new Date(c.signupDate) < new Date(appliedFilters.dateFrom)) continue
      if (appliedFilters.dateTo && c.signupDate) {
        const dateTo = new Date(appliedFilters.dateTo)
        dateTo.setHours(23, 59, 59, 999)
        if (new Date(c.signupDate) > dateTo) continue
      }
      if (appliedFilters.searchQuery.trim()) {
        const query = appliedFilters.searchQuery.toLowerCase().trim()
        const searchable = [c.fullName, c.customerCode, c.crfNumber, c.contactNumber, c.pocNumber, c.cnic, c.address, c.city, c.area]
        if (!searchable.some((value) => value?.toLowerCase().includes(query))) continue
      }

      const name = c.accountExecutive?.fullName || c.accountExecutiveName || 'Unassigned'
      if (!summaries.has(name)) {
        summaries.set(name, {
          name,
          target: emptyBillingGroup(),
          adjustment: emptyBillingGroup(),
          revisedTarget: emptyBillingGroup(),
          paymentCollection: emptyBillingGroup(),
          balance: emptyBillingGroup(),
        })
      }
      const summary = summaries.get(name)!
      const financials = computeCustomerFinancials(c, appliedFilters.invoiceMonth)
      const add = (metric: BillingMetric, amount: number) => {
        metric.houses += amount > 0 ? 1 : 0
        metric.amount += amount
      }
      const target = summary.target
      add(target.arrears90, financials.arrears90)
      add(target.arrears60, financials.arrears60)
      add(target.arrears30, financials.arrears30)
      add(target.totalArrears, financials.totalArrears)
      add(target.current, financials.current)
      add(target.total, financials.totalArrears + financials.current)

      const adjustment = financials.netAdjustment
      add(summary.adjustment.current, adjustment)
      add(summary.adjustment.total, adjustment)
      add(summary.revisedTarget.arrears90, financials.arrears90)
      add(summary.revisedTarget.arrears60, financials.arrears60)
      add(summary.revisedTarget.arrears30, financials.arrears30)
      add(summary.revisedTarget.totalArrears, financials.totalArrears)
      add(summary.revisedTarget.current, financials.current + adjustment)
      add(summary.revisedTarget.total, financials.totalArrears + financials.current + adjustment)
      add(summary.paymentCollection.current, financials.paymentCollection)
      add(summary.paymentCollection.total, financials.paymentCollection)
      add(summary.balance.current, financials.balanceAmount)
      add(summary.balance.total, financials.balanceAmount)
    }
    return Array.from(summaries.values()).sort((a, b) => a.name.localeCompare(b.name))
  }, [customers, activeCategory, hasSearched, appliedFilters])

  const incentiveRows = React.useMemo((): IncentiveRow[] => {
    if (!hasSearched || !['SALES_INCENTIVE', 'OM_INCENTIVE'].includes(activeCategory)) return []
    const selected = new Date(`${invoiceMonth}-01T00:00:00`)
    const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    const selectedKey = monthKey(selected)
    const last = new Date(selected.getFullYear(), selected.getMonth() - 1, 1)
    const secondLast = new Date(selected.getFullYear(), selected.getMonth() - 2, 1)
    const lastKey = monthKey(last)
    const secondLastKey = monthKey(secondLast)
    const rows = new Map<string, { current: number; last: number; secondLast: number }>()

    for (const customer of customers) {
      const dateValue = activeCategory === 'OM_INCENTIVE'
        ? customer.solarSystem?.lastAuditDate
        : customer.signupDate || customer.activationDate
      if (!dateValue) continue
      if (appliedFilters.city !== 'ALL' && customer.city?.toLowerCase() !== appliedFilters.city.toLowerCase()) continue
      if (appliedFilters.area !== 'ALL' && customer.area?.toLowerCase() !== appliedFilters.area.toLowerCase()) continue
      if (appliedFilters.subArea !== 'ALL' && customer.subArea?.toLowerCase() !== appliedFilters.subArea.toLowerCase()) continue
      const name = activeCategory === 'OM_INCENTIVE'
        ? customer.assignedInstaller?.fullName || 'Unassigned O&M'
        : customer.accountExecutive?.fullName || customer.accountExecutiveName || 'Unassigned'
      const key = monthKey(new Date(dateValue))
      if (![selectedKey, lastKey, secondLastKey].includes(key)) continue
      const item = rows.get(name) || { current: 0, last: 0, secondLast: 0 }
      if (key === selectedKey) item.current += 1
      if (key === lastKey) item.last += 1
      if (key === secondLastKey) item.secondLast += 1
      rows.set(name, item)
    }

    return Array.from(rows.entries()).map(([name, counts]) => {
      const rate = activeCategory === 'OM_INCENTIVE'
        ? counts.current >= 192 ? 225 : counts.current >= 144 ? 200 : counts.current >= 96 ? 150 : 100
        : counts.current >= 96 ? 1600 : counts.current >= 48 ? 1200 : counts.current >= 36 ? 1000 : 800
      const incentiveAmount = counts.current * rate
      const selectedMonth = incentiveAmount * 0.5
      return {
        name,
        numberOfSales: counts.current,
        incentiveAmount,
        secondLastMonth: counts.secondLast * rate * 0.25,
        lastMonth: counts.last * rate * 0.25,
        selectedMonth,
        totalIncentive: incentiveAmount,
      }
    }).sort((a, b) => a.name.localeCompare(b.name))
  }, [customers, activeCategory, hasSearched, appliedFilters, invoiceMonth])

  const aeSummaryList = React.useMemo(() => {
    const map = new Map<string, any>()
    
    aeOptions.forEach(name => {
      map.set(name, {
        name,
        salesTarget: 0,
        newSaleActive: 0,
        tempBlocked: 0,
        permBlocked: 0,
        nonPaymentBlocked: 0,
        totalBlocked: 0,
        balanceTarget: 0,
        amountPayable: 0,
        paidAmount: 0,
      })
    })

    const sourceCustomers = hasSearched ? filteredCustomers : customers.filter(c => c.packagePlan)

    sourceCustomers.forEach((c) => {
      const aeName = c.accountExecutive?.fullName || c.accountExecutiveName || ''
      if (aeName && map.has(aeName)) {
        const item = map.get(aeName)
        const st = (c.status || '').toUpperCase()

        if (['CONNECTION_ACTIVE', 'FOC_CONNECTION', 'IN_HOUSE_CONNECTION'].includes(st)) {
          item.newSaleActive++
        } else if (st === 'TEMPORARY_BLOCKED') {
          item.tempBlocked++
          item.totalBlocked++
        } else if (st === 'PERMANENT_DISCONNECTION') {
          item.permBlocked++
          item.totalBlocked++
        } else if (st === 'NON_PAYMENT_BLOCKED') {
          item.nonPaymentBlocked++
          item.totalBlocked++
        }

        item.amountPayable += Number(c.packagePlan?.totalAmount || 0)
        item.paidAmount += Number(c.packagePlan?.paidAmount || 0)
      }
    })

    return Array.from(map.values()).map((ae) => {
      let target = 24
      if (ae.newSaleActive > 48) target = 96
      else if (ae.newSaleActive > 36) target = 48
      else if (ae.newSaleActive > 24) target = 36

      const balanceTarget = Math.max(0, target - ae.newSaleActive)
      const achievedPct = target > 0 ? (ae.newSaleActive / target) * 100 : 0

      return {
        ...ae,
        salesTarget: target,
        balanceTarget,
        achievedPct,
      }
    })
  }, [filteredCustomers, customers, hasSearched, aeOptions])

  const aeTotals = React.useMemo(() => {
    return aeSummaryList.reduce(
      (acc, curr) => ({
        salesTarget: acc.salesTarget + curr.salesTarget,
        newSaleActive: acc.newSaleActive + curr.newSaleActive,
        tempBlocked: acc.tempBlocked + curr.tempBlocked,
        permBlocked: acc.permBlocked + curr.permBlocked,
        nonPaymentBlocked: acc.nonPaymentBlocked + curr.nonPaymentBlocked,
        totalBlocked: acc.totalBlocked + curr.totalBlocked,
        balanceTarget: acc.balanceTarget + curr.balanceTarget,
        amountPayable: acc.amountPayable + curr.amountPayable,
        paidAmount: acc.paidAmount + curr.paidAmount,
      }),
      {
        salesTarget: 0,
        newSaleActive: 0,
        tempBlocked: 0,
        permBlocked: 0,
        nonPaymentBlocked: 0,
        totalBlocked: 0,
        balanceTarget: 0,
        amountPayable: 0,
        paidAmount: 0,
      }
    )
  }, [aeSummaryList])

  const topInverterBrands = React.useMemo(() => {
    if (activeCategory !== 'SYSTEM_BRANDS') return []
    const brandMap = new Map<string, { brand: string; count: number }>()
    const activeCustomers = customers.filter(c => ['CONNECTION_ACTIVE', 'FOC_CONNECTION', 'IN_HOUSE_CONNECTION'].includes(c.status))
    const sourceList = hasSearched 
      ? filteredCustomers.filter(c => ['CONNECTION_ACTIVE', 'FOC_CONNECTION', 'IN_HOUSE_CONNECTION'].includes(c.status)) 
      : activeCustomers

    sourceList.forEach(c => {
      const brand = c.solarSystem?.inverterBrand
      if (brand && brand.trim() && brand !== '-' && brand.toLowerCase() !== 'n/a') {
        const clean = brand.trim()
        const existing = brandMap.get(clean) || { brand: clean, count: 0 }
        existing.count += 1
        brandMap.set(clean, existing)
      }
    })
    return Array.from(brandMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 10)
  }, [customers, filteredCustomers, hasSearched, activeCategory])

  const topBatteryBrands = React.useMemo(() => {
    if (activeCategory !== 'SYSTEM_BRANDS') return []
    const brandMap = new Map<string, { brand: string; count: number }>()
    const activeCustomers = customers.filter(c => ['CONNECTION_ACTIVE', 'FOC_CONNECTION', 'IN_HOUSE_CONNECTION'].includes(c.status))
    const sourceList = hasSearched 
      ? filteredCustomers.filter(c => ['CONNECTION_ACTIVE', 'FOC_CONNECTION', 'IN_HOUSE_CONNECTION'].includes(c.status)) 
      : activeCustomers

    sourceList.forEach(c => {
      const brand = c.solarSystem?.batteryBrand
      if (brand && brand.trim() && brand !== '-' && brand.toLowerCase() !== 'n/a') {
        const clean = brand.trim()
        const existing = brandMap.get(clean) || { brand: clean, count: 0 }
        existing.count += 1
        brandMap.set(clean, existing)
      }
    })
    return Array.from(brandMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 10)
  }, [customers, filteredCustomers, hasSearched, activeCategory])

  const topPanelBrands = React.useMemo(() => {
    if (activeCategory !== 'SYSTEM_BRANDS') return []
    const brandMap = new Map<string, { brand: string; count: number }>()
    const activeCustomers = customers.filter(c => ['CONNECTION_ACTIVE', 'FOC_CONNECTION', 'IN_HOUSE_CONNECTION'].includes(c.status))
    const sourceList = hasSearched 
      ? filteredCustomers.filter(c => ['CONNECTION_ACTIVE', 'FOC_CONNECTION', 'IN_HOUSE_CONNECTION'].includes(c.status)) 
      : activeCustomers

    sourceList.forEach(c => {
      const brand = c.solarSystem?.panelBrand
      if (brand && brand.trim() && brand !== '-' && brand.toLowerCase() !== 'n/a') {
        const clean = brand.trim()
        const existing = brandMap.get(clean) || { brand: clean, count: 0 }
        existing.count += 1
        brandMap.set(clean, existing)
      }
    })
    return Array.from(brandMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 10)
  }, [customers, filteredCustomers, hasSearched, activeCategory])

  function handleSearch(e?: React.FormEvent) {
    if (e) e.preventDefault()
    setAppliedFilters({
      status: selectedStatus,
      customerType: selectedCustomerType,
      accountExecutive: selectedAccountExecutive,
      city: selectedCity,
      area: selectedArea,
      subArea: selectedSubArea,
      dateFrom,
      dateTo,
      searchQuery,
      includeZeroNegative,
      invoiceMonth,
      adjustmentType: selectedAdjustmentType,
    })
    setHasSearched(true)
  }

  function handleReset() {
    setSelectedStatus('ALL')
    setSelectedCustomerType('ALL')
    setSelectedAccountExecutive('ALL')
    setSelectedCity('ALL')
    setSelectedArea('ALL')
    setSelectedSubArea('ALL')
    setDateFrom('')
    setDateTo('')
    setSearchQuery('')
    setIncludeZeroNegative(false)
    setSelectedAdjustmentType('ALL')
    setInvoiceMonth(`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`)
    setAppliedFilters({
      status: 'ALL',
      customerType: 'ALL',
      accountExecutive: 'ALL',
      city: 'ALL',
      area: 'ALL',
      subArea: 'ALL',
      dateFrom: '',
      dateTo: '',
      searchQuery: '',
      includeZeroNegative: false,
      invoiceMonth: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`,
      adjustmentType: 'ALL',
    })
    setHasSearched(false)
  }

  const categoryTabs = React.useMemo(() => {
    const allTabs = [
      { id: 'STATUS', label: 'Customer Status Report', icon: CheckCircle2, count: categoryCounts.STATUS },
      { id: 'CONNECTIVITY', label: 'Connectivity Report Summary', icon: Users, count: categoryCounts.CONNECTIVITY },
      { id: 'SALES', label: 'Sales Report', icon: Receipt, count: categoryCounts.SALES },
      { id: 'RECEIVABLE', label: 'Customer Receivable', icon: AlertTriangle, count: categoryCounts.RECEIVABLE },
      { id: 'ADJUSTMENT', label: 'Adjustment Report', icon: Clock, count: categoryCounts.ADJUSTMENT },
      { id: 'PAYMENTS', label: 'Payments Report', icon: Zap, count: categoryCounts.PAYMENTS },
      { id: 'BILLING', label: 'Billing Report', icon: FileSpreadsheet, count: categoryCounts.BILLING },
      { id: 'SALES_INCENTIVE', label: 'Incentive Disbursement Report (Sales)', icon: Receipt, count: categoryCounts.SALES_INCENTIVE },
      { id: 'OM_INCENTIVE', label: 'Incentive Disbursement Report (O & M)', icon: CheckCircle2, count: categoryCounts.OM_INCENTIVE },
      { id: 'SYSTEM_BRANDS', label: 'Customer System Brands', icon: Cpu, count: categoryCounts.SYSTEM_BRANDS },
      { id: 'REGISTER', label: 'Customer Register', icon: Users, count: categoryCounts.REGISTER },
    ]
    if (userRole === 'SALES') {
      return allTabs.filter(t => ['STATUS', 'SALES', 'RECEIVABLE'].includes(t.id))
    }
    return allTabs
  }, [userRole, categoryCounts])

  const currentTabObj = categoryTabs.find(t => t.id === activeCategory) || categoryTabs[0]

  const handleTabChange = (categoryId: string) => {
    setHasSearched(false)
    const viewSlug = categoryId.toLowerCase().replace(/_/g, '-')
    router.push(`/dashboard/reports?view=${viewSlug}`, { scroll: false })
  }

  // Export to Excel / CSV matching the active category columns
  function handleExportExcel() {
    if (!hasSearched) {
      alert('Please select your filters and click "Search / Apply Filters" before exporting.')
      return
    }
    const exportRowCount = activeCategory === 'ADJUSTMENT'
      ? filteredAdjustmentRows.length
      : activeCategory === 'PAYMENTS'
        ? filteredPaymentRows.length
        : activeCategory === 'BILLING'
          ? billingSummaryRows.length
          : ['SALES_INCENTIVE', 'OM_INCENTIVE'].includes(activeCategory)
            ? incentiveRows.length
        : filteredCustomers.length
    if (exportRowCount === 0) {
      alert('No records found matching the selected filters to export.')
      return
    }

    let headers: string[] = []
    let rows: string[][] = []

    if (['SALES_INCENTIVE', 'OM_INCENTIVE'].includes(activeCategory)) {
      headers = ['Account Executive', 'Number of Sales', 'Incentive Amount', '25% of 2nd Last month', '25% of Last month', '50% Incentive Of Selected Month', 'Total Incentive']
      rows = incentiveRows.map((row) => [
        `"${row.name}"`, `"${row.numberOfSales}"`, `"${row.incentiveAmount}"`,
        `"${row.secondLastMonth}"`, `"${row.lastMonth}"`, `"${row.selectedMonth}"`, `"${row.totalIncentive}"`,
      ])
    } else if (activeCategory === 'BILLING') {
      const columns = ['House', 'Arrears 90 Days', 'Arrears 60 Days', 'Arrears 30 Days', 'Total Arrears', 'Current', 'Total']
      headers = ['Account Executive Name', ...['Target', 'Adjustment', 'Revised Target', 'Payment Collection', 'Balance', '%age'].flatMap((group) => columns.map((column) => `${group} ${column}`))]
      rows = billingSummaryRows.map((row) => {
        const values = [row.target, row.adjustment, row.revisedTarget, row.paymentCollection, row.balance]
        const cells = values.flatMap((group) => columns.map((column) => {
          const metric = column === 'House' ? { houses: group.total.houses, amount: 0 } : group[column === 'Arrears 90 Days' ? 'arrears90' : column === 'Arrears 60 Days' ? 'arrears60' : column === 'Arrears 30 Days' ? 'arrears30' : column === 'Total Arrears' ? 'totalArrears' : column.toLowerCase() as 'current' | 'total']
          return `"${column === 'House' ? metric.houses : Math.round(metric.amount)}"`
        }))
        return [`"${row.name}"`, ...cells, ...columns.map(() => '"0"')]
      })
    } else if (activeCategory === 'STATUS') {
      headers = [
        'Customer ID', 'Customer Name', 'Customer Type', 'Customer Address', 'Contact #', 'POC #',
        'House #', 'Block', 'Street #', 'Sub Area', 'Area', 'City',
        'Account Executive Name', 'Installer Name', 'System Type:', 'Monitoring Time',
        'Customer Package', 'Activation', 'New Status', 'Status'
      ]
      rows = filteredCustomers.map((c) => [
        `"${formatCustomerId(c.customerCode || c.id)}"`,
        `"${c.fullName}"`,
        `"${c.customerType ? (c.customerType.charAt(0).toUpperCase() + c.customerType.slice(1).toLowerCase()) : 'Residential'}"`,
        `"${c.address}"`,
        `"${c.contactNumber}"`,
        `"${c.pocNumber || ''}"`,
        `"${c.houseNumber || c.houseNo || ''}"`,
        `"${c.block || ''}"`,
        `"${c.streetNumber || c.streetNo || ''}"`,
        `"${c.subArea || ''}"`,
        `"${c.area || ''}"`,
        `"${c.city}"`,
        `"${c.accountExecutive?.fullName || c.accountExecutiveName || ''}"`,
        `"${c.assignedInstaller?.fullName || c.solarSystem?.installerName || ''}"`,
        `"${c.packagePlan?.systemSizeKw || c.solarSystem?.inverterSize || ''}"`,
        `"${c.packagePlan?.monitoringTime || ''}"`,
        `"${c.packagePlan?.packageTier || ''}"`,
        `"${c.activationDate ? formatDate(c.activationDate) : (c.solarSystem?.systemInstallationDate ? formatDate(c.solarSystem.systemInstallationDate) : '')}"`,
        `"${c.status ? c.status.replace(/_/g, ' ') : ''}"`,
        `"${c.status ? c.status.replace(/_/g, ' ') : ''}"`,
      ])
    } else if (activeCategory === 'CONNECTIVITY') {
      headers = [
        'Month', 'Opening Balance (Active Customers)', 'New Sale (Active)', 
        'Number Of Temp blocked', 'Number Of Perm Blocked', 'Non Payment Blocked', 
        'Total Blocked', 'Net Active Customers'
      ]
      rows = [[
        `"${appliedFilters.invoiceMonth}"`,
        `"${connectivityData.openingBalance}"`,
        `"${connectivityData.newSale}"`,
        `"${connectivityData.tempBlocked}"`,
        `"${connectivityData.permBlocked}"`,
        `"${connectivityData.nonPaymentBlocked}"`,
        `"${connectivityData.totalBlocked}"`,
        `"${connectivityData.netActive}"`
      ]]
    } else if (activeCategory === 'SALES') {
      headers = [
        'Customer ID', 'CRF #', 'Customer Name', 'Address', 'Contact Number', 'POC Number',
        'City', 'System Type', 'Package', 'Billing Type', 'Customer Type',
        'Amount Payable', 'Paid Amount', 'Sign up Created Date', 'Activation Date'
      ]
      rows = filteredCustomers.map((c) => [
        `"${formatCustomerId(c.customerCode || c.id)}"`,
        `"${c.crfNumber || '-'}"`,
        `"${c.fullName}"`,
        `"${c.address}"`,
        `"${c.contactNumber}"`,
        `"${c.pocNumber || ''}"`,
        `"${c.city}"`,
        `"${c.packagePlan?.systemSizeKw || c.solarSystem?.inverterSize || '-'}"`,
        `"${c.packagePlan?.packageTier || 'Basic'}"`,
        `"${c.packagePlan?.billingType || 'Monthly'}"`,
        `"${c.customerType ? (c.customerType.charAt(0).toUpperCase() + c.customerType.slice(1).toLowerCase()) : 'Residential'}"`,
        `"${Math.round(Number(c.packagePlan?.totalAmount || 0))}"`,
        `"${Math.round(Number(c.packagePlan?.paidAmount || 0))}"`,
        `"${formatDate(c.signupDate)}"`,
        `"${c.activationDate ? formatDate(c.activationDate) : (c.solarSystem?.systemInstallationDate ? formatDate(c.solarSystem.systemInstallationDate) : 'Pending')}"`,
      ])
    } else if (activeCategory === 'RECEIVABLE') {
      headers = [
        'Customer ID', 'Customer Name', 'Customer Address', 'Contact #', 'POC #',
        'House #', 'Block', 'Street #', 'Sub Area', 'Area',
        'Account Executive', 'City', 'Package', 'Customer Type',
        'System Type:', 'Billing Type', 'Monitoring Time', 'Customer Status',
        'Adjustment / Credit-Debit', 'Arrears 90 Days (PKR)', 'Arrears 60 Days (PKR)',
        'Arrears 30 Days (PKR)', 'Total Arrears (PKR)', 'Current (PKR)',
        'Payment Collection (PKR)', 'Balance Amount (PKR)'
      ]
      rows = filteredCustomers.map((c) => {
        const fin = computeCustomerFinancials(c, appliedFilters.invoiceMonth)
        return [
          `"${formatCustomerId(c.customerCode || c.id)}"`,
          `"${c.fullName}"`,
          `"${c.address}"`,
          `"${c.contactNumber}"`,
          `"${c.pocNumber || ''}"`,
          `"${c.houseNumber || c.houseNo || '-'}"`,
          `"${c.block || '-'}"`,
          `"${c.streetNumber || c.streetNo || '-'}"`,
          `"${c.subArea || '-'}"`,
          `"${c.area || '-'}"`,
          `"${c.accountExecutive?.fullName || c.accountExecutiveName || '-'}"`,
          `"${c.city}"`,
          `"${c.packagePlan?.packageTier || '-'}"`,
          `"${c.customerType ? (c.customerType.charAt(0).toUpperCase() + c.customerType.slice(1).toLowerCase()) : 'Residential'}"`,
          `"${c.packagePlan?.systemSizeKw || c.solarSystem?.inverterSize || '-'}"`,
          `"${c.packagePlan?.billingType || 'Monthly'}"`,
          `"${c.packagePlan?.monitoringTime || 'Hybrid'}"`,
          `"${c.status ? c.status.replace(/_/g, ' ') : 'Active'}"`,
          `"${fin.adjustmentText}"`,
          `"${fin.arrears90}"`,
          `"${fin.arrears60}"`,
          `"${fin.arrears30}"`,
          `"${fin.totalArrears}"`,
          `"${fin.current}"`,
          `"${fin.paymentCollection}"`,
          `"${fin.balanceAmount}"`,
        ]
      })
    } else if (activeCategory === 'ADJUSTMENT') {
      headers = [
        'Customer ID', 'CRF #', 'Customer Name', 'City',
        'Account Executive Name', 'Package Type', 'Billing Type',
        'Adjustment Debit/Credit', 'Description', 'Activation Date'
      ]
      rows = filteredAdjustmentRows.map(({ customer: c, ledgerEntry: le }) => {
        const isDebit = le.debit > 0
        const adjustmentDisplay = isDebit
          ? `PKR ${Math.round(le.debit)} Debit`
          : `PKR ${Math.round(le.credit)} Credit`
        return [
          `"${formatCustomerId(c.customerCode || c.id)}"`,
          `"${formatCrf(c.crfNumber, c.customerCode)}"`,
          `"${c.fullName}"`,
          `"${c.city}"`,
          `"${c.accountExecutive?.fullName || c.accountExecutiveName || '-'}"`,
          `"${c.packagePlan?.packageTier || '-'}"`,
          `"${c.packagePlan?.billingType || '-'}"`,
          `"${adjustmentDisplay}"`,
          `"${le.narration}"`,
          `"${c.activationDate
              ? formatDate(c.activationDate)
              : c.solarSystem?.systemInstallationDate
                ? formatDate(c.solarSystem.systemInstallationDate)
                : '-'}"`,
        ]
      })
    } else if (activeCategory === 'PAYMENTS') {
      headers = [
        'Customer ID', 'CRF #', 'Customer Name', 'Customer Address', 'Area', 'City',
        'Payment Receipt #', 'Payment Amount (PKR)', 'Payment Description',
        'Payment Mode', 'Payment Status', 'Payment Date', 'Payment Updated By'
      ]
      rows = filteredPaymentRows.map(({ customer: c, transaction: t }) => [
        `"${formatCustomerId(c.customerCode || c.id)}"`,
        `"${formatCrf(c.crfNumber, c.customerCode)}"`,
        `"${c.fullName}"`,
        `"${c.address}"`,
        `"${c.area || '-'}"`,
        `"${c.city}"`,
        `"${t.refNumber || '-'}"`,
        `"${Math.round(t.amount)}"`,
        `"${t.description || '-'}"`,
        `"${t.paymentMethod}"`,
        `"${t.status}"`,
        `"${t.createdAt ? formatDate(t.createdAt) : '-'}"`,
        `"${t.updatedBy || '-'}"`,
      ])
    } else if (activeCategory === 'SYSTEM_BRANDS') {
      headers = [
        'Customer ID', 'Customer Name', 'Customer Address', 'Contact #', 'Sub Area', 'Area',
        'Account Executive', 'City', 'Package', 'Customer Type', 'System Type:', 'Billing Type',
        'Inverter Brand', 'No of Inverters', 'Inverter Sr. #', 'Battery Brand', 'No of Batteries', 'Panel Brand',
        'No of Panels', 'Total Wattage', 'Installer Name'
      ]
      rows = filteredCustomers.map((c) => {
        const invSerials = getInverterSerials(c)
        const firstInvSr = invSerials[0] || c.solarSystem?.inverterSerial || '-'
        return [
          `"${formatCustomerId(c.customerCode || c.id)}"`,
          `"${c.fullName}"`,
          `"${c.address}"`,
          `"${c.contactNumber}"`,
          `"${c.subArea || '-'}"`,
          `"${c.area || '-'}"`,
          `"${c.accountExecutive?.fullName || c.accountExecutiveName || '-'}"`,
          `"${c.city}"`,
          `"${c.packagePlan?.packageTier || 'Basic'}"`,
          `"${c.customerType ? (c.customerType.charAt(0).toUpperCase() + c.customerType.slice(1).toLowerCase()) : 'Residential'}"`,
          `"${c.solarSystem?.inverterType || c.packagePlan?.systemSizeKw || c.solarSystem?.inverterSize || '-'}"`,
          `"${c.packagePlan?.billingType || '-'}"`,
          `"${c.solarSystem?.inverterBrand || '-'}"`,
          `"${c.solarSystem?.noOfInverters || (c.solarSystem?.inverterBrand ? 1 : 0)}"`,
          `"${firstInvSr}"`,
          `"${c.solarSystem?.batteryBrand || '-'}"`,
          `"${c.solarSystem?.noOfBatteries || (c.solarSystem?.batteryBrand ? 1 : 0)}"`,
          `"${c.solarSystem?.panelBrand || '-'}"`,
          `"${c.solarSystem?.noOfPanels || '-'}"`,
          `"${c.solarSystem?.totalWattage ? `${c.solarSystem.totalWattage} W` : (c.solarSystem?.panelWattage ? `${c.solarSystem.panelWattage} W` : '-')}"`,
          `"${c.assignedInstaller?.fullName || c.solarSystem?.installerName || '-'}"`,
        ]
      })
    } else {
      // REGISTER
      headers = [
        'Customer ID', 'CRF #', 'Customer Name', 'Customer Address', 'Contact #', 'POC #',
        'Email Address', 'Sub Area', 'Area', 'City', 'Sign Up Date', 'Activation Date',
        'Package', 'Customer Type', 'System Type', 'Billing Type', 'Monitoring Time',
        'Current Status', 'Sign Up Created by'
      ]
      rows = filteredCustomers.map((c) => [
        `"${formatCustomerId(c.customerCode || c.id)}"`,
        `"${formatCrf(c.crfNumber, c.customerCode)}"`,
        `"${c.fullName}"`,
        `"${c.address}"`,
        `"${c.contactNumber}"`,
        `"${c.pocNumber || ''}"`,
        `"${c.email || '-'}"`,
        `"${c.subArea || '-'}"`,
        `"${c.area || '-'}"`,
        `"${c.city}"`,
        `"${formatDate(c.signupDate)}"`,
        `"${c.activationDate ? formatDate(c.activationDate) : (c.solarSystem?.systemInstallationDate ? formatDate(c.solarSystem.systemInstallationDate) : 'Pending')}"`,
        `"${c.packagePlan?.packageTier || '-'}"`,
        `"${c.customerType || '-'}"`,
        `"${c.packagePlan?.systemSizeKw || c.solarSystem?.inverterSize || '-'}"`,
        `"${c.packagePlan?.billingType || '-'}"`,
        `"${c.packagePlan?.monitoringTime || '-'}"`,
        `"${c.status ? c.status.replace(/_/g, ' ') : '-'}"`,
        `"${c.accountExecutive?.fullName || c.accountExecutiveName || '-'}"`,
      ])
    }

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', `${currentTabObj.label.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="space-y-6">
      {/* Dynamic Filter Card with Header */}
      <Card className="shadow-sm border-slate-200 overflow-hidden bg-white">
        <SectionHeader
          action={
            <div className="flex items-center gap-2">
              <Button onClick={handleReset} variant="ghost" size="sm" className="h-7 text-xs text-white hover:bg-white/20 font-semibold gap-1 px-2 cursor-pointer">
                <RotateCcw className="h-3.5 w-3.5" /> Reset Filters
              </Button>
              <Button onClick={handleExportExcel} className="h-8 rounded-full text-xs bg-[#135d86] hover:bg-[#f16232] text-white font-bold shadow-xs gap-1.5 px-3.5 cursor-pointer">
                <FileSpreadsheet className="h-3.5 w-3.5" /> Export to Excel
              </Button>
            </div>
          }
        >
          {currentTabObj.label}
        </SectionHeader>

        <CardContent className="p-6 space-y-6">
          {/* Top Filter Bar: Country, City, Area, Sub Area, Customer Type, Select Status, Date Range */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {activeCategory !== 'REGISTER' && <div className="space-y-1">
              <Label className="text-xs font-semibold text-[var(--color-ink)]">Country</Label>
              <Input readOnly value="Pakistan" className="h-9 text-xs bg-gray-50 font-semibold" />
            </div>}

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-[var(--color-ink)]">City</Label>
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
              >
                <option value="ALL">All Cities</option>
                {cities.map((city) => (
                  <option key={city} value={city}>{city}</option>
                ))}
              </select>
            </div>

            {activeCategory !== 'REGISTER' && <div className="space-y-1">
              <Label className="text-xs font-semibold text-[var(--color-ink)]">Area</Label>
              <select
                value={selectedArea}
                onChange={(e) => setSelectedArea(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
              >
                <option value="ALL">All Areas</option>
                {areas.map((area) => (
                  <option key={area} value={area || ''}>{area}</option>
                ))}
              </select>
            </div>}

            {activeCategory !== 'REGISTER' && <div className="space-y-1">
              <Label className="text-xs font-semibold text-[var(--color-ink)]">Sub Area</Label>
              <select
                value={selectedSubArea}
                onChange={(e) => setSelectedSubArea(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
              >
                <option value="ALL">All Sub Areas</option>
                {subAreas.map((sa) => (
                  <option key={sa} value={sa || ''}>{sa}</option>
                ))}
              </select>
            </div>}

            {activeCategory === 'ADJUSTMENT' && (
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-[var(--color-ink)]">Adjustment Type</Label>
                <select
                  value={selectedAdjustmentType}
                  onChange={(e) => setSelectedAdjustmentType(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
                >
                  <option value="ALL">All</option>
                  <option value="DEBIT_NOTE">Debit Note</option>
                  <option value="CREDIT_NOTE">Credit Note</option>
                </select>
              </div>
            )}

            {!isBrandReport && activeCategory !== 'REGISTER' && (activeCategory !== 'SALES' && activeCategory !== 'CONNECTIVITY') && activeCategory !== 'RECEIVABLE' && activeCategory !== 'ADJUSTMENT' && activeCategory !== 'PAYMENTS' && activeCategory !== 'BILLING' && (
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-[var(--color-ink)]">Account Executive</Label>                <select
                  value={selectedAccountExecutive}
                  onChange={(e) => setSelectedAccountExecutive(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
                >
                  <option value="ALL">All Account Executives</option>
                  {aeOptions.map((ae) => (
                    <option key={ae} value={ae}>{ae}</option>
                  ))}
                </select>
              </div>
            )}

            {!isBrandReport && activeCategory !== 'REGISTER' && (activeCategory !== 'SALES' && activeCategory !== 'CONNECTIVITY') && activeCategory !== 'RECEIVABLE' && activeCategory !== 'ADJUSTMENT' && activeCategory !== 'PAYMENTS' && activeCategory !== 'BILLING' && (
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-[var(--color-ink)]">Customer Type</Label>
                <select
                  value={selectedCustomerType}
                  onChange={(e) => setSelectedCustomerType(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
                >
                  <option value="ALL">All Customer Types</option>
                  <option value="RESIDENTIAL">Residential</option>
                  <option value="CORPORATE">Corporate</option>
                  <option value="INDUSTRIAL">Industrial</option>
                  {customerTypes.map((ct) => {
                    const upper = ct.toUpperCase()
                    if (['RESIDENTIAL', 'CORPORATE', 'INDUSTRIAL'].includes(upper)) return null
                    return <option key={ct} value={ct}>{ct}</option>
                  })}
                </select>
              </div>
            )}

            {(isBrandReport || (activeCategory !== 'REGISTER' && (activeCategory !== 'SALES' && activeCategory !== 'CONNECTIVITY') && activeCategory !== 'RECEIVABLE' && activeCategory !== 'ADJUSTMENT' && activeCategory !== 'PAYMENTS' && activeCategory !== 'BILLING')) && (
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-[var(--color-ink)]">Select Status Filter</Label>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
                >
                  <option value="ALL">All Statuses</option>
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st.key} value={st.key}>{st.label}</option>
                  ))}
                </select>
              </div>
            )}

            {!isBrandReport && activeCategory !== 'RECEIVABLE' && (
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-[var(--color-ink)]">Calendar Date From</Label>
                <DateInput
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="text-xs h-9 border-[var(--color-line)]"
                />
              </div>
            )}

            {!isBrandReport && activeCategory !== 'RECEIVABLE' && (
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-[var(--color-ink)]">Calendar Date To</Label>
                <DateInput
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="text-xs h-9 border-[var(--color-line)]"
                />
              </div>
            )}

            {activeCategory === 'RECEIVABLE' && (
              <div className="sm:col-span-2 md:col-span-4 pt-1 flex flex-wrap items-center gap-4">
                {/* Billing month selector */}
                <div className="flex items-center gap-2">
                  <Label className="text-xs font-semibold text-[var(--color-ink)] whitespace-nowrap">Billing Month</Label>
                  <Input
                    type="month"
                    value={invoiceMonth}
                    onChange={(e) => setInvoiceMonth(e.target.value)}
                    className="text-xs h-9 border-[var(--color-line)] w-40"
                  />
                </div>
                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none text-xs font-bold text-[#002868] bg-slate-50 border border-slate-300 hover:bg-slate-100 rounded-lg px-3.5 py-2 transition-colors">
                  <input
                    type="checkbox"
                    checked={includeZeroNegative}
                    onChange={(e) => setIncludeZeroNegative(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-400 text-[#002868] focus:ring-[#002868] cursor-pointer"
                  />
                  <span>Zero and Negative Balances (hide/ Unhide)</span>
                </label>
              </div>
            )}

            {['SALES_INCENTIVE', 'OM_INCENTIVE', 'CONNECTIVITY'].includes(activeCategory) && (
              <div className="sm:col-span-2 md:col-span-4 pt-1 flex items-center gap-2">
                <Label className="text-xs font-semibold text-[var(--color-ink)] whitespace-nowrap">Select Month</Label>
                <Input type="month" value={invoiceMonth} onChange={(e) => setInvoiceMonth(e.target.value)} className="text-xs h-9 border-[var(--color-line)] w-40" />
              </div>
            )}

          </div>

          {/* Search bar & Action Buttons */}
          <div className={`flex flex-col md:flex-row ${activeCategory === 'CONNECTIVITY' ? 'justify-end' : 'justify-between'} items-stretch md:items-center gap-3 pt-4 border-t border-gray-100`}>
            {activeCategory !== 'CONNECTIVITY' && (
              <div className="relative flex-1 max-w-lg">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  placeholder={activeCategory === 'PAYMENTS' ? 'Search by Customer ID, Name, Receipt #...' : 'Search Customer ID, Name, Contact, Area, City...'}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSearch()
                  }}
                  className="pl-9 text-xs h-10 rounded-lg border-slate-200 bg-white shadow-2xs"
                />
              </div>
            )}
            
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                onClick={handleReset}
                variant="outline"
                className="h-10 text-xs font-semibold text-slate-700 hover:text-slate-950 border-slate-300 gap-1.5 cursor-pointer px-4"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </Button>
              <Button
                type="button"
                onClick={() => handleSearch()}
                className="h-10 text-xs font-bold bg-[#135d86] hover:bg-[#f16232] text-white shadow-md gap-2 cursor-pointer px-6"
              >
                <Search className="h-4 w-4 text-amber-400" /> Search / Apply Filters
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-end pt-1 text-xs">
            <div className="text-xs text-gray-600 bg-gray-50 px-3.5 py-1.5 rounded-lg border border-gray-200 font-medium">
              {hasSearched ? (
                <>Showing <strong className="text-[var(--color-ink)]">
                  {activeCategory === 'ADJUSTMENT'
                    ? filteredAdjustmentRows.length
                          : activeCategory === 'PAYMENTS'
                            ? filteredPaymentRows.length
                            : activeCategory === 'BILLING'
                        ? billingSummaryRows.length
                        : activeCategory === 'CONNECTIVITY'
                          ? 1
                                    : ['SALES_INCENTIVE', 'OM_INCENTIVE'].includes(activeCategory)
                                      ? incentiveRows.length
                      : filteredCustomers.length}
                </strong> matching records in {currentTabObj.label}</>
              ) : (
                <span className="text-slate-500">No data loaded (click &quot;Search / Apply Filters&quot;)</span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Top 10 Brands KPI Header for Equipment Brand Reports */}
      {isBrandReport && (
        <div className="space-y-4">
          {/* 1. Top Inverter Brands */}
          <Card className="shadow-xs border-line bg-white overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100 bg-slate-50/60">
              <div className="flex-1 flex items-center justify-center gap-2">
                <Cpu className="h-4 w-4 text-[#002868]" />
                <span className="font-extrabold text-xs text-[#002868] uppercase tracking-wider">
                  Top 10 Inverter Brands
                </span>
              </div>
              <div className="text-[11px] text-slate-500 font-medium whitespace-nowrap">
                Unique: <strong className="text-slate-900 font-bold">{topInverterBrands.length}</strong>
              </div>
            </div>

            <CardContent className="p-4">
              {topInverterBrands.length === 0 ? (
                <div className="text-xs text-slate-400 py-3 text-center">
                  No active inverter brand data found.
                </div>
              ) : (
                <div className="flex flex-wrap gap-3 items-center">
                  {topInverterBrands.map((item) => (
                    <div
                      key={item.brand}
                      className="bg-emerald-50/80 border border-emerald-200/90 hover:border-emerald-300 hover:bg-emerald-50 px-4 py-2 rounded-xl text-center min-w-[90px] shadow-2xs transition-all"
                    >
                      <p className="text-[10px] font-bold uppercase text-emerald-900 tracking-tight truncate max-w-[160px]" title={item.brand}>
                        {item.brand}
                      </p>
                      <p className="text-base font-extrabold font-mono text-emerald-950 mt-0.5">
                        {item.count}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 2. Top Battery Brands */}
          <Card className="shadow-xs border-line bg-white overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100 bg-slate-50/60">
              <div className="flex-1 flex items-center justify-center gap-2">
                <Battery className="h-4 w-4 text-[#002868]" />
                <span className="font-extrabold text-xs text-[#002868] uppercase tracking-wider">
                  Top 10 Battery Brands
                </span>
              </div>
              <div className="text-[11px] text-slate-500 font-medium whitespace-nowrap">
                Unique: <strong className="text-slate-900 font-bold">{topBatteryBrands.length}</strong>
              </div>
            </div>

            <CardContent className="p-4">
              {topBatteryBrands.length === 0 ? (
                <div className="text-xs text-slate-400 py-3 text-center">
                  No active battery brand data found.
                </div>
              ) : (
                <div className="flex flex-wrap gap-3 items-center">
                  {topBatteryBrands.map((item) => (
                    <div
                      key={item.brand}
                      className="bg-emerald-50/80 border border-emerald-200/90 hover:border-emerald-300 hover:bg-emerald-50 px-4 py-2 rounded-xl text-center min-w-[90px] shadow-2xs transition-all"
                    >
                      <p className="text-[10px] font-bold uppercase text-emerald-900 tracking-tight truncate max-w-[160px]" title={item.brand}>
                        {item.brand}
                      </p>
                      <p className="text-base font-extrabold font-mono text-emerald-950 mt-0.5">
                        {item.count}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* 3. Top Panel Brands */}
          <Card className="shadow-xs border-line bg-white overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100 bg-slate-50/60">
              <div className="flex-1 flex items-center justify-center gap-2">
                <Sun className="h-4 w-4 text-[#002868]" />
                <span className="font-extrabold text-xs text-[#002868] uppercase tracking-wider">
                  Top 10 Panel Brands
                </span>
              </div>
              <div className="text-[11px] text-slate-500 font-medium whitespace-nowrap">
                Unique: <strong className="text-slate-900 font-bold">{topPanelBrands.length}</strong>
              </div>
            </div>

            <CardContent className="p-4">
              {topPanelBrands.length === 0 ? (
                <div className="text-xs text-slate-400 py-3 text-center">
                  No active panel brand data found.
                </div>
              ) : (
                <div className="flex flex-wrap gap-3 items-center">
                  {topPanelBrands.map((item) => (
                    <div
                      key={item.brand}
                      className="bg-emerald-50/80 border border-emerald-200/90 hover:border-emerald-300 hover:bg-emerald-50 px-4 py-2 rounded-xl text-center min-w-[90px] shadow-2xs transition-all"
                    >
                      <p className="text-[10px] font-bold uppercase text-emerald-900 tracking-tight truncate max-w-[160px]" title={item.brand}>
                        {item.brand}
                      </p>
                      <p className="text-base font-extrabold font-mono text-emerald-950 mt-0.5">
                        {item.count}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Dynamic Report Table */}
      <Card className="shadow-sm border-line overflow-hidden bg-white">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              {/* INCENTIVE DISBURSEMENT REPORTS */}
              {['SALES_INCENTIVE', 'OM_INCENTIVE'].includes(activeCategory) && (
                <React.Fragment key={activeCategory}>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <SortableHead label={activeCategory === 'SALES_INCENTIVE' ? 'Account Executive' : 'Installer / O & M Executive'} sortKey="name" sortConfig={sortConfig} onSort={toggleSort} />
                      <SortableHead label={`Number of ${activeCategory === 'SALES_INCENTIVE' ? 'Sales' : 'Audits'}`} sortKey="numberOfSales" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                      <SortableHead label="Incentive Amount" sortKey="incentiveAmount" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                      <SortableHead label="25% of 2nd Last month" sortKey="secondLastMonth" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                      <SortableHead label="25% of Last month" sortKey="lastMonth" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                      <SortableHead label="50% Incentive Of Selected Month" sortKey="selectedMonth" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                      <SortableHead label="Total Incentive" sortKey="totalIncentive" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {!hasSearched ? (
                      <TableRow><TableCell colSpan={7} className="h-24 text-center text-xs">Select filters and click &quot;Search / Apply Filters&quot; to load report data.</TableCell></TableRow>
                    ) : incentiveRows.length === 0 ? (
                      <TableRow><TableCell colSpan={7} className="h-24 text-center text-xs">No incentive records found matching the selected filters.</TableCell></TableRow>
                    ) : (
                      <>
                        {sortList(incentiveRows, (r, key) => {
                          if (key === 'name') return r.name
                          return Number((r as Record<string, unknown>)[key] ?? 0)
                        }).map((row) => (
                          <TableRow key={row.name} className="text-xs">
                            <TableCell className="font-bold text-slate-900">{row.name}</TableCell>
                            <TableCell className="text-right font-mono tabular-nums font-medium">{row.numberOfSales}</TableCell>
                            <TableCell className="text-right font-mono tabular-nums">PKR {Math.round(row.incentiveAmount).toLocaleString()}</TableCell>
                            <TableCell className="text-right font-mono tabular-nums">PKR {Math.round(row.secondLastMonth).toLocaleString()}</TableCell>
                            <TableCell className="text-right font-mono tabular-nums">PKR {Math.round(row.lastMonth).toLocaleString()}</TableCell>
                            <TableCell className="text-right font-mono tabular-nums">PKR {Math.round(row.selectedMonth).toLocaleString()}</TableCell>
                            <TableCell className="text-right font-mono tabular-nums font-bold text-[#002868]">PKR {Math.round(row.totalIncentive).toLocaleString()}</TableCell>
                          </TableRow>
                        ))}

                        {/* Manager Summary Row */}
                        {(() => {
                          const totalSales = incentiveRows.reduce((acc, r) => acc + r.numberOfSales, 0)
                          const totalBaseIncentive = incentiveRows.reduce((acc, r) => acc + r.incentiveAmount, 0)
                          const total2ndLast = incentiveRows.reduce((acc, r) => acc + r.secondLastMonth, 0)
                          const totalLast = incentiveRows.reduce((acc, r) => acc + r.lastMonth, 0)
                          const totalSelected = incentiveRows.reduce((acc, r) => acc + r.selectedMonth, 0)
                          const totalOverall = incentiveRows.reduce((acc, r) => acc + r.totalIncentive, 0)

                          const managerMultiplier = activeCategory === 'SALES_INCENTIVE' ? 0.25 : 0.50
                          const managerLabel = activeCategory === 'SALES_INCENTIVE'
                            ? 'Account Manager : 25% of total Team Incentive:'
                            : 'O & M Manager 50% of Team Incentive:'

                          return (
                            <TableRow className="border-t-2 border-[#002868] bg-slate-50 font-bold text-xs">
                              <TableCell className="font-extrabold text-[#002868] whitespace-nowrap">
                                {managerLabel}
                              </TableCell>
                              <TableCell className="text-right font-bold text-slate-900">
                                {totalSales}
                              </TableCell>
                              <TableCell className="text-right font-mono font-extrabold text-[#002868]">
                                PKR {Math.round(totalBaseIncentive * managerMultiplier).toLocaleString()}
                              </TableCell>
                              <TableCell className="text-right font-mono font-extrabold text-[#002868]">
                                PKR {Math.round(total2ndLast * managerMultiplier).toLocaleString()}
                              </TableCell>
                              <TableCell className="text-right font-mono font-extrabold text-[#002868]">
                                PKR {Math.round(totalLast * managerMultiplier).toLocaleString()}
                              </TableCell>
                              <TableCell className="text-right font-mono font-extrabold text-[#002868]">
                                PKR {Math.round(totalSelected * managerMultiplier).toLocaleString()}
                              </TableCell>
                              <TableCell className="text-right font-mono font-extrabold text-emerald-800 text-sm">
                                PKR {Math.round(totalOverall * managerMultiplier).toLocaleString()}
                              </TableCell>
                            </TableRow>
                          )
                        })()}
                      </>
                    )}
                  </TableBody>
                </React.Fragment>
              )}

              {/* BILLING REPORT TABLE */}
              {activeCategory === 'BILLING' && (
                <>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead rowSpan={2}>Account Executive Name</TableHead>
                      {['Target', 'Adjustment', 'Revised Target', 'Payment Collection', 'Balance', '%age'].map((group) => (
                        <TableHead key={group} colSpan={7} className="text-center border-l border-slate-200">{group}</TableHead>
                      ))}
                    </TableRow>
                    <TableRow className="hover:bg-transparent">
                      {['Target', 'Adjustment', 'Revised Target', 'Payment Collection', 'Balance', '%age'].flatMap((group) => billingColumns.map((column) => (
                        <TableHead key={`${group}-${column}`} className="text-[10px] text-right border-l border-slate-200">{column}</TableHead>
                      )))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {!hasSearched ? (
                      <TableRow><TableCell colSpan={43} className="h-32 text-center text-xs text-[var(--color-slate-custom)] font-medium">Select filters and click &quot;Search / Apply Filters&quot; to load report data.</TableCell></TableRow>
                    ) : billingSummaryRows.length === 0 ? (
                      <TableRow><TableCell colSpan={43} className="h-32 text-center text-sm text-[var(--color-slate-custom)]">No billing records found matching the selected filters.</TableCell></TableRow>
                    ) : billingSummaryRows.map((row) => {
                      const groups: Array<[string, BillingGroup]> = [
                        ['Target', row.target],
                        ['Adjustment', row.adjustment],
                        ['Revised Target', row.revisedTarget],
                        ['Payment Collection', row.paymentCollection],
                        ['Balance', row.balance],
                      ]
                      return (
                        <TableRow key={row.name} className="text-xs">
                          <TableCell className="font-bold text-slate-900 whitespace-nowrap">{row.name}</TableCell>
                          {groups.flatMap(([groupName, group]) => billingColumns.map((column) => {
                            const metric = billingMetric(group, column)
                            return <TableCell key={`${groupName}-${column}`} className="text-right font-mono tabular-nums whitespace-nowrap">{column === 'House' ? metric.houses : Math.round(metric.amount).toLocaleString()}</TableCell>
                          }))}
                          {billingColumns.map((column) => {
                            const total = row.target.total.amount
                            const balance = row.balance.total.amount
                            const percentage = total > 0 ? (balance / total) * 100 : 0
                            return <TableCell key={`percentage-${column}`} className="text-right font-mono tabular-nums whitespace-nowrap">{column === 'House' ? row.target.total.houses : `${percentage.toFixed(2)}%`}</TableCell>
                          })}
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </>
              )}

              {/* 1. CUSTOMER STATUS REPORT TABLE */}
              {activeCategory === 'STATUS' && (
                <>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <SortableHead label="Customer ID" sortKey="customerId" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                      <SortableHead label="Customer Name" sortKey="fullName" sortConfig={sortConfig} onSort={toggleSort} />
                      <TableHead>Customer Address</TableHead>
                      <TableHead>Contact #</TableHead>
                      <TableHead>House #</TableHead>
                      <TableHead>Block</TableHead>
                      <TableHead>Street #</TableHead>
                      <SortableHead label="Sub Area" sortKey="subArea" sortConfig={sortConfig} onSort={toggleSort} />
                      <SortableHead label="Area" sortKey="area" sortConfig={sortConfig} onSort={toggleSort} />
                      <SortableHead label="City" sortKey="city" sortConfig={sortConfig} onSort={toggleSort} />
                      <SortableHead label="Account Executive Name" sortKey="ae" sortConfig={sortConfig} onSort={toggleSort} />
                      <SortableHead label="Installer Name" sortKey="installer" sortConfig={sortConfig} onSort={toggleSort} />
                      <SortableHead label="System Type" sortKey="systemType" sortConfig={sortConfig} onSort={toggleSort} />
                      <TableHead>Monitoring Time</TableHead>
                      <SortableHead label="Customer Package" sortKey="package" sortConfig={sortConfig} onSort={toggleSort} />
                      <SortableHead label="Activation" sortKey="activation" sortConfig={sortConfig} onSort={toggleSort} />
                      <TableHead>New Status</TableHead>
                      <SortableHead label="Status" sortKey="status" sortConfig={sortConfig} onSort={toggleSort} />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {!hasSearched ? (
                      <TableRow>
                        <TableCell colSpan={18} className="h-32 text-center text-xs text-[var(--color-slate-custom)] font-medium">
                          Select filters and click &quot;Search / Apply Filters&quot; to load report data.
                        </TableCell>
                      </TableRow>
                    ) : filteredCustomers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={18} className="h-32 text-center text-sm text-[var(--color-slate-custom)]">
                          No customers found matching the selected filters.
                        </TableCell>
                      </TableRow>
                    ) : (
                      sortList(filteredCustomers, (c, key) => {
                        switch (key) {
                          case 'customerId': return Number(formatCustomerId(c.customerCode || c.id)) || 0
                          case 'fullName': return c.fullName || ''
                          case 'subArea': return c.subArea || ''
                          case 'area': return c.area || ''
                          case 'city': return c.city || ''
                          case 'ae': return c.accountExecutive?.fullName || c.accountExecutiveName || ''
                          case 'installer': return c.assignedInstaller?.fullName || ''
                          case 'systemType': return c.solarSystem?.systemType || ''
                          case 'package': return c.packagePlan?.packageTier || ''
                          case 'activation': return new Date(c.activationDate || c.solarSystem?.systemInstallationDate || 0).getTime()
                          case 'status': return c.status || ''
                          default: return ''
                        }
                      }).map((c) => (
                        <TableRow key={c.id} className="text-xs">
                          <TableCell className="font-mono font-bold text-[var(--color-ink)] whitespace-nowrap">
                            <Link href={`/dashboard/customers/${c.id}`} className="hover:underline text-amber-900">
                              {formatCustomerId(c.customerCode || c.id)}
                            </Link>
                          </TableCell>
                          <TableCell className="font-bold text-slate-900 whitespace-nowrap">{c.fullName}</TableCell>
                          <TableCell className="text-gray-600 max-w-xs truncate">{c.address}</TableCell>
                          <TableCell className="font-mono whitespace-nowrap">
                            <div>{c.contactNumber}</div>
                            {c.pocNumber && <div className="text-[10px] text-slate-400">POC: {c.pocNumber}</div>}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">{c.houseNumber || c.houseNo || '-'}</TableCell>
                          <TableCell className="whitespace-nowrap">{c.block || '-'}</TableCell>
                          <TableCell className="whitespace-nowrap">{c.streetNumber || c.streetNo || '-'}</TableCell>
                          <TableCell className="whitespace-nowrap">{c.subArea || '-'}</TableCell>
                          <TableCell className="whitespace-nowrap">{c.area || '-'}</TableCell>
                          <TableCell className="font-semibold whitespace-nowrap">{c.city}</TableCell>
                          <TableCell className="whitespace-nowrap text-gray-700">{c.accountExecutive?.fullName || c.accountExecutiveName || '-'}</TableCell>
                          <TableCell className="whitespace-nowrap text-gray-700">{c.assignedInstaller?.fullName || c.solarSystem?.installerName || '-'}</TableCell>
                          <TableCell className="whitespace-nowrap font-medium">{c.packagePlan?.systemSizeKw || c.solarSystem?.inverterSize || '-'}</TableCell>
                          <TableCell className="whitespace-nowrap text-gray-700">{c.packagePlan?.monitoringTime || '-'}</TableCell>
                          <TableCell className="whitespace-nowrap">
                            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 bg-amber-50 text-amber-900 border-amber-200 font-semibold">
                              {c.packagePlan?.packageTier || 'Basic'}
                            </Badge>
                          </TableCell>
                          <TableCell className="whitespace-nowrap font-mono text-gray-600">
                            {c.activationDate ? formatDate(c.activationDate) : (c.solarSystem?.systemInstallationDate ? formatDate(c.solarSystem.systemInstallationDate) : 'Pending')}
                          </TableCell>
                          <TableCell className="whitespace-nowrap font-semibold text-gray-800">
                            {c.status ? c.status.replace(/_/g, ' ') : '-'}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            <Badge variant="outline" className={getReportStatusBadgeClass(c.status)}>
                              {c.status ? c.status.replace(/_/g, ' ') : '-'}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </>
              )}

            {/* 1.5 CONNECTIVITY REPORT SUMMARY */}
            {activeCategory === 'CONNECTIVITY' && (
              <>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-right">Opening Balance (Active Customers)</TableHead>
                    <TableHead className="text-right">New Sale (Active)</TableHead>
                    <TableHead className="text-right">Number Of Temp blocked</TableHead>
                    <TableHead className="text-right">Number Of Perm Blocked</TableHead>
                    <TableHead className="text-right">Non Payment Blocked</TableHead>
                    <TableHead className="text-right">Total Blocked</TableHead>
                    <TableHead className="text-right text-emerald-700">Net Active Customers</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="bg-white">
                  {!hasSearched ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-32 text-center text-xs text-[var(--color-slate-custom)] font-medium">
                        Select filters and click "Search / Apply Filters" to load report data.
                      </TableCell>
                    </TableRow>
                  ) : (
                    <TableRow className="text-sm font-bold text-slate-800">
                      <TableCell className="text-right font-mono tabular-nums">{connectivityData.openingBalance}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums text-emerald-700">{connectivityData.newSale}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{connectivityData.tempBlocked}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{connectivityData.permBlocked}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{connectivityData.nonPaymentBlocked}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums text-rose-700">{connectivityData.totalBlocked}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums text-lg text-emerald-700">{connectivityData.netActive}</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </>
            )}

            {/* 2. SALES REPORT TABLES */}
            {activeCategory === 'SALES' && (
              <>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <SortableHead label="Account Executive" sortKey="name" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Sales Target" sortKey="salesTarget" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    <SortableHead label="New Sale (Active)" sortKey="newSaleActive" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    <SortableHead label="Number Of Temp blocked" sortKey="tempBlocked" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    <SortableHead label="Number Of Perm Blocked" sortKey="permBlocked" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    <SortableHead label="Non Payment Blocked" sortKey="nonPaymentBlocked" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    <SortableHead label="Total Blocked" sortKey="totalBlocked" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    <SortableHead label="Balance Target" sortKey="balanceTarget" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    <SortableHead label="Achieved in % Age" sortKey="achievedPct" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    <SortableHead label="Amount Payable" sortKey="amountPayable" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    <SortableHead label="Paid Amount" sortKey="paidAmount" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                  </TableRow>
                </TableHeader>
                <TableBody className="bg-white">
                  {/* Target totals summary row */}
                  <TableRow className="bg-slate-50 border-b border-slate-200 text-xs hover:bg-slate-50">
                    <TableCell className="font-extrabold text-[#002868] whitespace-nowrap">Target Summary</TableCell>
                    <TableCell className="text-right font-mono tabular-nums font-extrabold text-slate-900">{aeTotals.salesTarget}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums font-extrabold text-emerald-700">{aeTotals.newSaleActive}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-slate-800">{aeTotals.tempBlocked}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-slate-800">{aeTotals.permBlocked}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-slate-800">{aeTotals.nonPaymentBlocked}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums font-extrabold text-rose-700">{aeTotals.totalBlocked}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums font-extrabold text-amber-800">{aeTotals.balanceTarget}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums font-extrabold text-blue-800">{aeTotals.salesTarget > 0 ? ((aeTotals.newSaleActive / aeTotals.salesTarget) * 100).toFixed(1) : '0.0'}%</TableCell>
                    <TableCell className="font-extrabold text-right font-mono tabular-nums text-slate-900">PKR {Math.round(aeTotals.amountPayable).toLocaleString()}</TableCell>
                    <TableCell className="font-extrabold text-right font-mono tabular-nums text-emerald-800">PKR {Math.round(aeTotals.paidAmount).toLocaleString()}</TableCell>
                  </TableRow>
                  {aeSummaryList.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={11} className="h-20 text-center text-sm text-[var(--color-slate-custom)]">
                        No sales records found matching the selected filters.
                      </TableCell>
                    </TableRow>
                  ) : sortList(aeSummaryList, (ae, key) => {
                    if (key === 'name') return ae.name
                    if (key === 'achievedPct') return ae.salesTarget > 0 ? (ae.newSaleActive / ae.salesTarget) * 100 : 0
                    return Number((ae as Record<string, unknown>)[key] ?? 0)
                  }).map((ae) => {
                    const aeCustomers = filteredCustomers.filter((customer) =>
                      (customer.accountExecutive?.fullName || customer.accountExecutiveName || 'Unassigned') === ae.name
                    )
                    const isExpanded = expandedAE === ae.name

                    return (
                      <React.Fragment key={ae.name}>
                        <TableRow
                          className="text-xs font-semibold text-slate-800 cursor-pointer"
                          onClick={() => setExpandedAE(isExpanded ? null : ae.name)}
                        >
                          <TableCell className="font-bold text-[#002868] whitespace-nowrap">
                            <span className="inline-flex items-center gap-2">
                              <ChevronDown className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                              {ae.name}
                            </span>
                          </TableCell>
                      <TableCell className="text-right font-mono tabular-nums font-semibold">{ae.salesTarget}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums font-semibold text-emerald-700">{ae.newSaleActive}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{ae.tempBlocked}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{ae.permBlocked}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{ae.nonPaymentBlocked}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums font-semibold text-rose-700">{ae.totalBlocked}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums font-semibold text-amber-800">{ae.balanceTarget}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums font-semibold text-blue-800">{ae.achievedPct.toFixed(1)}%</TableCell>
                      <TableCell className="font-mono tabular-nums text-right">PKR {Math.round(ae.amountPayable).toLocaleString()}</TableCell>
                      <TableCell className="font-mono tabular-nums text-right text-emerald-800">PKR {Math.round(ae.paidAmount).toLocaleString()}</TableCell>
                        </TableRow>
                        {isExpanded && (
                          <TableRow className="bg-slate-50/70">
                            <TableCell colSpan={11} className="p-0">
                              <Table className="min-w-[1100px]">
                                <TableHeader>
                                  <TableRow className="hover:bg-transparent">
                                    {['Customer ID', 'CRF #', 'Customer Name', 'Address', 'Contact Number', 'City', 'System Type', 'Package', 'Billing Type', 'Customer Type', 'Amount Payable', 'Paid Amount', 'Sign up Created Date', 'Activation Date'].map((heading) => (
                                      <TableHead key={heading} className={heading.includes('Amount') ? 'text-right' : ''}>{heading}</TableHead>
                                    ))}
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {aeCustomers.map((c) => (
                                    <TableRow key={c.id} className="text-xs">
                          <TableCell className="font-mono font-bold text-[var(--color-ink)] whitespace-nowrap">
                            <Link href={`/dashboard/customers/${c.id}`} className="hover:underline text-amber-900">
                              {formatCustomerId(c.customerCode || c.id)}
                            </Link>
                          </TableCell>
                          <TableCell className="whitespace-nowrap font-mono">{formatCrf(c.crfNumber, c.customerCode) || '—'}</TableCell>
                          <TableCell className="font-bold text-slate-900 whitespace-nowrap">{c.fullName}</TableCell>
                          <TableCell className="text-gray-600 max-w-xs truncate">{c.address}</TableCell>
                          <TableCell className="font-mono whitespace-nowrap">
                            <div>{c.contactNumber}</div>
                            {c.pocNumber && <div className="text-[10px] text-slate-400">POC: {c.pocNumber}</div>}
                          </TableCell>
                          <TableCell className="font-semibold whitespace-nowrap">{c.city}</TableCell>
                          <TableCell className="whitespace-nowrap font-medium">{c.packagePlan?.systemSizeKw || c.solarSystem?.inverterSize || '-'}</TableCell>
                          <TableCell className="whitespace-nowrap">
                            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 bg-amber-50 text-amber-900 border-amber-200 font-semibold">
                              {c.packagePlan?.packageTier || 'Basic'}
                            </Badge>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">{c.packagePlan?.billingType || 'Monthly'}</TableCell>
                          <TableCell className="whitespace-nowrap">
                            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 bg-slate-50 text-slate-700 border-slate-200 font-semibold text-[10px]">
                              {c.customerType ? (c.customerType.charAt(0).toUpperCase() + c.customerType.slice(1).toLowerCase()) : 'Residential'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                            PKR {Math.round(Number(c.packagePlan?.totalAmount || 0)).toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums font-bold text-emerald-700 whitespace-nowrap">
                            PKR {Math.round(Number(c.packagePlan?.paidAmount || 0)).toLocaleString()}
                          </TableCell>
                          <TableCell className="whitespace-nowrap font-mono text-gray-600">{formatDate(c.signupDate)}</TableCell>
                          <TableCell className="whitespace-nowrap font-mono text-gray-600">
                            {c.activationDate ? formatDate(c.activationDate) : (c.solarSystem?.systemInstallationDate ? formatDate(c.solarSystem.systemInstallationDate) : 'Pending')}
                          </TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </TableCell>
                          </TableRow>
                        )}
                      </React.Fragment>
                    )
                  })}
                </TableBody>
              </>
            )}

            {/* 3. CUSTOMER RECEIVABLE TABLE */}
            {activeCategory === 'RECEIVABLE' && (
              <>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <SortableHead rowSpan={2} label="Customer ID" sortKey="customerId" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    <SortableHead rowSpan={2} label="Customer Name" sortKey="fullName" sortConfig={sortConfig} onSort={toggleSort} />
                    <TableHead rowSpan={2}>Customer Address</TableHead>
                    <TableHead rowSpan={2}>Contact #</TableHead>
                    <TableHead rowSpan={2}>House #</TableHead>
                    <TableHead rowSpan={2}>Block</TableHead>
                    <TableHead rowSpan={2}>Street #</TableHead>
                    <SortableHead rowSpan={2} label="Sub Area" sortKey="subArea" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead rowSpan={2} label="Area" sortKey="area" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead rowSpan={2} label="Account Executive" sortKey="ae" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead rowSpan={2} label="City" sortKey="city" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead rowSpan={2} label="Package" sortKey="package" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead rowSpan={2} label="Customer Type" sortKey="customerType" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead rowSpan={2} label="System Type" sortKey="systemType" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead rowSpan={2} label="Billing Type" sortKey="billingType" sortConfig={sortConfig} onSort={toggleSort} />
                    <TableHead rowSpan={2}>Monitoring Time</TableHead>
                    <SortableHead rowSpan={2} label="Customer Status" sortKey="status" sortConfig={sortConfig} onSort={toggleSort} />
                    <TableHead rowSpan={2} className="text-emerald-950 bg-emerald-50/70 border-l border-emerald-200 text-right">Adjustment / Credit-Debit</TableHead>
                    <TableHead colSpan={4} className="text-emerald-950 bg-emerald-50/70 text-center border-x border-emerald-200">Arrears Breakdown</TableHead>
                    <TableHead rowSpan={2} className="text-right">Current</TableHead>
                    <TableHead rowSpan={2} className="text-emerald-950 bg-emerald-50/70 text-right border-x border-emerald-200">Payment</TableHead>
                    <TableHead rowSpan={2} className="text-right">Balance Amount</TableHead>
                  </TableRow>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-emerald-950 bg-emerald-50/70 text-right border-l border-emerald-200">Arrears 90 Days</TableHead>
                    <TableHead className="text-emerald-950 bg-emerald-50/70 text-right">Arrears 60 Days</TableHead>
                    <TableHead className="text-emerald-950 bg-emerald-50/70 text-right">Arrears 30 Days</TableHead>
                    <TableHead className="text-emerald-950 bg-emerald-50/70 text-right border-r border-emerald-200">Total Arrears</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!hasSearched ? (
                    <TableRow>
                      <TableCell colSpan={22} className="h-32 text-center text-xs text-[var(--color-slate-custom)] font-medium">
                        Select filters and click &quot;Search / Apply Filters&quot; to load report data.
                      </TableCell>
                    </TableRow>
                  ) : filteredCustomers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={22} className="h-32 text-center text-sm text-[var(--color-slate-custom)]">
                        No outstanding receivables found matching the selected filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    sortList(filteredCustomers, getCustomerSortValue).map((c) => {
                      const fin = computeCustomerFinancials(c, appliedFilters.invoiceMonth)
                      return (
                        <TableRow key={c.id} className="text-xs">
                          <TableCell className="font-mono font-bold text-[var(--color-ink)] whitespace-nowrap">
                            <Link href={`/dashboard/customers/${c.id}`} className="hover:underline text-amber-900">
                              {formatCustomerId(c.customerCode || c.id)}
                            </Link>
                          </TableCell>
                          <TableCell className="font-bold text-slate-900 whitespace-nowrap">{c.fullName}</TableCell>
                          <TableCell className="text-gray-600 max-w-xs truncate">{c.address}</TableCell>
                          <TableCell className="font-mono whitespace-nowrap">
                            <div>{c.contactNumber}</div>
                            {c.pocNumber && <div className="text-[10px] text-slate-400">POC: {c.pocNumber}</div>}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">{c.houseNumber || c.houseNo || '-'}</TableCell>
                          <TableCell className="whitespace-nowrap">{c.block || '-'}</TableCell>
                          <TableCell className="whitespace-nowrap">{c.streetNumber || c.streetNo || '-'}</TableCell>
                          <TableCell className="whitespace-nowrap">{c.subArea || '-'}</TableCell>
                          <TableCell className="whitespace-nowrap">{c.area || '-'}</TableCell>
                          <TableCell className="whitespace-nowrap text-gray-700">{c.accountExecutive?.fullName || c.accountExecutiveName || '-'}</TableCell>
                          <TableCell className="font-semibold whitespace-nowrap">{c.city}</TableCell>
                          <TableCell className="whitespace-nowrap">
                            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 bg-amber-50 text-amber-900 border-amber-200 font-semibold">
                              {c.packagePlan?.packageTier || 'Basic'}
                            </Badge>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 bg-slate-50 text-slate-700 border-slate-200 font-semibold text-[10px]">
                              {c.customerType ? (c.customerType.charAt(0).toUpperCase() + c.customerType.slice(1).toLowerCase()) : 'Residential'}
                            </Badge>
                          </TableCell>
                          <TableCell className="whitespace-nowrap font-medium">{c.packagePlan?.systemSizeKw || c.solarSystem?.inverterSize || '-'}</TableCell>
                          <TableCell className="whitespace-nowrap">{c.packagePlan?.billingType || 'Monthly'}</TableCell>
                          <TableCell className="whitespace-nowrap text-gray-700">{c.packagePlan?.monitoringTime || 'Hybrid'}</TableCell>
                          <TableCell className="whitespace-nowrap">
                            <Badge variant="outline" className={getReportStatusBadgeClass(c.status)}>
                              {c.status ? c.status.replace(/_/g, ' ') : 'Active'}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-mono text-xs font-semibold whitespace-nowrap bg-emerald-50/40 border-l border-emerald-100 text-slate-800">
                            {fin.adjustmentText}
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums font-medium text-slate-700 whitespace-nowrap bg-emerald-50/40 border-l border-emerald-100">
                            PKR {fin.arrears90.toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums font-medium text-slate-700 whitespace-nowrap bg-emerald-50/40">
                            PKR {fin.arrears60.toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums font-medium text-slate-700 whitespace-nowrap bg-emerald-50/40">
                            PKR {fin.arrears30.toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums font-medium text-slate-700 whitespace-nowrap bg-emerald-50/40 border-r border-emerald-100">
                            PKR {fin.totalArrears.toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                            PKR {fin.current.toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums font-bold text-emerald-800 bg-emerald-50/50 whitespace-nowrap border-x border-emerald-100">
                            PKR {fin.paymentCollection.toLocaleString()}
                          </TableCell>
                          <TableCell className={`text-right font-mono tabular-nums font-bold whitespace-nowrap ${fin.balanceAmount > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                            PKR {fin.balanceAmount.toLocaleString()}
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </>
            )}

            {/* 4. ADJUSTMENT REPORT TABLE */}
            {activeCategory === 'ADJUSTMENT' && (
              <>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <SortableHead label="Customer ID" sortKey="customerId" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    <SortableHead label="CRF #" sortKey="crf" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Customer Name" sortKey="fullName" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="City" sortKey="city" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Account Executive Name" sortKey="ae" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Package Type" sortKey="package" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Billing Type" sortKey="billingType" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Adjustment Debit/Credit" sortKey="adjustment" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    <TableHead>Description</TableHead>
                    <SortableHead label="Activation Date" sortKey="activation" sortConfig={sortConfig} onSort={toggleSort} />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!hasSearched ? (
                    <TableRow>
                      <TableCell colSpan={10} className="h-32 text-center text-xs text-[var(--color-slate-custom)] font-medium">
                        Select filters and click &quot;Search / Apply Filters&quot; to load report data.
                      </TableCell>
                    </TableRow>
                  ) : filteredAdjustmentRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={10} className="h-32 text-center text-sm text-[var(--color-slate-custom)]">
                        No debit note or credit note entries found matching the selected filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    sortList(filteredAdjustmentRows, (row, key) => {
                      if (key === 'adjustment') return row.ledgerEntry.debit > 0 ? Number(row.ledgerEntry.debit) : -Number(row.ledgerEntry.credit || 0)
                      return getCustomerSortValue(row.customer, key)
                    }).map((row) => {
                      const { customer: c, ledgerEntry: le } = row
                      const isDebit = le.debit > 0
                      const adjustmentDisplay = isDebit
                        ? `PKR ${Math.round(le.debit).toLocaleString()} Debit`
                        : `PKR ${Math.round(le.credit).toLocaleString()} Credit`
                      return (
                        <TableRow key={`${c.id}-${le.id}`} className="text-xs">
                          <TableCell className="font-mono font-bold text-[var(--color-ink)] whitespace-nowrap">
                            <Link href={`/dashboard/customers/${c.id}`} className="hover:underline text-amber-900">
                              {formatCustomerId(c.customerCode || c.id)}
                            </Link>
                          </TableCell>
                          <TableCell className="font-mono font-semibold text-gray-700 whitespace-nowrap">
                            {formatCrf(c.crfNumber, c.customerCode)}
                          </TableCell>
                          <TableCell className="font-bold text-slate-900 whitespace-nowrap">{c.fullName}</TableCell>
                          <TableCell className="whitespace-nowrap">{c.city}</TableCell>
                          <TableCell className="whitespace-nowrap text-gray-700">
                            {c.accountExecutive?.fullName || c.accountExecutiveName || '-'}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">{c.packagePlan?.packageTier || '-'}</TableCell>
                          <TableCell className="whitespace-nowrap">{c.packagePlan?.billingType || '-'}</TableCell>
                          <TableCell className={`text-right font-mono tabular-nums font-bold whitespace-nowrap ${isDebit ? 'text-rose-700' : 'text-emerald-700'}`}>
                            {adjustmentDisplay}
                          </TableCell>
                          <TableCell className="text-gray-700 max-w-xs truncate">{le.narration}</TableCell>
                          <TableCell className="font-mono text-gray-600 whitespace-nowrap">
                            {c.activationDate
                              ? formatDate(c.activationDate)
                              : c.solarSystem?.systemInstallationDate
                                ? formatDate(c.solarSystem.systemInstallationDate)
                                : '-'}
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </>
            )}

            {/* 5. PAYMENTS REPORT TABLE */}
            {activeCategory === 'PAYMENTS' && (() => {
              const unpostedRows = filteredPaymentRows.filter((r) => r.transaction.status === 'UNPOSTED')
              const allUnpostedSelected =
                unpostedRows.length > 0 && unpostedRows.every((r) => selectedUnpostedIds.includes(r.transaction.id))
              return (
              <>
                {(unpostedRows.length > 0 || postFeedback) && (
                  <TableHeader>
                    <TableRow className="bg-amber-50/60 hover:bg-amber-50/60 border-b border-amber-200">
                      <TableHead colSpan={14} className="py-2.5 px-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs font-medium text-amber-900">
                            {unpostedRows.length > 0 && (
                              <span>
                                <strong>{unpostedRows.length}</strong> unposted payment{unpostedRows.length === 1 ? '' : 's'} pending verification. Select checkbox(es) and click <strong>Post Selected</strong> to add to Customer Ledger.
                              </span>
                            )}
                            {postFeedback && (
                              <span className={postFeedback.type === 'success' ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>
                                {postFeedback.text}
                              </span>
                            )}
                          </div>
                          {selectedUnpostedIds.length > 0 && (
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                disabled={isPostingPayments}
                                onClick={handlePostSelectedPayments}
                                className="h-8 rounded-full bg-[#002868] hover:bg-[#0F2942] text-white text-xs font-semibold px-4"
                              >
                                {isPostingPayments
                                  ? 'Processing...'
                                  : `Post Selected (${selectedUnpostedIds.length})`}
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                disabled={isPostingPayments}
                                onClick={handleDeleteSelectedPayments}
                                className="h-8 rounded-full text-xs font-semibold px-4"
                              >
                                Delete Selected ({selectedUnpostedIds.length})
                              </Button>
                            </div>
                          )}
                        </div>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                )}
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-10 text-center">
                      <input
                        type="checkbox"
                        aria-label="Select all unposted payments"
                        disabled={unpostedRows.length === 0}
                        checked={allUnpostedSelected}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedUnpostedIds(unpostedRows.map((r) => r.transaction.id))
                          } else {
                            setSelectedUnpostedIds([])
                          }
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-[#002868] focus:ring-[#002868] cursor-pointer disabled:opacity-40"
                      />
                    </TableHead>
                    <SortableHead label="Customer ID" sortKey="customerId" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    <SortableHead label="CRF #" sortKey="crf" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Customer Name" sortKey="fullName" sortConfig={sortConfig} onSort={toggleSort} />
                    <TableHead>Customer Address</TableHead>
                    <SortableHead label="Area" sortKey="area" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="City" sortKey="city" sortConfig={sortConfig} onSort={toggleSort} />
                    <TableHead>Payment Receipt #</TableHead>
                    <SortableHead label="Payment Amount" sortKey="amount" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    <TableHead>Payment Description</TableHead>
                    <SortableHead label="Payment Mode" sortKey="paymentMethod" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Payment Status" sortKey="txStatus" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Payment Date" sortKey="txDate" sortConfig={sortConfig} onSort={toggleSort} />
                    <TableHead>Payment Updated By</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!hasSearched ? (
                    <TableRow>
                      <TableCell colSpan={13} className="h-32 text-center text-xs text-[var(--color-slate-custom)] font-medium">
                        Select filters and click &quot;Search / Apply Filters&quot; to load report data.
                      </TableCell>
                    </TableRow>
                  ) : filteredPaymentRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={13} className="h-32 text-center text-sm text-[var(--color-slate-custom)]">
                        No payment records found matching the selected filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    sortList(filteredPaymentRows, ({ customer: c, transaction: t }, key) => {
                      if (key === 'amount') return Number(t.amount || 0)
                      if (key === 'paymentMethod') return t.paymentMethod || ''
                      if (key === 'txStatus') return t.status || ''
                      if (key === 'txDate') return new Date(t.createdAt || 0).getTime()
                      return getCustomerSortValue(c, key)
                    }).map(({ customer: c, transaction: t }) => {
                      const isUnposted = t.status === 'UNPOSTED'
                      const isChecked = isUnposted && selectedUnpostedIds.includes(t.id)
                      return (
                      <TableRow key={`${c.id}-${t.id}`} className={`text-xs ${isChecked ? 'bg-amber-50/70' : ''}`}>
                        <TableCell className="text-center">
                          {isUnposted ? (
                            <input
                              type="checkbox"
                              aria-label={`Select unposted payment for ${c.fullName}`}
                              checked={isChecked}
                              onChange={() => toggleUnpostedSelection(t.id)}
                              className="h-4 w-4 rounded border-slate-300 text-[#002868] focus:ring-[#002868] cursor-pointer"
                            />
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </TableCell>
                        <TableCell className="font-mono font-bold text-[var(--color-ink)] whitespace-nowrap">
                          <Link href={`/dashboard/customers/${c.id}`} className="hover:underline text-amber-900">
                            {formatCustomerId(c.customerCode || c.id)}
                          </Link>
                        </TableCell>
                        <TableCell className="font-mono font-semibold text-gray-700 whitespace-nowrap">
                          {formatCrf(c.crfNumber, c.customerCode)}
                        </TableCell>
                        <TableCell className="font-bold text-slate-900 whitespace-nowrap">{c.fullName}</TableCell>
                        <TableCell className="text-gray-600 max-w-xs truncate">{c.address}</TableCell>
                        <TableCell className="whitespace-nowrap">{c.area || '-'}</TableCell>
                        <TableCell className="font-semibold whitespace-nowrap">{c.city}</TableCell>
                        <TableCell className="font-mono text-gray-700 whitespace-nowrap">{t.refNumber || '-'}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums font-bold text-emerald-700 whitespace-nowrap">
                          PKR {Math.round(t.amount).toLocaleString()}
                        </TableCell>
                        <TableCell className="text-gray-600 max-w-xs truncate">{t.description || '-'}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Badge variant="outline" className="rounded-full px-2.5 py-0.5 bg-slate-50 text-slate-700 border-slate-200 font-semibold text-[10px]">
                            {t.paymentMethod}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Badge
                            variant="outline"
                            className={`rounded-full px-2.5 py-0.5 font-semibold text-[10px] ${
                              (t.status || '').toLowerCase() === 'posted'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : (t.status || '').toLowerCase() === 'deleted'
                                  ? 'bg-red-50 text-red-700 border-red-200'
                                  : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {t.status || 'POSTED'}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-gray-600 whitespace-nowrap">
                          {t.createdAt ? formatDate(t.createdAt) : '-'}
                        </TableCell>
                        <TableCell className="text-gray-700 whitespace-nowrap">{t.updatedBy || '-'}</TableCell>
                      </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </>
              )
            })()}

            {/* 6. CUSTOMER REGISTER TABLE */}
            {activeCategory === 'REGISTER' && (
              <>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <SortableHead label="Customer ID" sortKey="customerId" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    <SortableHead label="CRF #" sortKey="crf" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Customer Name" sortKey="fullName" sortConfig={sortConfig} onSort={toggleSort} />
                    <TableHead>Customer Address</TableHead>
                    <TableHead>Contact #</TableHead>
                    <TableHead>Email Address</TableHead>
                    <SortableHead label="Sub Area" sortKey="subArea" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Area" sortKey="area" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="City" sortKey="city" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Sign up date" sortKey="signupDate" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Activation Date" sortKey="activation" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Package" sortKey="package" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Customer Type" sortKey="customerType" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="System Type" sortKey="systemType" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Billing Type" sortKey="billingType" sortConfig={sortConfig} onSort={toggleSort} />
                    <TableHead>Monitoring Time</TableHead>
                    <SortableHead label="Current Status" sortKey="status" sortConfig={sortConfig} onSort={toggleSort} />
                    <TableHead>Sign Up Created by</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!hasSearched ? (
                    <TableRow>
                      <TableCell colSpan={18} className="h-32 text-center text-xs text-[var(--color-slate-custom)] font-medium">
                        Select filters and click &quot;Search / Apply Filters&quot; to load report data.
                      </TableCell>
                    </TableRow>
                  ) : filteredCustomers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={18} className="h-32 text-center text-sm text-[var(--color-slate-custom)]">
                        No customer records found in the register.
                      </TableCell>
                    </TableRow>
                  ) : (
                    sortList(filteredCustomers, getCustomerSortValue).map((c) => (
                      <TableRow key={c.id} className="text-xs">
                        <TableCell className="font-mono font-bold text-[var(--color-ink)]">
                          <Link href={`/dashboard/customers/${c.id}`} className="hover:underline text-amber-900">
                            {formatCustomerId(c.customerCode || c.id)}
                          </Link>
                        </TableCell>
                        <TableCell className="font-mono font-semibold text-gray-700">{formatCrf(c.crfNumber, c.customerCode) || '—'}</TableCell>
                        <TableCell className="font-bold text-slate-900">{c.fullName}</TableCell>
                        <TableCell className="text-gray-600 max-w-xs truncate">{c.address}</TableCell>
                         <TableCell className="font-mono">
                           <div>{c.contactNumber}</div>
                           {c.pocNumber && <div className="text-[10px] text-gray-400">POC: {c.pocNumber}</div>}
                         </TableCell>
                        <TableCell className="text-gray-600">{c.email || '-'}</TableCell>
                        <TableCell>{c.subArea || '-'}</TableCell>
                        <TableCell>{c.area || '-'}</TableCell>
                        <TableCell className="font-semibold">{c.city}</TableCell>
                        <TableCell className="text-gray-600 font-mono whitespace-nowrap">{formatDate(c.signupDate)}</TableCell>
                        <TableCell className="text-gray-600 font-mono whitespace-nowrap">
                          {c.activationDate ? formatDate(c.activationDate) : (c.solarSystem?.systemInstallationDate ? formatDate(c.solarSystem.systemInstallationDate) : 'Pending')}
                        </TableCell>
                        <TableCell>{c.packagePlan?.packageTier || 'Basic'}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="rounded-full px-2.5 py-0.5 bg-slate-50 text-slate-700 border-slate-200 text-[10px]">
                            {c.customerType}
                          </Badge>
                        </TableCell>
                        <TableCell>{c.packagePlan?.systemSizeKw || c.solarSystem?.inverterSize || '-'}</TableCell>
                        <TableCell>{c.packagePlan?.billingType || '-'}</TableCell>
                        <TableCell>{c.packagePlan?.monitoringTime || '-'}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={getReportStatusBadgeClass(c.status)}>
                            {c.status.replace(/_/g, ' ')}
                          </Badge>
                        </TableCell>
                        <TableCell>{c.accountExecutive?.fullName || c.accountExecutiveName || '-'}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </>
            )}

            {/* 7. CUSTOMER SYSTEM BRANDS TABLE (Merged Inverter, Battery, and Panel Brands) */}
            {activeCategory === 'SYSTEM_BRANDS' && (
              <>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <SortableHead label="Customer ID" sortKey="customerId" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    <SortableHead label="Customer Name" sortKey="fullName" sortConfig={sortConfig} onSort={toggleSort} />
                    <TableHead>Customer Address</TableHead>
                    <TableHead>Contact #</TableHead>
                    <SortableHead label="Sub Area" sortKey="subArea" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Area" sortKey="area" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Account Executive" sortKey="ae" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="City" sortKey="city" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Package" sortKey="package" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Customer Type" sortKey="customerType" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="System Type" sortKey="systemType" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Billing Type" sortKey="billingType" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="Inverter Brand" sortKey="inverterBrand" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="No of Inverters" sortKey="inverterCount" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    <TableHead>Inverter Sr. #</TableHead>
                    <SortableHead label="Battery Brand" sortKey="batteryBrand" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="No of Batteries" sortKey="batteryCount" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    <SortableHead label="Panel Brand" sortKey="panelBrand" sortConfig={sortConfig} onSort={toggleSort} />
                    <SortableHead label="No of Panels" sortKey="panelCount" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    <SortableHead label="Total Wattage" sortKey="totalWattage" sortConfig={sortConfig} onSort={toggleSort} align="right" />
                    <SortableHead label="Installer Name" sortKey="installer" sortConfig={sortConfig} onSort={toggleSort} />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!hasSearched ? (
                    <TableRow>
                      <TableCell colSpan={21} className="h-32 text-center text-xs text-[var(--color-slate-custom)] font-medium">
                        Select filters and click &quot;Search / Apply Filters&quot; to load report data.
                      </TableCell>
                    </TableRow>
                  ) : filteredCustomers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={21} className="h-32 text-center text-sm text-[var(--color-slate-custom)]">
                        No customer records found matching the selected brand filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    sortList(filteredCustomers, getCustomerSortValue).map((c) => {
                      const invSerials = getInverterSerials(c)
                      const firstInvSr = invSerials[0] || c.solarSystem?.inverterSerial || '—'
                      return (
                        <TableRow key={c.id} className="text-xs">
                          <TableCell className="font-mono font-bold text-[var(--color-ink)] whitespace-nowrap">
                            <Link href={`/dashboard/customers/${c.id}`} className="hover:underline text-amber-900">
                              {formatCustomerId(c.customerCode || c.id)}
                            </Link>
                          </TableCell>
                          <TableCell className="font-bold text-slate-900 whitespace-nowrap">{c.fullName}</TableCell>
                          <TableCell className="text-gray-600 max-w-xs truncate">{c.address}</TableCell>
                          <TableCell className="font-mono whitespace-nowrap">
                            <div>{c.contactNumber}</div>
                            {c.pocNumber && <div className="text-[10px] text-gray-400">POC: {c.pocNumber}</div>}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">{c.subArea || '—'}</TableCell>
                          <TableCell className="whitespace-nowrap">{c.area || '—'}</TableCell>
                          <TableCell className="whitespace-nowrap">{c.accountExecutive?.fullName || c.accountExecutiveName || '—'}</TableCell>
                          <TableCell className="whitespace-nowrap font-medium">{c.city}</TableCell>
                          <TableCell className="whitespace-nowrap">{c.packagePlan?.packageTier || 'Basic'}</TableCell>
                          <TableCell className="whitespace-nowrap">
                            <Badge variant="outline" className="rounded-full px-2.5 py-0.5 bg-slate-50 text-slate-700 border-slate-200 text-[10px]">
                              {c.customerType ? (c.customerType.charAt(0).toUpperCase() + c.customerType.slice(1).toLowerCase()) : 'Residential'}
                            </Badge>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">{c.solarSystem?.inverterType || c.packagePlan?.systemSizeKw || c.solarSystem?.inverterSize || '—'}</TableCell>
                          <TableCell className="whitespace-nowrap">{c.packagePlan?.billingType || '—'}</TableCell>
                          <TableCell className="font-bold text-[#002868] whitespace-nowrap">{c.solarSystem?.inverterBrand || '—'}</TableCell>
                          <TableCell className="font-mono tabular-nums text-right font-bold text-slate-800">
                            {c.solarSystem?.noOfInverters || (c.solarSystem?.inverterBrand ? 1 : '—')}
                          </TableCell>
                          <TableCell className="font-mono font-medium text-slate-800 whitespace-nowrap">
                            {firstInvSr}
                          </TableCell>
                          <TableCell className="font-bold text-[#002868] whitespace-nowrap">{c.solarSystem?.batteryBrand || '—'}</TableCell>
                          <TableCell className="font-mono tabular-nums text-right font-bold text-slate-800">
                            {c.solarSystem?.noOfBatteries || (c.solarSystem?.batteryBrand ? 1 : '—')}
                          </TableCell>
                          <TableCell className="font-bold text-[#002868] whitespace-nowrap">{c.solarSystem?.panelBrand || '—'}</TableCell>
                          <TableCell className="font-mono tabular-nums text-right font-bold text-slate-800">
                            {c.solarSystem?.noOfPanels || '—'}
                          </TableCell>
                          <TableCell className="font-mono tabular-nums text-right font-semibold text-emerald-800 whitespace-nowrap">
                            {c.solarSystem?.totalWattage ? `${c.solarSystem.totalWattage} W` : (c.solarSystem?.panelWattage ? `${c.solarSystem.panelWattage} W` : '—')}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">{c.assignedInstaller?.fullName || c.solarSystem?.installerName || '—'}</TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </>
            )}
          </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

