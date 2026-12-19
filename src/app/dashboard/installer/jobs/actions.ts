'use server'

import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { calculateNextAuditDate, getAuditFrequencyLabel, formatDate } from '@/lib/utils'
import { calculateNextBillingDate, isMonitoringPromo } from '@/lib/pricing'
import { triggerRegistrationSMS } from '@/lib/integration-helpers'
import { hasSolarSystemDetails } from '@/lib/solar-system-details'

function parseDateSafe(val: any): Date | null {
  if (!val || typeof val !== 'string' || val.trim() === '') return null
  const d = new Date(val)
  return isNaN(d.getTime()) ? null : d
}

function parseJsonArraySafe<T>(val: any, fallback: T[] = []): T[] {
  if (!val || typeof val !== 'string' || val.trim() === '') return fallback
  try {
    const parsed = JSON.parse(val)
    return Array.isArray(parsed) ? parsed : fallback
  } catch {
    return fallback
  }
}

export async function submitInstallerAudit(formData: FormData) {
  const customerId = formData.get('customerId') as string
  if (!customerId) throw new Error('Customer ID is required')

  // Query existing customer and package plan to accurately compute next audit schedule
  const customerRecord = await prisma.customer.findUnique({
    where: { id: customerId },
    include: { packagePlan: true, solarSystem: true }
  })
  const isPromo = isMonitoringPromo(customerRecord?.packagePlan?.packageTier) || Boolean(customerRecord?.packagePlan?.isMonitoringPromo)

  // Part 2: Utility & Meter Connection
  const disco = (formData.get('disco') as string) || ''
  const noOfMeters = Math.max(1, Number(formData.get('noOfMeters') || 1) || 1)
  let discoRefNos: string[] = []
  const rawDiscoRefNos = formData.get('discoRefNos') as string | null
  if (rawDiscoRefNos) {
    try {
      const parsed = JSON.parse(rawDiscoRefNos)
      if (Array.isArray(parsed)) discoRefNos = parsed.map((v) => String(v || '').trim()).filter(Boolean)
    } catch {}
  }
  const discoRefNo = discoRefNos[0] || (formData.get('discoRefNo') as string) || ''
  if (discoRefNos.length === 0 && discoRefNo.trim()) discoRefNos = [discoRefNo.trim()]
  const meterType = (formData.get('meterType') as string) || ''
  const meterPhase = (formData.get('meterPhase') as string) || ''
  const zeroExportValue = formData.get('zeroExportDevice')
  const zeroExportDevice = zeroExportValue === 'Installed' || zeroExportValue === 'true'
    ? true
    : zeroExportValue === 'Not Installed' || zeroExportValue === 'false'
      ? false
      : null
  const netMetering = (formData.get('netMetering') as string) || ''

  // Inverter Unit Specifications
  const inverterBrand = (formData.get('inverterBrand') as string) || ''
  const inverterType = (formData.get('inverterType') as string) || ''
  const inverterPhase = (formData.get('inverterPhase') as string) || ''
  const inverterCategory = (formData.get('inverterCategory') as string) || ''
  const inverterIngressProtection = (formData.get('inverterIngressProtection') as string) || (formData.get('ingressProtection') as string) || ''
  const inverterSize = (formData.get('inverterSize') as string) || ''
  const noOfInverters = Math.max(0, Number(formData.get('noOfInverters')) || 0)
  
  const inverterSerials = parseJsonArraySafe<string>(formData.get('inverterSerials') as string, [])
  const rawInverterWarrantyEnds = parseJsonArraySafe<string>(formData.get('inverterWarrantyEnds') as string, [])
  const inverterWarrantyEnds: Date[] = rawInverterWarrantyEnds
    .map(d => parseDateSafe(d))
    .filter((d): d is Date => d !== null)

  const pvDgController = (formData.get('pvDgController') as string) || ''
  const pvDgControllerBrand = (formData.get('pvDgControllerBrand') as string) || null
  const datalogger = (formData.get('datalogger') as string) || ''
  const dataloggerBrand = (formData.get('dataloggerBrand') as string) || null
  const monitoringEcosystem = (formData.get('monitoringEcosystem') as string) || null

  const rawInverterUsername = formData.get('inverterUsername')
  const inverterUsername = rawInverterUsername !== null ? ((rawInverterUsername as string).trim() || null) : null
  const rawInverterPassword = formData.get('inverterPassword')
  const inverterPassword = rawInverterPassword !== null ? ((rawInverterPassword as string).trim() || null) : null
  const rawInverterInvoiceUrl = formData.get('inverterInvoiceUrl')
  const inverterInvoiceUrl = rawInverterInvoiceUrl !== null ? ((rawInverterInvoiceUrl as string).trim() || null) : null

  // Solar PV Panels Specifications
  const panelBrand = (formData.get('panelBrand') as string) || ''
  const panelType = (formData.get('panelType') as string) || ''
  const panelTechnology = (formData.get('panelTechnology') as string) || ''
  const panelWattage = Number(formData.get('panelWattage') || 0)
  const noOfPanels = Number(formData.get('noOfPanels') || 0)
  const totalWattage = formData.get('totalWattage') ? Number(formData.get('totalWattage')) : (panelWattage * noOfPanels)
  const panelWarrantyEnd = parseDateSafe(formData.get('panelWarrantyEnd') as string)

  // Server-side validations for Part 2 (Solar Hardware Specs)
  if (!isPromo) {
    if (!disco.trim()) throw new Error('DISCO Utility Company is required in Section 1.')
    if (!discoRefNo.trim()) throw new Error('Consumer Reference # is required in Section 1.')
    if (!meterType.trim()) throw new Error('Meter Type is required in Section 1.')
    if (!meterPhase.trim()) throw new Error('Meter Phase is required in Section 1.')
  }
  if (!inverterBrand.trim()) throw new Error('Inverter Brand is required in Section 2.')
  if (!inverterSize.trim()) throw new Error('Inverter Size/Capacity is required in Section 2.')
  if (!inverterType.trim()) throw new Error('Inverter Type is required in Section 2.')
  if (!inverterPhase.trim()) throw new Error('Inverter Phase is required in Section 2.')
  if (!inverterCategory.trim()) throw new Error('Inverter Category is required in Section 2.')
  if (!inverterIngressProtection.trim()) throw new Error('Inverter Ingress Protection rating is required in Section 2.')
  if (noOfInverters <= 0) throw new Error('At least one inverter is required in Section 2.')
  if (inverterSerials.length === 0 || inverterSerials.slice(0, noOfInverters).some((s: string) => !s || !s.trim())) {
    throw new Error('All Inverter Unit Serial numbers must be provided in Section 2.')
  }
  if (inverterWarrantyEnds.length === 0 || inverterWarrantyEnds.length < noOfInverters) {
    throw new Error('All Inverter Unit Warranty Expiry Dates must be provided in Section 2.')
  }
  if (isPromo) {
    if (!inverterUsername) throw new Error('Inverter User Name is required for Monitoring Promo.')
    if (!inverterPassword) throw new Error('Inverter Password is required for Monitoring Promo.')
  }
  if (!isPromo) {
    if (!panelBrand.trim()) throw new Error('Solar PV Panel Brand is required in Section 3.')
    if (!panelTechnology.trim()) throw new Error('Solar PV Panel Technology is required in Section 3.')
    if (!panelType.trim()) throw new Error('Solar PV Panel Type is required in Section 3.')
    if (panelWattage <= 0) throw new Error('Valid Solar Panel Wattage is required in Section 3.')
    if (noOfPanels <= 0) throw new Error('Valid Number of Solar Panels is required in Section 3.')
    if (!panelWarrantyEnd) {
      throw new Error('Valid Solar Panel Warranty Expiry Date is required in Section 3.')
    }
  }

  // Battery Energy Storage System (BESS)
  const monitoringTime = (formData.get('monitoringTime') as string) || ''
  const isGridTied = monitoringTime.trim().toLowerCase() === 'grid tied' || monitoringTime.trim() === '24 hours'
  const batteryBrand = isGridTied ? '' : ((formData.get('batteryBrand') as string) || '')
  const batteryType = isGridTied ? '' : ((formData.get('batteryType') as string) || '')
  const batteryCategory = isGridTied ? '' : ((formData.get('batteryCategory') as string) || '')
  const batteryIngressProtection = (formData.get('batteryIngressProtection') as string) || ''
  const noOfBatteries = isGridTied ? 0 : Number(formData.get('noOfBatteries') || 0)
  
  const batterySerials = isGridTied ? [] : parseJsonArraySafe<string>(formData.get('batterySerials') as string, [])
  const rawBatteryWarrantyEnds = isGridTied ? [] : parseJsonArraySafe<string>(formData.get('batteryWarrantyEnds') as string, [])
  const batteryWarrantyEnds: Date[] = rawBatteryWarrantyEnds
    .map(d => parseDateSafe(d))
    .filter((d): d is Date => d !== null)

  if (!isPromo && !isGridTied && noOfBatteries > 0) {
    if (!batteryBrand.trim() || batteryBrand.trim().toUpperCase() === 'N/A') {
      throw new Error('Battery Brand is required in Section 4 when number of batteries is greater than 0.')
    }
    if (batterySerials.length === 0 || batterySerials.slice(0, noOfBatteries).some((s: string) => !s || !s.trim())) {
      throw new Error('All Battery Unit Serial numbers must be provided in Section 4.')
    }
    if (batteryWarrantyEnds.length === 0 || batteryWarrantyEnds.length < noOfBatteries) {
      throw new Error('All Battery Unit Warranty Expiry Dates must be provided in Section 4.')
    }
    if (!batteryIngressProtection.trim()) {
      throw new Error('Battery Ingress Protection rating is required in Section 3.')
    }
  }

  // Mounting Structure, Protection & Installation Details
  const structureType = (formData.get('structureType') as string) || ''
  const structureMaterial = (formData.get('structureMaterial') as string) || ''
  const ingressProtection = (formData.get('ingressProtection') as string) || ''
  const breakerName = (formData.get('breakerName') as string) || ''
  const earthing = (formData.get('earthing') as string) || ''
  const systemInstallationDate = parseDateSafe(formData.get('systemInstallationDate') as string)
  const lightningArrestor = (formData.get('lightningArrestor') as string) || ''
  const energyAnalyzer = (formData.get('energyAnalyzer') as string) || ''

  if (!isPromo) {
    if (!structureType.trim()) throw new Error('Structure Type is required in Section 5.')
    if (!structureMaterial.trim()) throw new Error('Structure Material is required in Section 5.')
    if (!breakerName.trim()) throw new Error('Breaker & Switchgear Specification is required in Section 2 (Inverter Specs).')
    if (!earthing.trim()) throw new Error('Earthing Protection Type is required in Section 5.')
    if (!systemInstallationDate) {
      throw new Error('Valid System Installation Date is required in Section 5.')
    }
  }

  const inverterStatus = (formData.get('inverterStatus') as string) || ''
  const panelStatus = (formData.get('panelStatus') as string) || ''
  const batteryStatus = isGridTied ? '' : ((formData.get('batteryStatus') as string) || '')
  const structureStatus = (formData.get('structureStatus') as string) || ''
  const cableStatus = (formData.get('cableStatus') as string) || ''
  const earthingStatus = (formData.get('earthingStatus') as string) || ''
  const breakerStatus = (formData.get('breakerStatus') as string) || ''

  if (!isPromo) {
    if (!inverterStatus.trim()) throw new Error('Inverter Operating Condition is required in Part 3 Checklist.')
    if (!panelStatus.trim()) throw new Error('Solar PV Panels Status is required in Part 3 Checklist.')
    if (!isGridTied && !batteryStatus.trim()) throw new Error('Battery Storage Health Status is required in Part 3 Checklist.')
    if (!structureStatus.trim()) throw new Error('Mounting Structure Status is required in Part 3 Checklist.')
    if (!cableStatus.trim()) throw new Error('Cabling & Conduits Status is required in Part 3 Checklist.')
    if (!earthingStatus.trim()) throw new Error('Earthing & Protection Status is required in Part 3 Checklist.')
    if (!breakerStatus.trim()) throw new Error('Breakers & Switchgear Status is required in Part 3 Checklist.')
  }

  // Safety Parameters
  const earthingAcOhmsRaw = formData.get('earthingAcOhms') as string
  const earthingDcOhmsRaw = formData.get('earthingDcOhms') as string
  if (!isPromo && (earthingAcOhmsRaw === null || earthingAcOhmsRaw === undefined || earthingAcOhmsRaw.trim() === '' || isNaN(Number(earthingAcOhmsRaw)) || Number(earthingAcOhmsRaw) < 0)) {
    throw new Error('Valid AC Earthing Resistance (Ω) is required in Part 3.')
  }
  if (!isPromo && (earthingDcOhmsRaw === null || earthingDcOhmsRaw === undefined || earthingDcOhmsRaw.trim() === '' || isNaN(Number(earthingDcOhmsRaw)) || Number(earthingDcOhmsRaw) < 0)) {
    throw new Error('Valid DC Earthing Resistance (Ω) is required in Part 3.')
  }
  const earthingAcOhms = earthingAcOhmsRaw && !isNaN(Number(earthingAcOhmsRaw)) ? Number(earthingAcOhmsRaw) : 0
  const earthingDcOhms = earthingDcOhmsRaw && !isNaN(Number(earthingDcOhmsRaw)) ? Number(earthingDcOhmsRaw) : 0

  const earthingLastCheck = parseDateSafe(formData.get('earthingLastCheck') as string)
  if (!isPromo && !earthingLastCheck) throw new Error('Valid Earthing Inspection Date is required in Part 3.')

  const lightningProtectionValue = formData.get('lightningProtection')
  const lightningProtection = lightningProtectionValue === 'true' || lightningProtectionValue === 'Installed' || lightningProtectionValue === 'Yes'
    ? true
    : lightningProtectionValue === 'false' || lightningProtectionValue === 'Not Installed' || lightningProtectionValue === 'No'
      ? false
      : null

  const installerName = (formData.get('installerName') as string) || undefined
  const installerCompany = (formData.get('installerCompany') as string) || ''
  
  // Date calculation: First Audit Date & Next Scheduled Audit Date
  const lastAuditDate = new Date()
  const firstAuditDate = (customerRecord?.solarSystem as any)?.firstAuditDate || lastAuditDate
  const packageTier = customerRecord?.packagePlan?.packageTier || 'Moderate'
  const nextAuditDate = calculateNextAuditDate(firstAuditDate, packageTier)

  // Equipment photos
  const currentSystem = customerRecord?.solarSystem

  const rawInverterImageUrls = parseJsonArraySafe<string>(formData.get('inverterImageUrls') as string, [])
  const finalInverterImages = rawInverterImageUrls.length > 0 ? rawInverterImageUrls : (currentSystem?.inverterImages || [])

  const rawBatteryImageUrls = parseJsonArraySafe<string>(formData.get('batteryImageUrls') as string, [])
  const finalBatteryImages = rawBatteryImageUrls.length > 0 ? rawBatteryImageUrls : (currentSystem?.batteryImages || [])

  const rawPanelImageUrls = parseJsonArraySafe<string>(formData.get('panelImageUrls') as string, [])
  const singlePanelUrl = (formData.get('panelImageUrl') as string) || (formData.get('panelPhoto') as string) || ''
  const finalPanelImages = rawPanelImageUrls.length > 0 
    ? rawPanelImageUrls 
    : (singlePanelUrl ? [singlePanelUrl] : (currentSystem?.panelImages || []))

  if (hasSolarSystemDetails(formData)) {
    await prisma.solarSystem.upsert({
    where: { customerId },
    create: {
      customerId,
      meterType,
      meterPhase,
      zeroExportDevice,
      netMetering,
      disco,
      discoRefNo,
      discoRefNos,
      noOfMeters,
      inverterBrand,
      inverterType,
      inverterPhase,
      inverterCategory,
      inverterSize,
      noOfInverters,
      inverterSerial: inverterSerials[0] || '', // Fallback for legacy
      inverterSerials,
      inverterWarrantyEnd: inverterWarrantyEnds[0] || null, // Legacy
      inverterWarrantyEnds,
      pvDgController,
      pvDgControllerBrand,
      datalogger,
      dataloggerBrand,
      monitoringEcosystem,
      panelBrand,
      panelType,
      panelTechnology,
      panelWattage,
      noOfPanels,
      totalWattage,
      panelWarrantyEnd,
      batteryBrand,
      batteryType,
      batteryCategory,
      noOfBatteries,
      batterySerial: batterySerials[0] || '', // Legacy
      batterySerials,
      batteryWarrantyEnd: batteryWarrantyEnds[0] || null, // Legacy
      batteryWarrantyEnds,
      earthing,
      earthingLastCheck,
      earthingAcOhms,
      earthingDcOhms,
      lightningProtection,
      lightningArrestor,
      energyAnalyzer,
      breakerName,
      inverterIngressProtection,
      batteryIngressProtection,
      ingressProtection: inverterIngressProtection,
      structureType,
      structureMaterial,
      systemInstallationDate,
      inverterStatus,
      panelStatus,
      batteryStatus,
      structureStatus,
      cableStatus,
      earthingStatus,
      breakerStatus,
      installerName,
      installerCompany,
      lastAuditDate,
      inverterImages: finalInverterImages,
      panelImages: finalPanelImages,
      batteryImages: finalBatteryImages,
      inverterUsername,
      inverterPassword,
      inverterInvoiceUrl,
    },
    update: {
      meterType,
      meterPhase,
      zeroExportDevice,
      netMetering,
      disco,
      discoRefNo,
      discoRefNos,
      noOfMeters,
      inverterBrand,
      inverterType,
      inverterPhase,
      inverterCategory,
      inverterSize,
      noOfInverters,
      inverterSerial: inverterSerials[0] || '',
      inverterSerials,
      inverterWarrantyEnd: inverterWarrantyEnds[0] || null,
      inverterWarrantyEnds,
      pvDgController,
      pvDgControllerBrand,
      datalogger,
      dataloggerBrand,
      monitoringEcosystem,
      panelBrand,
      panelType,
      panelTechnology,
      panelWattage,
      noOfPanels,
      totalWattage,
      panelWarrantyEnd,
      batteryBrand,
      batteryType,
      batteryCategory,
      noOfBatteries,
      batterySerial: batterySerials[0] || '',
      batterySerials,
      batteryWarrantyEnd: batteryWarrantyEnds[0] || null,
      batteryWarrantyEnds,
      earthing,
      earthingLastCheck,
      earthingAcOhms,
      earthingDcOhms,
      lightningProtection,
      lightningArrestor,
      energyAnalyzer,
      breakerName,
      inverterIngressProtection,
      batteryIngressProtection,
      ingressProtection: inverterIngressProtection,
      structureType,
      structureMaterial,
      systemInstallationDate,
      inverterStatus,
      panelStatus,
      batteryStatus,
      structureStatus,
      cableStatus,
      earthingStatus,
      breakerStatus,
      installerName,
      installerCompany,
      lastAuditDate,
      inverterImages: finalInverterImages,
      panelImages: finalPanelImages,
      batteryImages: finalBatteryImages,
      ...(rawInverterUsername !== null ? { inverterUsername } : {}),
      ...(rawInverterPassword !== null ? { inverterPassword } : {}),
      ...(rawInverterInvoiceUrl !== null ? { inverterInvoiceUrl } : {}),
    }
    })
  }

  if (monitoringTime) {
    await prisma.packagePlan.updateMany({
      where: { customerId },
      data: { monitoringTime }
    })
  }

  // Record historical SystemAudit & SystemAuditDetail
  try {
    const existingPendingAudit = await prisma.systemAudit.findFirst({
      where: { customerId, status: 'PENDING' },
      orderBy: { createdAt: 'desc' }
    })

    const auditNumber = existingPendingAudit?.auditNumber || `AUD-${Date.now().toString().slice(-6)}`
    const auditType = existingPendingAudit?.auditType || (customerRecord?.solarSystem?.lastAuditDate ? 'QUARTERLY' : 'INITIAL')

    const auditRecord = existingPendingAudit
      ? await prisma.systemAudit.update({
          where: { id: existingPendingAudit.id },
          data: {
            status: 'COMPLETED',
            completedDate: lastAuditDate,
            performedBy: installerName || 'Installer Team',
            assignedInstallerId: customerRecord?.assignedInstallerId || null,
          }
        })
      : await prisma.systemAudit.create({
          data: {
            auditNumber,
            customerId,
            auditType,
            status: 'COMPLETED',
            scheduledDate: lastAuditDate,
            completedDate: lastAuditDate,
            performedBy: installerName || 'Installer Team',
            assignedInstallerId: customerRecord?.assignedInstallerId || null,
            notes: `System Audit completed by ${installerName || 'Technical Specialist'}.`
          }
        })

    await prisma.systemAuditDetail.upsert({
      where: { auditId: auditRecord.id },
      create: {
        auditId: auditRecord.id,
        inverterStatus,
        panelStatus,
        batteryStatus,
        structureStatus,
        cableStatus,
        earthingStatus,
        breakerStatus,
        earthingAcOhms,
        earthingDcOhms,
        earthingLastCheck,
        lightningProtection,
        inverterImages: finalInverterImages,
        panelImages: finalPanelImages,
        batteryImages: finalBatteryImages,
        installerName,
        installerCompany
      },
      update: {
        inverterStatus,
        panelStatus,
        batteryStatus,
        structureStatus,
        cableStatus,
        earthingStatus,
        breakerStatus,
        earthingAcOhms,
        earthingDcOhms,
        earthingLastCheck,
        lightningProtection,
        inverterImages: finalInverterImages,
        panelImages: finalPanelImages,
        batteryImages: finalBatteryImages,
        installerName,
        installerCompany
      }
    })
  } catch (auditErr) {
    console.error('Failed to log SystemAudit history record:', auditErr)
  }

  // Ensure customer workflow is updated to PENDING_ACTIVATION for O&M Manager final review
  const updatedCustomer = await prisma.customer.update({
    where: { id: customerId },
    data: {
      status: 'PENDING_ACTIVATION'
    }
  })

  // Log in Customer History with Next Audit Date
  await prisma.customerHistory.create({
    data: {
      customerId,
      customerCode: updatedCustomer.customerCode || customerId,
      customerName: updatedCustomer.fullName || 'Customer',
      actionType: 'STATUS_CHANGE',
      oldStatus: (customerRecord?.status as any) || null,
      newStatus: 'PENDING_ACTIVATION',
      notes: `Installer (${installerName || 'Technical Specialist'}) completed Solar Specs (Part 2) & System Audit (Part 3). Next Scheduled Audit: ${nextAuditDate ? formatDate(nextAuditDate) : 'N/A'} (${getAuditFrequencyLabel(packageTier)}). Routed to O&M Manager for activation.`,
      performedBy: installerName || 'Installer Team'
    }
  })

  revalidatePath('/dashboard/installer/jobs')
  revalidatePath('/dashboard/sales/pending')
  revalidatePath(`/dashboard/customers/${customerId}`)
  revalidatePath('/dashboard/customers')

  return { success: true, nextAuditDate }
}

export async function assignInstallerToAudit(formData: FormData) {
  const customerId = formData.get('customerId') as string
  const installerId = formData.get('installerId') as string
  const auditId = formData.get('auditId') as string || null

  if (!customerId || !installerId) {
    throw new Error('Customer ID and Installer ID are required')
  }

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

export async function saveSolarSpecsOnly(formData: FormData) {
  const customerId = formData.get('customerId') as string
  if (!customerId) throw new Error('Customer ID is required')

  // Part 2: Utility & Meter Connection
  const disco = (formData.get('disco') as string) || ''
  const noOfMeters = Math.max(1, Number(formData.get('noOfMeters') || 1) || 1)
  let discoRefNos: string[] = []
  const rawDiscoRefNos = formData.get('discoRefNos') as string | null
  if (rawDiscoRefNos) {
    try {
      const parsed = JSON.parse(rawDiscoRefNos)
      if (Array.isArray(parsed)) discoRefNos = parsed.map((v) => String(v || '').trim()).filter(Boolean)
    } catch {}
  }
  const discoRefNo = discoRefNos[0] || (formData.get('discoRefNo') as string) || ''
  if (discoRefNos.length === 0 && discoRefNo.trim()) discoRefNos = [discoRefNo.trim()]
  const meterType = (formData.get('meterType') as string) || ''
  const meterPhase = (formData.get('meterPhase') as string) || ''
  const zeroExportValue = formData.get('zeroExportDevice')
  const zeroExportDevice = zeroExportValue === 'Installed' || zeroExportValue === 'true'
    ? true
    : zeroExportValue === 'Not Installed' || zeroExportValue === 'false'
      ? false
      : null
  const netMetering = (formData.get('netMetering') as string) || ''

  // Inverter Unit Specifications
  const inverterBrand = (formData.get('inverterBrand') as string) || ''
  const inverterType = (formData.get('inverterType') as string) || ''
  const inverterPhase = (formData.get('inverterPhase') as string) || ''
  const inverterCategory = (formData.get('inverterCategory') as string) || ''
  const inverterIngressProtection = (formData.get('inverterIngressProtection') as string) || (formData.get('ingressProtection') as string) || ''
  const inverterSize = (formData.get('inverterSize') as string) || ''
  const noOfInverters = Math.max(0, Number(formData.get('noOfInverters')) || 0)
  
  const inverterSerials = parseJsonArraySafe<string>(formData.get('inverterSerials') as string, [])
  const rawInverterWarrantyEnds = parseJsonArraySafe<string>(formData.get('inverterWarrantyEnds') as string, [])
  const inverterWarrantyEnds: Date[] = rawInverterWarrantyEnds
    .map(d => parseDateSafe(d))
    .filter((d): d is Date => d !== null)

  const pvDgController = (formData.get('pvDgController') as string) || ''
  const pvDgControllerBrand = (formData.get('pvDgControllerBrand') as string) || null
  const datalogger = (formData.get('datalogger') as string) || ''
  const dataloggerBrand = (formData.get('dataloggerBrand') as string) || null
  const monitoringEcosystem = (formData.get('monitoringEcosystem') as string) || null

  const rawInverterUsername = formData.get('inverterUsername')
  const inverterUsername = rawInverterUsername !== null ? ((rawInverterUsername as string).trim() || null) : null
  const rawInverterPassword = formData.get('inverterPassword')
  const inverterPassword = rawInverterPassword !== null ? ((rawInverterPassword as string).trim() || null) : null
  const rawInverterInvoiceUrl = formData.get('inverterInvoiceUrl')
  const inverterInvoiceUrl = rawInverterInvoiceUrl !== null ? ((rawInverterInvoiceUrl as string).trim() || null) : null

  // Solar PV Panels Specifications
  const panelBrand = (formData.get('panelBrand') as string) || ''
  const panelType = (formData.get('panelType') as string) || ''
  const panelTechnology = (formData.get('panelTechnology') as string) || ''
  const panelWattage = Number(formData.get('panelWattage') || 0)
  const noOfPanels = Number(formData.get('noOfPanels') || 0)
  const totalWattage = formData.get('totalWattage') ? Number(formData.get('totalWattage')) : (panelWattage * noOfPanels)
  const panelWarrantyEnd = parseDateSafe(formData.get('panelWarrantyEnd') as string)

  // Battery Energy Storage System (BESS)
  const monitoringTime = (formData.get('monitoringTime') as string) || ''
  const isGridTied = monitoringTime.trim().toLowerCase() === 'grid tied' || monitoringTime.trim() === '24 hours'
  const batteryBrand = isGridTied ? '' : ((formData.get('batteryBrand') as string) || '')
  const batteryType = isGridTied ? '' : ((formData.get('batteryType') as string) || '')
  const batteryCategory = isGridTied ? '' : ((formData.get('batteryCategory') as string) || '')
  const batteryIngressProtection = (formData.get('batteryIngressProtection') as string) || ''
  const noOfBatteries = isGridTied ? 0 : Number(formData.get('noOfBatteries') || 0)
  
  const batterySerials = isGridTied ? [] : parseJsonArraySafe<string>(formData.get('batterySerials') as string, [])
  const rawBatteryWarrantyEnds = isGridTied ? [] : parseJsonArraySafe<string>(formData.get('batteryWarrantyEnds') as string, [])
  const batteryWarrantyEnds: Date[] = rawBatteryWarrantyEnds
    .map(d => parseDateSafe(d))
    .filter((d): d is Date => d !== null)

  // Mounting Structure, Protection & Installation Details
  const structureType = (formData.get('structureType') as string) || ''
  const structureMaterial = (formData.get('structureMaterial') as string) || ''
  const ingressProtection = (formData.get('ingressProtection') as string) || ''
  const breakerName = (formData.get('breakerName') as string) || ''
  const earthing = (formData.get('earthing') as string) || ''
  const lightningProtectionValue = formData.get('lightningProtection')
  const lightningProtection = lightningProtectionValue === 'true' || lightningProtectionValue === 'Yes' || lightningProtectionValue === 'Installed'
    ? true
    : lightningProtectionValue === 'false' || lightningProtectionValue === 'No' || lightningProtectionValue === 'Not Installed'
      ? false
      : null
  const lightningArrestor = (formData.get('lightningArrestor') as string) || ''
  const energyAnalyzer = (formData.get('energyAnalyzer') as string) || ''
  const systemInstallationDate = parseDateSafe(formData.get('systemInstallationDate') as string)

  const customerRecord = await prisma.customer.findUnique({
    where: { id: customerId },
    include: { solarSystem: true }
  })
  const currentSystem = customerRecord?.solarSystem

  const rawInverterImageUrls = parseJsonArraySafe<string>(formData.get('inverterImageUrls') as string, [])
  const finalInverterImages = rawInverterImageUrls.length > 0 ? rawInverterImageUrls : (currentSystem?.inverterImages || [])

  const rawBatteryImageUrls = parseJsonArraySafe<string>(formData.get('batteryImageUrls') as string, [])
  const finalBatteryImages = rawBatteryImageUrls.length > 0 ? rawBatteryImageUrls : (currentSystem?.batteryImages || [])

  const rawPanelImageUrls = parseJsonArraySafe<string>(formData.get('panelImageUrls') as string, [])
  const singlePanelUrl = (formData.get('panelImageUrl') as string) || (formData.get('panelPhoto') as string) || ''
  const finalPanelImages = rawPanelImageUrls.length > 0 
    ? rawPanelImageUrls 
    : (singlePanelUrl ? [singlePanelUrl] : (currentSystem?.panelImages || []))

  if (hasSolarSystemDetails(formData)) {
    await prisma.solarSystem.upsert({
    where: { customerId },
    create: {
      customerId,
      meterType,
      meterPhase,
      zeroExportDevice,
      netMetering,
      disco,
      discoRefNo,
      discoRefNos,
      noOfMeters,
      inverterBrand,
      inverterType,
      inverterPhase,
      inverterCategory,
      inverterSize,
      noOfInverters,
      inverterSerial: inverterSerials[0] || '',
      inverterSerials,
      inverterWarrantyEnd: inverterWarrantyEnds[0] || null,
      inverterWarrantyEnds,
      pvDgController,
      pvDgControllerBrand,
      datalogger,
      dataloggerBrand,
      monitoringEcosystem,
      panelBrand,
      panelType,
      panelTechnology,
      panelWattage,
      noOfPanels,
      totalWattage,
      panelWarrantyEnd,
      batteryBrand,
      batteryType,
      batteryCategory,
      noOfBatteries,
      batterySerial: batterySerials[0] || '',
      batterySerials,
      batteryWarrantyEnd: batteryWarrantyEnds[0] || null,
      batteryWarrantyEnds,
      earthing,
      lightningProtection,
      lightningArrestor,
      energyAnalyzer,
      breakerName,
      inverterIngressProtection,
      batteryIngressProtection,
      ingressProtection: inverterIngressProtection,
      structureType,
      structureMaterial,
      systemInstallationDate,
      inverterImages: finalInverterImages,
      panelImages: finalPanelImages,
      batteryImages: finalBatteryImages,
      inverterUsername,
      inverterPassword,
      inverterInvoiceUrl,
    },
    update: {
      meterType,
      meterPhase,
      zeroExportDevice,
      netMetering,
      disco,
      discoRefNo,
      discoRefNos,
      noOfMeters,
      inverterBrand,
      inverterType,
      inverterPhase,
      inverterCategory,
      inverterSize,
      noOfInverters,
      inverterSerial: inverterSerials[0] || '',
      inverterSerials,
      inverterWarrantyEnd: inverterWarrantyEnds[0] || null,
      inverterWarrantyEnds,
      pvDgController,
      pvDgControllerBrand,
      datalogger,
      dataloggerBrand,
      monitoringEcosystem,
      panelBrand,
      panelType,
      panelTechnology,
      panelWattage,
      noOfPanels,
      totalWattage,
      panelWarrantyEnd,
      batteryBrand,
      batteryType,
      batteryCategory,
      noOfBatteries,
      batterySerial: batterySerials[0] || '',
      batterySerials,
      batteryWarrantyEnd: batteryWarrantyEnds[0] || null,
      batteryWarrantyEnds,
      earthing,
      lightningProtection,
      lightningArrestor,
      energyAnalyzer,
      breakerName,
      inverterIngressProtection,
      batteryIngressProtection,
      ingressProtection: inverterIngressProtection,
      structureType,
      structureMaterial,
      systemInstallationDate,
      inverterImages: finalInverterImages,
      panelImages: finalPanelImages,
      batteryImages: finalBatteryImages,
      ...(rawInverterUsername !== null ? { inverterUsername } : {}),
      ...(rawInverterPassword !== null ? { inverterPassword } : {}),
      ...(rawInverterInvoiceUrl !== null ? { inverterInvoiceUrl } : {}),
    }
    })
  }

  if (monitoringTime) {
    await prisma.packagePlan.updateMany({
      where: { customerId },
      data: { monitoringTime }
    })
  }

  revalidatePath('/dashboard/installer/jobs')
  revalidatePath('/dashboard/sales/pending')
  revalidatePath(`/dashboard/customers/${customerId}`)
  revalidatePath('/dashboard/customers')

  return { success: true }
}

export async function activateIpNocConnection(formData: FormData) {
  const customerId = formData.get('customerId') as string
  const ipNocNotes = (formData.get('ipNocNotes') as string) || ''
  const ipNocUser = (formData.get('ipNocUser') as string) || 'NOC Executive'

  if (!customerId) throw new Error('Customer ID is required')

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
