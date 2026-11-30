'use client'

import * as React from 'react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { UserRowActions } from './UserRowActions'
import { formatDate } from '@/lib/utils'
import { Search, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react'

export type AdminUserRow = {
  id: string
  fullName: string
  designation: string
  email: string
  role: string
  isActive: boolean
  availLabel: 'Online' | 'Away' | 'Offline'
  availDotClass: string
  availBadgeClass: string
  lastLoginFormatted: string
  lastLoginTimestamp: number
  createdAt: string
  createdAtTimestamp: number
}

type SortKey = 'fullName' | 'designation' | 'role' | 'isActive' | 'lastLoginTimestamp' | 'createdAtTimestamp'

function formatRoleLabel(role: string): string {
  switch (role) {
    case 'SUPER_ADMIN': return 'Super Admin'
    case 'SALES_MANAGER': return 'Account Manager'
    case 'SALES': return 'Account Executive'
    case 'OM_MANAGER': return 'O & M Manager'
    case 'INSTALLATION': return 'Installer'
    case 'IP_NOC_EXECUTIVE': return 'NOC Executive'
    default: return role.replace(/_/g, ' ')
  }
}

export function AdminUsersTable({ users }: { users: AdminUserRow[] }) {
  const [searchQuery, setSearchQuery] = React.useState('')
  const [sortKey, setSortKey] = React.useState<SortKey>('createdAtTimestamp')
  const [sortDir, setSortDir] = React.useState<'asc' | 'desc'>('desc')

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  const filteredAndSorted = React.useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    const filtered = q
      ? users.filter((u) =>
          u.fullName.toLowerCase().includes(q) ||
          u.designation.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          formatRoleLabel(u.role).toLowerCase().includes(q)
        )
      : users

    return [...filtered].sort((a, b) => {
      let cmp = 0
      if (sortKey === 'isActive') {
        cmp = Number(a.isActive) - Number(b.isActive)
      } else if (sortKey === 'lastLoginTimestamp' || sortKey === 'createdAtTimestamp') {
        cmp = a[sortKey] - b[sortKey]
      } else {
        cmp = String(a[sortKey] || '').localeCompare(String(b[sortKey] || ''))
      }
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [users, searchQuery, sortKey, sortDir])

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="h-3.5 w-3.5 text-blue-500/80" />
    return sortDir === 'asc'
      ? <ArrowUp className="h-3.5 w-3.5 text-blue-600" />
      : <ArrowDown className="h-3.5 w-3.5 text-blue-600" />
  }

  return (
    <div className="min-w-0 w-full space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="relative w-full sm:w-80 md:w-96">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search user name, designation, email, role..."
            className="w-full pl-9 h-10 rounded-lg border-slate-200 bg-white text-sm shadow-2xs"
          />
        </div>
        <span className="text-xs font-medium text-slate-500 hidden sm:inline">
          Showing {filteredAndSorted.length} of {users.length} users
        </span>
      </div>

      <div className="rounded-lg border border-slate-200/80 bg-white overflow-x-auto shadow-xs">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>
                <button type="button" onClick={() => handleSort('fullName')} className="inline-flex items-center gap-1.5 hover:text-[#002868] cursor-pointer select-none">
                  <span>Name</span>
                  {renderSortIcon('fullName')}
                </button>
              </TableHead>
              <TableHead>
                <button type="button" onClick={() => handleSort('designation')} className="inline-flex items-center gap-1.5 hover:text-[#002868] cursor-pointer select-none">
                  <span>Designation</span>
                  {renderSortIcon('designation')}
                </button>
              </TableHead>
              <TableHead>Email</TableHead>
              <TableHead>
                <button type="button" onClick={() => handleSort('role')} className="inline-flex items-center gap-1.5 hover:text-[#002868] cursor-pointer select-none">
                  <span>Role</span>
                  {renderSortIcon('role')}
                </button>
              </TableHead>
              <TableHead>
                <button type="button" onClick={() => handleSort('isActive')} className="inline-flex items-center gap-1.5 hover:text-[#002868] cursor-pointer select-none">
                  <span>Status</span>
                  {renderSortIcon('isActive')}
                </button>
              </TableHead>
              <TableHead>
                <button type="button" onClick={() => handleSort('lastLoginTimestamp')} className="inline-flex items-center gap-1.5 hover:text-[#002868] cursor-pointer select-none">
                  <span>Last Login</span>
                  {renderSortIcon('lastLoginTimestamp')}
                </button>
              </TableHead>
              <TableHead>
                <button type="button" onClick={() => handleSort('createdAtTimestamp')} className="inline-flex items-center gap-1.5 hover:text-[#002868] cursor-pointer select-none">
                  <span>Joined</span>
                  {renderSortIcon('createdAtTimestamp')}
                </button>
              </TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredAndSorted.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-xs text-slate-500">
                  No users found.
                </TableCell>
              </TableRow>
            ) : (
              filteredAndSorted.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-bold text-slate-900">{user.fullName}</TableCell>
                  <TableCell className="text-xs font-semibold text-amber-800">
                    {user.designation || '—'}
                  </TableCell>
                  <TableCell className="text-xs text-slate-700">{user.email}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="rounded-full px-2.5 py-0.5 bg-slate-50 text-slate-700 border-slate-200 font-semibold text-xs">
                      {formatRoleLabel(user.role)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        user.isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {user.isActive ? 'Active' : 'Disabled'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <Badge variant="outline" className={`w-fit inline-flex items-center gap-1.5 rounded-full text-[11px] font-semibold ${user.availBadgeClass}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${user.availDotClass}`} />
                        {user.availLabel}
                      </Badge>
                      <span className="font-mono text-[11px] text-slate-500">
                        {user.lastLoginFormatted}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-slate-600">{formatDate(user.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    <UserRowActions user={{
                      id: user.id,
                      fullName: user.fullName,
                      email: user.email,
                      role: user.role,
                      designation: user.designation,
                      isActive: user.isActive
                    }} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
