import prisma from '@/lib/prisma'
import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { ManagerApprovalView } from './ManagerApprovalView'
import { calculateNextBillingDate, isMonitoringPromo } from '@/lib/pricing'
import { syncPreActivationBilling } from '@/lib/sync-initial-billing'
import { triggerPaymentReceivedSMS } from '@/lib/integration-helpers'
import { hasSolarSystemDetails } from '@/lib/solar-system-details'

// Re-evaluated Prisma schema
export default async function PendingSalesPage() {

  // Action for advancing workflow status across stages
  async function advanceWorkflow(formData: FormData) {
    'use server'
    const customerId = formData.get('customerId') as string
    const currentStatus = formData.get('currentStatus') as string

    let nextStatus = currentStatus
    if (currentStatus === 'SIGNUP_GENERATED') {
      nextStatus = 'PENDING_PAYMENT_VERIFICATION' // Approved by Sales Manager -> Sent to Payment Verification
    } else if (currentStatus === 'PENDING_PAYMENT_VERIFICATION') {
      nextStatus = 'PENDING_INSTALLER_AUDIT' // Payment verified -> Sent to Installer
    } else if (currentStatus === 'PENDING_ACTIVATION') {
      nextStatus = 'PENDING_IP_NOC' // Approved by O&M Manager -> NOC Executive
    }

    const isActivating = false // Activation happens at NOC stage now, so this won't be triggered here, but keeping logic structure
    const activationDate = isActivating ? new Date() : undefined

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      include: { packagePlan: true }
    })

    let nextBillingDate: Date | undefined
    if (isActivating && customer?.packagePlan) {
      const bType = customer.packagePlan.billingType || 'Monthly'
      const freeM = customer.packagePlan.freeMonths || 0
      nextBillingDate = calculateNextBillingDate(activationDate, bType, freeM)
    }

    await prisma.customer.update({
      where: { id: customerId },
      data: { 
        status: nextStatus as any,
        ...(isActivating ? { activationDate } : {}),
        ...(isActivating && nextBillingDate ? {
          packagePlan: {
            update: {
              nextBillingDate
            }
          }
        } : {})
      }
    })

    revalidatePath('/dashboard/sales/pending')
    revalidatePath('/dashboard/customers')
  }

  // Action for updating CRF details and optionally advancing workflow
  async function updateCrfAndAdvance(formData: FormData) {
    'use server'
    const customerId = formData.get('customerId') as string
    const currentStatus = formData.get('currentStatus') as string
    const shouldAdvance = formData.get('shouldAdvance') === 'true'

    const fullName = (formData.get('fullName') as string) || undefined
    const cnic = (formData.get('cnic') as string) || undefined
    const passportNumber = (formData.get('passportNumber') as string) || undefined
    const ntnNumber = (formData.get('ntnNumber') as string) || undefined
    const contactNumber = (formData.get('contactNumber') as string) || undefined
    const email = (formData.get('email') as string) || undefined
    const address = (formData.get('address') as string) || undefined
    const block = (formData.get('block') as string) || undefined
    const area = (formData.get('area') as string) || undefined
    const subArea = (formData.get('subArea') as string) || undefined
    const city = (formData.get('city') as string) || undefined
    const coordinates = (formData.get('coordinates') as string) || undefined

    // Package fields
    const systemSizeKw = (formData.get('systemSizeKw') as string) || undefined
    const packageTier = (formData.get('packageTier') as string) || undefined
    const billingType = (formData.get('billingType') as string) || undefined
    const monitoringTime = (formData.get('monitoringTime') as string) || undefined
    const monthlyBasePrice = formData.get('monthlyBasePrice') ? Number(formData.get('monthlyBasePrice')) : undefined
    const appliedDiscount = formData.get('appliedDiscount') ? Number(formData.get('appliedDiscount')) : undefined
    const salesTaxAmount = formData.get('salesTaxAmount') ? Number(formData.get('salesTaxAmount')) : undefined
    const totalAmount = formData.get('totalAmount') ? Number(formData.get('totalAmount')) : undefined

    // Payment entry fields
    const paymentMode = (formData.get('paymentMode') as string) || ''
    const paymentAmountStr = formData.get('paymentAmount') as string
    const paymentDescription = (formData.get('paymentDescription') as string) || ''

    // Solar system fields
    const inverterBrand = (formData.get('inverterBrand') as string) || undefined
    const inverterSize = (formData.get('inverterSize') as string) || undefined
    const panelBrand = (formData.get('panelBrand') as string) || undefined
    const panelQuantityStr = formData.get('panelQuantity') as string
    const batteryBrand = (formData.get('batteryBrand') as string) || undefined
    const batteryQtyStr = formData.get('batteryQty') as string
    const earthingAcOhmsStr = formData.get('earthingAcOhms') as string
    const earthingDcOhmsStr = formData.get('earthingDcOhms') as string

    const meterType = (formData.get('meterType') as string) || undefined
    const meterPhase = (formData.get('meterPhase') as string) || undefined
    const zeroExportDevice = formData.get('zeroExportDevice') === 'Yes' ? true : formData.get('zeroExportDevice') === 'No' ? false : undefined
    const netMetering = (formData.get('netMetering') as string) || undefined
    const disco = (formData.get('disco') as string) || undefined
    const rawDiscoRefNos = formData.get('discoRefNos') as string | null
    let discoRefNos: string[] | undefined = undefined
    if (rawDiscoRefNos !== null) {
      try {
        const parsed = JSON.parse(rawDiscoRefNos)
        if (Array.isArray(parsed)) discoRefNos = parsed.map((v) => String(v || '').trim()).filter(Boolean)
      } catch {}
    }
    const noOfMetersStr = formData.get('noOfMeters') as string | null
    const noOfMeters = noOfMetersStr ? Math.max(1, parseInt(noOfMetersStr, 10) || 1) : undefined
    const discoRefNo = (discoRefNos && discoRefNos[0]) || (formData.get('discoRefNo') as string) || undefined
    
    const inverterType = (formData.get('inverterType') as string) || undefined
    const inverterPhase = (formData.get('inverterPhase') as string) || undefined
    const inverterCategory = (formData.get('inverterCategory') as string) || undefined
    const noOfInvertersStr = formData.get('noOfInverters') as string
    const inverterSerial = (formData.get('inverterSerial') as string) || undefined
    const inverterSerialsStr = formData.get('inverterSerials') as string
    const inverterSerials = inverterSerialsStr ? JSON.parse(inverterSerialsStr) : undefined
    const inverterWarrantyEndStr = formData.get('inverterWarrantyEnd') as string
    const inverterWarrantyEndsStr = formData.get('inverterWarrantyEnds') as string
    const inverterWarrantyEnds = inverterWarrantyEndsStr 
      ? JSON.parse(inverterWarrantyEndsStr).map((d: string) => d ? new Date(d) : new Date('1970-01-01')) 
      : undefined

    const pvDgController = (formData.get('pvDgController') as string) || undefined
    const pvDgControllerBrand = (formData.get('pvDgControllerBrand') as string) || undefined
    const datalogger = (formData.get('datalogger') as string) || undefined
    const dataloggerBrand = (formData.get('dataloggerBrand') as string) || undefined
    const monitoringEcosystem = (formData.get('monitoringEcosystem') as string) || undefined

    const rawInverterUsername = formData.get('inverterUsername')
    const inverterUsername = rawInverterUsername !== null ? ((rawInverterUsername as string).trim() || null) : undefined
    const rawInverterPassword = formData.get('inverterPassword')
    const inverterPassword = rawInverterPassword !== null ? ((rawInverterPassword as string).trim() || null) : undefined
    const rawInverterInvoiceUrl = formData.get('inverterInvoiceUrl')
    const inverterInvoiceUrl = rawInverterInvoiceUrl !== null ? ((rawInverterInvoiceUrl as string).trim() || null) : undefined

    const panelType = (formData.get('panelType') as string) || undefined
    const panelTechnology = (formData.get('panelTechnology') as string) || undefined
    const panelWattageStr = formData.get('panelWattage') as string
    const panelWarrantyEndStr = formData.get('panelWarrantyEnd') as string

    const batteryCategory = (formData.get('batteryCategory') as string) || undefined
    const batteryType = (formData.get('batteryType') as string) || undefined
    const batterySerial = (formData.get('batterySerial') as string) || undefined
    const batterySerialsStr = formData.get('batterySerials') as string
    const batterySerials = batterySerialsStr ? JSON.parse(batterySerialsStr) : undefined
    const batteryWarrantyEndStr = formData.get('batteryWarrantyEnd') as string
    const batteryWarrantyEndsStr = formData.get('batteryWarrantyEnds') as string
    const batteryWarrantyEnds = batteryWarrantyEndsStr 
      ? JSON.parse(batteryWarrantyEndsStr).map((d: string) => d ? new Date(d) : new Date('1970-01-01')) 
      : undefined

    const earthingType = (formData.get('earthingType') as string) || undefined
    const lightningProtection = formData.get('lightningProtection') === 'Yes' ? true : formData.get('lightningProtection') === 'No' ? false : undefined
    const lightningArrestor = (formData.get('lightningArrestor') as string) || undefined
    const energyAnalyzer = (formData.get('energyAnalyzer') as string) || undefined
    const breakerName = (formData.get('breakerName') as string) || undefined
    const inverterIngressProtection = (formData.get('inverterIngressProtection') as string) || (formData.get('ingressProtection') as string) || undefined
    const batteryIngressProtection = (formData.get('batteryIngressProtection') as string) || undefined
    const ingressProtection = inverterIngressProtection
    const structureType = (formData.get('structureType') as string) || undefined
    const structureMaterial = (formData.get('structureMaterial') as string) || undefined
    const systemInstallationDateStr = formData.get('systemInstallationDate') as string
    
    const installerName = (formData.get('installerName') as string) || undefined
    const installerCompany = (formData.get('installerCompany') as string) || undefined
    const installerAddress = (formData.get('installerAddress') as string) || undefined
    const installerContact = (formData.get('installerContact') as string) || undefined
    const installerEmail = (formData.get('installerEmail') as string) || undefined
    
    const lastAuditDateStr = formData.get('lastAuditDate') as string
    const earthingLastCheckStr = formData.get('earthingLastCheck') as string
    const inverterStatus = (formData.get('inverterStatus') as string) || undefined
    const panelStatus = (formData.get('panelStatus') as string) || undefined
    const batteryStatus = (formData.get('batteryStatus') as string) || undefined
    const structureStatus = (formData.get('structureStatus') as string) || undefined
    const cableStatus = (formData.get('cableStatus') as string) || undefined
    const earthingStatus = (formData.get('earthingStatus') as string) || undefined
    const breakerStatus = (formData.get('breakerStatus') as string) || undefined

    const inverterImagesRaw = (formData.get('inverterImages') as string) || (formData.get('inverterImageUrls') as string) || (formData.get('inverterImageUrl') as string)
    let inverterImages: string[] | undefined
    if (inverterImagesRaw) {
      try {
        const parsed = JSON.parse(inverterImagesRaw)
        inverterImages = Array.isArray(parsed) ? parsed.filter(Boolean) : [inverterImagesRaw]
      } catch {
        inverterImages = [inverterImagesRaw]
      }
    }

    const panelImagesRaw = (formData.get('panelImages') as string) || (formData.get('panelImageUrls') as string) || (formData.get('panelImageUrl') as string)
    let panelImages: string[] | undefined
    if (panelImagesRaw) {
      try {
        const parsed = JSON.parse(panelImagesRaw)
        panelImages = Array.isArray(parsed) ? parsed.filter(Boolean) : [panelImagesRaw]
      } catch {
        panelImages = [panelImagesRaw]
      }
    }

    const batteryImagesRaw = (formData.get('batteryImages') as string) || (formData.get('batteryImageUrls') as string) || (formData.get('batteryImageUrl') as string)
    let batteryImages: string[] | undefined
    if (batteryImagesRaw) {
      try {
        const parsed = JSON.parse(batteryImagesRaw)
        batteryImages = Array.isArray(parsed) ? parsed.filter(Boolean) : [batteryImagesRaw]
      } catch {
        batteryImages = [batteryImagesRaw]
      }
    }

    let nextStatus = currentStatus
    if (shouldAdvance) {
      if (currentStatus === 'SIGNUP_GENERATED') {
        nextStatus = 'PENDING_PAYMENT_VERIFICATION' // Sales Manager Approval
      } else if (currentStatus === 'PENDING_PAYMENT_VERIFICATION') {
        nextStatus = 'PENDING_INSTALLER_AUDIT' // Payment Verified -> Sent to Installer
      } else if (currentStatus === 'PENDING_ACTIVATION') {
        nextStatus = 'PENDING_IP_NOC' // O&M Manager Approval
      }
    }

    const assignedInstallerId = (formData.get('assignedInstallerId') as string) || undefined
    const isActivating = false
    const activationDate = undefined

    const freeMonthsRaw = formData.get('freeMonths')
    const freeMonths = freeMonthsRaw !== null && freeMonthsRaw !== undefined && freeMonthsRaw !== '' ? Number(freeMonthsRaw) : undefined

    let calculatedNextBillingDate: Date | undefined
    if (isActivating) {
      const bType = billingType || 'Monthly'
      calculatedNextBillingDate = calculateNextBillingDate(activationDate, bType, freeMonths || 0)
    }

    // 1. Update Customer
    await prisma.customer.update({
      where: { id: customerId },
      data: {
        fullName,
        cnic,
        passportNumber,
        ntnNumber,
        contactNumber,
        email,
        address,
        block,
        area,
        subArea,
        city,
        coordinates,
        assignedInstallerId,
        status: nextStatus as any,
        ...(isActivating ? { activationDate } : {})
      }
    })

    // 2. Upsert Package Plan
    if (systemSizeKw || packageTier || billingType || monitoringTime || calculatedNextBillingDate || totalAmount !== undefined || freeMonths !== undefined) {
      await prisma.packagePlan.upsert({
        where: { customerId },
        create: {
          customerId,
          systemSizeKw: systemSizeKw || '1-10 kW',
          packageTier: packageTier || 'Basic',
          isMonitoringPromo: isMonitoringPromo(packageTier),
          billingType: billingType || 'Monthly',
          monitoringTime: monitoringTime || 'Hybrid',
          freeMonths: freeMonths ?? 0,
          monthlyBasePrice: monthlyBasePrice ?? 0,
          appliedDiscount: appliedDiscount ?? 0,
          salesTaxAmount: salesTaxAmount ?? 0,
          totalAmount: totalAmount ?? 0,
          nextBillingDate: calculatedNextBillingDate,
        },
        update: {
          systemSizeKw,
          packageTier,
          ...(packageTier !== undefined ? { isMonitoringPromo: isMonitoringPromo(packageTier) } : {}),
          billingType,
          monitoringTime,
          ...(freeMonths !== undefined ? { freeMonths } : {}),
          ...(monthlyBasePrice !== undefined ? { monthlyBasePrice } : {}),
          ...(appliedDiscount !== undefined ? { appliedDiscount } : {}),
          ...(salesTaxAmount !== undefined ? { salesTaxAmount } : {}),
          ...(totalAmount !== undefined ? { totalAmount } : {}),
          ...(calculatedNextBillingDate ? { nextBillingDate: calculatedNextBillingDate } : {})
        }
      })
      await syncPreActivationBilling(customerId)
    }

    // 3. Upsert Solar System
    const pQty = panelQuantityStr !== '' && panelQuantityStr !== null ? parseInt(panelQuantityStr, 10) : undefined
    const bQty = batteryQtyStr !== '' && batteryQtyStr !== null ? parseInt(batteryQtyStr, 10) : undefined
    const acOhms = earthingAcOhmsStr !== '' && earthingAcOhmsStr !== null ? parseFloat(earthingAcOhmsStr) : undefined
    const dcOhms = earthingDcOhmsStr !== '' && earthingDcOhmsStr !== null ? parseFloat(earthingDcOhmsStr) : undefined
    const pWatt = panelWattageStr !== '' && panelWattageStr !== null ? parseInt(panelWattageStr, 10) : undefined
    const invCount = noOfInvertersStr !== '' && noOfInvertersStr !== null ? parseInt(noOfInvertersStr, 10) : undefined
    
    const invWarrantyEnd = inverterWarrantyEndStr ? new Date(inverterWarrantyEndStr) : undefined
    const panWarrantyEnd = panelWarrantyEndStr ? new Date(panelWarrantyEndStr) : undefined
    const batWarrantyEnd = batteryWarrantyEndStr ? new Date(batteryWarrantyEndStr) : undefined
    const sysInstDate = systemInstallationDateStr ? new Date(systemInstallationDateStr) : undefined
    const lastAuditDt = lastAuditDateStr ? new Date(lastAuditDateStr) : undefined
    const earthingLastDt = earthingLastCheckStr ? new Date(earthingLastCheckStr) : undefined

    if (hasSolarSystemDetails(formData)) {
      await prisma.solarSystem.upsert({
      where: { customerId },
      create: {
        customerId,
        meterType: meterType || '',
        meterPhase: meterPhase,
        zeroExportDevice: zeroExportDevice ?? null,
        netMetering: netMetering ?? null,
        disco: disco,
        discoRefNo: discoRefNo,
        discoRefNos: discoRefNos || (discoRefNo ? [discoRefNo] : []),
        noOfMeters: noOfMeters ?? 1,
        
        inverterBrand: inverterBrand || '',
        inverterType: inverterType || '',
        inverterPhase: inverterPhase || '',
        inverterCategory: inverterCategory || '',
        inverterSize: inverterSize || '',
        noOfInverters: invCount ?? 0,
        inverterSerial: inverterSerial || (inverterSerials?.[0] || ''),
        inverterSerials: inverterSerials || (inverterSerial ? [inverterSerial] : []),
        inverterWarrantyEnd: invWarrantyEnd || (inverterWarrantyEnds?.[0] || null),
        inverterWarrantyEnds: inverterWarrantyEnds || (invWarrantyEnd ? [invWarrantyEnd] : []),
        pvDgController: pvDgController || null,
        pvDgControllerBrand: pvDgControllerBrand || null,
        datalogger: datalogger || null,
        dataloggerBrand: dataloggerBrand || null,
        monitoringEcosystem: monitoringEcosystem || null,
        inverterUsername: inverterUsername || null,
        inverterPassword: inverterPassword || null,
        inverterInvoiceUrl: inverterInvoiceUrl || null,
        inverterImages: inverterImages || [],
        
        panelBrand: panelBrand || '',
        panelType: panelType || '',
        panelTechnology: panelTechnology || '',
        panelWattage: pWatt ?? 0,
        noOfPanels: pQty ?? 0,
        totalWattage: (pQty ?? 0) * (pWatt ?? 0),
        panelWarrantyEnd: panWarrantyEnd,
        panelImages: panelImages || [],
        
        batteryCategory: batteryCategory || '',
        batteryType: batteryType || '',
        batteryBrand: batteryBrand || '',
        noOfBatteries: bQty ?? 0,
        batterySerial: batterySerial || (batterySerials?.[0] || ''),
        batterySerials: batterySerials || (batterySerial ? [batterySerial] : []),
        batteryWarrantyEnd: batWarrantyEnd || (batteryWarrantyEnds?.[0] || null),
        batteryWarrantyEnds: batteryWarrantyEnds || (batWarrantyEnd ? [batWarrantyEnd] : []),
        batteryImages: batteryImages || [],
        
        earthing: earthingType || '',
        earthingLastCheck: earthingLastDt,
        earthingAcOhms: acOhms ?? null,
        earthingDcOhms: dcOhms ?? null,
        lightningProtection: lightningProtection ?? null,
        lightningArrestor: lightningArrestor ?? null,
        energyAnalyzer: energyAnalyzer ?? null,
        breakerName: breakerName || '',
        inverterIngressProtection: inverterIngressProtection,
        batteryIngressProtection: batteryIngressProtection,
        ingressProtection: ingressProtection,
        structureType: structureType,
        structureMaterial: structureMaterial,
        systemInstallationDate: sysInstDate,
        
        installerName: installerName,
        installerCompany: installerCompany,
        installerAddress: installerAddress,
        installerContact: installerContact,
        installerEmail: installerEmail,
        
        lastAuditDate: lastAuditDt,
        inverterStatus: inverterStatus,
        panelStatus: panelStatus,
        batteryStatus: batteryStatus,
        structureStatus: structureStatus,
        cableStatus: cableStatus,
        earthingStatus: earthingStatus,
        breakerStatus: breakerStatus
      },
      update: {
        meterType,
        meterPhase,
        ...(zeroExportDevice !== undefined ? { zeroExportDevice } : {}),
        ...(netMetering !== undefined ? { netMetering } : {}),
        disco,
        discoRefNo,
        ...(discoRefNos !== undefined ? { discoRefNos } : {}),
        ...(noOfMeters !== undefined ? { noOfMeters } : {}),
        
        inverterBrand,
        inverterType,
        inverterPhase,
        inverterCategory,
        inverterSize,
        ...(invCount !== undefined ? { noOfInverters: invCount } : {}),
        inverterSerial,
        ...(inverterSerials !== undefined ? { inverterSerials } : {}),
        ...(invWarrantyEnd !== undefined ? { inverterWarrantyEnd: invWarrantyEnd } : {}),
        ...(inverterWarrantyEnds !== undefined ? { inverterWarrantyEnds } : {}),
        ...(pvDgController !== undefined ? { pvDgController } : {}),
        ...(pvDgControllerBrand !== undefined ? { pvDgControllerBrand } : {}),
        ...(datalogger !== undefined ? { datalogger } : {}),
        ...(dataloggerBrand !== undefined ? { dataloggerBrand } : {}),
        ...(monitoringEcosystem !== undefined ? { monitoringEcosystem } : {}),
        ...(inverterUsername !== undefined ? { inverterUsername } : {}),
        ...(inverterPassword !== undefined ? { inverterPassword } : {}),
        ...(inverterInvoiceUrl !== undefined ? { inverterInvoiceUrl } : {}),
        ...(inverterImages !== undefined ? { inverterImages } : {}),
        
        panelBrand,
        panelType,
        panelTechnology,
        ...(pWatt !== undefined ? { panelWattage: pWatt } : {}),
        ...(pQty !== undefined ? { noOfPanels: pQty } : {}),
        ...(pQty !== undefined && pWatt !== undefined ? { totalWattage: pQty * pWatt } : {}),
        ...(panWarrantyEnd !== undefined ? { panelWarrantyEnd: panWarrantyEnd } : {}),
        ...(panelImages !== undefined ? { panelImages } : {}),
        
        batteryCategory,
        batteryType,
        batteryBrand,
        ...(bQty !== undefined ? { noOfBatteries: bQty } : {}),
        batterySerial,
        ...(batterySerials !== undefined ? { batterySerials } : {}),
        ...(batWarrantyEnd !== undefined ? { batteryWarrantyEnd: batWarrantyEnd } : {}),
        ...(batteryWarrantyEnds !== undefined ? { batteryWarrantyEnds } : {}),
        ...(batteryImages !== undefined ? { batteryImages } : {}),
        
        ...(earthingType !== undefined ? { earthing: earthingType } : {}),
        ...(earthingLastDt !== undefined ? { earthingLastCheck: earthingLastDt } : {}),
        ...(acOhms !== undefined ? { earthingAcOhms: acOhms } : {}),
        ...(dcOhms !== undefined ? { earthingDcOhms: dcOhms } : {}),
        ...(lightningProtection !== undefined ? { lightningProtection } : {}),
        ...(lightningArrestor !== undefined ? { lightningArrestor } : {}),
        ...(energyAnalyzer !== undefined ? { energyAnalyzer } : {}),
        breakerName,
        ...(inverterIngressProtection !== undefined ? { inverterIngressProtection, ingressProtection: inverterIngressProtection } : {}),
        ...(batteryIngressProtection !== undefined ? { batteryIngressProtection } : {}),
        structureType,
        structureMaterial,
        ...(sysInstDate !== undefined ? { systemInstallationDate: sysInstDate } : {}),
        
        installerName,
        installerCompany,
        installerAddress,
        installerContact,
        installerEmail,
        
        ...(lastAuditDt !== undefined ? { lastAuditDate: lastAuditDt } : {}),
        inverterStatus,
        panelStatus,
        batteryStatus,
        structureStatus,
        cableStatus,
        earthingStatus,
        breakerStatus
      }
      })
    }

    // 4. Sync Transaction & Ledger Entry with paymentAmount (handles 0 / None / Will Pay Later & Unposted -> Posted on Payment Verify)
    const isPaymentVerificationStep =
      nextStatus === 'PENDING_INSTALLER_AUDIT' ||
      nextStatus === 'PENDING_ACTIVATION' ||
      nextStatus === 'CONNECTION_ACTIVE'
    const parsedPaymentAmount =
      paymentAmountStr !== '' && paymentAmountStr !== null ? parseFloat(paymentAmountStr) : undefined
    if (parsedPaymentAmount !== undefined && Number.isFinite(parsedPaymentAmount)) {
      const isNoPaymentMode = paymentMode === 'None' || paymentMode === 'Will Pay Later'
      const effectiveAmount = isNoPaymentMode ? 0 : Math.max(0, parsedPaymentAmount)

      const existingTransaction = await prisma.transaction.findFirst({
        where: { customerId, status: { not: 'DELETED' } },
        orderBy: { createdAt: 'asc' },
      })
      const existingCreditLedger = await prisma.ledgerEntry.findFirst({
        where: { customerId, credit: { gt: 0 } },
        orderBy: { createdAt: 'asc' },
      })

      if (effectiveAmount <= 0) {
        if (existingTransaction) {
          await prisma.transaction.update({
            where: { id: existingTransaction.id },
            data: { status: 'DELETED' },
          })
        }
        if (existingCreditLedger) {
          await prisma.ledgerEntry.delete({ where: { id: existingCreditLedger.id } })
        }
      } else {
        const cleanMode = paymentMode && !isNoPaymentMode ? paymentMode : 'Cash'
        const structuredMethod = `PAYMENT|${cleanMode}|Finance|${paymentDescription || 'Advance Payment at Sign-Up'}`
        const targetTxStatus = isPaymentVerificationStep ? 'POSTED' : 'UNPOSTED_PAYMENT'
        const wasAlreadyPosted = existingTransaction?.status === 'POSTED'

        const savedTx = existingTransaction
          ? await prisma.transaction.update({
              where: { id: existingTransaction.id },
              data: {
                amount: effectiveAmount,
                paymentMethod: structuredMethod,
                status: wasAlreadyPosted ? 'POSTED' : targetTxStatus,
              },
            })
          : await prisma.transaction.create({
              data: {
                customerId,
                amount: effectiveAmount,
                paymentMethod: structuredMethod,
                status: targetTxStatus,
              },
            })

        // Only post to Customer Ledger & send WhatsApp slip once Payment Verify is completed
        if (isPaymentVerificationStep) {
          const receiptRef = `PRV-${savedTx.id.slice(0, 8).toUpperCase()}`
          const ledgerNarration = `Payment Received (${cleanMode}): ${paymentDescription || 'Verified Sign-Up Payment'}`

          if (existingCreditLedger) {
            await prisma.ledgerEntry.update({
              where: { id: existingCreditLedger.id },
              data: {
                refNumber: existingCreditLedger.refNumber || receiptRef,
                credit: effectiveAmount,
                narration: ledgerNarration,
              },
            })
          } else {
            await prisma.ledgerEntry.create({
              data: {
                customerId,
                date: new Date(),
                refNumber: receiptRef,
                narration: ledgerNarration,
                debit: 0,
                credit: effectiveAmount,
                balance: 0,
              },
            })
          }

          if (!wasAlreadyPosted) {
            triggerPaymentReceivedSMS(savedTx.id).catch((err) =>
              console.error('Error triggering WhatsApp payment receipt on Payment Verify:', err)
            )
          }
        }
      }
    }

    // Re-sync initial invoice status (PAID vs UNPAID) and ledger running balances after payment update
    await syncPreActivationBilling(customerId)
    revalidatePath('/dashboard/reports')

    revalidatePath('/dashboard/sales/pending')
    revalidatePath('/dashboard/customers')
    revalidatePath(`/dashboard/customers/${customerId}`)
  }

  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    // Fetch user role from Prisma DB to determine navigation options
    let dbUser: { role: string; designation?: string | null } | null = null
    if (user) {
      try {
        dbUser = await prisma.user.findFirst({ 
          where: { 
            OR: [
              { supabaseId: user.id },
              ...(user.email ? [{ email: { equals: user.email, mode: 'insensitive' as const } }] : [])
            ]
          }, 
          select: { role: true, designation: true } 
        })
      } catch (userErr) {
        console.warn('Safe User lookup fallback:', userErr)
      }
    }

    const userRole = dbUser?.role || (
      (dbUser?.designation || '').toLowerCase().includes('o & m') || 
      (dbUser?.designation || '').toLowerCase().includes('o&m') ||
      (dbUser?.designation || '').toLowerCase().includes('operations & maintenance')
        ? 'OM_MANAGER' 
        : ''
    )

    // Fetch all customer sales in pending pipeline stages and available installer users
    let rawPendingCustomers: any[] = []
    let rawInstallers: any[] = []

    try {
      const [custResult, instResult] = await Promise.all([
        prisma.customer.findMany({
          where: {
            status: {
              in: [
                'SIGNUP_GENERATED',
                'PENDING_PAYMENT_VERIFICATION',
                'PENDING_ACTIVATION',
              ]
            }
          },
          include: {
            packagePlan: true,
            solarSystem: true,
            accountExecutive: true,
            assignedInstaller: true,
            invoices: {
              orderBy: { createdAt: 'desc' },
              take: 3
            },
            ledgerEntries: {
              orderBy: { createdAt: 'desc' },
              take: 1
            },
            transactions: {
              orderBy: { createdAt: 'desc' },
              take: 1
            }
          },
          orderBy: { signupDate: 'desc' }
        }),
        prisma.user.findMany({
          where: {
            role: { in: ['INSTALLATION', 'OM_MANAGER', 'MANAGER', 'SUPER_ADMIN', 'ADMIN', 'SALES'] },
            isActive: true
          },
          select: { id: true, fullName: true, role: true, email: true },
          orderBy: { fullName: 'asc' }
        })
      ])
      rawPendingCustomers = custResult
      rawInstallers = instResult
    } catch (fetchErr) {
      console.error('Pending page database query error, retrying sequentially:', fetchErr)
      try {
        rawPendingCustomers = await prisma.customer.findMany({
          where: {
            status: {
              in: [
                'SIGNUP_GENERATED',
                'PENDING_PAYMENT_VERIFICATION',
                'PENDING_ACTIVATION',
              ]
            }
          },
          include: {
            packagePlan: true,
            solarSystem: true,
            accountExecutive: true,
            assignedInstaller: true,
            invoices: {
              orderBy: { createdAt: 'desc' },
              take: 3
            },
            ledgerEntries: {
              orderBy: { createdAt: 'desc' },
              take: 1
            },
            transactions: {
              orderBy: { createdAt: 'desc' },
              take: 1
            }
          },
          orderBy: { signupDate: 'desc' }
        })
        rawInstallers = await prisma.user.findMany({
          where: {
            role: { in: ['INSTALLATION', 'OM_MANAGER', 'MANAGER', 'SUPER_ADMIN', 'ADMIN', 'SALES'] },
            isActive: true
          },
          select: { id: true, fullName: true, role: true, email: true },
          orderBy: { fullName: 'asc' }
        })
      } catch (retryErr) {
        console.error('Fatal retry error in pending page:', retryErr)
      }
    }

    // Sanitize Prisma types and map assigned installer details
    const installerMap = new Map(rawInstallers.map(i => [i.id, i]))
    const pendingCustomers = JSON.parse(JSON.stringify(rawPendingCustomers)).map((c: any) => ({
      ...c,
      assignedInstaller: c.assignedInstaller || (c.assignedInstallerId ? installerMap.get(c.assignedInstallerId) || null : null)
    }))
    const installers = JSON.parse(JSON.stringify(rawInstallers))

    return (
      <ManagerApprovalView 
        customers={pendingCustomers}
        installers={installers}
        userRole={userRole}
        onAdvanceWorkflow={advanceWorkflow}
        onUpdateCrfWorkflow={updateCrfAndAdvance}
      />
    )
  } catch (error: any) {
    return (
      <div className="p-8 text-red-500 border border-red-500 rounded bg-red-50">
        <h1 className="text-xl font-bold mb-4">Server Error Detailed Log</h1>
        <pre className="whitespace-pre-wrap text-sm">{error?.message || String(error)}</pre>
        {error?.stack && <pre className="whitespace-pre-wrap text-xs mt-4 text-gray-700">{error.stack}</pre>}
      </div>
    )
  }
}
