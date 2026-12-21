import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { sendWhatsAppTemplate } from '@/lib/whatsapp'
import { formatDate } from '@/lib/utils'

export async function GET(request: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET
    const authHeader = request.headers.get('authorization')
    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return new NextResponse('Unauthorized', { status: 401 })
    }

    const now = new Date()
    // Automatic Client Requirement: Due date is 10th of every month, reminder msg sent on 9th
    // Target window: Unpaid invoices whose due date is tomorrow (or within the next 24-48 hours)
    const targetStartDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0)
    const targetEndDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2, 23, 59, 59)

    // Find unpaid invoices whose due date falls within target window
    const upcomingInvoices = await prisma.invoice.findMany({
      where: {
        status: { in: ['UNPAID', 'Unpaid'] },
        dueDate: {
          gte: targetStartDate,
          lte: targetEndDate,
        },
      },
      include: {
        customer: true,
      },
    })

    let remindersSent = 0

    for (const invoice of upcomingInvoices) {
      const customer = invoice.customer
      if (!customer || !customer.contactNumber) continue

      // Check if we already sent a due reminder for this invoice in the last 3 days
      const alreadySent = await prisma.communicationLog.findFirst({
        where: {
          customerId: customer.id,
          invoiceId: invoice.id,
          type: 'DUE_REMINDER',
          createdAt: {
            gte: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000),
          },
        },
      })

      if (!alreadySent) {
        const formattedDueDate = formatDate(invoice.dueDate)
        const amountNumber = Number(invoice.totalAmount) || 0
        const formattedAmount = amountNumber.toLocaleString(undefined, { minimumFractionDigits: 2 })

        await sendWhatsAppTemplate({
          customerId: customer.id,
          recipientPhone: customer.contactNumber,
          templateName: 'payment_due_reminder',
          bodyParams: [
            customer.fullName,
            invoice.invoiceNumber,
            formattedAmount,
            formattedDueDate,
            process.env.SUPPORT_PHONE || '+923009433303',
          ],
          type: 'DUE_REMINDER',
          invoiceId: invoice.id,
        })

        remindersSent++
      }
    }

    return NextResponse.json({
      success: true,
      message: `Checked upcoming invoices. Sent ${remindersSent} WhatsApp due date reminders.`,
      remindersSent,
    })
  } catch (error: any) {
    console.error('Due reminder cron error:', error)
    return NextResponse.json({ error: 'Failed to process due reminders. Check server logs.' }, { status: 500 })
  }
}
