'use client';

import React, { useMemo } from 'react';
import { LegacyColumnDef as ColumnDef } from '@tanstack/react-table/legacy';
import { Eye } from 'lucide-react';
import { CustomerProfile } from '@/lib/admin/adminTypes';
import { AdminDataTable, FacetedFilterOption } from './AdminDataTable';

interface CustomersDataTableProps {
  customers: CustomerProfile[];
  onSelectCustomer: (customer: CustomerProfile) => void;
}

const SEGMENT_STYLE: Record<string, string> = {
  VIP: 'bg-amber-50 text-amber-800 border-amber-200',
  Regular: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  New: 'bg-blue-50 text-blue-800 border-blue-200',
  Guest: 'bg-stone-100 text-stone-700 border-stone-200',
};

export function CustomersDataTable({ customers, onSelectCustomer }: CustomersDataTableProps) {
  const columns = useMemo<ColumnDef<CustomerProfile, any>[]>(() => [
    {
      accessorKey: 'name',
      header: 'Customer',
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-stone-900">{row.original.name}</p>
          <p className="text-xs text-stone-500">{row.original.email}</p>
        </div>
      ),
    },
    {
      accessorKey: 'phone',
      header: 'Phone',
      cell: ({ row }) => <span className="font-mono text-xs text-stone-700">{row.original.phone || '—'}</span>,
    },
    {
      accessorKey: 'segment',
      header: 'Segment',
      cell: ({ row }) => (
        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold border ${SEGMENT_STYLE[row.original.segment] || 'bg-stone-100 text-stone-700'}`}>
          {row.original.segment}
        </span>
      ),
    },
    {
      accessorKey: 'totalOrders',
      header: 'Orders',
      cell: ({ row }) => <span className="font-mono tabular-nums font-semibold">{row.original.totalOrders}</span>,
    },
    {
      accessorKey: 'totalSpent',
      header: 'Total Spent',
      cell: ({ row }) => (
        <span className="font-mono tabular-nums font-bold text-stone-900">
          ₹{Number(row.original.totalSpent || 0).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) => (
        <button
          type="button"
          onClick={() => onSelectCustomer(row.original)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" /> View
        </button>
      ),
    },
  ], [onSelectCustomer]);

  const facetedOptions = useMemo<FacetedFilterOption[]>(() => (
    ['VIP', 'Regular', 'New', 'Guest'].map((seg) => ({
      label: seg,
      value: seg,
      count: customers.filter((c) => c.segment === seg).length,
    }))
  ), [customers]);

  return (
    <AdminDataTable
      data={customers}
      columns={columns}
      searchPlaceholder="Search customers..."
      facetedFilterKey="segment"
      facetedOptions={facetedOptions}
      getRowId={(c) => c.id}
      emptyMessage="No customers match your filters."
    />
  );
}
