import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { calculateNextAuditDate, getAuditFrequencyLabel, formatDate } from '@/lib/utils'
import { isMonitoringPromo } from '@/lib/pricing'
import { createClient } from '@/utils/supabase/server'

const INSTALLER_ROLES = ['INSTALLATION', 'OM_MANAGER', 'ADMIN', 'SUPER_ADMIN', 'MANAGER', 'SALES_MANAGER', 'IP_NOC_EXECUTIVE']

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

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const dbUser = await prisma.user.findUnique({
      where: { supabaseId: user.id },
      select: { role: true },
    })
    if (!dbUser || !INSTALLER_ROLES.includes(dbUser.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const formData = await req.formData()
    const customerId = formData.get('customerId') as string
    if (!customerId) {
      return NextResponse.json({ error: 'Customer ID is required' }, { status: 400 })
    }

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
      if (!disco.trim()) return NextResponse.json({ error: 'DISCO Utility Company is required in Section 1.' }, { status: 400 })
      if (!discoRefNo.trim()) return NextResponse.json({ error: 'Consumer Reference # is required in Section 1.' }, { status: 400 })
      if (!meterType.trim()) return NextResponse.json({ error: 'Meter Type is required in Section 1.' }, { status: 400 })
      if (!meterPhase.trim()) return NextResponse.json({ error: 'Meter Phase is required in Section 1.' }, { status: 400 })
    }
    if (!inverterBrand.trim()) return NextResponse.json({ error: 'Inverter Brand is required in Section 2.' }, { status: 400 })
    if (!inverterSize.trim()) return NextResponse.json({ error: 'Inverter Size/Capacity is required in Section 2.' }, { status: 400 })
    if (!inverterType.trim()) return NextResponse.json({ error: 'Inverter Type is required in Section 2.' }, { status: 400 })
    if (!inverterPhase.trim()) return NextResponse.json({ error: 'Inverter Phase is required in Section 2.' }, { status: 400 })
    if (!inverterCategory.trim()) return NextResponse.json({ error: 'Inverter Category is required in Section 2.' }, { status: 400 })
    if (!inverterIngressProtection.trim()) return NextResponse.json({ error: 'Inverter Ingress Protection rating is required in Section 2.' }, { status: 400 })
    if (noOfInverters <= 0) return NextResponse.json({ error: 'At least one inverter is required in Section 2.' }, { status: 400 })
    if (inverterSerials.length === 0 || inverterSerials.slice(0, noOfInverters).some((s: string) => !s || !s.trim())) {
      return NextResponse.json({ error: 'All Inverter Unit Serial numbers must be provided in Section 2.' }, { status: 400 })
    }
    if (inverterWarrantyEnds.length === 0 || inverterWarrantyEnds.length < noOfInverters) {
      return NextResponse.json({ error: 'All Inverter Unit Warranty Expiry Dates must be provided in Section 2.' }, { status: 400 })
    }
    if (isPromo) {
      if (!inverterUsername) return NextResponse.json({ error: 'Inverter User Name is required for Monitoring Promo.' }, { status: 400 })
      if (!inverterPassword) return NextResponse.json({ error: 'Inverter Password is required for Monitoring Promo.' }, { status: 400 })
    }
    if (!isPromo) {
      if (!panelBrand.trim()) return NextResponse.json({ error: 'Solar PV Panel Brand is required in Section 3.' }, { status: 400 })
      if (!panelTechnology.trim()) return NextResponse.json({ error: 'Solar PV Panel Technology is required in Section 3.' }, { status: 400 })
      if (!panelType.trim()) return NextResponse.json({ error: 'Solar PV Panel Type is required in Section 3.' }, { status: 400 })
      if (panelWattage <= 0) return NextResponse.json({ error: 'Valid Solar Panel Wattage is required in Section 3.' }, { status: 400 })
      if (noOfPanels <= 0) return NextResponse.json({ error: 'Valid Number of Solar Panels is required in Section 3.' }, { status: 400 })
      if (!panelWarrantyEnd) {
        return NextResponse.json({ error: 'Valid Solar Panel Warranty Expiry Date is required in Section 3.' }, { status: 400 })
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
        return NextResponse.json({ error: 'Battery Brand is required in Section 4 when number of batteries is greater than 0.' }, { status: 400 })
      }
      if (batterySerials.length === 0 || batterySerials.slice(0, noOfBatteries).some((s: string) => !s || !s.trim())) {
        return NextResponse.json({ error: 'All Battery Unit Serial numbers must be provided in Section 4.' }, { status: 400 })
      }
      if (batteryWarrantyEnds.length === 0 || batteryWarrantyEnds.length < noOfBatteries) {
        return NextResponse.json({ error: 'All Battery Unit Warranty Expiry Dates must be provided in Section 4.' }, { status: 400 })
      }
      if (!batteryIngressProtection.trim()) {
        return NextResponse.json({ error: 'Battery Ingress Protection rating is required in Section 3.' }, { status: 400 })
      }
    }

    // Mounting Structure, Protection & Installation Details
    const structureType = (formData.get('structureType') as string) || ''
    const structureMaterial = (formData.get('structureMaterial') as string) || ''
    const ingressProtection = (formData.get('ingressProtection') as string) || ''
    const breakerName = (formData.get('breakerName') as string) || ''
    const earthing = (formData.get('earthing') as string) || ''
    const lightningArrestor = (formData.get('lightningArrestor') as string) || ''
    const energyAnalyzer = (formData.get('energyAnalyzer') as string) || ''
    const systemInstallationDate = parseDateSafe(formData.get('systemInstallationDate') as string)

    if (!isPromo) {
      if (!structureType.trim()) return NextResponse.json({ error: 'Structure Type is required in Section 5.' }, { status: 400 })
      if (!structureMaterial.trim()) return NextResponse.json({ error: 'Structure Material is required in Section 5.' }, { status: 400 })
      if (!breakerName.trim()) return NextResponse.json({ error: 'Breaker & Switchgear Specification is required in Section 2 (Inverter Specs).' }, { status: 400 })
      if (!earthing.trim()) return NextResponse.json({ error: 'Earthing Protection Type is required in Section 5.' }, { status: 400 })
      if (!systemInstallationDate) {
        return NextResponse.json({ error: 'Valid System Installation Date is required in Section 5.' }, { status: 400 })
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
      if (!inverterStatus.trim()) return NextResponse.json({ error: 'Inverter Operating Condition is required in Part 3 Checklist.' }, { status: 400 })
      if (!panelStatus.trim()) return NextResponse.json({ error: 'Solar PV Panels Status is required in Part 3 Checklist.' }, { status: 400 })
      if (!isGridTied && !batteryStatus.trim()) return NextResponse.json({ error: 'Battery Storage Health Status is required in Part 3 Checklist.' }, { status: 400 })
      if (!structureStatus.trim()) return NextResponse.json({ error: 'Mounting Structure Status is required in Part 3 Checklist.' }, { status: 400 })
      if (!cableStatus.trim()) return NextResponse.json({ error: 'Cabling & Conduits Status is required in Part 3 Checklist.' }, { status: 400 })
      if (!earthingStatus.trim()) return NextResponse.json({ error: 'Earthing & Protection Status is required in Part 3 Checklist.' }, { status: 400 })
      if (!breakerStatus.trim()) return NextResponse.json({ error: 'Breakers & Switchgear Status is required in Part 3 Checklist.' }, { status: 400 })
    }

    // Safety Parameters
    const earthingAcOhmsRaw = formData.get('earthingAcOhms') as string
    const earthingDcOhmsRaw = formData.get('earthingDcOhms') as string
    if (!isPromo && (earthingAcOhmsRaw === null || earthingAcOhmsRaw === undefined || earthingAcOhmsRaw.trim() === '' || isNaN(Number(earthingAcOhmsRaw)) || Number(earthingAcOhmsRaw) < 0)) {
      return NextResponse.json({ error: 'Valid AC Earthing Resistance (Ω) is required in Part 3.' }, { status: 400 })
    }
    if (!isPromo && (earthingDcOhmsRaw === null || earthingDcOhmsRaw === undefined || earthingDcOhmsRaw.trim() === '' || isNaN(Number(earthingDcOhmsRaw)) || Number(earthingDcOhmsRaw) < 0)) {
      return NextResponse.json({ error: 'Valid DC Earthing Resistance (Ω) is required in Part 3.' }, { status: 400 })
    }
    const earthingAcOhms = earthingAcOhmsRaw && !isNaN(Number(earthingAcOhmsRaw)) ? Number(earthingAcOhmsRaw) : 0
    const earthingDcOhms = earthingDcOhmsRaw && !isNaN(Number(earthingDcOhmsRaw)) ? Number(earthingDcOhmsRaw) : 0

    const earthingLastCheck = parseDateSafe(formData.get('earthingLastCheck') as string)
    if (!isPromo && !earthingLastCheck) return NextResponse.json({ error: 'Valid Earthing Inspection Date is required in Part 3.' }, { status: 400 })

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
      console.error('Failed to log SystemAudit history record in API route:', auditErr)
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

    return NextResponse.json({ success: true, nextAuditDate })
  } catch (error: any) {
    console.error('API submit audit error:', error)
    return NextResponse.json({ error: 'Failed to submit technical audit. Please verify input data and try again.' }, { status: 500 })
  }
}
