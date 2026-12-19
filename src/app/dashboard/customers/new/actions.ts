'use server'

import { revalidatePath } from 'next/cache'
import { CustomerType, CustomerStatus } from '@prisma/client'
import prisma from '@/lib/prisma'
import { calculateNextBillingDate, isCustomCapacityTier, isMonitoringPromo } from '@/lib/pricing'
import { hasSolarSystemDetails } from '@/lib/solar-system-details'

async function generateCustomerCode(): Promise<string> {
  // Fetch existing customer IDs to determine the next sequential ID starting from 101
  const existingCustomers = await prisma.customer.findMany({
    select: { customerCode: true }
  })
  
  const existingCodes = new Set(
    existingCustomers
      .map(c => c.customerCode?.trim())
      .filter(Boolean)
  )

  let nextNum = 101
  while (existingCodes.has(nextNum.toString())) {
    nextNum++
  }
  return nextNum.toString()
}

function parseDate(value: any): Date | null {
  if (!value || typeof value !== 'string') return null
  const d = new Date(value)
  return isNaN(d.getTime()) ? null : d
}

export async function createCustomer(formData: FormData) {
  const fullName = (formData.get('fullName') as string)?.trim() || ''
  if (!fullName || fullName.length < 2) {
    return { error: 'Customer full name is required (minimum 2 characters).' }
  }

  const contactNumber = (formData.get('contactNumber') as string)?.trim() || ''
  if (!contactNumber || contactNumber.length < 8) {
    return { error: 'Valid contact number is required.' }
  }

  const city = (formData.get('city') as string)?.trim() || ''
  if (!city) {
    return { error: 'City is required.' }
  }

  const address = (formData.get('address') as string)?.trim() || ''
  if (!address || address.length < 3) {
    return { error: 'Customer installation address is required.' }
  }

  const customerType = (formData.get('customerType') as CustomerType) || CustomerType.RESIDENTIAL
  const pocNumber = (formData.get('pocNumber') as string) || null
  const email = (formData.get('email') as string) || null
  const cnic = (formData.get('cnic') as string) || ''
  const cnicExpiry = parseDate(formData.get('cnicExpiry'))
  const passportNumber = (formData.get('passportNumber') as string) || null
  const ntnNumber = (formData.get('ntnNumber') as string) || null
  const houseNumber = (formData.get('houseNo') as string) || null
  const streetNumber = (formData.get('streetNo') as string) || null
  const block = (formData.get('block') as string) || null
  const subArea = (formData.get('subArea') as string) || null
  const area = (formData.get('area') as string) || null
  const country = (formData.get('country') as string) || 'Pakistan'
  const coordinates = (formData.get('coordinates') as string) || null
  const signUpDate = parseDate(formData.get('signUpDate')) || new Date()
  const activationDate = parseDate(formData.get('activationDate'))
  const cnicFrontUrl = (formData.get('cnicFrontUrl') as string) || null
  const cnicBackUrl = (formData.get('cnicBackUrl') as string) || null
  const ntnDocumentUrl = (formData.get('ntnDocumentUrl') as string) || null

  let accountExecutiveId = formData.get('accountExecutiveId') as string | null
  if (!accountExecutiveId || accountExecutiveId === '' || accountExecutiveId === 'none' || accountExecutiveId === 'undefined') {
    accountExecutiveId = null
  } else if (accountExecutiveId) {
    try {
      const userExists = await prisma.user.findUnique({ where: { id: accountExecutiveId } })
      if (!userExists) accountExecutiveId = null
    } catch {
      accountExecutiveId = null
    }
  }

  // Package fields
  const rawSystemSizeKw = (formData.get('systemSizeKw') as string) || '10-20 kW'
  const customSystemSize = (formData.get('customSystemSize') as string)?.trim()
  const isCustomTier = isCustomCapacityTier(rawSystemSizeKw) || Boolean(customSystemSize)
  const systemSizeKw = (isCustomTier && customSystemSize)
    ? (customSystemSize.toLowerCase().includes('kw') ? customSystemSize : `${customSystemSize} kW`)
    : rawSystemSizeKw
  const packageTier = (formData.get('packageTier') as string) || 'Comprehensive'
  const billingType = (formData.get('billingType') as string) || 'Yearly'
  const monitoringTime = (formData.get('monitoringTime') as string) || 'Grid Tied'
  const isGridTied = monitoringTime.trim().toLowerCase() === 'grid tied' || monitoringTime.trim() === '24 hours'
  const freeMonths = Math.max(0, Number(formData.get('freeMonths') || 0))
  const monthlyBasePrice = Number(formData.get('monthlyBasePrice') || 0)
  const appliedDiscount = Number(formData.get('appliedDiscount') || 0)
  const salesTaxAmount = Number(formData.get('salesTaxAmount') || 0)
  const onboardingFee = Number(formData.get('onboardingFee') || 0)
  const totalAmount = Number(formData.get('totalAmount') || 0)
  const paymentMode = (formData.get('paymentMode') as string) || ''
  const paymentDescription = (formData.get('paymentDescription') as string) || ''
  const rawPaidAmount = Number(formData.get('paidAmount') || 0)
  const paidAmount =
    paymentMode === 'None' || paymentMode === 'Will Pay Later'
      ? 0
      : Math.max(0, Number.isFinite(rawPaidAmount) ? rawPaidAmount : 0)

  // Solar System fields (Blank/null when not provided)
  const disco = (formData.get('disco') as string) || null
  const noOfMeters = Math.max(1, Number(formData.get('noOfMeters') || 1) || 1)
  const rawDiscoRefNos = formData.get('discoRefNos') as string | null
  let discoRefNos: string[] = []
  if (rawDiscoRefNos) {
    try {
      const parsed = JSON.parse(rawDiscoRefNos)
      if (Array.isArray(parsed)) discoRefNos = parsed.map((v) => String(v || '').trim()).filter(Boolean)
    } catch {}
  }
  const rawDiscoRefNo = ((formData.get('discoRefNo') as string) || '').trim()
  if (discoRefNos.length === 0 && rawDiscoRefNo) discoRefNos = [rawDiscoRefNo]
  const discoRefNo = discoRefNos[0] || rawDiscoRefNo || null
  const meterType = (formData.get('meterType') as string) || ''
  const meterPhase = (formData.get('meterPhase') as string) || null
  const netMetering = (formData.get('netMetering') as string) || null
  const zeroExportDeviceValue = formData.get('zeroExportDevice') as string | null
  const zeroExportDevice = zeroExportDeviceValue
    ? ['Installed', 'true', 'Yes'].includes(zeroExportDeviceValue)
    : null
  const pvDgController = (formData.get('pvDgController') as string) || null
  const pvDgControllerBrand = (formData.get('pvDgControllerBrand') as string) || null
  const datalogger = (formData.get('datalogger') as string) || null
  const dataloggerBrand = (formData.get('dataloggerBrand') as string) || null
  const monitoringEcosystem = (formData.get('monitoringEcosystem') as string) || null
  const inverterBrand = (formData.get('inverterBrand') as string) || ''
  const inverterType = (formData.get('inverterType') as string) || ''
  const inverterPhase = (formData.get('inverterPhase') as string) || ''
  const inverterCategory = (formData.get('inverterCategory') as string) || ''
  const inverterSize = (formData.get('inverterSize') as string) || null
  const noOfInverters = Number(formData.get('noOfInverters') || 0)
  const inverterSerial = (formData.get('inverterSerial') as string) || ''
  const inverterWarrantyEnd = parseDate(formData.get('inverterWarrantyExpiry'))
  const inverterUsername = (formData.get('inverterUsername') as string) || null
  const inverterPassword = (formData.get('inverterPassword') as string) || null
  const inverterInvoiceUrl = (formData.get('inverterInvoiceUrl') as string) || null
  const panelBrand = (formData.get('panelBrand') as string) || ''
  const panelType = (formData.get('panelType') as string) || ''
  const panelTechnology = (formData.get('panelTechnology') as string) || ''
  const panelWattage = Number(formData.get('panelWattage') || 0)
  const noOfPanels = Number(formData.get('noOfPanels') || 0)
  const totalWattage = panelWattage * noOfPanels
  const panelWarrantyEnd = parseDate(formData.get('panelWarrantyExpiry'))
  const batteryCategory = (formData.get('batteryCategory') as string) || ''
  const batteryType = (formData.get('batteryType') as string) || ''
  const batteryBrand = (formData.get('batteryBrand') as string) || ''
  const noOfBatteries = Number(formData.get('noOfBatteries') || 0)
  const batterySerial = (formData.get('batterySerial') as string) || ''
  const batteryWarrantyEnd = parseDate(formData.get('batteryWarrantyExpiry'))
  const earthing = (formData.get('earthingType') as string) || ''
  const earthingOhmsRaw = formData.get('earthingOhms') ? String(formData.get('earthingOhms')) : null
  const earthingAcOhms = earthingOhmsRaw && Number(earthingOhmsRaw) > 0 ? Number(earthingOhmsRaw) : null
  const earthingLastCheck = parseDate(formData.get('lastCheckDate'))
  const inverterIngressProtection = (formData.get('inverterIngressProtection') as string) || (formData.get('ingressProtection') as string) || null
  const batteryIngressProtection = (formData.get('batteryIngressProtection') as string) || null
  const ingressProtection = inverterIngressProtection
  const structureType = (formData.get('structureType') as string) || null
  const structureMaterial = (formData.get('structureMaterial') as string) || null
  const lightningArrestor = (formData.get('lightningArrestor') as string) || null
  const energyAnalyzer = (formData.get('energyAnalyzer') as string) || null
  const lightningProtectionValue = formData.get('lightningProtection') as string | null
  const lightningProtection = lightningProtectionValue
    ? ['true', 'Installed', 'Yes'].includes(lightningProtectionValue)
    : null
  const systemInstallationDate = parseDate(formData.get('installationDate'))

  // Installer & Audit fields
  const installerName = (formData.get('installerName') as string) || null
  const installerCompany = (formData.get('installerCompany') as string) || null
  const installerAddress = (formData.get('installerAddress') as string) || null
  const installerContact = (formData.get('installerContact') as string) || null
  const installerEmail = (formData.get('installerEmail') as string) || null
  const lastAuditDate = parseDate(formData.get('lastAuditDate'))
  const inverterStatus = (formData.get('inverterAuditStatus') as string) || null
  const panelStatus = (formData.get('panelAuditStatus') as string) || null
  const batteryStatus = (formData.get('batteryAuditStatus') as string) || null
  const structureStatus = (formData.get('structureAuditStatus') as string) || null
  const cableStatus = (formData.get('cableAuditStatus') as string) || null
  const earthingStatus = (formData.get('earthingAuditStatus') as string) || null
  const breakerStatus = (formData.get('breakersAuditStatus') as string) || null

  let inverterImages: string[] = []
  const inverterImagesRaw = formData.get('inverterImages')
  if (inverterImagesRaw && typeof inverterImagesRaw === 'string') {
    try {
      inverterImages = JSON.parse(inverterImagesRaw)
    } catch {
      inverterImages = [inverterImagesRaw]
    }
  }

  let batteryImages: string[] = []
  const batteryImagesRaw = isGridTied ? null : formData.get('batteryImages')
  if (batteryImagesRaw && typeof batteryImagesRaw === 'string') {
    try {
      batteryImages = JSON.parse(batteryImagesRaw)
    } catch {
      batteryImages = [batteryImagesRaw]
    }
  }

  let panelImages: string[] = []
  const panelImagesRaw = (formData.get('panelImages') as string) || (formData.get('panelImageUrls') as string) || (formData.get('panelImageUrl') as string)
  if (panelImagesRaw && typeof panelImagesRaw === 'string') {
    try {
      panelImages = JSON.parse(panelImagesRaw)
    } catch {
      panelImages = [panelImagesRaw]
    }
  }

  try {
    const customerCode = await generateCustomerCode()
    const crfNumber = `CRF-${Math.floor(100000 + Math.random() * 900000)}`

    const nextBillingDate = calculateNextBillingDate(signUpDate || new Date(), billingType, freeMonths)

    let matchedInstallerId: string | null = null
    if (installerName) {
      const matchedUser = await prisma.user.findFirst({
        where: {
          fullName: { equals: installerName, mode: 'insensitive' },
          role: { in: ['INSTALLATION', 'OM_MANAGER'] }
        },
        select: { id: true }
      })
      if (matchedUser) matchedInstallerId = matchedUser.id
    }

    const newCustomer = await prisma.customer.create({
      data: {
        customerCode,
        crfNumber,
        fullName,
        customerType,
        contactNumber,
        pocNumber,
        email,
        cnic,
        cnicExpiry,
        passportNumber,
        ntnNumber,
        cnicFrontUrl,
        cnicBackUrl,
        ntnDocumentUrl,
        houseNumber,
        streetNumber,
        block,
        subArea,
        area,
        address,
        city,
        country,
        coordinates,
        status: CustomerStatus.SIGNUP_GENERATED,
        signupDate: signUpDate,
        activationDate: null,
        accountExecutiveId,
        assignedInstallerId: matchedInstallerId,
        packagePlan: {
          create: {
            systemSizeKw,
            packageTier,
            isMonitoringPromo: isMonitoringPromo(packageTier),
            billingType,
            monitoringTime,
            freeMonths,
            monthlyBasePrice,
            appliedDiscount,
            salesTaxAmount,
            onboardingFee,
            totalAmount,
            nextBillingDate: null,
          }
        },
        solarSystem: hasSolarSystemDetails(formData) ? {
          create: {
            disco,
            discoRefNo,
            discoRefNos,
            noOfMeters,
            meterType,
            meterPhase,
            netMetering,
            zeroExportDevice,
            pvDgController,
            pvDgControllerBrand,
            datalogger,
            dataloggerBrand,
            monitoringEcosystem,
            inverterBrand,
            inverterType,
            inverterPhase,
            inverterCategory,
            inverterSize,
            noOfInverters,
            inverterSerial,
            inverterWarrantyEnd,
            panelBrand,
            panelType,
            panelTechnology,
            panelWattage,
            noOfPanels,
            totalWattage,
            panelWarrantyEnd,
            batteryCategory,
            batteryType,
            batteryBrand,
            noOfBatteries,
            batterySerial,
            batteryWarrantyEnd,
            earthing,
            earthingLastCheck,
            earthingAcOhms,
            inverterIngressProtection,
            batteryIngressProtection,
            ingressProtection,
            structureType,
            structureMaterial,
            systemInstallationDate,
            installerName,
            installerCompany,
            installerAddress,
            installerContact,
            installerEmail,
            lastAuditDate,
            inverterStatus,
            panelStatus,
            batteryStatus,
            structureStatus,
            cableStatus,
            earthingStatus,
            breakerStatus,
            breakerName: (formData.get('breakerName') as string) || '',
            lightningProtection,
            lightningArrestor,
            energyAnalyzer,
            inverterUsername,
            inverterPassword,
            inverterInvoiceUrl,
            inverterImages,
            panelImages,
            batteryImages,
          }
        } : undefined,
        invoices: totalAmount > 0 ? {
          create: [
            {
              invoiceNumber: `INV-${customerCode.replace(/^[A-Za-z]+-/, '')}`,
              billingPeriod: signUpDate || new Date(),
              amount: Math.max(0, totalAmount - salesTaxAmount),
              salesTax: salesTaxAmount,
              totalAmount,
              status: paidAmount >= totalAmount ? 'PAID' : 'UNPAID',
              dueDate: paidAmount >= totalAmount ? (signUpDate || new Date()) : nextBillingDate,
            }
          ]
        } : undefined,
        transactions: paidAmount > 0 ? {
          create: [
            {
              amount: paidAmount,
              paymentMethod: paymentDescription ? `${paymentMode} | ${paymentDescription}` : (paymentMode || 'Cash'),
              status: 'COMPLETED'
            }
          ]
        } : undefined,
        ledgerEntries: totalAmount > 0 ? {
          create: [
            {
              date: signUpDate || new Date(),
              narration: `Initial Package Subscription (${packageTier} ${systemSizeKw})${onboardingFee > 0 ? ' + On-Boarding Fee (PKR 3,000 + PKR 150 Tax)' : ''}`,
              refNumber: `INV-${customerCode.replace(/^[A-Za-z]+-/, '')}`,
              debit: totalAmount,
              credit: 0,
              balance: totalAmount,
            },
            ...(paidAmount > 0 ? [{
              date: signUpDate || new Date(),
              narration: paymentDescription ? `Advance Payment Received (${paymentMode}) - ${paymentDescription}` : `Advance Payment Received (${paymentMode || 'Cash'})`,
              refNumber: `PRV-${Math.floor(100000 + Math.random() * 900000)}`,
              debit: 0,
              credit: paidAmount,
              balance: Math.max(0, totalAmount - paidAmount),
            }] : [])
          ]
        } : undefined
      }
    })

    revalidatePath('/dashboard/customers')
    revalidatePath('/dashboard/reports')
    return { success: true, customerId: newCustomer.id }
  } catch (error: any) {
    console.error('Database/Server error in createCustomer:', error)
    if (error.code === 'P2002') {
      return { error: 'A customer with this CNIC or Customer ID already exists in the system.' }
    }
    return { error: 'Failed to create customer record. Please review the details and try again.' }
  }
}
