'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import * as z from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DateInput } from '@/components/ui/date-input'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { createCustomer } from './actions'
import { uploadFile } from '@/utils/supabase/storage'
import { CustomerType } from '@prisma/client'
import { ChevronRight, ChevronLeft, CheckCircle2, Check, Sparkles, Loader2, AlertCircle, Download, FileText, Camera, UploadCloud, Image as ImageIcon, X, Users, Gift, Zap } from 'lucide-react'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { AutoSuggestInput } from '@/components/ui/auto-suggest-input'
import { CITIES_LIST, getAreasForCity, getSubAreasForArea } from '@/lib/pakistan-cities-areas'
import { formatDiscoRefNo } from '@/lib/utils'
import { SYSTEM_SIZES, MONITORING_PROMO_SIZES, INVERTER_SIZES, INVERTER_BRANDS, PANEL_BRANDS, BATTERY_BRANDS, IP_LIST, DISCO_LIST, STRUCTURE_TYPES, STRUCTURE_MATERIALS } from '@/lib/solar-constants'
import { calculatePackageBreakdown, getEligibleFreeMonths, calculateBillingDurationMonths, calculateNextBillingDate, isCustomCapacityTier, isMonitoringPromo, MONITORING_PROMO_PACKAGE } from '@/lib/pricing'
import { SectionHeader } from '@/components/ui/section-header'
import { CnicCameraCapture } from '@/components/ui/CnicCameraCapture'
import { CameraPhotoCapture } from '@/components/ui/CameraPhotoCapture'

import { customerSchema } from '@/schemas/customer'

export function CustomerForm({ users }: { users?: { id: string, fullName: string, role: string }[] }) {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<number>(1)
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [cnicFrontFile, setCnicFrontFile] = useState<File | null>(null)
  const [cnicBackFile, setCnicBackFile] = useState<File | null>(null)
  const [ntnDocFile, setNtnDocFile] = useState<File | null>(null)
  const [panelPhoto, setPanelPhoto] = useState<File | null>(null)
  const [successModalData, setSuccessModalData] = useState<{
    customerId: string
    fullName: string
    crfNumber: string
    totalAmount: number
  } | null>(null)

  const form = useForm<any>({
    resolver: zodResolver(customerSchema) as any,
    defaultValues: {
      fullName: '',
      customerType: '',
      contactNumber: '',
      pocNumber: '',
      email: '',
      cnic: '',
      cnicExpiry: '',
      passportNumber: '',
      ntnNumber: '',
      houseNo: '',
      streetNo: '',
      block: '',
      subArea: '',
      area: '',
      city: '',
      country: 'Pakistan',
      coordinates: '',
      address: '',
      signUpDate: '',
      customerStatus: 'SIGNUP_GENERATED',
      accountExecutiveId: 'none',
      accountExecutiveName: '',

      systemSizeKw: '',
      customSystemSize: '',
      customPrice: '',
      packageTier: '',
      billingType: '',
      monitoringTime: '',
      freeMonths: 0,
      monthlyBasePrice: 0,
      salesTaxAmount: 0,
      onboardingFee: 0,
      totalAmount: 0,
      paidAmount: 0,

      meterType: '',
      zeroExportDevice: '',
      disco: '',
      discoRefNo: '',
      inverterBrand: '',
      inverterType: '',
      inverterPhase: '',
      noOfInverters: '',
      inverterSerial: '',
      inverterCategory: '',
      inverterSize: '',
      inverterWarrantyExpiry: '',
      inverterUsername: '',
      inverterPassword: '',
      meterPhase: '',
      panelTechnology: '',
      panelBrand: '',
      panelWattage: '',
      noOfPanels: '',
      panelType: '',
      panelWarrantyExpiry: '',
      batteryCategory: '',
      batteryType: '',
      batteryBrand: '',
      noOfBatteries: '',
      batteryWarrantyExpiry: '',
      inverterIngressProtection: '',
      batteryIngressProtection: '',
      earthingType: '',
      earthingOhms: '',
      lastCheckDate: '',
      ingressProtection: '',
      structureType: '',
      structureMaterial: '',
      installationDate: '',

      installerName: '',
      installerCompany: '',
      installerAddress: '',
      installerContact: '',
      installerEmail: '',
      lastAuditDate: '',
      inverterAuditStatus: '',
      panelAuditStatus: '',
      batteryAuditStatus: '',
      structureAuditStatus: '',
      cableAuditStatus: '',
      earthingAuditStatus: '',
      breakersAuditStatus: '',
    },
  })

  const [noOfMeters, setNoOfMeters] = useState<number>(1)
  const [extraDiscoRefNos, setExtraDiscoRefNos] = useState<string[]>([])

  const handleNoOfMetersChange = (count: number) => {
    const valid = Math.max(1, Math.min(10, count || 1))
    setNoOfMeters(valid)
    setExtraDiscoRefNos((prev) => {
      const next = [...prev]
      while (next.length < valid - 1) next.push('')
      return next.slice(0, Math.max(0, valid - 1))
    })
  }

  // Dynamic Pricing Calculation from Centralized Pricing Engine
  const systemSizeKw   = form.watch('systemSizeKw')
  const customSystemSize = form.watch('customSystemSize')
  const customPrice    = form.watch('customPrice')
  const packageTier    = form.watch('packageTier')
  const isPromo        = isMonitoringPromo(packageTier)
  const isCustomCapacity = !isPromo && isCustomCapacityTier(systemSizeKw)
  const billingType    = form.watch('billingType')
  const monitoringTime = form.watch('monitoringTime')
  const isGridTied     = (monitoringTime || '').trim().toLowerCase() === 'grid tied' || (monitoringTime || '').trim() === '24 hours'
  const panelWattage   = form.watch('panelWattage') || 0
  const noOfPanels     = form.watch('noOfPanels')   || 0
  const totalPanelWattage = panelWattage * noOfPanels

  const freeMonthsValue = form.watch('freeMonths') || 0
  const eligibleFreeMonths = getEligibleFreeMonths(billingType, packageTier)

  // Keep Monitoring Promo fields & constraints synced
  useEffect(() => {
    if (isPromo) {
      if (billingType !== 'Monthly' && billingType !== 'Yearly') {
        form.setValue('billingType', 'Monthly')
      }
      if ((form.getValues('freeMonths') || 0) !== 0) {
        form.setValue('freeMonths', 0)
      }
      if (form.getValues('monitoringTime') !== 'Monitoring Only') {
        form.setValue('monitoringTime', 'Monitoring Only')
      }
      if (!MONITORING_PROMO_SIZES.includes(systemSizeKw || '')) {
        form.setValue('systemSizeKw', '1 - 5 kW')
      }
    } else {
      if (form.getValues('monitoringTime') === 'Monitoring Only') {
        form.setValue('monitoringTime', '')
      }
      if (systemSizeKw && !SYSTEM_SIZES.includes(systemSizeKw) && MONITORING_PROMO_SIZES.includes(systemSizeKw)) {
        form.setValue('systemSizeKw', '1 - 5 kW')
      }
    }
  }, [isPromo, billingType, systemSizeKw, form])

  // Automatically adjust freeMonths if billingType changes
  useEffect(() => {
    const current = form.getValues('freeMonths') || 0
    const eligible = getEligibleFreeMonths(billingType, packageTier)
    if (eligible === 0) {
      if (current !== 0) form.setValue('freeMonths', 0)
    } else if (current > 0 && current !== eligible) {
      form.setValue('freeMonths', eligible)
    }
  }, [billingType, packageTier, form])

  // When Grid Tied is selected, clear battery fields and align inverter type
  useEffect(() => {
    if (isGridTied) {
      form.setValue('noOfBatteries', 0)
      form.setValue('batteryBrand', '')
      setBatteryWarrantyList([])
      setBatteryPhotos([])
    }
  }, [isGridTied, form])

  const breakdown = calculatePackageBreakdown(systemSizeKw, packageTier, billingType, monitoringTime, customPrice)
  const {
    baseMonthlyRate,
    months,
    discountPct,
    discountAmount,
    priceAfterDiscount,
    subscriptionSalesTax,
    onboardingSalesTax,
    salesTax,
    onboardingFee,
    isOnboardingWaived,
    grandTotal,
  } = breakdown

  const noOfInvertersValue = form.watch('noOfInverters') ?? 0
  const [inverterList, setInverterList] = useState<Array<{ brand: string; serial: string; warrantyExpiry: string }>>([])

  // Sync inverter list with noOfInverters count
  useEffect(() => {
    const count = Math.max(0, Number(noOfInvertersValue) || 0)
    setInverterList(prev => {
      if (prev.length === count) return prev
      if (prev.length < count) {
        const primaryBrand = prev[0]?.brand || form.getValues('inverterBrand') || ''
        const added = Array.from({ length: count - prev.length }, () => ({
          brand: primaryBrand,
          serial: '',
          warrantyExpiry: ''
        }))
        return [...prev, ...added]
      }
      return prev.slice(0, count)
    })
  }, [noOfInvertersValue, form])

  const handleInverterChange = (index: number, key: 'brand' | 'serial' | 'warrantyExpiry', value: string) => {
    const updated = [...inverterList]
    if (!updated[index]) return
    updated[index] = { ...updated[index], [key]: value }
    setInverterList(updated)

    // Sync back to form
    const allBrands = Array.from(new Set(updated.map(i => i.brand).filter(Boolean))).join(', ')
    const allSerials = updated.map(i => i.serial).filter(Boolean).join(', ')
    form.setValue('inverterBrand', allBrands || updated[0]?.brand || '')
    form.setValue('inverterSerial', allSerials || updated[0]?.serial || '')
    form.setValue('inverterWarrantyExpiry', updated[0]?.warrantyExpiry || '')
  }

  // Multi-battery dynamic warranty state
  const noOfBatteriesValue = form.watch('noOfBatteries') ?? 0
  const [batteryWarrantyList, setBatteryWarrantyList] = useState<string[]>([])

  // Sync battery warranty list with noOfBatteries count
  useEffect(() => {
    const count = Math.max(0, Number(noOfBatteriesValue) || 0)
    setBatteryWarrantyList(prev => {
      if (prev.length === count) return prev
      if (prev.length < count) {
        return [...prev, ...Array(count - prev.length).fill('')]
      }
      return prev.slice(0, count)
    })
  }, [noOfBatteriesValue])

  const handleBatteryWarrantyChange = (index: number, value: string) => {
    const updated = [...batteryWarrantyList]
    updated[index] = value
    setBatteryWarrantyList(updated)
    form.setValue('batteryWarrantyExpiry', updated[0] || '')
  }

  // Photos per inverter and battery unit
  const [inverterPhotos, setInverterPhotos] = useState<Array<File | null>>([null])
  const [batteryPhotos, setBatteryPhotos] = useState<Array<File | null>>([])

  // Keep inverterPhotos aligned with inverter count
  useEffect(() => {
    const count = Math.max(0, Number(noOfInvertersValue) || 0)
    setInverterPhotos(prev => {
      if (prev.length === count) return prev
      if (prev.length < count) {
        return [...prev, ...Array(count - prev.length).fill(null)]
      }
      return prev.slice(0, count)
    })
  }, [noOfInvertersValue])

  // Keep batteryPhotos aligned with battery count
  useEffect(() => {
    const count = Math.max(0, Number(noOfBatteriesValue) || 0)
    setBatteryPhotos(prev => {
      if (prev.length === count) return prev
      if (prev.length < count) {
        return [...prev, ...Array(count - prev.length).fill(null)]
      }
      return prev.slice(0, count)
    })
  }, [noOfBatteriesValue])

  // Auto-sync formatted address string
  const houseNoVal = form.watch('houseNo')
  const streetNoVal = form.watch('streetNo')
  const blockVal = form.watch('block')
  const subAreaVal = form.watch('subArea')
  const areaVal = form.watch('area')
  const cityVal = form.watch('city')

  useEffect(() => {
    const parts = [
      houseNoVal ? `House ${houseNoVal}` : '',
      streetNoVal ? `Street ${streetNoVal}` : '',
      blockVal ? `Block ${blockVal}` : '',
      subAreaVal,
      areaVal,
      cityVal
    ].filter(Boolean)
    const formattedAddress = parts.join(', ')
    form.setValue('address', formattedAddress || cityVal || 'N/A')
  }, [houseNoVal, streetNoVal, blockVal, subAreaVal, areaVal, cityVal, form])

  useEffect(() => {
    form.setValue('monthlyBasePrice', Math.round(priceAfterDiscount))
    form.setValue('salesTaxAmount',   Math.round(salesTax))
    form.setValue('onboardingFee',    Math.round(onboardingFee))
    form.setValue('totalAmount',      Math.round(grandTotal))
  }, [systemSizeKw, customPrice, packageTier, billingType, monitoringTime, form, priceAfterDiscount, salesTax, onboardingFee, grandTotal])

  function onInvalid(errors: any) {
    const errorKeys = Object.keys(errors)
    const tab1Fields = [
      'fullName', 'customerType', 'contactNumber', 'email', 'cnic', 'cnicExpiry', 'passportNumber', 'ntnNumber',
      'houseNo', 'streetNo', 'block', 'subArea', 'area', 'city', 'address', 'signUpDate', 'accountExecutiveId',
      'systemSizeKw', 'packageTier', 'billingType', 'monitoringTime'
    ]
    const tab2Fields = [
      'meterType', 'zeroExportDevice', 'disco', 'discoRefNo', 'inverterBrand', 'inverterType',
      'inverterPhase', 'noOfInverters', 'inverterSerial', 'inverterCategory', 'inverterSize',
      'meterPhase', 'panelTechnology', 'panelBrand', 'panelWattage', 'noOfPanels', 'panelType',
      ...(!isGridTied ? ['batteryCategory', 'batteryType', 'batteryBrand', 'noOfBatteries', 'batteryIngressProtection'] : []),
      'earthingType', 'earthingOhms', 'inverterIngressProtection', 'structureType', 'structureMaterial', 'installationDate'
    ]

    const hasTab1Error = errorKeys.some(k => tab1Fields.includes(k))
    const hasTab2Error = errorKeys.some(k => tab2Fields.includes(k))

    let tabTarget = isPromo ? 2 : 3
    if (hasTab1Error) {
      tabTarget = 1
    } else if (hasTab2Error) {
      tabTarget = 2
    }

    setActiveTab(tabTarget)

    const messages = errorKeys.map(k => {
      const label = k.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())
      return `${label}: ${errors[k]?.message || 'Required field'}`
    })

    setError(`Form Error(s) on Tab ${tabTarget}: Please complete required fields (${messages.join(' | ')})`)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleNextTab(targetTab: number) {
    if (targetTab === 2) {
      const isTab1Valid = await form.trigger([
        'fullName', 'customerType', 'contactNumber', 'city', 'address',
        'systemSizeKw', 'packageTier', 'billingType', 'monitoringTime'
      ])

      const cnicVal = form.getValues('cnic')
      const ntnVal = form.getValues('ntnNumber')
      const hasCnic = typeof cnicVal === 'string' && cnicVal.trim().length >= 5
      const hasNtn = typeof ntnVal === 'string' && ntnVal.trim().length >= 4

      if (!hasCnic && !hasNtn) {
        form.setError('cnic', { message: 'Either CNIC number or NTN number is required' })
        setError('Please provide either CNIC number or NTN number in Customer Details (Tab 1).')
        window.scrollTo({ top: 0, behavior: 'smooth' })
        return
      }

      if (isTab1Valid) {
        setError(null)
        setActiveTab(2)
      } else {
        const fieldErrors = form.formState.errors
        const errList = Object.keys(fieldErrors)
          .map(k => (fieldErrors as any)[k]?.message)
          .filter(Boolean)
        setError(`Please fill required fields in Customer Details (Tab 1): ${errList.join(' | ') || 'Required fields missing'}`)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
    } else if (targetTab === 3) {
      setError(null)
      setActiveTab(3)
    }
  }

  async function onSubmit(values: z.infer<typeof customerSchema>) {
    setError(null)
    setUploading(true)

    try {
      async function uploadFileToR2(file: File, folder: string): Promise<string | null> {
        try {
          const data = new FormData()
          data.append('file', file)
          data.append('folder', folder)
          const res = await fetch('/api/upload/r2', { method: 'POST', body: data })
          if (!res.ok) return null
          const result = await res.json()
          return result.url || null
        } catch (err) {
          console.error('R2 Upload error:', err)
          return null
        }
      }

      let cnicFrontUrl = null
      if (cnicFrontFile) {
        cnicFrontUrl = await uploadFileToR2(cnicFrontFile, 'cnics')
      }

      let cnicBackUrl = null
      if (cnicBackFile) {
        cnicBackUrl = await uploadFileToR2(cnicBackFile, 'cnics')
      }

      let ntnDocumentUrl = null
      if (ntnDocFile) {
        ntnDocumentUrl = await uploadFileToR2(ntnDocFile, 'ntn-documents')
      }

      const formData = new FormData()
      Object.entries(values).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '' && value !== 'none') formData.append(key, value.toString())
      })

      // Multi-inverter joined data
      const allInverterBrands = inverterList.map(i => i.brand).filter(Boolean).join(', ')
      const allInverterSerials = inverterList.map(i => i.serial).filter(Boolean).join(', ')
      const primaryInverterWarranty = inverterList[0]?.warrantyExpiry || values.inverterWarrantyExpiry
      if (allInverterBrands) formData.set('inverterBrand', allInverterBrands)
      if (allInverterSerials) formData.set('inverterSerial', allInverterSerials)
      if (primaryInverterWarranty) formData.set('inverterWarrantyExpiry', primaryInverterWarranty)

      // Multi-battery warranty data
      const primaryBatteryWarranty = batteryWarrantyList[0] || values.batteryWarrantyExpiry
      if (primaryBatteryWarranty) formData.set('batteryWarrantyExpiry', primaryBatteryWarranty)

      // Upload inverter photos to Cloudflare R2 Cloud
      const inverterImageUrls: string[] = []
      for (let i = 0; i < inverterPhotos.length; i++) {
        const file = inverterPhotos[i]
        if (file) {
          const url = await uploadFileToR2(file, 'equipment/inverters')
          if (url) inverterImageUrls.push(url)
        }
      }

      // Upload battery photos to Cloudflare R2 Cloud
      const batteryImageUrls: string[] = []
      for (let i = 0; i < batteryPhotos.length; i++) {
        const file = batteryPhotos[i]
        if (file) {
          const url = await uploadFileToR2(file, 'equipment/batteries')
          if (url) batteryImageUrls.push(url)
        }
      }

      // Upload solar panel photo to Cloudflare R2 Cloud
      let panelUrl = null
      if (panelPhoto) {
        panelUrl = await uploadFileToR2(panelPhoto, 'equipment/panels')
      }

      if (inverterImageUrls.length > 0) {
        formData.append('inverterImages', JSON.stringify(inverterImageUrls))
      }
      if (isGridTied) {
        formData.set('noOfBatteries', '0')
        formData.set('batteryBrand', '')
        formData.set('batteryIngressProtection', '')
        formData.delete('batteryImages')
      } else {
        if (batteryImageUrls.length > 0) {
          formData.append('batteryImages', JSON.stringify(batteryImageUrls))
        }
      }
      if (panelUrl) {
        formData.append('panelImageUrl', panelUrl)
        formData.append('panelImageUrls', JSON.stringify([panelUrl]))
      }

      const customSizeVal = values.customSystemSize?.trim()
      let resolvedSystemSize = values.systemSizeKw
      if (isCustomCapacity && customSizeVal) {
        resolvedSystemSize = customSizeVal.toLowerCase().includes('kw') ? customSizeVal : `${customSizeVal} kW`
        formData.set('systemSizeKw', resolvedSystemSize)
        formData.set('customSystemSize', resolvedSystemSize)
      }
      if (values.customPrice !== undefined && values.customPrice !== null && !isNaN(Number(values.customPrice))) {
        formData.set('customPrice', String(values.customPrice))
      }

      formData.set('monthlyBasePrice', Math.round(priceAfterDiscount).toString())
      formData.set('appliedDiscount', Math.round(discountPct).toString())
      formData.set('salesTaxAmount',  Math.round(salesTax).toString())
      formData.set('onboardingFee',   Math.round(onboardingFee).toString())
      formData.set('totalAmount',     Math.round(grandTotal).toString())
      formData.set('freeMonths',         (values.freeMonths ?? 0).toString())
      formData.set('noOfMeters', String(noOfMeters))
      const allDiscoRefs = [
        (values.discoRefNo || '').trim(),
        ...extraDiscoRefNos.slice(0, Math.max(0, noOfMeters - 1)).map((s) => s.trim()),
      ].filter(Boolean)
      formData.set('discoRefNos', JSON.stringify(allDiscoRefs))
      if (allDiscoRefs[0]) formData.set('discoRefNo', allDiscoRefs[0])
      if (cnicFrontUrl) {
        formData.append('cnicFrontUrl', cnicFrontUrl)
        formData.append('cnicImageUrl', cnicFrontUrl)
      }
      if (cnicBackUrl) {
        formData.append('cnicBackUrl', cnicBackUrl)
      }
      if (ntnDocumentUrl) {
        formData.append('ntnDocumentUrl', ntnDocumentUrl)
      }

      const result = await createCustomer(formData)

      if (result?.error) {
        const isServerError = result.error.toLowerCase().includes('server') || result.error.toLowerCase().includes('database') || result.error.toLowerCase().includes('administrator')
        setError(isServerError ? result.error : `Server Error: ${result.error}. Please contact site administrator.`)
        setUploading(false)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else if (result?.success) {
        const custName = form.getValues('fullName') || 'New Customer'
        const generatedCrf = `CRF-${result.customerId.slice(0, 6)}`
        setSuccessModalData({
          customerId: result.customerId,
          fullName: custName,
          crfNumber: generatedCrf,
          totalAmount: grandTotal,
        })
        setUploading(false)
      } else {
        setUploading(false)
      }
    } catch (err: any) {
      console.error('Error creating customer:', err)
      setError(`Server Error: ${err?.message || 'Unexpected failure occurred'}. Please contact site administrator.`)
      setUploading(false)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  // 3-step tabs (Audit step hidden for Monitoring Promo)
  const tabs = isPromo
    ? [
        { id: 1, label: 'Customer Details' },
        { id: 2, label: 'Solar System Details' },
      ]
    : [
        { id: 1, label: 'Customer Details' },
        { id: 2, label: 'Solar System Details' },
        { id: 3, label: 'System Audit Details' },
      ]


  const DISCO_LIST = ['LESCO', 'IESCO', 'K-Electric', 'FESCO', 'MEPCO', 'PESCO', 'GEPCO', 'QESCO', 'HESCO', 'SEPCO', 'TESCO', 'Other']

  const DISCO_PLACEHOLDERS: Record<string, string> = {
    'LESCO': 'e.g. 04-11524-1234567',
    'IESCO': 'e.g. 01-14321-1234567',
    'K-Electric': 'e.g. 0400012345678 (13 Digits)',
    'FESCO': 'e.g. 03-12345-1234567',
    'MEPCO': 'e.g. 05-15432-1234567',
    'PESCO': 'e.g. 06-16543-1234567',
    'GEPCO': 'e.g. 02-13210-1234567',
    'QESCO': 'e.g. 07-17654-1234567',
    'HESCO': 'e.g. 08-18765-1234567',
    'SEPCO': 'e.g. 09-19876-1234567',
    'TESCO': 'e.g. 10-10987-1234567',
  }

  const AUDIT_STATUSES = ['Excellent', 'Good', 'Fair', 'Service Required', 'Replacement Required', 'None']

  return (
    <div className="font-sans space-y-6 relative">
      {/* Full-Screen Loading & Processing Overlay Modal */}
      {(uploading || form.formState.isSubmitting) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-amber-200 text-center space-y-4 animate-in zoom-in-95 duration-200">
            <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-4 border-amber-100 border-t-[var(--color-amber)] animate-spin" />
              <Loader2 className="w-8 h-8 text-[var(--color-amber)] animate-spin" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-bold text-gray-900">Creating Customer Sale...</h3>
              <p className="text-xs text-gray-500 leading-relaxed">
                Please wait while we process documents, register the customer profile, and setup initial financial ledgers.
              </p>
            </div>
            <div className="pt-2 flex items-center justify-center gap-2 text-xs font-semibold text-amber-700 bg-amber-50 py-2.5 px-3 rounded-xl border border-amber-200/60">
              <Sparkles className="w-4 h-4 animate-pulse text-amber-600" />
              Processing sale securely, please do not close...
            </div>
          </div>
        </div>
      )}



      {/* Sales Intake Form */}

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} className="space-y-6">
          {error && (
            <div className="p-4 text-xs bg-red-50 border-2 border-red-200 text-red-800 rounded-xl font-semibold flex items-start gap-3 shadow-xs animate-in fade-in duration-200">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold text-sm text-red-900">Form Action Required</p>
                <p>{error}</p>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════
              TAB 1: Customer Details + Package Details (combined)
          ═══════════════════════════════════════════════════════════ */}
          {activeTab === 1 && (
            <div className="space-y-6 animate-reveal">

              <Card className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
                <CardContent className="p-6 space-y-6">
                  <div className="border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs bg-[#0F2942] text-white shrink-0">1</div>
                      <h2 className="text-base font-bold text-[#0F2942]">Customer Details</h2>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
                    {/* Customer Name */}
                    <FormField
                      control={form.control}
                      name="fullName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Customer Name *</FormLabel>
                          <FormControl><Input placeholder="e.g. Yousaf Zaman" {...field} className="h-10 text-xs" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Contact # */}
                    <FormField
                      control={form.control}
                      name="contactNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Contact # *</FormLabel>
                          <FormControl><Input placeholder="03001234567" {...field} className="h-10 text-xs" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* POC # */}
                    <FormField
                      control={form.control}
                      name="pocNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">POC #</FormLabel>
                          <FormControl><Input placeholder="03001234567" {...field} className="h-10 text-xs" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Customer Type */}
                    <FormField
                      control={form.control}
                      name="customerType"
                      render={({ field, fieldState }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Customer Type *</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value || ''}>
                            <FormControl>
                              <SelectTrigger className={`w-full h-10 rounded-lg border-slate-200 text-sm font-sans ${fieldState.error ? 'border-red-500 ring-2 ring-red-200 bg-red-50/20' : ''}`}>
                                <SelectValue placeholder="Select Customer Type..." />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="RESIDENTIAL">Residential</SelectItem>
                              <SelectItem value="CORPORATE">Corporate</SelectItem>
                              <SelectItem value="INDUSTRIAL">Industrial</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* House # */}
                    <FormField
                      control={form.control}
                      name="houseNo"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">House #</FormLabel>
                          <FormControl><Input placeholder="401" {...field} className="h-10 text-xs" /></FormControl>
                        </FormItem>
                      )}
                    />

                    {/* Street # */}
                    <FormField
                      control={form.control}
                      name="streetNo"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Street #</FormLabel>
                          <FormControl><Input placeholder="9" {...field} className="h-10 text-xs" /></FormControl>
                        </FormItem>
                      )}
                    />

                    {/* Area / Society */}
                    <FormField
                      control={form.control}
                      name="area"
                      render={({ field }) => (
                        <FormItem className="md:col-span-2">
                          <FormLabel className="text-xs font-semibold">Area / Society</FormLabel>
                          <FormControl>
                            <AutoSuggestInput
                              value={field.value || ''}
                              onChange={field.onChange}
                              options={getAreasForCity(form.watch('city'))}
                              placeholder="Type or select society (e.g. DHA, State Life, Cantt...)"
                              className="h-10 text-xs bg-white"
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    {/* Sub Area */}
                    <FormField
                      control={form.control}
                      name="subArea"
                      render={({ field }) => {
                        const areaVal = form.watch('area')
                        const subAreaOptions = getSubAreasForArea(areaVal)
                        return (
                          <FormItem className="md:col-span-2">
                            <FormLabel className="text-xs font-semibold">Sub Area / Phase / Sector</FormLabel>
                            <FormControl>
                              <AutoSuggestInput
                                value={field.value || ''}
                                onChange={field.onChange}
                                options={subAreaOptions}
                                placeholder={
                                  subAreaOptions.length > 0
                                    ? `Select or type sub area (${subAreaOptions.length} available)...`
                                    : "Type or select sub area (e.g. Phase - 1)..."
                                }
                                className="h-10 text-xs bg-white"
                              />
                            </FormControl>
                          </FormItem>
                        )
                      }}
                    />

                    {/* Block */}
                    <FormField
                      control={form.control}
                      name="block"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Block</FormLabel>
                          <FormControl><Input placeholder="G" {...field} className="h-10 text-xs" /></FormControl>
                        </FormItem>
                      )}
                    />

                    {/* City */}
                    <FormField
                      control={form.control}
                      name="city"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">City *</FormLabel>
                          <FormControl>
                            <AutoSuggestInput
                              value={field.value || ''}
                              onChange={field.onChange}
                              options={CITIES_LIST}
                              placeholder="Type or select city..."
                              className="h-10 text-xs bg-white font-semibold"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Country */}
                    <FormField
                      control={form.control}
                      name="country"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Country</FormLabel>
                          <FormControl><Input readOnly {...field} className="h-10 text-xs bg-gray-50" /></FormControl>
                        </FormItem>
                      )}
                    />

                    {/* GPS Coordinates */}
                    <FormField
                      control={form.control}
                      name="coordinates"
                      render={({ field }) => (
                        <FormItem>
                          <div className="flex items-center justify-between">
                            <FormLabel className="text-xs font-semibold text-amber-950">GPS Coordinates / Map Link</FormLabel>
                            {field.value && (
                              <a
                                href={
                                  field.value.startsWith('http')
                                    ? field.value
                                    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(field.value)}`
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[10px] text-amber-700 hover:text-amber-900 font-bold underline inline-flex items-center gap-0.5"
                              >
                                Test Pin ↗
                              </a>
                            )}
                          </div>
                          <FormControl>
                            <Input
                              placeholder="e.g. 31.4707, 74.4101 or Maps Link"
                              {...field}
                              className="h-10 text-sm font-sans bg-white border-slate-200 rounded-lg focus-visible:border-[#0F2942] focus-visible:ring-2 focus-visible:ring-[#0F2942]/10"
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />

                    {/* Email */}
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Email Address</FormLabel>
                          <FormControl><Input type="email" placeholder="customer@example.com" {...field} className="h-10 text-xs" /></FormControl>
                        </FormItem>
                      )}
                    />

                    {/* Sign Up Date */}
                    <FormField
                      control={form.control}
                      name="signUpDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Sign Up Date</FormLabel>
                          <FormControl><DateInput value={field.value || ''} onChange={field.onChange} className="h-10" /></FormControl>
                        </FormItem>
                      )}
                    />

                    {/* CNIC # */}
                    <FormField
                      control={form.control}
                      name="cnic"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">CNIC # (or NTN)</FormLabel>
                          <FormControl><Input placeholder="35201-0000000-0" {...field} className="h-10 text-xs" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* CNIC Expiry */}
                    <FormField
                      control={form.control}
                      name="cnicExpiry"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">CNIC Expiry Date</FormLabel>
                          <FormControl><DateInput value={field.value || ''} onChange={field.onChange} className="h-10" /></FormControl>
                        </FormItem>
                      )}
                    />

                    {/* Passport # */}
                    <FormField
                      control={form.control}
                      name="passportNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Passport #</FormLabel>
                          <FormControl><Input placeholder="e.g. AB1234567" {...field} className="h-10 text-xs font-mono" /></FormControl>
                        </FormItem>
                      )}
                    />

                    {/* NTN Number */}
                    <FormField
                      control={form.control}
                      name="ntnNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">NTN Number (for Company / Corporate)</FormLabel>
                          <FormControl><Input placeholder="e.g. 1234567-8" {...field} className="h-10 text-xs font-mono" /></FormControl>
                        </FormItem>
                      )}
                    />

                    {/* Identity & Verification Documents (CNIC / NTN) */}
                    <div className="md:col-span-4 space-y-3 pt-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-t border-slate-100 pt-4">
                        <span className="text-xs font-semibold text-[#0F2942] uppercase tracking-wider">Identity &amp; Verification Documents</span>
                        <span className="text-[11px] text-slate-500 font-medium">
                          Optional if NTN registration document is attached for companies
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        <CnicCameraCapture
                          label="CNIC Front"
                          cardSide="front"
                          file={cnicFrontFile}
                          onFileSelect={setCnicFrontFile}
                        />

                        <CnicCameraCapture
                          label="CNIC Back"
                          cardSide="back"
                          file={cnicBackFile}
                          onFileSelect={setCnicBackFile}
                        />

                        <CameraPhotoCapture
                          label="NTN Registration Document"
                          badge="NTN CERTIFICATE"
                          guideType="card"
                          file={ntnDocFile}
                          onFileSelect={setNtnDocFile}
                          fileNamePrefix="ntn_certificate"
                          subtext="Upload or snapshot NTN Registration Certificate."
                        />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* ── Section 2: Package Details ── */}
              <Card className="bg-white border border-slate-200 rounded-xl shadow-sm">
                <CardContent className="p-6 space-y-6">
                  <div className="border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs bg-[#0F2942] text-white shrink-0">2</div>
                      <h2 className="text-base font-bold text-[#0F2942]">Package Details</h2>
                    </div>
                  </div>

                  <div className={`grid grid-cols-1 ${isCustomCapacity ? 'sm:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-2'} gap-6`}>
                    {/* System Type (Capacity) — hidden for Monitoring Promo (uses exact System Size instead) */}
                    {!isPromo && (
                    <FormField
                      control={form.control}
                      name="systemSizeKw"
                      render={({ field, fieldState }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">System Type (Capacity) *</FormLabel>
                          <Select
                            onValueChange={(val) => {
                              field.onChange(val)
                              if (!isCustomCapacityTier(val)) {
                                form.setValue('customSystemSize', '')
                                form.setValue('customPrice', '')
                              }
                            }}
                            value={field.value || ''}
                          >
                            <FormControl>
                              <SelectTrigger className={`w-full h-10 rounded-lg border-slate-200 text-sm font-sans ${fieldState.error ? 'border-red-500 ring-2 ring-red-200 bg-red-50/20' : ''}`}>
                                <SelectValue placeholder="Select System Capacity..." />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {SYSTEM_SIZES.map((size) => (
                                <SelectItem key={size} value={size}>{size}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    )}

                    {/* System Size (Custom manual entry when 31 kW & Above selected) */}
                    {isCustomCapacity && (
                      <FormField
                        control={form.control}
                        name="customSystemSize"
                        render={({ field, fieldState }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-semibold text-[#002868]">System Size *</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="e.g. 35 kW"
                                {...field}
                                value={field.value || ''}
                                className={`h-10 text-xs border-amber-300 focus-visible:ring-amber-400 bg-amber-50/30 font-medium ${fieldState.error ? 'border-red-500 ring-2 ring-red-200 bg-red-50/20' : ''}`}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    )}

                    {/* Price/ Amount (without Tax) (Custom manual entry when 31 kW & Above selected) */}
                    {isCustomCapacity && (
                      <FormField
                        control={form.control}
                        name="customPrice"
                        render={({ field, fieldState }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-semibold text-[#002868]">Price/ Amount (without Tax) *</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                min="0"
                                step="any"
                                placeholder="e.g. 15000"
                                {...field}
                                value={field.value === undefined || field.value === null ? '' : field.value}
                                onChange={(e) => field.onChange(e.target.value === '' ? '' : Number(e.target.value))}
                                className={`h-10 text-xs font-mono font-bold text-amber-900 border-amber-300 focus-visible:ring-amber-400 bg-amber-50/30 ${fieldState.error ? 'border-red-500 ring-2 ring-red-200 bg-red-50/20' : ''}`}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    )}

                    {/* Package */}
                    <FormField
                      control={form.control}
                      name="packageTier"
                      render={({ field, fieldState }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Package *</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value || ''}>
                            <FormControl>
                              <SelectTrigger className={`w-full h-10 rounded-lg border-slate-200 text-sm font-sans ${fieldState.error ? 'border-red-500 ring-2 ring-red-200 bg-red-50/20' : ''}`}>
                                <SelectValue placeholder="Select Package Tier..." />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="Basic">Basic</SelectItem>
                              <SelectItem value="Moderate">Moderate</SelectItem>
                              <SelectItem value="Comprehensive">Comprehensive</SelectItem>
                              <SelectItem value={MONITORING_PROMO_PACKAGE}>Monitoring Promo</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* System Size (exact kW dropdown shown when Monitoring Promo is selected) */}
                    {isPromo && (
                      <FormField
                        control={form.control}
                        name="systemSizeKw"
                        render={({ field, fieldState }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-semibold">System Size *</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value || '1 - 5 kW'}>
                              <FormControl>
                                <SelectTrigger className={`w-full h-10 rounded-lg border-slate-200 text-sm font-sans ${fieldState.error ? 'border-red-500 ring-2 ring-red-200 bg-red-50/20' : ''}`}>
                                  <SelectValue placeholder="Select System Size..." />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {MONITORING_PROMO_SIZES.map((size) => (
                                  <SelectItem key={size} value={size}>{size}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    )}

                    {/* Billing Type (Monitoring Promo: Monthly & Yearly only; Standard: all 5) */}
                    <FormField
                      control={form.control}
                      name="billingType"
                      render={({ field, fieldState }) => (
                        <FormItem className={isCustomCapacity ? 'lg:col-span-2' : ''}>
                          <FormLabel className="text-xs font-semibold">Billing Type *</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value || ''}>
                            <FormControl>
                              <SelectTrigger className={`w-full h-10 rounded-lg border-slate-200 text-sm font-sans ${fieldState.error ? 'border-red-500 ring-2 ring-red-200 bg-red-50/20' : ''}`}>
                                <SelectValue placeholder="Select Billing Type..." />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {isPromo ? (
                                <>
                                  <SelectItem value="Monthly">Monthly</SelectItem>
                                  <SelectItem value="Yearly">Yearly (50% Off)</SelectItem>
                                </>
                              ) : (
                                <>
                                  <SelectItem value="Monthly">Monthly</SelectItem>
                                  <SelectItem value="Quarterly">Quarterly (7% Off)</SelectItem>
                                  <SelectItem value="Half Yearly">Half Yearly (15% Off)</SelectItem>
                                  <SelectItem value="Yearly">Yearly (30% Off)</SelectItem>
                                  <SelectItem value="FOC">FOC (Free of Cost)</SelectItem>
                                </>
                              )}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Monitoring Time — hidden when Monitoring Promo is selected */}
                    {!isPromo && (
                    <FormField
                      control={form.control}
                      name="monitoringTime"
                      render={({ field, fieldState }) => (
                        <FormItem className={isCustomCapacity ? 'lg:col-span-2' : ''}>
                          <FormLabel className="text-xs font-semibold">Monitoring Time *</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value || ''}>
                            <FormControl>
                              <SelectTrigger className={`w-full h-10 rounded-lg border-slate-200 text-sm font-sans ${fieldState.error ? 'border-red-500 ring-2 ring-red-200 bg-red-50/20' : ''}`}>
                                <SelectValue placeholder="Select Monitoring Coverage..." />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="Hybrid">Hybrid</SelectItem>
                              <SelectItem value="Grid Tied">Grid Tied</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    )}
                  </div>

                  {/* Dynamic Promotional Free Months Checkpoint */}
                  {eligibleFreeMonths > 0 && (
                    <div className="bg-gradient-to-r from-orange-50/80 via-amber-50/60 to-emerald-50/60 border border-orange-200/90 rounded-xl p-4 transition-all duration-200 shadow-xs">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <label className="flex items-start sm:items-center gap-3 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            id="free-months-checkbox"
                            checked={freeMonthsValue > 0}
                            onChange={(e) => {
                              const isChecked = e.target.checked
                              const eligible = getEligibleFreeMonths(billingType)
                              form.setValue('freeMonths', isChecked ? eligible : 0, { shouldValidate: true })
                            }}
                            className="mt-0.5 sm:mt-0 h-4.5 w-4.5 rounded border-gray-300 text-[#F58220] focus:ring-[#F58220] transition cursor-pointer"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                                <Gift className="w-3.5 h-3.5 text-[#F58220]" />
                                {eligibleFreeMonths === 1
                                  ? '1 Month Free (Promotional Offer)'
                                  : '2 Months Free (Promotional Offer)'}
                              </span>
                              <Badge className={freeMonthsValue > 0 ? "bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold px-1.5 py-0" : "bg-orange-100 text-orange-800 border-orange-200 text-[10px] font-semibold px-1.5 py-0"}>
                                {freeMonthsValue > 0 ? 'Applied' : 'Available'}
                              </Badge>
                            </div>
                            <p className="text-[11px] text-gray-600 mt-0.5">
                              {eligibleFreeMonths === 1
                                ? 'Enable 1 additional month free for this customer subscription.'
                                : 'Enable 2 additional months free for this customer subscription.'}
                            </p>
                          </div>
                        </label>

                        {/* Date & Period Coverage Preview */}
                        <div className="text-left sm:text-right shrink-0 bg-white/90 backdrop-blur-xs px-3 py-1.5 rounded-lg border border-orange-200/60 text-xs">
                          <span className="text-[10px] text-gray-500 uppercase tracking-wider block font-semibold">
                            Coverage Period &amp; Next Bill
                          </span>
                          <span className="font-bold text-[#002868]">
                            {calculateBillingDurationMonths(billingType, freeMonthsValue)} Months
                            <span className="text-[11px] font-normal text-gray-600 ml-1">
                              (Next Due: {calculateNextBillingDate(form.watch('signUpDate') || new Date(), billingType, freeMonthsValue).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })})
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Package Calculation Breakdown with On-Boarding Charges Breakdown */}
                  <div className="bg-slate-50/90 p-4 rounded-xl border border-slate-200/80 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <h3 className="text-xs font-semibold text-[#0F2942] uppercase tracking-wider">Package Calculation Breakdown</h3>
                      <span className="text-[11px] font-medium text-slate-500">5% Sales Tax Shown Separately (Subscription &amp; On-Boarding)</span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs pt-1 tabular-nums">
                      <div>
                        <span className="text-slate-500 block">Base Subscription</span>
                        <span className="font-semibold text-slate-900">PKR {Math.round(priceAfterDiscount).toLocaleString()}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Applied Discount</span>
                        <span className="font-semibold text-[#D97706]">{discountPct}%</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Sub. Sales Tax (5%)</span>
                        <span className="font-semibold text-slate-900">PKR {Math.round(subscriptionSalesTax).toLocaleString()}</span>
                        <span className="text-[10px] text-slate-400 block">(on subscription)</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">On-Boarding Fee</span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {isOnboardingWaived ? (
                            <Badge variant="outline" className="bg-emerald-50 text-[#059669] border-emerald-200 text-[10px] font-semibold px-1.5 py-0">
                              <Check className="w-3 h-3 mr-0.5" /> Waived (PKR 0)
                            </Badge>
                          ) : (
                            <span className="font-semibold text-slate-900">PKR {onboardingFee.toLocaleString()}</span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-400 block">(without tax)</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">On-Boarding Tax (5%)</span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {isOnboardingWaived ? (
                            <span className="font-semibold text-slate-400">PKR 0</span>
                          ) : (
                            <span className="font-semibold text-slate-900">PKR {Math.round(onboardingSalesTax).toLocaleString()}</span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-400 block">
                          {isOnboardingWaived ? '(waived)' : '(5% of PKR 3,000)'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-700 block font-semibold">Total Package Amount</span>
                        <span className="font-bold text-[#0F2942] text-sm block mt-0.5">
                          PKR {Math.round(grandTotal).toLocaleString()}
                        </span>
                        <span className="inline-block mt-1 text-[10px] text-[#0F2942] bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded font-medium">
                          All taxes included
                        </span>
                      </div>
                    </div>

                    {/* Informational On-Boarding policy reminder banner */}
                    <div className="pt-2.5 border-t border-slate-200/80 text-[11px] text-slate-500">
                      {isPromo ? (
                        <span>
                          <strong className="text-slate-700">Monitoring Promo Policy:</strong> Monthly billed at full rate (0% discount); Yearly includes 50% promotional discount. On-Boarding fee is waived.
                        </span>
                      ) : (
                        <span>
                          <strong className="text-slate-700">On-Boarding Policy:</strong> PKR 3,000/- on sign up (applicable to all packages, not waived on Yearly) + 5% sales tax (PKR 150) = <strong className="text-slate-700">Total On-Boarding: PKR 3,150</strong>.
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Payment Entry Section */}
                  <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
                    <h3 className="text-xs font-semibold text-[#0F2942] uppercase tracking-wider">Payment Entry</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                      {/* Amount */}
                      <FormField
                        control={form.control}
                        name="paidAmount"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-semibold">Amount (PKR)</FormLabel>
                            <FormControl><Input type="number" placeholder="0" {...field} className="h-10 rounded-lg border-slate-200 text-sm font-sans tabular-nums font-semibold text-slate-900" /></FormControl>
                          </FormItem>
                        )}
                      />

                      {/* Payment Mode */}
                      <FormField
                        control={form.control}
                        name="paymentMode"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-semibold">Payment Mode</FormLabel>
                            <Select
                              onValueChange={(val) => {
                                field.onChange(val)
                                if (val === 'None' || val === 'Will Pay Later') {
                                  form.setValue('paidAmount', 0)
                                }
                              }}
                              value={field.value || ''}
                            >
                              <FormControl>
                                <SelectTrigger className="w-full h-10 rounded-lg border-slate-200 text-sm font-sans">
                                  <SelectValue placeholder="Select Payment Mode..." />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="None">None</SelectItem>
                                <SelectItem value="Will Pay Later">Will Pay Later</SelectItem>
                                <SelectItem value="Cash">Cash</SelectItem>
                                <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                                <SelectItem value="Cheque">Cheque</SelectItem>
                                <SelectItem value="Credit Card">Credit Card</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      {/* Payment Description */}
                      <FormField
                        control={form.control}
                        name="paymentDescription"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs font-semibold">Payment Description / Ref #</FormLabel>
                            <FormControl><Input placeholder="Enter transaction ID, cheque number, or details" {...field} className="h-10 text-xs" /></FormControl>
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Account Executive */}
                    <FormField
                      control={form.control}
                      name="accountExecutiveId"
                      render={({ field }) => {
                        const selectedUser = users?.find(u => u.id === field.value)
                        return (
                          <FormItem>
                            <FormLabel className="text-xs font-semibold">Account Executive Name</FormLabel>
                            <Select
                              onValueChange={(val) => {
                                field.onChange(val)
                                const sel = users?.find(u => u.id === val)
                                if (sel) form.setValue('accountExecutiveName', sel.fullName)
                              }}
                              value={field.value || 'none'}
                            >
                              <FormControl>
                                <SelectTrigger className="w-full h-10 rounded-lg border-slate-200 text-sm font-sans">
                                  <SelectValue placeholder="Select Account Executive">
                                    {field.value === 'none' || !field.value
                                      ? 'Unassigned / Direct'
                                      : (selectedUser
                                          ? `${selectedUser.fullName} (${selectedUser.role.replace('_', ' ')})`
                                          : field.value)}
                                  </SelectValue>
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="none">Unassigned / Direct</SelectItem>
                                {users?.map(user => (
                                  <SelectItem key={user.id} value={user.id}>
                                    {user.fullName} ({user.role.replace('_', ' ')})
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )
                      }}
                    />
                  </div>

                  {/* Activation note */}
                  <div className="pt-1">
                    <p className="text-[11px] text-gray-400">
                      Activation Date will be set automatically when the O&amp;M Manager activates the customer.
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* Submission Option */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <Link href="/dashboard/customers">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 px-4 text-xs font-medium text-slate-700 border-slate-200 bg-white hover:bg-slate-50 rounded-lg"
                  >
                    Cancel
                  </Button>
                </Link>
                <Button
                  type="submit"
                  disabled={uploading || form.formState.isSubmitting}
                  className="w-full sm:w-auto bg-[#0F2942] hover:bg-[#0F2942]/90 text-white font-medium text-xs gap-2 px-5 py-2.5 h-10 rounded-lg shadow-sm cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Submit Sale for Sales Manager Approval
                </Button>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════
              TAB 2: Solar System Details
          ═══════════════════════════════════════════════════════════ */}
          {activeTab === 2 && (
            <Card className="shadow-sm border-line bg-white animate-reveal">
              <CardContent className="p-6 space-y-7">
                <div className="border-b border-line pb-3">
                  <h2 className="text-lg font-bold text-[var(--color-graphite)]">2. Solar System Details</h2>
                </div>

                {/* 1. Meter & Utility Details — hidden for Monitoring Promo (Inverter-only flow) */}
                {!isPromo && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {/* Meter Type */}
                  <FormField control={form.control} name="meterType" render={({ field, fieldState }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold">Meter Type *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || ''}>
                        <FormControl>
                          <SelectTrigger className={`h-10 text-xs ${fieldState.error ? 'border-red-500 ring-2 ring-red-200 bg-red-50/20' : ''}`}>
                            <SelectValue placeholder="Select Meter Type..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="Green Meter">Green Meter</SelectItem>
                          <SelectItem value="Non Green">Non Green</SelectItem>
                          <SelectItem value="Other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />

                  {/* Zero Export Device */}
                  <FormField control={form.control} name="zeroExportDevice" render={({ field, fieldState }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold">Zero Export Device *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || ''}>
                        <FormControl>
                          <SelectTrigger className={`h-10 text-xs ${fieldState.error ? 'border-red-500 ring-2 ring-red-200 bg-red-50/20' : ''}`}>
                            <SelectValue placeholder="Select Device Status..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="Installed">Installed</SelectItem>
                          <SelectItem value="Not Installed">Not Installed</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />

                  {/* DISCO Utility Company */}
                  <FormField control={form.control} name="disco" render={({ field, fieldState }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold">DISCO Utility Company *</FormLabel>
                      <FormControl>
                        <AutoSuggestInput
                          value={field.value || ''}
                          onChange={field.onChange}
                          options={DISCO_LIST}
                          placeholder="Type or select DISCO company..."
                          className={`h-10 text-xs bg-white ${fieldState.error ? 'border-red-500 ring-2 ring-red-200 bg-red-50/20' : ''}`}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  {/* Number of Meters */}
                  <FormItem>
                    <FormLabel className="text-xs font-semibold">Number of Meters</FormLabel>
                    <Select
                      value={String(noOfMeters)}
                      onValueChange={(v) => handleNoOfMetersChange(Number(v) || 1)}
                    >
                      <FormControl>
                        <SelectTrigger className="h-10 text-xs bg-white">
                          <SelectValue placeholder="Select meters..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="1">1 Meter</SelectItem>
                        <SelectItem value="2">2 Meters</SelectItem>
                        <SelectItem value="3">3 Meters</SelectItem>
                        <SelectItem value="4">4 Meters</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>

                  {/* DISCO Customer ID # (Meter 1 + Extra Meters) */}
                  <FormField control={form.control} name="discoRefNo" render={({ field }) => {
                    const currentDisco = form.watch('disco') || 'LESCO'
                    return (
                      <FormItem className="md:col-span-3">
                        <FormLabel className="text-xs font-bold text-[#002868]">
                          {currentDisco} Consumer ID {noOfMeters > 1 ? '#1' : '#'}
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. 04-11515-0469701 U"
                            value={field.value || ''}
                            onChange={(e) => {
                              const formatted = formatDiscoRefNo(e.target.value)
                              field.onChange(formatted)
                            }}
                            className="h-10 text-xs font-mono font-bold tracking-wider max-w-md"
                          />
                        </FormControl>
                      </FormItem>
                    )
                  }} />

                  {Array.from({ length: Math.max(0, noOfMeters - 1) }).map((_, idx) => {
                    const currentDisco = form.watch('disco') || 'LESCO'
                    return (
                      <FormItem key={`extra-meter-${idx}`} className="md:col-span-3">
                        <FormLabel className="text-xs font-bold text-[#002868]">
                          {currentDisco} Consumer ID #{idx + 2}
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. 04-11515-0469701 U"
                            value={extraDiscoRefNos[idx] || ''}
                            onChange={(e) => {
                              const formatted = formatDiscoRefNo(e.target.value)
                              setExtraDiscoRefNos((prev) => {
                                const next = [...prev]
                                next[idx] = formatted
                                return next
                              })
                            }}
                            className="h-10 text-xs font-mono font-bold tracking-wider max-w-md"
                          />
                        </FormControl>
                      </FormItem>
                    )
                  })}
                </div>
                )}

                {/* 2. Inverter Configuration Section */}
                <div className="space-y-4 pt-2 border-t border-line/60">
                  <h3 className="text-xs font-bold text-[#002868] uppercase tracking-wider">Inverter Configuration &amp; Specifications</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                    {/* Inverter Type */}
                    <FormField control={form.control} name="inverterType" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Inverter Type *</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ''}>
                          <FormControl>
                            <SelectTrigger className="h-10 text-xs">
                              <SelectValue placeholder="Select Inverter Type..." />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Hybrid">Hybrid</SelectItem>
                            <SelectItem value="OnGrid">On-Grid</SelectItem>
                            <SelectItem value="OffGrid">Off-Grid</SelectItem>
                            <SelectItem value="Hybrid+OnGrid">Hybrid + On-Grid</SelectItem>
                            <SelectItem value="Other">Other</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />

                    {/* Inverter Phase Type */}
                    <FormField control={form.control} name="inverterPhase" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Inverter Phase Type *</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ''}>
                          <FormControl>
                            <SelectTrigger className="h-10 text-xs">
                              <SelectValue placeholder="Select Phase..." />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Single Phase">Single Phase</SelectItem>
                            <SelectItem value="Three Phase">Three Phase</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />

                    {/* Inverter Category */}
                    <FormField control={form.control} name="inverterCategory" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Inverter Category *</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ''}>
                          <FormControl>
                            <SelectTrigger className="h-10 text-xs">
                              <SelectValue placeholder="Select Category..." />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Low Voltage">Low Voltage</SelectItem>
                            <SelectItem value="High Voltage">High Voltage</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />

                    {/* Inverter Size */}
                    <FormField control={form.control} name="inverterSize" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Inverter Size *</FormLabel>
                        <FormControl>
                          <AutoSuggestInput
                            value={field.value || ''}
                            onChange={field.onChange}
                            options={INVERTER_SIZES}
                            placeholder="Type or select size (e.g. 6kW)..."
                            className="h-10 text-xs bg-white"
                          />
                        </FormControl>
                      </FormItem>
                    )} />

                    {/* Inverter Ingress Protection (IP) */}
                    <FormField control={form.control} name="inverterIngressProtection" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">inverter Ingress Protection (IP)</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ''}>
                          <FormControl>
                            <SelectTrigger className="h-10 text-xs">
                              <SelectValue placeholder="Select IP Rating..." />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {IP_LIST.map((ip) => (
                              <SelectItem key={ip} value={ip}>{ip}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />

                    {/* Meter Phase */}
                    <FormField control={form.control} name="meterPhase" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Meter Phase</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ''}>
                          <FormControl>
                            <SelectTrigger className="h-10 text-xs">
                              <SelectValue placeholder="Select Meter Phase..." />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Single Phase">Single Phase</SelectItem>
                            <SelectItem value="Three Phase">Three Phase</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />

                    {/* No. of Inverters */}
                    <FormField control={form.control} name="noOfInverters" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-bold text-[#002868]">No. of Inverters *</FormLabel>
                        <FormControl>
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const current = Math.max(1, (Number(field.value) || 0) - 1)
                                field.onChange(current)
                              }}
                              className="h-10 w-10 text-base font-bold bg-slate-100 hover:bg-slate-200 border-slate-300 cursor-pointer"
                            >
                              -
                            </Button>
                            <Input
                              type="number"
                              min={1}
                              max={20}
                              value={field.value ?? ''}
                              onChange={(e) => {
                                const val = e.target.value
                                field.onChange(val === '' ? '' : Math.max(1, Number(val) || 1))
                              }}
                              className="h-10 text-xs font-bold text-center font-mono bg-white"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const current = Math.min(20, Math.max(1, (Number(field.value) || 0) + 1))
                                field.onChange(current)
                              }}
                              className="h-10 w-10 text-base font-bold bg-slate-100 hover:bg-slate-200 border-slate-300 cursor-pointer"
                            >
                              +
                            </Button>
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>

                  {/* Dynamic Multi-Inverter Brand, Serial, Warranty & Photo Upload List */}
                  <div className="space-y-3 p-4 bg-slate-50/70 rounded-xl border border-slate-200">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-slate-800">
                        Inverter Unit Details ({inverterList.length} {inverterList.length === 1 ? 'Unit' : 'Units'})
                      </p>
                      
                    </div>

                    <div className="space-y-3">
                      {inverterList.map((inv, idx) => (
                        <div key={idx} className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-3.5">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                            <span className="text-xs font-bold text-slate-800">Inverter #{idx + 1} Configuration &amp; Photo</span>
                            {inverterPhotos[idx] && (
                              <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Photo Selected
                              </span>
                            )}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                            <div>
                              <label className="text-[11px] font-bold text-slate-600 block mb-1">
                                Inverter #{idx + 1} Brand *
                              </label>
                              <AutoSuggestInput
                                value={inv.brand || ''}
                                onChange={(val) => handleInverterChange(idx, 'brand', val)}
                                options={INVERTER_BRANDS}
                                placeholder="Type or select brand..."
                                className="h-9 text-xs bg-white"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] font-bold text-slate-600 block mb-1">
                                Inverter #{idx + 1} Serial # *
                              </label>
                              <Input
                                placeholder="Serial number..."
                                value={inv.serial || ''}
                                onChange={(e) => handleInverterChange(idx, 'serial', e.target.value)}
                                className="h-9 text-xs font-mono"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] font-bold text-slate-600 block mb-1">
                                Inverter #{idx + 1} Warranty End Date
                              </label>
                              <DateInput
                                value={inv.warrantyExpiry || ''}
                                onChange={(e) => handleInverterChange(idx, 'warrantyExpiry', e.target.value)}
                                className="h-9"
                              />
                            </div>
                          </div>

                          <div className="pt-2 border-t border-slate-100">
                            <CameraPhotoCapture
                              label={`Inverter #${idx + 1} Hardware Photo`}
                              badge={`INV #${idx + 1}`}
                              guideType="equipment"
                              compact
                              file={inverterPhotos[idx] || null}
                              onFileSelect={(file) => {
                                setInverterPhotos(prev => {
                                  const updated = [...prev]
                                  updated[idx] = file
                                  return updated
                                })
                              }}
                              fileNamePrefix={`inverter_${idx + 1}`}
                              subtext={`Take a photo of Inverter #${idx + 1} showing model & serial label, or upload from gallery.`}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Inverter Monitoring Portal Credentials */}
                  <div className="space-y-3 p-4 bg-amber-50/40 rounded-xl border border-amber-200/60">
                    <div className="flex items-center justify-between border-b border-amber-200/50 pb-2">
                      <span className="text-xs font-bold text-[#002868]">Inverter Monitoring Portal Credentials</span>
                      <span className="text-[10px] text-amber-800 font-medium">For IP/NOC remote monitoring</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <FormField control={form.control} name="inverterUsername" render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Inverter Portal Username</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter username or email..." {...field} value={field.value || ''} className="h-10 text-xs bg-white" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />

                      <FormField control={form.control} name="inverterPassword" render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold">Inverter Portal Password</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter portal password..." {...field} value={field.value || ''} className="h-10 text-xs bg-white" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                    </div>
                  </div>
                </div>

                {/* 3. Solar Panels, 4. Battery Storage & 5. Mounting — hidden for Monitoring Promo (Inverter-only flow) */}
                {!isPromo && (
                <>
                {/* 3. Solar Panels Section */}
                <div className="space-y-4 pt-2 border-t border-line/60">
                  <h3 className="text-xs font-bold text-[#002868] uppercase tracking-wider">Solar Panel Specifications</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                    {/* Panel Technology */}
                    <FormField control={form.control} name="panelTechnology" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Panel Technology *</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ''}>
                          <FormControl>
                            <SelectTrigger className="h-10 text-xs">
                              <SelectValue placeholder="Select Technology..." />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {['TOPCON', 'ABC', 'HJT', 'HIBC', 'TBC', 'PERC', 'Monocrystalline', 'Polycrystalline', 'Other'].map(t => (
                              <SelectItem key={t} value={t}>{t}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />

                    {/* Panel Brand */}
                    <FormField control={form.control} name="panelBrand" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Panel Brand *</FormLabel>
                        <FormControl>
                          <AutoSuggestInput
                            value={field.value || ''}
                            onChange={field.onChange}
                            options={PANEL_BRANDS}
                            placeholder="Type or select panel brand..."
                            className="h-10 text-xs bg-white"
                          />
                        </FormControl>
                      </FormItem>
                    )} />

                    {/* Panel Wattage (W) */}
                    <FormField control={form.control} name="panelWattage" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Panel Wattage (W) *</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="e.g. 585"
                            value={field.value || ''}
                            onChange={(e) => field.onChange(Number(e.target.value) || 0)}
                            className="h-10 text-xs font-bold"
                          />
                        </FormControl>
                      </FormItem>
                    )} />

                    {/* No of Panels */}
                    <FormField control={form.control} name="noOfPanels" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">No of Panels *</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="e.g. 10"
                            value={field.value || ''}
                            onChange={(e) => field.onChange(Number(e.target.value) || 0)}
                            className="h-10 text-xs font-bold"
                          />
                        </FormControl>
                      </FormItem>
                    )} />

                    {/* Total Wattage (Calculated) */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-700 block">Total Wattage (Calculated)</label>
                      <div className="h-10 px-3 bg-amber-50/70 border border-amber-300/80 rounded-md flex items-center justify-between">
                        <span className="text-xs font-mono font-bold text-amber-950">
                          {((form.watch('panelWattage') || 0) * (form.watch('noOfPanels') || 0)).toLocaleString()} W
                        </span>
                        <span className="text-[11px] font-semibold text-amber-700">
                          ({(((form.watch('panelWattage') || 0) * (form.watch('noOfPanels') || 0)) / 1000).toFixed(2)} kW)
                        </span>
                      </div>
                    </div>

                    {/* Panel Type */}
                    <FormField control={form.control} name="panelType" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Panel Type</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ''}>
                          <FormControl>
                            <SelectTrigger className="h-10 text-xs">
                              <SelectValue placeholder="Select Panel Type..." />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Monofacial">Monofacial</SelectItem>
                            <SelectItem value="Bifacial">Bifacial</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />

                    {/* Panel Warranty End Date */}
                    <FormField control={form.control} name="panelWarrantyExpiry" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Panel Warranty End Date</FormLabel>
                        <FormControl>
                          <DateInput value={field.value || ''} onChange={field.onChange} className="h-10" />
                        </FormControl>
                      </FormItem>
                    )} />
                  </div>

                  {/* Solar Panel Photo Capture */}
                  <div className="pt-2">
                    <CameraPhotoCapture
                      label="Solar PV Panels Array Photo"
                      badge="PV PANELS"
                      guideType="equipment"
                      compact
                      file={panelPhoto}
                      onFileSelect={setPanelPhoto}
                      fileNamePrefix="solar_panels"
                      subtext="Take a photo of installed solar PV panels array, or upload from gallery."
                    />
                  </div>
                </div>

                {/* 4. Battery Storage Section - Only for Hybrid / Non-Grid-Tied */}
                {!isGridTied && (
                  <div className="space-y-4 pt-2 border-t border-line/60">
                    <h3 className="text-xs font-bold text-[#002868] uppercase tracking-wider">Battery Storage Specifications</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                    {/* Battery Category */}
                    <FormField control={form.control} name="batteryCategory" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Battery Category</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ''}>
                          <FormControl>
                            <SelectTrigger className="h-10 text-xs">
                              <SelectValue placeholder="Select Category..." />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="High Voltage">High Voltage</SelectItem>
                            <SelectItem value="Low Voltage">Low Voltage</SelectItem>
                            <SelectItem value="Not Installed">Not Installed</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />

                    {/* Battery Type */}
                    <FormField control={form.control} name="batteryType" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Battery Type</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ''}>
                          <FormControl>
                            <SelectTrigger className="h-10 text-xs">
                              <SelectValue placeholder="Select Battery Type..." />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="Lithium">Lithium</SelectItem>
                            <SelectItem value="Tubular">Tubular</SelectItem>
                            <SelectItem value="Lead Acid">Lead Acid</SelectItem>
                            <SelectItem value="Gel">Gel</SelectItem>
                            <SelectItem value="Not Installed">Not Installed</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />

                    {/* Battery Brand */}
                    <FormField control={form.control} name="batteryBrand" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Battery Brand</FormLabel>
                        <FormControl>
                          <AutoSuggestInput
                            value={field.value || ''}
                            onChange={field.onChange}
                            options={BATTERY_BRANDS}
                            placeholder="Type or select battery brand..."
                            className="h-10 text-xs bg-white"
                          />
                        </FormControl>
                      </FormItem>
                    )} />

                    {/* Battery Ingress Protection (IP) */}
                    <FormField control={form.control} name="batteryIngressProtection" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Battery Ingress Protection (IP)</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ''}>
                          <FormControl>
                            <SelectTrigger className="h-10 text-xs">
                              <SelectValue placeholder="Select IP Rating..." />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {IP_LIST.map((ip) => (
                              <SelectItem key={ip} value={ip}>{ip}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />

                    {/* No. of Batteries */}
                    <FormField control={form.control} name="noOfBatteries" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-bold text-[#002868]">No. of Batteries</FormLabel>
                        <FormControl>
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const current = Math.max(0, (Number(field.value) || 0) - 1)
                                field.onChange(current)
                              }}
                              className="h-10 w-10 text-base font-bold bg-slate-100 hover:bg-slate-200 border-slate-300 cursor-pointer"
                            >
                              -
                            </Button>
                            <Input
                              type="number"
                              min={0}
                              max={20}
                              value={field.value ?? 0}
                              onChange={(e) => {
                                const val = Math.max(0, Number(e.target.value) || 0)
                                field.onChange(val)
                              }}
                              className="h-10 text-xs font-bold text-center font-mono bg-white"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const current = Math.min(20, (Number(field.value) || 0) + 1)
                                field.onChange(current)
                              }}
                              className="h-10 w-10 text-base font-bold bg-slate-100 hover:bg-slate-200 border-slate-300 cursor-pointer"
                            >
                              +
                            </Button>
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>

                  {/* Dynamic Multi-Battery Details & Photo Upload */}
                  {Number(form.watch('noOfBatteries') || 0) > 0 && (
                    <div className="space-y-3 p-4 bg-slate-50/70 rounded-xl border border-slate-200">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-bold text-slate-800">
                          Battery Unit Details ({batteryWarrantyList.length || 1} {batteryWarrantyList.length === 1 ? 'Unit' : 'Units'})
                        </p>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {batteryWarrantyList.map((expiry, idx) => (
                          <div key={idx} className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-3.5">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                              <span className="text-xs font-bold text-slate-800">Battery #{idx + 1} Configuration &amp; Photo</span>
                              {batteryPhotos[idx] && (
                                <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Photo Selected
                                </span>
                              )}
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] font-bold text-slate-600 block">
                                Battery #{idx + 1} Warranty End Date
                              </label>
                              <DateInput
                                value={expiry || ''}
                                onChange={(e) => handleBatteryWarrantyChange(idx, e.target.value)}
                                className="h-9"
                              />
                            </div>

                            <div className="pt-2 border-t border-slate-100">
                              <CameraPhotoCapture
                                label={`Battery #${idx + 1} Hardware Photo`}
                                badge={`BATTERY #${idx + 1}`}
                                guideType="equipment"
                                compact
                                file={batteryPhotos[idx] || null}
                                onFileSelect={(file) => {
                                  setBatteryPhotos(prev => {
                                    const updated = [...prev]
                                    updated[idx] = file
                                    return updated
                                  })
                                }}
                                fileNamePrefix={`battery_${idx + 1}`}
                                subtext={`Take a photo of Battery #${idx + 1} showing serial & specs, or upload from gallery.`}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

                {/* 5. Earthing, Protection & Structure */}
                <div className="space-y-4 pt-2 border-t border-line/60">
                  <h3 className="text-xs font-bold text-[#002868] uppercase tracking-wider">Earthing, Protection &amp; Structure</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                    {/* Earthing Type */}
                    <FormField control={form.control} name="earthingType" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Earthing</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ''}>
                          <FormControl>
                            <SelectTrigger className="h-10 text-xs">
                              <SelectValue placeholder="Select Earthing..." />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="AC">AC</SelectItem>
                            <SelectItem value="DC">DC</SelectItem>
                            <SelectItem value="Dual">AC &amp; DC / Dual</SelectItem>
                            <SelectItem value="None">None</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />

                    {/* OHMs */}
                    <FormField control={form.control} name="earthingOhms" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">OHMs</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. 0.5"
                            value={field.value || ''}
                            onChange={field.onChange}
                            className="h-10 text-xs font-mono font-bold"
                          />
                        </FormControl>
                      </FormItem>
                    )} />

                    {/* Earthing Last Check Date */}
                    <FormField control={form.control} name="lastCheckDate" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-bold text-[#002868]">Last Check Date</FormLabel>
                        <FormControl>
                          <DateInput
                            value={field.value || ''}
                            onChange={field.onChange}
                            className="h-10"
                          />
                        </FormControl>
                      </FormItem>
                    )} />

                    {/* Structure Type */}
                    <FormField control={form.control} name="structureType" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Structure Type</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ''}>
                          <FormControl>
                            <SelectTrigger className="h-10 text-xs">
                              <SelectValue placeholder="Select Structure..." />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {STRUCTURE_TYPES.map((st) => (
                              <SelectItem key={st} value={st}>{st}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />

                    {/* Structure Coating / Material */}
                    <FormField control={form.control} name="structureMaterial" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Structure Coating / Material</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ''}>
                          <FormControl>
                            <SelectTrigger className="h-10 text-xs">
                              <SelectValue placeholder="Select Material..." />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {STRUCTURE_MATERIALS.map((sm) => (
                              <SelectItem key={sm} value={sm}>{sm}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />

                    {/* System Installation Date */}
                    <FormField control={form.control} name="installationDate" render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">System Installation Date</FormLabel>
                        <FormControl>
                          <DateInput
                            value={field.value || ''}
                            onChange={field.onChange}
                            className="h-10"
                          />
                        </FormControl>
                      </FormItem>
                    )} />
                  </div>
                </div>
                </>
                )}

                <div className="flex justify-between pt-4 border-t border-line">
                  <Button type="button" variant="outline" onClick={() => setActiveTab(1)} className="text-xs gap-2 cursor-pointer">
                    <ChevronLeft className="w-4 h-4" /> Previous: Customer Details
                  </Button>
                  {isPromo ? (
                    <Button
                      type="submit"
                      disabled={uploading || form.formState.isSubmitting}
                      className="bg-[#135d86] hover:bg-[#f16232] text-white font-bold text-sm px-8 h-11 shadow-md gap-2.5 cursor-pointer disabled:opacity-75"
                    >
                      {uploading || form.formState.isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-white" />
                          Creating Sale...
                        </>
                      ) : (
                        <>
                          <Check className="w-4 h-4" />
                          Save &amp; Create Sale
                        </>
                      )}
                    </Button>
                  ) : (
                    <Button type="button" onClick={() => handleNextTab(3)} className="bg-[#135d86] hover:bg-[#f16232] text-white font-bold text-xs gap-2 px-6 shadow-sm cursor-pointer">
                      Next: Installer Details <ChevronRight className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* ═══════════════════════════════════════════════════════════
              TAB 3: Installer Details & System Audit (Updated)
          ═══════════════════════════════════════════════════════════ */}
          {activeTab === 3 && !isPromo && (
            <Card className="shadow-sm border-line bg-white animate-reveal">
              <CardContent className="p-6 space-y-6">
                <div className="border-b border-line pb-3">
                  <h2 className="text-lg font-bold text-[var(--color-graphite)]">3. System Audit Details</h2>
                  <p className="text-xs text-[var(--color-slate-custom)]">Enter audit date, installer contact info, and component audit statuses.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {/* Date of Audit (Renamed from Date of Installation) */}
                  <FormField control={form.control} name="lastAuditDate" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-bold text-[#002868]">Date of Audit *</FormLabel>
                      <FormControl><DateInput value={field.value || ''} onChange={field.onChange} className="h-10" /></FormControl>
                    </FormItem>
                  )} />

                  {/* Installer Name Dropdown */}
                  <FormField control={form.control} name="installerName" render={({ field }) => {
                    const installerUsers = (users || []).filter(u => u.role === 'INSTALLATION' || u.role === 'OM_MANAGER' || u.role === 'SUPER_ADMIN' || u.role === 'ADMIN')
                    const installerList = installerUsers.length > 0 
                      ? installerUsers.map(u => u.fullName) 
                      : (users || []).map(u => u.fullName)

                    return (
                      <FormItem>
                        <FormLabel className="text-xs font-semibold">Installer Name</FormLabel>
                        <Select
                          value={field.value || ''}
                          onValueChange={(val) => {
                            field.onChange(val)
                          }}
                        >
                          <FormControl>
                            <SelectTrigger className="h-10 text-xs bg-white">
                              <SelectValue placeholder="Select Installer..." />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {installerList.map((name) => (
                              <SelectItem key={name} value={name}>
                                {name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )
                  }} />

                  {/* Contact No */}
                  <FormField control={form.control} name="installerContact" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold">Contact No</FormLabel>
                      <FormControl><Input placeholder="03000000000..." {...field} className="h-10 text-xs font-mono" /></FormControl>
                    </FormItem>
                  )} />

                  {/* Email Address */}
                  <FormField control={form.control} name="installerEmail" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs font-semibold">Email Address</FormLabel>
                      <FormControl><Input type="email" placeholder="installer@example.com" {...field} className="h-10 text-xs" /></FormControl>
                    </FormItem>
                  )} />
                </div>

                {/* 7-Point Audit Checklist */}
                <div className="space-y-3 pt-2">
                  <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">System Components Audit Checklist</h3>
                  <div className="border border-amber-200/80 rounded-xl overflow-hidden bg-amber-50/20">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4">
                      {[
                        { name: 'inverterAuditStatus',   label: 'Inverter Status' },
                        { name: 'panelAuditStatus',      label: 'Panel Status' },
                        ...(!isGridTied ? [{ name: 'batteryAuditStatus',    label: 'Battery Status' }] : []),
                        { name: 'structureAuditStatus',  label: 'Structure Status' },
                        { name: 'cableAuditStatus',      label: 'Cable Status' },
                        { name: 'earthingAuditStatus',   label: 'AC/DC Earthing Status' },
                        { name: 'breakersAuditStatus',   label: 'Breakers Status' },
                      ].map((item) => (
                        <FormField
                          key={item.name}
                          control={form.control}
                          name={item.name as any}
                          render={({ field, fieldState }) => (
                            <FormItem className="flex flex-col gap-1 bg-white p-3 rounded-lg border border-gray-200">
                              <div className="flex items-center justify-between gap-4">
                                <FormLabel className="text-xs font-bold text-gray-800 m-0">{item.label} *</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value || ''}>
                                  <FormControl>
                                    <SelectTrigger className={`h-8 text-xs w-48 ${fieldState.error ? 'border-red-500 ring-2 ring-red-200 bg-red-50/20' : ''}`}>
                                      <SelectValue placeholder="Select Status..." />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    {AUDIT_STATUSES.map(st => (
                                      <SelectItem key={st} value={st}>{st}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-6 border-t border-line">
                  <Button type="button" variant="outline" onClick={() => setActiveTab(2)} className="text-xs gap-2 cursor-pointer">
                    <ChevronLeft className="w-4 h-4" /> Previous: Solar System Details
                  </Button>
                  <Button
                    type="submit"
                    disabled={uploading || form.formState.isSubmitting}
                    className="bg-[#135d86] hover:bg-[#f16232] text-white font-bold text-sm px-8 h-11 shadow-md gap-2.5 cursor-pointer disabled:opacity-75"
                  >
                    {uploading || form.formState.isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-white" />
                        Creating Sale...
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        Create Sale
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </form>
      </Form>

      {/* Signup Success Modal Popup */}
      {successModalData && (
        <Dialog open={true} onOpenChange={() => {}}>
          <DialogContent className="max-w-md bg-white p-0 overflow-hidden border-0 shadow-2xl rounded-2xl">
            <div className="bg-[#002868] text-white p-6 text-center relative overflow-hidden">
              <div className="mx-auto w-14 h-14 bg-emerald-500 text-white rounded-full flex items-center justify-center mb-3 shadow-lg ring-4 ring-white/20">
                <CheckCircle2 className="h-8 w-8 text-white" />
              </div>
              <h2 className="text-xl font-bold font-display">Signup Submitted Successfully!</h2>
              <p className="text-slate-200 text-xs mt-1">Customer Registration Form (CRF) has been generated.</p>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
                <div className="flex justify-between border-b border-slate-200 pb-2">
                  <span className="text-slate-500 font-medium">Customer Name:</span>
                  <span className="font-bold text-[#002868]">{successModalData.fullName}</span>
                </div>
                <div className="flex justify-between border-b border-slate-200 pb-2">
                  <span className="text-slate-500 font-medium">CRF Number:</span>
                  <span className="font-mono font-bold text-amber-600">{successModalData.crfNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Total Subscription Payable:</span>
                  <span className="font-bold text-emerald-700 font-mono">PKR {successModalData.totalAmount.toLocaleString()}</span>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-2">
                <a
                  href={`/api/signup/${successModalData.customerId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full"
                >
                  <Button className="w-full bg-[#135d86] hover:bg-[#f16232] text-white font-bold text-xs py-3 flex items-center justify-center gap-2 rounded-xl shadow-md cursor-pointer">
                    <Download className="h-4 w-4 text-amber-400" />
                    Download / Print Signup Form (CRF PDF)
                  </Button>
                </a>

                <Button
                  variant="outline"
                  onClick={() => router.push(`/dashboard/customers/${successModalData.customerId}`)}
                  className="w-full border-slate-300 hover:bg-slate-50 text-slate-800 font-bold text-xs py-2.5 rounded-xl cursor-pointer"
                >
                  Go to Customer Profile →
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
