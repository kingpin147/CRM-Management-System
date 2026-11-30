'use client'

import * as React from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { CheckCircle2, Wrench, Search, Layers, ArrowRight, UserCheck, Edit3, FileText, ShoppingBag } from 'lucide-react'
import { EditCrfModal } from './components/EditCrfModal'
import { SectionHeader } from '@/components/ui/section-header'

type CustomerRecord = {
  id: string
  customerCode: string
  crfNumber: string | null
  fullName: string
  cnic: string
  contactNumber: string
  pocNumber?: string | null
  email?: string | null
  address?: string | null
  block?: string | null
  area?: string | null
  city: string
  status: string
  signupDate: string | Date | null
  assignedInstallerId?: string | null
  assignedInstaller?: { id: string; fullName: string } | null
  packagePlan: {
    packageTier?: string | null
    systemSizeKw?: string | null
    billingType?: string | null
    monitoringTime?: string | null
    totalAmount?: number | string | null
    appliedDiscount?: number | string | null
  } | null
  solarSystem: any | null
  transactions?: any[]
}

interface ManagerApprovalViewProps {
  customers: CustomerRecord[]
  installers?: Array<{ id: string; fullName: string; role: string; email: string }>
  userRole: string
  onAdvanceWorkflow: (formData: FormData) => Promise<void>
  onUpdateCrfWorkflow?: (formData: FormData) => Promise<void>
}

function formatCustomerId(code?: string | null): string {
  if (!code) return ''
  const digits = code.replace(/\D/g, '')
  return digits || code.replace(/^[A-Za-z]+-/, '')
}

function formatCrfNumber(crf?: string | null, code?: string | null): string {
  if (crf && crf.trim()) {
    return crf.startsWith('CRF-') ? crf : `CRF-${crf.replace(/^CRF/i, '').replace(/^-+/, '')}`
  }
  if (code) {
    const digits = code.replace(/\D/g, '')
    if (digits) return `CRF-${digits}`
  }
  return '—'
}

export function ManagerApprovalView({
  customers,
  installers,
  userRole,
  onAdvanceWorkflow,
  onUpdateCrfWorkflow,
}: ManagerApprovalViewProps) {
  const [editingCustomer, setEditingCustomer] = React.useState<CustomerRecord | null>(null)
  // Determine initial stage based on logged in user role
  const roleUpper = (userRole || '').toUpperCase()
  const isSales = roleUpper === 'SALES_MANAGER' || roleUpper === 'SALES'
  const isBilling = roleUpper === 'BILLING_MANAGER'
  const isOM = roleUpper === 'OM_MANAGER' || roleUpper === 'INSTALLATION'
  const isSpecificRole = isSales || isBilling || isOM

  const getInitialStage = (): 'ALL' | 'STAGE_1' | 'STAGE_2' | 'STAGE_3' => {
    if (isSales) return 'STAGE_1'
    if (isBilling) return 'STAGE_2'
    if (isOM) return 'STAGE_3'
    // Default to ALL for Admins, Super Admins, and General Managers
    return 'ALL'
  }

  const [selectedStage, setSelectedStage] = React.useState<'ALL' | 'STAGE_1' | 'STAGE_2' | 'STAGE_3'>(getInitialStage())
  const [searchQuery, setSearchQuery] = React.useState('')
  const [isSubmittingId, setIsSubmittingId] = React.useState<string | null>(null)

  const stage1Customers = React.useMemo(() => customers.filter(c => c.status === 'SIGNUP_GENERATED'), [customers])
  const stage2Customers = React.useMemo(() => customers.filter(c => c.status === 'PENDING_PAYMENT_VERIFICATION'), [customers])
  const stage3Customers = React.useMemo(() => customers.filter(c => c.status === 'PENDING_ACTIVATION'), [customers])

  const filteredCustomers = React.useMemo(() => {
    let list: CustomerRecord[] = []
    if (selectedStage === 'STAGE_1') list = stage1Customers
    else if (selectedStage === 'STAGE_2') list = stage2Customers
    else if (selectedStage === 'STAGE_3') list = stage3Customers
    else list = customers

    if (!searchQuery.trim()) return list

    const q = searchQuery.toLowerCase().trim()
    return list.filter(c => 
      c.fullName?.toLowerCase().includes(q) ||
      c.customerCode?.toLowerCase().includes(q) ||
      formatCustomerId(c.customerCode).includes(q) ||
      c.crfNumber?.toLowerCase().includes(q) ||
      formatCrfNumber(c.crfNumber, c.customerCode).toLowerCase().includes(q) ||
      c.contactNumber?.toLowerCase().includes(q) ||
      c.cnic?.toLowerCase().includes(q) ||
      c.city?.toLowerCase().includes(q)
    )
  }, [customers, selectedStage, searchQuery, stage1Customers, stage2Customers, stage3Customers])

  const handleAdvance = async (e: React.FormEvent<HTMLFormElement>, customer: CustomerRecord) => {
    e.preventDefault()
    if ((customer.status === 'SIGNUP_GENERATED' || customer.status === 'PENDING_PAYMENT_VERIFICATION') && !customer.assignedInstallerId && !customer.solarSystem?.installerName && !customer.assignedInstaller?.fullName) {
      setEditingCustomer(customer)
      alert('Please assign an Installer / Field Specialist before approving the job so it will be routed to their account.')
      return
    }
    setIsSubmittingId(customer.id)
    const formData = new FormData(e.currentTarget)
    try {
      await onAdvanceWorkflow(formData)
    } finally {
      setIsSubmittingId(null)
    }
  }

  return (
    <div className="space-y-6 animate-reveal">
      <SectionHeader
        action={
          <Badge variant="outline" className="bg-[#002868] text-white border-[#002868] px-3 py-1 text-xs font-semibold shadow-xs">
            Logged in Role: {userRole}
          </Badge>
        }
      >
        Manager Approval Pipeline
      </SectionHeader>

      {/* Pipeline Table with Filter Tabs & Search */}
      <Card className="shadow-sm border-line bg-white">
        <CardHeader className="py-4 border-b border-slate-200/80">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            {/* Filter Tabs - Clean Underline Style */}
            <div className="flex items-center gap-5 border-b border-slate-200 flex-wrap">
              {!isSpecificRole && (
              <button
                type="button"
                onClick={() => setSelectedStage('ALL')}
                className={`pb-2.5 border-b-2 inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  selectedStage === 'ALL'
                    ? 'border-[#002868] text-[#002868] font-bold'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <span>All Stages</span>
                <span className="px-2 py-0.5 rounded-full text-[11px] bg-slate-100 text-slate-700 font-mono">{customers.length}</span>
              </button>
              )}

              {(!isSpecificRole || isSales) && (
              <button
                type="button"
                onClick={() => setSelectedStage('STAGE_1')}
                className={`pb-2.5 border-b-2 inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  selectedStage === 'STAGE_1'
                    ? 'border-amber-600 text-amber-800 font-bold'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <span>Sales Manager List</span>
                <span className="px-2 py-0.5 rounded-full text-[11px] bg-amber-50 text-amber-800 font-mono">{stage1Customers.length}</span>
              </button>
              )}

              {(!isSpecificRole || isBilling || isSales) && (
              <button
                type="button"
                onClick={() => setSelectedStage('STAGE_2')}
                className={`pb-2.5 border-b-2 inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  selectedStage === 'STAGE_2'
                    ? 'border-blue-600 text-blue-800 font-bold'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <span>Payment Verification</span>
                <span className="px-2 py-0.5 rounded-full text-[11px] bg-blue-50 text-blue-800 font-mono">{stage2Customers.length}</span>
              </button>
              )}

              {(!isSpecificRole || isOM) && (
              <button
                type="button"
                onClick={() => setSelectedStage('STAGE_3')}
                className={`pb-2.5 border-b-2 inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  selectedStage === 'STAGE_3'
                    ? 'border-[#002868] text-[#002868] font-bold'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <span>O&M Manager List</span>
                <span className="px-2 py-0.5 rounded-full text-[11px] bg-sky-50 text-sky-800 font-mono">{stage3Customers.length}</span>
              </button>
              )}
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search customer name, CRF, CNIC, city..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 text-xs h-10 rounded-lg border-slate-200 bg-white shadow-2xs"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Customer ID</TableHead>
                <TableHead>CRF #</TableHead>
                <TableHead>Customer Name</TableHead>
                <TableHead>System / Package</TableHead>
                <TableHead>Contact & City</TableHead>
                <TableHead>Current Stage</TableHead>
                <TableHead>Responsible Dept</TableHead>
                <TableHead className="text-right">Workflow Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCustomers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-36 text-center text-xs text-slate-500">
                    <div className="space-y-1">
                      <p className="font-medium text-slate-700">No customers found in this approval queue.</p>
                      <p className="text-[11px] text-slate-400">All pending accounts have been reviewed or match no search query.</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                filteredCustomers.map((c) => {
                  const isStage1 = c.status === 'SIGNUP_GENERATED'
                  const isStage2 = c.status === 'PENDING_PAYMENT_VERIFICATION'
                  const isStage3 = c.status === 'PENDING_ACTIVATION'
                  const isSubmitting = isSubmittingId === c.id

                  return (
                    <TableRow key={c.id} className="text-xs">
                      {/* Column 1: Customer ID (Digits Only) */}
                      <TableCell className="font-mono text-xs font-bold text-[#002868]">
                        <Link href={`/dashboard/customers/${c.id}`} className="hover:underline font-bold text-[#002868]">
                          {formatCustomerId(c.customerCode || c.id)}
                        </Link>
                      </TableCell>

                      {/* Column 2: CRF # */}
                      <TableCell className="font-mono text-xs font-semibold text-slate-700">
                        {formatCrfNumber(c.crfNumber, c.customerCode)}
                      </TableCell>

                      {/* Column 3: Customer Name & CNIC */}
                      <TableCell className="font-medium text-xs text-[var(--color-ink)]">
                        <Link href={`/dashboard/customers/${c.id}`} className="hover:underline font-bold text-slate-900 block">
                          {c.fullName}
                        </Link>
                        <span className="text-[11px] text-slate-500 font-mono">{c.cnic}</span>
                      </TableCell>

                      {/* System & Package Tier */}
                      <TableCell className="text-xs">
                        <span className="font-bold text-slate-800">{c.packagePlan?.packageTier || 'Comprehensive'}</span>
                        <span className="block text-[11px] text-slate-500">
                          {c.packagePlan?.systemSizeKw || '1-10 kW'} • {c.packagePlan?.billingType || 'Monthly'}
                        </span>
                        {Number(c.packagePlan?.appliedDiscount) > 0 && (
                          <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[10px] font-semibold mt-1">
                            {Number(c.packagePlan?.appliedDiscount)}% Discount
                          </Badge>
                        )}
                      </TableCell>

                      {/* Contact & City */}
                      <TableCell className="text-xs">
                        <span className="font-mono text-slate-700 block">{c.contactNumber}</span>
                        {c.pocNumber && (
                          <span className="font-mono text-[10px] text-slate-500 block">POC: {c.pocNumber}</span>
                        )}
                        <span className="block text-[11px] text-slate-500 font-medium">{c.city}</span>
                      </TableCell>

                      {/* Current Stage Badge */}
                      <TableCell className="text-xs">
                        <Badge 
                          variant="outline"
                          className={`rounded-full px-2.5 py-0.5 ${
                            isStage1 ? 'bg-amber-50 text-amber-800 border-amber-200 font-semibold' :
                            isStage2 ? 'bg-blue-50 text-blue-800 border-blue-200 font-semibold' :
                            'bg-sky-50 text-sky-800 border-sky-200 font-semibold'
                          }`}
                        >
                          {isStage1 ? 'Pending on Sales' : isStage2 ? 'Pending for Payment Verification' : 'Pending for O&M'}
                        </Badge>
                      </TableCell>

                      {/* Responsible Department & Assigned Technician */}
                      <TableCell className="text-xs">
                        <span className="font-semibold text-slate-800 block">
                          {isStage1 ? 'Sales Manager' : isStage2 ? 'Billing Manager' : 'O&M Manager'}
                        </span>
                        {(c.assignedInstaller?.fullName || c.solarSystem?.installerName) && (
                          <Badge variant="outline" className="rounded-full bg-emerald-50 text-emerald-800 border-emerald-200 text-[10px] font-medium mt-0.5 px-2">
                            Assigned: {c.assignedInstaller?.fullName || c.solarSystem?.installerName}
                          </Badge>
                        )}
                      </TableCell>

                      {/* Workflow Action Buttons (Edit CRF + Approval) */}
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {/* 1. Edit / Check CRF Form Button */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => setEditingCustomer(c)}
                            className="h-8 w-8 rounded-full text-amber-600 hover:text-amber-700 hover:bg-amber-50 cursor-pointer"
                            title="Check & Edit CRF"
                            aria-label="Check & Edit CRF"
                          >
                            <Edit3 className="h-4 w-4" />
                          </Button>

                          {/* 2. Direct Stage Approval Button */}
                          <form onSubmit={(e) => handleAdvance(e, c)} className="inline-block">
                            <input type="hidden" name="customerId" value={c.id} />
                            <input type="hidden" name="currentStatus" value={c.status} />
                            <Button 
                              type="submit" 
                              size="sm" 
                              disabled={isSubmitting}
                              className={
                                isStage1 ? 'bg-amber-600 hover:bg-amber-700 text-white text-xs gap-1.5 shadow-xs font-bold cursor-pointer' :
                                isStage2 ? 'bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5 shadow-xs font-bold cursor-pointer' :
                                'bg-[#135d86] hover:bg-[#f16232] text-white text-xs gap-1.5 shadow-xs font-bold cursor-pointer'
                              }
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {isSubmitting 
                                ? 'Advancing...' 
                                : isStage1 ? 'Sales Manager Approval' 
                                : isStage2 ? 'Payment Verified' 
                                : 'O&M Manager Approval'}
                            </Button>
                          </form>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Edit CRF Modal for Managers */}
      {editingCustomer && onUpdateCrfWorkflow && (
        <EditCrfModal
          customer={editingCustomer}
          installers={installers}
          isOpen={!!editingCustomer}
          onClose={() => setEditingCustomer(null)}
          onSaveCrf={onUpdateCrfWorkflow}
        />
      )}
    </div>
  )
}
