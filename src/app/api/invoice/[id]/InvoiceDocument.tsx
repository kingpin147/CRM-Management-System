import React from 'react'
import { Document, Page, Text, View, StyleSheet, Image, Svg, Path, Rect, Circle } from '@react-pdf/renderer'

const styles = StyleSheet.create({
  page: {
    paddingTop: 15,
    paddingBottom: 14,
    paddingHorizontal: 20,
    fontFamily: 'Helvetica',
    fontSize: 9,
    color: '#000',
    backgroundColor: '#FFFFFF',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
  },

  topContent: {
    flexShrink: 0,
  },

  flexSpacer: {
    flexGrow: 1,
    minHeight: 2,
  },

  bottomPinnedContainer: {
    marginTop: 'auto',
    marginBottom: 2,
    flexShrink: 0,
  },
  
  // Top Header
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  logo: {
    width: 195,
    height: 'auto',
  },
  invoiceTitleWrapper: {
    alignItems: 'flex-end',
  },
  invoiceTitle: {
    fontSize: 27,
    fontWeight: 'extrabold',
    color: '#002868',
    marginBottom: 3,
    letterSpacing: 0.5,
  },
  invoiceNumberPill: {
    flexDirection: 'row',
    borderRadius: 3,
    overflow: 'hidden',
  },
  invoiceNumberPillLeft: {
    backgroundColor: '#002868',
    color: '#FFFFFF',
    paddingVertical: 4,
    paddingHorizontal: 9,
    fontWeight: 'bold',
    fontSize: 10,
  },
  invoiceNumberPillRight: {
    backgroundColor: '#F58220',
    color: '#FFFFFF',
    paddingVertical: 4,
    paddingHorizontal: 9,
    fontWeight: 'bold',
    fontSize: 10,
  },
  
  // Grid Layout
  mainGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  leftCol: {
    width: '48.8%',
  },
  rightCol: {
    width: '48.8%',
  },
  
  // Section Cards & Structured Tables
  tableCard: {
    border: '1px solid #b0c4de',
    borderRadius: 3,
    marginBottom: 7,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  tableCardHeader: {
    backgroundColor: '#002868',
    color: '#FFFFFF',
    paddingVertical: 3.5,
    paddingHorizontal: 8,
    textAlign: 'left',
    fontWeight: 'bold',
    fontSize: 9.5,
    letterSpacing: 0.5,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottom: '1px solid #dbe4ee',
    alignItems: 'center',
    minHeight: 18.5,
  },
  tableRowLast: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 18.5,
  },
  tableLabelCell: {
    width: '42%',
    backgroundColor: '#F8FAFC',
    color: '#002868',
    fontSize: 8.8,
    fontWeight: 'bold',
    paddingVertical: 2.8,
    paddingHorizontal: 7,
    borderRight: '1px solid #dbe4ee',
  },
  tableValueCell: {
    width: '58%',
    color: '#000000',
    fontSize: 8.8,
    paddingVertical: 2.8,
    paddingHorizontal: 7,
  },
  
  // Invoice Summary Specific
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#002868',
    paddingVertical: 5,
    paddingHorizontal: 9,
    alignItems: 'center',
  },
  totalLabel: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 11,
  },
  totalValue: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 11,
  },
  rebateBox: {
    border: '1px solid #F58220',
    backgroundColor: '#FFFFFF',
    paddingVertical: 3.5,
    paddingHorizontal: 5,
    marginVertical: 3,
    marginHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 2,
  },
  rebateText: {
    color: '#002868',
    fontSize: 8.4,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  
  // Right Graphic & Solar Banner
  rightGraphic: {
    width: '100%',
    height: 'auto',
    borderRadius: 3,
  },
  solarBannerImage: {
    width: '100%',
    height: 'auto',
    borderRadius: 3,
  },
  paymentOptionsBlockImage: {
    width: '100%',
    height: 'auto',
    borderRadius: 3,
    marginTop: 4,
  },

  // Native Vector Payment Options Block
  paymentOptionsCard: {
    border: '1px solid #c2d0e0',
    borderTop: 'none',
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: '#FFFFFF',
    marginTop: -2,
    overflow: 'hidden',
  },
  paymentOptionsGrid: {
    flexDirection: 'row',
    paddingVertical: 4.5,
    paddingHorizontal: 2,
    alignItems: 'center',
  },
  paymentCol: {
    width: '25%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 1.5,
  },
  paymentColDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#e2e8f0',
  },
  paymentColTitle: {
    fontSize: 7,
    fontWeight: 'bold',
    color: '#002868',
    textAlign: 'center',
    marginTop: 2,
    lineHeight: 1.15,
  },
  
  // Billing History Table Grid
  tableContainer: {
    border: '1px solid #b0c4de',
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 1,
    backgroundColor: '#FFFFFF',
  },
  tableHeaderRow: {
    flexDirection: 'row',
    backgroundColor: '#002868',
    borderBottom: '1px solid #001d4a',
  },
  thCell: {
    width: '25%',
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 8.8,
    textAlign: 'center',
    paddingVertical: 3.5,
    borderRight: '1px solid #335588',
  },
  thCellLast: {
    width: '25%',
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 8.8,
    textAlign: 'center',
    paddingVertical: 3.5,
  },
  tableDataRow: {
    flexDirection: 'row',
    borderBottom: '1px solid #cbd5e1',
  },
  tableDataRowLast: {
    flexDirection: 'row',
  },
  tdCell: {
    width: '25%',
    fontSize: 8.6,
    textAlign: 'center',
    paddingVertical: 3.2,
    color: '#000000',
    borderRight: '1px solid #cbd5e1',
  },
  tdCellLast: {
    width: '25%',
    fontSize: 8.6,
    textAlign: 'center',
    paddingVertical: 3.2,
    color: '#000000',
  },
  
  // Important Notes
  notesSection: {
    border: '1px solid #c2d0e0',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 5,
  },
  notesHeader: {
    backgroundColor: '#002868',
    color: '#FFFFFF',
    paddingVertical: 4,
    paddingHorizontal: 8,
    textAlign: 'left',
    fontWeight: 'bold',
    fontSize: 9.8,
    letterSpacing: 0.5,
  },
  notesBody: {
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  noteItem: {
    flexDirection: 'row',
    marginBottom: 2.8,
  },
  bullet: {
    width: 10,
    fontSize: 10,
    color: '#000000',
    lineHeight: 1.1,
  },
  noteText: {
    fontSize: 8.5,
    lineHeight: 1.28,
    color: '#000000',
    flex: 1,
  },
  
  // Footer Addresses
  footerRow: {
    flexDirection: 'row',
    marginTop: 4,
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  footerAddress: {
    width: '48%',
    fontSize: 8.5,
    lineHeight: 1.28,
  },
  footerTitle: {
    color: '#002868',
    fontWeight: 'bold',
    marginBottom: 2,
    fontSize: 9.0,
  },
  footerText: {
    color: '#333333',
    fontSize: 8.5,
  },
  
  // Bottom Blue Bar
  footerBlueBar: {
    backgroundColor: '#002868',
    color: '#FFFFFF',
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 4.5,
    borderRadius: 3,
    marginTop: 5,
    alignItems: 'center',
  },
  footerBarText: {
    color: '#FFFFFF',
    fontSize: 7.2,
  },
  footerBarDivider: {
    color: '#FFFFFF',
    fontSize: 7.2,
    opacity: 0.8,
  }
})

function getBillingPeriod(baseDate: Date, billingTypeStr?: string, isProrated?: boolean): string {
  const monthShorts = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
  const year = baseDate.getFullYear()
  const monthIdx = baseDate.getMonth()
  const day = baseDate.getDate()
  
  let numMonths = 1
  const bType = (billingTypeStr || '').toLowerCase()
  if (bType.includes('quarter')) {
    numMonths = 3
  } else if (bType.includes('half') || bType.includes('semi') || bType.includes('bi')) {
    numMonths = 6
  } else if (bType.includes('year') || bType.includes('annual')) {
    numMonths = 12
  }

  const startDay = String(day).padStart(2, '0')
  const startDateStr = `${startDay} ${monthShorts[monthIdx]} ${year}`

  // If invoice is generated on the 1st of the month (e.g. monthly recurring billing)
  if (day === 1) {
    const endTargetMonthIdx = monthIdx + numMonths - 1
    const endYear = year + Math.floor(endTargetMonthIdx / 12)
    const normalizedEndMonthIdx = ((endTargetMonthIdx % 12) + 12) % 12
    const lastDay = new Date(endYear, normalizedEndMonthIdx + 1, 0).getDate()
    const endDateStr = `${String(lastDay).padStart(2, '0')} ${monthShorts[normalizedEndMonthIdx]} ${endYear}`
    return `${startDateStr} to ${endDateStr}`
  }

  // Prorated invoice ending at the end of the month (e.g. 24 Dec 2026 to 31 Dec 2026):
  if (isProrated) {
    const lastDay = new Date(year, monthIdx + 1, 0).getDate()
    const days = (lastDay - day) + 1
    const endDateStr = `${String(lastDay).padStart(2, '0')} ${monthShorts[monthIdx]} ${year}`
    return `${startDateStr} to ${endDateStr} (${days} Days)`
  }

  // Mid-month signup / invoice (e.g. 14 Oct 2026):
  const endD = new Date(baseDate)
  endD.setMonth(endD.getMonth() + numMonths)
  endD.setDate(endD.getDate() - 1)
  const endDateStr = `${String(endD.getDate()).padStart(2, '0')} ${monthShorts[endD.getMonth()]} ${endD.getFullYear()}`
  return `${startDateStr} to ${endDateStr}`
}

export function InvoiceDocument({ 
  customer, 
  invoice, 
  logoSrc, 
  solarHouseBannerSrc, 
  paymentOptionsBlockSrc,
  rightGraphicSrc,
}: { 
  customer: any; 
  invoice?: any; 
  logoSrc?: string; 
  solarHouseBannerSrc?: string;
  paymentOptionsBlockSrc?: string;
  rightGraphicSrc?: string;
}) {
  const issueDate = invoice 
    ? new Date(invoice.billingPeriod || invoice.createdAt) 
    : (customer?.signupDate ? new Date(customer.signupDate) : (customer?.createdAt ? new Date(customer.createdAt) : new Date()))
  const invoiceNumber = invoice?.invoiceNumber || (customer?.customerCode ? `INV-${customer.customerCode.replace(/^[A-Za-z]+-/, '')}` : 'INV-520722')
  
  const monthShorts = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
  
  const isProratedInvoice = Boolean(
    invoice?.narration?.toLowerCase().includes('prorated') || 
    invoice?.description?.toLowerCase().includes('prorated') ||
    invoice?.narration?.toLowerCase().includes('days:')
  )

  const billingType = customer?.packagePlan?.billingType || 'Monthly'
  const isFocCustomer = customer?.status === 'FOC_CONNECTION' || billingType === 'FOC'
  const billingMonth = getBillingPeriod(issueDate, billingType, isProratedInvoice)
  
  // Format Issue Date from actual issueDate (e.g. "14 Oct 2026")
  const issueDay = String(issueDate.getDate()).padStart(2, '0')
  const issueDateStr = `${issueDay} ${monthShorts[issueDate.getMonth()]} ${issueDate.getFullYear()}`

  // Determine Due Date:
  // For signup invoice / advance payment entered at same time: due date is the issue date / signup date
  // For monthly cron invoices generated on 1st of the month: due date is 10th of that month
  let dueDateStr = issueDateStr
  if (issueDate.getDate() === 1) {
    dueDateStr = `10 ${monthShorts[issueDate.getMonth()]} ${issueDate.getFullYear()}`
  } else if (invoice?.dueDate && invoice.status !== 'PAID') {
    const dDate = new Date(invoice.dueDate)
    if (!isNaN(dDate.getTime()) && dDate >= issueDate) {
      dueDateStr = `${String(dDate.getDate()).padStart(2, '0')} ${monthShorts[dDate.getMonth()]} ${dDate.getFullYear()}`
    }
  }

  const companyNtn = process.env.NEXT_PUBLIC_COMPANY_NTN || 'J507547'
  
  // Check if this invoice is the initial signup invoice (which includes the onboarding fee)
  const plan = customer?.packagePlan
  const planOnboardingFee = isFocCustomer
    ? 0
    : (plan?.onboardingFee != null ? Number(plan.onboardingFee) : 3000)
  const planTotal = plan?.totalAmount != null ? Number(plan.totalAmount) : 0
  const isInitialInvoice = Boolean(
    planOnboardingFee > 0 &&
    (
      (invoice && planTotal > 0 && Math.abs(Number(invoice.totalAmount || invoice.amount) - planTotal) < 1) ||
      (customer?.invoices && customer.invoices.length > 0 && customer.invoices[customer.invoices.length - 1]?.id === invoice?.id) ||
      (!invoice && (customer?.invoices?.length || 0) <= 1)
    )
  )

  let displaySubscriptionCharges = 0
  let displayOnboardingFee = 0
  let displaySalesTax = 0

  if (isInitialInvoice) {
    displaySubscriptionCharges = plan?.monthlyBasePrice != null ? Number(plan.monthlyBasePrice) : 1440
    displayOnboardingFee = planOnboardingFee
    displaySalesTax = plan?.salesTaxAmount != null ? Number(plan.salesTaxAmount) : (invoice ? Number(invoice.salesTax) : 0)
  } else {
    const invAmt = invoice ? Number(invoice.amount) : (plan ? Number(plan.monthlyBasePrice) : 0)
    const invTotal = invoice ? Number(invoice.totalAmount) : 0
    const invTax = invoice ? Number(invoice.salesTax) : (plan ? Number(plan.salesTaxAmount) : 0)

    if (isFocCustomer && invoice && invTotal === 0) {
      displaySubscriptionCharges = 0
      displaySalesTax = 0
    // Guard against legacy bug where invoice.amount was stored as totalAmount
    } else if (invAmt > 0 && invTotal > 0 && Math.abs(invAmt - invTotal) < 1 && invTax > 0) {
      displaySubscriptionCharges = Math.max(0, invTotal - invTax)
      displaySalesTax = invTax
    } else {
      displaySubscriptionCharges = invAmt > 0 ? invAmt : (plan ? Number(plan.monthlyBasePrice) : 0)
      displaySalesTax = invTax
    }
    displayOnboardingFee = 0
  }

  // Calculate Arrears from unpaid previous invoices
  const dbInvoices = (customer?.invoices && customer.invoices.length > 0) ? customer.invoices : []
  let arrears = 0
  if (invoice?.arrears != null) {
    arrears = Number(invoice.arrears)
  } else if (dbInvoices.length > 0) {
    const currentInvId = invoice?.id
    arrears = dbInvoices.reduce((sum: number, inv: any) => {
      if (inv.id !== currentInvId && inv.status !== 'PAID') {
        const total = Number(inv.totalAmount || 0)
        const paid = Number(inv.paidAmount || 0)
        return sum + Math.max(0, total - paid)
      }
      return sum
    }, 0)
  }

  // Exact mathematically perfect total calculation: Subscription + Onboarding + Tax + Arrears
  const totalAmount = displaySubscriptionCharges + displayOnboardingFee + displaySalesTax + arrears
  const appliedDiscount = Number(plan?.appliedDiscount || 0)
  
  const systemType = customer?.packagePlan?.systemSizeKw || customer?.solarSystem?.inverterSize || '1-10 kW'
  const packageTier = customer?.packagePlan?.packageTier || 'Moderate'
  const monitoringTime = customer?.packagePlan?.monitoringTime || 'Hybrid'
  const customerIdDigits = customer?.customerCode ? customer.customerCode.replace(/^[A-Za-z]+-/, '') : (customer?.id || '9742')
  
  // Billing history: 6 full rows
  const pastInvoices: any[] = []
  
  if (dbInvoices.length > 0) {
    dbInvoices.slice(0, 6).forEach((inv: any) => pastInvoices.push(inv))
  }
  
  while (pastInvoices.length < 6) {
    const cycleIdx = pastInvoices.length
    
    if (cycleIdx === 0) {
      // Show the current invoice if there is no history at all
      const mStr = `${monthShorts[issueDate.getMonth()]}-${issueDate.getFullYear().toString().slice(-2)}`
      pastInvoices.push({
        id: `cycle-0`,
        invoiceNumber: invoiceNumber,
        month: mStr,
        amount: totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 }),
        payment: '0.00',
        status: 'PENDING',
        isMock: true,
      })
    } else {
      // Real history doesn't exist for this row, show dashes
      pastInvoices.push({
        id: `cycle-${cycleIdx}`,
        invoiceNumber: '—',
        month: '—',
        amount: '—',
        payment: '—',
        status: '—',
        isMock: true,
        isEmpty: true,
      })
    }
  }

  return (
    <Document>
      <Page size="LETTER" style={styles.page}>
        
        {/* Top Header & Main Cards Section */}
        <View style={styles.topContent}>
          {/* Top Header */}
          <View style={styles.topHeader}>
            {logoSrc ? (
              <Image src={logoSrc} style={styles.logo} />
            ) : (
              <View style={styles.logo}>
                <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#002868' }}>EnergyGurus.Online</Text>
              </View>
            )}
            <View style={styles.invoiceTitleWrapper}>
              <Text style={styles.invoiceTitle}>INVOICE</Text>
              <View style={styles.invoiceNumberPill}>
                <Text style={styles.invoiceNumberPillLeft}>Invoice #</Text>
                <Text style={styles.invoiceNumberPillRight}>{invoiceNumber}</Text>
              </View>
            </View>
          </View>
          
          {/* Main Grid */}
          <View style={styles.mainGrid}>
            
            {/* LEFT COLUMN */}
            <View style={styles.leftCol}>
              {/* Customer Details */}
              <View style={styles.tableCard}>
                <Text style={styles.tableCardHeader}>CUSTOMER DETAILS</Text>
                <View>
                  <View style={styles.tableRow}>
                    <Text style={styles.tableLabelCell}>Customer ID:</Text>
                    <Text style={styles.tableValueCell}>{customerIdDigits}</Text>
                  </View>
                  <View style={styles.tableRow}>
                    <Text style={styles.tableLabelCell}>Customer Name:</Text>
                    <Text style={styles.tableValueCell}>{customer?.fullName || 'Customer'}</Text>
                  </View>
                  <View style={styles.tableRow}>
                    <Text style={styles.tableLabelCell}>Contact #:</Text>
                    <Text style={styles.tableValueCell}>{customer?.contactNumber || '—'}</Text>
                  </View>
                  <View style={styles.tableRow}>
                    <Text style={styles.tableLabelCell}>Email:</Text>
                    <Text style={styles.tableValueCell}>{customer?.email || '—'}</Text>
                  </View>
                  <View style={styles.tableRow}>
                    <Text style={styles.tableLabelCell}>CNIC #:</Text>
                    <Text style={styles.tableValueCell}>{customer?.cnic || '—'}</Text>
                  </View>
                  <View style={styles.tableRowLast}>
                    <Text style={styles.tableLabelCell}>Address:</Text>
                    <Text style={styles.tableValueCell}>{customer?.address || '—'}</Text>
                  </View>
                </View>
              </View>
              
              {/* Invoice Summary */}
              <View style={styles.tableCard}>
                <Text style={styles.tableCardHeader}>INVOICE SUMMARY</Text>
                <View>
                  <View style={styles.tableRow}>
                    <Text style={styles.tableLabelCell}>System Type:</Text>
                    <Text style={styles.tableValueCell}>{systemType}</Text>
                  </View>
                  <View style={styles.tableRow}>
                    <Text style={styles.tableLabelCell}>Package:</Text>
                    <Text style={styles.tableValueCell}>{packageTier}</Text>
                  </View>
                  <View style={styles.tableRow}>
                    <Text style={styles.tableLabelCell}>Monitoring Time:</Text>
                    <Text style={styles.tableValueCell}>{monitoringTime}</Text>
                  </View>
                  <View style={styles.tableRow}>
                    <Text style={styles.tableLabelCell}>Billing Type:</Text>
                    <Text style={styles.tableValueCell}>{billingType}</Text>
                  </View>
                  
                  <View style={styles.tableRow}>
                    <Text style={styles.tableLabelCell}>{isProratedInvoice ? 'Subscription (Prorated):' : 'Subscription Charges:'}</Text>
                    <Text style={styles.tableValueCell}>{displaySubscriptionCharges.toLocaleString(undefined, {minimumFractionDigits: 2})}</Text>
                  </View>
                  {displayOnboardingFee > 0 && (
                    <View style={styles.tableRow}>
                      <Text style={styles.tableLabelCell}>On-Boarding Fee:</Text>
                      <Text style={styles.tableValueCell}>{displayOnboardingFee.toLocaleString(undefined, {minimumFractionDigits: 2})}</Text>
                    </View>
                  )}
                  <View style={styles.tableRow}>
                    <Text style={styles.tableLabelCell}>Sales Tax:</Text>
                    <Text style={styles.tableValueCell}>{displaySalesTax.toLocaleString(undefined, {minimumFractionDigits: 2})}</Text>
                  </View>
                  <View style={styles.tableRowLast}>
                    <Text style={styles.tableLabelCell}>Arrears:</Text>
                    <Text style={styles.tableValueCell}>{arrears.toLocaleString(undefined, {minimumFractionDigits: 2})}</Text>
                  </View>
                  
                  {/* Total Row with High-Contrast White Text */}
                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>Total:</Text>
                    <Text style={styles.totalValue}>{totalAmount.toLocaleString(undefined, {minimumFractionDigits: 2})}</Text>
                  </View>
                  
                  {/* Orange Rebate Box - only rendered when there is an active discount */}
                  {appliedDiscount > 0 ? (
                    <View style={styles.rebateBox}>
                      <Text style={styles.rebateText}>
                        {`Special Discount Applied: ${appliedDiscount}%`}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
              
              {/* Billing History */}
              <View style={styles.tableCard}>
                <Text style={styles.tableCardHeader}>BILLING HISTORY</Text>
                <View style={{ padding: 4 }}>
                  <View style={styles.tableContainer}>
                    <View style={styles.tableHeaderRow}>
                      <Text style={styles.thCell}>Invoice #</Text>
                      <Text style={styles.thCell}>Month</Text>
                      <Text style={styles.thCell}>Bill Amount</Text>
                      <Text style={styles.thCellLast}>Payment</Text>
                    </View>
                    {pastInvoices.map((inv: any, idx: number) => {
                      const isDbInvoice = inv.createdAt !== undefined && !inv.isMock
                      const d = isDbInvoice ? new Date(inv.createdAt) : null
                      const invNum = inv.invoiceNumber || `INV-${1000 + idx * 111}`
                      const month = isDbInvoice && d ? `${monthShorts[d.getMonth()]} ${d.getFullYear()}` : (inv.month || 'Aug 2026')
                      const amt = isDbInvoice ? Number(inv.totalAmount).toLocaleString(undefined, {minimumFractionDigits: 2}) : inv.amount
                      const pay = isDbInvoice ? (inv.status === 'PAID' ? Number(inv.totalAmount).toLocaleString(undefined, {minimumFractionDigits: 2}) : (inv.status === 'PENDING' || inv.status === 'UNPAID' ? '0.00' : Number(inv.paidAmount || 0).toLocaleString(undefined, {minimumFractionDigits: 2}))) : inv.payment
                      const isLast = idx === pastInvoices.length - 1

                      return (
                        <View style={isLast ? styles.tableDataRowLast : styles.tableDataRow} key={inv.id || idx}>
                          <Text style={styles.tdCell}>{invNum}</Text>
                          <Text style={styles.tdCell}>{month}</Text>
                          <Text style={styles.tdCell}>{amt}</Text>
                          <Text style={styles.tdCellLast}>{pay}</Text>
                        </View>
                      )
                    })}
                  </View>
                </View>
              </View>
              
            </View>
            
            {/* RIGHT COLUMN */}
            <View style={styles.rightCol}>
              {/* Invoice Details */}
              <View style={styles.tableCard}>
                <Text style={styles.tableCardHeader}>INVOICE DETAILS</Text>
                <View>
                  <View style={styles.tableRow}>
                    <Text style={styles.tableLabelCell}>Invoice #:</Text>
                    <Text style={styles.tableValueCell}>{invoiceNumber}</Text>
                  </View>
                  <View style={styles.tableRow}>
                    <Text style={styles.tableLabelCell}>Billing Month:</Text>
                    <Text style={[styles.tableValueCell, { fontWeight: 'bold', color: '#002868' }]}>{billingMonth}</Text>
                  </View>
                  <View style={styles.tableRow}>
                    <Text style={styles.tableLabelCell}>Issue Date:</Text>
                    <Text style={styles.tableValueCell}>{issueDateStr}</Text>
                  </View>
                  <View style={styles.tableRow}>
                    <Text style={styles.tableLabelCell}>Due Date:</Text>
                    <Text style={styles.tableValueCell}>{dueDateStr}</Text>
                  </View>
                  <View style={styles.tableRowLast}>
                    <Text style={[styles.tableLabelCell, { fontSize: 9.2 }]}>NTN #:</Text>
                    <Text style={[styles.tableValueCell, { fontWeight: 'bold', fontSize: 9.5, color: '#002868' }]}>{companyNtn}</Text>
                  </View>
                </View>
              </View>
              
              {/* Solar Banner / Right Graphic Illustration */}
              {rightGraphicSrc ? (
                <Image src={rightGraphicSrc} style={styles.rightGraphic} />
              ) : solarHouseBannerSrc ? (
                <Image src={solarHouseBannerSrc} style={styles.solarBannerImage} />
              ) : null}
              
              {/* Payment Options Block Graphic */}
              {paymentOptionsBlockSrc ? (
                <Image src={paymentOptionsBlockSrc} style={styles.paymentOptionsBlockImage} />
              ) : (
                <View style={styles.paymentOptionsCard}>
                  <View style={styles.paymentOptionsGrid}>
                    {/* Bank Transfer */}
                    <View style={styles.paymentCol}>
                      <Svg width={18} height={18} viewBox="0 0 24 24">
                        <Path d="M4 10v7h3v-7H4zm6 0v7h3v-7h-3zm6 0v7h3v-7h-3zM2 22h20v-3H2v3zM12 2L2 7h20L12 2z" fill="#002868" />
                      </Svg>
                      <Text style={styles.paymentColTitle} hyphenationCallback={() => []}>
                        {`Bank\nTransfer`}
                      </Text>
                    </View>
                    <View style={styles.paymentColDivider} />

                    {/* Credit / Debit Card */}
                    <View style={styles.paymentCol}>
                      <Svg width={18} height={18} viewBox="0 0 24 24">
                        <Rect x="2" y="4" width="20" height="16" rx="3" fill="#002868" />
                        <Rect x="2" y="8" width="20" height="4" fill="#F58220" />
                        <Rect x="5" y="15" width="4" height="2" fill="#FFFFFF" />
                        <Rect x="11" y="15" width="3" height="2" fill="#FFFFFF" />
                      </Svg>
                      <Text style={styles.paymentColTitle} hyphenationCallback={() => []}>
                        {`Credit / Debit\nCard`}
                      </Text>
                    </View>
                    <View style={styles.paymentColDivider} />

                    {/* EasyPaisa / JazzCash */}
                    <View style={styles.paymentCol}>
                      <Svg width={18} height={18} viewBox="0 0 24 24">
                        <Rect x="6" y="2" width="12" height="20" rx="3" fill="none" stroke="#002868" strokeWidth={2} />
                        <Path d="M10 5h4" stroke="#002868" strokeWidth={2} strokeLinecap="round" />
                        <Circle cx="12" cy="18" r="1" fill="#F58220" />
                        <Path d="M9 11l2 2 4-4" fill="none" stroke="#002868" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                      </Svg>
                      <Text style={styles.paymentColTitle} hyphenationCallback={() => []}>
                        {`EasyPaisa /\nJazzCash`}
                      </Text>
                    </View>
                    <View style={styles.paymentColDivider} />

                    {/* Cheque / Pay Order */}
                    <View style={styles.paymentCol}>
                      <Svg width={18} height={18} viewBox="0 0 24 24">
                        <Rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="#002868" strokeWidth={2} />
                        <Path d="M6 9h7M6 13h4M15 13h3" stroke="#002868" strokeWidth={1.8} strokeLinecap="round" />
                        <Path d="M14 17l2-3 3 1" fill="none" stroke="#F58220" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                      </Svg>
                      <Text style={styles.paymentColTitle} hyphenationCallback={() => []}>
                        {`Cheque /\nPay Order`}
                      </Text>
                    </View>
                  </View>
                </View>
              )}
              
            </View>
            
          </View>
        </View>

        {/* Dynamic Spacer */}
        <View style={styles.flexSpacer} />
        
        {/* Bottom Pinned Section */}
        <View style={styles.bottomPinnedContainer}>
          {/* Important Notes */}
          <View style={styles.notesSection}>
            <Text style={styles.notesHeader}>IMPORTANT NOTES</Text>
            <View style={styles.notesBody}>
              <View style={styles.noteItem}>
                <Text style={styles.bullet}>•</Text>
                <Text style={styles.noteText}>In case of any arrears the connection can be disconnected without any further notice</Text>
              </View>
              <View style={styles.noteItem}>
                <Text style={styles.bullet}>•</Text>
                <Text style={styles.noteText}>5% surcharge will be charged on payable after due date</Text>
              </View>
              <View style={styles.noteItem}>
                <Text style={styles.bullet}>•</Text>
                <Text style={styles.noteText}>Dishonored Cheque: Rs 300/- will be charged incase customer cheque dishonored</Text>
              </View>
              <View style={styles.noteItem}>
                <Text style={styles.bullet}>•</Text>
                <Text style={styles.noteText}>You are requested to pay your bill via our recommended payment options i.e. __________________</Text>
              </View>
              <View style={styles.noteItem}>
                <Text style={styles.bullet}>•</Text>
                <Text style={styles.noteText}>This is a computer-generated invoice and does not require a signature or company stamp.</Text>
              </View>
            </View>
          </View>
          
          {/* Footer Addresses */}
          <View style={styles.footerRow}>
            <View style={styles.footerAddress}>
              <Text style={styles.footerTitle}>Head Office:</Text>
              <Text style={styles.footerText}>Building No 61, Block A, Bankers Society,</Text>
              <Text style={styles.footerText}>Adjacent State Life Housing Society - Lahore</Text>
            </View>
            <View style={[styles.footerAddress, {borderLeft: '1px solid #c2d0e0', paddingLeft: 12}]}>
              <Text style={styles.footerTitle}>South Office:</Text>
              <Text style={styles.footerText}>80 C, Ground Floor 13th Commercial Street Road,</Text>
              <Text style={styles.footerText}>DHA Phase II Extension CCA - Karachi</Text>
            </View>
          </View>

          {/* Bottom Blue Bar */}
          <View style={styles.footerBlueBar}>
            <Text style={styles.footerBarText}>WhatsApp +923009433303</Text>
            <Text style={styles.footerBarDivider}>|</Text>
            <Text style={styles.footerBarText}>billing@energygurus.online</Text>
            <Text style={styles.footerBarDivider}>|</Text>
            <Text style={styles.footerBarText}>www.energygurus.online</Text>
            <Text style={styles.footerBarDivider}>|</Text>
            <Text style={styles.footerBarText}>facebook.com/energygurus.online</Text>
            <Text style={styles.footerBarDivider}>|</Text>
            <Text style={styles.footerBarText}>youtube.com/energygurus.online</Text>
          </View>
        </View>

      </Page>
    </Document>
  )
}


