'use client';

import React, { useMemo } from 'react';
import { LegacyColumnDef as ColumnDef } from '@tanstack/react-table/legacy';
import { SlidersHorizontal } from 'lucide-react';
import { AdminDataTable, FacetedFilterOption } from './AdminDataTable';

export interface InventoryRow {
  id: string;
  name: string;
  sku: string;
  category: string;
  physicalStock: number;
  reservedStock: number;
  availableStock: number;
  lowStockThreshold: number;
  healthStatus?: 'out_of_stock' | 'low_stock' | 'healthy';
}

interface InventoryDataTableProps {
  items: InventoryRow[];
  canAdjust: boolean;
  onAdjust: (item: InventoryRow) => void;
}

export function InventoryDataTable({ items, canAdjust, onAdjust }: InventoryDataTableProps) {
  const enriched = useMemo(
    () =>
      items.map((it) => ({
        ...it,
        healthStatus:
          it.availableStock <= 0
            ? ('out_of_stock' as const)
            : it.availableStock <= it.lowStockThreshold
              ? ('low_stock' as const)
              : ('healthy' as const),
      })),
    [items]
  );

  const columns = useMemo<ColumnDef<InventoryRow, any>[]>(() => [
    {
      accessorKey: 'name',
      header: 'Product',
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-stone-900">{row.original.name}</p>
          <p className="text-xs font-mono text-stone-500">{row.original.sku}</p>
        </div>
      ),
    },
    { accessorKey: 'category', header: 'Category' },
    {
      accessorKey: 'physicalStock',
      header: 'Physical',
      cell: ({ row }) => <span className="font-mono tabular-nums font-semibold">{row.original.physicalStock}</span>,
    },
    {
      accessorKey: 'reservedStock',
      header: 'Reserved',
      cell: ({ row }) => <span className="font-mono tabular-nums text-amber-700 font-semibold">{row.original.reservedStock}</span>,
    },
    {
      accessorKey: 'availableStock',
      header: 'Available',
      cell: ({ row }) => {
        const avail = row.original.availableStock;
        const color =
          avail <= 0
            ? 'text-red-700 bg-red-50 border-red-200'
            : avail <= row.original.lowStockThreshold
              ? 'text-amber-800 bg-amber-50 border-amber-200'
              : 'text-emerald-800 bg-emerald-50 border-emerald-200';
        return (
          <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border ${color}`}>
            {avail}
          </span>
        );
      },
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) =>
        canAdjust ? (
          <button
            type="button"
            onClick={() => onAdjust(row.original)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Adjust
          </button>
        ) : null,
    },
  ], [canAdjust, onAdjust]);

  const facetedOptions = useMemo<FacetedFilterOption[]>(() => [
    { label: 'Healthy', value: 'healthy', count: enriched.filter((i) => i.healthStatus === 'healthy').length },
    { label: 'Low Stock', value: 'low_stock', count: enriched.filter((i) => i.healthStatus === 'low_stock').length },
    { label: 'Out of Stock', value: 'out_of_stock', count: enriched.filter((i) => i.healthStatus === 'out_of_stock').length },
  ], [enriched]);

  return (
    <AdminDataTable
      data={enriched}
      columns={columns}
      searchPlaceholder="Search product name, SKU, category..."
      facetedFilterKey="healthStatus"
      facetedOptions={facetedOptions}
      getRowId={(r) => r.id}
      emptyMessage="No inventory items match your filters."
    />
  );
}
