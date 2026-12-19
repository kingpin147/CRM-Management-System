'use client'

import * as React from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AutoSuggestInput } from '@/components/ui/auto-suggest-input'
import { DateInput } from '@/components/ui/date-input'
import { submitInstallerAudit, saveSolarSpecsOnly } from './actions'
import { isMonitoringPromo } from '@/lib/pricing'
import { formatDiscoRefNo, cn } from '@/lib/utils'
import {
  SYSTEM_SIZES,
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
} from '@/lib/solar-constants'
import {
  Wrench,
  CheckCircle2,
  Loader2,
  Sun,
  Battery,
  ShieldCheck,
  Zap,
  ExternalLink,
  Camera,
  Trash2,
  ImageIcon,
  MapPin,
  ArrowRight,
  ArrowLeft,
  Save,
} from 'lucide-react'
import { CameraPhotoCapture } from '@/components/ui/CameraPhotoCapture'

const AUDIT_STATUSES = ['Excellent', 'Good', 'Fair', 'Service Required', 'Replacement Required', 'None']

interface InstallerAuditModalProps {
  customer: any
  installerName: string
  isOpen: boolean
  initialTab?: 'specs' | 'audit'
  onClose: () => void
  onSuccess?: () => void
}

export function InstallerAuditModal({
  customer,
  installerName,
  isOpen,
  initialTab = 'specs',
  onClose,
  onSuccess,
}: InstallerAuditModalProps) {
  const solar = customer?.solarSystem || {}
  const plan = customer?.packagePlan || {}
  const isPromo = isMonitoringPromo(plan?.packageTier) || Boolean(plan?.isMonitoringPromo)

  const scrollContainerRef = React.useRef<HTMLDivElement>(null)
  const [activeTab, setActiveTab] = React.useState<'specs' | 'audit'>(isPromo ? 'specs' : initialTab)

  React.useEffect(() => {
    if (isOpen) {
      setActiveTab(isPromo ? 'specs' : initialTab)
    }
  }, [isOpen, initialTab, isPromo])
  const lastTabChangeTime = React.useRef<number>(0)

  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [isSavingDraft, setIsSavingDraft] = React.useState(false)
  const [saveSuccessMsg, setSaveSuccessMsg] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  // 1. DISCO Utility & Meter Connection
  const [disco, setDisco] = React.useState(solar.disco || '')
  const [discoRefNo, setDiscoRefNo] = React.useState(solar.discoRefNo || '')
  const [noOfMeters, setNoOfMeters] = React.useState<number>(() => {
    const refs = solar.discoRefNos?.length ? solar.discoRefNos : (solar.discoRefNo ? [solar.discoRefNo] : [])
    return Math.max(1, Number(solar.noOfMeters) || refs.length || 1)
  })
  const [discoRefNos, setDiscoRefNos] = React.useState<string[]>(() => {
    const refs = solar.discoRefNos?.length ? [...solar.discoRefNos] : (solar.discoRefNo ? [solar.discoRefNo] : [''])
    const count = Math.max(1, Number(solar.noOfMeters) || refs.length || 1)
    while (refs.length < count) refs.push('')
    return refs.slice(0, count)
  })

  const handleNoOfMetersChange = (count: number) => {
    const valid = Math.max(1, Math.min(10, count || 1))
    setNoOfMeters(valid)
    setDiscoRefNos((prev) => {
      const next = [...prev]
      while (next.length < valid) next.push('')
      return next.slice(0, valid)
    })
  }
  const [meterType, setMeterType] = React.useState(solar.meterType || '')
  const [meterPhase, setMeterPhase] = React.useState(solar.meterPhase || '')
  const [zeroExportDevice, setZeroExportDevice] = React.useState(solar.zeroExportDevice == null ? '' : solar.zeroExportDevice ? 'Installed' : 'Not Installed')
  const [netMetering, setNetMetering] = React.useState(solar.netMetering || '')

  // 2. Inverter Unit Specifications
  const initialInvCount = Math.max(0, Number(solar.noOfInverters) || 0)
  const initialInvBrand = solar.inverterBrand || ''
  const isCustomInvInitial = Boolean(initialInvBrand && !INVERTER_BRANDS.includes(initialInvBrand))
  const [inverterBrand, setInverterBrand] = React.useState(isCustomInvInitial ? 'Other' : initialInvBrand)
  const [customInverterBrand, setCustomInverterBrand] = React.useState(isCustomInvInitial ? initialInvBrand : '')
  const [inverterSize, setInverterSize] = React.useState(solar.inverterSize || plan.systemSizeKw || '')
  const [inverterType, setInverterType] = React.useState(solar.inverterType || '')
  const [monitoringTime, setMonitoringTime] = React.useState<string>(
    plan.monitoringTime || solar.monitoringTime || ''
  )
  const isGridTied = (monitoringTime || '').trim().toLowerCase() === 'grid tied' || (monitoringTime || '').trim() === '24 hours'

  const handleMonitoringTimeChange = (val: string | null) => {
    setMonitoringTime(val || '')
  }

  const handleInverterTypeChange = (val: string | null) => {
    setInverterType(val || '')
  }

  const [inverterPhase, setInverterPhase] = React.useState(solar.inverterPhase || '')
  const [inverterCategory, setInverterCategory] = React.useState(solar.inverterCategory || '')
  const [noOfInverters, setNoOfInverters] = React.useState<number>(initialInvCount)
  const [inverterSerials, setInverterSerials] = React.useState<string[]>(() => {
    const list = solar.inverterSerials?.length ? [...solar.inverterSerials] : [solar.inverterSerial || '']
    while (list.length < initialInvCount) list.push('')
    return list
  })
  const [inverterWarrantyEnds, setInverterWarrantyEnds] = React.useState<string[]>(() => {
    const list = solar.inverterWarrantyEnds?.length
      ? solar.inverterWarrantyEnds.map((d: any) => d ? new Date(d).toISOString().split('T')[0] : '')
      : [solar.inverterWarrantyEnd ? new Date(solar.inverterWarrantyEnd).toISOString().split('T')[0] : '']
    while (list.length < initialInvCount) list.push('')
    return list
  })
  const [inverterImageUrls, setInverterImageUrls] = React.useState<string[]>(solar.inverterImages?.length ? solar.inverterImages : [])
  const [uploadingInverterIndex, setUploadingInverterIndex] = React.useState<number | null>(null)

  // PV DG Controller
  const [pvDgController, setPvDgController] = React.useState(solar.pvDgController || '')
  const [pvDgControllerBrand, setPvDgControllerBrand] = React.useState(solar.pvDgControllerBrand || '')

  // Datalogger & Monitoring
  const [datalogger, setDatalogger] = React.useState(solar.datalogger || '')
  const [dataloggerBrand, setDataloggerBrand] = React.useState(solar.dataloggerBrand || '')
  const [monitoringEcosystem, setMonitoringEcosystem] = React.useState(solar.monitoringEcosystem || '')
  const [inverterUsername, setInverterUsername] = React.useState(solar.inverterUsername || '')
  const [inverterPassword, setInverterPassword] = React.useState(solar.inverterPassword || '')
  const [inverterInvoiceUrl, setInverterInvoiceUrl] = React.useState(solar.inverterInvoiceUrl || '')
  const [uploadingInverterInvoice, setUploadingInverterInvoice] = React.useState(false)

  const handleInverterBrandChange = (brand: string) => {
    setInverterBrand(brand)
  }

  const handleCustomInverterBrandChange = (val: string) => {
    setCustomInverterBrand(val)
  }

  const handleDataloggerBrandChange = (brand: string) => {
    setDataloggerBrand(brand)
  }

  const handleDataloggerStatusChange = (val: string) => {
    setDatalogger(val)
  }

  // 3. Solar PV Panels Specifications
  const [noOfPanelBrands, setNoOfPanelBrands] = React.useState<number>(1)
  const [panelBrands, setPanelBrands] = React.useState<string[]>([solar.panelBrand || ''])
  const [panelTechnologies, setPanelTechnologies] = React.useState<string[]>([solar.panelTechnology || ''])
  const [panelTypes, setPanelTypes] = React.useState<string[]>([solar.panelType || ''])
  const [panelWattages, setPanelWattages] = React.useState<number[]>([
    solar.panelWattage != null ? Number(solar.panelWattage) : 0
  ])
  const [noOfPanelsList, setNoOfPanelsList] = React.useState<number[]>([
    solar.noOfPanels != null ? Number(solar.noOfPanels) : 0
  ])
  const [panelWarrantyEnds, setPanelWarrantyEnds] = React.useState<string[]>([
    solar.panelWarrantyEnd ? new Date(solar.panelWarrantyEnd).toISOString().split('T')[0] : ''
  ])
  const [panelImageUrls, setPanelImageUrls] = React.useState<string[]>(() => {
    if (solar.panelImages?.length) return [...solar.panelImages]
    return ['']
  })
  const [uploadingPanelIndex, setUploadingPanelIndex] = React.useState<number | null>(null)

  // Helper function to dynamically scale panel brand groups
  const updateNoOfPanelBrands = (count: number) => {
    const validCount = Math.max(1, count || 1)
    setNoOfPanelBrands(validCount)
    setPanelBrands(prev => {
      const next = [...prev]
      while (next.length < validCount) next.push('')
      return next
    })
    setPanelTechnologies(prev => {
      const next = [...prev]
      while (next.length < validCount) next.push('')
      return next
    })
    setPanelTypes(prev => {
      const next = [...prev]
      while (next.length < validCount) next.push('')
      return next
    })
    setPanelWattages(prev => {
      const next = [...prev]
      while (next.length < validCount) next.push(0)
      return next
    })
    setNoOfPanelsList(prev => {
      const next = [...prev]
      while (next.length < validCount) next.push(0)
      return next
    })
    setPanelWarrantyEnds(prev => {
      const next = [...prev]
      while (next.length < validCount) next.push('')
      return next
    })
    setPanelImageUrls(prev => {
      const next = [...prev]
      while (next.length < validCount) next.push('')
      return next
    })
  }

  // 4. Battery Energy Storage System (BESS)
  const initialBatCount = Math.max(0, Number(solar.noOfBatteries) || 0)
  const initialBatBrand = solar.batteryBrand || ''
  const isCustomBatInitial = Boolean(initialBatBrand && !BATTERY_BRANDS.includes(initialBatBrand))
  const [batteryBrand, setBatteryBrand] = React.useState(isCustomBatInitial ? 'Other' : initialBatBrand)
  const [customBatteryBrand, setCustomBatteryBrand] = React.useState(isCustomBatInitial ? initialBatBrand : '')

  const handleBatteryBrandChange = (brand: string) => {
    setBatteryBrand(brand)
  }

  const handleCustomBatteryBrandChange = (brand: string) => {
    setCustomBatteryBrand(brand)
  }
  const [batteryType, setBatteryType] = React.useState(solar.batteryType || '')
  const [batteryCategory, setBatteryCategory] = React.useState(solar.batteryCategory || '')
  const [noOfBatteries, setNoOfBatteries] = React.useState<number>(initialBatCount)
  const [batterySerials, setBatterySerials] = React.useState<string[]>(() => {
    const list = solar.batterySerials?.length ? [...solar.batterySerials] : [solar.batterySerial || '']
    while (list.length < Math.max(1, initialBatCount)) list.push('')
    return list
  })
  const [batteryWarrantyEnds, setBatteryWarrantyEnds] = React.useState<string[]>(() => {
    const list = solar.batteryWarrantyEnds?.length
      ? solar.batteryWarrantyEnds.map((d: any) => d ? new Date(d).toISOString().split('T')[0] : '')
      : [solar.batteryWarrantyEnd ? new Date(solar.batteryWarrantyEnd).toISOString().split('T')[0] : '']
    while (list.length < Math.max(1, initialBatCount)) list.push('')
    return list
  })
  const [batteryImageUrls, setBatteryImageUrls] = React.useState<string[]>(solar.batteryImages?.length ? solar.batteryImages : [])
  const [uploadingBatteryIndex, setUploadingBatteryIndex] = React.useState<number | null>(null)

  // Helper function to dynamically scale inverter units
  const updateNoOfInverters = (count: number) => {
    const validCount = Math.max(0, count || 0)
    setNoOfInverters(validCount)
    setInverterSerials(prev => {
      const next = [...prev]
      while (next.length < validCount) next.push('')
      return next
    })
    setInverterWarrantyEnds(prev => {
      const next = [...prev]
      while (next.length < validCount) next.push('')
      return next
    })
  }

  // Helper function to dynamically scale battery units
  const updateNoOfBatteries = (count: number) => {
    const validCount = Math.max(0, count || 0)
    setNoOfBatteries(validCount)
    setBatterySerials(prev => {
      const next = [...prev]
      while (next.length < Math.max(1, validCount)) next.push('')
      return next
    })
    setBatteryWarrantyEnds(prev => {
      const next = [...prev]
      while (next.length < Math.max(1, validCount)) next.push('')
      return next
    })
  }

  // 2. Inverter & 3. Battery Ingress Protection
  const [inverterIngressProtection, setInverterIngressProtection] = React.useState(solar.inverterIngressProtection || solar.ingressProtection || '')
  const [batteryIngressProtection, setBatteryIngressProtection] = React.useState(solar.batteryIngressProtection || '')

  // 5. Mounting Structure, Earthing & Protection Specs
  const [structureType, setStructureType] = React.useState(solar.structureType || '')
  const [structureMaterial, setStructureMaterial] = React.useState(solar.structureMaterial || '')
  const [breakerName, setBreakerName] = React.useState(solar.breakerName || '')
  const [earthing, setEarthing] = React.useState(solar.earthing || '')
  const [systemInstallationDate, setSystemInstallationDate] = React.useState(
    solar.systemInstallationDate ? new Date(solar.systemInstallationDate).toISOString().split('T')[0] : ''
  )
  const [lightningArrestor, setLightningArrestor] = React.useState(solar.lightningArrestor || '')
  const [energyAnalyzer, setEnergyAnalyzer] = React.useState(solar.energyAnalyzer || '')

  // Part 3: 7-Point Audit Checklist
  const [inverterStatus, setInverterStatus] = React.useState(solar.inverterStatus || '')
  const [panelStatus, setPanelStatus] = React.useState(solar.panelStatus || '')
  const [batteryStatus, setBatteryStatus] = React.useState(solar.batteryStatus || '')
  const [structureStatus, setStructureStatus] = React.useState(solar.structureStatus || '')
  const [cableStatus, setCableStatus] = React.useState(solar.cableStatus || '')
  const [earthingStatus, setEarthingStatus] = React.useState(solar.earthingStatus || '')
  const [breakerStatus, setBreakerStatus] = React.useState(solar.breakerStatus || '')

  const [earthingAcOhms, setEarthingAcOhms] = React.useState<string>(solar.earthingAcOhms != null ? String(solar.earthingAcOhms) : '')
  const [earthingDcOhms, setEarthingDcOhms] = React.useState<string>(solar.earthingDcOhms != null ? String(solar.earthingDcOhms) : '')
  const [earthingLastCheck, setEarthingLastCheck] = React.useState(
    solar.earthingLastCheck ? new Date(solar.earthingLastCheck).toISOString().split('T')[0] : ''
  )
  const [lightningProtection, setLightningProtection] = React.useState(solar.lightningProtection == null ? '' : solar.lightningProtection ? 'Installed' : 'Not Installed')

  // Re-sync all state whenever customer changes, merging with any local draft
  React.useEffect(() => {
    if (customer) {
      const s = customer.solarSystem || {}
      const p = customer.packagePlan || {}

      let draft: any = null
      try {
        const rawDraft = typeof window !== 'undefined' ? localStorage.getItem(`installer_audit_draft_${customer.id}`) : null
        if (rawDraft) draft = JSON.parse(rawDraft)
      } catch (e) {
        console.error('Failed to parse local audit draft', e)
      }

      // Section 1
      setDisco(s.disco || draft?.disco || '')
      setDiscoRefNo(s.discoRefNo || draft?.discoRefNo || '')
      const existingRefs: string[] = s.discoRefNos?.length
        ? [...s.discoRefNos]
        : (s.discoRefNo ? [s.discoRefNo] : (draft?.discoRefNo ? [draft.discoRefNo] : ['']))
      const metersCount = Math.max(1, Number(s.noOfMeters) || existingRefs.length || 1)
      while (existingRefs.length < metersCount) existingRefs.push('')
      setNoOfMeters(metersCount)
      setDiscoRefNos(existingRefs.slice(0, metersCount))
      setMeterType(s.meterType || draft?.meterType || '')
      setMeterPhase(s.meterPhase || draft?.meterPhase || '')
      setZeroExportDevice(s.zeroExportDevice != null ? (s.zeroExportDevice ? 'Installed' : 'Not Installed') : (draft?.zeroExportDevice || ''))
      setNetMetering(s.netMetering || draft?.netMetering || '')

      // Section 2
      const rawInvBrand = draft?.inverterBrand !== undefined ? draft.inverterBrand : (s.inverterBrand || '')
      const isCustomSavedInv = Boolean(rawInvBrand && !INVERTER_BRANDS.includes(rawInvBrand))
      const rawCustomInv = draft?.customInverterBrand !== undefined 
        ? draft.customInverterBrand 
        : (isCustomSavedInv ? rawInvBrand : '')

      if (rawInvBrand === 'Other' || isCustomSavedInv) {
        setInverterBrand('Other')
        setCustomInverterBrand(rawCustomInv)
      } else {
        setInverterBrand(rawInvBrand)
        setCustomInverterBrand(rawCustomInv || '')
      }
      setInverterSize(s.inverterSize || draft?.inverterSize || '')
      const initialInvType = s.inverterType || draft?.inverterType || ''
      setInverterType(initialInvType)
      const loadedMonitoring = draft?.monitoringTime !== undefined
        ? draft.monitoringTime
        : (p.monitoringTime || s.monitoringTime || '')
      setMonitoringTime(loadedMonitoring)
      setInverterPhase(s.inverterPhase || draft?.inverterPhase || '')
      setInverterCategory(s.inverterCategory || draft?.inverterCategory || '')
      const invCnt = Math.max(0, Number(s.noOfInverters) || Number(draft?.noOfInverters) || 0)
      setNoOfInverters(invCnt)
      const invSers = s.inverterSerials?.length ? [...s.inverterSerials] : (draft?.inverterSerials?.length ? [...draft.inverterSerials] : [s.inverterSerial || ''])
      while (invSers.length < invCnt) invSers.push('')
      setInverterSerials(invSers)

      const invWarrs = s.inverterWarrantyEnds?.length
        ? s.inverterWarrantyEnds.map((d: any) => d ? new Date(d).toISOString().split('T')[0] : '')
        : (draft?.inverterWarrantyEnds?.length ? [...draft.inverterWarrantyEnds] : [s.inverterWarrantyEnd ? new Date(s.inverterWarrantyEnd).toISOString().split('T')[0] : ''])
      while (invWarrs.length < invCnt) invWarrs.push('')
      setInverterWarrantyEnds(invWarrs)

      setInverterImageUrls(s.inverterImages?.length ? s.inverterImages : (draft?.inverterImageUrls || []))
      
      setPvDgController(s.pvDgController || draft?.pvDgController || '')
      setPvDgControllerBrand(s.pvDgControllerBrand || draft?.pvDgControllerBrand || '')

      const initialDatalogger = s.datalogger || draft?.datalogger || ''
      setDatalogger(initialDatalogger)
      setDataloggerBrand(s.dataloggerBrand || draft?.dataloggerBrand || '')
      setMonitoringEcosystem(s.monitoringEcosystem || draft?.monitoringEcosystem || '')

      setInverterUsername(s.inverterUsername || draft?.inverterUsername || '')
      setInverterPassword(s.inverterPassword || draft?.inverterPassword || '')
      setInverterInvoiceUrl(s.inverterInvoiceUrl || draft?.inverterInvoiceUrl || '')

      // Section 4 (Panels)
      const pBrandCount = Math.max(1, Number(draft?.noOfPanelBrands) || (draft?.panelBrands?.length || 1))
      setNoOfPanelBrands(pBrandCount)

      const pBrands = draft?.panelBrands?.length ? [...draft.panelBrands] : [s.panelBrand || draft?.panelBrand || '']
      while (pBrands.length < pBrandCount) pBrands.push('')
      setPanelBrands(pBrands)

      const pTechs = draft?.panelTechnologies?.length ? [...draft.panelTechnologies] : [s.panelTechnology || draft?.panelTechnology || '']
      while (pTechs.length < pBrandCount) pTechs.push('')
      setPanelTechnologies(pTechs)

      const pTypes = draft?.panelTypes?.length ? [...draft.panelTypes] : [s.panelType || draft?.panelType || '']
      while (pTypes.length < pBrandCount) pTypes.push('')
      setPanelTypes(pTypes)

      const pWatts = draft?.panelWattages?.length ? [...draft.panelWattages] : [s.panelWattage != null ? Number(s.panelWattage) : (draft?.panelWattage != null ? Number(draft.panelWattage) : 0)]
      while (pWatts.length < pBrandCount) pWatts.push(0)
      setPanelWattages(pWatts)

      const pPanels = draft?.noOfPanelsList?.length ? [...draft.noOfPanelsList] : [s.noOfPanels != null ? Number(s.noOfPanels) : (draft?.noOfPanels != null ? Number(draft.noOfPanels) : 0)]
      while (pPanels.length < pBrandCount) pPanels.push(0)
      setNoOfPanelsList(pPanels)

      const pWarrs = draft?.panelWarrantyEnds?.length
        ? draft.panelWarrantyEnds
        : [s.panelWarrantyEnd ? new Date(s.panelWarrantyEnd).toISOString().split('T')[0] : (draft?.panelWarrantyEnd || '')]
      while (pWarrs.length < pBrandCount) pWarrs.push('')
      setPanelWarrantyEnds(pWarrs)

      const pImgs = s.panelImages?.length ? [...s.panelImages] : (draft?.panelImageUrls?.length ? [...draft.panelImageUrls] : [s.panelImages?.[0] || draft?.panelImageUrl || ''])
      while (pImgs.length < pBrandCount) pImgs.push('')
      setPanelImageUrls(pImgs)

      // Section 4
      const rawBatBrand = draft?.batteryBrand !== undefined ? draft.batteryBrand : (s.batteryBrand || '')
      const isCustomSavedBat = Boolean(rawBatBrand && !BATTERY_BRANDS.includes(rawBatBrand))
      const rawCustomBat = draft?.customBatteryBrand !== undefined
        ? draft.customBatteryBrand
        : (isCustomSavedBat ? rawBatBrand : '')

      if (rawBatBrand === 'Other' || isCustomSavedBat) {
        setBatteryBrand('Other')
        setCustomBatteryBrand(rawCustomBat)
      } else {
        setBatteryBrand(rawBatBrand)
        setCustomBatteryBrand(rawCustomBat || '')
      }
      setBatteryType(s.batteryType || draft?.batteryType || '')
      setBatteryCategory(s.batteryCategory || draft?.batteryCategory || '')
      const batCnt = Math.max(0, Number(s.noOfBatteries) || Number(draft?.noOfBatteries) || 0)
      setNoOfBatteries(batCnt)
      const batSers = s.batterySerials?.length ? [...s.batterySerials] : (draft?.batterySerials?.length ? [...draft.batterySerials] : [s.batterySerial || ''])
      while (batSers.length < Math.max(1, batCnt)) batSers.push('')
      setBatterySerials(batSers)

      const batWarrs = s.batteryWarrantyEnds?.length
        ? s.batteryWarrantyEnds.map((d: any) => d ? new Date(d).toISOString().split('T')[0] : '')
        : (draft?.batteryWarrantyEnds?.length ? [...draft.batteryWarrantyEnds] : [s.batteryWarrantyEnd ? new Date(s.batteryWarrantyEnd).toISOString().split('T')[0] : ''])
      while (batWarrs.length < Math.max(1, batCnt)) batWarrs.push('')
      setBatteryWarrantyEnds(batWarrs)

      setBatteryImageUrls(s.batteryImages?.length ? s.batteryImages : (draft?.batteryImageUrls || []))

      setInverterIngressProtection(s.inverterIngressProtection || s.ingressProtection || draft?.inverterIngressProtection || draft?.ingressProtection || '')
      setBatteryIngressProtection(s.batteryIngressProtection || draft?.batteryIngressProtection || '')

      // Section 5
      setStructureType(s.structureType || draft?.structureType || '')
      setStructureMaterial(s.structureMaterial || draft?.structureMaterial || '')
      setBreakerName(s.breakerName || draft?.breakerName || '')
      setEarthing(s.earthing || draft?.earthing || '')
      setSystemInstallationDate(s.systemInstallationDate ? new Date(s.systemInstallationDate).toISOString().split('T')[0] : (draft?.systemInstallationDate || ''))
      setLightningArrestor(s.lightningArrestor || draft?.lightningArrestor || '')
      setEnergyAnalyzer(s.energyAnalyzer || draft?.energyAnalyzer || '')

      // Part 3
      setInverterStatus(s.inverterStatus || draft?.inverterStatus || '')
      setPanelStatus(s.panelStatus || draft?.panelStatus || '')
      setBatteryStatus(s.batteryStatus || draft?.batteryStatus || '')
      setStructureStatus(s.structureStatus || draft?.structureStatus || '')
      setCableStatus(s.cableStatus || draft?.cableStatus || '')
      setEarthingStatus(s.earthingStatus || draft?.earthingStatus || '')
      setBreakerStatus(s.breakerStatus || draft?.breakerStatus || '')

      setEarthingAcOhms(s.earthingAcOhms != null ? String(s.earthingAcOhms) : (draft?.earthingAcOhms || ''))
      setEarthingDcOhms(s.earthingDcOhms != null ? String(s.earthingDcOhms) : (draft?.earthingDcOhms || ''))
      setEarthingLastCheck(s.earthingLastCheck ? new Date(s.earthingLastCheck).toISOString().split('T')[0] : (draft?.earthingLastCheck || ''))
      setLightningProtection(s.lightningProtection == null ? (draft?.lightningProtection || '') : (s.lightningProtection ? 'Installed' : 'Not Installed'))
    }
  }, [customer])

  // Save draft state to localStorage whenever values change
  const saveLocalDraft = React.useCallback(() => {
    if (!customer?.id || typeof window === 'undefined') return
    const draftData = {
      disco,
      discoRefNo,
      meterType,
      meterPhase,
      zeroExportDevice,
      netMetering,
      inverterBrand,
      customInverterBrand,
      inverterSize,
      inverterType,
      monitoringTime,
      inverterPhase,
      inverterCategory,
      noOfInverters,
      inverterSerials,
      inverterWarrantyEnds,
      inverterImageUrls,
      pvDgController,
      pvDgControllerBrand,
      datalogger,
      dataloggerBrand,
      monitoringEcosystem,
      inverterUsername,
      inverterPassword,
      inverterInvoiceUrl,
      noOfPanelBrands,
      panelBrands,
      panelTechnologies,
      panelTypes,
      panelWattages,
      noOfPanelsList,
      panelWarrantyEnds,
      panelImageUrls,
      batteryBrand,
      customBatteryBrand,
      batteryType,
      batteryCategory,
      noOfBatteries,
      batterySerials,
      batteryWarrantyEnds,
      inverterIngressProtection,
      batteryIngressProtection,
      structureType,
      structureMaterial,
      breakerName,
      earthing,
      systemInstallationDate,
      lightningArrestor,
      energyAnalyzer,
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
    }
    try {
      localStorage.setItem(`installer_audit_draft_${customer.id}`, JSON.stringify(draftData))
    } catch (e) {
      // Ignore quota exceeded or storage unavailable
    }
  }, [
    customer?.id,
    disco,
    discoRefNo,
    meterType,
    meterPhase,
    zeroExportDevice,
    netMetering,
    inverterBrand,
    customInverterBrand,
    inverterSize,
    inverterType,
    inverterPhase,
    inverterCategory,
    noOfInverters,
    inverterSerials,
    inverterWarrantyEnds,
    inverterImageUrls,
    pvDgController,
    pvDgControllerBrand,
    datalogger,
    dataloggerBrand,
    monitoringEcosystem,
    inverterUsername,
    inverterPassword,
    inverterInvoiceUrl,
    noOfPanelBrands,
    panelBrands,
    panelTechnologies,
    panelTypes,
    panelWattages,
    noOfPanelsList,
    panelWarrantyEnds,
    panelImageUrls,
    batteryBrand,
    customBatteryBrand,
    batteryType,
    batteryCategory,
    noOfBatteries,
    batterySerials,
    batteryWarrantyEnds,
    batteryImageUrls,
    inverterIngressProtection,
    batteryIngressProtection,
    structureType,
    structureMaterial,
    breakerName,
    earthing,
    systemInstallationDate,
    lightningArrestor,
    energyAnalyzer,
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
  ])

  React.useEffect(() => {
    saveLocalDraft()
  }, [saveLocalDraft])

  // Helper for uploading equipment photos
  async function uploadEquipmentPhoto(file: File, folder: string): Promise<string | null> {
    const data = new FormData()
    data.append('file', file)
    data.append('folder', folder)

    const res = await fetch('/api/upload/r2', {
      method: 'POST',
      body: data,
    })

    if (!res.ok) {
      const err = await res.json()
      throw new Error(err.error || 'Failed to upload photo.')
    }

    const result = await res.json()
    return result.url
  }

  async function handleInverterPhoto(e: React.ChangeEvent<HTMLInputElement>, index: number) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingInverterIndex(index)
    setError(null)
    try {
      const url = await uploadEquipmentPhoto(file, 'equipment/inverters')
      if (url) {
        setInverterImageUrls(prev => {
          const newUrls = [...prev]
          newUrls[index] = url
          return newUrls
        })
      }
    } catch (err: any) {
      setError(`Inverter Photo Upload Error: ${err.message}`)
    } finally {
      setUploadingInverterIndex(null)
    }
  }

  async function handlePanelPhoto(e: React.ChangeEvent<HTMLInputElement>, index: number = 0) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingPanelIndex(index)
    setError(null)
    try {
      const url = await uploadEquipmentPhoto(file, 'equipment/panels')
      if (url) {
        setPanelImageUrls(prev => {
          const next = [...prev]
          next[index] = url
          return next
        })
      }
    } catch (err: any) {
      setError(`Panel Photo Upload Error: ${err.message}`)
    } finally {
      setUploadingPanelIndex(null)
    }
  }

  async function handleBatteryPhoto(e: React.ChangeEvent<HTMLInputElement>, index: number) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingBatteryIndex(index)
    setError(null)
    try {
      const url = await uploadEquipmentPhoto(file, 'equipment/batteries')
      if (url) {
        setBatteryImageUrls(prev => {
          const newUrls = [...prev]
          newUrls[index] = url
          return newUrls
        })
      }
    } catch (err: any) {
      setError(`Battery Photo Upload Error: ${err.message}`)
    } finally {
      setUploadingBatteryIndex(null)
    }
  }

  const validateSpecs = (): string | null => {
    // Section 1: DISCO Utility & Meter Connection (only Meter Phase required for Monitoring Promo)
    if (!isPromo) {
      if (!disco?.trim()) {
        return 'Please specify the DISCO Utility Company in Section 1.'
      }
      if (!discoRefNo?.trim()) {
        return 'Please enter the Consumer Reference # in Section 1.'
      }
      if (!meterType?.trim()) {
        return 'Please select the Meter Type in Section 1.'
      }
      if (!zeroExportDevice?.trim()) {
        return 'Please select the Zero Export Device status in Section 1.'
      }
      if (!netMetering?.trim()) {
        return 'Please select Net Metering / Net Billing status in Section 1.'
      }
      if (!meterPhase?.trim()) {
        return 'Please select the Meter Phase in Section 1.'
      }
    }

    // Section 2: Inverter Unit Specifications
    if (!inverterBrand?.trim()) {
      return 'Please enter or select the Inverter Brand in Section 2.'
    }
    if (inverterBrand === 'Other' && !customInverterBrand?.trim()) {
      return 'Please specify the custom Inverter Brand name in Section 2.'
    }
    if (!inverterSize?.trim()) {
      return 'Please enter the Inverter Capacity / Size in Section 2.'
    }
    if (!inverterType?.trim()) {
      return 'Please select the Inverter Type in Section 2.'
    }
    if (!inverterPhase?.trim()) {
      return 'Please select the Inverter Phase in Section 2.'
    }
    if (!inverterCategory?.trim()) {
      return 'Please select the Inverter Category in Section 2.'
    }
    if (!inverterIngressProtection?.trim()) {
      return 'Please select the Inverter Ingress Protection (IP) rating in Section 2.'
    }
    if (!noOfInverters || Number(noOfInverters) <= 0) {
      return 'Please enter a valid Number of Inverters (at least 1) in Section 2.'
    }
    for (let i = 0; i < noOfInverters; i++) {
      if (!inverterSerials[i]?.trim()) {
        return `Please provide the Serial Number for Inverter Unit ${i + 1} in Section 2.`
      }
      if (!inverterWarrantyEnds[i]?.trim()) {
        return `Please select the Warranty Expiry Date for Inverter Unit ${i + 1} in Section 2.`
      }
    }
    if (!isPromo && !breakerName?.trim()) {
      return 'Please enter the Breaker & Switchgear specification in Section 2 (Inverter Specs).'
    }
    if (pvDgController === 'Installed' && !pvDgControllerBrand?.trim()) {
      return 'Please select or specify the PV DG Controller Brand in Section 2.'
    }
    if (datalogger === 'Installed' && !dataloggerBrand?.trim()) {
      return 'Please enter or select the Datalogger Brand in Section 2.'
    }

    if (isPromo) {
      if (!inverterUsername?.trim()) {
        return 'Please enter the Inverter User Name in the Inverter section.'
      }
      if (!inverterPassword?.trim()) {
        return 'Please enter the Inverter Password in the Inverter section.'
      }
      return null
    }

    // Section 3: Battery Energy Storage System (BESS)
    if (!isGridTied && noOfBatteries > 0) {
      if (!batteryBrand?.trim()) {
        return 'Please specify the Battery Brand in Section 3 since number of batteries is greater than 0.'
      }
      if (batteryBrand === 'Other' && !customBatteryBrand?.trim()) {
        return 'Please specify the custom Battery Brand name in Section 3.'
      }
      if (!batteryType?.trim() || batteryType === 'None') {
        return 'Please select the Battery Chemistry / Type in Section 3.'
      }
      if (!batteryCategory?.trim() || batteryCategory === 'N/A') {
        return 'Please select the Battery Category in Section 3.'
      }
      if (!batteryIngressProtection?.trim()) {
        return 'Please select the Battery Ingress Protection (IP) rating in Section 3.'
      }
      for (let i = 0; i < noOfBatteries; i++) {
        if (!batterySerials[i]?.trim()) {
          return `Please provide the Serial Number for Battery Unit ${i + 1} in Section 3.`
        }
        if (!batteryWarrantyEnds[i]?.trim()) {
          return `Please select the Warranty Expiry Date for Battery Unit ${i + 1} in Section 3.`
        }
      }
    }

    const panelSecNum = isGridTied ? '3' : '4'
    const mountSecNum = isGridTied ? '4' : '5'

    // Solar PV Panels Specifications
    for (let i = 0; i < noOfPanelBrands; i++) {
      const brandNum = noOfPanelBrands > 1 ? ` for Brand #${i + 1}` : ''
      if (!panelBrands[i]?.trim()) {
        return `Please enter or select the Solar Panel Brand${brandNum} in Section ${panelSecNum}.`
      }
      if (!panelTechnologies[i]?.trim()) {
        return `Please select the Panel Technology${brandNum} in Section ${panelSecNum}.`
      }
      if (!panelTypes[i]?.trim()) {
        return `Please select the Panel Type${brandNum} in Section ${panelSecNum}.`
      }
      if (!panelWattages[i] || Number(panelWattages[i]) <= 0) {
        return `Please enter a valid Panel Wattage (W)${brandNum} in Section ${panelSecNum}.`
      }
      if (!noOfPanelsList[i] || Number(noOfPanelsList[i]) <= 0) {
        return `Please enter the Number of Solar Panels${brandNum} in Section ${panelSecNum}.`
      }
      if (!panelWarrantyEnds[i]?.trim()) {
        return `Please select the Panel Warranty Expiry Date${brandNum} in Section ${panelSecNum}.`
      }
    }

    // Mounting Structure, Earthing & Protection Specs
    if (!structureType?.trim()) {
      return `Please select the Structure Type in Section ${mountSecNum}.`
    }
    if (!structureMaterial?.trim()) {
      return `Please select the Structure Material in Section ${mountSecNum}.`
    }
    if (!earthing?.trim()) {
      return `Please select the Earthing Protection Type in Section ${mountSecNum}.`
    }
    if (!systemInstallationDate?.trim()) {
      return `Please select the System Installation Date in Section ${mountSecNum}.`
    }
    if (!lightningArrestor?.trim()) {
      return `Please select the Lightning Arrestor status in Section ${mountSecNum}.`
    }
    if (!energyAnalyzer?.trim()) {
      return `Please select the Energy Analyzer in Section ${mountSecNum}.`
    }

    return null
  }

  const validateAudit = (): string | null => {
    if (!inverterStatus?.trim()) return 'Please select Inverter Operating Condition in Part 3.'
    if (!panelStatus?.trim()) return 'Please select Solar PV Panels Status in Part 3.'
    if (!isGridTied && !batteryStatus?.trim()) return 'Please select Battery Storage Health Status in Part 3.'
    if (!structureStatus?.trim()) return 'Please select Mounting Structure & GI Material Status in Part 3.'
    if (!cableStatus?.trim()) return 'Please select Cabling & Conduits Status in Part 3.'
    if (!earthingStatus?.trim()) return 'Please select Earthing & Protection Status in Part 3.'
    if (!breakerStatus?.trim()) return 'Please select Breakers & Switchgear Status in Part 3.'

    if (earthingAcOhms === '' || earthingAcOhms === null || isNaN(Number(earthingAcOhms)) || Number(earthingAcOhms) < 0) {
      return 'Please enter a valid AC Earthing resistance (Ω) in Part 3.'
    }
    if (earthingDcOhms === '' || earthingDcOhms === null || isNaN(Number(earthingDcOhms)) || Number(earthingDcOhms) < 0) {
      return 'Please enter a valid DC Earthing resistance (Ω) in Part 3.'
    }
    if (!earthingLastCheck?.trim()) {
      return 'Please select the Earthing Inspection Date in Part 3.'
    }
    if (!lightningProtection?.trim()) {
      return 'Please select the Lightning Protection status in Part 3.'
    }

    return null
  }

  const buildSpecsFormData = () => {
    const formData = new FormData()
    formData.append('customerId', customer.id)
    formData.append('disco', disco)
    const cleanDiscoRefs = discoRefNos.slice(0, noOfMeters).map((v) => v.trim()).filter(Boolean)
    formData.append('noOfMeters', String(noOfMeters))
    formData.append('discoRefNos', JSON.stringify(cleanDiscoRefs))
    formData.append('discoRefNo', cleanDiscoRefs[0] || discoRefNo)
    formData.append('meterType', meterType)
    formData.append('meterPhase', meterPhase)
    formData.append('zeroExportDevice', zeroExportDevice)
    formData.append('netMetering', netMetering)

    const effectiveInverterBrand = inverterBrand === 'Other' && customInverterBrand.trim()
      ? customInverterBrand.trim()
      : inverterBrand

    formData.append('inverterBrand', effectiveInverterBrand)
    formData.append('inverterSize', inverterSize)
    formData.append('inverterType', inverterType)
    formData.append('inverterPhase', inverterPhase)
    formData.append('inverterCategory', inverterCategory)
    formData.append('inverterIngressProtection', inverterIngressProtection)
    formData.append('noOfInverters', String(Math.max(0, Number(noOfInverters) || 0)))
    formData.append('inverterSerials', JSON.stringify(inverterSerials.slice(0, Math.max(1, noOfInverters))))
    formData.append('inverterWarrantyEnds', JSON.stringify(inverterWarrantyEnds.slice(0, Math.max(1, noOfInverters))))
    formData.append('inverterImageUrls', JSON.stringify(inverterImageUrls.slice(0, Math.max(1, noOfInverters))))

    formData.append('pvDgController', pvDgController)
    formData.append('pvDgControllerBrand', pvDgController === 'Installed' ? pvDgControllerBrand : '')
    formData.append('datalogger', datalogger)
    formData.append('dataloggerBrand', datalogger === 'Installed' ? dataloggerBrand : '')
    formData.append('monitoringEcosystem', datalogger === 'Installed' ? monitoringEcosystem : '')

    formData.append('inverterUsername', inverterUsername)
    formData.append('inverterPassword', inverterPassword)
    formData.append('inverterInvoiceUrl', inverterInvoiceUrl)

    const activeBrands = panelBrands.slice(0, noOfPanelBrands).filter(Boolean)
    const activeTechs = panelTechnologies.slice(0, noOfPanelBrands).filter(Boolean)
    const activeTypes = panelTypes.slice(0, noOfPanelBrands).filter(Boolean)
    const activeImages = panelImageUrls.slice(0, noOfPanelBrands).filter(Boolean)
    const grandPanels = noOfPanelsList.slice(0, noOfPanelBrands).reduce((sum, n) => sum + (Number(n) || 0), 0)
    const grandWatts = panelWattages.slice(0, noOfPanelBrands).reduce((sum, w, idx) => sum + (Number(w) || 0) * (Number(noOfPanelsList[idx]) || 0), 0)

    formData.append('noOfPanelBrands', String(noOfPanelBrands))
    formData.append('panelBrand', activeBrands.join(', ') || panelBrands[0] || '')
    formData.append('panelTechnology', activeTechs.join(', ') || panelTechnologies[0] || '')
    formData.append('panelType', activeTypes.join(', ') || panelTypes[0] || '')
    formData.append('panelWattage', String(panelWattages[0] || 0))
    formData.append('noOfPanels', String(grandPanels))
    formData.append('totalWattage', String(grandWatts))
    formData.append('panelWarrantyEnd', panelWarrantyEnds[0] || '')
    formData.append('panelImageUrl', activeImages[0] || '')
    formData.append('panelImages', JSON.stringify(activeImages))
    formData.append('panelImageUrls', JSON.stringify(activeImages))

    formData.append('monitoringTime', monitoringTime)

    const effectiveBatteryBrand = batteryBrand === 'Other' && customBatteryBrand.trim()
      ? customBatteryBrand.trim()
      : batteryBrand

    formData.append('batteryBrand', effectiveBatteryBrand)
    formData.append('batteryType', batteryType)
    formData.append('batteryCategory', batteryCategory)
    formData.append('batteryIngressProtection', batteryIngressProtection || '')
    formData.append('noOfBatteries', String(noOfBatteries))
    formData.append('batterySerials', JSON.stringify(batterySerials.slice(0, noOfBatteries)))
    formData.append('batteryWarrantyEnds', JSON.stringify(batteryWarrantyEnds.slice(0, noOfBatteries)))
    formData.append('batteryImageUrls', JSON.stringify(batteryImageUrls.slice(0, noOfBatteries)))

    formData.append('structureType', structureType)
    formData.append('structureMaterial', structureMaterial)
    formData.append('ingressProtection', inverterIngressProtection)
    formData.append('breakerName', breakerName)
    formData.append('earthing', earthing)
    formData.append('lightningProtection', lightningProtection)
    formData.append('systemInstallationDate', systemInstallationDate)
    formData.append('lightningArrestor', lightningArrestor)
    formData.append('energyAnalyzer', energyAnalyzer)

    return formData
  }

  const handleSaveSpecsDraft = async (completePromoSpecs = false) => {
    setIsSavingDraft(true)
    setError(null)
    setSaveSuccessMsg(null)
    try {
      const fd = buildSpecsFormData()
      if (completePromoSpecs) {
        fd.append('completePromoSpecs', 'true')
        fd.append('installerName', installerName || 'Installer Team')
      }
      const res = await fetch('/api/installer/save-specs', { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to save hardware specs')
      }
      setSaveSuccessMsg(completePromoSpecs ? 'Inverter specs saved! Moving to next stage...' : 'Hardware Specs successfully saved to database!')
      setTimeout(() => setSaveSuccessMsg(null), 3000)
      return true
    } catch (err: any) {
      setError(`Failed to save specs: ${err.message}`)
      return false
    } finally {
      setIsSavingDraft(false)
    }
  }

  const handleGoNext = async () => {
    const valErr = validateSpecs()
    if (valErr) {
      setError(valErr)
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' })
      }
      return
    }
    setError(null)
    // Persist specs directly to database so data is never lost
    const saved = await handleSaveSpecsDraft(isPromo)
    if (!saved) {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' })
      }
      return
    }

    if (isPromo) {
      if (typeof window !== 'undefined' && customer?.id) {
        try {
          localStorage.removeItem(`installer_audit_draft_${customer.id}`)
        } catch {}
      }
      if (onSuccess) onSuccess()
      onClose()
      return
    }

    setActiveTab('audit')
    lastTabChangeTime.current = Date.now()
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const handleBackToSpecs = () => {
    setError(null)
    setActiveTab('specs')
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    // If Enter key was pressed while on Specs step, advance to next step instead of submitting
    if (activeTab === 'specs') {
      await handleGoNext()
      return
    }

    // Prevent accidental double-click / key-bounce submissions
    if (Date.now() - lastTabChangeTime.current < 500) {
      return
    }

    const valSpecsErr = validateSpecs()
    if (valSpecsErr) {
      setError(valSpecsErr)
      setActiveTab('specs')
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' })
      }
      return
    }

    const valAuditErr = validateAudit()
    if (valAuditErr) {
      setError(valAuditErr)
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' })
      }
      return
    }

    setIsSubmitting(true)
    setError(null)

    try {
      const formData = buildSpecsFormData()

      formData.append('inverterStatus', inverterStatus)
      formData.append('panelStatus', panelStatus)
      formData.append('batteryStatus', isGridTied ? 'N/A' : batteryStatus)
      formData.append('structureStatus', structureStatus)
      formData.append('cableStatus', cableStatus)
      formData.append('earthingStatus', earthingStatus)
      formData.append('breakerStatus', breakerStatus)

      formData.append('earthingAcOhms', earthingAcOhms)
      formData.append('earthingDcOhms', earthingDcOhms)
      formData.append('earthingLastCheck', earthingLastCheck)
      formData.append('lightningProtection', lightningProtection)

      formData.append('installerName', installerName || 'Installer Team')

      const res = await fetch('/api/installer/audit', { method: 'POST', body: formData })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to submit technical audit')
      }

      // Clear local draft upon successful completion
      if (typeof window !== 'undefined' && customer?.id) {
        try {
          localStorage.removeItem(`installer_audit_draft_${customer.id}`)
        } catch {}
      }

      if (onSuccess) onSuccess()
      onClose()
    } catch (err: any) {
      setError(err.message || 'Failed to submit technical audit.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!customer) return null

  const grandTotalWatts = panelWattages.slice(0, noOfPanelBrands).reduce((sum, w, idx) => sum + (Number(w) || 0) * (Number(noOfPanelsList[idx]) || 0), 0)
  const totalPvKw = grandTotalWatts / 1000
  const customerIdDisplay = customer.customerCode?.replace(/\D/g, '') || customer.customerCode || customer.id
  const crfDisplay = customer.crfNumber || (customer.customerCode ? `CRF-${customer.customerCode.replace(/\D/g, '')}` : '—')

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent ref={scrollContainerRef} className="max-w-4xl max-h-[92vh] overflow-y-auto bg-white p-6 rounded-2xl shadow-2xl">
        <DialogHeader className="border-b border-line pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <DialogTitle className="text-xl font-bold font-display text-[#002868] flex items-center gap-2">
                <Wrench className="h-5 w-5 text-amber-600" />
                Technical Specs &amp; System Audit Entry
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-1.5">
                <span>Customer: <strong className="text-slate-800">{customer.fullName}</strong></span>
                <span>| ID: <strong className="font-mono text-amber-700">{customerIdDisplay}</strong></span>
                <span>| CRF: <strong className="font-mono">{crfDisplay}</strong></span>
                <span className={cn(
                  "ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase",
                  isGridTied 
                    ? "bg-amber-100 text-amber-900 border border-amber-300" 
                    : "bg-sky-100 text-sky-900 border border-sky-300"
                )}>
                  System Details
                </span>
              </DialogDescription>
            </div>

            {/* Quick Actions: Open Map & Contract PDF Link */}
            <div className="flex items-center gap-2">
              <a
                href={
                  customer.coordinates?.trim()
                    ? (customer.coordinates.startsWith('http')
                        ? customer.coordinates
                        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(customer.coordinates)}`)
                    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${customer.address || ''}, ${customer.city || ''}, Pakistan`)}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-lg transition-colors shadow-2xs cursor-pointer"
                title="Open location pinpoint on Google Maps"
              >
                <MapPin className="h-3.5 w-3.5 text-amber-600" />
                Open Map
              </a>

              <a
                href={`/api/signup/${customer.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors shadow-2xs cursor-pointer"
                title="View original Customer Signup Agreement & Contract"
              >
                <ExternalLink className="h-3.5 w-3.5 text-slate-600" />
                Contract
              </a>
            </div>
          </div>

          {/* Step Progression Indicators (Non-clickable forward jump) */}
          <div className="flex items-center gap-2 pt-3">
            <button
              type="button"
              onClick={handleBackToSpecs}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'specs'
                  ? 'bg-[#002868] text-white shadow-xs cursor-default'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>{isPromo ? 'Inverter Specifications (Monitoring Promo)' : 'Step 1: Solar Hardware Specs'}</span>
            </button>
            {!isPromo && (
            <div
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 select-none ${
                activeTab === 'audit'
                  ? 'bg-[#002868] text-white shadow-xs cursor-default'
                  : 'bg-slate-100 text-slate-400 cursor-not-allowed opacity-80'
              }`}
              title={activeTab === 'specs' ? 'Complete Step 1 and click "Save & Go Next" to unlock Step 2' : 'Step 2: 7-Point Technical Audit Checklist'}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Step 2: 7-Point Audit Checklist</span>
            </div>
            )}
          </div>
        </DialogHeader>

        {saveSuccessMsg && (
          <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-lg text-xs font-semibold flex items-center gap-2 animate-in fade-in-50">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{saveSuccessMsg}</span>
          </div>
        )}

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5 pt-2">
          {activeTab === 'specs' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              {/* 1. Meter & Utility Section — hidden for Monitoring Promo */}
              {!isPromo && (
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <p className="text-xs font-bold text-[#002868] uppercase tracking-wide">1. DISCO Utility &amp; Meter Connection</p>
                  <span className="text-[11px] font-mono text-slate-500">{disco || 'DISCO Unset'}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-3">
                  <div className="space-y-1 sm:col-span-1">
                    <Label className="text-xs font-semibold">DISCO Utility Company <span className="text-red-500">*</span></Label>
                    <AutoSuggestInput
                      value={disco}
                      onChange={setDisco}
                      options={DISCO_LIST}
                      placeholder="e.g. LESCO, K-Electric"
                      className="h-9 text-xs bg-white"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-1">
                    <Label className="text-xs font-semibold">Number of Meters</Label>
                    <Select value={String(noOfMeters)} onValueChange={(val) => handleNoOfMetersChange(Number(val) || 1)}>
                      <SelectTrigger className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select meters..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 Meter</SelectItem>
                        <SelectItem value="2">2 Meters</SelectItem>
                        <SelectItem value="3">3 Meters</SelectItem>
                        <SelectItem value="4">4 Meters</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {Array.from({ length: noOfMeters }).map((_, idx) => (
                    <div key={`inst-meter-${idx}`} className="space-y-1 sm:col-span-1">
                      <Label className="text-xs font-semibold">
                        {disco || 'LESCO'} Consumer ID {noOfMeters > 1 ? `#${idx + 1}` : '#'} {idx === 0 && <span className="text-red-500">*</span>}
                      </Label>
                      <Input
                        value={discoRefNos[idx] || ''}
                        onChange={(e) => {
                          const formatted = formatDiscoRefNo(e.target.value)
                          setDiscoRefNos((prev) => {
                            const next = [...prev]
                            next[idx] = formatted
                            return next
                          })
                          if (idx === 0) setDiscoRefNo(formatted)
                        }}
                        placeholder="e.g. 04-11515-0469701 U"
                        className="h-9 text-xs font-mono bg-white uppercase font-bold"
                      />
                    </div>
                  ))}
                  <div className="space-y-1 sm:col-span-1">
                    <Label className="text-xs font-semibold">Meter Type <span className="text-red-500">*</span></Label>
                    <Select value={meterType} onValueChange={(val) => setMeterType(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select meter type..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Green Meter">Green Meter</SelectItem>
                        <SelectItem value="Standard">Standard Grid Meter</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1 sm:col-span-1">
                    <Label className="text-xs font-semibold">Meter Phase <span className="text-red-500">*</span></Label>
                    <Select value={meterPhase} onValueChange={(val) => setMeterPhase(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select phase..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Three Phase">Three Phase</SelectItem>
                        <SelectItem value="Single Phase">Single Phase</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1 sm:col-span-1">
                    <Label className="text-xs font-semibold">Zero Export Device <span className="text-red-500">*</span></Label>
                    <Select value={zeroExportDevice} onValueChange={(val) => setZeroExportDevice(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select device status..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Not Installed">Not Installed</SelectItem>
                        <SelectItem value="Installed">Installed &amp; Active</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1 sm:col-span-1">
                    <Label className="text-xs font-semibold text-rose-700">Net Metering / Net Billing <span className="text-red-500">*</span></Label>
                    <Select value={netMetering} onValueChange={(val) => setNetMetering(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white border-rose-300">
                        <SelectValue placeholder="Select status..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Yes">Yes</SelectItem>
                        <SelectItem value="No">No</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              )}

              {/* 2. Inverter Specs */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <p className="text-xs font-bold text-[#002868] uppercase tracking-wide">2. Inverter Unit Specifications</p>
                  {inverterImageUrls.some(Boolean) && (
                    <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Photo Uploaded
                    </span>
                  )}
                </div>

                <div className={cn("grid grid-cols-1 sm:grid-cols-2 gap-3", inverterBrand === 'Other' ? "md:grid-cols-5" : "md:grid-cols-4")}>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Inverter Brand <span className="text-red-500">*</span></Label>
                    <AutoSuggestInput
                      value={inverterBrand}
                      onChange={handleInverterBrandChange}
                      options={INVERTER_BRANDS}
                      placeholder="e.g. Solis, Huawei, Growatt"
                      className="h-9 text-xs bg-white"
                    />
                  </div>
                  {inverterBrand === 'Other' && (
                    <div className="space-y-1 animate-in fade-in duration-200">
                      <Label className="text-xs font-semibold text-sky-800">Specify Inverter Brand <span className="text-red-500">*</span></Label>
                      <Input
                        value={customInverterBrand}
                        onChange={(e) => handleCustomInverterBrandChange(e.target.value)}
                        placeholder="Enter brand name"
                        className="h-9 text-xs bg-white border-sky-300 focus:border-sky-500"
                        autoFocus
                      />
                    </div>
                  )}
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Inverter Capacity / Size <span className="text-red-500">*</span></Label>
                    <AutoSuggestInput
                      value={inverterSize}
                      onChange={setInverterSize}
                      options={INVERTER_SIZES}
                      placeholder="e.g. 6kW, 10kW"
                      className="h-9 text-xs bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Inverter Type <span className="text-red-500">*</span></Label>
                    <Select value={inverterType} onValueChange={(val) => handleInverterTypeChange(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select inverter type..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Hybrid">Hybrid</SelectItem>
                        <SelectItem value="OnGrid">On-Grid</SelectItem>
                        <SelectItem value="OffGrid">Off-Grid</SelectItem>
                        <SelectItem value="Hybrid+OnGrid">Hybrid + OnGrid</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Inverter Phase <span className="text-red-500">*</span></Label>
                    <Select value={inverterPhase} onValueChange={(val) => setInverterPhase(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select phase..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Three Phase">Three Phase</SelectItem>
                        <SelectItem value="Single Phase">Single Phase</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[#002868] flex items-center gap-1">
                      Monitoring Time <span className="text-red-500">*</span>
                    </Label>
                    <Select value={monitoringTime} onValueChange={handleMonitoringTimeChange}>
                      <SelectTrigger className="h-9 text-xs bg-white font-semibold">
                        <SelectValue placeholder="Select monitoring..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Hybrid">Hybrid</SelectItem>
                        <SelectItem value="Grid Tied">Grid Tied</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Inverter Category <span className="text-red-500">*</span></Label>
                    <Select value={inverterCategory} onValueChange={(val) => setInverterCategory(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select category..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Low Voltage">Low Voltage (LV)</SelectItem>
                        <SelectItem value="High Voltage">High Voltage (HV)</SelectItem>
                        <SelectItem value="On-Grid">On-Grid Standard</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Inverter Ingress Protection (IP) <span className="text-red-500">*</span></Label>
                    <Select value={inverterIngressProtection} onValueChange={(val) => setInverterIngressProtection(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select IP rating..." />
                      </SelectTrigger>
                      <SelectContent>
                        {IP_LIST.map((ip) => (
                          <SelectItem key={ip} value={ip}>{ip}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">No. of Inverters <span className="text-red-500">*</span></Label>
                    <Input
                      type="number"
                      min={1}
                      value={noOfInverters || ''}
                      onChange={(e) => updateNoOfInverters(Number(e.target.value))}
                      className="h-9 text-xs font-mono bg-white font-bold"
                    />
                  </div>
                  {isPromo ? (
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">Meter Phase</Label>
                      <Select value={meterPhase} onValueChange={(val) => setMeterPhase(val || '')}>
                        <SelectTrigger className="h-9 text-xs bg-white">
                          <SelectValue placeholder="Select phase..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Three Phase">Three Phase</SelectItem>
                          <SelectItem value="Single Phase">Single Phase</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">Breaker &amp; Switchgear Spec <span className="text-red-500">*</span></Label>
                      <Input
                        value={breakerName}
                        onChange={(e) => setBreakerName(e.target.value)}
                        placeholder="e.g. Schneider / ABB AC/DC Breakers"
                        className="h-9 text-xs bg-white"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-rose-700">PV DG controller <span className="text-red-500">*</span></Label>
                    <Select value={pvDgController} onValueChange={(val) => setPvDgController(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white border-rose-300">
                        <SelectValue placeholder="Select controller status..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Not Installed">Not Installed</SelectItem>
                        <SelectItem value="Installed">Installed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {pvDgController === 'Installed' && (
                    <div className="space-y-1 animate-in fade-in-50">
                      <Label className="text-xs font-semibold text-rose-700">PV DG Controller Brand <span className="text-red-500">*</span></Label>
                      <AutoSuggestInput
                        value={pvDgControllerBrand}
                        onChange={setPvDgControllerBrand}
                        options={PV_DG_CONTROLLER_BRANDS}
                        placeholder="e.g. DSE, ComAp, DEIF"
                        className="h-9 text-xs bg-white border-rose-300"
                      />
                    </div>
                  )}
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-rose-700">Datalogger <span className="text-red-500">*</span></Label>
                    <Select value={datalogger} onValueChange={handleDataloggerStatusChange}>
                      <SelectTrigger className="h-9 text-xs bg-white border-rose-300">
                        <SelectValue placeholder="Select datalogger status..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Not Installed">Not Installed</SelectItem>
                        <SelectItem value="Installed">Installed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Datalogger Brands, Monitoring Ecosystem - ONLY SHOWN WHEN INSTALLED */}
                {datalogger === 'Installed' && (
                  <div className="mt-4 p-4 rounded-xl border-2 border-amber-400 bg-amber-50/40 space-y-4 animate-in fade-in-50 shadow-xs">
                    <div className="flex items-center justify-between pb-2 border-b border-amber-200">
                      <div>
                        <h4 className="text-xs font-bold text-[#002868] uppercase tracking-wide flex items-center gap-2">
                          <ShieldCheck className="h-4 w-4 text-amber-600" />
                          Datalogger Hardware &amp; Monitoring Ecosystem
                        </h4>
                        <p className="text-[11px] text-amber-900 mt-0.5">
                          Configure datalogger brand and ecosystem setup.
                        </p>
                      </div>
                      <span className="text-[10px] bg-amber-100 border border-amber-300 text-amber-950 font-bold px-2 py-0.5 rounded">
                        Datalogger Active
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <Label className="text-xs font-semibold text-amber-950">Datalogger Brand <span className="text-red-500">*</span></Label>
                        <AutoSuggestInput
                          value={dataloggerBrand}
                          onChange={handleDataloggerBrandChange}
                          options={DATALOGGER_BRANDS}
                          placeholder="e.g. Huawei, GoodWe, Solis"
                          className="h-9 text-xs bg-white border-amber-300"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs font-semibold text-amber-950">Monitoring / Datalogger Ecosystem</Label>
                        <Input
                          value={monitoringEcosystem}
                          onChange={(e) => setMonitoringEcosystem(e.target.value)}
                          placeholder="e.g. FusionSolar / Smart Dongle, SEMS Portal / WiFi kit"
                          className="h-9 text-xs bg-white border-amber-300 font-medium"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Inverter Portal Credentials & Invoice Snapshot - ALWAYS VISIBLE */}
                <div className="mt-4 p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                  <div className="pb-2 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-[#002868] uppercase tracking-wide flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-slate-600" />
                        Inverter Portal Credentials &amp; Invoice Snapshot
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Inverter mobile app / portal login credentials and purchase invoice proof.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold text-[#002868]">
                        Inverter User Name {isPromo && <span className="text-red-500">*</span>}
                      </Label>
                      <Input
                        value={inverterUsername}
                        onChange={(e) => setInverterUsername(e.target.value)}
                        placeholder="e.g. customer@gmail.com or GoodWe username"
                        className="h-9 text-xs bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold text-[#002868]">
                        Inverter Password {isPromo && <span className="text-red-500">*</span>}
                      </Label>
                      <Input
                        value={inverterPassword}
                        onChange={(e) => setInverterPassword(e.target.value)}
                        placeholder="e.g. Inverter / Datalogger portal password"
                        className="h-9 text-xs bg-white font-mono"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100">
                    <CameraPhotoCapture
                      label="Inverter Invoice Snapshot"
                      badge="Invoice Proof"
                      guideType="general"
                      compact
                      value={inverterInvoiceUrl || null}
                      onValueChange={(url) => setInverterInvoiceUrl(url || '')}
                      onUpload={async (file) => {
                        setUploadingInverterInvoice(true)
                        try {
                          const url = await uploadEquipmentPhoto(file, 'equipment/inverter-invoices')
                          if (url) {
                            setInverterInvoiceUrl(url)
                            return url
                          }
                        } catch (err: any) {
                          setError(`Inverter Invoice Upload Error: ${err.message}`)
                        } finally {
                          setUploadingInverterInvoice(false)
                        }
                      }}
                      disabled={uploadingInverterInvoice}
                      fileNamePrefix="inverter_invoice"
                      subtext="Take a photo of the Inverter Purchase Invoice or upload document from gallery."
                    />
                  </div>
                </div>

                {Array.from({ length: noOfInverters }).map((_, index) => (
                  <div key={`inverter-${index}`} className="mt-4 p-4 rounded-xl border border-amber-200/60 bg-amber-50/30 space-y-4">
                    <div className="flex items-center justify-between pb-2 border-b border-amber-200/60">
                      <h4 className="text-sm font-bold text-amber-900 flex items-center gap-2">
                        <Zap className="h-4 w-4 text-amber-500" />
                        Inverter Unit {index + 1}
                      </h4>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                      <div className="space-y-1">
                        <Label className="text-xs font-semibold">Inverter {index + 1} Serial # <span className="text-red-500">*</span></Label>
                        <Input
                          value={inverterSerials[index] || ''}
                          onChange={(e) => {
                            const newSerials = [...inverterSerials];
                            newSerials[index] = e.target.value;
                            setInverterSerials(newSerials);
                          }}
                          placeholder="e.g. SN-INV-049812"
                          className="h-9 text-xs font-mono bg-white"
                          required
                        />
                      </div>
                      
                      <div className="space-y-1">
                        <Label className="text-xs font-semibold text-amber-900">Warranty Expiry Date <span className="text-red-500">*</span></Label>
                        <DateInput
                          value={inverterWarrantyEnds[index] || ''}
                          onChange={(e) => {
                            const newWarranties = [...inverterWarrantyEnds];
                            newWarranties[index] = e.target.value;
                            setInverterWarrantyEnds(newWarranties);
                          }}
                          className="h-9"
                        />
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-200 space-y-3">
                      <CameraPhotoCapture
                        label={`Inverter #${index + 1} Hardware Photo`}
                        badge={`INV #${index + 1}`}
                        guideType="equipment"
                        compact
                        value={inverterImageUrls[index] || null}
                        onValueChange={(url) => {
                          setInverterImageUrls(prev => {
                            const newUrls = [...prev]
                            newUrls[index] = url || ''
                            return newUrls
                          })
                        }}
                        onUpload={async (file) => {
                          setUploadingInverterIndex(index)
                          try {
                            const url = await uploadEquipmentPhoto(file, 'equipment/inverters')
                            if (url) {
                              setInverterImageUrls(prev => {
                                const newUrls = [...prev]
                                newUrls[index] = url
                                return newUrls
                              })
                              return url
                            }
                          } catch (err: any) {
                            setError(`Inverter Photo Upload Error: ${err.message}`)
                          } finally {
                            setUploadingInverterIndex(null)
                          }
                        }}
                        disabled={uploadingInverterIndex === index}
                        fileNamePrefix={`inverter_${index + 1}`}
                        subtext={`Take photo of Inverter #${index + 1} or upload from gallery.`}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* 3. Battery Energy Storage System (BESS) — hidden for Grid-Tied & Monitoring Promo */}
              {!isPromo && (
              <>
              {!isGridTied && (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <p className="text-xs font-bold text-[#002868] uppercase tracking-wide">3. Battery Energy Storage System (BESS)</p>
                    {batteryImageUrls.some(Boolean) && (
                      <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Photo Uploaded
                      </span>
                    )}
                  </div>

                  <div className={cn("grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3", batteryBrand === 'Other' ? "lg:grid-cols-6" : "lg:grid-cols-5")}>
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">Battery Brand {noOfBatteries > 0 && <span className="text-red-500">*</span>}</Label>
                      <AutoSuggestInput
                        value={batteryBrand}
                        onChange={handleBatteryBrandChange}
                        options={BATTERY_BRANDS}
                        placeholder="e.g. Narada, Pylontech"
                        className="h-9 text-xs bg-white"
                      />
                    </div>
                    {batteryBrand === 'Other' && (
                      <div className="space-y-1 animate-in fade-in duration-200">
                        <Label className="text-xs font-semibold text-sky-800">Specify Battery Brand {noOfBatteries > 0 && <span className="text-red-500">*</span>}</Label>
                        <Input
                          value={customBatteryBrand}
                          onChange={(e) => handleCustomBatteryBrandChange(e.target.value)}
                          placeholder="Enter brand name"
                          className="h-9 text-xs bg-white border-sky-300 focus:border-sky-500"
                          autoFocus
                        />
                      </div>
                    )}
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">Battery Chemistry / Type {noOfBatteries > 0 && <span className="text-red-500">*</span>}</Label>
                      <Select value={batteryType} onValueChange={(val) => {
                        const newType = val || ''
                        setBatteryType(newType)
                      }}>
                        <SelectTrigger className="h-9 text-xs bg-white">
                          <SelectValue placeholder="Select battery type..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Lithium-ion">Lithium LiFePO4</SelectItem>
                          <SelectItem value="Tubular">Tubular</SelectItem>
                          <SelectItem value="Lead Acid">Lead Acid</SelectItem>
                          <SelectItem value="Dry">Dry Cell</SelectItem>
                          <SelectItem value="None">None</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">Battery Category {noOfBatteries > 0 && <span className="text-red-500">*</span>}</Label>
                      <Select value={batteryCategory} onValueChange={(val) => setBatteryCategory(val || '')}>
                        <SelectTrigger className="h-9 text-xs bg-white">
                            <SelectValue placeholder="Select category..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Low Voltage (LV)">Low Voltage (LV) 48V</SelectItem>
                          <SelectItem value="High Voltage (HV)">High Voltage (HV)</SelectItem>
                          <SelectItem value="N/A">N/A</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">Battery Ingress Protection (IP) {noOfBatteries > 0 && <span className="text-red-500">*</span>}</Label>
                      <Select value={batteryIngressProtection} onValueChange={(val) => setBatteryIngressProtection(val || '')}>
                        <SelectTrigger className="h-9 text-xs bg-white">
                            <SelectValue placeholder="Select IP rating..." />
                        </SelectTrigger>
                        <SelectContent>
                          {IP_LIST.map((ip) => (
                            <SelectItem key={ip} value={ip}>{ip}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">No. of Batteries</Label>
                      <Input
                        type="number"
                        min={0}
                        value={noOfBatteries || ''}
                        onChange={(e) => updateNoOfBatteries(Math.max(0, Number(e.target.value) || 0))}
                        className="h-9 text-xs font-mono bg-white font-bold"
                      />
                    </div>
                  </div>

                  {Array.from({ length: noOfBatteries }).map((_, index) => (
                    <div key={`battery-${index}`} className="mt-4 p-4 rounded-xl border border-slate-300 bg-slate-50/50 space-y-4">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                        <h4 className="text-sm font-bold text-[#002868] flex items-center gap-2">
                          <Battery className="h-4 w-4 text-sky-600" />
                          Battery Unit {index + 1}
                        </h4>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
                        <div className="space-y-1">
                          <Label className="text-xs font-semibold">Battery {index + 1} Serial # <span className="text-red-500">*</span></Label>
                          <Input
                            value={batterySerials[index] || ''}
                            onChange={(e) => {
                              const newSerials = [...batterySerials];
                              newSerials[index] = e.target.value;
                              setBatterySerials(newSerials);
                            }}
                            placeholder="e.g. SN-BAT-092819"
                            className="h-9 text-xs font-mono bg-white"
                            required
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs font-semibold text-amber-900">Warranty Expiry Date <span className="text-red-500">*</span></Label>
                          <DateInput
                            value={batteryWarrantyEnds[index] || ''}
                            onChange={(e) => {
                              const newWarranties = [...batteryWarrantyEnds];
                              newWarranties[index] = e.target.value;
                              setBatteryWarrantyEnds(newWarranties);
                            }}
                            className="h-9"
                          />
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-200 space-y-3">
                        <CameraPhotoCapture
                          label={`Battery #${index + 1} Hardware Photo`}
                          badge={`BATTERY #${index + 1}`}
                          guideType="equipment"
                          compact
                          value={batteryImageUrls[index] || null}
                          onValueChange={(url) => {
                            setBatteryImageUrls(prev => {
                              const newUrls = [...prev]
                              newUrls[index] = url || ''
                              return newUrls
                            })
                          }}
                          onUpload={async (file) => {
                            setUploadingBatteryIndex(index)
                            try {
                              const url = await uploadEquipmentPhoto(file, 'equipment/batteries')
                              if (url) {
                                setBatteryImageUrls(prev => {
                                  const newUrls = [...prev]
                                  newUrls[index] = url
                                  return newUrls
                                })
                                return url
                              }
                            } catch (err: any) {
                              setError(`Battery Photo Upload Error: ${err.message}`)
                            } finally {
                              setUploadingBatteryIndex(null)
                            }
                          }}
                          disabled={uploadingBatteryIndex === index}
                          fileNamePrefix={`battery_${index + 1}`}
                          subtext={`Take photo of Battery #${index + 1} or upload from gallery.`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Solar Panels Specs */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <p className="text-xs font-bold text-[#002868] uppercase tracking-wide">{isGridTied ? '3.' : '4.'} Solar PV Panels Specifications</p>
                  {panelImageUrls.some(Boolean) && (
                    <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Photo Uploaded
                    </span>
                  )}
                </div>

                {/* Top Row: Panel Brand, Technology, Type, and No. Of Panel Brands */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Panel Brand {noOfPanelBrands > 1 ? '#1' : ''} <span className="text-red-500">*</span></Label>
                    <AutoSuggestInput
                      value={panelBrands[0] || ''}
                      onChange={(val) => {
                        const newBrands = [...panelBrands]
                        newBrands[0] = val
                        setPanelBrands(newBrands)
                      }}
                      options={PANEL_BRANDS}
                      placeholder="e.g. Jinko, LONGi"
                      className="h-9 text-xs bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Panel Technology {noOfPanelBrands > 1 ? '#1' : ''} <span className="text-red-500">*</span></Label>
                    <Select
                      value={panelTechnologies[0] || ''}
                      onValueChange={(val) => {
                        const newTechs = [...panelTechnologies]
                        newTechs[0] = val || ''
                        setPanelTechnologies(newTechs)
                      }}
                    >
                      <SelectTrigger className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select technology..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Topcon">Topcon</SelectItem>
                        <SelectItem value="Mono Perc">Mono Perc</SelectItem>
                        <SelectItem value="Monocrystalline">Monocrystalline</SelectItem>
                        <SelectItem value="HJT">HJT (Heterojunction)</SelectItem>
                        <SelectItem value="ABC">ABC</SelectItem>
                        <SelectItem value="Polycrystalline">Polycrystalline</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Panel Type {noOfPanelBrands > 1 ? '#1' : ''} <span className="text-red-500">*</span></Label>
                    <Select
                      value={panelTypes[0] || ''}
                      onValueChange={(val) => {
                        const newTypes = [...panelTypes]
                        newTypes[0] = val || ''
                        setPanelTypes(newTypes)
                      }}
                    >
                      <SelectTrigger className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select panel type..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Tier-1 Monofacial">Tier-1 Monofacial</SelectItem>
                        <SelectItem value="Tier-1 Bifacial">Tier-1 Bifacial</SelectItem>
                        <SelectItem value="Standard Monofacial">Standard Monofacial</SelectItem>
                        <SelectItem value="Standard Bifacial">Standard Bifacial</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-rose-700">No. Of Panel Brands <span className="text-red-500">*</span></Label>
                    <Input
                      type="number"
                      min={1}
                      value={noOfPanelBrands}
                      onChange={(e) => updateNoOfPanelBrands(Math.max(1, Number(e.target.value) || 1))}
                      placeholder="1"
                      className="h-9 text-xs font-mono bg-white font-bold border-rose-300 focus-visible:ring-rose-400"
                    />
                  </div>
                </div>

                {/* Repeated Yellow Highlighted Portion for Each Panel Brand */}
                <div className="space-y-4 pt-1">
                  {Array.from({ length: noOfPanelBrands }).map((_, index) => {
                    const wattage = Number(panelWattages[index]) || 0
                    const qty = Number(noOfPanelsList[index]) || 0
                    const totalWatts = wattage * qty
                    const totalKw = totalWatts / 1000

                    return (
                      <div
                        key={`panel-brand-group-${index}`}
                        className="p-4 rounded-xl border-2 border-amber-400/90 bg-amber-50/25 shadow-xs space-y-3 transition-all"
                      >
                        {noOfPanelBrands > 1 && (
                          <div className="flex items-center justify-between pb-2 border-b border-amber-200">
                            <h4 className="text-xs font-bold text-amber-950 flex items-center gap-2 uppercase tracking-wide">
                              <span className="w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center text-[11px] font-bold">
                                {index + 1}
                              </span>
                              Panel Brand #{index + 1} Specs {panelBrands[index] ? `(${panelBrands[index]})` : ''}
                            </h4>
                            <span className="text-[11px] font-mono font-bold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded border border-amber-300">
                              {totalKw.toFixed(2)} kW
                            </span>
                          </div>
                        )}

                        {index > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pb-2 border-b border-amber-200/70">
                            <div className="space-y-1">
                              <Label className="text-xs font-semibold">Panel Brand #{index + 1} <span className="text-red-500">*</span></Label>
                              <AutoSuggestInput
                                value={panelBrands[index] || ''}
                                onChange={(val) => {
                                  const newBrands = [...panelBrands]
                                  newBrands[index] = val
                                  setPanelBrands(newBrands)
                                }}
                                options={PANEL_BRANDS}
                                placeholder="e.g. Canadian, LONGi"
                                className="h-9 text-xs bg-white"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs font-semibold">Technology #{index + 1} <span className="text-red-500">*</span></Label>
                              <Select
                                value={panelTechnologies[index] || ''}
                                onValueChange={(val) => {
                                  const newTechs = [...panelTechnologies]
                                  newTechs[index] = val || ''
                                  setPanelTechnologies(newTechs)
                                }}
                              >
                                <SelectTrigger className="h-9 text-xs bg-white">
                                  <SelectValue placeholder="Select technology..." />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="Topcon">Topcon</SelectItem>
                                  <SelectItem value="Mono Perc">Mono Perc</SelectItem>
                                  <SelectItem value="Monocrystalline">Monocrystalline</SelectItem>
                                  <SelectItem value="HJT">HJT (Heterojunction)</SelectItem>
                                  <SelectItem value="ABC">ABC</SelectItem>
                                  <SelectItem value="Polycrystalline">Polycrystalline</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs font-semibold">Panel Type #{index + 1} <span className="text-red-500">*</span></Label>
                              <Select
                                value={panelTypes[index] || ''}
                                onValueChange={(val) => {
                                  const newTypes = [...panelTypes]
                                  newTypes[index] = val || ''
                                  setPanelTypes(newTypes)
                                }}
                              >
                                <SelectTrigger className="h-9 text-xs bg-white">
                                  <SelectValue placeholder="Select panel type..." />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="Tier-1 Monofacial">Tier-1 Monofacial</SelectItem>
                                  <SelectItem value="Tier-1 Bifacial">Tier-1 Bifacial</SelectItem>
                                  <SelectItem value="Standard Monofacial">Standard Monofacial</SelectItem>
                                  <SelectItem value="Standard Bifacial">Standard Bifacial</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                        )}

                        {/* Yellow Highlighted Row: Wattage, No. of Panels, Total PV Capacity */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <Label className="text-xs font-semibold">Panel Wattage (W) <span className="text-red-500">*</span></Label>
                            <Input
                              type="number"
                              min={0}
                              value={panelWattages[index] || ''}
                              onChange={(e) => {
                                const newWatts = [...panelWattages]
                                newWatts[index] = Math.max(0, Number(e.target.value) || 0)
                                setPanelWattages(newWatts)
                              }}
                              placeholder="e.g. 585"
                              className="h-9 text-xs font-mono bg-white font-bold"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs font-semibold">No. of Panels <span className="text-red-500">*</span></Label>
                            <Input
                              type="number"
                              min={0}
                              value={noOfPanelsList[index] || ''}
                              onChange={(e) => {
                                const newPanels = [...noOfPanelsList]
                                newPanels[index] = Math.max(0, Number(e.target.value) || 0)
                                setNoOfPanelsList(newPanels)
                              }}
                              placeholder="e.g. 16"
                              className="h-9 text-xs font-mono bg-white font-bold"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs font-semibold">Total PV Capacity</Label>
                            <div className="h-9 flex items-center justify-between px-3 bg-amber-50/90 rounded-md border border-amber-300 font-bold font-mono text-xs text-amber-950">
                              <span>{totalKw.toFixed(2)} kW</span>
                              <span className="text-[10px] text-amber-700 font-normal">({totalWatts} W)</span>
                            </div>
                          </div>
                        </div>

                        {/* Warranty & Photo */}
                        <div className="pt-2 border-t border-amber-200/70 space-y-3">
                          <div className="space-y-1">
                            <Label className="text-xs font-semibold text-amber-900">
                              Panel Warranty Expiry Date {noOfPanelBrands > 1 ? `#${index + 1}` : ''} <span className="text-red-500">*</span>
                            </Label>
                            <DateInput
                              value={panelWarrantyEnds[index] || ''}
                              onChange={(e) => {
                                const newWarrs = [...panelWarrantyEnds]
                                newWarrs[index] = e.target.value
                                setPanelWarrantyEnds(newWarrs)
                              }}
                              className="h-9 bg-white"
                            />
                          </div>

                          <CameraPhotoCapture
                            label={`Solar PV Panels Array Photo${noOfPanelBrands > 1 ? ` (Brand #${index + 1})` : ''}`}
                            badge={`PV PANELS${noOfPanelBrands > 1 ? ` #${index + 1}` : ''}`}
                            guideType="equipment"
                            compact
                            value={panelImageUrls[index] || null}
                            onValueChange={(url) => {
                              setPanelImageUrls(prev => {
                                const next = [...prev]
                                next[index] = url || ''
                                return next
                              })
                            }}
                            onUpload={async (file) => {
                              setUploadingPanelIndex(index)
                              try {
                                const url = await uploadEquipmentPhoto(file, 'equipment/panels')
                                if (url) {
                                  setPanelImageUrls(prev => {
                                    const next = [...prev]
                                    next[index] = url
                                    return next
                                  })
                                  return url
                                }
                              } catch (err: any) {
                                setError(`Panel Photo Upload Error: ${err.message}`)
                              } finally {
                                setUploadingPanelIndex(null)
                              }
                            }}
                            disabled={uploadingPanelIndex === index}
                            fileNamePrefix={`solar_panels_${index + 1}`}
                            subtext="Take photo of installed solar PV panels array or upload from gallery."
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Grand Total PV Capacity Calculation Cell */}
                {(() => {
                  const grandWatts = panelWattages.slice(0, noOfPanelBrands).reduce((sum, w, idx) => sum + (Number(w) || 0) * (Number(noOfPanelsList[idx]) || 0), 0)
                  const grandKw = grandWatts / 1000
                  const grandPanels = noOfPanelsList.slice(0, noOfPanelBrands).reduce((sum, n) => sum + (Number(n) || 0), 0)

                  return (
                    <div className="bg-gradient-to-r from-amber-100/90 via-amber-50 to-orange-100/80 p-3.5 rounded-xl border-2 border-amber-400 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs">
                      <div className="space-y-0.5">
                        <p className="text-xs font-bold text-[#002868] uppercase tracking-wide flex items-center gap-1.5">
                          <Zap className="w-4 h-4 text-amber-600" />
                          Grand Total PV Capacity
                        </p>
                        <p className="text-[11px] text-amber-800 font-medium">
                          Calculated across {noOfPanelBrands} panel brand group{noOfPanelBrands > 1 ? 's' : ''} ({grandPanels} total panels)
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="px-3.5 py-1.5 bg-white rounded-lg border-2 border-amber-400 font-mono font-bold text-sm text-amber-950 shadow-xs flex items-center gap-2">
                          <span className="text-base text-[#002868]">{grandKw.toFixed(2)} kW</span>
                          <span className="text-[11px] text-amber-700 font-normal">({grandWatts.toLocaleString()} W)</span>
                        </div>
                      </div>
                    </div>
                  )
                })()}
              </div>

              {/* Mounting Structure, Earthing & Protection Specs */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <p className="text-xs font-bold text-[#002868] uppercase tracking-wide">{isGridTied ? '4.' : '5.'} Mounting Structure, Protection &amp; Installation Specs</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Structure Type <span className="text-red-500">*</span></Label>
                    <Select value={structureType} onValueChange={(val) => setStructureType(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select structure..." />
                      </SelectTrigger>
                      <SelectContent>
                        {STRUCTURE_TYPES.map((st) => (
                          <SelectItem key={st} value={st}>{st}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Structure Material <span className="text-red-500">*</span></Label>
                    <Select value={structureMaterial} onValueChange={(val) => setStructureMaterial(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select material..." />
                      </SelectTrigger>
                      <SelectContent>
                        {STRUCTURE_MATERIALS.map((sm) => (
                          <SelectItem key={sm} value={sm}>{sm}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Earthing Protection <span className="text-red-500">*</span></Label>
                    <Select value={earthing} onValueChange={(val) => setEarthing(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select earthing..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Both">Both AC &amp; DC Earthing</SelectItem>
                        <SelectItem value="AC">AC Earthing Only</SelectItem>
                        <SelectItem value="DC">DC Earthing Only</SelectItem>
                        <SelectItem value="None">None / Not Installed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-amber-900">System Installation Date <span className="text-red-500">*</span></Label>
                    <DateInput
                      value={systemInstallationDate}
                      onChange={(e) => setSystemInstallationDate(e.target.value)}
                      className="h-9"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-rose-700">Lightening Arrestor <span className="text-red-500">*</span></Label>
                    <Select value={lightningArrestor} onValueChange={(val) => setLightningArrestor(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white border-rose-300">
                        <SelectValue placeholder="Select arrestor status..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Not Installed">Not Installed</SelectItem>
                        <SelectItem value="Installed">Installed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-rose-700">Energy Analyzer <span className="text-red-500">*</span></Label>
                    <Select value={energyAnalyzer} onValueChange={(val) => setEnergyAnalyzer(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white border-rose-300">
                        <SelectValue placeholder="Select analyzer..." />
                      </SelectTrigger>
                      <SelectContent>
                        {ENERGY_ANALYZER_BRANDS.map((ea) => (
                          <SelectItem key={ea} value={ea}>{ea}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              </>
              )}
            </div>
          )}

          {activeTab === 'audit' && !isPromo && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl">
                <p className="text-xs font-bold text-amber-950">Technical Inspection Checklist (Part 3)</p>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  Inspect the physical equipment health &amp; safety earthing values before submitting to the O&amp;M Manager.
                </p>
              </div>

              {/* Physical Audit Checklist Table */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <p className="text-xs font-bold text-[#002868] uppercase tracking-wide">
                  {isGridTied ? '6-Point Physical Audit (Grid-Tied System)' : '7-Point Physical Audit'}
                </p>
                
                <div className={cn("grid grid-cols-1 sm:grid-cols-2 gap-3", isGridTied ? "md:grid-cols-3" : "md:grid-cols-4")}>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">1. Inverter Condition <span className="text-red-500">*</span></Label>
                    <Select value={inverterStatus} onValueChange={(val) => setInverterStatus(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select status..." />
                      </SelectTrigger>
                      <SelectContent>
                        {AUDIT_STATUSES.map((st) => (
                          <SelectItem key={st} value={st}>{st}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">2. PV Panels Status <span className="text-red-500">*</span></Label>
                    <Select value={panelStatus} onValueChange={(val) => setPanelStatus(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select status..." />
                      </SelectTrigger>
                      <SelectContent>
                        {AUDIT_STATUSES.map((st) => (
                          <SelectItem key={st} value={st}>{st}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {!isGridTied && (
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">3. Battery Storage Status <span className="text-red-500">*</span></Label>
                      <Select value={batteryStatus} onValueChange={(val) => setBatteryStatus(val || '')}>
                        <SelectTrigger className="h-9 text-xs bg-white">
                          <SelectValue placeholder="Select status..." />
                        </SelectTrigger>
                        <SelectContent>
                          {AUDIT_STATUSES.map((st) => (
                            <SelectItem key={st} value={st}>{st}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">{isGridTied ? '3.' : '4.'} Structure &amp; GI Material <span className="text-red-500">*</span></Label>
                    <Select value={structureStatus} onValueChange={(val) => setStructureStatus(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select status..." />
                      </SelectTrigger>
                      <SelectContent>
                        {AUDIT_STATUSES.map((st) => (
                          <SelectItem key={st} value={st}>{st}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">{isGridTied ? '4.' : '5.'} Cabling &amp; Conduits <span className="text-red-500">*</span></Label>
                    <Select value={cableStatus} onValueChange={(val) => setCableStatus(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select status..." />
                      </SelectTrigger>
                      <SelectContent>
                        {AUDIT_STATUSES.map((st) => (
                          <SelectItem key={st} value={st}>{st}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">{isGridTied ? '5.' : '6.'} Earthing &amp; Protection <span className="text-red-500">*</span></Label>
                    <Select value={earthingStatus} onValueChange={(val) => setEarthingStatus(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select status..." />
                      </SelectTrigger>
                      <SelectContent>
                        {AUDIT_STATUSES.map((st) => (
                          <SelectItem key={st} value={st}>{st}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">{isGridTied ? '6.' : '7.'} Breakers &amp; Switchgear <span className="text-red-500">*</span></Label>
                    <Select value={breakerStatus} onValueChange={(val) => setBreakerStatus(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select status..." />
                      </SelectTrigger>
                      <SelectContent>
                        {AUDIT_STATUSES.map((st) => (
                          <SelectItem key={st} value={st}>{st}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Safety Earthing Readings */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <p className="text-xs font-bold text-[#002868] uppercase tracking-wide">Safety Earthing Parameters</p>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">AC Earthing (Ω) <span className="text-red-500">*</span></Label>
                    <Input
                      type="number"
                      step="0.1"
                      value={earthingAcOhms}
                      onChange={(e) => setEarthingAcOhms(e.target.value)}
                      placeholder="e.g. 0.6"
                      className="h-9 text-xs font-mono bg-white font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">DC Earthing (Ω) <span className="text-red-500">*</span></Label>
                    <Input
                      type="number"
                      step="0.1"
                      value={earthingDcOhms}
                      onChange={(e) => setEarthingDcOhms(e.target.value)}
                      placeholder="e.g. 0.8"
                      className="h-9 text-xs font-mono bg-white font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Earthing Inspection Date <span className="text-red-500">*</span></Label>
                    <DateInput
                      value={earthingLastCheck}
                      onChange={(e) => setEarthingLastCheck(e.target.value)}
                      className="h-9"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Lightning Protection <span className="text-red-500">*</span></Label>
                    <Select value={lightningProtection} onValueChange={(val) => setLightningProtection(val || '')}>
                      <SelectTrigger className="h-9 text-xs bg-white">
                        <SelectValue placeholder="Select protection status..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Installed">Installed &amp; Tested</SelectItem>
                        <SelectItem value="Not Installed">Not Installed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="border-t border-line pt-4 flex flex-col sm:flex-row justify-between items-center gap-2">
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting || isSavingDraft} className="text-xs">
                Cancel
              </Button>
              {activeTab === 'audit' && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleBackToSpecs}
                  disabled={isSubmitting || isSavingDraft}
                  className="text-xs font-semibold text-slate-700 hover:bg-slate-100 border-slate-300 gap-1.5"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to Specs
                </Button>
              )}
            </div>

            {activeTab === 'specs' ? (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSavingDraft || isSubmitting}
                  onClick={() => handleSaveSpecsDraft(false)}
                  className="text-xs border-amber-300 text-amber-900 bg-amber-50 hover:bg-amber-100 font-bold gap-1.5 cursor-pointer shadow-2xs"
                >
                  {isSavingDraft ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5 text-amber-600" />}
                  Save Specs Draft
                </Button>
                <Button
                  key="next-btn"
                  type="button"
                  disabled={isSavingDraft || isSubmitting}
                  onClick={handleGoNext}
                  className="bg-[#135d86] hover:bg-[#f16232] text-white font-bold text-xs gap-2 px-6 shadow-md cursor-pointer transition-colors"
                >
                  {isSavingDraft ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  {isPromo ? 'Save & Move Next' : 'Save & Go Next'} <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            ) : (
              <Button
                key="submit-btn"
                type="submit"
                disabled={isSubmitting || isSavingDraft}
                className="bg-[#135d86] hover:bg-[#f16232] text-white font-bold text-xs gap-2 px-6 shadow-md cursor-pointer transition-colors"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Submitting to O&amp;M Manager...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Submit Audit to O&amp;M Manager
                  </>
                )}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
