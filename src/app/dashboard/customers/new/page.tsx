import { CustomerForm } from './CustomerForm'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import prisma from '@/lib/prisma'
import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'

export default async function NewCustomerPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const dbUser = await prisma.user.findUnique({
    where: { supabaseId: user.id },
    select: { role: true }
  })
  if (dbUser?.role === 'INSTALLATION') {
    redirect('/dashboard/installer/jobs')
  }

  if (!dbUser?.role || !['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'SALES_MANAGER', 'SALES', 'OM_MANAGER'].includes(dbUser.role)) {
    redirect('/dashboard/customers')
  }
  const userRole = dbUser.role

  const users = await prisma.user.findMany({
    where: { isActive: true },
    select: { id: true, fullName: true, role: true },
    orderBy: { fullName: 'asc' }
  })

  return (
    <div className="font-sans space-y-6 max-w-6xl mx-auto animate-reveal">
      <div className="flex items-center gap-3 pb-1">
        <Link href="/dashboard/customers">
          <Button
            variant="outline"
            size="sm"
            className="h-9 px-3 text-xs font-medium text-slate-700 border-slate-200 bg-white hover:bg-slate-50 hover:text-[#0F2942] rounded-lg"
          >
            ← Back
          </Button>
        </Link>
        <h1 className="text-xl font-bold tracking-tight text-[#0F2942]">
          Create Sale
        </h1>
      </div>

      <CustomerForm users={users} />
    </div>
  )
}
