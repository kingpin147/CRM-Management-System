'use client'

import * as React from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Search, Wrench, CheckCircle2, Eye, Sun, RotateCcw, ShieldCheck, MapPin, Sparkles, Clock, AlertTriangle, ArrowRight, Download } from 'lucide-react'
import { InstallerAuditModal } from './InstallerAuditModal'
import { activateIpNocConnection, assignInstallerToAudit } from './actions'
import { useRouter } from 'next/navigation'
import { SectionHeader } from '@/components/ui/section-header'
import { formatDate, calculateNextAuditDate, getAuditFrequencyLabel } from '@/lib/utils'
import { isMonitoringPromo } from '@/lib/pricing'

interface InstallerJobsViewProps {
  customers: any[]
  installers?: any[]
  currentUserId: string
  currentUserName: string
  userRole: string
  isOMManager?: boolean
  isIPNOC?: boolean
  isSuperAdmin?: boolean
}

export function InstallerJobsView({
  customers,
  installers = [],
  currentUserId,
  currentUserName,
  userRole,
  isOMManager: propIsOMManager,
  isIPNOC: propIsIPNOC,
  isSuperAdmin: propIsSuperAdmin,
}: InstallerJobsViewProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialViewParam = searchParams.get('view')

  // Top View Mode: 'new-jobs' (New Signups Queue) vs 'audits' (Recurring System Audits Queue)
  const [viewMode, setViewMode] = React.useState<'new-jobs' | 'audits'>(() => {
    if (initialViewParam === 'new-jobs' || initialViewParam === 'jobs') return 'new-jobs'
    return 'audits'
  })

  // Sync if URL query param changes
  React.useEffect(() => {
    const v = searchParams.get('view')
    if (v === 'new-jobs' || v === 'jobs') {
      setViewMode('new-jobs')
    } else if (v === 'audits') {
      setViewMode('audits')
    }
  }, [searchParams])

  const [searchQuery, setSearchQuery] = React.useState('')
  const [selectedCustomer, setSelectedCustomer] = React.useState<any | null>(null)
  const [modalInitialTab, setModalInitialTab] = React.useState<'specs' | 'audit'>('specs')
  const [isModalOpen, setIsModalOpen] = React.useState(false)
  const [filterTab, setFilterTab] = React.useState<'ALL' | 'PENDING' | 'COMPLETED' | 'ON_DEMAND'>('ALL')
  const [isActivatingId, setIsActivatingId] = React.useState<string | null>(null)
  const [assigningCustomerId, setAssigningCustomerId] = React.useState<string | null>(null)

  const isIPNOC = propIsIPNOC ?? (userRole === 'IP_NOC_EXECUTIVE')
  const isOMManager = propIsOMManager ?? (userRole === 'OM_MANAGER' || (userRole || '').toUpperCase().includes('OM'))
  const isInstaller = userRole === 'INSTALLATION' || userRole === 'INSTALLER'
  const isSales = userRole === 'SALES'
  const isSuperAdmin = propIsSuperAdmin ?? ['SUPER_ADMIN', 'ADMIN', 'MANAGER'].includes(userRole)
  const canAssign = isOMManager || isSuperAdmin

  // Partition Customers into:
  // 1. New Signups (Job Queue): Pending initial onboarding & setup
  // 2. Active Installations (System Audits): For continuous / recurring audits
  const isNewSignup = (c: any) => {
    // For pure NOC users, their assigned new jobs queue contains exclusively PENDING_IP_NOC jobs ready for activation
    if (isIPNOC && !isSuperAdmin) {
      return c.status === 'PENDING_IP_NOC'
    }

    // For O&M Manager and Field Installers:
    // Once approved by O&M Manager, the job transitions to PENDING_IP_NOC and is pending on NOC Manager end.
    // It must NOT appear in O&M Manager's assigned new jobs queue.
    if ((isOMManager || isInstaller) && !isIPNOC && !isSuperAdmin) {
      if (c.status === 'PENDING_IP_NOC' || c.status === 'CONNECTION_ACTIVE') {
        return false
      }
      return c.status === 'SIGNUP_GENERATED' || 
             c.status === 'PENDING_PAYMENT_VERIFICATION' || 
             c.status === 'PENDING_INSTALLER_AUDIT' || 
             c.status === 'PENDING_ACTIVATION' || 
             (!c.solarSystem?.lastAuditDate)
    }

    // For Super Admin / other global oversight roles:
    return c.status === 'SIGNUP_GENERATED' || 
           c.status === 'PENDING_PAYMENT_VERIFICATION' || 
           c.status === 'PENDING_INSTALLER_AUDIT' || 
           c.status === 'PENDING_ACTIVATION' || 
           c.status === 'PENDING_IP_NOC' ||
           (!c.solarSystem?.lastAuditDate && c.status !== 'CONNECTION_ACTIVE')
  }

  const newSignupCustomers = React.useMemo(() => {
    return customers.filter(isNewSignup)
  }, [customers, isIPNOC, isOMManager, isInstaller, isSuperAdmin])

  const systemAuditCustomers = React.useMemo(() => {
    return customers.filter((c: any) => {
      if (isMonitoringPromo(c.packagePlan?.packageTier) || c.packagePlan?.isMonitoringPromo) return false
      return !isNewSignup(c) || c.status === 'CONNECTION_ACTIVE' || Boolean(c.solarSystem?.lastAuditDate) || (c.systemAudits && c.systemAudits.length > 0)
    })
  }, [customers])

  // Customers whose audit is DUE — next audit date is today or in the past, OR has a pending audit record
  // Customers with completed audits whose next audit is still in the future are excluded
  const auditDueCustomers = React.useMemo(() => {
    const now = new Date()
    now.setHours(0, 0, 0, 0) // Compare date only (start of today)
    return systemAuditCustomers.filter((c: any) => {
      // Always show if there's a pending system audit record
      const hasPendingAudit = c.systemAudits?.some((sa: any) => sa.status === 'PENDING')
      if (hasPendingAudit) return true

      // Always show if there's a pending on-demand audit
      const hasOnDemandPending = c.systemAudits?.some((sa: any) => sa.auditType === 'ON_DEMAND' && sa.status === 'PENDING')
      if (hasOnDemandPending) return true

      // If no audit has ever been done, show it (audit is due)
      if (!c.solarSystem?.lastAuditDate) return true

      // Calculate next audit date; if it's today or in the past, audit is due
      const nextAuditDate = calculateNextAuditDate(
        c.solarSystem.lastAuditDate,
        c.packagePlan?.packageTier
      )
      if (!nextAuditDate) return true // Can't determine, show it

      const nextDate = new Date(nextAuditDate)
      nextDate.setHours(0, 0, 0, 0)
      return nextDate <= now // Due if next audit date is today or past
    })
  }, [systemAuditCustomers])

  // Customers for current view mode
  // For audits view, use only audit-due customers by default, but use all system audit customers when viewing COMPLETED tab
  const currentBaseList = React.useMemo(() => {
    if (viewMode === 'new-jobs') return newSignupCustomers
    if (filterTab === 'COMPLETED' || filterTab === 'ON_DEMAND') return systemAuditCustomers
    return auditDueCustomers
  }, [viewMode, filterTab, newSignupCustomers, systemAuditCustomers, auditDueCustomers])

  const filteredCustomers = React.useMemo(() => {
    let baseList = currentBaseList

    if (isInstaller) {
      // Installers only see jobs assigned to them
      baseList = baseList.filter((c: any) => 
        c.assignedInstallerId === currentUserId ||
        c.status === 'PENDING_INSTALLER_AUDIT' || 
        c.systemAudits?.some((sa: any) => sa.status === 'PENDING' && sa.assignedInstallerId === currentUserId)
      )
    } else if (filterTab === 'PENDING') {
      if (viewMode === 'new-jobs') {
        if (isIPNOC && !isSuperAdmin) {
          baseList = baseList.filter((c: any) => c.status === 'PENDING_IP_NOC')
        } else if ((isOMManager || isInstaller) && !isIPNOC && !isSuperAdmin) {
          baseList = baseList.filter((c: any) => c.status === 'PENDING_INSTALLER_AUDIT' || c.status === 'PENDING_ACTIVATION' || (!c.solarSystem?.lastAuditDate && c.status !== 'PENDING_IP_NOC' && c.status !== 'CONNECTION_ACTIVE'))
        } else {
          baseList = baseList.filter((c: any) => c.status === 'PENDING_INSTALLER_AUDIT' || c.status === 'PENDING_ACTIVATION' || c.status === 'PENDING_IP_NOC' || !c.solarSystem?.lastAuditDate)
        }
      } else {
        baseList = baseList.filter((c: any) => c.status === 'PENDING_INSTALLER_AUDIT' || c.systemAudits?.some((sa: any) => sa.status === 'PENDING') || !c.solarSystem?.lastAuditDate)
      }
    } else if (filterTab === 'COMPLETED') {
      if (viewMode === 'new-jobs') {
        baseList = baseList.filter((c: any) => c.status === 'CONNECTION_ACTIVE' || Boolean(c.solarSystem?.lastAuditDate))
      } else {
        baseList = baseList.filter((c: any) => Boolean(c.solarSystem?.lastAuditDate) || c.systemAudits?.some((sa: any) => sa.status === 'COMPLETED'))
      }
    } else if (filterTab === 'ON_DEMAND') {
      baseList = baseList.filter((c: any) => 
        c.systemAudits?.some((sa: any) => sa.auditType === 'ON_DEMAND') || 
        c.tickets?.some((t: any) => t.fault?.includes('Audit') || t.category?.includes('Audit'))
      )
    }

    if (!searchQuery.trim()) return baseList

    const q = searchQuery.toLowerCase().trim()
    return baseList.filter((c: any) =>
      c.fullName?.toLowerCase().includes(q) ||
      c.customerCode?.toLowerCase().includes(q) ||
      c.crfNumber?.toLowerCase().includes(q) ||
      c.contactNumber?.toLowerCase().includes(q) ||
      c.city?.toLowerCase().includes(q) ||
      c.area?.toLowerCase().includes(q) ||
      c.address?.toLowerCase().includes(q) ||
      c.assignedInstaller?.fullName?.toLowerCase().includes(q) ||
      c.solarSystem?.installerName?.toLowerCase().includes(q)
    )
  }, [currentBaseList, viewMode, searchQuery, isInstaller, isOMManager, isIPNOC, isSuperAdmin, filterTab, currentUserId])

  // Dynamic KPI counts for current view mode
  const newJobsPendingCount = React.useMemo(() => {
    if (isIPNOC && !isSuperAdmin) {
      return newSignupCustomers.filter((c: any) => c.status === 'PENDING_IP_NOC').length
    }
    if ((isOMManager || isInstaller) && !isIPNOC && !isSuperAdmin) {
      return newSignupCustomers.filter((c: any) => c.status === 'PENDING_INSTALLER_AUDIT' || c.status === 'PENDING_ACTIVATION' || (!c.solarSystem?.lastAuditDate && c.status !== 'CONNECTION_ACTIVE')).length
    }
    return newSignupCustomers.filter((c: any) => c.status === 'PENDING_INSTALLER_AUDIT' || c.status === 'PENDING_ACTIVATION' || c.status === 'PENDING_IP_NOC' || !c.solarSystem?.lastAuditDate).length
  }, [newSignupCustomers, isIPNOC, isOMManager, isInstaller, isSuperAdmin])
  const newJobsTotalCount = newSignupCustomers.length

  const auditPendingCount = auditDueCustomers.filter((c: any) => c.systemAudits?.some((sa: any) => sa.status === 'PENDING') || c.status === 'PENDING_INSTALLER_AUDIT' || !c.solarSystem?.lastAuditDate).length
  const auditCompletedCount = systemAuditCustomers.filter((c: any) => Boolean(c.solarSystem?.lastAuditDate) || c.systemAudits?.some((sa: any) => sa.status === 'COMPLETED')).length
  const auditOnDemandCount = auditDueCustomers.filter((c: any) => c.systemAudits?.some((sa: any) => sa.auditType === 'ON_DEMAND')).length

  const handleAssignInstaller = async (customerId: string, installerId: string, auditId?: string) => {
    if (!installerId) return
    setAssigningCustomerId(customerId)
    try {
      const fd = new FormData()
      fd.append('customerId', customerId)
      fd.append('installerId', installerId)
      if (auditId) fd.append('auditId', auditId)
      await assignInstallerToAudit(fd)
      router.refresh()
    } catch (err) {
      console.error('Failed to assign installer:', err)
    } finally {
      setAssigningCustomerId(null)
    }
  }

  const openJobCard = (c: any) => {
    setSelectedCustomer(c)
    setModalInitialTab('specs')
    setIsModalOpen(true)
  }

  const openSystemAudit = (c: any) => {
    setSelectedCustomer(c)
    setModalInitialTab('audit')
    setIsModalOpen(true)
  }

  return (
    <div className="space-y-6">
      {/* Top Main Navigation Mode Selector (New Signups Job Queue vs Recurring System Audits) */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-display font-bold text-[#002868] tracking-tight">
                {viewMode === 'new-jobs' ? 'Assigned Jobs Queue (New Signups)' : 'System Audits Queue (Recurring & Routine)'}
              </h1>
              <Badge variant="outline" className="rounded-full bg-amber-50 text-amber-900 border-amber-200 font-semibold text-xs">
                {viewMode === 'new-jobs' ? 'New Onboarding' : 'Routine & Periodic'}
              </Badge>
            </div>
          </div>

          {/* Mode Switcher Tabs - Clean Underline Style */}
          <div className="flex items-center border-b border-slate-200 gap-6 shrink-0 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                setViewMode('new-jobs')
                setFilterTab('ALL')
              }}
              className={`flex items-center gap-2 pb-2.5 border-b-2 text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'new-jobs'
                  ? 'border-[#002868] text-[#002868] font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <span>Assigned Jobs (New Signups)</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] bg-slate-100 text-slate-700 font-mono">
                {newJobsTotalCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setViewMode('audits')
                setFilterTab('ALL')
              }}
              className={`flex items-center gap-2 pb-2.5 border-b-2 text-xs font-semibold transition-colors cursor-pointer ${
                viewMode === 'audits'
                  ? 'border-[#002868] text-[#002868] font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 text-amber-500" />
              <span>System Audits (Recurring)</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] bg-slate-100 text-slate-700 font-mono">
                {auditDueCustomers.length}
              </span>
            </button>
          </div>
        </div>

        {/* Quick KPI Cards for Current View Mode */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          {viewMode === 'new-jobs' ? (
            <>
              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3">
                <p className="text-[10px] font-bold uppercase text-amber-800">New Signups Total</p>
                <p className="text-xl font-bold font-mono text-amber-950 mt-0.5">{newJobsTotalCount}</p>
              </div>
              <div className="bg-sky-50/70 border border-sky-200 rounded-xl p-3">
                <p className="text-[10px] font-bold uppercase text-sky-800">
                  {isIPNOC ? 'Pending NOC Activation' : 'Pending Initial Setup'}
                </p>
                <p className="text-xl font-bold font-mono text-sky-950 mt-0.5">{newJobsPendingCount}</p>
              </div>
              <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-3">
                <p className="text-[10px] font-bold uppercase text-indigo-800">Pending NOC</p>
                <p className="text-xl font-bold font-mono text-indigo-950 mt-0.5">
                  {customers.filter((c: any) => c.status === 'PENDING_IP_NOC').length}
                </p>
              </div>
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3">
                <p className="text-[10px] font-bold uppercase text-emerald-800">Ready to Activate</p>
                <p className="text-xl font-bold font-mono text-emerald-950 mt-0.5">
                  {customers.filter((c: any) => c.status === 'PENDING_ACTIVATION' || c.status === 'PENDING_IP_NOC').length}
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <p className="text-[10px] font-bold uppercase text-slate-700">Total Active Systems</p>
                <p className="text-xl font-bold font-mono text-slate-900 mt-0.5">{auditDueCustomers.length}</p>
              </div>
              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3">
                <p className="text-[10px] font-bold uppercase text-amber-800">Audits Due / Pending</p>
                <p className="text-xl font-bold font-mono text-amber-950 mt-0.5">{auditPendingCount}</p>
              </div>
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3">
                <p className="text-[10px] font-bold uppercase text-emerald-800">Completed Audits</p>
                <p className="text-xl font-bold font-mono text-emerald-950 mt-0.5">{auditCompletedCount}</p>
              </div>
              <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3">
                <p className="text-[10px] font-bold uppercase text-blue-800">On-Demand Requests</p>
                <p className="text-xl font-bold font-mono text-blue-950 mt-0.5">{auditOnDemandCount}</p>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Main Table Card */}
      <Card className="shadow-sm border-line bg-white overflow-hidden">
        <CardHeader className="py-4 bg-slate-50/70 border-b border-line flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div>
              <CardTitle className="text-base font-bold text-[#002868] flex items-center gap-2">
                {viewMode === 'new-jobs' ? 'Assigned Jobs (New Signups)' : 'Recurring System Audits Queue'} ({filteredCustomers.length})
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                {viewMode === 'new-jobs'
                  ? 'Click "Job Card" to fill hardware specifications (Part 2) and complete initial setup.'
                  : 'Click "System Audit" to conduct recurring 7-point inspections for ongoing solar installations.'}
              </CardDescription>
            </div>

            {/* Filter Tabs - Clean Underline Style */}
            {!isInstaller && (
              <div className="flex items-center gap-5 border-b border-slate-200 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setFilterTab('ALL')}
                  className={`pb-2 border-b-2 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    filterTab === 'ALL' ? 'border-[#002868] text-[#002868] font-bold' : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <span>All</span>
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-700 font-mono">{currentBaseList.length}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFilterTab('PENDING')}
                  className={`pb-2 border-b-2 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    filterTab === 'PENDING' ? 'border-amber-500 text-amber-700 font-bold' : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <span>Pending</span>
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-50 text-amber-800 font-mono">{viewMode === 'new-jobs' ? newJobsPendingCount : auditPendingCount}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFilterTab('COMPLETED')}
                  className={`pb-2 border-b-2 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    filterTab === 'COMPLETED' ? 'border-emerald-600 text-emerald-700 font-bold' : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <span>Completed</span>
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-emerald-50 text-emerald-800 font-mono">{viewMode === 'new-jobs' ? (newJobsTotalCount - newJobsPendingCount) : auditCompletedCount}</span>
                </button>
                {viewMode === 'audits' && auditOnDemandCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setFilterTab('ON_DEMAND')}
                    className={`pb-2 border-b-2 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      filterTab === 'ON_DEMAND' ? 'border-blue-600 text-blue-700 font-bold' : 'border-transparent text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <span>On-Demand</span>
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-blue-50 text-blue-800 font-mono">{auditOnDemandCount}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Search Input */}
          <div className="w-full sm:w-80 md:w-96 relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ID, CRF, customer name, city, area..."
              className="pl-9 h-10 text-xs rounded-lg bg-white border-slate-200 shadow-2xs"
            />
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-24">Customer ID</TableHead>
                <TableHead className="w-28">CRF #</TableHead>
                <TableHead>Customer Details</TableHead>
                <TableHead>System Specs &amp; Tier</TableHead>
                <TableHead>Address / Installation Site</TableHead>
                <TableHead className="text-center">Audit Status &amp; Schedule</TableHead>
                <TableHead className="text-right w-64">Job Card &amp; Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCustomers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-10 text-xs text-slate-500">
                    No customers found in this queue matching your search or filter.
                  </TableCell>
                </TableRow>
              ) : (
                filteredCustomers.map((c: any) => {
                  const hasAuditCompleted = Boolean(c.solarSystem?.lastAuditDate) || c.systemAudits?.some((sa: any) => sa.status === 'COMPLETED')
                  const customerIdDisplay = c.customerCode?.replace(/\D/g, '') || c.customerCode || c.id
                  const crfDisplay = c.crfNumber || (c.customerCode ? `CRF-${c.customerCode.replace(/\D/g, '')}` : '—')

                  const onDemandAudit = c.systemAudits?.find((sa: any) => sa.auditType === 'ON_DEMAND')
                  const pendingAudit = c.systemAudits?.find((sa: any) => sa.status === 'PENDING')

                  const addressParts = [
                    c.houseNumber ? `House ${c.houseNumber}` : '',
                    c.streetNumber ? `Street ${c.streetNumber}` : '',
                    c.block ? `Block ${c.block}` : '',
                    c.subArea || '',
                    c.area || '',
                    c.city || ''
                  ].filter(Boolean).join(', ')

                  return (
                    <TableRow key={c.id} className="text-xs">
                      {/* Customer ID */}
                      <TableCell className="font-mono font-bold text-slate-900">
                        {customerIdDisplay}
                      </TableCell>

                      {/* CRF # */}
                      <TableCell className="font-mono text-amber-700 font-semibold">
                        {crfDisplay}
                      </TableCell>

                      {/* Customer Details & Assigned Installer */}
                      <TableCell>
                        <span className="font-bold text-slate-900 block">{c.fullName}</span>
                        <span className="text-[11px] text-slate-500 font-mono block">{c.contactNumber}</span>
                        
                        {!isInstaller && (
                          <div className="mt-1.5 space-y-1">
                            <div className="flex items-center gap-1 text-[11px]">
                              <span className="text-slate-500 font-medium">Assigned:</span>
                              <span className="font-bold text-amber-900 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 text-[10px]">
                                {c.assignedInstaller?.fullName || c.solarSystem?.installerName || 'Unassigned'}
                              </span>
                            </div>

                            {canAssign && (
                              <div className="pt-0.5">
                                <select
                                  disabled={assigningCustomerId === c.id}
                                  value={c.assignedInstallerId || ''}
                                  onChange={(e) => handleAssignInstaller(c.id, e.target.value, pendingAudit?.id)}
                                  className="text-[11px] font-semibold text-slate-800 bg-white border border-slate-300 rounded px-1.5 py-0.5 shadow-2xs hover:border-amber-500 focus:ring-1 focus:ring-amber-500 cursor-pointer w-full max-w-[170px]"
                                >
                                  <option value="">-- Assign Installer --</option>
                                  {installers.map((inst: any) => (
                                    <option key={inst.id} value={inst.id}>
                                      {inst.fullName} {inst.role === 'INSTALLATION' ? '(Installer)' : ''}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>
                        )}
                      </TableCell>

                      {/* System Specs & Tier */}
                      <TableCell className="border-r">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-[#002868] text-xs">
                              {c.solarSystem?.inverterBrand || 'Inverter'}: {c.solarSystem?.inverterSize || c.packagePlan?.systemSizeKw || '—'}
                            </span>
                            {c.solarSystem?.inverterType && (
                              <Badge variant="outline" className="text-[9px] px-1 py-0 bg-slate-50 text-slate-600 border-slate-200">
                                {c.solarSystem.inverterType}
                              </Badge>
                            )}
                          </div>

                          <div className="text-[11px] text-slate-600 flex items-center gap-2 flex-wrap font-medium">
                            <span>Tier: <strong className="text-slate-800">{c.packagePlan?.packageTier || 'Moderate'}</strong></span>
                            {c.solarSystem?.meterPhase && (
                              <span className="text-[10px] text-slate-500 font-mono">({c.solarSystem.meterPhase})</span>
                            )}
                          </div>

                          {c.solarSystem?.disco && (
                            <div className="text-[10px] text-slate-500 font-mono">
                              <span>DISCO: {c.solarSystem.disco}</span>
                              {c.solarSystem.discoRefNo && <span> (#{c.solarSystem.discoRefNo})</span>}
                            </div>
                          )}

                          <div className="mt-1">
                            <Badge variant="outline" className="bg-slate-100 text-slate-700 border-slate-200 text-[9.5px]">
                              {getAuditFrequencyLabel(c.packagePlan?.packageTier)}
                            </Badge>
                          </div>
                        </div>
                      </TableCell>

                      {/* Address / Installation Site */}
                      <TableCell className="border-r">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1 text-slate-900 font-bold">
                            <MapPin className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                            <span>{c.city || '—'} {c.area ? `(${c.area})` : ''}</span>
                          </div>
                          <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed font-medium">
                            {addressParts || c.address || 'Address pending'}
                          </p>
                          <div className="pt-0.5">
                            <a
                              href={
                                c.coordinates?.trim()
                                  ? (c.coordinates.startsWith('http')
                                      ? c.coordinates
                                      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.coordinates)}`)
                                  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.address || ''}, ${c.city || ''}, Pakistan`)}`
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded border border-amber-300 transition-colors cursor-pointer w-fit shadow-2xs"
                              title="Open exact site pin in Google Maps"
                            >
                              <MapPin className="h-2.5 w-2.5 text-amber-600" />
                              <span>{c.coordinates ? 'GPS Map Pin' : 'Open Site Map'}</span>
                            </a>
                          </div>
                        </div>
                      </TableCell>

                      {/* Audit Status & Schedule (hidden/skipped for Monitoring Promo) */}
                      <TableCell className="border-r text-center">
                        {(isMonitoringPromo(c.packagePlan?.packageTier) || c.packagePlan?.isMonitoringPromo) ? (
                          <Badge variant="outline" className="bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold text-[11px]">
                            Promo: Inverter Only
                          </Badge>
                        ) : (
                        <div className="space-y-1 inline-flex flex-col items-center">
                          {onDemandAudit && onDemandAudit.status === 'PENDING' ? (
                            <Badge variant="outline" className="rounded-full bg-blue-50 text-blue-900 border-blue-200 font-semibold text-[10px] shadow-2xs">
                              On-Demand Request
                            </Badge>
                          ) : hasAuditCompleted ? (
                            <Badge variant="outline" className="bg-emerald-50 text-emerald-800 border-emerald-300 font-bold text-[11px] inline-flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                              Audit Completed
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="bg-amber-50 text-amber-900 border-amber-300 font-bold text-[11px]">
                              Audit Pending
                            </Badge>
                          )}

                          <div className="text-[10px] text-slate-500 font-medium">
                            <span>Next Audit: </span>
                            <span className="font-mono font-bold text-slate-800">
                              {c.solarSystem?.nextAuditDate
                                ? formatDate(c.solarSystem.nextAuditDate)
                                : c.solarSystem?.lastAuditDate
                                ? formatDate(
                                    calculateNextAuditDate(
                                      c.solarSystem.lastAuditDate,
                                      c.packagePlan?.packageTier
                                    )
                                  )
                                : 'Pending First Audit'}
                            </span>
                          </div>
                        </div>
                        )}
                      </TableCell>

                      {/* Job Card & Actions Column */}
                      <TableCell className="text-right">
                        <div className="flex flex-col items-end gap-1.5">
                          <div className="flex items-center gap-1.5">
                            <Link href={`/dashboard/customers/${c.id}`}>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-full text-slate-500 hover:text-[#002868] hover:bg-slate-100 cursor-pointer"
                                title="View Customer Profile"
                                aria-label="View Customer Profile"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                            </Link>

                            {/* Job Card Button */}
                            <Button
                              size="sm"
                              onClick={() => openJobCard(c)}
                              className="h-7 bg-[#135d86] hover:bg-[#002868] text-white font-bold text-xs gap-1 shadow-2xs cursor-pointer px-2.5"
                              title="Open Job Card (Hardware Specs Part 2)"
                            >
                              <Sun className="h-3 w-3 text-amber-400" />
                              Job Card
                            </Button>
                          </div>

                          {/* Dedicated System Audit Link & PDF Download — hidden for Monitoring Promo */}
                          {!(isMonitoringPromo(c.packagePlan?.packageTier) || c.packagePlan?.isMonitoringPromo) && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openSystemAudit(c)}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-950 bg-amber-50 hover:bg-amber-100 px-2 py-0.5 rounded-md border border-amber-300 hover:border-amber-400 transition-all cursor-pointer shadow-2xs group"
                              title="Conduct or Review 7-Point System Audit (Part 3)"
                            >
                              <ShieldCheck className="h-3 w-3 text-amber-600 group-hover:text-amber-700" />
                              <span>System Audit →</span>
                            </button>
                            <a
                              href={`/api/audit/${c.id}?download=true`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#002868] bg-slate-50 hover:bg-slate-100 px-2 py-0.5 rounded-md border border-slate-300 transition-all cursor-pointer shadow-2xs"
                              title="Download Latest System Audit PDF"
                            >
                              <Download className="h-3 w-3 text-amber-600" />
                              <span>PDF</span>
                            </a>
                          </div>
                          )}

                          {/* NOC Process to Activate Action */}
                          {c.status === 'PENDING_IP_NOC' && (isIPNOC || isSuperAdmin) && c.status !== 'CONNECTION_ACTIVE' && (
                            <Button
                              size="sm"
                              disabled={isActivatingId === c.id}
                              onClick={async () => {
                                setIsActivatingId(c.id)
                                try {
                                  const fd = new FormData()
                                  fd.append('customerId', c.id)
                                  fd.append('ipNocUser', currentUserName)
                                  await activateIpNocConnection(fd)
                                  router.refresh()
                                } finally {
                                  setIsActivatingId(null)
                                }
                              }}
                              className="h-7 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] gap-1 shadow-xs cursor-pointer px-2"
                              title="Process to Activate in CRM"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              {isActivatingId === c.id ? 'Activating...' : 'Activate Connection'}
                            </Button>
                          )}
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

      {/* Interactive Specs / Audit Modal */}
      {selectedCustomer && (
        <InstallerAuditModal
          customer={selectedCustomer}
          installerName={currentUserName}
          isOpen={isModalOpen}
          initialTab={modalInitialTab}
          onClose={() => {
            setIsModalOpen(false)
            setSelectedCustomer(null)
          }}
          onSuccess={() => {
            router.refresh()
          }}
        />
      )}
    </div>
  )
}
