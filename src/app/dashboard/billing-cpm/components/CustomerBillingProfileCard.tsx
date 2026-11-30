'use client'

import * as React from 'react'
import Link from 'next/link'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { User, ExternalLink, ChevronDown, ChevronUp, History } from 'lucide-react'

import { SectionHeader } from '@/components/ui/section-header'
import { formatDate } from '@/lib/utils'

type CustomerBillingData = {
  id: string
  customerCode: string
  crfNumber?: string | null
  fullName: string
  contactNumber: string
  email?: string | null
  cnic?: string | null
  customerType?: string | null
  address: string
  subArea?: string | null
  area?: string | null
  city: string
  status: string
  currentBalance: number
  totalInvoiced?: number
  totalPaid?: number
  packagePlan?: {
    systemSizeKw?: string
    packageTier?: string
    billingType?: string
    monitoringTime?: string
    totalAmount?: number
    appliedDiscount?: number | null
  } | null
  recentLedger?: {
    id: string
    date: string | Date
    refNumber?: string | null
    narration: string
    debit: number
    credit: number
    balance: number
  }[]
}

export function CustomerBillingProfileCard({ customer }: { customer: CustomerBillingData }) {
  const [showLedger, setShowLedger] = React.useState(false)

  if (!customer) return null

  const isDebtor = customer.currentBalance > 0
  const isCreditor = customer.currentBalance < 0

  return (
    <div className="space-y-4 transition-all animate-in fade-in-50">
      
      {/* 1. Header Summary Card (Navy Header matching Customer Profile) */}
      <Card className="shadow-sm border-slate-200 overflow-hidden bg-white">
        <SectionHeader
          leftAction={
            <Badge variant="outline" className="font-mono text-[10px] bg-slate-100 text-slate-700 border-slate-200">
              ID: {customer.customerCode}
            </Badge>
          }
          action={
            <div className="flex items-center gap-2 shrink-0">
              <Badge 
                variant="outline"
                className={
                  customer.status === 'CONNECTION_ACTIVE'
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300 text-xs font-semibold px-2 py-0.5'
                    : 'bg-amber-100 text-amber-800 border-amber-300 text-xs font-semibold px-2 py-0.5'
                }
              >
                {customer.status?.replace(/_/g, ' ')}
              </Badge>
              <Link href={`/dashboard/customers/${customer.id}`} target="_blank">
                <Button size="sm" variant="outline" className="h-7 px-2 text-xs font-semibold border-slate-300 text-[#f26522] gap-1 cursor-pointer hover:bg-orange-50">
                  Full Profile <ExternalLink className="h-3 w-3" />
                </Button>
              </Link>
            </div>
          }
        >
          {customer.fullName}
        </SectionHeader>

        {/* 2. Customer Profile Details Grid (Matching Customer Profile & Ledger View) */}
        <CardContent className="p-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            
            {/* Left Column: Personal Identification */}
            <div>
              <Table>
                <TableBody>
                  <TableRow className="border-b hover:bg-transparent">
                    <TableCell className="font-bold text-xs w-36 bg-slate-50/70 border-r border-slate-200 text-[#002868]">Customer ID</TableCell>
                    <TableCell className="font-mono text-xs font-bold text-slate-900">
                      {customer.customerCode}
                    </TableCell>
                  </TableRow>
                  <TableRow className="border-b hover:bg-transparent">
                    <TableCell className="font-bold text-xs bg-slate-50/70 border-r border-slate-200 text-[#002868]">Customer Name</TableCell>
                    <TableCell className="text-xs font-semibold text-slate-900">{customer.fullName}</TableCell>
                  </TableRow>
                  <TableRow className="border-b hover:bg-transparent">
                    <TableCell className="font-bold text-xs bg-slate-50/70 border-r border-slate-200 text-[#002868]">Contact Number</TableCell>
                    <TableCell className="text-xs text-slate-900 font-medium font-mono">{customer.contactNumber}</TableCell>
                  </TableRow>
                  <TableRow className="border-b hover:bg-transparent">
                    <TableCell className="font-bold text-xs bg-slate-50/70 border-r border-slate-200 text-[#002868]">Email</TableCell>
                    <TableCell className="text-xs text-slate-800">{customer.email || '—'}</TableCell>
                  </TableRow>
                  <TableRow className="hover:bg-transparent">
                    <TableCell className="font-bold text-xs bg-slate-50/70 border-r border-slate-200 text-[#002868]">CNIC #</TableCell>
                    <TableCell className="text-xs font-mono text-slate-800">{customer.cnic || '—'}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>

            {/* Right Column: Financial Ledger Summary & Active Package */}
            <div>
              <Table>
                <TableBody>
                  <TableRow className="border-b hover:bg-transparent">
                    <TableCell className="font-bold text-xs w-36 bg-slate-50/70 border-r border-slate-200 text-[#002868]">Current Balance</TableCell>
                    <TableCell className="text-xs font-mono font-bold">
                      <span className={isDebtor ? 'text-rose-600 font-extrabold text-sm' : isCreditor ? 'text-emerald-600 font-extrabold text-sm' : 'text-slate-700'}>
                        Rs. {Math.abs(customer.currentBalance).toLocaleString()} {isDebtor ? ' (Dr Payable)' : isCreditor ? ' (Cr Advance)' : ' (Cleared)'}
                      </span>
                    </TableCell>
                  </TableRow>
                  <TableRow className="border-b hover:bg-transparent">
                    <TableCell className="font-bold text-xs bg-slate-50/70 border-r border-slate-200 text-[#002868]">Total Invoiced</TableCell>
                    <TableCell className="text-xs font-mono text-slate-800">
                      Rs. {(customer.totalInvoiced || 0).toLocaleString()}
                    </TableCell>
                  </TableRow>
                  <TableRow className="border-b hover:bg-transparent">
                    <TableCell className="font-bold text-xs bg-slate-50/70 border-r border-slate-200 text-[#002868]">Total Received</TableCell>
                    <TableCell className="text-xs font-mono text-emerald-700 font-semibold">
                      Rs. {(customer.totalPaid || 0).toLocaleString()}
                    </TableCell>
                  </TableRow>
                  <TableRow className="hover:bg-transparent">
                    <TableCell className="font-bold text-xs bg-slate-50/70 border-r border-slate-200 text-[#002868]">Package Plan</TableCell>
                    <TableCell className="text-xs text-slate-800">
                      {customer.packagePlan ? (
                        <span className="font-semibold text-[#002868] inline-flex items-center flex-wrap gap-1">
                          <span>{customer.packagePlan.packageTier} ({customer.packagePlan.systemSizeKw}) &bull; Rs. {(customer.packagePlan.totalAmount || 0).toLocaleString()} / {customer.packagePlan.billingType}</span>
                          {Number(customer.packagePlan.appliedDiscount) > 0 && (
                            <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[10px] font-semibold">
                              {Number(customer.packagePlan.appliedDiscount)}% Discount
                            </Badge>
                          )}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">No package assigned</span>
                      )}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>

          </div>
        </CardContent>

        {/* 3. Collapsible Ledger Activity Section */}
        {customer.recentLedger && customer.recentLedger.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50/50 p-2.5">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowLedger(!showLedger)}
                className="flex items-center gap-1.5 text-xs font-bold text-[#002868] hover:text-amber-600 transition-colors cursor-pointer"
              >
                <History className="h-3.5 w-3.5" />
                <span>{showLedger ? 'Hide Recent Ledger Activity' : `View Recent Ledger Activity (${customer.recentLedger.length} entries)`}</span>
                {showLedger ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>

              <span className="text-[11px] text-slate-500 font-mono">
                Ledger Status: {isDebtor ? 'Outstanding Payable' : 'Up to date'}
              </span>
            </div>

            {showLedger && (
              <div className="mt-3 bg-white rounded-lg border border-slate-200 overflow-hidden animate-in fade-in-50">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="text-[11px]">Date</TableHead>
                      <TableHead className="text-[11px]">Ref #</TableHead>
                      <TableHead className="text-[11px]">Description</TableHead>
                      <TableHead className="text-[11px] text-right">Debit (Rs.)</TableHead>
                      <TableHead className="text-[11px] text-right">Credit (Rs.)</TableHead>
                      <TableHead className="text-[11px] text-right">Balance (Rs.)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {customer.recentLedger.map((le, idx) => (
                      <TableRow key={le.id || idx}>
                        <TableCell className="text-xs font-mono text-slate-600 whitespace-nowrap">
                          {formatDate(le.date)}
                        </TableCell>
                        <TableCell className="text-xs font-mono font-semibold text-slate-800">
                          {le.refNumber || '—'}
                        </TableCell>
                        <TableCell className="text-xs text-slate-700">
                          {le.narration}
                        </TableCell>
                        <TableCell className="text-xs font-mono text-right tabular-nums text-rose-600 font-semibold">
                          {le.debit > 0 ? le.debit.toLocaleString() : '—'}
                        </TableCell>
                        <TableCell className="text-xs font-mono text-right tabular-nums text-emerald-600 font-semibold">
                          {le.credit > 0 ? le.credit.toLocaleString() : '—'}
                        </TableCell>
                        <TableCell className="text-xs font-mono font-bold text-right tabular-nums text-slate-900">
                          {le.balance.toLocaleString()}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  )
}
