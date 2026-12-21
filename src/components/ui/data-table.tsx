'use client'

import * as React from 'react'
import {
  ColumnDef,
  ColumnFiltersState,
  SortingState,
  flexRender,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  useTable,
  tableFeatures,
  stockFeatures,
  filterFn_includesString,
  filterFns,
} from '@tanstack/react-table'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Search, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react'

interface DataTableProps<TData extends Record<string, any>> {
  columns: ColumnDef<any, TData, any>[]
  data: TData[]
  searchKey: string
  searchPlaceholder?: string
}

export function DataTable<TData extends Record<string, any>>({
  columns,
  data,
  searchKey,
  searchPlaceholder = 'Search...',
}: DataTableProps<TData>) {
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [searchValue, setSearchValue] = React.useState<string>('')

  const deferredSearch = React.useDeferredValue(searchValue)

  // Filter data across all properties and nested objects
  const filteredData = React.useMemo(() => {
    if (!deferredSearch.trim()) return data
    const query = deferredSearch.toLowerCase().trim()

    return data.filter((item) => {
      // Check searchKey first
      if (searchKey && item[searchKey] && String(item[searchKey]).toLowerCase().includes(query)) {
        return true
      }
      // Check entire object JSON values for universal matching (Name, City, Code, Ticket ID, Description, Phone, etc.)
      const flatValues = Object.values(item)
        .map((v) => (typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? '')))
        .join(' ')
        .toLowerCase()
      return flatValues.includes(query)
    })
  }, [data, deferredSearch, searchKey])

  const features = tableFeatures({
    ...stockFeatures,
    filterFns: {
      ...filterFns,
      includesString: filterFn_includesString,
    },
    filteredRowModel: createFilteredRowModel(),
    sortedRowModel: createSortedRowModel(),
    paginatedRowModel: createPaginatedRowModel(),
  })

  const table = useTable({
    data: filteredData,
    columns,
    features,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    state: {
      sorting,
      columnFilters,
    },
  })

  return (
    <div className="min-w-0 w-full">
      <div className="flex items-center py-4">
        <div className="relative w-full sm:w-80 md:w-96">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            aria-label={searchPlaceholder}
            placeholder={searchPlaceholder}
            value={searchValue}
            onChange={(event) => setSearchValue(event.target.value)}
            className="w-full pl-9 h-10 rounded-lg border-slate-200 bg-white text-sm shadow-2xs focus-visible:ring-[var(--color-amber)]"
          />
        </div>
      </div>
      <div className="rounded-lg border border-slate-200/80 bg-white overflow-x-auto shadow-xs">
        <Table>
          <TableHeader className="bg-slate-50/90">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="hover:bg-transparent border-slate-200/80">
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort?.()
                  const sorted = header.column.getIsSorted?.()
                  const headerDef = header.column.columnDef.header
                  return (
                    <TableHead key={header.id} className="text-slate-700 font-semibold">
                      {header.isPlaceholder ? null : canSort && typeof headerDef === 'string' ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler?.()}
                          className="inline-flex items-center gap-1.5 hover:text-[#002868] transition-colors cursor-pointer select-none"
                        >
                          <span>{headerDef}</span>
                          {sorted === 'asc' ? (
                            <ArrowUp className="h-3.5 w-3.5 text-blue-600" />
                          ) : sorted === 'desc' ? (
                            <ArrowDown className="h-3.5 w-3.5 text-blue-600" />
                          ) : (
                            <ArrowUpDown className="h-3.5 w-3.5 text-blue-500/80" />
                          )}
                        </button>
                      ) : (
                        flexRender(headerDef, header.getContext())
                      )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected?.() ? "selected" : undefined}
                >
                  {(row.getVisibleCells?.() ?? row.getAllCells?.() ?? []).map((cell: any) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center text-[var(--color-slate-custom)]">
                  No results found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-end space-x-2 py-4">
        <Button
          variant="outline"
          size="sm"
          onClick={() => table.previousPage()}
          disabled={!table.getCanPreviousPage()}
          className="border-[var(--color-line)] text-[var(--color-ink)]"
        >
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => table.nextPage()}
          disabled={!table.getCanNextPage()}
          className="border-[var(--color-line)] text-[var(--color-ink)]"
        >
          Next
        </Button>
      </div>
    </div>
  )
}
