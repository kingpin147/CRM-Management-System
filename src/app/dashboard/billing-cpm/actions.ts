'use server'

import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { CustomerStatus } from '@prisma/client'
import { triggerPaymentReceivedSMS } from '@/lib/integration-helpers'
import { createClient } from '@/utils/supabase/server'
import { z } from 'zod'

const updatePackageSchema = z.object({
  customerId: z.string().trim().min(1, 'Customer ID is required.'),
  status: z.nativeEnum(CustomerStatus).optional(),
  systemSizeKw: z.string().trim().optional(),
  packageTier: z.string().trim().optional(),
  billingType: z.string().trim().optional(),
  monitoringTime: z.string().trim().optional(),
  totalAmount: z.string().trim().optional(),
  calculatedDiff: z.string().trim().optional(),
  notes: z.string().trim().max(500).optional().default(''),
})

const debitCreditNoteSchema = z.object({
  customerId: z.string().trim().min(1, 'Customer is required.'),
  noteType: z.enum(['DEBIT', 'CREDIT']),
  amount: z.coerce.number().positive('Please enter a valid positive amount.'),
  description: z.string().trim().min(1, 'Description is required.').max(500),
  accountExecutive: z.string().trim().max(120).optional().default('Operations'),
  date: z.string().trim().optional(),
})

const paymentEntrySchema = z.object({
  customerId: z.string().trim().min(1, 'Customer is required.'),
  amount: z.coerce.number().positive('Please enter a valid positive payment amount.'),
  description: z.string().trim().max(500).optional().default(''),
  accountExecutive: z.string().trim().max(120).optional().default('Sales & Billing'),
  paymentMode: z.string().trim().min(1).max(80).optional().default('Bank Transfer'),
  date: z.string().trim().optional(),
})

const transactionIdSchema = z.string().trim().min(1, 'Transaction ID is required.')

const bulkStatusSchema = z.object({
  customerIds: z.array(z.string().trim().min(1)).min(1, 'Select at least one customer.').max(200),
  newStatus: z.nativeEnum(CustomerStatus),
})

const BILLING_WRITE_ROLES = ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'BILLING_MANAGER', 'OM_MANAGER', 'SALES_MANAGER']

async function requireBillingAuth(requireWriteRole = false) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized: Please sign in.' }

  if (requireWriteRole) {
    const dbUser = await prisma.user.findUnique({
      where: { supabaseId: user.id },
      select: { role: true },
    })
    if (!dbUser || !BILLING_WRITE_ROLES.includes(dbUser.role)) {
      return { error: 'Forbidden: Insufficient permissions for billing operations.' }
    }
  }
  return { user }
}

// 1. Search Customer by ID, Code, Name, Phone, CNIC, or CRF
export async function searchCustomerForBilling(query: string) {
  try {
    const auth = await requireBillingAuth(false)
    if (auth.error) return { error: auth.error }
    if (!query || !query.trim()) {
      return { error: 'Please provide a Customer ID or Name.' }
    }

    const trimmed = query.trim()
    const digitsOnly = trimmed.replace(/\D/g, '')

    const customer = await prisma.customer.findFirst({
      where: {
        OR: [
          { id: trimmed },
          { customerCode: trimmed },
          ...(digitsOnly ? [
            { customerCode: digitsOnly },
            { contactNumber: { contains: digitsOnly } },
          ] : []),
          { crfNumber: trimmed },
          { cnic: trimmed },
          { fullName: { contains: trimmed, mode: 'insensitive' } },
          { contactNumber: { contains: trimmed, mode: 'insensitive' } },
        ]
      },
      include: {
        packagePlan: true,
        solarSystem: true,
        invoices: {
          orderBy: { createdAt: 'desc' }
        },
        transactions: {
          orderBy: { createdAt: 'desc' }
        },
        ledgerEntries: {
          orderBy: { createdAt: 'desc' },
          take: 5
        }
      }
    })

    if (!customer) {
      return { error: `Customer '${trimmed}' not found.` }
    }

    // Get financial statistics
    const totalInvoiced = (customer.invoices || []).reduce((acc: number, inv: any) => acc + (Number(inv.totalAmount) || 0), 0)
    const totalPaid = (customer.transactions || []).reduce((acc: number, tx: any) => acc + (Number(tx.amount) || 0), 0)
    const currentBalance = customer.ledgerEntries[0]?.balance 
      ? Number(customer.ledgerEntries[0].balance) 
      : (totalInvoiced - totalPaid)

    return {
      success: true,
      customer: {
        id: customer.id,
        customerCode: customer.customerCode,
        crfNumber: customer.crfNumber,
        fullName: customer.fullName,
        contactNumber: customer.contactNumber,
        email: customer.email,
        cnic: customer.cnic,
        customerType: customer.customerType,
        address: customer.address,
        subArea: customer.subArea,
        area: customer.area,
        city: customer.city,
        status: customer.status,
        currentBalance,
        totalInvoiced,
        totalPaid,
        packagePlan: customer.packagePlan ? {
          systemSizeKw: customer.packagePlan.systemSizeKw,
          packageTier: customer.packagePlan.packageTier,
          billingType: customer.packagePlan.billingType,
          monitoringTime: customer.packagePlan.monitoringTime,
          monthlyBasePrice: Number(customer.packagePlan.monthlyBasePrice),
          appliedDiscount: Number(customer.packagePlan.appliedDiscount),
          salesTaxAmount: Number(customer.packagePlan.salesTaxAmount),
          totalAmount: Number(customer.packagePlan.totalAmount),
        } : null,
        recentLedger: (customer.ledgerEntries || []).map((le: any) => ({
          id: le.id,
          date: le.createdAt || le.date,
          refNumber: le.refNumber || le.id.slice(0, 8),
          narration: le.narration,
          debit: Number(le.debit) || 0,
          credit: Number(le.credit) || 0,
          balance: Number(le.balance) || 0,
        }))
      }
    }
  } catch (error: any) {
    console.error('Error searching customer:', error)
    return { error: 'Failed to search customer.' }
  }
}

// 1b. Real-time Customer Auto-Suggest Search
export async function searchCustomersAutoSuggest(query: string) {
  try {
    const auth = await requireBillingAuth(false)
    if (auth.error) return { customers: [] }
    const trimmed = (query || '').trim()
    if (!trimmed || trimmed.length < 1) return { customers: [] }

    const digitsOnly = trimmed.replace(/\D/g, '')

    const customers = await prisma.customer.findMany({
      where: {
        OR: [
          { fullName: { contains: trimmed, mode: 'insensitive' } },
          { customerCode: { contains: trimmed, mode: 'insensitive' } },
          { crfNumber: { contains: trimmed, mode: 'insensitive' } },
          { contactNumber: { contains: trimmed, mode: 'insensitive' } },
          { cnic: { contains: trimmed, mode: 'insensitive' } },
          ...(digitsOnly ? [
            { customerCode: { contains: digitsOnly } },
            { contactNumber: { contains: digitsOnly } },
          ] : []),
        ]
      },
      select: {
        id: true,
        customerCode: true,
        fullName: true,
        contactNumber: true,
        cnic: true,
        crfNumber: true,
        status: true,
        city: true,
        address: true,
      },
      take: 12,
      orderBy: { fullName: 'asc' }
    })

    return { customers }
  } catch (error: any) {
    console.error('Error in customer auto-suggest:', error)
    return { customers: [] }
  }
}

// 2. Update Customer Package & Status (with auto debit/credit adjustment)
export async function updateCustomerPackageAndStatus(formData: FormData) {
  try {
    const auth = await requireBillingAuth(true)
    if (auth.error) return { error: auth.error }
    const parsed = updatePackageSchema.safeParse({
      customerId: formData.get('customerId') ?? '',
      status: formData.get('status') || undefined,
      systemSizeKw: formData.get('systemSizeKw') ?? undefined,
      packageTier: formData.get('packageTier') ?? undefined,
      billingType: formData.get('billingType') ?? undefined,
      monitoringTime: formData.get('monitoringTime') ?? undefined,
      totalAmount: formData.get('totalAmount') ?? undefined,
      calculatedDiff: formData.get('calculatedDiff') ?? undefined,
      notes: formData.get('notes') ?? '',
    })
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || 'Invalid package update data.' }
    }
    const {
      customerId,
      status: validatedStatus,
      systemSizeKw = '',
      packageTier = '',
      billingType = '',
      monitoringTime = '',
      totalAmount: newTotalAmountStr = '',
      calculatedDiff: calculatedDiffStr,
      notes: adjustmentNotes,
    } = parsed.data
    const status = validatedStatus as CustomerStatus

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        packagePlan: true,
        invoices: {
          orderBy: { createdAt: 'desc' }
        },
        ledgerEntries: {
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      }
    })

    if (!customer) return { error: 'Customer record not found.' }

    const TIER_RANKS: Record<string, number> = { Basic: 1, Moderate: 2, Comprehensive: 3 }
    const oldTier = customer.packagePlan?.packageTier
    const oldRank = oldTier ? TIER_RANKS[oldTier] : undefined
    const newRank = packageTier ? TIER_RANKS[packageTier] : undefined
    const isDowngrade = (oldRank !== undefined && newRank !== undefined) ? newRank < oldRank : false

    const hasRecurringInvoices = (customer.invoices || []).length > 1

    // Rule: Customer CANNOT downgrade package on initial Signup / Sales invoice!
    if (isDowngrade && !hasRecurringInvoices) {
      return {
        error: 'Downgrade Not Allowed: Package downgrade is not permitted on Signup / Sales Invoice. Customers can only downgrade after recurring invoices are generated.'
      }
    }

    const oldTotal = customer.packagePlan?.totalAmount ? Number(customer.packagePlan.totalAmount) : 0
    const newTotal = newTotalAmountStr ? parseFloat(newTotalAmountStr) : oldTotal

    // Use passed calculated difference if available, otherwise raw diff
    const diff = calculatedDiffStr !== null && calculatedDiffStr !== undefined
      ? parseFloat(calculatedDiffStr)
      : (newTotal - oldTotal)

    // 1. Update Customer status
    await prisma.customer.update({
      where: { id: customerId },
      data: { status }
    })

    // 2. Record CustomerHistory entry
    await prisma.customerHistory.create({
      data: {
        customerId: customer.id,
        customerCode: customer.customerCode,
        customerName: customer.fullName,
        actionType: status !== customer.status ? 'STATUS_CHANGE' : 'PACKAGE_CHANGE',
        oldStatus: customer.status,
        newStatus: status,
        oldPackage: customer.packagePlan ? `${customer.packagePlan.packageTier} (${customer.packagePlan.systemSizeKw})` : undefined,
        newPackage: packageTier && systemSizeKw ? `${packageTier} (${systemSizeKw})` : undefined,
        notes: adjustmentNotes || `Status/Package updated from ${oldTier} to ${packageTier}`,
        performedBy: 'Billing & Operations',
      }
    })

    const appliedDiscountRaw = formData.get('appliedDiscount')
    const appliedDiscount = appliedDiscountRaw !== null && appliedDiscountRaw !== '' 
      ? Number(appliedDiscountRaw) 
      : (customer.packagePlan?.appliedDiscount ? Number(customer.packagePlan.appliedDiscount) : 0)

    // 3. Upsert Package Plan (PRA 5% sales tax on subscription)
    const basePrice = Math.round(newTotal / 1.05)
    const tax = newTotal - basePrice

    await prisma.packagePlan.upsert({
      where: { customerId },
      create: {
        customerId,
        systemSizeKw: systemSizeKw || '10-20 kW',
        packageTier: packageTier || 'Basic',
        billingType: billingType || 'Monthly',
        monitoringTime: monitoringTime || 'Hybrid',
        monthlyBasePrice: basePrice,
        appliedDiscount: appliedDiscount ?? 0,
        salesTaxAmount: tax,
        totalAmount: newTotal,
      },
      update: {
        systemSizeKw: systemSizeKw || undefined,
        packageTier: packageTier || undefined,
        billingType: billingType || undefined,
        monitoringTime: monitoringTime || undefined,
        monthlyBasePrice: basePrice,
        appliedDiscount: appliedDiscount ?? 0,
        salesTaxAmount: tax,
        totalAmount: newTotal,
      }
    })

    // 4. If price changed, create automatic Ledger adjustment entry (Credit Note or Debit Note)
    if (diff !== 0) {
      const currentBal = customer.ledgerEntries[0]?.balance ? Number(customer.ledgerEntries[0].balance) : 0
      const isDebit = diff > 0
      const adjAmount = Math.abs(diff)
      const newBal = isDebit ? currentBal + adjAmount : currentBal - adjAmount
      const code = Date.now().toString(16).slice(-8).toUpperCase()

      const refNumber = isDebit ? `Debit Note-${code}` : `Credit Note-${code}`
      const narration = isDebit 
        ? `Debit Note charged against Package Upgrade${adjustmentNotes ? `: ${adjustmentNotes}` : ''}`
        : `Credit Note Adjustment against Package Downgrade${adjustmentNotes ? `: ${adjustmentNotes}` : ''}`

      await prisma.ledgerEntry.create({
        data: {
          customerId,
          date: new Date(),
          refNumber,
          narration,
          debit: isDebit ? adjAmount : 0,
          credit: !isDebit ? adjAmount : 0,
          balance: newBal,
        }
      })
    }

    revalidatePath('/dashboard/billing-cpm')
    revalidatePath('/dashboard/customers')
    revalidatePath(`/dashboard/customers/${customerId}`)
    revalidatePath('/dashboard/ledger')

    return { 
      success: true, 
      message: `Package updated to ${packageTier} (${billingType}). ${diff !== 0 ? (diff > 0 ? 'Debit Note' : 'Credit Note') : ''} of Rs. ${Math.abs(diff).toLocaleString()} posted to customer ledger.` 
    }
  } catch (error: any) {
    console.error('Error updating customer package:', error)
    return { error: 'Failed to update package.' }
  }
}

// 3. Create Debit / Credit Note (Saved as Unposted)
export async function createDebitCreditNote(formData: FormData) {
  try {
    const auth = await requireBillingAuth(true)
    if (auth.error) return { error: auth.error }
    const parsed = debitCreditNoteSchema.safeParse({
      customerId: formData.get('customerId') ?? '',
      noteType: formData.get('noteType') ?? '',
      amount: formData.get('amount'),
      description: formData.get('description') ?? '',
      accountExecutive: (formData.get('accountExecutive') as string) || 'Operations',
      date: (formData.get('date') as string) || undefined,
    })
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || 'Invalid debit/credit note data.' }
    }
    const { customerId, noteType, amount, description, accountExecutive, date: dateStr } = parsed.data
    const entryDate = dateStr && !isNaN(new Date(dateStr).getTime()) ? new Date(dateStr) : new Date()

    // Save as UNPOSTED transaction
    const transaction = await prisma.transaction.create({
      data: {
        customerId,
        amount,
        paymentMethod: `${noteType}_NOTE|${accountExecutive}|${description.trim()}`,
        status: noteType === 'DEBIT' ? 'UNPOSTED_DEBIT' : 'UNPOSTED_CREDIT',
        createdAt: entryDate,
      }
    })

    revalidatePath('/dashboard/billing-cpm')
    return { 
      success: true, 
      message: `${noteType === 'DEBIT' ? 'Debit' : 'Credit'} note of Rs. ${amount.toLocaleString()} created as Unposted. Awaiting approval.` 
    }
  } catch (error: any) {
    console.error('Error creating debit/credit note:', error)
    return { error: 'Failed to create note.' }
  }
}

// 4. Create Payment Entry (Saved as Unposted)
export async function createPaymentEntry(formData: FormData) {
  try {
    const auth = await requireBillingAuth(true)
    if (auth.error) return { error: auth.error }
    const parsed = paymentEntrySchema.safeParse({
      customerId: formData.get('customerId') ?? '',
      amount: formData.get('amount'),
      description: (formData.get('description') as string) || '',
      accountExecutive: (formData.get('accountExecutive') as string) || 'Sales & Billing',
      paymentMode: (formData.get('paymentMode') as string) || 'Bank Transfer',
      date: (formData.get('date') as string) || undefined,
    })
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || 'Invalid payment entry data.' }
    }
    const { customerId, amount, description, accountExecutive, paymentMode, date: dateStr } = parsed.data
    const entryDate = dateStr && !isNaN(new Date(dateStr).getTime()) ? new Date(dateStr) : new Date()

    // Save as UNPOSTED_PAYMENT
    const transaction = await prisma.transaction.create({
      data: {
        customerId,
        amount,
        paymentMethod: `PAYMENT|${paymentMode}|${accountExecutive}|${(description || 'Customer Payment').trim()}`,
        status: 'UNPOSTED_PAYMENT',
        createdAt: entryDate,
      }
    })

    // Automatic Client Requirement: Payment Receipt / Thank you msg on entry
    triggerPaymentReceivedSMS(transaction.id).catch((err) => console.error('Error triggering payment entry SMS:', err))

    revalidatePath('/dashboard/billing-cpm')
    return { 
      success: true, 
      message: `Payment entry of Rs. ${amount.toLocaleString()} created as Unposted. Awaiting approval.` 
    }
  } catch (error: any) {
    console.error('Error creating payment entry:', error)
    return { error: 'Failed to create payment entry.' }
  }
}

// 5. Post Unposted Transaction / Note to Customer Ledger
export async function postTransaction(transactionId: string) {
  try {
    const auth = await requireBillingAuth(true)
    if (auth.error) return { error: auth.error }

    const idCheck = transactionIdSchema.safeParse(transactionId)
    if (!idCheck.success) return { error: idCheck.error.issues[0]?.message || 'Invalid transaction ID.' }

    const result = await prisma.$transaction(async (txClient) => {
      const tx = await txClient.transaction.findUnique({
        where: { id: transactionId },
        include: {
          customer: {
            include: {
              ledgerEntries: {
                orderBy: { createdAt: 'desc' },
                take: 1
              }
            }
          }
        }
      })

      if (!tx) return { error: 'Transaction not found.' as const }
      if (tx.status === 'POSTED') return { error: 'Transaction is already posted.' as const }

      // Atomically claim the transaction so concurrent clicks cannot double-post
      const claimed = await txClient.transaction.updateMany({
        where: { id: transactionId, status: { not: 'POSTED' } },
        data: { status: 'POSTED' }
      })
      if (claimed.count === 0) {
        return { error: 'Transaction is already posted.' as const }
      }

      const [typeOrHeader, param2, param3, param4] = (tx.paymentMethod || '').split('|')
      const isDebit = tx.status === 'UNPOSTED_DEBIT' || typeOrHeader === 'DEBIT_NOTE'
      const isCredit = tx.status === 'UNPOSTED_CREDIT' || typeOrHeader === 'CREDIT_NOTE'
      const isPayment = tx.status === 'UNPOSTED_PAYMENT' || typeOrHeader === 'PAYMENT'

      const amount = Number(tx.amount)
      const currentBalance = tx.customer.ledgerEntries[0]?.balance
        ? Number(tx.customer.ledgerEntries[0].balance)
        : 0

      let newBalance = currentBalance
      let debitAmount = 0
      let creditAmount = 0
      let narration = ''

      const txCode = tx.id.slice(0, 8).toUpperCase()
      let refNumber = `TX-${txCode}`

      if (isDebit) {
        debitAmount = amount
        newBalance = currentBalance + amount
        const noteReason = (param3 || param2 || 'Manual Adjustment').trim()
        refNumber = `Debit Note-${txCode}`
        narration = `Debit Note charged against ${noteReason}`
      } else if (isCredit) {
        creditAmount = amount
        newBalance = currentBalance - amount
        const noteReason = (param3 || param2 || 'Manual Adjustment').trim()
        refNumber = `Credit Note-${txCode}`
        narration = `Credit Note Adjustment against ${noteReason}`
      } else if (isPayment) {
        creditAmount = amount
        newBalance = currentBalance - amount
        refNumber = `PRV-${txCode}`
        narration = `Payment Received (${param2 || 'Cash/Bank'}): ${param4 || param3 || 'Account Settlement'}`
      }

      await txClient.ledgerEntry.create({
        data: {
          customerId: tx.customerId,
          date: tx.createdAt || new Date(),
          refNumber,
          narration,
          debit: debitAmount,
          credit: creditAmount,
          balance: newBalance,
        }
      })

      // If this payment settles the customer's balance, mark unpaid invoices as PAID
      if (isPayment && newBalance <= 0) {
        await txClient.invoice.updateMany({
          where: {
            customerId: tx.customerId,
            status: { in: ['UNPAID', 'OVERDUE', 'Unpaid', 'Overdue'] },
          },
          data: { status: 'PAID' },
        })
      }

      return { customerId: tx.customerId, isPayment }
    })

    if ('error' in result) {
      return { error: result.error }
    }

    // Automatic Client Requirement: Payment Receipt sent after posting to ledger
    if (result.isPayment) {
      triggerPaymentReceivedSMS(transactionId).catch((err) => console.error('Error triggering posted payment receipt:', err))
    }

    revalidatePath('/dashboard/billing-cpm')
    revalidatePath('/dashboard/customers')
    revalidatePath(`/dashboard/customers/${result.customerId}`)
    revalidatePath('/dashboard/ledger')
    revalidatePath('/dashboard/reports')

    return { success: true, message: 'Transaction posted to customer ledger successfully.' }
  } catch (error: any) {
    console.error('Error posting transaction:', error)
    return { error: 'Failed to post transaction.' }
  }
}

// 6. Soft-Delete / Reject Unposted Transaction (keeps audit trail as DELETED in Payments Report)
export async function deleteTransaction(transactionId: string) {
  try {
    const auth = await requireBillingAuth(true)
    if (auth.error) return { error: auth.error }

    const idCheck = transactionIdSchema.safeParse(transactionId)
    if (!idCheck.success) return { error: idCheck.error.issues[0]?.message || 'Invalid transaction ID.' }

    const updated = await prisma.transaction.updateMany({
      where: { id: transactionId, status: { notIn: ['POSTED', 'DELETED'] } },
      data: { status: 'DELETED' },
    })

    if (updated.count === 0) {
      return { error: 'Transaction not found or already posted/deleted.' }
    }

    revalidatePath('/dashboard/billing-cpm')
    revalidatePath('/dashboard/reports')
    return { success: true, message: 'Unposted transaction marked as DELETED.' }
  } catch (error: any) {
    console.error('Error deleting transaction:', error)
    return { error: 'Failed to delete transaction.' }
  }
}

// 7. Search Bulk Customer IDs (up to 100)
export async function searchBulkCustomers(pastedText: string) {
  try {
    const auth = await requireBillingAuth(false)
    if (auth.error) return { error: auth.error }
    if (!pastedText || !pastedText.trim()) {
      return { error: 'Please enter or paste at least one Customer ID.' }
    }

    // Extract raw tokens by newline, comma, semicolon, tab, or spaces
    const rawTokens = pastedText
      .split(/[\r\n,;\t\s]+/)
      .map(t => t.trim())
      .filter(t => t.length > 0)

    // Limit to 100 customer IDs
    const uniqueTokens = Array.from(new Set(rawTokens)).slice(0, 100)

    if (uniqueTokens.length === 0) {
      return { error: 'No valid Customer IDs detected.' }
    }

    const customers = await prisma.customer.findMany({
      where: {
        OR: [
          { customerCode: { in: uniqueTokens } },
          { id: { in: uniqueTokens } },
          { crfNumber: { in: uniqueTokens } },
          // Also match digits-stripped tokens
          ...uniqueTokens.map(token => ({ customerCode: token.replace(/\D/g, '') })).filter(q => q.customerCode.length > 0)
        ]
      },
      include: {
        packagePlan: true
      },
      orderBy: { fullName: 'asc' }
    })

    const formatted = customers.map(c => ({
      id: c.id,
      customerCode: c.customerCode,
      crfNumber: c.crfNumber,
      fullName: c.fullName,
      contactNumber: c.contactNumber,
      subArea: c.subArea || '—',
      area: c.area || '—',
      city: c.city,
      status: c.status,
      packageTier: c.packagePlan?.packageTier || 'Basic',
      totalAmount: c.packagePlan?.totalAmount ? Number(c.packagePlan.totalAmount) : 0,
    }))

    return {
      success: true,
      count: formatted.length,
      searchedCount: uniqueTokens.length,
      customers: formatted
    }
  } catch (error: any) {
    console.error('Error searching bulk customers:', error)
    return { error: 'Failed to search bulk customers.' }
  }
}

// 8. Process Bulk Status Change
export async function processBulkStatusChange(customerIds: string[], newStatus: CustomerStatus) {
  try {
    const auth = await requireBillingAuth(true)
    if (auth.error) return { error: auth.error }

    const parsed = bulkStatusSchema.safeParse({ customerIds, newStatus })
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || 'Invalid bulk status request.' }
    }
    if (!customerIds || customerIds.length === 0) {
      return { error: 'Please select at least one customer to update.' }
    }
    if (!newStatus) {
      return { error: 'Please select a valid target status.' }
    }

    const targetCustomers = await prisma.customer.findMany({
      where: { id: { in: customerIds } },
      select: { id: true, customerCode: true, fullName: true, status: true }
    })

    const result = await prisma.customer.updateMany({
      where: {
        id: { in: customerIds }
      },
      data: {
        status: newStatus
      }
    })

    // Record CustomerHistory entries for all affected customers
    for (const c of targetCustomers) {
      await prisma.customerHistory.create({
        data: {
          customerId: c.id,
          customerCode: c.customerCode,
          customerName: c.fullName,
          actionType: 'BULK_STATUS_CHANGE',
          oldStatus: c.status,
          newStatus: newStatus,
          notes: `Bulk status update to '${newStatus.replace(/_/g, ' ')}'`,
          performedBy: 'Billing & Sales Team',
        }
      })
    }

    revalidatePath('/dashboard/billing-cpm')
    revalidatePath('/dashboard/customers')
    revalidatePath('/dashboard/reports')

    return { 
      success: true, 
      message: `Successfully updated ${result.count} customer(s) to status '${newStatus.replace(/_/g, ' ')}'.` 
    }
  } catch (error: any) {
    console.error('Error in bulk status update:', error)
    return { error: 'Failed to update customer statuses.' }
  }
}
