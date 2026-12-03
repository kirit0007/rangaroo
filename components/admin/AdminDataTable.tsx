'use client';

import React, { useMemo, useState } from 'react';
import {
  ColumnFiltersState,
  RowData,
  SortingState,
  RowSelectionState,
  flexRender,
} from '@tanstack/react-table';
import {
  LegacyColumnDef as ColumnDef,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useLegacyTable as useReactTable,
} from '@tanstack/react-table/legacy';
import { ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';

export interface FacetedFilterOption {
  label: string;
  value: string;
  count?: number;
}

export interface BulkAction<TData> {
  label: string;
  variant?: 'default' | 'danger';
  onClick: (selectedRows: TData[], clearSelection: () => void) => void | Promise<void>;
}

interface AdminDataTableProps<TData extends RowData> {
  data: TData[];
  columns: ColumnDef<TData, any>[];
  searchPlaceholder?: string;
  searchKey?: string;
  facetedFilterKey?: string;
  facetedOptions?: FacetedFilterOption[];
  bulkActions?: BulkAction<TData>[];
  pageSize?: number;
  isLoading?: boolean;
  emptyMessage?: string;
  getRowId?: (row: TData, index: number) => string;
}

export function AdminDataTable<TData extends RowData>({
  data,
  columns,
  searchPlaceholder = 'Search records...',
  facetedFilterKey,
  facetedOptions = [],
  bulkActions = [],
  pageSize = 15,
  isLoading = false,
  emptyMessage = 'No matching records found.',
  getRowId,
}: AdminDataTableProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [activeFacet, setActiveFacet] = useState<string>('ALL');

  const filteredData = useMemo(() => {
    if (!facetedFilterKey || activeFacet === 'ALL') return data;
    return data.filter((row: any) => String(row?.[facetedFilterKey] ?? '').toLowerCase() === activeFacet.toLowerCase());
  }, [data, facetedFilterKey, activeFacet]);

  const tableColumns = useMemo<ColumnDef<TData, any>[]>(() => {
    if (bulkActions.length === 0) return columns;
    const selectCol: ColumnDef<TData, any> = {
      id: '__select__',
      header: ({ table }) => (
        <input
          type="checkbox"
          aria-label="Select all visible rows"
          checked={table.getIsAllPageRowsSelected()}
          onChange={table.getToggleAllPageRowsSelectedHandler()}
          className="h-4 w-4 rounded border-stone-300 text-[#EA580C] focus:ring-[#EA580C] cursor-pointer"
        />
      ),
      cell: ({ row }) => (
        <input
          type="checkbox"
          aria-label="Select row"
          checked={row.getIsSelected()}
          onChange={row.getToggleSelectedHandler()}
          className="h-4 w-4 rounded border-stone-300 text-[#EA580C] focus:ring-[#EA580C] cursor-pointer"
        />
      ),
      enableSorting: false,
    };
    return [selectCol, ...columns];
  }, [columns, bulkActions.length]);

  const table = useReactTable({
    data: filteredData,
    columns: tableColumns,
    state: { sorting, columnFilters, globalFilter, rowSelection },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageIndex: 0, pageSize } },
    getRowId,
  });

  const selectedRows = table.getSelectedRowModel().rows.map((r) => r.original);
  const clearSelection = () => setRowSelection({});

  return (
    <div className="space-y-3">
      {/* Toolbar: Search + Faceted Filter Pills */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={globalFilter ?? ''}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#EA580C]/30 focus:border-[#EA580C]"
          />
          {globalFilter && (
            <button
              type="button"
              onClick={() => setGlobalFilter('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {facetedOptions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter options">
            <button
              type="button"
              onClick={() => setActiveFacet('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeFacet === 'ALL'
                  ? 'bg-stone-900 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              All ({data.length})
            </button>
            {facetedOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setActiveFacet(opt.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  activeFacet === opt.value
                    ? 'bg-[#EA580C] text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                {opt.label}{opt.count !== undefined ? ` (${opt.count})` : ''}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Floating Bulk Action Bar (tablecn pattern) */}
      {selectedRows.length > 0 && bulkActions.length > 0 && (
        <div
          role="region"
          aria-label="Bulk actions"
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-stone-900 text-white rounded-xl shadow-md"
        >
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className="px-2 py-0.5 rounded-md bg-white/15 tabular-nums">{selectedRows.length}</span>
            <span>selected</span>
            <button
              type="button"
              onClick={clearSelection}
              className="text-stone-300 hover:text-white underline ml-2 cursor-pointer"
            >
              Clear
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {bulkActions.map((act) => (
              <button
                key={act.label}
                type="button"
                onClick={() => act.onClick(selectedRows, clearSelection)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  act.variant === 'danger'
                    ? 'bg-red-600 hover:bg-red-700 text-white'
                    : 'bg-white text-stone-900 hover:bg-stone-100'
                }`}
              >
                {act.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Responsive Table Container */}
      <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id} className="border-b border-stone-200 bg-stone-50/80">
                  {hg.headers.map((header) => {
                    const canSort = header.column.getCanSort();
                    const sorted = header.column.getIsSorted();
                    return (
                      <th
                        key={header.id}
                        className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-stone-600 whitespace-nowrap"
                      >
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className="inline-flex items-center gap-1.5 hover:text-stone-900 cursor-pointer"
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {sorted === 'asc' ? (
                              <ArrowUp className="w-3.5 h-3.5 text-[#EA580C]" />
                            ) : sorted === 'desc' ? (
                              <ArrowDown className="w-3.5 h-3.5 text-[#EA580C]" />
                            ) : (
                              <ArrowUpDown className="w-3.5 h-3.5 opacity-40" />
                            )}
                          </button>
                        ) : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-stone-100 text-sm">
              {isLoading ? (
                Array.from({ length: 5 }, (_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    {tableColumns.map((_, cIdx) => (
                      <td key={cIdx} className="px-4 py-3.5">
                        <div className="h-4 bg-stone-100 rounded w-3/4" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td colSpan={tableColumns.length} className="px-4 py-12 text-center text-stone-500">
                    {emptyMessage}
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    className={`hover:bg-stone-50/80 transition-colors ${row.getIsSelected() ? 'bg-orange-50/50' : ''}`}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-4 py-3 text-stone-800 align-middle">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-stone-200 bg-stone-50/40 text-xs text-stone-600">
          <div className="tabular-nums">
            Showing page <strong>{table.getState().pagination.pageIndex + 1}</strong> of{' '}
            <strong>{Math.max(1, table.getPageCount())}</strong> ({table.getFilteredRowModel().rows.length} rows)
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white font-semibold hover:bg-stone-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <button
              type="button"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white font-semibold hover:bg-stone-50 disabled:opacity-40 cursor-pointer"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
