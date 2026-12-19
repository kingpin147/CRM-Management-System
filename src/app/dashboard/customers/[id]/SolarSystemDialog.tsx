'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DateInput } from '@/components/ui/date-input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { saveSolarSystem } from './actions'
import { AutoSuggestInput } from '@/components/ui/auto-suggest-input'
import { formatDiscoRefNo, cn } from '@/lib/utils'
import { INVERTER_SIZES, INVERTER_BRANDS, PANEL_BRANDS, BATTERY_BRANDS, PV_DG_CONTROLLER_BRANDS, ENERGY_ANALYZER_BRANDS, DATALOGGER_BRANDS } from '@/lib/solar-constants'
import { Camera, UploadCloud, Loader2, Image as ImageIcon, CheckCircle2, Trash2, ShieldCheck, Zap, Activity } from 'lucide-react'
import { CameraPhotoCapture } from '@/components/ui/CameraPhotoCapture'

const DISCO_LIST = ['LESCO', 'IESCO', 'K-Electric', 'FESCO', 'MEPCO', 'PESCO', 'GEPCO', 'QESCO', 'HESCO', 'SEPCO', 'TESCO', 'Other']

export function SolarSystemDialog({
  customerId,
  solarSystem,
  defaultMonitoringTime,
}: {
  customerId: string
  solarSystem?: any
  defaultMonitoringTime?: string
}) {
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  // Inverter Specs
  const isCustomInvInitial = Boolean(solarSystem?.inverterBrand && !INVERTER_BRANDS.includes(solarSystem.inverterBrand))
  const [inverterBrand, setInverterBrand] = React.useState(isCustomInvInitial ? 'Other' : (solarSystem?.inverterBrand || ''))
  const [customInverterBrand, setCustomInverterBrand] = React.useState(isCustomInvInitial ? solarSystem.inverterBrand : '')
  const [inverterType, setInverterType] = React.useState(solarSystem?.inverterType || '')
  const [monitoringTime, setMonitoringTime] = React.useState<string>(defaultMonitoringTime || '')
  const isGridTied = (monitoringTime || '').trim().toLowerCase() === 'grid tied' || (monitoringTime || '').trim() === '24 hours' || inverterType === 'OnGrid'

  const [inverterPhase, setInverterPhase] = React.useState(solarSystem?.inverterPhase || '')
  const [inverterCategory, setInverterCategory] = React.useState(solarSystem?.inverterCategory || '')
  const [inverterSize, setInverterSize] = React.useState(solarSystem?.inverterSize || '')
  const [inverterSerials, setInverterSerials] = React.useState<string[]>(solarSystem?.inverterSerials?.length ? solarSystem.inverterSerials : [solarSystem?.inverterSerial || ''])
  const [noOfInverters, setNoOfInverters] = React.useState<number>(solarSystem?.noOfInverters ?? 0)
  const [inverterWarrantyEnds, setInverterWarrantyEnds] = React.useState<string[]>(
    solarSystem?.inverterWarrantyEnds?.length
      ? solarSystem.inverterWarrantyEnds.map((d: any) => d ? new Date(d).toISOString().split('T')[0] : '')
      : [solarSystem?.inverterWarrantyEnd ? new Date(solarSystem.inverterWarrantyEnd).toISOString().split('T')[0] : '']
  )

  // Section 2 Additions: PV DG Controller & Datalogger
  const [pvDgController, setPvDgController] = React.useState<string>(solarSystem?.pvDgController || '')
  const [pvDgControllerBrand, setPvDgControllerBrand] = React.useState<string>(solarSystem?.pvDgControllerBrand || '')
  const [datalogger, setDatalogger] = React.useState<string>(solarSystem?.datalogger || '')
  const [dataloggerBrand, setDataloggerBrand] = React.useState<string>(solarSystem?.dataloggerBrand || '')
  const [monitoringEcosystem, setMonitoringEcosystem] = React.useState<string>(solarSystem?.monitoringEcosystem || '')
  const [breakerName, setBreakerName] = React.useState<string>(solarSystem?.breakerName || '')

  const [inverterUsername, setInverterUsername] = React.useState(solarSystem?.inverterUsername || '')
  const [inverterPassword, setInverterPassword] = React.useState(solarSystem?.inverterPassword || '')
  const [inverterInvoiceUrl, setInverterInvoiceUrl] = React.useState(solarSystem?.inverterInvoiceUrl || '')
  const [uploadingInverterInvoice, setUploadingInverterInvoice] = React.useState(false)

  // Panels Specs
  const [panelBrand, setPanelBrand] = React.useState(solarSystem?.panelBrand || '')
  const [panelType, setPanelType] = React.useState(solarSystem?.panelType || '')
  const [panelTechnology, setPanelTechnology] = React.useState(solarSystem?.panelTechnology || '')
  const [panelWattage, setPanelWattage] = React.useState<number>(solarSystem?.panelWattage ?? 0)
  const [noOfPanels, setNoOfPanels] = React.useState<number>(solarSystem?.noOfPanels ?? 0)
  const [panelWarrantyEnd, setPanelWarrantyEnd] = React.useState(
    solarSystem?.panelWarrantyEnd ? new Date(solarSystem.panelWarrantyEnd).toISOString().split('T')[0] : ''
  )

  // Battery Specs & Grid
  const isCustomBatInitial = Boolean(solarSystem?.batteryBrand && !BATTERY_BRANDS.includes(solarSystem.batteryBrand))
  const [batteryBrand, setBatteryBrand] = React.useState(isCustomBatInitial ? 'Other' : (solarSystem?.batteryBrand || ''))
  const [customBatteryBrand, setCustomBatteryBrand] = React.useState(isCustomBatInitial ? solarSystem.batteryBrand : '')
  const [batteryType, setBatteryType] = React.useState(solarSystem?.batteryType || '')
  const [batteryCategory, setBatteryCategory] = React.useState(solarSystem?.batteryCategory || '')
  const [noOfBatteries, setNoOfBatteries] = React.useState<number>(solarSystem?.noOfBatteries ?? 0)
  const [batterySerials, setBatterySerials] = React.useState<string[]>(solarSystem?.batterySerials?.length ? solarSystem.batterySerials : [solarSystem?.batterySerial || ''])
  const [batteryWarrantyEnds, setBatteryWarrantyEnds] = React.useState<string[]>(
    solarSystem?.batteryWarrantyEnds?.length
      ? solarSystem.batteryWarrantyEnds.map((d: any) => d ? new Date(d).toISOString().split('T')[0] : '')
      : [solarSystem?.batteryWarrantyEnd ? new Date(solarSystem.batteryWarrantyEnd).toISOString().split('T')[0] : '']
  )

  // Utility & Protection
  const [disco, setDisco] = React.useState(solarSystem?.disco || '')
  const [discoRefNo, setDiscoRefNo] = React.useState(solarSystem?.discoRefNo || '')
  const [noOfMeters, setNoOfMeters] = React.useState<number>(() => {
    const refs = solarSystem?.discoRefNos?.length ? solarSystem.discoRefNos : (solarSystem?.discoRefNo ? [solarSystem.discoRefNo] : [])
    return Math.max(1, Number(solarSystem?.noOfMeters) || refs.length || 1)
  })
  const [discoRefNos, setDiscoRefNos] = React.useState<string[]>(() => {
    const refs = solarSystem?.discoRefNos?.length ? [...solarSystem.discoRefNos] : (solarSystem?.discoRefNo ? [solarSystem.discoRefNo] : [''])
    const count = Math.max(1, Number(solarSystem?.noOfMeters) || refs.length || 1)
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
  const [meterType, setMeterType] = React.useState(solarSystem?.meterType || '')
  const [meterPhase, setMeterPhase] = React.useState(solarSystem?.meterPhase || '')
  const [zeroExportDevice, setZeroExportDevice] = React.useState(
    solarSystem?.zeroExportDevice == null ? '' : (solarSystem.zeroExportDevice ? 'Installed' : 'Not Installed')
  )
  const [netMetering, setNetMetering] = React.useState(solarSystem?.netMetering || '')
  const [lightningArrestor, setLightningArrestor] = React.useState(solarSystem?.lightningArrestor || '')
  const [energyAnalyzer, setEnergyAnalyzer] = React.useState(solarSystem?.energyAnalyzer || '')
  const [structureType, setStructureType] = React.useState(solarSystem?.structureType || '')

  React.useEffect(() => {
    if (solarSystem) {
      setInverterBrand(solarSystem.inverterBrand || '')
      setInverterType(solarSystem.inverterType || '')
      setInverterPhase(solarSystem.inverterPhase || '')
      setInverterCategory(solarSystem.inverterCategory || '')
      setInverterSize(solarSystem.inverterSize || '')
      setNoOfInverters(solarSystem.noOfInverters ?? 0)
      setInverterSerials(solarSystem.inverterSerials?.length ? solarSystem.inverterSerials : [solarSystem.inverterSerial || ''])
      setInverterWarrantyEnds(solarSystem.inverterWarrantyEnds?.length ? solarSystem.inverterWarrantyEnds.map((d: any) => d ? new Date(d).toISOString().split('T')[0] : '') : [solarSystem.inverterWarrantyEnd ? new Date(solarSystem.inverterWarrantyEnd).toISOString().split('T')[0] : ''])

      setPvDgController(solarSystem.pvDgController || '')
      setPvDgControllerBrand(solarSystem.pvDgControllerBrand || '')
      setDatalogger(solarSystem.datalogger || '')
      setDataloggerBrand(solarSystem.dataloggerBrand || '')
      setMonitoringEcosystem(solarSystem.monitoringEcosystem || '')
      setBreakerName(solarSystem.breakerName || '')

      setPanelBrand(solarSystem.panelBrand || '')
      setPanelType(solarSystem.panelType || '')
      setPanelTechnology(solarSystem.panelTechnology || '')
      setPanelWattage(solarSystem.panelWattage ?? 0)
      setNoOfPanels(solarSystem.noOfPanels ?? 0)
      setPanelWarrantyEnd(solarSystem.panelWarrantyEnd ? new Date(solarSystem.panelWarrantyEnd).toISOString().split('T')[0] : '')

      setBatteryBrand(solarSystem.batteryBrand || '')
      setBatteryType(solarSystem.batteryType || '')
      setBatteryCategory(solarSystem.batteryCategory || '')
      setNoOfBatteries(solarSystem.noOfBatteries ?? 0)
      setBatterySerials(solarSystem.batterySerials?.length ? solarSystem.batterySerials : [solarSystem.batterySerial || ''])
      setBatteryWarrantyEnds(solarSystem.batteryWarrantyEnds?.length ? solarSystem.batteryWarrantyEnds.map((d: any) => d ? new Date(d).toISOString().split('T')[0] : '') : [solarSystem.batteryWarrantyEnd ? new Date(solarSystem.batteryWarrantyEnd).toISOString().split('T')[0] : ''])

      setDisco(solarSystem.disco || '')
      setDiscoRefNo(solarSystem.discoRefNo || '')
      const refs: string[] = solarSystem.discoRefNos?.length
        ? [...solarSystem.discoRefNos]
        : (solarSystem.discoRefNo ? [solarSystem.discoRefNo] : [''])
      const count = Math.max(1, Number(solarSystem.noOfMeters) || refs.length || 1)
      while (refs.length < count) refs.push('')
      setNoOfMeters(count)
      setDiscoRefNos(refs.slice(0, count))
      setMeterType(solarSystem.meterType || '')
      setMeterPhase(solarSystem.meterPhase || '')
      setZeroExportDevice(solarSystem.zeroExportDevice == null ? '' : (solarSystem.zeroExportDevice ? 'Installed' : 'Not Installed'))
      setNetMetering(solarSystem.netMetering || '')
      setLightningArrestor(solarSystem.lightningArrestor || '')
      setEnergyAnalyzer(solarSystem.energyAnalyzer || '')
      setStructureType(solarSystem.structureType || '')

      setInverterUsername(solarSystem.inverterUsername || '')
      setInverterPassword(solarSystem.inverterPassword || '')
      setInverterInvoiceUrl(solarSystem.inverterInvoiceUrl || '')

      setInverterImageUrls(solarSystem.inverterImages?.length ? solarSystem.inverterImages : [])
      setBatteryImageUrls(solarSystem.batteryImages?.length ? solarSystem.batteryImages : [])
      setPanelImageUrl(solarSystem.panelImages?.[0] || '')
    }
  }, [solarSystem])

  // Equipment Photos (Uploaded to Cloudflare R2 Cloud)
  const [inverterImageFile, setInverterImageFile] = React.useState<File | null>(null)
  const [batteryImageFile, setBatteryImageFile] = React.useState<File | null>(null)
  const [panelImageFile, setPanelImageFile] = React.useState<File | null>(null)
  
  const [inverterImageUrls, setInverterImageUrls] = React.useState<string[]>(solarSystem?.inverterImages?.length ? solarSystem.inverterImages : [])
  const [batteryImageUrls, setBatteryImageUrls] = React.useState<string[]>(solarSystem?.batteryImages?.length ? solarSystem.batteryImages : [])
  const [panelImageUrl, setPanelImageUrl] = React.useState<string>(solarSystem?.panelImages?.[0] || '')

  const [uploadingInverterIndex, setUploadingInverterIndex] = React.useState<number | null>(null)
  const [uploadingBatteryIndex, setUploadingBatteryIndex] = React.useState<number | null>(null)
  const [uploadingPanel, setUploadingPanel] = React.useState(false)

  // Upload file helper using R2 Cloud storage endpoint
  async function uploadToR2Cloud(file: File, folder: string): Promise<string | null> {
    const data = new FormData()
    data.append('file', file)
    data.append('folder', folder)

    const res = await fetch('/api/upload/r2', {
      method: 'POST',
      body: data,
    })

    if (!res.ok) {
      const err = await res.json()
      throw new Error(err.error || 'Failed to upload image to Cloudflare R2 Cloud.')
    }

    const result = await res.json()
    return result.url
  }

  async function handleInverterFileChange(e: React.ChangeEvent<HTMLInputElement>, index: number) {
    const file = e.target.files?.[0]
    if (!file) return
    setInverterImageFile(file)
    setUploadingInverterIndex(index)
    setError(null)

    try {
      const url = await uploadToR2Cloud(file, 'equipment/inverters')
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

  async function handleBatteryFileChange(e: React.ChangeEvent<HTMLInputElement>, index: number) {
    const file = e.target.files?.[0]
    if (!file) return
    setBatteryImageFile(file)
    setUploadingBatteryIndex(index)
    setError(null)

    try {
      const url = await uploadToR2Cloud(file, 'equipment/batteries')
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

  async function handlePanelFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setPanelImageFile(file)
    setUploadingPanel(true)
    setError(null)

    try {
      const url = await uploadToR2Cloud(file, 'equipment/panels')
      if (url) {
        setPanelImageUrl(url)
      }
    } catch (err: any) {
      setError(`Panel Photo Upload Error: ${err.message}`)
    } finally {
      setUploadingPanel(false)
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      // Direct R2 Cloud uploads if files were picked but not yet processed
      // Note: For multi arrays we don't upload directly in handleSave if we already update state
      let finalInvUrl = null
      if (inverterImageFile) {
        finalInvUrl = await uploadToR2Cloud(inverterImageFile, 'equipment/inverters') || ''
      }

      let finalBatUrl = null
      if (batteryImageFile) {
        finalBatUrl = await uploadToR2Cloud(batteryImageFile, 'equipment/batteries') || ''
      }

      let finalPanelUrl = panelImageUrl
      if (panelImageFile && !finalPanelUrl) {
        finalPanelUrl = await uploadToR2Cloud(panelImageFile, 'equipment/panels') || ''
      }

      const formData = new FormData()
      formData.append('customerId', customerId)
      const effectiveInverterBrand = inverterBrand === 'Other' && customInverterBrand.trim()
        ? customInverterBrand.trim()
        : inverterBrand
      formData.append('inverterBrand', effectiveInverterBrand)
      formData.append('inverterType', inverterType)
      formData.append('inverterPhase', inverterPhase)
      formData.append('inverterCategory', inverterCategory)
      formData.append('inverterSize', inverterSize)
      formData.append('inverterSerials', JSON.stringify(inverterSerials.slice(0, noOfInverters)))
      formData.append('noOfInverters', String(noOfInverters))
      formData.append('inverterWarrantyEnds', JSON.stringify(inverterWarrantyEnds.slice(0, noOfInverters)))
      formData.append('inverterUsername', inverterUsername)
      formData.append('inverterPassword', inverterPassword)
      formData.append('inverterInvoiceUrl', inverterInvoiceUrl)
      formData.append('pvDgController', pvDgController)
      if (pvDgControllerBrand) formData.append('pvDgControllerBrand', pvDgControllerBrand)
      formData.append('datalogger', datalogger)
      if (dataloggerBrand) formData.append('dataloggerBrand', dataloggerBrand)
      if (monitoringEcosystem) formData.append('monitoringEcosystem', monitoringEcosystem)
      formData.append('breakerName', breakerName)

      formData.append('panelBrand', panelBrand)
      formData.append('panelType', panelType)
      formData.append('panelTechnology', panelTechnology)
      formData.append('panelWattage', String(panelWattage))
      formData.append('noOfPanels', String(noOfPanels))
      if (panelWarrantyEnd) formData.append('panelWarrantyEnd', panelWarrantyEnd)

      formData.append('monitoringTime', monitoringTime)

      const effectiveBatteryBrand = batteryBrand === 'Other' && customBatteryBrand.trim()
        ? customBatteryBrand.trim()
        : batteryBrand
      formData.append('batteryBrand', effectiveBatteryBrand)
      formData.append('batteryType', batteryType)
      formData.append('batteryCategory', batteryCategory)
      formData.append('noOfBatteries', String(noOfBatteries))
      formData.append('batterySerials', JSON.stringify(batterySerials.slice(0, noOfBatteries)))
      formData.append('batteryWarrantyEnds', JSON.stringify(batteryWarrantyEnds.slice(0, noOfBatteries)))

      formData.append('disco', disco)
      const cleanDiscoRefs = discoRefNos.slice(0, noOfMeters).map((v) => v.trim()).filter(Boolean)
      formData.append('noOfMeters', String(noOfMeters))
      formData.append('discoRefNos', JSON.stringify(cleanDiscoRefs))
      formData.append('discoRefNo', cleanDiscoRefs[0] || discoRefNo)
      formData.append('meterType', meterType)
      formData.append('meterPhase', meterPhase)
      formData.append('zeroExportDevice', zeroExportDevice)
      formData.append('netMetering', netMetering)
      formData.append('lightningArrestor', lightningArrestor)
      formData.append('energyAnalyzer', energyAnalyzer)
      if (structureType) formData.append('structureType', structureType)

      formData.append('inverterImageUrls', JSON.stringify(inverterImageUrls.slice(0, noOfInverters)))
      formData.append('batteryImageUrls', JSON.stringify(isGridTied ? [] : batteryImageUrls.slice(0, noOfBatteries)))
      if (panelImageUrl) formData.append('panelImageUrls', JSON.stringify([panelImageUrl]))

      const res = await saveSolarSystem(formData)
      setLoading(false)

      if (res?.error) {
        setError(res.error)
      } else {
        setOpen(false)
        router.refresh()
      }
    } catch (err: any) {
      console.error('Save Solar Specs Error:', err)
      setError(err?.message || 'Failed to save solar system specifications.')
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" className="bg-[#135d86] hover:bg-[#f16232] text-white font-bold text-xs shadow-xs cursor-pointer" />}>
        {solarSystem ? 'Edit System Specs' : '+ Add Solar System Specs'}
      </DialogTrigger>
      <DialogContent className="sm:max-w-3xl md:max-w-4xl lg:max-w-5xl xl:max-w-6xl bg-white border border-[var(--color-line)] shadow-premium rounded-2xl p-6 max-h-[90vh] overflow-y-auto">
        <DialogHeader className="space-y-1 text-left pb-2 border-b border-[var(--color-line)]">
          <DialogTitle className="text-xl font-display font-bold text-[var(--color-graphite)]">
            {solarSystem ? 'Edit Solar System Specifications' : 'Configure Solar System Specs'}
          </DialogTitle>
          <DialogDescription className="text-sm text-[var(--color-slate-custom)]">
            Configure inverter hardware, solar panels array, battery energy storage, net metering specs, and upload R2 equipment photos.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-5 pt-3">
          {error && (
            <div className="p-3 text-xs bg-destructive/10 border border-destructive/20 text-destructive rounded-lg font-medium">
              {error}
            </div>
          )}

          {/* 2-Column Horizontal Desktop Layout */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left Column: Inverters & Solar Panels */}
            <div className="space-y-5">
              {/* 1. Inverter Section */}
              <div className="space-y-3 bg-slate-50/60 p-4 rounded-xl border border-slate-200/80">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--color-amber)]">1. Inverter Specifications & Photo</h4>
                  {inverterImageUrls.some(Boolean) && (
                    <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Photo Uploaded
                    </span>
                  )}
                </div>

                <div className={cn("grid gap-3", inverterBrand === 'Other' ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-3")}>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[var(--color-ink)]">Brand</Label>
                    <AutoSuggestInput
                      value={inverterBrand}
                      onChange={setInverterBrand}
                      options={INVERTER_BRANDS}
                      placeholder="Type or select brand..."
                      className="h-9 text-xs bg-white"
                    />
                  </div>
                  {inverterBrand === 'Other' && (
                    <div className="space-y-1 animate-in fade-in duration-200">
                      <Label className="text-xs font-semibold text-sky-800">Specify Brand</Label>
                      <Input
                        value={customInverterBrand}
                        onChange={(e) => setCustomInverterBrand(e.target.value)}
                        placeholder="Enter brand name"
                        className="h-9 text-xs bg-white border-sky-300 focus:border-sky-500"
                        autoFocus
                      />
                    </div>
                  )}
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[var(--color-ink)]">Type</Label>
                    <select
                      value={inverterType}
                      onChange={(e) => setInverterType(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white focus:ring-2 focus:ring-[var(--color-amber)]"
                    >
                      <option value="">Select Type...</option>
                      <option value="">Select monitoring time...</option>
                      <option value="Hybrid">Hybrid</option>
                      <option value="OnGrid">On-Grid</option>
                      <option value="OffGrid">Off-Grid</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[#002868]">Monitoring Time</Label>
                    <select
                      value={monitoringTime}
                      onChange={(e) => setMonitoringTime(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-semibold text-[var(--color-ink)] bg-white focus:ring-2 focus:ring-[var(--color-amber)]"
                    >
                      <option value="Hybrid">Hybrid</option>
                      <option value="Grid Tied">Grid Tied</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[var(--color-ink)]">Size / Capacity</Label>
                    <AutoSuggestInput
                      value={inverterSize}
                      onChange={setInverterSize}
                      options={INVERTER_SIZES}
                      placeholder="Type or select size..."
                      className="h-9 text-xs bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[var(--color-ink)]">Phase</Label>
                    <select
                      value={inverterPhase}
                      onChange={(e) => setInverterPhase(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
                    >
                      <option value="">Select Phase...</option>
                      <option value="Single Phase">Single Phase</option>
                      <option value="Three Phase">Three Phase</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[var(--color-ink)]">Category</Label>
                    <select
                      value={inverterCategory}
                      onChange={(e) => setInverterCategory(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
                    >
                      <option value="">Select Category...</option>
                      <option value="Low Voltage">Low Voltage</option>
                      <option value="High Voltage">High Voltage</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-[#002868]">No. of Inverters *</Label>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setNoOfInverters(prev => Math.max(0, prev - 1))}
                        className="h-9 w-9 text-base font-bold bg-slate-100 hover:bg-slate-200 border-slate-300 cursor-pointer"
                      >
                        -
                      </Button>
                      <Input
                        type="number"
                        min={1}
                        max={20}
                        placeholder="Enter count"
                        value={noOfInverters || ''}
                        onChange={(e) => setNoOfInverters(Math.max(0, Number(e.target.value) || 0))}
                        className="h-9 text-xs border-[var(--color-line)] bg-white font-mono text-center font-bold"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setNoOfInverters(prev => Math.min(20, prev + 1))}
                        className="h-9 w-9 text-base font-bold bg-slate-100 hover:bg-slate-200 border-slate-300 cursor-pointer"
                      >
                        +
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[var(--color-ink)]">Breaker &amp; Switchgear Spec</Label>
                    <Input
                      value={breakerName}
                      onChange={(e) => setBreakerName(e.target.value)}
                      placeholder="e.g. Schneider / ABB AC/DC Breakers"
                      className="h-9 text-xs bg-white"
                    />
                  </div>
                </div>

                {/* PV DG Controller & Datalogger Status Options */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-200/80">
                  <div className="space-y-1.5 p-3 rounded-lg border border-slate-200 bg-white">
                    <Label className="text-xs font-bold text-[#002868]">PV DG Controller</Label>
                    <select
                      value={pvDgController}
                      onChange={(e) => setPvDgController(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
                    >
                      <option value="">Select status...</option>
                      <option value="Not Installed">Not Installed</option>
                      <option value="Installed">Installed</option>
                    </select>

                    {pvDgController === 'Installed' && (
                      <div className="pt-2 animate-fadeIn space-y-1">
                        <Label className="text-[11px] font-semibold text-slate-700">PV DG Controller Brand</Label>
                        <AutoSuggestInput
                          value={pvDgControllerBrand}
                          onChange={setPvDgControllerBrand}
                          options={PV_DG_CONTROLLER_BRANDS}
                          placeholder="Select/type brand (e.g. DSE, ComAp)..."
                          className="h-8 text-xs bg-slate-50"
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5 p-3 rounded-lg border border-slate-200 bg-white">
                    <Label className="text-xs font-bold text-[#002868]">Datalogger</Label>
                    <select
                      value={datalogger}
                      onChange={(e) => setDatalogger(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
                    >
                      <option value="">Select status...</option>
                      <option value="Not Installed">Not Installed</option>
                      <option value="Installed">Installed</option>
                    </select>
                  </div>
                </div>

                {/* Datalogger Hardware Card - ONLY SHOWS WHEN SELECTED INSTALLED */}
                {datalogger === 'Installed' && (
                  <div className="p-4 rounded-xl border border-sky-300 bg-sky-50/60 space-y-4 animate-fadeIn">
                    <div className="flex items-center justify-between pb-2 border-b border-sky-200">
                      <div>
                        <h4 className="text-xs font-bold text-[#002868] uppercase tracking-wide flex items-center gap-2">
                          <Zap className="h-4 w-4 text-sky-600" />
                          Datalogger Hardware &amp; Monitoring Ecosystem
                        </h4>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          Configure external datalogger hardware brand and monitoring ecosystem.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs font-semibold text-[#002868]">Datalogger Brand</Label>
                        <AutoSuggestInput
                          value={dataloggerBrand}
                          onChange={setDataloggerBrand}
                          options={DATALOGGER_BRANDS}
                          placeholder="Select/type brand (e.g. Huawei, GoodWe)..."
                          className="h-9 text-xs bg-white"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs font-semibold text-[#002868]">Monitoring / Ecosystem</Label>
                        <Input
                          value={monitoringEcosystem}
                          onChange={(e) => setMonitoringEcosystem(e.target.value)}
                          placeholder="Enter monitoring ecosystem..."
                          className="h-9 text-xs bg-white font-medium text-[#002868]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Inverter Portal Credentials - ALWAYS VISIBLE */}
                <div className="p-4 rounded-xl border border-sky-200 bg-sky-50/60 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-sky-200/80">
                    <div>
                      <h4 className="text-xs font-bold text-[#002868] uppercase tracking-wide flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-sky-600" />
                        Inverter Portal &amp; Monitoring Credentials
                      </h4>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        Inverter monitoring app / portal login credentials (e.g. FusionSolar, SEMS, SolisCloud)
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold text-[#002868]">Inverter User Name</Label>
                      <Input
                        value={inverterUsername}
                        onChange={(e) => setInverterUsername(e.target.value)}
                        placeholder="e.g. customer@gmail.com or portal username"
                        className="h-9 text-xs bg-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold text-[#002868]">Inverter Password</Label>
                      <Input
                        value={inverterPassword}
                        onChange={(e) => setInverterPassword(e.target.value)}
                        placeholder="e.g. Inverter portal password"
                        className="h-9 text-xs bg-white font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Inverter Invoice Snapshot (Always available for invoice record) */}
                <div className="pt-3 border-t border-slate-200/80">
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
                        const url = await uploadToR2Cloud(file, 'equipment/inverter-invoices')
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
                    subtext="Take clear snapshot or upload purchase invoice / warranty card."
                  />
                </div>

                {Array.from({ length: noOfInverters }).map((_, index) => (
                  <div key={`inverter-${index}`} className="mt-4 p-4 rounded-xl border border-amber-200/60 bg-amber-50/30 space-y-4">
                    <div className="flex items-center justify-between pb-2 border-b border-amber-200/60">
                      <h4 className="text-sm font-bold text-amber-900">
                        Inverter Unit {index + 1}
                      </h4>
                    </div>
                    
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold text-[var(--color-ink)]">Serial Number</Label>
                      <Input
                        value={inverterSerials[index] || ''}
                        onChange={(e) => {
                          const newSerials = [...inverterSerials];
                          newSerials[index] = e.target.value;
                          setInverterSerials(newSerials);
                        }}
                        placeholder="e.g. INV-01"
                        className="h-9 text-xs border-[var(--color-line)] bg-white font-mono"
                      />
                    </div>
                    
                    <div className="pt-2 border-t border-slate-200/80 space-y-3">
                      <div className="space-y-1">
                        <Label className="text-xs font-semibold text-amber-900">Warranty End Date</Label>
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

                      <CameraPhotoCapture
                        label={`Inverter #${index + 1} Hardware Photo`}
                        badge={`INV #${index + 1}`}
                        guideType="equipment"
                        compact
                        value={inverterImageUrls[index] || null}
                        onValueChange={(url) => {
                          const newUrls = [...inverterImageUrls]
                          newUrls[index] = url || ''
                          setInverterImageUrls(newUrls)
                        }}
                        onUpload={async (file) => {
                          setUploadingInverterIndex(index)
                          try {
                            const url = await uploadToR2Cloud(file, 'equipment/inverters')
                            if (url) {
                              const newUrls = [...inverterImageUrls]
                              newUrls[index] = url
                              setInverterImageUrls(newUrls)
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
              </div>

              {/* 2. PV Panels Section */}
              <div className="space-y-3 bg-slate-50/60 p-4 rounded-xl border border-slate-200/80">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--color-teal)]">2. PV Panels Array</h4>
                  {panelImageUrl && (
                    <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Photo Uploaded
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[var(--color-ink)]">Panel Brand</Label>
                    <AutoSuggestInput
                      value={panelBrand}
                      onChange={setPanelBrand}
                      options={PANEL_BRANDS}
                      placeholder="Type or select brand..."
                      className="h-9 text-xs bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[var(--color-ink)]">Technology</Label>
                    <select
                      value={panelTechnology}
                      onChange={(e) => setPanelTechnology(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
                    >
                      <option value="">Select Technology...</option>
                      <option value="Topcon">Topcon</option>
                      <option value="Mono Perc">Mono Perc</option>
                      <option value="HJT">HJT</option>
                      <option value="ABC">ABC</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[var(--color-ink)]">Wattage (W)</Label>
                    <Input
                      type="number"
                      min={0}
                      placeholder="585"
                      value={panelWattage || ''}
                      onChange={(e) => setPanelWattage(Math.max(0, Number(e.target.value) || 0))}
                      className="h-9 text-xs border-[var(--color-line)] bg-white font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[var(--color-ink)]">Qty Panels</Label>
                    <Input
                      type="number"
                      min={0}
                      placeholder="10"
                      value={noOfPanels || ''}
                      onChange={(e) => setNoOfPanels(Math.max(0, Number(e.target.value) || 0))}
                      className="h-9 text-xs border-[var(--color-line)] bg-white font-mono"
                    />
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-200/80 mt-2 space-y-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-amber-900">Panel Warranty End Date</Label>
                    <DateInput
                      value={panelWarrantyEnd}
                      onChange={(e) => setPanelWarrantyEnd(e.target.value)}
                      className="h-9"
                    />
                  </div>

                  <CameraPhotoCapture
                    label="Solar PV Panels Array Photo"
                    badge="PV PANELS"
                    guideType="equipment"
                    compact
                    value={panelImageUrl || null}
                    onValueChange={(url) => setPanelImageUrl(url || '')}
                    onUpload={async (file) => {
                      setUploadingPanel(true)
                      try {
                        const url = await uploadToR2Cloud(file, 'equipment/panels')
                        if (url) {
                          setPanelImageUrl(url)
                          return url
                        }
                      } catch (err: any) {
                        setError(`Panel Photo Upload Error: ${err.message}`)
                      } finally {
                        setUploadingPanel(false)
                      }
                    }}
                    disabled={uploadingPanel}
                    fileNamePrefix="solar_panels"
                    subtext="Take photo of installed solar PV panels array or upload from gallery."
                  />
                </div>
              </div>
            </div>

            {/* Right Column: Battery & Grid Section */}
            <div className="space-y-5">
              {/* 3. Battery Storage Section - Only for Hybrid / Non-Grid-Tied */}
              {!isGridTied && (
                <div className="space-y-3 bg-slate-50/60 p-4 rounded-xl border border-slate-200/80">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--color-graphite)]">3. Battery Storage</h4>
                    {batteryImageUrls.some(Boolean) && (
                      <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Photo Uploaded
                      </span>
                    )}
                  </div>

                  <div className={cn("grid gap-3", batteryBrand === 'Other' ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2")}>
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold text-[var(--color-ink)]">Battery Brand</Label>
                      <AutoSuggestInput
                        value={batteryBrand}
                        onChange={setBatteryBrand}
                        options={BATTERY_BRANDS}
                        placeholder="Type or select brand..."
                        className="h-9 text-xs bg-white"
                      />
                    </div>
                    {batteryBrand === 'Other' && (
                      <div className="space-y-1 animate-in fade-in duration-200">
                        <Label className="text-xs font-semibold text-sky-800">Specify Brand</Label>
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
                      <Label className="text-xs font-semibold text-[var(--color-ink)]">Battery Chemistry</Label>
                      <select
                        value={batteryType}
                        onChange={(e) => setBatteryType(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
                      >
                        <option value="">Select Chemistry...</option>
                        <option value="Lithium">Lithium LiFePO4</option>
                        <option value="Tubular">Tubular</option>
                        <option value="Lead Acid">Lead Acid</option>
                        <option value="Dry">Dry Cell</option>
                        <option value="None">None</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold text-[var(--color-ink)]">Category</Label>
                      <select
                        value={batteryCategory}
                        onChange={(e) => setBatteryCategory(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
                      >
                        <option value="">Select Category...</option>
                        <option value="Low Voltage">Low Voltage (48V)</option>
                        <option value="High Voltage">High Voltage</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-bold text-[#002868]">No. of Batteries</Label>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setNoOfBatteries(prev => Math.max(0, prev - 1))}
                          className="h-9 w-9 text-base font-bold bg-slate-100 hover:bg-slate-200 border-slate-300 cursor-pointer"
                        >
                          -
                        </Button>
                        <Input
                          type="number"
                          min={0}
                          max={20}
                          placeholder="Enter count"
                          value={noOfBatteries || ''}
                          onChange={(e) => setNoOfBatteries(Math.max(0, Number(e.target.value) || 0))}
                          className="h-9 text-xs border-[var(--color-line)] bg-white font-mono text-center font-bold"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setNoOfBatteries(prev => Math.min(20, prev + 1))}
                          className="h-9 w-9 text-base font-bold bg-slate-100 hover:bg-slate-200 border-slate-300 cursor-pointer"
                        >
                          +
                        </Button>
                      </div>
                    </div>
                  {Array.from({ length: noOfBatteries }).map((_, index) => (
                    <div key={`battery-${index}`} className="mt-4 p-4 rounded-xl border border-slate-300 bg-slate-50/50 space-y-4 col-span-2">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                        <h4 className="text-sm font-bold text-[#002868] flex items-center gap-2">
                          Battery Unit {index + 1}
                        </h4>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs font-semibold text-[var(--color-ink)]">Battery Serial Number</Label>
                        <Input
                          value={batterySerials[index] || ''}
                          onChange={(e) => {
                            const newSerials = [...batterySerials];
                            newSerials[index] = e.target.value;
                            setBatterySerials(newSerials);
                          }}
                          placeholder="e.g. BAT-01"
                          className="h-9 text-xs border-[var(--color-line)] bg-white font-mono"
                        />
                      </div>
                      
                      <div className="pt-2 border-t border-slate-200/80 space-y-3">
                        <div className="space-y-1">
                          <Label className="text-xs font-semibold text-amber-900">Warranty End Date</Label>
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

                        <CameraPhotoCapture
                          label={`Battery #${index + 1} Hardware Photo`}
                          badge={`BATTERY #${index + 1}`}
                          guideType="equipment"
                          compact
                          value={batteryImageUrls[index] || null}
                          onValueChange={(url) => {
                            const newUrls = [...batteryImageUrls]
                            newUrls[index] = url || ''
                            setBatteryImageUrls(newUrls)
                          }}
                          onUpload={async (file) => {
                            setUploadingBatteryIndex(index)
                            try {
                              const url = await uploadToR2Cloud(file, 'equipment/batteries')
                              if (url) {
                                const newUrls = [...batteryImageUrls]
                                newUrls[index] = url
                                setBatteryImageUrls(newUrls)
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
              </div>
            )}

              {/* 4. Net Metering & Utility Section */}
              <div className="space-y-3 bg-slate-50/60 p-4 rounded-xl border border-slate-200/80">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--color-graphite)]">{isGridTied ? '3.' : '4.'} DISCO Utility &amp; Net Metering</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[var(--color-ink)]">DISCO Utility Company</Label>
                    <AutoSuggestInput
                      value={disco}
                      onChange={setDisco}
                      options={DISCO_LIST}
                      placeholder="Type or select DISCO..."
                      className="h-9 text-xs bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[var(--color-ink)]">Number of Meters</Label>
                    <select
                      value={noOfMeters}
                      onChange={(e) => handleNoOfMetersChange(Number(e.target.value) || 1)}
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
                    >
                      <option value={1}>1 Meter</option>
                      <option value={2}>2 Meters</option>
                      <option value={3}>3 Meters</option>
                      <option value={4}>4 Meters</option>
                    </select>
                  </div>
                  {Array.from({ length: noOfMeters }).map((_, idx) => (
                    <div key={`solar-meter-${idx}`} className="space-y-1">
                      <Label className="text-xs font-semibold text-[var(--color-ink)]">
                        {disco || 'LESCO'} Consumer ID {noOfMeters > 1 ? `#${idx + 1}` : '#'}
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
                        className="h-9 text-xs border-[var(--color-line)] bg-white font-mono font-bold tracking-wider"
                      />
                    </div>
                  ))}
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[var(--color-ink)]">Meter Type</Label>
                    <select
                      value={meterType}
                      onChange={(e) => setMeterType(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
                    >
                      <option value="">Select meter type...</option>
                      <option value="Green Meter">Green Meter</option>
                      <option value="Non Green">Standard (Non Green)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[var(--color-ink)]">Meter Phase</Label>
                    <select
                      value={meterPhase}
                      onChange={(e) => setMeterPhase(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
                    >
                      <option value="">Select meter phase...</option>
                      <option value="Three Phase">Three Phase</option>
                      <option value="Single Phase">Single Phase</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-[#002868]">Net Metering / Net Billing</Label>
                    <select
                      value={netMetering}
                      onChange={(e) => setNetMetering(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
                    >
                      <option value="">Select status...</option>
                      <option value="Yes">Yes</option>
                      <option value="No">No</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-[#002868]">Zero Export Device</Label>
                    <select
                      value={zeroExportDevice}
                      onChange={(e) => setZeroExportDevice(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
                    >
                      <option value="">Select status...</option>
                      <option value="Installed">Installed</option>
                      <option value="Not Installed">Not Installed</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* 5. Protection & Safety Section */}
              <div className="space-y-3 bg-slate-50/60 p-4 rounded-xl border border-slate-200/80">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--color-graphite)]">5. Protection &amp; Safety Devices</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-[#002868]">Lightning Arrestor</Label>
                    <select
                      value={lightningArrestor}
                      onChange={(e) => setLightningArrestor(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
                    >
                      <option value="">Select status...</option>
                      <option value="Not Installed">Not Installed</option>
                      <option value="Installed">Installed</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-[#002868]">Energy Analyzer</Label>
                    <select
                      value={energyAnalyzer}
                      onChange={(e) => setEnergyAnalyzer(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--color-line)] text-xs font-medium text-[var(--color-ink)] bg-white"
                    >
                      <option value="">Select analyzer...</option>
                      {ENERGY_ANALYZER_BRANDS.map(b => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1 col-span-2">
                    <Label className="text-xs font-bold text-[#002868]">Structure Type</Label>
                    <Input
                      value={structureType}
                      onChange={(e) => setStructureType(e.target.value)}
                      placeholder="e.g. Elevated GI Structure, M.S. - Elevated Structure, etc."
                      className="h-9 text-xs bg-white"
                    />
                  </div>
                </div>
              </div>
            </div>

          <DialogFooter className="pt-3 flex justify-end gap-2 border-t border-[var(--color-line)]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={loading || uploadingInverterIndex !== null || uploadingBatteryIndex !== null || uploadingPanel}
              className="border-slate-300 text-slate-600 hover:bg-slate-100 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading || uploadingInverterIndex !== null || uploadingBatteryIndex !== null || uploadingPanel}
              className="bg-[#135d86] hover:bg-[#f16232] text-white font-bold text-xs shadow-xs flex items-center gap-1.5"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving Solar Specs...
                </>
              ) : (
                'Save Solar Specs & Photos'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
