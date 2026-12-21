import prisma from '@/lib/prisma'

/**
 * Keeps the initial signup Invoice and LedgerEntry in sync with PackagePlan
 * when a pre-activation customer's package or discount is updated.
 */
export async function syncPreActivationBilling(customerId: string) {
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    include: {
      packagePlan: true,
      invoices: { orderBy: { createdAt: 'asc' } },
      ledgerEntries: { orderBy: [{ date: 'asc' }, { createdAt: 'asc' }] },
    },
  })

  if (!customer || !customer.packagePlan) return
  if (customer.activationDate || customer.status === 'CONNECTION_ACTIVE') return

  const plan = customer.packagePlan
  const newTotal = Math.round(Number(plan.totalAmount || 0))
  const newTax = Math.round(Number(plan.salesTaxAmount || 0))
  const newAmount = Math.max(0, newTotal - newTax)
  const onboardingFee = Number(plan.onboardingFee || 0)

  const numericCode = (customer.customerCode || '').replace(/^[A-Za-z]+-/, '')
  const initialInvNumber = `INV-${numericCode}`

  // Run invoice and ledger balance updates atomically so they never drift out of sync
  await prisma.$transaction(async (tx) => {
    // 1. Update initial signup invoice if present and not yet superseded
    const initialInvoice =
      customer.invoices.find((inv) => inv.invoiceNumber === initialInvNumber) ||
      customer.invoices[0]

    if (initialInvoice && customer.invoices.length <= 1) {
      const totalPaid = customer.ledgerEntries.reduce((sum, le) => sum + Number(le.credit || 0), 0)
      await tx.invoice.update({
        where: { id: initialInvoice.id },
        data: {
          amount: newAmount,
          salesTax: newTax,
          totalAmount: newTotal,
          status: totalPaid >= newTotal && newTotal > 0 ? 'PAID' : 'UNPAID',
        },
      })
    }

    // 2. Update initial signup ledger debit and recalculate running balances
    const initialLedger = customer.ledgerEntries.find(
      (le) =>
        le.refNumber === initialInvNumber ||
        (le.narration || '').startsWith('Initial Package Subscription')
    )

    if (initialLedger) {
      const updatedNarration = `Initial Package Subscription (${plan.packageTier} ${plan.systemSizeKw})${
        onboardingFee > 0 ? ' + On-Boarding Fee (PKR 3,000 + PKR 150 Tax)' : ''
      }`

      let runningBalance = 0
      for (const entry of customer.ledgerEntries) {
        const debit = entry.id === initialLedger.id ? newTotal : Number(entry.debit || 0)
        const credit = Number(entry.credit || 0)
        runningBalance += debit - credit

        await tx.ledgerEntry.update({
          where: { id: entry.id },
          data: {
            ...(entry.id === initialLedger.id
              ? { debit: newTotal, narration: updatedNarration }
              : {}),
            balance: runningBalance,
          },
        })
      }
    }
  })
}
