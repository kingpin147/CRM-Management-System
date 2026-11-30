'use client'

import * as React from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Search, RotateCcw, Eye, SearchX, Loader2 } from 'lucide-react'

import { SectionHeader } from '@/components/ui/section-header'

type CustomerRecord = {
  id: string
  customerCode: string
  crfNumber: string | null
  fullName: string
  contactNumber: string
  pocNumber?: string | null
  cnic: string
  email: string | null
  customerType: string
  status: string
  address: string
  city: string
  signupDate?: Date | string | null
}

type SearchState = 'idle' | 'loading' | 'done' | 'error'

export function CustomerSearchForm({
  canRegisterCustomer
}: {
  canRegisterCustomer: boolean
}) {
  const [customerCode, setCustomerCode]     = React.useState('')
  const [crfNumber, setCrfNumber]           = React.useState('')
  const [fullName, setFullName]             = React.useState('')
  const [contactNumber, setContactNumber]   = React.useState('')
  const [cnic, setCnic]                     = React.useState('')
  const [email, setEmail]                   = React.useState('')
  const [address, setAddress]               = React.useState('')
  const [addressSuggestions, setAddressSuggestions] = React.useState<string[]>([])
  const [showSuggestions, setShowSuggestions] = React.useState(false)

  const [results, setResults]     = React.useState<CustomerRecord[]>([])
  const [searchState, setSearchState] = React.useState<SearchState>('idle')
  const [errorMsg, setErrorMsg]   = React.useState('')

  const handleAddressChange = async (val: string) => {
    setAddress(val)
    if (val.trim().length >= 3) {
      try {
        const res = await fetch(`/api/customers/address-suggestions?q=${encodeURIComponent(val)}`)
        if (res.ok) {
          const data = await res.json()
          setAddressSuggestions(data)
          setShowSuggestions(true)
        }
      } catch (err) {
        console.error(err)
      }
    } else {
      setAddressSuggestions([])
      setShowSuggestions(false)
    }
  }

  const handleReset = () => {
    setCustomerCode('')
    setCrfNumber('')
    setFullName('')
    setContactNumber('')
    setCnic('')
    setEmail('')
    setAddress('')
    setAddressSuggestions([])
    setShowSuggestions(false)
    setResults([])
    setSearchState('idle')
    setErrorMsg('')
  }

  const handleSearch = async () => {
    const params = new URLSearchParams()
    if (customerCode.trim())  params.set('customerCode',  customerCode.trim())
    if (crfNumber.trim())     params.set('crfNumber',     crfNumber.trim())
    if (fullName.trim())      params.set('fullName',      fullName.trim())
    if (contactNumber.trim()) params.set('contactNumber', contactNumber.trim())
    if (cnic.trim())          params.set('cnic',          cnic.trim())
    if (email.trim())         params.set('email',         email.trim())
    if (address.trim())       params.set('address',       address.trim())

    if (params.toString() === '') {
      setErrorMsg('Please enter at least one search criterion.')
      setSearchState('error')
      return
    }

    setSearchState('loading')
    setErrorMsg('')

    try {
      const res = await fetch(`/api/customers/search?${params.toString()}`)
      if (!res.ok) {
        const body = await res.json()
        throw new Error(body.error || 'Search failed.')
      }
      const data: CustomerRecord[] = await res.json()
      setResults(data)
      setSearchState('done')
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'An unexpected error occurred.')
      setSearchState('error')
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSearch()
  }

  return (
    <div className="space-y-6">
      {/* 6-Field Search Card */}
      <Card className="shadow-sm border-line bg-white overflow-hidden">
        <SectionHeader>
          Customer Search
        </SectionHeader>
        <CardContent className="pt-6">
          <form onSubmit={(e) => { e.preventDefault(); handleSearch() }} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">

              {/* Row 1: Customer ID & CRF # */}
              <div className="space-y-1">
                <label className="text-sm font-semibold text-[var(--color-graphite)] flex items-center gap-1">
                  Customer ID:
                </label>
                <Input
                  type="text"
                  placeholder="Enter Customer ID"
                  value={customerCode}
                  onChange={(e) => setCustomerCode(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="bg-white border-line text-sm focus-visible:ring-[var(--color-amber)] placeholder:text-gray-400"
                />
                <p className="text-[11px] text-gray-400">Please enter your customer id</p>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-semibold text-[var(--color-graphite)] flex items-center gap-1">
                  CRF #:
                </label>
                <Input
                  type="text"
                  placeholder="Enter your CRF #"
                  value={crfNumber}
                  onChange={(e) => setCrfNumber(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="bg-white border-line text-sm focus-visible:ring-[var(--color-amber)] placeholder:text-gray-400"
                />
                <p className="text-[11px] text-gray-400">Please enter your CRF #</p>
              </div>

              {/* Row 2: Full Name & Contact Number */}
              <div className="space-y-1">
                <label className="text-sm font-semibold text-[var(--color-graphite)] flex items-center gap-1">
                  Full Name:
                </label>
                <Input
                  type="text"
                  placeholder="Enter full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="bg-white border-line text-sm focus-visible:ring-[var(--color-amber)] placeholder:text-gray-400"
                />
                <p className="text-[11px] text-gray-400">Please enter your full name</p>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-semibold text-[var(--color-graphite)] flex items-center gap-1">
                  Contact Number:
                </label>
                <Input
                  type="text"
                  placeholder="Enter contact number"
                  value={contactNumber}
                  onChange={(e) => setContactNumber(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="bg-white border-line text-sm focus-visible:ring-[var(--color-amber)] placeholder:text-gray-400"
                />
                <p className="text-[11px] text-gray-400">Please enter your contact number</p>
              </div>

              {/* Row 3: CNIC & Email */}
              <div className="space-y-1">
                <label className="text-sm font-semibold text-[var(--color-graphite)] flex items-center gap-1">
                  CNIC:
                </label>
                <Input
                  type="text"
                  placeholder="cnic"
                  value={cnic}
                  onChange={(e) => setCnic(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="bg-white border-line text-sm focus-visible:ring-[var(--color-amber)] placeholder:text-gray-400"
                />
                <p className="text-[11px] text-gray-400">Please enter your cnic</p>
              </div>

              <div className="space-y-1">
                <label className="text-sm font-semibold text-[var(--color-graphite)] flex items-center gap-1">
                  Email:
                </label>
                <Input
                  type="email"
                  placeholder="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="bg-white border-line text-sm focus-visible:ring-[var(--color-amber)] placeholder:text-gray-400"
                />
                <p className="text-[11px] text-gray-400">Please enter your email</p>
              </div>

              <div className="space-y-1 relative md:col-span-2">
                <label className="text-sm font-semibold text-[var(--color-graphite)] flex items-center gap-1">
                  Address:
                </label>
                <Input
                  type="text"
                  placeholder="Enter address"
                  value={address}
                  onChange={(e) => handleAddressChange(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onFocus={() => { if (addressSuggestions.length > 0) setShowSuggestions(true) }}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                  className="bg-white border-line text-sm focus-visible:ring-[var(--color-amber)] placeholder:text-gray-400"
                />
                <p className="text-[11px] text-gray-400">Please enter your address</p>
                {showSuggestions && addressSuggestions.length > 0 && (
                  <div className="absolute z-10 w-full bg-white border border-line rounded-md shadow-lg mt-1 top-full max-h-48 overflow-y-auto">
                    {addressSuggestions.map((sugg, idx) => (
                      <div
                        key={idx}
                        className="px-3 py-2 text-sm cursor-pointer hover:bg-gray-100"
                        onClick={() => {
                          setAddress(sugg)
                          setShowSuggestions(false)
                        }}
                      >
                        {sugg}
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>

            {/* Error message */}
            {searchState === 'error' && errorMsg && (
              <p className="text-xs text-rose-500 font-medium">{errorMsg}</p>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={handleReset} className="gap-2 text-xs cursor-pointer">
                <RotateCcw className="h-3.5 w-3.5" /> Clear Filters
              </Button>
              <Button
                type="submit"
                className="gap-2 text-xs shadow-sm cursor-pointer"
                disabled={searchState === 'loading'}
              >
                {searchState === 'loading' ? (
                  <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Searching…</>
                ) : (
                  <><Search className="h-3.5 w-3.5" /> Search Customer</>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Customer Results Table — only shown after a search */}
      {searchState !== 'idle' && (
        <Card className="shadow-sm border-line overflow-hidden">
          <CardHeader className="py-4 bg-[var(--color-paper)]/50 border-b border-line flex flex-row items-center justify-between">
            <CardTitle className="text-base font-bold text-[var(--color-graphite)]">
              {searchState === 'loading'
                ? 'Searching…'
                : `Search Results (${results.length})`}
            </CardTitle>
            <span className="text-xs text-[var(--color-slate-custom)] font-medium">
              Click &quot;View Profile&quot; to inspect customer details
            </span>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Customer ID</TableHead>
                  <TableHead>CRF #</TableHead>
                  <TableHead>Full Name</TableHead>
                  <TableHead>Contact Number</TableHead>
                  <TableHead>CNIC</TableHead>
                  <TableHead>Customer Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {searchState === 'loading' ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-32 text-center text-xs text-[var(--color-slate-custom)]">
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Searching customers…
                      </div>
                    </TableCell>
                  </TableRow>
                ) : results.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-32 text-center text-xs text-[var(--color-slate-custom)]">
                      <div className="flex flex-col items-center gap-2">
                        <SearchX className="h-6 w-6 text-gray-300" />
                        No matching customers found. Adjust your search criteria above.
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  results.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-mono text-xs font-semibold text-[var(--color-ink)]">
                        {c.customerCode?.replace(/\D/g, '') || c.customerCode}
                      </TableCell>
                      <TableCell className="font-mono text-xs font-medium text-[var(--color-graphite)]">
                        {c.crfNumber || (c.customerCode ? `CRF-${c.customerCode.replace(/\D/g, '')}` : '—')}
                      </TableCell>
                      <TableCell className="font-bold text-xs text-slate-900">
                        {c.fullName}
                        {c.email && <span className="block font-normal text-[11px] text-slate-400">{c.email}</span>}
                      </TableCell>
                      <TableCell className="text-xs">
                        <div>{c.contactNumber}</div>
                        {c.pocNumber && (
                          <div className="text-[10px] text-gray-400 font-mono">POC: {c.pocNumber}</div>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-[var(--color-slate-custom)]">{c.cnic}</TableCell>
                      <TableCell className="text-xs">
                        <Badge variant="outline" className="rounded-full bg-slate-50 text-slate-700 text-xs font-medium border-slate-200 px-2.5 py-0.5">
                          {c.customerType}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">
                        {(() => {
                          const st = c.status
                          let label = st?.replace(/_/g, ' ')
                          let style = 'rounded-full px-2.5 py-0.5 bg-slate-100 text-slate-700 border-slate-200 text-xs font-semibold'
                          if (st === 'SIGNUP_GENERATED') {
                            label = 'Pending on Sales'
                            style = 'rounded-full px-2.5 py-0.5 bg-amber-50 text-amber-800 border-amber-200 text-xs font-semibold'
                          } else if (st === 'PENDING_PAYMENT_VERIFICATION') {
                            label = 'Pending for Payment Verification'
                            style = 'rounded-full px-2.5 py-0.5 bg-blue-50 text-blue-800 border-blue-200 text-xs font-semibold'
                          } else if (st === 'PENDING_ACTIVATION') {
                            label = 'Pending for O&M'
                            style = 'rounded-full px-2.5 py-0.5 bg-sky-50 text-sky-800 border-sky-200 text-xs font-semibold'
                          } else if (st === 'CONNECTION_ACTIVE') {
                            label = 'Active'
                            style = 'rounded-full px-2.5 py-0.5 bg-emerald-50 text-emerald-700 border-emerald-200 text-xs font-semibold'
                          } else if (st === 'TEMPORARY_BLOCKED') {
                            label = 'Temporary Blocked'
                            style = 'rounded-full px-2.5 py-0.5 bg-amber-50 text-amber-800 border-amber-200 text-xs font-semibold'
                          } else if (st === 'PERMANENT_DISCONNECTION') {
                            label = 'Terminated'
                            style = 'rounded-full px-2.5 py-0.5 bg-rose-50 text-rose-700 border-rose-200 text-xs font-semibold'
                          }
                          return (
                            <Badge variant="outline" className={style}>
                              {label}
                            </Badge>
                          )
                        })()}
                      </TableCell>
                      <TableCell className="text-right">
                        <Link href={`/dashboard/customers/${c.id}`}>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-full text-slate-500 hover:text-[#002868] hover:bg-slate-100 cursor-pointer"
                            title="View Profile"
                            aria-label="View Profile"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
