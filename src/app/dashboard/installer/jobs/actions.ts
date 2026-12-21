'use server'

import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { calculateNextBillingDate } from '@/lib/pricing'
import { triggerRegistrationSMS } from '@/lib/integration-helpers'
import { createClient } from '@/utils/supabase/server'
import { z } from 'zod'

const assignInstallerSchema = z.object({
  customerId: z.string().trim().min(1, 'Customer ID is required'),
  installerId: z.string().trim().min(1, 'Installer ID is required'),
  auditId: z.string().trim().optional().nullable(),
})

const activateIpNocSchema = z.object({
  customerId: z.string().trim().min(1, 'Customer ID is required'),
  ipNocNotes: z.string().trim().max(1000).optional().default(''),
  ipNocUser: z.string().trim().max(120).optional().default('NOC Executive'),
})

async function requireAuthenticatedUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Unauthorized')
  return user
}

export async function assignInstallerToAudit(formData: FormData) {
  await requireAuthenticatedUser()

  const parsed = assignInstallerSchema.safeParse({
    customerId: formData.get('customerId') ?? '',
    installerId: formData.get('installerId') ?? '',
    auditId: (formData.get('auditId') as string) || null,
  })
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'Customer ID and Installer ID are required')
  }
  const { customerId, installerId, auditId } = parsed.data

  const installer = await prisma.user.findUnique({
    where: { id: installerId },
    select: { id: true, fullName: true }
  })

  if (!installer) throw new Error('Installer not found')

  // Update customer's assigned installer
  await prisma.customer.update({
    where: { id: customerId },
    data: {
      assignedInstallerId: installerId,
      solarSystem: {
        update: {
          installerName: installer.fullName
        }
      }
    }
  })

  // If auditId specified, update that audit; otherwise update pending audits
  if (auditId) {
    await prisma.systemAudit.update({
      where: { id: auditId },
      data: { assignedInstallerId: installerId }
    })
  } else {
    await prisma.systemAudit.updateMany({
      where: { customerId, status: 'PENDING' },
      data: { assignedInstallerId: installerId }
    })
  }

  revalidatePath('/dashboard/installer/jobs')
  revalidatePath(`/dashboard/customers/${customerId}`)
  revalidatePath('/dashboard/customers')

  return { success: true }
}

export async function activateIpNocConnection(formData: FormData) {
  await requireAuthenticatedUser()

  const parsed = activateIpNocSchema.safeParse({
    customerId: formData.get('customerId') ?? '',
    ipNocNotes: (formData.get('ipNocNotes') as string) || '',
    ipNocUser: (formData.get('ipNocUser') as string) || 'NOC Executive',
  })
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'Customer ID is required')
  }
  const { customerId, ipNocNotes, ipNocUser } = parsed.data

  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    include: { packagePlan: true }
  })

  if (!customer) throw new Error('Customer not found')

  const activationDate = new Date()
  const bType = customer.packagePlan?.billingType || 'Monthly'
  const freeMonths = customer.packagePlan?.freeMonths || 0
  const nextBillingDate = calculateNextBillingDate(activationDate, bType, freeMonths)

  await prisma.customer.update({
    where: { id: customerId },
    data: {
      status: 'CONNECTION_ACTIVE',
      activationDate,
      ...(customer.packagePlan ? {
        packagePlan: {
          update: {
            nextBillingDate
          }
        }
      } : {})
    }
  })

  await prisma.customerHistory.create({
    data: {
      customerId,
      customerCode: customer.customerCode || customerId,
      customerName: customer.fullName,
      actionType: 'CONNECTION_ACTIVE',
      oldStatus: customer.status,
      newStatus: 'CONNECTION_ACTIVE',
      notes: `NOC Connection Configured & Activated by ${ipNocUser}.${ipNocNotes ? ' Notes: ' + ipNocNotes : ''}`,
      performedBy: ipNocUser
    }
  })

  // Automatic Client Requirement: Welcome & CRF sent when customer is activated in CRM
  triggerRegistrationSMS(customerId).catch((e) => console.error('Error triggering welcome CRF on NOC activation:', e))

  revalidatePath('/dashboard/installer/jobs')
  revalidatePath('/dashboard/sales/pending')
  revalidatePath(`/dashboard/customers/${customerId}`)
  revalidatePath('/dashboard/customers')
  revalidatePath('/dashboard/reports')

  return { success: true }
}
