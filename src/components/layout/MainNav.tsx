'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronDown } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export function MainNav({ 
  role = 'SALES_MANAGER', 
  orientation = 'vertical',
  fullName = '',
  designation = '',
  onItemClick,
}: { 
  role?: string;
  orientation?: 'horizontal' | 'vertical';
  fullName?: string;
  designation?: string;
  onItemClick?: () => void;
}) {
  const pathname = usePathname()
  const [openMobileMenu, setOpenMobileMenu] = React.useState<string | null>(null)

  const toggleMobileMenu = (key: string) => {
    setOpenMobileMenu((prev) => (prev === key ? null : key))
  }

  const isActive = (path: string) => {
    if (path === '/dashboard/customers') {
      return pathname === '/dashboard/customers' || pathname === '/dashboard'
    }
    if (path === '/dashboard') {
      return pathname === '/dashboard' || pathname === '/dashboard/customers'
    }
    return pathname.startsWith(path)
  }

  const triggerClass = (baseActive: boolean) => {
    const base = "flex items-center gap-1 xl:gap-1 text-xs xl:text-xs 2xl:text-sm font-semibold rounded-md transition-all duration-200 cursor-pointer select-none whitespace-nowrap shrink-0"
    const layout = orientation === 'horizontal' 
      ? "px-1.5 py-1.5 lg:px-2 lg:py-1.5 xl:px-2 xl:py-1.5" 
      : "w-full justify-between px-3 py-2 text-xs"
    
    if (baseActive) {
      return `${base} ${layout} bg-[var(--color-amber)]/15 text-[var(--color-ink)] font-bold shadow-2xs`
    }
    return `${base} ${layout} text-[var(--color-slate-custom)] hover:bg-black/5 hover:text-[var(--color-ink)]`
  }

  const linkClass = (path: string) => {
    const base = "flex items-center text-xs xl:text-xs 2xl:text-sm font-semibold rounded-md transition-all duration-200 shrink-0 cursor-pointer"
    const layout = orientation === 'horizontal' 
      ? "px-1.5 py-1.5 lg:px-2 lg:py-1.5 xl:px-2 xl:py-1.5 whitespace-nowrap" 
      : "px-3 py-2 text-xs w-full block whitespace-normal leading-snug"

    if (isActive(path)) {
      return `${base} ${layout} bg-[var(--color-amber)]/15 text-[var(--color-ink)] font-semibold shadow-2xs`
    }
    return `${base} ${layout} text-[var(--color-slate-custom)] hover:bg-black/5 hover:text-[var(--color-ink)]`
  }

  const normalizedRole = (role || '').toUpperCase().trim()
  const isSuperAdmin = ['SUPER_ADMIN', 'ADMIN'].includes(normalizedRole)
  const isSalesManager = ['SALES_MANAGER', 'BILLING_MANAGER', 'MANAGER'].includes(normalizedRole)
  const isOMManager = normalizedRole === 'OM_MANAGER' || 
                      normalizedRole.includes('OM') ||
                      (designation || '').toLowerCase().includes('o & m') ||
                      (designation || '').toLowerCase().includes('o&m') ||
                      (designation || '').toLowerCase().includes('operations & maintenance') ||
                      (designation || '').toLowerCase().includes('om manager')
  const isInstaller = normalizedRole === 'INSTALLATION' || normalizedRole === 'INSTALLER'
  const isSalesExec = normalizedRole === 'SALES' || 
                      (designation || '').toLowerCase().includes('account executive')
  const isIpNoc = normalizedRole === 'IP_NOC_EXECUTIVE'

  // CEO and Sales Manager Access for Management Dashboard
  const isCEO = normalizedRole === 'SUPER_ADMIN' || 
                normalizedRole === 'ADMIN' || 
                normalizedRole.includes('CEO') || 
                (designation || '').toLowerCase().includes('ceo') || 
                (designation || '').toLowerCase().includes('chief executive')
  const canViewManagementDashboard = isCEO || 
                                     isSuperAdmin || 
                                     isSalesManager || 
                                     (fullName || '').toLowerCase().includes('ajmal') ||
                                     (designation || '').toLowerCase().includes('ajmal')

  // Exclude O&M team / Installers / NOC from Reports access
  const isOMOrFieldTeam = isOMManager || 
                          isInstaller || 
                          isIpNoc ||
                          (fullName || '').toLowerCase().includes('hayat') || 
                          (fullName || '').toLowerCase().includes('ahsan ali') ||
                          (designation || '').toLowerCase().includes('o & m') ||
                          (designation || '').toLowerCase().includes('o&m')

  const canViewAdmin = isSuperAdmin
  const canViewApproval = isSuperAdmin || isSalesManager || isOMManager
  const canViewBilling = isSuperAdmin || isSalesManager
  const canViewReports = !isOMOrFieldTeam && !isOMManager && !isInstaller && !isIpNoc
  const canViewSystemAudits = isOMManager || isSuperAdmin || isInstaller || isIpNoc || isSalesManager
  const canViewSMS = isSuperAdmin || isSalesManager || canViewManagementDashboard

  if (orientation === 'horizontal') {
    return (
      <nav className="flex flex-nowrap items-center gap-1 lg:gap-1.5 overflow-x-auto">
        {/* Customer Search Tab */}
        <Link 
          href="/dashboard/customers" 
          className={linkClass('/dashboard/customers')}
        >
          <span className="font-semibold">Customer Search</span>
        </Link>

        {/* 1. Sales Tab (Direct Create Sales or Dropdown for Managers) */}
        {isSalesExec ? (
          <>
            <Link 
              href="/dashboard/sales/leads" 
              className={linkClass('/dashboard/sales/leads')}
            >
              <span className="font-semibold">Sales Lead Create</span>
            </Link>

            <Link 
              href="/dashboard/customers/new" 
              className={linkClass('/dashboard/customers/new')}
            >
              <span className="font-semibold">Create Sales</span>
            </Link>

            <Link 
              href="/dashboard/installer/jobs?view=new-jobs" 
              className={linkClass('/dashboard/installer/jobs?view=new-jobs')}
            >
              <span className="font-semibold">Assigned Jobs</span>
            </Link>
          </>
        ) : (canViewApproval || isSuperAdmin || isSalesManager) ? (
          <DropdownMenu>
            <DropdownMenuTrigger className={triggerClass(pathname.startsWith('/dashboard/sales') || pathname === '/dashboard/customers/new')}>
              <span>Sales</span>
              <ChevronDown className="h-3 w-3 opacity-70 shrink-0 ml-0.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56 bg-white p-1.5 shadow-lg border-line rounded-xl animate-in fade-in-50 zoom-in-95">
              <DropdownMenuItem>
                <Link href="/dashboard/sales/leads" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer flex items-center justify-between">
                  <span>Sales Lead Create</span>
                  <span className="text-[10px] bg-amber-100 text-amber-900 font-bold px-1.5 py-0.5 rounded">New</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Link href="/dashboard/customers/new" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer">
                  Create Sales
                </Link>
              </DropdownMenuItem>
              {canViewApproval && (
                <DropdownMenuItem>
                  <Link href="/dashboard/sales/pending" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer">
                    Manager Approval
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem>
                <Link href="/dashboard/installer/jobs?view=new-jobs" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer flex items-center justify-between">
                  <span>Assigned Jobs (New Signups)</span>
                  <span className="text-[10px] bg-amber-100 text-amber-900 font-bold px-1.5 py-0.5 rounded">New</span>
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}

        {/* Dedicated NOC Activation Queue Tab for NOC Executives */}
        {isIpNoc && (
          <Link 
            href="/dashboard/installer/jobs?view=new-jobs" 
            className={linkClass('/dashboard/installer/jobs?view=new-jobs')}
          >
            <span className="font-semibold">NOC Activation Queue</span>
          </Link>
        )}

        {/* 2. Dedicated Recurring System Audits Tab */}
        {canViewSystemAudits && (
          <Link 
            href="/dashboard/installer/jobs?view=audits" 
            className={linkClass('/dashboard/installer/jobs')}
          >
            <span className="font-semibold">System Audits</span>
          </Link>
        )}

        {/* 2. Billing & CPM Tab with Sub-menu (Visible to Sales & Billing Operations & Super Admin) */}
        {canViewBilling && (
          <DropdownMenu>
            <DropdownMenuTrigger className={triggerClass(pathname.startsWith('/dashboard/billing-cpm'))}>
              <span>Billing & CPM</span>
              <ChevronDown className="h-3 w-3 opacity-70 shrink-0 ml-0.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56 bg-white p-1.5 shadow-lg border-line rounded-xl animate-in fade-in-50 zoom-in-95">
              <DropdownMenuItem>
                <Link href="/dashboard/billing-cpm?tab=package-status" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer">
                  Package & Status Change
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Link href="/dashboard/billing-cpm?tab=debit-credit" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer">
                  Debit / Credit Notes
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Link href="/dashboard/billing-cpm?tab=payments" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer">
                  Payment Entry & Approval
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Link href="/dashboard/billing-cpm?tab=bulk-status" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer">
                  Bulk Status Change
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {/* 3. Complaint Management Tab with Sub-menu */}
        <DropdownMenu>
          <DropdownMenuTrigger className={triggerClass(pathname.startsWith('/dashboard/tickets'))}>
            <span>Complaints</span>
            <ChevronDown className="h-3 w-3 opacity-70 shrink-0 ml-0.5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48 bg-white p-1.5 shadow-lg border-line rounded-xl animate-in fade-in-50 zoom-in-95">
            <DropdownMenuItem>
              <Link href="/dashboard/tickets?status=PENDING" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer">
                Pending Complaints
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Link href="/dashboard/tickets" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer">
                All Tickets & Support
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* 4. Reports Tab with Sub-menu */}
        {canViewReports && (
          <DropdownMenu>
            <DropdownMenuTrigger className={triggerClass(pathname.startsWith('/dashboard/reports'))}>
              <span>Reports</span>
              <ChevronDown className="h-3 w-3 opacity-70 shrink-0 ml-0.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56 bg-white p-1.5 shadow-lg border-line rounded-xl animate-in fade-in-50 zoom-in-95">
              <DropdownMenuItem>
                <Link href="/dashboard/reports?view=status" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer">
                  Customer Status Report
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Link href="/dashboard/reports?view=sales" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer">
                  Sales Report
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Link href="/dashboard/reports?view=receivable" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer">
                  Customer Receivable
                </Link>
              </DropdownMenuItem>
              {!isSalesExec && (
                <>
                  <DropdownMenuItem>
                    <Link href="/dashboard/reports?view=connectivity" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer">
                      Connectivity Report Summary
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <Link href="/dashboard/reports?view=adjustment" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer">
                      Adjustment Report
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <Link href="/dashboard/reports?view=payments" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer">
                      Payments Report
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <Link href="/dashboard/reports?view=billing" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer">
                      Billing Report
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <Link href="/dashboard/reports?view=sales-incentive" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer">
                      Incentive Disbursement Report (Sales)
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <Link href="/dashboard/reports?view=om-incentive" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer">
                      Incentive Disbursement Report (O &amp; M)
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <Link href="/dashboard/reports?view=system-brands" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer">
                      Customer System Brands
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <Link href="/dashboard/reports?view=register" className="w-full text-xs font-semibold py-2 px-3 hover:bg-[var(--color-paper)] rounded-lg cursor-pointer">
                      Customer Register
                    </Link>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {/* 5. Management Dashboard Tab (Visible to CEO & Sales Managers) */}
        {canViewManagementDashboard && (
          <Link 
            href="/dashboard/management-dashboard" 
            className={linkClass('/dashboard/management-dashboard')}
          >
            <span className="font-semibold">Management Dashboard</span>
          </Link>
        )}

        {/* Admin Management if Authorized */}
        {canViewAdmin && (
          <Link href="/dashboard/admin" className={linkClass('/dashboard/admin')}>
            <span className="font-semibold">User Roles</span>
          </Link>
        )}

        {/* WhatsApp & SMS Broadcasts if Authorized (Super Admin, Sales Manager, CEO) */}
        {canViewSMS && (
          <Link href="/dashboard/sms" className={linkClass('/dashboard/sms')}>
            <span className="font-semibold">Broadcast & SMS</span>
          </Link>
        )}
      </nav>
    )
  }

  // Mobile / Vertical Orientation (Compact collapsible sub-menu dropdowns)
  const renderMobileGroup = (
    key: string,
    label: string,
    active: boolean,
    children: React.ReactNode
  ) => {
    const isOpen = openMobileMenu === key
    return (
      <div className="space-y-0.5">
        <button
          type="button"
          onClick={() => toggleMobileMenu(key)}
          className={triggerClass(active || isOpen)}
          aria-expanded={isOpen}
        >
          <span>{label}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 opacity-70 shrink-0 transition-transform duration-200 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
        {isOpen && (
          <div className="ml-3 pl-2.5 border-l border-slate-200 space-y-0.5 py-1">
            {children}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="font-sans space-y-1">
      <Link href="/dashboard/customers" className={linkClass('/dashboard/customers')} onClick={onItemClick}>
        <span>Customer Search</span>
      </Link>

      {(isSalesExec || canViewApproval || isSuperAdmin || isSalesManager) &&
        renderMobileGroup(
          'sales',
          'Sales',
          pathname.startsWith('/dashboard/sales') || pathname === '/dashboard/customers/new',
          <>
            <Link href="/dashboard/sales/leads" className={linkClass('/dashboard/sales/leads')} onClick={onItemClick}>
              Sales Lead Create
            </Link>
            <Link href="/dashboard/customers/new" className={linkClass('/dashboard/customers/new')} onClick={onItemClick}>
              Create Sales
            </Link>
            {canViewApproval && (
              <Link href="/dashboard/sales/pending" className={linkClass('/dashboard/sales/pending')} onClick={onItemClick}>
                Manager Approval
              </Link>
            )}
            <Link href="/dashboard/installer/jobs?view=new-jobs" className={linkClass('/dashboard/installer/jobs?view=new-jobs')} onClick={onItemClick}>
              Assigned Jobs (New Signups)
            </Link>
          </>
        )}

      {canViewSystemAudits && (
        <Link href="/dashboard/installer/jobs?view=audits" className={linkClass('/dashboard/installer/jobs?view=audits')} onClick={onItemClick}>
          <span>System Audits</span>
        </Link>
      )}

      {canViewBilling &&
        renderMobileGroup(
          'billing',
          'Billing & CPM',
          pathname.startsWith('/dashboard/billing-cpm'),
          <>
            <Link href="/dashboard/billing-cpm?tab=package-status" className={linkClass('/dashboard/billing-cpm?tab=package-status')} onClick={onItemClick}>
              Package &amp; Status Change
            </Link>
            <Link href="/dashboard/billing-cpm?tab=debit-credit" className={linkClass('/dashboard/billing-cpm?tab=debit-credit')} onClick={onItemClick}>
              Debit / Credit Notes
            </Link>
            <Link href="/dashboard/billing-cpm?tab=payments" className={linkClass('/dashboard/billing-cpm?tab=payments')} onClick={onItemClick}>
              Payment Entry &amp; Approval
            </Link>
            <Link href="/dashboard/billing-cpm?tab=bulk-status" className={linkClass('/dashboard/billing-cpm?tab=bulk-status')} onClick={onItemClick}>
              Bulk Status Change
            </Link>
          </>
        )}

      {renderMobileGroup(
        'complaints',
        'Complaints',
        pathname.startsWith('/dashboard/tickets'),
        <>
          <Link href="/dashboard/tickets?status=PENDING" className={linkClass('/dashboard/tickets?status=PENDING')} onClick={onItemClick}>
            Pending Complaints
          </Link>
          <Link href="/dashboard/tickets" className={linkClass('/dashboard/tickets')} onClick={onItemClick}>
            All Tickets &amp; Support
          </Link>
        </>
      )}

      {canViewReports &&
        renderMobileGroup(
          'reports',
          'Reports',
          pathname.startsWith('/dashboard/reports'),
          <>
            <Link href="/dashboard/reports?view=status" className={linkClass('/dashboard/reports?view=status')} onClick={onItemClick}>
              Customer Status Report
            </Link>
            <Link href="/dashboard/reports?view=sales" className={linkClass('/dashboard/reports?view=sales')} onClick={onItemClick}>
              Sales Report
            </Link>
            <Link href="/dashboard/reports?view=receivable" className={linkClass('/dashboard/reports?view=receivable')} onClick={onItemClick}>
              Customer Receivable
            </Link>
            {!isSalesExec && (
              <>
                <Link href="/dashboard/reports?view=connectivity" className={linkClass('/dashboard/reports?view=connectivity')} onClick={onItemClick}>
                  Connectivity Report Summary
                </Link>
                <Link href="/dashboard/reports?view=adjustment" className={linkClass('/dashboard/reports?view=adjustment')} onClick={onItemClick}>
                  Adjustment Report
                </Link>
                <Link href="/dashboard/reports?view=payments" className={linkClass('/dashboard/reports?view=payments')} onClick={onItemClick}>
                  Payments Report
                </Link>
                <Link href="/dashboard/reports?view=billing" className={linkClass('/dashboard/reports?view=billing')} onClick={onItemClick}>
                  Billing Report
                </Link>
                <Link href="/dashboard/reports?view=sales-incentive" className={linkClass('/dashboard/reports?view=sales-incentive')} onClick={onItemClick}>
                  Incentive Disbursement Report (Sales)
                </Link>
                <Link href="/dashboard/reports?view=om-incentive" className={linkClass('/dashboard/reports?view=om-incentive')} onClick={onItemClick}>
                  Incentive Disbursement Report (O &amp; M)
                </Link>
                <Link href="/dashboard/reports?view=system-brands" className={linkClass('/dashboard/reports?view=system-brands')} onClick={onItemClick}>
                  Customer System Brands
                </Link>
                <Link href="/dashboard/reports?view=register" className={linkClass('/dashboard/reports?view=register')} onClick={onItemClick}>
                  Customer Register
                </Link>
              </>
            )}
          </>
        )}

      {canViewManagementDashboard && (
        <Link href="/dashboard/management-dashboard" className={linkClass('/dashboard/management-dashboard')} onClick={onItemClick}>
          <span>Management Dashboard</span>
        </Link>
      )}

      {canViewAdmin && (
        <Link href="/dashboard/admin" className={linkClass('/dashboard/admin')} onClick={onItemClick}>
          <span>User Roles</span>
        </Link>
      )}

      {canViewSMS && (
        <Link href="/dashboard/sms" className={linkClass('/dashboard/sms')} onClick={onItemClick}>
          <span>Broadcast &amp; SMS</span>
        </Link>
      )}

      <div className="pt-2 mt-2 border-t border-slate-100">
        <Link href="/dashboard/settings" className={linkClass('/dashboard/settings')} onClick={onItemClick}>
          Settings
        </Link>
      </div>
    </div>
  )
}
