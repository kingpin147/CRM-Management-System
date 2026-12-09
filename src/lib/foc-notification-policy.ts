import prisma from '@/lib/prisma'

export function isFocConnection(customer: {
  status: string
  packagePlan?: { billingType: string } | null
}): boolean {
  return customer.status === 'FOC_CONNECTION'
    || customer.packagePlan?.billingType === 'FOC'
}

export async function shouldSuppressFocNotification(
  customerId: string | undefined,
  automated: boolean,
): Promise<boolean> {
  if (!automated || !customerId) return false

  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    select: {
      status: true,
      packagePlan: {
        select: { billingType: true },
      },
    },
  })

  return customer ? isFocConnection(customer) : false
}
