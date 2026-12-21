import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import { hasSolarSystemDetails } from '@/lib/solar-system-details'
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

    // Utility & Meter Connection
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

    const completePromoSpecs = formData.get('completePromoSpecs') === 'true'
    if (completePromoSpecs) {
      const existingCustomer = await prisma.customer.findUnique({
        where: { id: customerId },
        select: { status: true, customerCode: true, fullName: true }
      })

      const updatedCustomer = await prisma.customer.update({
        where: { id: customerId },
        data: { status: 'PENDING_ACTIVATION' }
      })

      await prisma.customerHistory.create({
        data: {
          customerId,
          customerCode: updatedCustomer.customerCode || customerId,
          customerName: updatedCustomer.fullName || 'Customer',
          actionType: 'STATUS_CHANGE',
          oldStatus: (existingCustomer?.status as any) || null,
          newStatus: 'PENDING_ACTIVATION',
          notes: 'Completed Inverter Specs for Monitoring Promo (System Audit skipped per promo policy). Routed to O&M Manager for activation.',
          performedBy: (formData.get('installerName') as string) || 'Installer Team'
        }
      })
    }

    revalidatePath('/dashboard/installer/jobs')
    revalidatePath('/dashboard/sales/pending')
    revalidatePath(`/dashboard/customers/${customerId}`)
    revalidatePath('/dashboard/customers')

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('API save specs error:', error)
    return NextResponse.json({ error: 'Failed to save hardware specs. Please try again.' }, { status: 500 })
  }
}
