'use client';

import React, { useMemo } from 'react';
import { LegacyColumnDef as ColumnDef } from '@tanstack/react-table/legacy';
import { Eye } from 'lucide-react';
import { Order, OrderStatus } from '@/types';
import { AdminDataTable, BulkAction, FacetedFilterOption } from './AdminDataTable';

interface OrdersDataTableProps {
  orders: Order[];
  canFulfill: boolean;
  onSelectOrder: (order: Order) => void;
  onBulkUpdateStatus: (orders: Order[], status: OrderStatus) => Promise<void> | void;
}

const STATUS_BADGE: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  confirmed: 'bg-blue-50 text-blue-800 border-blue-200',
  processing: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  shipped: 'bg-purple-50 text-purple-800 border-purple-200',
  delivered: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  cancelled: 'bg-red-50 text-red-800 border-red-200',
  refunded: 'bg-stone-100 text-stone-700 border-stone-200',
};

export function OrdersDataTable({
  orders,
  canFulfill,
  onSelectOrder,
  onBulkUpdateStatus,
}: OrdersDataTableProps) {
  const columns = useMemo<ColumnDef<Order, any>[]>(() => [
    {
      accessorKey: 'orderNumber',
      header: 'Order #',
      cell: ({ row }) => (
        <span className="font-mono font-bold text-stone-900">{row.original.orderNumber}</span>
      ),
    },
    {
      id: 'customer',
      accessorFn: (row) => row.shippingAddress?.fullName || row.customerEmail || 'Guest',
      header: 'Customer',
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-stone-900 text-sm">
            {row.original.shippingAddress?.fullName || 'Guest Customer'}
          </p>
          <p className="text-xs text-stone-500">{row.original.customerEmail || row.original.shippingAddress?.email || ''}</p>
        </div>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => {
        const st = String(row.original.status || 'pending').toLowerCase();
        return (
          <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold border capitalize ${STATUS_BADGE[st] || 'bg-stone-100 text-stone-700 border-stone-200'}`}>
            {st}
          </span>
        );
      },
    },
    {
      accessorKey: 'total',
      header: 'Total',
      cell: ({ row }) => (
        <span className="font-mono font-bold tabular-nums text-stone-900">
          ₹{Number(row.original.total || 0).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      accessorKey: 'createdAt',
      header: 'Date',
      cell: ({ row }) => (
        <span className="text-xs text-stone-600 tabular-nums">
          {row.original.createdAt ? new Date(row.original.createdAt).toLocaleDateString('en-IN') : '—'}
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
          onClick={() => onSelectOrder(row.original)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" /> Inspect
        </button>
      ),
    },
  ], [onSelectOrder]);

  const facetedOptions = useMemo<FacetedFilterOption[]>(() => {
    const counts = new Map<string, number>();
    orders.forEach((o) => {
      const k = String(o.status || 'pending').toLowerCase();
      counts.set(k, (counts.get(k) || 0) + 1);
    });
    return ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'].map((st) => ({
      label: st.charAt(0).toUpperCase() + st.slice(1),
      value: st,
      count: counts.get(st) || 0,
    }));
  }, [orders]);

  const bulkActions = useMemo<BulkAction<Order>[]>(() => {
    if (!canFulfill) return [];
    return [
      {
        label: 'Mark Processing',
        onClick: async (rows, clear) => {
          await onBulkUpdateStatus(rows, 'processing');
          clear();
        },
      },
      {
        label: 'Mark Shipped',
        onClick: async (rows, clear) => {
          await onBulkUpdateStatus(rows, 'shipped');
          clear();
        },
      },
      {
        label: 'Mark Delivered',
        onClick: async (rows, clear) => {
          await onBulkUpdateStatus(rows, 'delivered');
          clear();
        },
      },
    ];
  }, [canFulfill, onBulkUpdateStatus]);

  return (
    <AdminDataTable
      data={orders}
      columns={columns}
      searchPlaceholder="Search order #, customer, email..."
      facetedFilterKey="status"
      facetedOptions={facetedOptions}
      bulkActions={bulkActions}
      getRowId={(row, i) => row.id || row.orderNumber || String(i)}
      emptyMessage="No orders match your filters."
    />
  );
}
