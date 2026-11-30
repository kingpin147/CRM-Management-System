import prisma from '@/lib/prisma'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { UserFormDialog } from './UserFormDialog'
import { AdminUsersTable, type AdminUserRow } from './AdminUsersTable'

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
    timeZone: 'Asia/Karachi',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

export default async function AdminPage() {
  const [users, supabase] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: 'desc' }
    }),
    createClient()
  ])

  const { data: { user: currentAuthUser } } = await supabase.auth.getUser()

  // Fetch historical last_sign_in_at from Supabase Auth for users not yet recorded in Prisma
  const authLastSignInById = new Map<string, Date>()
  const authLastSignInByEmail = new Map<string, Date>()
  if (users.some((u) => !u.lastLoginAt)) {
    try {
      const adminClient = createAdminClient()
      const { data: authList } = await adminClient.auth.admin.listUsers({ perPage: 1000 })
      for (const authUser of authList?.users || []) {
        if (authUser.last_sign_in_at) {
          const signInDate = new Date(authUser.last_sign_in_at)
          authLastSignInById.set(authUser.id, signInDate)
          if (authUser.email) {
            authLastSignInByEmail.set(authUser.email.toLowerCase(), signInDate)
          }
        }
      }
    } catch {
      // Non-blocking fallback if admin auth list fails
    }
  }

  // Backfill missing lastLoginAt in DB from Supabase Auth
  const backfillUpdates: Promise<unknown>[] = []
  const enrichedUsers = users.map((user) => {
    const isCurrentUser = Boolean(
      currentAuthUser &&
      (user.supabaseId === currentAuthUser.id ||
        (currentAuthUser.email && user.email.toLowerCase() === currentAuthUser.email.toLowerCase()))
    )

    let lastLoginAt = user.lastLoginAt
    if (!lastLoginAt) {
      const fromAuth =
        authLastSignInById.get(user.supabaseId) ||
        authLastSignInByEmail.get(user.email.toLowerCase()) ||
        (isCurrentUser ? new Date() : null)
      if (fromAuth) {
        lastLoginAt = fromAuth
        backfillUpdates.push(
          prisma.user.update({
            where: { id: user.id },
            data: { lastLoginAt: fromAuth }
          }).catch(() => {})
        )
      }
    }

    return {
      ...user,
      lastLoginAt,
      availability: isCurrentUser ? 'ONLINE' : user.availability,
      lastActiveAt: isCurrentUser ? new Date() : user.lastActiveAt,
    }
  })

  if (backfillUpdates.length > 0) {
    await Promise.all(backfillUpdates)
  }

  const tableRows: AdminUserRow[] = enrichedUsers.map((user) => {
    const avail = getEffectiveAvailability(user.availability, user.lastActiveAt)
    const loginDate = user.lastLoginAt || user.lastActiveAt
    return {
      id: user.id,
      fullName: user.fullName,
      designation: user.designation || '',
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      availLabel: avail.label,
      availDotClass: avail.dotClass,
      availBadgeClass: avail.badgeClass,
      lastLoginFormatted: formatLastLogin(loginDate),
      lastLoginTimestamp: loginDate ? new Date(loginDate).getTime() : 0,
      createdAt: user.createdAt.toISOString(),
      createdAtTimestamp: user.createdAt.getTime(),
    }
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
          <AdminUsersTable users={tableRows} />
        </CardContent>
      </Card>
    </div>
  )
}
