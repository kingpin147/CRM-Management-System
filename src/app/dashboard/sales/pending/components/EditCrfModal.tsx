'use client'

import * as React from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { AutoSuggestInput } from '@/components/ui/auto-suggest-input'
import {
  SYSTEM_SIZES,
  MONITORING_PROMO_SIZES,
  INVERTER_SIZES,
  INVERTER_BRANDS,
  PANEL_BRANDS,
  BATTERY_BRANDS,
  DISCO_LIST,
  STRUCTURE_TYPES,
  STRUCTURE_MATERIALS,
  IP_LIST,
  PV_DG_CONTROLLER_BRANDS,
  ENERGY_ANALYZER_BRANDS,
  DATALOGGER_BRANDS,
  DATALOGGER_ECOSYSTEM_MAP,
} from '@/lib/solar-constants'
import { CITIES_LIST, getAreasForCity, getSubAreasForArea } from '@/lib/pakistan-cities-areas'
import { cn } from '@/lib/utils'
import { CheckCircle2, Edit3, Loader2, Save, FileText, User, Zap, Wrench, ShieldCheck, Sun, Battery, HardHat, Gift, ExternalLink, ZoomIn } from 'lucide-react'
import { calculatePackageBreakdown, getEligibleFreeMonths, calculateBillingDurationMonths, isCustomCapacityTier, isMonitoringPromo, MONITORING_PROMO_PACKAGE } from '@/lib/pricing'
import { SectionHeader } from '@/components/ui/section-header'
import { CameraPhotoCapture } from '@/components/ui/CameraPhotoCapture'

const PACKAGES = ['Basic', 'Moderate', 'Comprehensive', MONITORING_PROMO_PACKAGE]
const BILLING_TYPES = ['Monthly', 'Quarterly', 'Half Yearly', 'Yearly']
const MONITORING_TIMES = ['Hybrid', 'Grid Tied']
const AUDIT_STATUSES = ['Excellent', 'Good', 'Fair', 'Service Required', 'Replacement Required', 'None']

interface EditCrfModalProps {
  customer: any | null
  installers?: Array<{ id: string; fullName: string; role: string; email?: string }>
  isOpen: boolean
  onClose: () => void
  onSaveCrf: (formData: FormData) => Promise<void>
}

export function EditCrfModal({
  customer,
  installers = [],
  isOpen,
  onClose,
  onSaveCrf,
}: EditCrfModalProps) {
  const [isSaving, setIsSaving] = React.useState(false)
  const [saveMode, setSaveMode] = React.useState<'SAVE' | 'SAVE_AND_APPROVE'>('SAVE')
  const [previewDoc, setPreviewDoc] = React.useState<{ title: string; url: string } | null>(null)

  // Form State - Customer
  const [fullName, setFullName] = React.useState('')
  const [cnic, setCnic] = React.useState('')
  const [passportNumber, setPassportNumber] = React.useState('')
  const [ntnNumber, setNtnNumber] = React.useState('')
  const [contactNumber, setContactNumber] = React.useState('')
  const [pocNumber, setPocNumber] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [address, setAddress] = React.useState('')
  const [block, setBlock] = React.useState('')
  const [area, setArea] = React.useState('')
  const [subArea, setSubArea] = React.useState('')
  const [city, setCity] = React.useState('')
  const [coordinates, setCoordinates] = React.useState('')
  const [assignedInstallerId, setAssignedInstallerId] = React.useState('')

  // Package State
  const [systemSizeKw, setSystemSizeKw] = React.useState('1 - 5 kW')
  const [customSystemSize, setCustomSystemSize] = React.useState('')
  const [customPrice, setCustomPrice] = React.useState('')
  const [packageTier, setPackageTier] = React.useState('Basic')
  const [billingType, setBillingType] = React.useState('Monthly')
  const [monitoringTime, setMonitoringTime] = React.useState('Hybrid')
  const [freeMonths, setFreeMonths] = React.useState<number>(0)
  const [specialDiscount, setSpecialDiscount] = React.useState<number>(0)
  
  // Payment State
  const [paymentMode, setPaymentMode] = React.useState('')
  const [paymentAmount, setPaymentAmount] = React.useState('')
  const [paymentDescription, setPaymentDescription] = React.useState('')

  // Solar System Specifications
  const [disco, setDisco] = React.useState('')
  const [discoRefNo, setDiscoRefNo] = React.useState('')
  const [noOfMeters, setNoOfMeters] = React.useState<number>(1)
  const [discoRefNos, setDiscoRefNos] = React.useState<string[]>([''])

  const handleNoOfMetersChange = (count: number) => {
    const valid = Math.max(1, Math.min(10, count || 1))
    setNoOfMeters(valid)
    setDiscoRefNos((prev) => {
      const next = [...prev]
      while (next.length < valid) next.push('')
      return next.slice(0, valid)
    })
  }
  const [meterType, setMeterType] = React.useState('')
  const [meterPhase, setMeterPhase] = React.useState('')
  const [netMetering, setNetMetering] = React.useState('')
  const [zeroExportDevice, setZeroExportDevice] = React.useState('')
  const [pvDgController, setPvDgController] = React.useState('')
  const [pvDgControllerBrand, setPvDgControllerBrand] = React.useState('')

  const [inverterBrand, setInverterBrand] = React.useState('')
  const [customInverterBrand, setCustomInverterBrand] = React.useState('')
  const [inverterSize, setInverterSize] = React.useState('')
  const [inverterType, setInverterType] = React.useState('')
  const [inverterPhase, setInverterPhase] = React.useState('')
  const [inverterCategory, setInverterCategory] = React.useState('')
  const [noOfInverters, setNoOfInverters] = React.useState('')
  const [inverterSerial, setInverterSerial] = React.useState('')
  const [inverterWarrantyEnd, setInverterWarrantyEnd] = React.useState('')
  const [inverterUsername, setInverterUsername] = React.useState('')
  const [inverterPassword, setInverterPassword] = React.useState('')
  const [inverterInvoiceUrl, setInverterInvoiceUrl] = React.useState('')

  // Datalogger Specifications
  const [datalogger, setDatalogger] = React.useState('')
  const [dataloggerBrand, setDataloggerBrand] = React.useState('')
  const [monitoringEcosystem, setMonitoringEcosystem] = React.useState('')

  const handleDataloggerBrandChange = (brand: string) => {
    setDataloggerBrand(brand)
  }

  const handleInverterBrandChange = (brand: string) => {
    setInverterBrand(brand)
  }

  const [panelBrand, setPanelBrand] = React.useState('')
  const [panelType, setPanelType] = React.useState('')
  const [panelTechnology, setPanelTechnology] = React.useState('')
  const [panelWattage, setPanelWattage] = React.useState('')
  const [panelQuantity, setPanelQuantity] = React.useState('')
  const [panelWarrantyEnd, setPanelWarrantyEnd] = React.useState('')

  const [batteryBrand, setBatteryBrand] = React.useState('')
  const [customBatteryBrand, setCustomBatteryBrand] = React.useState('')
  const [batteryType, setBatteryType] = React.useState('')
  const [batteryCategory, setBatteryCategory] = React.useState('')
  const [batteryQty, setBatteryQty] = React.useState('')
  const [batterySerial, setBatterySerial] = React.useState('')
  const [batteryWarrantyEnd, setBatteryWarrantyEnd] = React.useState('')

  const [structureType, setStructureType] = React.useState('')
  const [structureMaterial, setStructureMaterial] = React.useState('')
  const [inverterIngressProtection, setInverterIngressProtection] = React.useState('')
  const [batteryIngressProtection, setBatteryIngressProtection] = React.useState('')
  const [ingressProtection, setIngressProtection] = React.useState('')
  const [breakerName, setBreakerName] = React.useState('')
  const [earthingType, setEarthingType] = React.useState('')
  const [lightningProtection, setLightningProtection] = React.useState('')
  const [lightningArrestor, setLightningArrestor] = React.useState('')
  const [energyAnalyzer, setEnergyAnalyzer] = React.useState('')
  const [systemInstallationDate, setSystemInstallationDate] = React.useState('')

  // 7-Point Audit Checklist & Safety
  const [inverterStatus, setInverterStatus] = React.useState('')
  const [panelStatus, setPanelStatus] = React.useState('')
  const [batteryStatus, setBatteryStatus] = React.useState('')
  const [structureStatus, setStructureStatus] = React.useState('')
  const [cableStatus, setCableStatus] = React.useState('')
  const [earthingStatus, setEarthingStatus] = React.useState('')
  const [breakerStatus, setBreakerStatus] = React.useState('')

  const [earthingAcOhms, setEarthingAcOhms] = React.useState('')
  const [earthingDcOhms, setEarthingDcOhms] = React.useState('')
  const [earthingLastCheck, setEarthingLastCheck] = React.useState('')
  const [installerName, setInstallerName] = React.useState('')
  const [installerCompany, setInstallerCompany] = React.useState('')

  const [inverterImageUrl, setInverterImageUrl] = React.useState('')
  const [panelImageUrl, setPanelImageUrl] = React.useState('')
  const [batteryImageUrl, setBatteryImageUrl] = React.useState('')

  // Dynamic pricing breakdown
  const isPromo = isMonitoringPromo(packageTier)
  const isCustomCapacity = !isPromo && isCustomCapacityTier(systemSizeKw)
  const breakdown = React.useMemo(() => {
    return calculatePackageBreakdown(systemSizeKw, packageTier, billingType, monitoringTime, customPrice, specialDiscount)
  }, [systemSizeKw, packageTier, billingType, monitoringTime, customPrice, specialDiscount])

  React.useEffect(() => {
    if (isPromo) {
      if (billingType !== 'Monthly' && billingType !== 'Yearly') setBillingType('Monthly')
      if (freeMonths !== 0) setFreeMonths(0)
      if (monitoringTime !== 'Monitoring Only') setMonitoringTime('Monitoring Only')
      const targetDiscount = billingType === 'Yearly' ? 50 : 0
      if (specialDiscount !== targetDiscount) setSpecialDiscount(targetDiscount)
      if (!MONITORING_PROMO_SIZES.includes(systemSizeKw)) setSystemSizeKw('1 - 5 kW')
    } else if (monitoringTime === 'Monitoring Only') {
      setMonitoringTime('Hybrid')
    }
  }, [isPromo, billingType, freeMonths, monitoringTime, specialDiscount, systemSizeKw])

  // Do NOT overwrite paymentAmount when breakdown changes; preserve the user's entered amount (including 0)

  // Populate form state whenever selected customer changes
  React.useEffect(() => {
    if (customer) {
      setFullName(customer.fullName || '')
      setCnic(customer.cnic || '')
      setPassportNumber((customer as any).passportNumber || '')
      setNtnNumber((customer as any).ntnNumber || '')
      setContactNumber(customer.contactNumber || '')
      setPocNumber((customer as any).pocNumber || '')
      setEmail(customer.email || '')
      setAddress(customer.address || '')
      setBlock(customer.block || '')
      setArea(customer.area || '')
      setSubArea(customer.subArea || '')
      setCity(customer.city || '')
      setCoordinates(customer.coordinates || '')
      setAssignedInstallerId(customer.assignedInstallerId || '')

      if (customer.packagePlan) {
        const rawSize = customer.packagePlan.systemSizeKw || '1 - 5 kW'
        const isCustom = isCustomCapacityTier(rawSize)
        if (isCustom) {
          setSystemSizeKw('31 kW & Above')
          setCustomSystemSize(rawSize)
          setCustomPrice(customer.packagePlan.monthlyBasePrice ? String(customer.packagePlan.monthlyBasePrice) : '')
        } else {
          setSystemSizeKw(rawSize)
          setCustomSystemSize('')
          setCustomPrice('')
        }
        setPackageTier(customer.packagePlan.packageTier || 'Basic')
        setBillingType(customer.packagePlan.billingType || 'Monthly')
        setMonitoringTime(customer.packagePlan.monitoringTime || 'Hybrid')
        setFreeMonths((customer.packagePlan as any).freeMonths || 0)
        setSpecialDiscount(Number((customer.packagePlan as any).appliedDiscount) || 0)
      } else {
        setSpecialDiscount(0)
      }

      if (customer.solarSystem) {
        const s = customer.solarSystem
        setDisco(s.disco || '')
        setDiscoRefNo(s.discoRefNo || '')
        const existingRefs: string[] = Array.isArray(s.discoRefNos) && s.discoRefNos.length > 0
          ? s.discoRefNos
          : (s.discoRefNo ? [s.discoRefNo] : [''])
        const metersCount = Math.max(1, Number(s.noOfMeters) || existingRefs.length || 1)
        const paddedRefs = [...existingRefs]
        while (paddedRefs.length < metersCount) paddedRefs.push('')
        setNoOfMeters(metersCount)
        setDiscoRefNos(paddedRefs.slice(0, metersCount))
        setMeterType(s.meterType || '')
        setMeterPhase(s.meterPhase || '')
        setNetMetering(s.netMetering || '')
        setZeroExportDevice(s.zeroExportDevice == null ? '' : s.zeroExportDevice ? 'Yes' : 'No')
        setPvDgController(s.pvDgController || '')
        setPvDgControllerBrand(s.pvDgControllerBrand || '')

        setInverterBrand(s.inverterBrand || '')
        setInverterSize(s.inverterSize || '')
        setInverterType(s.inverterType || '')
        setInverterPhase(s.inverterPhase || '')
        setInverterCategory(s.inverterCategory || '')
        setNoOfInverters(s.noOfInverters != null && s.noOfInverters > 0 ? String(s.noOfInverters) : '')
        setInverterSerial(s.inverterSerials?.[0] || s.inverterSerial || '')
        setInverterUsername(s.inverterUsername || '')
        setInverterPassword(s.inverterPassword || '')
        setInverterInvoiceUrl(s.inverterInvoiceUrl || '')

        // Inverter Brand
        const isCustomInv = Boolean(s.inverterBrand && !INVERTER_BRANDS.includes(s.inverterBrand))
        setInverterBrand(isCustomInv ? 'Other' : (s.inverterBrand || ''))
        setCustomInverterBrand(isCustomInv ? s.inverterBrand : '')

        // Datalogger
        setDatalogger(s.datalogger || '')
        setDataloggerBrand(s.dataloggerBrand || '')
        setMonitoringEcosystem(s.monitoringEcosystem || '')

        if (s.inverterWarrantyEnds?.[0]) {
          setInverterWarrantyEnd(new Date(s.inverterWarrantyEnds[0]).toISOString().split('T')[0])
        } else if (s.inverterWarrantyEnd) {
          setInverterWarrantyEnd(new Date(s.inverterWarrantyEnd).toISOString().split('T')[0])
        } else {
          setInverterWarrantyEnd('')
        }

        setPanelBrand(s.panelBrand || '')
        setPanelType(s.panelType || '')
        setPanelTechnology(s.panelTechnology || '')
        setPanelWattage(s.panelWattage != null && s.panelWattage > 0 ? String(s.panelWattage) : '')
        const pQty = s.noOfPanels !== undefined ? s.noOfPanels : s.panelQuantity
        setPanelQuantity(pQty !== undefined && pQty !== null && pQty > 0 ? String(pQty) : '')
        setPanelWarrantyEnd(s.panelWarrantyEnd ? new Date(s.panelWarrantyEnd).toISOString().split('T')[0] : '')

        const isCustomBat = Boolean(s.batteryBrand && !BATTERY_BRANDS.includes(s.batteryBrand))
        setBatteryBrand(isCustomBat ? 'Other' : (s.batteryBrand || ''))
        setCustomBatteryBrand(isCustomBat ? s.batteryBrand : '')
        setBatteryType(s.batteryType || '')
        setBatteryCategory(s.batteryCategory || '')
        const bQty = s.noOfBatteries !== undefined ? s.noOfBatteries : s.batteryQty
        setBatteryQty(bQty !== undefined && bQty !== null && bQty > 0 ? String(bQty) : '')
        setBatterySerial(s.batterySerials?.[0] || s.batterySerial || '')
        if (s.batteryWarrantyEnds?.[0]) {
          setBatteryWarrantyEnd(new Date(s.batteryWarrantyEnds[0]).toISOString().split('T')[0])
        } else if (s.batteryWarrantyEnd) {
          setBatteryWarrantyEnd(new Date(s.batteryWarrantyEnd).toISOString().split('T')[0])
        } else {
          setBatteryWarrantyEnd('')
        }

        setStructureType(s.structureType || '')
        setStructureMaterial(s.structureMaterial || '')
        setInverterIngressProtection((s as any).inverterIngressProtection || s.ingressProtection || '')
        setBatteryIngressProtection((s as any).batteryIngressProtection || '')
        setIngressProtection((s as any).inverterIngressProtection || s.ingressProtection || '')
        setBreakerName(s.breakerName || '')
        setEarthingType(s.earthing || '')
        setLightningProtection(s.lightningProtection == null ? '' : s.lightningProtection ? 'Yes' : 'No')
        setLightningArrestor(s.lightningArrestor || (s.lightningProtection === true || s.lightningProtection === 'Yes' ? 'Installed' : ''))
        setEnergyAnalyzer(s.energyAnalyzer || '')
        setSystemInstallationDate(s.systemInstallationDate ? new Date(s.systemInstallationDate).toISOString().split('T')[0] : '')

        setInverterStatus(s.inverterStatus || '')
        setPanelStatus(s.panelStatus || '')
        setBatteryStatus(s.batteryStatus || '')
        setStructureStatus(s.structureStatus || '')
        setCableStatus(s.cableStatus || '')
        setEarthingStatus(s.earthingStatus || '')
        setBreakerStatus(s.breakerStatus || '')

        setEarthingAcOhms(s.earthingAcOhms !== undefined && s.earthingAcOhms !== null ? String(s.earthingAcOhms) : '')
        setEarthingDcOhms(s.earthingDcOhms !== undefined && s.earthingDcOhms !== null ? String(s.earthingDcOhms) : '')
        setEarthingLastCheck(s.earthingLastCheck ? new Date(s.earthingLastCheck).toISOString().split('T')[0] : '')
        setInstallerName(s.installerName || '')
        setInstallerCompany(s.installerCompany || '')

        setInverterImageUrl(s.inverterImages?.[0] || s.inverterPhoto || '')
        setPanelImageUrl(s.panelImages?.[0] || s.panelPhoto || '')
        setBatteryImageUrl(s.batteryImages?.[0] || s.batteryPhoto || '')
      }

      if ((customer as any).transactions && (customer as any).transactions.length > 0) {
        const tx = (customer as any).transactions[0]
        setPaymentAmount(tx.amount != null ? String(tx.amount) : '0')
        if (tx.paymentMethod) {
          const parts = tx.paymentMethod.split(' | ')
          setPaymentMode(parts[0] || 'None')
          setPaymentDescription(parts.slice(1).join(' | ') || '')
        } else {
          setPaymentMode('None')
          setPaymentDescription('')
        }
      } else {
        setPaymentAmount('0')
        setPaymentMode('None')
        setPaymentDescription('')
      }
    }
  }, [customer])

  if (!customer) return null

  const isStage1 = customer.status === 'SIGNUP_GENERATED'
  const isStage2 = customer.status === 'PENDING_PAYMENT_VERIFICATION'
  const isStage3 = customer.status === 'PENDING_ACTIVATION'

  const approvalButtonLabel = isStage1 
    ? 'Save & Approve (Sales Manager)' 
    : isStage2 
    ? 'Save & Verify Payment' 
    : 'Save & Approve (O&M Manager)'

  // Resolved display name for the assigned installer
  const matchedInstaller = installers.find(i => i.id === assignedInstallerId)
  const resolvedInstallerName = matchedInstaller?.fullName 
    || customer.assignedInstaller?.fullName 
    || customer.solarSystem?.installerName 
    || installerName 
    || ''

  const handleSubmit = async (shouldAdvance: boolean) => {
    // Only in Stage 1 / Stage 2 do we mandate selecting a technician if advancing
    if (shouldAdvance && (isStage1 || isStage2) && !assignedInstallerId && !resolvedInstallerName) {
      alert('Please assign an Installer / Field Specialist before approving the job so it will appear in their account.')
      return
    }

    setIsSaving(true)
    setSaveMode(shouldAdvance ? 'SAVE_AND_APPROVE' : 'SAVE')
    try {
      const selectedInstallerName = resolvedInstallerName || (matchedInstaller ? matchedInstaller.fullName : '')

      const formData = new FormData()
      formData.append('customerId', customer.id)
      formData.append('currentStatus', customer.status)
      formData.append('shouldAdvance', shouldAdvance ? 'true' : 'false')

      formData.append('fullName', fullName)
      formData.append('cnic', cnic)
      formData.append('passportNumber', passportNumber)
      formData.append('ntnNumber', ntnNumber)
      formData.append('contactNumber', contactNumber)
      formData.append('pocNumber', pocNumber)
      formData.append('email', email)
      formData.append('address', address)
      formData.append('block', block)
      formData.append('area', area)
      formData.append('subArea', subArea)
      formData.append('city', city)
      formData.append('coordinates', coordinates)
      formData.append('assignedInstallerId', assignedInstallerId)
      formData.append('installerName', selectedInstallerName)

      const finalSystemSize = (isCustomCapacity && customSystemSize.trim())
        ? (customSystemSize.trim().toLowerCase().includes('kw') ? customSystemSize.trim() : `${customSystemSize.trim()} kW`)
        : systemSizeKw
      formData.append('systemSizeKw', finalSystemSize)
      formData.append('customSystemSize', finalSystemSize)
      formData.append('packageTier', packageTier)
      formData.append('billingType', billingType)
      formData.append('monitoringTime', monitoringTime)
      formData.append('freeMonths', String(freeMonths))

      // Calculated pricing fields
      formData.append('monthlyBasePrice', String(breakdown.priceAfterDiscount))
      formData.append('appliedDiscount', String(breakdown.discountPct))
      formData.append('salesTaxAmount', String(breakdown.salesTax))
      formData.append('totalAmount', String(breakdown.grandTotal))

      formData.append('paymentMode', paymentMode)
      formData.append('paymentAmount', paymentAmount)
      formData.append('paymentDescription', paymentDescription)

      // Utility & DISCO specs
      formData.append('disco', disco)
      const cleanDiscoRefs = discoRefNos.slice(0, noOfMeters).map((v) => v.trim()).filter(Boolean)
    formData.append('noOfMeters', String(noOfMeters))
    formData.append('discoRefNos', JSON.stringify(cleanDiscoRefs))
    formData.append('discoRefNo', cleanDiscoRefs[0] || discoRefNo)
      formData.append('meterType', meterType)
      formData.append('meterPhase', meterPhase)
      formData.append('netMetering', netMetering)
      formData.append('zeroExportDevice', zeroExportDevice)

      // Inverter & Controllers specs
      formData.append('pvDgController', pvDgController)
      formData.append('pvDgControllerBrand', pvDgControllerBrand)
      formData.append('datalogger', datalogger)
      formData.append('dataloggerBrand', dataloggerBrand)
      formData.append('monitoringEcosystem', monitoringEcosystem)

      const effectiveInverterBrand = inverterBrand === 'Other' && customInverterBrand.trim()
        ? customInverterBrand.trim()
        : inverterBrand
      formData.append('inverterBrand', effectiveInverterBrand)
      formData.append('inverterSize', inverterSize)
      formData.append('inverterType', inverterType)
      formData.append('inverterPhase', inverterPhase)
      formData.append('inverterCategory', inverterCategory)
      formData.append('noOfInverters', noOfInverters)
      formData.append('inverterSerial', inverterSerial)
      formData.append('inverterWarrantyEnd', inverterWarrantyEnd)
      formData.append('inverterUsername', inverterUsername)
      formData.append('inverterPassword', inverterPassword)
      formData.append('inverterInvoiceUrl', inverterInvoiceUrl)

      // Panel specs
      formData.append('panelBrand', panelBrand)
      formData.append('panelType', panelType)
      formData.append('panelTechnology', panelTechnology)
      formData.append('panelWattage', panelWattage)
      formData.append('panelQuantity', panelQuantity)
      formData.append('panelWarrantyEnd', panelWarrantyEnd)

      // Battery specs
      const effectiveBatteryBrand = batteryBrand === 'Other' && customBatteryBrand.trim()
        ? customBatteryBrand.trim()
        : batteryBrand
      formData.append('batteryBrand', effectiveBatteryBrand)
      formData.append('batteryType', batteryType)
      formData.append('batteryCategory', batteryCategory)
      formData.append('batteryIngressProtection', batteryIngressProtection)
      formData.append('batteryQty', batteryQty)
      formData.append('batterySerial', batterySerial)
      formData.append('batteryWarrantyEnd', batteryWarrantyEnd)

      // Structure & Protection specs
      formData.append('structureType', structureType)
      formData.append('structureMaterial', structureMaterial)
      formData.append('inverterIngressProtection', inverterIngressProtection)
      formData.append('ingressProtection', inverterIngressProtection)
      formData.append('breakerName', breakerName)
      formData.append('earthingType', earthingType)
      formData.append('lightningProtection', lightningProtection)
      formData.append('lightningArrestor', lightningArrestor)
      formData.append('energyAnalyzer', energyAnalyzer)
      formData.append('systemInstallationDate', systemInstallationDate)

      // 7-Point Audit Checklist
      formData.append('inverterStatus', inverterStatus)
      formData.append('panelStatus', panelStatus)
      formData.append('batteryStatus', batteryStatus)
      formData.append('structureStatus', structureStatus)
      formData.append('cableStatus', cableStatus)
      formData.append('earthingStatus', earthingStatus)
      formData.append('breakerStatus', breakerStatus)

      formData.append('earthingAcOhms', earthingAcOhms)
      formData.append('earthingDcOhms', earthingDcOhms)
      formData.append('earthingLastCheck', earthingLastCheck)
      formData.append('installerCompany', installerCompany)

      formData.append('inverterImages', JSON.stringify(inverterImageUrl ? [inverterImageUrl] : []))
      formData.append('panelImages', JSON.stringify(panelImageUrl ? [panelImageUrl] : []))
      formData.append('panelImageUrls', JSON.stringify(panelImageUrl ? [panelImageUrl] : []))
      formData.append('batteryImages', JSON.stringify(batteryImageUrl ? [batteryImageUrl] : []))
      formData.append('inverterInvoiceUrl', inverterInvoiceUrl || '')

      await onSaveCrf(formData)
      onClose()
    } finally {
      setIsSaving(false)
    }
  }

  async function uploadEquipmentPhoto(file: File, folder: string): Promise<string | null> {
    const data = new FormData()
    data.append('file', file)
    data.append('folder', folder)
    const res = await fetch('/api/upload/r2', { method: 'POST', body: data })
    if (!res.ok) throw new Error('Upload failed')
    const result = await res.json()
    return result.url
  }

  return (
    <>
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-full sm:max-w-4xl md:max-w-5xl lg:max-w-6xl xl:max-w-7xl max-h-[92vh] overflow-y-auto p-6 bg-white border-line shadow-2xl rounded-2xl">
        <DialogHeader className="border-b border-line pb-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="space-y-1">
              <DialogTitle className="text-xl font-bold font-display text-[#002868] flex items-center gap-2">
                <FileText className="h-5 w-5 text-amber-600" />
                Check &amp; Edit CRF Details
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Review and verify customer profile, package billing, solar system hardware, and audit specifications.
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-mono text-xs bg-slate-100 text-slate-800 border-slate-300">
                CRF #: {customer.crfNumber || customer.customerCode}
              </Badge>
              <Badge className={
                isStage1 ? 'bg-amber-600 text-white font-bold' : isStage2 ? 'bg-blue-600 text-white font-bold' : 'bg-[#002868] text-white font-bold'
              }>
                {isStage1 ? 'Stage 1: Pending Sales' : isStage2 ? 'Stage 2: Pending Payment' : 'Stage 3: Pending O&M'}
              </Badge>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Section 1: Customer Personal & Contact Details */}
          <div className="space-y-3">
            <SectionHeader>
              1. Customer Personal &amp; Address Details
            </SectionHeader>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">Full Name *</Label>
                <Input 
                  value={fullName} 
                  onChange={(e) => setFullName(e.target.value)} 
                  className="h-9 text-xs font-medium"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">CNIC # *</Label>
                <Input 
                  value={cnic} 
                  onChange={(e) => setCnic(e.target.value)} 
                  className="h-9 text-xs font-mono"
                  placeholder="35202-1234567-1"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">Passport #</Label>
                <Input 
                  value={passportNumber} 
                  onChange={(e) => setPassportNumber(e.target.value)} 
                  className="h-9 text-xs font-mono"
                  placeholder="Optional Passport #"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">NTN Number</Label>
                <Input 
                  value={ntnNumber} 
                  onChange={(e) => setNtnNumber(e.target.value)} 
                  className="h-9 text-xs font-mono"
                  placeholder="Optional NTN #"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">Primary Contact *</Label>
                <Input 
                  value={contactNumber} 
                  onChange={(e) => setContactNumber(e.target.value)} 
                  className="h-9 text-xs font-mono"
                  placeholder="03001234567"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">POC / Alternate Contact</Label>
                <Input 
                  value={pocNumber} 
                  onChange={(e) => setPocNumber(e.target.value)} 
                  className="h-9 text-xs font-mono"
                  placeholder="Optional alternate"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs font-semibold text-slate-700">Email Address</Label>
                <Input 
                  type="email"
                  value={email} 
                  onChange={(e) => setEmail(e.target.value)} 
                  className="h-9 text-xs"
                  placeholder="name@example.com"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">City *</Label>
                <AutoSuggestInput 
                  value={city} 
                  onChange={setCity} 
                  options={CITIES_LIST}
                  placeholder="Select city..."
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs font-semibold text-slate-700">Area / Society</Label>
                <AutoSuggestInput 
                  value={area} 
                  onChange={setArea} 
                  options={getAreasForCity(city)}
                  placeholder="Select or type area/society (e.g. DHA, State Life, Cantt...)..."
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs font-semibold text-slate-700">Sub Area / Phase / Sector</Label>
                <AutoSuggestInput 
                  value={subArea} 
                  onChange={setSubArea} 
                  options={getSubAreasForArea(area)}
                  placeholder={
                    getSubAreasForArea(area).length > 0
                      ? `Select or type sub area (${getSubAreasForArea(area).length} available)...`
                      : "e.g. Phase - 1, Phase - 2..."
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">Block / Sector</Label>
                <Input 
                  value={block} 
                  onChange={(e) => setBlock(e.target.value)} 
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs font-semibold text-slate-700">Full Installation Address</Label>
                <Input 
                  value={address} 
                  onChange={(e) => setAddress(e.target.value)} 
                  className="h-9 text-xs"
                />
              </div>
            </div>

            {/* Identity & Verification Documents (CNIC Front / Back / NTN) for Manager Cross-Check */}
            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-[#0F2942] uppercase tracking-wider">
                  Identity &amp; Verification Documents (Cross-Check)
                </Label>
                <span className="text-[11px] text-slate-500">
                  Click any document to enlarge
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { title: 'CNIC Front', url: customer?.cnicFrontUrl },
                  { title: 'CNIC Back', url: customer?.cnicBackUrl },
                  { title: 'NTN Document', url: customer?.ntnDocUrl },
                ].map((doc) => (
                  <div
                    key={doc.title}
                    className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-700">{doc.title}</span>
                      {doc.url ? (
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-medium text-[#0F2942] hover:underline inline-flex items-center gap-1"
                        >
                          Open <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-[11px] text-slate-400">Not uploaded</span>
                      )}
                    </div>
                    {doc.url ? (
                      <button
                        type="button"
                        onClick={() => setPreviewDoc({ title: doc.title, url: doc.url })}
                        className="relative group w-full h-28 rounded-md overflow-hidden border border-slate-200 bg-white cursor-pointer"
                      >
                        <img
                          src={doc.url}
                          alt={doc.title}
                          className="w-full h-full object-contain"
                        />
                        <div className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/20 transition-colors flex items-center justify-center">
                          <span className="opacity-0 group-hover:opacity-100 bg-white/95 text-[#0F2942] text-[11px] font-semibold px-2 py-1 rounded-md shadow-xs inline-flex items-center gap-1">
                            <ZoomIn className="h-3 w-3" /> Zoom
                          </span>
                        </div>
                      </button>
                    ) : (
                      <div className="w-full h-28 rounded-md border border-dashed border-slate-200 bg-white/70 flex items-center justify-center text-[11px] text-slate-400">
                        No {doc.title} attached
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Section 2: Package Pricing & Payment Setup */}
          <div className="space-y-3">
            <SectionHeader>
              2. Package Selection &amp; Billing Calculation
            </SectionHeader>
            <div className={`grid grid-cols-1 sm:grid-cols-2 ${isCustomCapacity ? 'md:grid-cols-3 lg:grid-cols-6' : 'md:grid-cols-4'} gap-3`}>
              {!isPromo && (
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">System Capacity</Label>
                <Select value={systemSizeKw} onValueChange={(val) => {
                  setSystemSizeKw(val || '1 - 5 kW')
                  if (!isCustomCapacityTier(val)) {
                    setCustomSystemSize('')
                    setCustomPrice('')
                  }
                }}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SYSTEM_SIZES.map((s) => (
                      <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              )}

              {isCustomCapacity && (
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-[#002868]">System Size *</Label>
                  <Input
                    placeholder="e.g. 35 kW"
                    value={customSystemSize}
                    onChange={(e) => setCustomSystemSize(e.target.value)}
                    className="h-9 text-xs border-amber-300 font-medium bg-amber-50/30"
                  />
                </div>
              )}

              {isCustomCapacity && (
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-[#002868]">Price/ Amount (without Tax) *</Label>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="e.g. 15000"
                    value={customPrice}
                    onChange={(e) => setCustomPrice(e.target.value)}
                    className="h-9 text-xs font-mono font-bold text-amber-900 border-amber-300 bg-amber-50/30"
                  />
                </div>
              )}

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">Package Tier</Label>
                <Select value={packageTier} onValueChange={(val) => setPackageTier(val || 'Basic')}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PACKAGES.map((p) => (
                      <SelectItem key={p} value={p} className="text-xs">{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {isPromo && (
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">System Size</Label>
                  <Select value={systemSizeKw} onValueChange={(val) => setSystemSizeKw(val || '1 - 5 kW')}>
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MONITORING_PROMO_SIZES.map((s) => (
                        <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">Billing Cycle</Label>
                <Select value={billingType} onValueChange={(val) => setBillingType(val || 'Monthly')}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(isPromo ? ['Monthly', 'Yearly'] : BILLING_TYPES).map((b) => (
                      <SelectItem key={b} value={b} className="text-xs">
                        {isPromo && b === 'Yearly' ? 'Yearly (50% Off)' : b}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {!isPromo && (
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">Monitoring Window</Label>
                <Select value={monitoringTime} onValueChange={(val) => setMonitoringTime(val || 'Hybrid')}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MONITORING_TIMES.map((m) => (
                      <SelectItem key={m} value={m} className="text-xs">{m}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              )}
            </div>

            {/* Promotional Free Months Checkpoint */}
            {getEligibleFreeMonths(billingType, packageTier) > 0 && (
              <div className="bg-gradient-to-r from-orange-50/80 via-amber-50/60 to-emerald-50/60 border border-orange-200/90 rounded-xl p-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="flex items-center gap-2.5 cursor-pointer select-none text-xs font-semibold text-slate-800">
                    <input
                      type="checkbox"
                      checked={freeMonths > 0}
                      onChange={(e) => {
                        const isChecked = e.target.checked
                        const eligible = getEligibleFreeMonths(billingType, packageTier)
                        setFreeMonths(isChecked ? eligible : 0)
                      }}
                      className="h-4 w-4 rounded border-slate-300 text-[#F58220] focus:ring-[#F58220]"
                    />
                    <Gift className="w-3.5 h-3.5 text-[#F58220]" />
                    <span>
                      {getEligibleFreeMonths(billingType, packageTier) === 1 ? '1 Month Free Promotion' : '2 Months Free Promotion'}
                    </span>
                    <Badge className={freeMonths > 0 ? "bg-emerald-600 text-white text-[10px] font-bold px-1.5 py-0" : "bg-orange-100 text-orange-800 border-orange-200 text-[10px] font-semibold px-1.5 py-0"}>
                      {freeMonths > 0 ? 'Applied' : 'Available'}
                    </Badge>
                  </label>
                  <div className="text-xs text-slate-600 font-medium">
                    Effective Coverage: <strong>{calculateBillingDurationMonths(billingType, freeMonths)} Months</strong>
                  </div>
                </div>
              </div>
            )}

            {/* Pricing Summary Breakdown Card */}
            <div className="bg-slate-50/80 p-3.5 rounded-xl border border-slate-200 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#002868] uppercase tracking-wider">Package Pricing Breakdown</span>
                  <span className="text-[11px] text-slate-500 font-medium">
                    {systemSizeKw} • {packageTier} ({monitoringTime}) • {billingType}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-slate-500">Payable Status:</span>
                  <Badge 
                    variant="outline" 
                    className={
                      customer.status === 'SIGNUP_GENERATED' 
                        ? 'bg-amber-100 text-amber-950 border-amber-300 font-bold text-[11px]'
                        : customer.status === 'PENDING_PAYMENT_VERIFICATION'
                        ? 'bg-blue-100 text-blue-950 border-blue-300 font-bold text-[11px]'
                        : 'bg-emerald-100 text-emerald-950 border-emerald-300 font-bold text-[11px]'
                    }
                  >
                    {customer.status === 'SIGNUP_GENERATED' ? 'Pending Sales Review' : customer.status.replace(/_/g, ' ')}
                  </Badge>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 pt-0.5">
                <div className="bg-white/90 p-2 rounded-lg border border-slate-200 shadow-2xs">
                  <span className="text-[10px] text-slate-500 font-medium block">Base Monthly</span>
                  <span className="text-xs font-bold text-slate-900">PKR {breakdown.baseMonthlyRate.toLocaleString()}</span>
                </div>
                <div className="bg-white/90 p-2 rounded-lg border border-slate-200 shadow-2xs">
                  <span className="text-[10px] text-slate-500 font-medium block">Cycle &amp; Discount</span>
                  <span className="text-xs font-bold text-indigo-700">
                    {breakdown.months} Mo {breakdown.discountPct > 0 ? `(-${breakdown.discountPct}%)` : '(0%)'}
                  </span>
                </div>
                <div className="bg-white/90 p-2 rounded-lg border border-slate-200 shadow-2xs">
                  <span className="text-[10px] text-slate-500 font-medium block">After Discount</span>
                  <span className="text-xs font-bold text-slate-900">PKR {breakdown.priceAfterDiscount.toLocaleString()}</span>
                </div>
                <div className="bg-white/90 p-2 rounded-lg border border-slate-200 shadow-2xs">
                  <span className="text-[10px] text-slate-500 font-medium block">Sub. Tax (5%)</span>
                  <span className="text-xs font-bold text-slate-700">PKR {breakdown.subscriptionSalesTax.toLocaleString()}</span>
                </div>
                <div className="bg-white/90 p-2 rounded-lg border border-slate-200 shadow-2xs">
                  <span className="text-[10px] text-slate-500 font-medium block">On-Boarding Fee</span>
                  <span className={`text-xs font-bold ${breakdown.isOnboardingWaived ? 'text-emerald-600' : 'text-amber-700'}`}>
                    {breakdown.isOnboardingWaived ? 'Waived (0)' : `PKR ${breakdown.onboardingFee.toLocaleString()}`}
                  </span>
                </div>
                <div className="bg-white/90 p-2 rounded-lg border border-slate-200 shadow-2xs">
                  <span className="text-[10px] text-slate-500 font-medium block">On-Boarding Tax (5%)</span>
                  <span className="text-xs font-bold text-amber-700">
                    {breakdown.isOnboardingWaived ? '0' : `PKR ${breakdown.onboardingSalesTax.toLocaleString()}`}
                  </span>
                </div>
                <div className="bg-[#002868] text-white p-2 rounded-lg border border-[#002868] shadow-xs">
                  <span className="text-[10px] text-sky-200 font-medium block">Total Payable</span>
                  <span className="text-xs font-extrabold text-white">PKR {breakdown.grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                </div>
              </div>
            </div>

            {/* Payment Verification & Record Section */}
            <div className="bg-white/90 p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Payment Verification &amp; Record Details</h3>
                {specialDiscount > 0 && (
                  <Badge className="bg-indigo-100 text-indigo-900 border-indigo-200 text-[11px] font-bold">
                    {specialDiscount}% Discount Applied
                  </Badge>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Discount</Label>
                  <Select 
                    value={String(specialDiscount)} 
                    onValueChange={(val) => setSpecialDiscount(Number(val) || 0)}
                  >
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue placeholder="Select Discount..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0" className="text-xs">0% (None)</SelectItem>
                      <SelectItem value="10" className="text-xs">10% (VIP / Family &amp; Friends)</SelectItem>
                      <SelectItem value="25" className="text-xs">25% (VIP / Family &amp; Friends)</SelectItem>
                      <SelectItem value="50" className="text-xs">50% (VIP / Family &amp; Friends)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Amount (PKR)</Label>
                  <Input
                    type="number"
                    min={0}
                    step={0.01}
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="h-9 text-xs font-mono font-semibold"
                    placeholder="Enter amount"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Payment Mode</Label>
                  <Select
                    value={paymentMode}
                    onValueChange={(val) => {
                      const nextMode = val || ''
                      setPaymentMode(nextMode)
                      if (nextMode === 'None' || nextMode === 'Will Pay Later') {
                        setPaymentAmount('0')
                      }
                    }}
                  >
                    <SelectTrigger className="h-9 text-xs">
                      <SelectValue placeholder="Select Payment Mode..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="None">None</SelectItem>
                      <SelectItem value="Will Pay Later">Will Pay Later</SelectItem>
                      <SelectItem value="Cash">Cash</SelectItem>
                      <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                      <SelectItem value="Cheque">Cheque</SelectItem>
                      <SelectItem value="Credit Card">Credit Card</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Payment Description / Ref #</Label>
                  <Input 
                    value={paymentDescription} 
                    onChange={(e) => setPaymentDescription(e.target.value)} 
                    className="h-9 text-xs"
                    placeholder="Enter transaction ID, cheque number, or details"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Full Solar Hardware & Technical Specifications */}
          <div className="space-y-4">
            <SectionHeader>
              3. Solar Hardware &amp; Technical Specifications
            </SectionHeader>

            {/* 3.1 Utility Connection */}
            <div className="p-3.5 bg-slate-50/60 rounded-xl border border-slate-200 space-y-2.5">
              <div className="text-xs font-bold text-[#002868] uppercase tracking-wider">
                3.1 Utility Grid &amp; Meter Connection
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-3">
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs font-semibold text-slate-700">DISCO Utility</Label>
                  <AutoSuggestInput 
                    value={disco} 
                    onChange={setDisco} 
                    options={DISCO_LIST} 
                    placeholder="e.g. LESCO, FESCO"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Number of Meters</Label>
                  <Select value={String(noOfMeters)} onValueChange={(v) => handleNoOfMetersChange(Number(v) || 1)}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Meters..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1" className="text-xs">1 Meter</SelectItem>
                      <SelectItem value="2" className="text-xs">2 Meters</SelectItem>
                      <SelectItem value="3" className="text-xs">3 Meters</SelectItem>
                      <SelectItem value="4" className="text-xs">4 Meters</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {Array.from({ length: noOfMeters }).map((_, idx) => (
                  <div key={`crf-meter-${idx}`} className="space-y-1 sm:col-span-2">
                    <Label className="text-xs font-semibold text-slate-700">
                      {disco || 'LESCO'} Consumer ID {noOfMeters > 1 ? `#${idx + 1}` : '/ Ref #'}
                    </Label>
                    <Input
                      value={discoRefNos[idx] || ''}
                      onChange={(e) => {
                        const val = e.target.value
                        setDiscoRefNos((prev) => {
                          const next = [...prev]
                          next[idx] = val
                          return next
                        })
                        if (idx === 0) setDiscoRefNo(val)
                      }}
                      className="h-9 text-xs font-mono"
                      placeholder="e.g. 04 11223 3445500 U"
                    />
                  </div>
                ))}
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Meter Type</Label>
                  <Select value={meterType} onValueChange={(v) => setMeterType(v || '')}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select meter type..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Green Meter" className="text-xs">Green Meter</SelectItem>
                      <SelectItem value="Non Green" className="text-xs">Standard (Non Green)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Meter Phase</Label>
                  <Select value={meterPhase} onValueChange={(v) => setMeterPhase(v || '')}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select phase..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Three Phase" className="text-xs">Three Phase</SelectItem>
                      <SelectItem value="Single Phase" className="text-xs">Single Phase</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Net Metering / Billing *</Label>
                  <Select value={netMetering} onValueChange={(v) => setNetMetering(v || '')}>
                    <SelectTrigger className="h-9 text-xs font-semibold"><SelectValue placeholder="Select status..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Yes" className="text-xs font-semibold text-emerald-700">Yes (Active / Enabled)</SelectItem>
                      <SelectItem value="No" className="text-xs text-slate-600">No (Disabled / N/A)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Zero Export Device *</Label>
                  <Select value={zeroExportDevice} onValueChange={(v) => setZeroExportDevice(v || '')}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select device status..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Yes" className="text-xs font-semibold text-emerald-700">Installed</SelectItem>
                      <SelectItem value="No" className="text-xs">Not Installed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* 3.2 Inverter & System Control Specifications */}
            <div className="p-3.5 bg-slate-50/60 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#002868] uppercase tracking-wider">
                <Sun className="h-3.5 w-3.5 text-amber-600" />
                3.2 Inverter &amp; System Control Specifications
              </div>
              <div className={cn("grid grid-cols-1 sm:grid-cols-2 gap-3", inverterBrand === 'Other' ? "md:grid-cols-5" : "md:grid-cols-4")}>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Inverter Brand</Label>
                  <AutoSuggestInput 
                    value={inverterBrand}
                    onChange={handleInverterBrandChange}
                    options={INVERTER_BRANDS}
                    placeholder="e.g. Knox, Fronius, Growatt"
                  />
                </div>
                {inverterBrand === 'Other' && (
                  <div className="space-y-1 animate-in fade-in duration-200">
                    <Label className="text-xs font-semibold text-sky-800">Specify Inverter Brand</Label>
                    <Input
                      value={customInverterBrand}
                      onChange={(e) => {
                        setCustomInverterBrand(e.target.value)
                        if (dataloggerBrand === customInverterBrand || dataloggerBrand === '' || dataloggerBrand === 'Other') {
                          setDataloggerBrand(e.target.value)
                        }
                      }}
                      placeholder="Enter brand name"
                      className="h-9 text-xs bg-white border-sky-300 focus:border-sky-500"
                      autoFocus
                    />
                  </div>
                )}
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Inverter Size / Capacity</Label>
                  <AutoSuggestInput 
                    value={inverterSize}
                    onChange={setInverterSize}
                    options={INVERTER_SIZES}
                    placeholder="e.g. 10kW, 15kW"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Inverter Type</Label>
                  <Select value={inverterType} onValueChange={(v) => setInverterType(v || '')}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select inverter type..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Hybrid" className="text-xs">Hybrid</SelectItem>
                      <SelectItem value="OnGrid" className="text-xs">On-Grid</SelectItem>
                      <SelectItem value="OffGrid" className="text-xs">Off-Grid</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Inverter Phase *</Label>
                  <Select value={inverterPhase} onValueChange={(v) => setInverterPhase(v || '')}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select phase..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Three Phase" className="text-xs">Three Phase</SelectItem>
                      <SelectItem value="Single Phase" className="text-xs">Single Phase</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Inverter Category *</Label>
                  <Select value={inverterCategory} onValueChange={(v) => setInverterCategory(v || '')}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select category..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Low Voltage" className="text-xs">Low Voltage</SelectItem>
                      <SelectItem value="High Voltage" className="text-xs">High Voltage</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">No. of Inverters</Label>
                  <Input 
                    type="number" 
                    value={noOfInverters} 
                    onChange={(e) => setNoOfInverters(e.target.value)} 
                    className="h-9 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Inverter Ingress Protection (IP)</Label>
                  <Select value={inverterIngressProtection} onValueChange={(v) => setInverterIngressProtection(v || '')}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select IP rating..." /></SelectTrigger>
                    <SelectContent>
                      {IP_LIST.map((ip) => (
                        <SelectItem key={ip} value={ip} className="text-xs">{ip}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Breakers / Switchgear</Label>
                  <Input 
                    value={breakerName} 
                    onChange={(e) => setBreakerName(e.target.value)} 
                    className="h-9 text-xs" 
                    placeholder="e.g. Schneider / ABB"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs font-semibold text-slate-700">Inverter Serial #</Label>
                  <Input 
                    value={inverterSerial} 
                    onChange={(e) => setInverterSerial(e.target.value)} 
                    className="h-9 text-xs font-mono" 
                    placeholder="e.g. KNX202409871"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs font-semibold text-slate-700">Inverter Warranty Expiry Date</Label>
                  <Input 
                    type="date" 
                    value={inverterWarrantyEnd} 
                    onChange={(e) => setInverterWarrantyEnd(e.target.value)} 
                    className="h-9 text-xs"
                  />
                </div>

                {/* PV DG Controller */}
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">PV DG Controller *</Label>
                  <Select value={pvDgController} onValueChange={(v) => setPvDgController(v || '')}>
                    <SelectTrigger className="h-9 text-xs font-semibold"><SelectValue placeholder="Select controller status..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Installed" className="text-xs font-semibold text-emerald-700">Installed</SelectItem>
                      <SelectItem value="Not Installed" className="text-xs text-slate-600">Not Installed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {pvDgController === 'Installed' ? (
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-slate-700">PV DG Controller Brand</Label>
                    <AutoSuggestInput 
                      value={pvDgControllerBrand} 
                      onChange={setPvDgControllerBrand} 
                      options={PV_DG_CONTROLLER_BRANDS} 
                      placeholder="e.g. DSE, ComAp, DEIF"
                    />
                  </div>
                ) : null}

                {/* Datalogger Selection */}
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Datalogger *</Label>
                  <Select value={datalogger} onValueChange={(v) => setDatalogger(v || '')}>
                    <SelectTrigger className="h-9 text-xs font-semibold"><SelectValue placeholder="Select datalogger status..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Installed" className="text-xs font-semibold text-emerald-700">Installed</SelectItem>
                      <SelectItem value="Not Installed" className="text-xs text-slate-600">Not Installed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Datalogger Options Card - STRICT CONDITIONAL DISPLAY: ONLY WHEN INSTALLED */}
              {datalogger === 'Installed' && (
                <div className="p-3 bg-white rounded-xl border border-sky-200/90 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between border-b border-sky-100 pb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-sky-500 animate-pulse" />
                      <span className="text-xs font-bold text-[#002868]">Datalogger Hardware &amp; Monitoring Ecosystem Setup</span>
                    </div>
                    <Badge className="bg-sky-100 text-sky-800 text-[10px] font-semibold border-sky-200">
                      Hardware Active
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold text-slate-700">Datalogger Brand *</Label>
                      <AutoSuggestInput 
                        value={dataloggerBrand} 
                        onChange={handleDataloggerBrandChange} 
                        options={DATALOGGER_BRANDS} 
                        placeholder="e.g. Huawei, GoodWe, SolarEdge"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold text-slate-700">Monitoring Ecosystem</Label>
                      <Input 
                        value={monitoringEcosystem} 
                        onChange={(e) => setMonitoringEcosystem(e.target.value)} 
                        className="h-9 text-xs bg-slate-50 font-medium text-slate-800" 
                        placeholder="Auto-suggested ecosystem..."
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Inverter Portal Credentials - ALWAYS VISIBLE */}
              <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <span className="text-xs font-bold text-[#002868]">Inverter Portal &amp; Monitoring Credentials</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-slate-700">Portal / Inverter Username</Label>
                    <Input 
                      value={inverterUsername} 
                      onChange={(e) => setInverterUsername(e.target.value)} 
                      className="h-9 text-xs" 
                      placeholder="e.g. customer@gmail.com"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-slate-700">Portal / Inverter Password</Label>
                    <Input 
                      value={inverterPassword} 
                      onChange={(e) => setInverterPassword(e.target.value)} 
                      className="h-9 text-xs font-mono" 
                      placeholder="Portal login password"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200/80">
                <CameraPhotoCapture
                  label="Inverter Invoice Snapshot"
                  badge="INVOICE PROOF"
                  guideType="general"
                  compact
                  value={inverterInvoiceUrl || null}
                  onValueChange={(url) => setInverterInvoiceUrl(url || '')}
                  onUpload={(file) => uploadEquipmentPhoto(file, 'invoices/inverters')}
                  fileNamePrefix="inverter-invoice"
                  subtext="Take photo of the Inverter Purchase Invoice or upload document from gallery."
                />
                <CameraPhotoCapture
                  label="Inverter Hardware Photo"
                  badge="INVERTER"
                  guideType="equipment"
                  compact
                  value={inverterImageUrl || null}
                  onValueChange={(url) => setInverterImageUrl(url || '')}
                  onUpload={(file) => uploadEquipmentPhoto(file, 'equipment/inverters')}
                  fileNamePrefix="inverter"
                  subtext="Take photo of inverter showing model & serial label, or upload from gallery."
                />
              </div>
            </div>

            {/* 3.2 Solar PV Panels Specifications */}
            <div className="p-3.5 bg-slate-50/60 rounded-xl border border-slate-200 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#002868] uppercase tracking-wider">
                <Sun className="h-3.5 w-3.5 text-amber-500" />
                3.2 Solar PV Panels Specifications
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Panel Brand</Label>
                  <AutoSuggestInput 
                    value={panelBrand}
                    onChange={setPanelBrand}
                    options={PANEL_BRANDS}
                    placeholder="e.g. Longi, JA Solar, Jinko"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Panel Technology</Label>
                  <Select value={panelTechnology} onValueChange={(v) => setPanelTechnology(v || '')}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select technology..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Topcon" className="text-xs">Topcon</SelectItem>
                      <SelectItem value="Mono Perc" className="text-xs">Mono PERC</SelectItem>
                      <SelectItem value="HJT" className="text-xs">HJT</SelectItem>
                      <SelectItem value="ABC" className="text-xs">ABC</SelectItem>
                      <SelectItem value="HIBC" className="text-xs">HIBC</SelectItem>
                      <SelectItem value="Other" className="text-xs">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Wattage per Panel (W)</Label>
                  <Input 
                    type="number" 
                    value={panelWattage} 
                    onChange={(e) => setPanelWattage(e.target.value)} 
                    className="h-9 text-xs font-mono font-semibold"
                    placeholder="e.g. 585"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Panel Quantity</Label>
                  <Input 
                    type="number" 
                    value={panelQuantity} 
                    onChange={(e) => setPanelQuantity(e.target.value)} 
                    className="h-9 text-xs font-mono font-semibold"
                    placeholder="e.g. 16"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Total PV Capacity</Label>
                  <div className="h-9 flex items-center justify-between px-3 bg-amber-50 rounded-md border border-amber-200 font-bold font-mono text-xs text-amber-950">
                    <span>{((Number(panelWattage) || 0) * (Number(panelQuantity) || 0) / 1000).toFixed(2)} kW</span>
                    <span className="text-[10px] text-amber-700 font-normal">({(Number(panelWattage) || 0) * (Number(panelQuantity) || 0)} W)</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Panel Type</Label>
                  <Select value={panelType} onValueChange={(v) => setPanelType(v || '')}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select panel type..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Tier-1 Monofacial" className="text-xs">Tier-1 Monofacial</SelectItem>
                      <SelectItem value="Tier-1 Bifacial" className="text-xs">Tier-1 Bifacial</SelectItem>
                      <SelectItem value="Standard Monofacial" className="text-xs">Standard Monofacial</SelectItem>
                      <SelectItem value="Standard Bifacial" className="text-xs">Standard Bifacial</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs font-semibold text-slate-700">Panel Warranty Expiry Date</Label>
                  <Input 
                    type="date" 
                    value={panelWarrantyEnd} 
                    onChange={(e) => setPanelWarrantyEnd(e.target.value)} 
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2 md:col-span-4 pt-2 border-t border-slate-200/80">
                  <CameraPhotoCapture
                    label="Solar PV Panels Array Photo"
                    badge="PV PANELS"
                    guideType="equipment"
                    compact
                    value={panelImageUrl || null}
                    onValueChange={(url) => setPanelImageUrl(url || '')}
                    onUpload={(file) => uploadEquipmentPhoto(file, 'equipment/panels')}
                    fileNamePrefix="panels"
                    subtext="Take photo of installed PV panels array, or upload from gallery."
                  />
                </div>
              </div>
            </div>

            {/* 3.3 Battery Storage & Structure */}
            <div className="p-3.5 bg-slate-50/60 rounded-xl border border-slate-200 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#002868] uppercase tracking-wider">
                <Battery className="h-3.5 w-3.5 text-amber-600" />
                3.3 Battery Storage &amp; Mounting Structure
              </div>
              <div className={cn("grid grid-cols-1 sm:grid-cols-2 gap-3", batteryBrand === 'Other' ? "md:grid-cols-5" : "md:grid-cols-4")}>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Battery Brand</Label>
                  <AutoSuggestInput 
                    value={batteryBrand}
                    onChange={setBatteryBrand}
                    options={BATTERY_BRANDS}
                    placeholder="e.g. Narada, Pylontech"
                  />
                </div>
                {batteryBrand === 'Other' && (
                  <div className="space-y-1 animate-in fade-in duration-200">
                    <Label className="text-xs font-semibold text-sky-800">Specify Battery Brand</Label>
                    <Input
                      value={customBatteryBrand}
                      onChange={(e) => setCustomBatteryBrand(e.target.value)}
                      placeholder="Enter brand name"
                      className="h-9 text-xs bg-white border-sky-300 focus:border-sky-500"
                      autoFocus
                    />
                  </div>
                )}
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Battery Quantity</Label>
                  <Input 
                    type="number" 
                    value={batteryQty} 
                    onChange={(e) => setBatteryQty(e.target.value)} 
                    className="h-9 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Battery Type</Label>
                  <Select value={batteryType} onValueChange={(v) => setBatteryType(v || '')}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select battery type..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Lithium-ion" className="text-xs">Lithium-ion (LiFePO4)</SelectItem>
                      <SelectItem value="Tubular Lead Acid" className="text-xs">Tubular Deep Cycle</SelectItem>
                      <SelectItem value="Dry Gel / AGM" className="text-xs">Dry Gel / AGM</SelectItem>
                      <SelectItem value="None / N/A" className="text-xs">None / N/A</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Battery Ingress Protection (IP)</Label>
                  <Select value={batteryIngressProtection} onValueChange={(v) => setBatteryIngressProtection(v || '')}>
                    <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Select IP rating..." /></SelectTrigger>
                    <SelectContent>
                      {IP_LIST.map((ip) => (
                        <SelectItem key={ip} value={ip} className="text-xs">{ip}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                {Number(batteryQty) > 0 && (
                  <div className="sm:col-span-2 md:col-span-4 p-3 bg-white rounded-lg border border-slate-200 shadow-2xs space-y-3 mt-2">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-xs font-bold text-slate-800">Battery Unit 1</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-bold text-slate-600 block mb-1">Battery 1 Serial #</label>
                        <Input
                          value={batterySerial}
                          onChange={(e) => setBatterySerial(e.target.value)}
                          className="h-9 text-xs font-mono"
                          placeholder="e.g. SN-BAT-892319"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-slate-600 block mb-1">Warranty Expiry Date</label>
                        <Input
                          type="date"
                          value={batteryWarrantyEnd}
                          onChange={(e) => setBatteryWarrantyEnd(e.target.value)}
                          className="h-9 text-xs"
                        />
                      </div>
                    </div>
                    <div className="pt-2 border-t border-slate-200/80">
                      <CameraPhotoCapture
                        label="Battery Hardware Photo"
                        badge="BATTERY"
                        guideType="equipment"
                        compact
                        value={batteryImageUrl || null}
                        onValueChange={(url) => setBatteryImageUrl(url || '')}
                        onUpload={(file) => uploadEquipmentPhoto(file, 'equipment/batteries')}
                        fileNamePrefix="battery"
                        subtext="Take photo of battery unit showing serial & specs, or upload from gallery."
                      />
                    </div>
                  </div>
                )}
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Structure Type</Label>
                  <AutoSuggestInput 
                    value={structureType}
                    onChange={setStructureType}
                    options={STRUCTURE_TYPES}
                    placeholder="e.g. Elevated GI Structure"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Structure Material</Label>
                  <AutoSuggestInput 
                    value={structureMaterial}
                    onChange={setStructureMaterial}
                    options={STRUCTURE_MATERIALS}
                    placeholder="e.g. Hot Dip Galvanized"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Lightning Arrestor *</Label>
                  <Select value={lightningArrestor} onValueChange={(v) => {
                    setLightningArrestor(v || '')
                    setLightningProtection(v ? (v === 'Installed' ? 'Yes' : 'No') : '')
                  }}>
                    <SelectTrigger className="h-9 text-xs font-semibold"><SelectValue placeholder="Select arrestor status..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Installed" className="text-xs font-semibold text-emerald-700">Installed</SelectItem>
                      <SelectItem value="Not Installed" className="text-xs text-slate-600">Not Installed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Energy Analyzer *</Label>
                  <Select value={energyAnalyzer} onValueChange={(v) => setEnergyAnalyzer(v || '')}>
                    <SelectTrigger className="h-9 text-xs font-semibold"><SelectValue placeholder="Select analyzer..." /></SelectTrigger>
                    <SelectContent>
                      {ENERGY_ANALYZER_BRANDS.map((brand) => (
                        <SelectItem key={brand} value={brand} className="text-xs font-medium">
                          {brand}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Earthing Protection *</Label>
                  <Select value={earthingType} onValueChange={(v) => {
                    const val = v || ''
                    setEarthingType(val)
                    if (val === 'None') {
                      setEarthingAcOhms('0')
                      setEarthingDcOhms('0')
                    } else if (val === 'AC') {
                      setEarthingDcOhms('0')
                    } else if (val === 'DC') {
                      setEarthingAcOhms('0')
                    }
                  }}>
                    <SelectTrigger className="h-9 text-xs font-semibold"><SelectValue placeholder="Select earthing..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Both" className="text-xs font-medium">Both AC &amp; DC Earthing</SelectItem>
                      <SelectItem value="AC" className="text-xs font-medium">AC Earthing Only</SelectItem>
                      <SelectItem value="DC" className="text-xs font-medium">DC Earthing Only</SelectItem>
                      <SelectItem value="None" className="text-xs font-medium text-slate-500">None / Not Installed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Earthing AC (Ohms)</Label>
                  <Input 
                    type="number" 
                    step="0.01" 
                    value={earthingAcOhms} 
                    onChange={(e) => setEarthingAcOhms(e.target.value)} 
                    className="h-9 text-xs font-mono" 
                    placeholder="e.g. 0.6"
                    disabled={earthingType === 'DC' || earthingType === 'None'}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Earthing DC (Ohms)</Label>
                  <Input 
                    type="number" 
                    step="0.01" 
                    value={earthingDcOhms} 
                    onChange={(e) => setEarthingDcOhms(e.target.value)} 
                    className="h-9 text-xs font-mono" 
                    placeholder="e.g. 0.8"
                    disabled={earthingType === 'AC' || earthingType === 'None'}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">Earthing Inspection Date</Label>
                  <Input 
                    type="date" 
                    value={earthingLastCheck} 
                    onChange={(e) => setEarthingLastCheck(e.target.value)} 
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-slate-700">System Installation Date</Label>
                  <Input 
                    type="date" 
                    value={systemInstallationDate} 
                    onChange={(e) => setSystemInstallationDate(e.target.value)} 
                    className="h-9 text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 4: 7-Point Audit Checklist (Available for Verification) */}
          <div className="space-y-3 bg-sky-50/40 p-3.5 rounded-xl border border-sky-200/70">
            <div className="flex items-center gap-2 text-xs font-bold text-[#002868] uppercase tracking-wider">
              <ShieldCheck className="h-4 w-4 text-sky-700" />
              4. 7-Point System Audit Checklist &amp; Operating Status
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5 pt-1">
              {[
                { label: 'Inverter', value: inverterStatus, setter: setInverterStatus },
                { label: 'PV Panels', value: panelStatus, setter: setPanelStatus },
                { label: 'Battery', value: batteryStatus, setter: setBatteryStatus },
                { label: 'Structure', value: structureStatus, setter: setStructureStatus },
                { label: 'Cabling', value: cableStatus, setter: setCableStatus },
                { label: 'Earthing', value: earthingStatus, setter: setEarthingStatus },
                { label: 'Breakers', value: breakerStatus, setter: setBreakerStatus },
              ].map((item) => (
                <div key={item.label} className="bg-white p-2 rounded-lg border border-slate-200 shadow-2xs space-y-1">
                  <span className="text-[10px] font-bold text-slate-600 block">{item.label}</span>
                  <Select value={item.value} onValueChange={(val) => item.setter(val || '')}>
                    <SelectTrigger className="h-7 text-[11px] font-semibold">
                      <SelectValue placeholder="Select status..." />
                    </SelectTrigger>
                    <SelectContent>
                      {AUDIT_STATUSES.map((st) => (
                        <SelectItem key={st} value={st} className="text-xs">{st}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
          </div>

          {/* Section 5: Field Technician Allocation / Status */}
          <div className="space-y-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div className="flex items-center gap-2 text-xs font-bold text-[#002868] uppercase tracking-wider">
              <HardHat className="h-4 w-4 text-amber-700" />
              5. Field Specialist &amp; Technical Allocation
            </div>

            {/* Stage 3 (O&M Review): Technician is systematically assigned and has completed the audit */}
            {isStage3 ? (
              <div className="bg-white p-3.5 rounded-xl border border-emerald-200 flex items-center justify-between flex-wrap gap-3 shadow-2xs">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-800 font-bold text-xs">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold text-slate-500 block">Assigned Field Specialist</span>
                    <span className="text-sm font-bold text-slate-900">
                      {resolvedInstallerName || 'Assigned Technical Specialist'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className="bg-emerald-100 text-emerald-900 border-emerald-300 font-bold text-xs">
                    Audit Completed &amp; Submitted
                  </Badge>
                </div>
              </div>
            ) : (
              /* Stage 1 & 2: Selection dropdown for Sales Manager / Payment Verifier */
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-bold text-slate-900 flex items-center gap-1">
                    Assign Installer / Field Specialist {isStage1 || isStage2 ? <span className="text-red-500 font-bold">*</span> : ''}
                  </Label>
                  <Select 
                    value={assignedInstallerId} 
                    onValueChange={(val) => setAssignedInstallerId(val || '')}
                  >
                    <SelectTrigger className="h-9 text-xs bg-white border-slate-300 font-semibold">
                      <SelectValue placeholder="Select Technician...">
                        {resolvedInstallerName || undefined}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {installers && installers.length > 0 ? (
                        installers.map((inst) => (
                          <SelectItem key={inst.id} value={inst.id} className="text-xs font-medium">
                            {inst.fullName} ({inst.role === 'OM_MANAGER' ? 'O&M Manager' : inst.role === 'INSTALLATION' ? 'Installer' : inst.role === 'SALES' ? 'Account Executive' : inst.role})
                          </SelectItem>
                        ))
                      ) : (
                        <SelectItem value="none" disabled className="text-xs">No active Installers found</SelectItem>
                      )}
                      {/* Fallback if current assigned ID is not in active installers list */}
                      {assignedInstallerId && !installers.some(i => i.id === assignedInstallerId) && (
                        <SelectItem value={assignedInstallerId} className="text-xs font-medium">
                          {resolvedInstallerName || 'Assigned Specialist'}
                        </SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                  <p className="text-[10px] text-slate-500 font-medium">
                    * The selected technician will receive this job in their field queue once payment is verified.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="border-t border-line pt-4 flex flex-col sm:flex-row justify-between items-center gap-3">
          <Button 
            type="button" 
            variant="outline" 
            onClick={onClose} 
            disabled={isSaving}
            className="w-full sm:w-auto text-xs cursor-pointer"
          >
            Cancel
          </Button>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button 
              type="button" 
              variant="outline" 
              disabled={isSaving}
              onClick={() => handleSubmit(false)}
              className="w-full sm:w-auto text-xs border-slate-300 font-semibold text-slate-700 gap-1.5 hover:bg-slate-50 cursor-pointer"
            >
              {isSaving && saveMode === 'SAVE' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5 text-slate-600" />
              )}
              Save Edits Only
            </Button>

            <Button 
              type="button"
              disabled={isSaving}
              onClick={() => handleSubmit(true)}
              className={
                isStage1 
                  ? 'w-full sm:w-auto bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold gap-1.5 cursor-pointer shadow-xs' 
                  : isStage2 
                  ? 'w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold gap-1.5 cursor-pointer shadow-xs' 
                  : 'w-full sm:w-auto bg-[#135d86] hover:bg-[#f16232] text-white text-xs font-bold gap-1.5 cursor-pointer shadow-xs'
              }
            >
              {isSaving && saveMode === 'SAVE_AND_APPROVE' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              {approvalButtonLabel}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog open={Boolean(previewDoc)} onOpenChange={(open) => !open && setPreviewDoc(null)}>
      <DialogContent className="sm:max-w-2xl bg-white p-4 rounded-xl">
        <DialogHeader className="pb-2 border-b border-slate-100">
          <DialogTitle className="text-sm font-bold text-[#0F2942] flex items-center justify-between pr-6">
            <span>{previewDoc?.title}</span>
            {previewDoc?.url && (
              <a
                href={previewDoc.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-[#0F2942] hover:underline inline-flex items-center gap-1"
              >
                Open Original <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </DialogTitle>
        </DialogHeader>
        {previewDoc?.url && (
          <div className="w-full max-h-[75vh] overflow-auto flex items-center justify-center bg-slate-50 rounded-lg p-2">
            <img
              src={previewDoc.url}
              alt={previewDoc.title}
              className="max-w-full max-h-[70vh] object-contain rounded"
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
    </>
  )
}
