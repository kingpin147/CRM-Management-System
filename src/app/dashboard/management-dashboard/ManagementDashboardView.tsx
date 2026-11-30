'use client'

import * as React from 'react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

interface ManagementDashboardViewProps {
  initialCustomers: any[]
  initialTickets: any[]
  initialInvoices: any[]
  initialTransactions: any[]
  initialLedgerEntries: any[]
}

type PeriodFilter = 'MTD' | 'YTD'

export const ACTIVE_CUSTOMER_STATUSES = ['CONNECTION_ACTIVE', 'FOC_CONNECTION', 'IN_HOUSE_CONNECTION'] as const

export function isActiveCustomerStatus(status?: string | null) {
  const normalizedStatus = (status || '').trim().toUpperCase()
  return ACTIVE_CUSTOMER_STATUSES.some((activeStatus) => activeStatus === normalizedStatus)
}

export function getActiveHouseCount(customers: any[]) {
  return customers.filter((customer) => isActiveCustomerStatus(customer?.status)).length
}

export function ManagementDashboardView({
  initialCustomers,
  initialTickets,
  initialInvoices,
  initialTransactions,
  initialLedgerEntries,
}: ManagementDashboardViewProps) {
  const [period, setPeriod] = React.useState<PeriodFilter>('MTD')

  // Derive date bounds based on selected period
  const dateRange = React.useMemo(() => {
    const now = new Date()
    const start = new Date(now)
    const end = new Date(now)
    end.setHours(23, 59, 59, 999)

    if (period === 'MTD') {
      start.setDate(1)
      start.setHours(0, 0, 0, 0)
    } else {
      // YTD
      start.setMonth(0, 1)
      start.setHours(0, 0, 0, 0)
    }
    return { start, end }
  }, [period])

  // 1. SALES METRICS COMPUTATION
  const salesMetrics = React.useMemo(() => {
    const { start, end } = dateRange

    // Signups in period
    const signups = initialCustomers.filter((c) => {
      const d = new Date(c.signupDate || c.createdAt || 0)
      return d >= start && d <= end
    })

    const noOfSignups = signups.length

    // Amount Payable for Sales Signups in period
    let amountPayable = 0
    signups.forEach((c) => {
      const isFOC = c.status === 'FOC_CONNECTION' || 
                    c.packagePlan?.billingType === 'FOC' || 
                    (c.packagePlan?.packageTier || '').toUpperCase() === 'FOC'

      if (isFOC) {
        // FOC signups have 0 payable
        return
      }

      // Check signup invoices generated for this customer
      const signupInvoices = (c.invoices || []).filter((inv: any) => {
        const invDate = new Date(inv.createdAt || inv.billingPeriod || 0)
        return invDate >= start && invDate <= end
      })

      if (signupInvoices.length > 0) {
        amountPayable += signupInvoices.reduce((sum: number, inv: any) => sum + Number(inv.totalAmount || inv.amount || 0), 0)
      } else if (c.packagePlan && c.packagePlan.totalAmount != null) {
        amountPayable += Number(c.packagePlan.totalAmount)
      } else if (c.packagePlan && c.packagePlan.monthlyBasePrice != null) {
        amountPayable += Number(c.packagePlan.monthlyBasePrice)
      } else {
        // Check initial ledger debits if any
        const initialDebits = (c.ledgerEntries || []).reduce((sum: number, le: any) => sum + Number(le.debit || 0), 0)
        amountPayable += initialDebits
      }
    })

    // Sales Collection in period (payments from signup transactions or initial receipts)
    let collection = 0
    initialTransactions.forEach((tx) => {
      const txDate = new Date(tx.createdAt || 0)
      if (txDate >= start && txDate <= end) {
        const isSales = signups.some((s) => s.id === tx.customerId) || (tx.paymentMethod || '').toLowerCase().includes('signup') || (tx.status || '').toLowerCase().includes('signup')
        if (isSales) {
          collection += Number(tx.amount || 0)
        }
      }
    })

    // If transactions are sparse, compute from ledger credits on signup
    if (collection === 0) {
      signups.forEach((c) => {
        (c.ledgerEntries || []).forEach((le: any) => {
          const leDate = new Date(le.date || le.createdAt || 0)
          if (leDate >= start && leDate <= end) {
            collection += Number(le.credit || 0)
          }
        })
      })
    }

    if (collection > amountPayable && amountPayable > 0) {
      amountPayable = collection
    }

    const balance = Math.max(0, amountPayable - collection)
    const collectionPct = amountPayable > 0 ? Math.min(100, Math.round((collection / amountPayable) * 100)) : 0

    return {
      noOfSignups,
      amountPayable,
      collection,
      balance,
      collectionPct,
    }
  }, [initialCustomers, initialTransactions, dateRange])

  // 2. BILLING & ACCOUNTS RECEIVABLE METRICS COMPUTATION
  const billingMetrics = React.useMemo(() => {
    const { start, end } = dateRange

    // Only currently active customers should count as houses in the dashboard.
    const activeHouses = initialCustomers.filter((c) => isActiveCustomerStatus(c?.status))
    const noOfHouses = getActiveHouseCount(initialCustomers)

    // Recurring Invoices billed in period
    let amountPayable = 0
    initialInvoices.forEach((inv) => {
      const invDate = new Date(inv.billingPeriod || inv.createdAt || 0)
      if (invDate >= start && invDate <= end) {
        amountPayable += Number(inv.totalAmount || inv.amount || 0)
      }
    })

    // Recurring Payments collected in period
    let collection = 0
    initialLedgerEntries.forEach((le) => {
      const leDate = new Date(le.date || le.createdAt || 0)
      if (leDate >= start && leDate <= end) {
        const narr = (le.narration || '').toLowerCase()
        const isNotSales = !narr.includes('signup') && !narr.includes('advance')
        if (Number(le.credit) > 0 && isNotSales) {
          collection += Number(le.credit || 0)
        }
      }
    })

    if (amountPayable === 0 && noOfHouses > 0) {
      // Estimate from active non-FOC package plans only
      const nonFocHouses = activeHouses.filter((c) => 
        c.status !== 'FOC_CONNECTION' && 
        c.packagePlan?.billingType !== 'FOC' && 
        (c.packagePlan?.packageTier || '').toUpperCase() !== 'FOC'
      )
      if (nonFocHouses.length > 0) {
        amountPayable = nonFocHouses.reduce((sum, c) => sum + Number(c.packagePlan?.totalAmount || c.packagePlan?.monthlyBasePrice || 0), 0)
      }
    }

    const balance = Math.max(0, amountPayable - collection)
    const collectionPct = amountPayable > 0 ? Math.min(100, Math.round((collection / amountPayable) * 100)) : 0

    return {
      noOfHouses,
      amountPayable,
      collection,
      balance,
      collectionPct,
    }
  }, [initialCustomers, initialInvoices, initialLedgerEntries, dateRange])

  // 3. COMPLAINT DETAILS METRICS BY DEPARTMENT
  const complaintMetrics = React.useMemo(() => {
    const { start, end } = dateRange

    // Filter tickets in period (or all active if within date range)
    const periodTickets = initialTickets.filter((t) => {
      const tDate = new Date(t.createdAt || 0)
      return tDate >= start && tDate <= end
    })

    const depts = [
      { key: 'Customer Support', label: 'Customer Support', match: ['customer support', 'customer service', 'support'] },
      { key: 'Operations & Maintenance', label: 'Operations & Maintenance', match: ['operation & maintenance', 'operations & maintenance', 'o&m', 'om'] },
      { key: 'Sales', label: 'Sales', match: ['sales', 'sales lead'] },
      { key: 'Billing', label: 'Billing', match: ['billing'] },
    ]

    const stats = depts.map((d) => {
      const deptTickets = periodTickets.filter((t) => {
        const assigned = (t.assignedTo || '').toLowerCase()
        const cat = (t.category || '').toLowerCase()
        return d.match.some((m) => assigned.includes(m) || cat.includes(m))
      })

      const noOfTickets = deptTickets.length
      const resolved = deptTickets.filter((t) => (t.status || '').toUpperCase() === 'RESOLVED').length
      const onHold = deptTickets.filter((t) => (t.status || '').toUpperCase() === 'ON_HOLD' || (t.status || '').toUpperCase() === 'ONHOLD').length
      const closed = deptTickets.filter((t) => (t.status || '').toUpperCase() === 'CLOSED').length
      const pending = deptTickets.filter((t) => (t.status || '').toUpperCase() === 'PENDING').length

      return {
        department: d.label,
        noOfTickets,
        resolved,
        onHold,
        closed,
        pending,
      }
    })

    // Totals row
    const total = {
      department: 'Total',
      noOfTickets: stats.reduce((s, d) => s + d.noOfTickets, 0),
      resolved: stats.reduce((s, d) => s + d.resolved, 0),
      onHold: stats.reduce((s, d) => s + d.onHold, 0),
      closed: stats.reduce((s, d) => s + d.closed, 0),
      pending: stats.reduce((s, d) => s + d.pending, 0),
    }

    return { stats, total }
  }, [initialTickets, dateRange])

  // 4. REVENUE SUMMARY
  const revenueSummary = React.useMemo(() => {
    const salesCol = salesMetrics.collection
    const billingCol = billingMetrics.collection
    const totalCol = salesCol + billingCol

    return {
      sales: salesCol,
      billing: billingCol,
      total: totalCol,
    }
  }, [salesMetrics.collection, billingMetrics.collection])

  const formatNumber = (val: number) => {
    return val.toLocaleString('en-US')
  }

  const zeroOrTone = (val: number, activeClass: string) =>
    val === 0 ? 'text-slate-400' : activeClass

  return (
    <div className="font-sans space-y-6 max-w-7xl mx-auto">
      {/* Unified Top Bar: Title + Segmented Period Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Management Dashboard
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Active View: <span className="font-medium text-slate-700">{period === 'MTD' ? 'Month to date (MTD)' : 'Year to date (YTD)'}</span>
          </p>
        </div>

        <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/80 p-1 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setPeriod('MTD')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
              period === 'MTD'
                ? 'bg-[#0F2942] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Month to date
          </button>
          <button
            type="button"
            onClick={() => setPeriod('YTD')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
              period === 'YTD'
                ? 'bg-[#0F2942] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Year to date
          </button>
        </div>
      </div>

      {/* Top Row: Sales & Billing Bento KPI Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <MetricOverviewCard
          title="Sales"
          countLabel="No. of Sign-ups"
          countValue={salesMetrics.noOfSignups}
          amountPayable={salesMetrics.amountPayable}
          collection={salesMetrics.collection}
          balance={salesMetrics.balance}
          collectionPct={salesMetrics.collectionPct}
          formatNumber={formatNumber}
        />
        <MetricOverviewCard
          title="Billing & Accounts Receivable"
          countLabel="No. of Houses"
          countValue={billingMetrics.noOfHouses}
          amountPayable={billingMetrics.amountPayable}
          collection={billingMetrics.collection}
          balance={billingMetrics.balance}
          collectionPct={billingMetrics.collectionPct}
          formatNumber={formatNumber}
        />
      </div>

      {/* Bottom Row: Complaint Details & Revenue Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* 3. COMPLAINT DETAILS CARD (7 cols) */}
        <div className="lg:col-span-7 bg-white border border-slate-200 border-t-2 border-t-[#0F2942] rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 pt-4 pb-3 border-b border-slate-100">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#0F2942]">
              Complaint Details
            </h2>
          </div>
          <Table>
            <TableHeader className="bg-slate-50/80 border-b border-slate-100">
              <TableRow className="hover:bg-transparent">
                <TableHead className="font-semibold text-xs text-slate-600 px-5 py-3">Department</TableHead>
                <TableHead className="font-semibold text-xs text-slate-600 text-right px-4 py-3">No. of Tickets</TableHead>
                <TableHead className="font-semibold text-xs text-slate-600 text-right px-4 py-3">Resolved</TableHead>
                <TableHead className="font-semibold text-xs text-slate-600 text-right px-4 py-3">On Hold</TableHead>
                <TableHead className="font-semibold text-xs text-slate-600 text-right px-4 py-3">Closed</TableHead>
                <TableHead className="font-semibold text-xs text-slate-600 text-right px-5 py-3">Pending Tickets</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-slate-100">
              {complaintMetrics.stats.map((row) => (
                <TableRow key={row.department} className="hover:bg-slate-50/60 border-0 text-xs">
                  <TableCell className="font-medium text-slate-800 px-5 py-3">
                    {row.department}
                  </TableCell>
                  <TableCell className={`text-right tabular-nums font-semibold px-4 py-3 ${zeroOrTone(row.noOfTickets, 'text-[#0F2942]')}`}>
                    {formatNumber(row.noOfTickets)}
                  </TableCell>
                  <TableCell className={`text-right tabular-nums font-semibold px-4 py-3 ${zeroOrTone(row.resolved, 'text-emerald-700')}`}>
                    {formatNumber(row.resolved)}
                  </TableCell>
                  <TableCell className={`text-right tabular-nums font-semibold px-4 py-3 ${zeroOrTone(row.onHold, 'text-slate-700')}`}>
                    {formatNumber(row.onHold)}
                  </TableCell>
                  <TableCell className={`text-right tabular-nums font-semibold px-4 py-3 ${zeroOrTone(row.closed, 'text-slate-700')}`}>
                    {formatNumber(row.closed)}
                  </TableCell>
                  <TableCell className={`text-right tabular-nums font-semibold px-5 py-3 ${zeroOrTone(row.pending, 'text-amber-700')}`}>
                    {formatNumber(row.pending)}
                  </TableCell>
                </TableRow>
              ))}

              {/* Total Row */}
              <TableRow className="bg-slate-50 hover:bg-slate-50 font-semibold text-xs border-t border-slate-200">
                <TableCell className="font-semibold text-[#0F2942] px-5 py-3">
                  {complaintMetrics.total.department}
                </TableCell>
                <TableCell className={`text-right tabular-nums font-semibold px-4 py-3 ${zeroOrTone(complaintMetrics.total.noOfTickets, 'text-[#0F2942]')}`}>
                  {formatNumber(complaintMetrics.total.noOfTickets)}
                </TableCell>
                <TableCell className={`text-right tabular-nums font-semibold px-4 py-3 ${zeroOrTone(complaintMetrics.total.resolved, 'text-emerald-700')}`}>
                  {formatNumber(complaintMetrics.total.resolved)}
                </TableCell>
                <TableCell className={`text-right tabular-nums font-semibold px-4 py-3 ${zeroOrTone(complaintMetrics.total.onHold, 'text-slate-700')}`}>
                  {formatNumber(complaintMetrics.total.onHold)}
                </TableCell>
                <TableCell className={`text-right tabular-nums font-semibold px-4 py-3 ${zeroOrTone(complaintMetrics.total.closed, 'text-slate-700')}`}>
                  {formatNumber(complaintMetrics.total.closed)}
                </TableCell>
                <TableCell className={`text-right tabular-nums font-semibold px-5 py-3 ${zeroOrTone(complaintMetrics.total.pending, 'text-amber-700')}`}>
                  {formatNumber(complaintMetrics.total.pending)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>

        {/* 4. REVENUE SUMMARY CARD (5 cols) */}
        <div className="lg:col-span-5 bg-white border border-slate-200 border-t-2 border-t-[#0F2942] rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 pt-4 pb-3 border-b border-slate-100">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#0F2942]">
              Revenue Summary
            </h2>
          </div>
          <Table>
            <TableHeader className="bg-slate-50/80 border-b border-slate-100">
              <TableRow className="hover:bg-transparent">
                <TableHead className="font-semibold text-xs text-slate-600 px-5 py-3 w-1/2">Description</TableHead>
                <TableHead className="font-semibold text-xs text-slate-600 text-right px-5 py-3 w-1/2">Collection (PKR)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-slate-100">
              <TableRow className="hover:bg-slate-50/60 border-0 text-xs">
                <TableCell className="font-medium text-slate-800 px-5 py-3">
                  Sales
                </TableCell>
                <TableCell className={`text-right tabular-nums font-semibold px-5 py-3 ${zeroOrTone(revenueSummary.sales, 'text-[#0F2942]')}`}>
                  {formatNumber(revenueSummary.sales)}
                </TableCell>
              </TableRow>

              <TableRow className="hover:bg-slate-50/60 border-0 text-xs">
                <TableCell className="font-medium text-slate-800 px-5 py-3">
                  Billing
                </TableCell>
                <TableCell className={`text-right tabular-nums font-semibold px-5 py-3 ${zeroOrTone(revenueSummary.billing, 'text-[#0F2942]')}`}>
                  {formatNumber(revenueSummary.billing)}
                </TableCell>
              </TableRow>

              {/* Total Collection Row */}
              <TableRow className="bg-slate-50 hover:bg-slate-50 font-semibold text-xs border-t border-slate-200">
                <TableCell className="font-semibold text-[#0F2942] px-5 py-3">
                  Total Collection
                </TableCell>
                <TableCell className={`text-right tabular-nums font-bold text-sm px-5 py-3 ${zeroOrTone(revenueSummary.total, 'text-[#0F2942]')}`}>
                  {formatNumber(revenueSummary.total)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  )
}

interface MetricOverviewCardProps {
  title: string
  countLabel: string
  countValue: number
  amountPayable: number
  collection: number
  balance: number
  collectionPct: number
  formatNumber: (val: number) => string
}

function MetricOverviewCard({
  title,
  countLabel,
  countValue,
  amountPayable,
  collection,
  balance,
  collectionPct,
  formatNumber,
}: MetricOverviewCardProps) {
  const clampedPct = Math.max(0, Math.min(100, collectionPct))

  return (
    <div className="bg-white border border-slate-200 border-t-2 border-t-[#0F2942] rounded-xl p-5 shadow-sm flex flex-col justify-between gap-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#0F2942]">
          {title}
        </h2>
        <span className="text-[11px] font-medium text-slate-500">PKR</span>
      </div>

      {/* 4-Metric Stat Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div>
          <p className="text-[11px] font-medium text-slate-500">{countLabel}</p>
          <p className={`mt-1 text-lg font-bold tabular-nums ${countValue === 0 ? 'text-slate-400' : 'text-slate-900'}`}>
            {formatNumber(countValue)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-slate-500">Amount Payable</p>
          <p className={`mt-1 text-lg font-bold tabular-nums ${amountPayable === 0 ? 'text-slate-400' : 'text-slate-900'}`}>
            {formatNumber(amountPayable)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-slate-500">Collection</p>
          <p className={`mt-1 text-lg font-bold tabular-nums ${collection === 0 ? 'text-slate-400' : 'text-[#0F2942]'}`}>
            {formatNumber(collection)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-slate-500">Balance</p>
          <p className={`mt-1 text-lg font-bold tabular-nums ${balance === 0 ? 'text-slate-400' : 'text-amber-700'}`}>
            {formatNumber(balance)}
          </p>
        </div>
      </div>

      {/* Compact Collection Efficiency Progress Bar */}
      <div className="pt-3 border-t border-slate-100 flex items-center gap-3">
        <span className="text-xs font-medium text-slate-600 shrink-0">Collection %</span>
        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#0F2942] rounded-full transition-all duration-300"
            style={{ width: `${clampedPct}%` }}
          />
        </div>
        <span className={`text-xs font-bold tabular-nums shrink-0 ${clampedPct === 0 ? 'text-slate-400' : 'text-[#0F2942]'}`}>
          {clampedPct}%
        </span>
      </div>
    </div>
  )
}
