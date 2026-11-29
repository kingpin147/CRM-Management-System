import prisma from '@/lib/prisma'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { UserFormDialog } from './UserFormDialog'
import { UserRowActions } from './UserRowActions'
import { formatDate } from '@/lib/utils'

export const dynamic = 'force-dynamic'

function getEffectiveAvailability(availability: string, lastActiveAt: Date | null): {
  label: 'Online' | 'Away' | 'Offline'
  dotClass: string
  badgeClass: string
} {
  if (availability === 'OFFLINE' || !lastActiveAt) {
    return {
      label: 'Offline',
      dotClass: 'bg-slate-400',
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    }
  }

  const elapsedMs = Date.now() - new Date(lastActiveAt).getTime()
  if (elapsedMs > 15 * 60 * 1000) {
    return {
      label: 'Offline',
      dotClass: 'bg-slate-400',
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    }
  }

  if (availability === 'AWAY' || elapsedMs > 5 * 60 * 1000) {
    return {
      label: 'Away',
      dotClass: 'bg-amber-500',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    }
  }

  return {
    label: 'Online',
    dotClass: 'bg-emerald-500',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  }
}

function formatLastLogin(date: Date | null): string {
  if (!date) return 'Never'
  return new Date(date).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

export default async function AdminPage() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'desc' }
  })

  return (
    <div className="space-y-6 animate-reveal">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-[var(--color-graphite)] tracking-tight">User Management</h1>
          <p className="text-[var(--color-slate-custom)] mt-1">Manage platform access, roles, and departments.</p>
        </div>
        <UserFormDialog />
      </div>

      <Card className="shadow-sm border-line">
        <CardHeader>
          <CardTitle>Registered Users</CardTitle>
          <CardDescription>A list of all users authorized to access the CRM.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="min-w-0 w-full">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Designation</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Login</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-6 text-[var(--color-slate-custom)]">
                      No users found.
                    </TableCell>
                  </TableRow>
                ) : (
                  users.map((user) => {
                    const avail = getEffectiveAvailability(user.availability, user.lastActiveAt)
                    return (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">{user.fullName}</TableCell>
                      <TableCell className="text-xs font-semibold text-amber-800">
                        {user.designation || '—'}
                      </TableCell>
                      <TableCell className="text-xs">{user.email}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="bg-[var(--color-paper)] text-[var(--color-ink)] border-[var(--color-line)] font-semibold text-xs">
                          {user.role === 'SUPER_ADMIN' ? 'Super Admin' :
                           user.role === 'SALES_MANAGER' ? 'Account Manager' :
                           user.role === 'SALES' ? 'Account Executive' :
                           user.role === 'OM_MANAGER' ? 'O & M Manager' :
                           user.role === 'INSTALLATION' ? 'Installer' :
                           user.role === 'IP_NOC_EXECUTIVE' ? 'NOC Executive' :
                           user.role.replace(/_/g, ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge 
                          variant="outline" 
                          className={user.isActive 
                            ? "bg-[#002868] text-white border-[#002868]" 
                            : "bg-red-50 text-red-700 border-red-200"
                          }
                        >
                          {user.isActive ? 'Active' : 'Disabled'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <Badge variant="outline" className={`w-fit inline-flex items-center gap-1.5 text-[11px] font-semibold ${avail.badgeClass}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${avail.dotClass}`} />
                            {avail.label}
                          </Badge>
                          <span className="font-mono text-[11px] text-[var(--color-slate-custom)]">
                            {formatLastLogin(user.lastLoginAt || user.lastActiveAt)}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{formatDate(user.createdAt)}</TableCell>
                      <TableCell className="text-right">
                        <UserRowActions user={{
                          id: user.id,
                          fullName: user.fullName,
                          email: user.email,
                          role: user.role,
                          designation: user.designation || '',
                          isActive: user.isActive
                        }} />
                      </TableCell>
                    </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
