'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  TrendingUp,
  Download,
  CreditCard,
  ShoppingBag,
  Percent,
  RefreshCw,
  Radio,
  PackageOpen,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import toast from 'react-hot-toast';
import { getAdminAuthHeaders } from '@/lib/admin/useAdminSession';
import { createClient } from '@/lib/supabase/client';

const CATEGORY_COLORS = ['#C85A32', '#E67E22', '#F39C12', '#27AE60', '#8E44AD', '#2980B9'];

interface AnalyticsSummary {
  grossRevenue: number;
  netRevenue: number;
  discounts: number;
  refunds: number;
  shippingRevenue: number;
  averageOrderValue: number;
  totalOrders: number;
  activeOrders: number;
  paidOrders: number;
  pendingOrders: number;
  cancelledOrders: number;
  uniqueCustomers: number;
  repeatCustomers: number;
  repeatCustomerRate: number;
  revenueChangePct: number | null;
  ordersChangePct: number | null;
}

interface TimelinePoint {
  date: string;
  label: string;
  revenue: number;
  orders: number;
  aov: number;
}

interface ProductPerformanceRow {
  id: string;
  name: string;
  unitsSold: number;
  revenue: number;
  orderCount: number;
  category: string;
  stockRemaining: number;
}

interface CategoryStatRow {
  categoryId: string;
  name: string;
  orderCount: number;
  revenue: number;
  unitsSold: number;
  sharePct: number;
}

export default function AnalyticsAdminPage() {
  const [period, setPeriod] = useState<'7d' | '30d' | '90d'>('30d');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);

  const [summary, setSummary] = useState<AnalyticsSummary>({
    grossRevenue: 0,
    netRevenue: 0,
    discounts: 0,
    refunds: 0,
    shippingRevenue: 0,
    averageOrderValue: 0,
    totalOrders: 0,
    activeOrders: 0,
    paidOrders: 0,
    pendingOrders: 0,
    cancelledOrders: 0,
    uniqueCustomers: 0,
    repeatCustomers: 0,
    repeatCustomerRate: 0,
    revenueChangePct: null,
    ordersChangePct: null,
  });
  const [timeline, setTimeline] = useState<TimelinePoint[]>([]);
  const [products, setProducts] = useState<ProductPerformanceRow[]>([]);
  const [categories, setCategories] = useState<CategoryStatRow[]>([]);

  const fetchAnalytics = useCallback(
    async (silent = false) => {
      if (silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setErrorMsg(null);

      try {
        const headers = await getAdminAuthHeaders(false);
        const res = await fetch(`/api/admin/analytics?range=${period}`, {
          headers,
          cache: 'no-store',
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || `Failed to load analytics (${res.status})`);
        }

        if (data.summary) setSummary(data.summary);
        setTimeline(Array.isArray(data.timeline) ? data.timeline : []);
        setProducts(Array.isArray(data.products) ? data.products : []);
        setCategories(Array.isArray(data.categories) ? data.categories : []);
        setLastUpdated(data.generatedAt || new Date().toISOString());
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to load live analytics');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [period]
  );

  useEffect(() => {
    fetchAnalytics(false);
  }, [fetchAnalytics]);

  // Subscribe to Supabase Realtime on orders & products for instant live updates
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`admin-analytics-${period}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        () => {
          fetchAnalytics(true);
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'products' },
        () => {
          fetchAnalytics(true);
        }
      )
      .subscribe((status) => {
        setIsRealtimeConnected(status === 'SUBSCRIBED');
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [period, fetchAnalytics]);

  const handleExportCSV = () => {
    const headers = ['Date', 'Gross Revenue (INR)', 'Active Orders', 'Average Basket (INR)'];
    const rows = timeline.map((d) => [
      `"${d.date}"`,
      d.revenue,
      d.orders,
      d.aov,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `rangaroo_analytics_${period}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast.success('Analytics CSV report downloaded!');
  };

  const categoryChartData = categories.map((c, idx) => ({
    name: c.name,
    value: c.sharePct,
    revenue: c.revenue,
    unitsSold: c.unitsSold,
    color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
  }));

  return (
    <div className="space-y-6 font-body">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold font-outfit text-stone-900 tracking-tight">
              Sales &amp; Analytics
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                isRealtimeConnected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-stone-100 text-stone-600 border-stone-200'
              }`}
            >
              <Radio className={`w-3 h-3 ${isRealtimeConnected ? 'animate-pulse text-emerald-600' : ''}`} />
              {isRealtimeConnected ? 'Live Sync Active' : 'Live DB'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-stone-500 mt-1">
            Real-time database revenue, order velocity, category mix, and repeat buyer metrics
            {lastUpdated ? ` · Updated ${new Date(lastUpdated).toLocaleTimeString('en-IN')}` : ''}
          </p>
        </div>

        <div className="flex items-center space-x-2 shrink-0 flex-wrap gap-y-2">
          {/* Period selector */}
          <div className="inline-flex rounded-xl bg-white border border-stone-200/80 p-1 shadow-2xs">
            {(['7d', '30d', '90d'] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  period === p
                    ? 'bg-[#C85A32] text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900 hover:bg-stone-50'
                }`}
              >
                {p === '7d' ? '7 Days' : p === '30d' ? '30 Days' : '90 Days'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => fetchAnalytics(true)}
            disabled={isRefreshing}
            className="inline-flex items-center space-x-1.5 px-3 py-2 bg-white hover:bg-stone-50 text-stone-700 border border-stone-200 rounded-xl text-xs font-semibold transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            onClick={handleExportCSV}
            disabled={timeline.length === 0}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-white hover:bg-stone-50 text-stone-700 border border-stone-200 rounded-xl text-xs font-semibold transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {errorMsg}
        </div>
      )}

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider font-outfit">
              Total Revenue
            </span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold font-outfit text-stone-900">
            {isLoading ? '—' : `₹${summary.grossRevenue.toLocaleString('en-IN')}`}
          </div>
          <div className="mt-1 text-xs text-stone-500 font-medium flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-emerald-600" />
            {summary.revenueChangePct !== null
              ? `${summary.revenueChangePct >= 0 ? '+' : ''}${summary.revenueChangePct}% vs previous ${period}`
              : `Net ₹${summary.netRevenue.toLocaleString('en-IN')} (after discounts)`}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider font-outfit">
              Active Orders
            </span>
            <div className="p-2 bg-[#FFF9F2] text-[#C85A32] rounded-xl border border-amber-900/10">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold font-outfit text-stone-900">
            {isLoading ? '—' : summary.activeOrders}
          </div>
          <div className="mt-1 text-xs text-stone-500">
            {summary.paidOrders} paid · {summary.cancelledOrders} cancelled
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider font-outfit">
              Average Order Value
            </span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold font-outfit text-stone-900">
            {isLoading ? '—' : `₹${summary.averageOrderValue.toLocaleString('en-IN')}`}
          </div>
          <div className="mt-1 text-xs text-stone-500">
            Shipping collected: ₹{summary.shippingRevenue.toLocaleString('en-IN')}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider font-outfit">
              Repeat Customer Rate
            </span>
            <div className="p-2 bg-purple-50 text-purple-600 rounded-xl">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold font-outfit text-stone-900">
            {isLoading ? '—' : `${summary.repeatCustomerRate}%`}
          </div>
          <div className="mt-1 text-xs text-stone-500">
            {summary.repeatCustomers} repeat of {summary.uniqueCustomers} buyers
          </div>
        </div>
      </div>

      {/* Main Charts: Revenue Trend & Category Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Volume Area Chart */}
        <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-stone-200/80 shadow-2xs">
          <div className="flex items-center justify-between pb-4 border-b border-stone-100">
            <div>
              <h2 className="text-base font-bold font-outfit text-stone-900">
                Revenue Trajectory
              </h2>
              <p className="text-xs text-stone-500">Actual daily gross revenue over {period}</p>
            </div>
            <span className="text-xs font-mono font-bold text-[#C85A32] bg-[#FFF9F2] px-2.5 py-1 rounded-lg border border-[#C85A32]/20">
              ₹{summary.grossRevenue.toLocaleString('en-IN')} Total
            </span>
          </div>

          <div className="h-72 w-full pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeline} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="analyticsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#C85A32" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#C85A32" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F5F0E8" />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#78716C' }} dy={8} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#78716C' }} tickFormatter={(val) => `₹${val}`} dx={-5} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: '12px',
                    border: '1px solid #E7E5E4',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
                    fontSize: '12px',
                  }}
                  formatter={(val: any) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Revenue']}
                />
                <Area type="monotone" dataKey="revenue" stroke="#C85A32" strokeWidth={2.5} fillOpacity={1} fill="url(#analyticsGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Share Distribution */}
        <div className="bg-white rounded-3xl p-6 border border-stone-200/80 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="pb-4 border-b border-stone-100">
              <h2 className="text-base font-bold font-outfit text-stone-900">
                Sales by Collection
              </h2>
              <p className="text-xs text-stone-500">Real revenue share across collections</p>
            </div>

            {categoryChartData.length === 0 ? (
              <div className="h-52 flex flex-col items-center justify-center text-center text-stone-400 text-xs">
                <PackageOpen className="w-8 h-8 mb-2 opacity-60" />
                No sales recorded in the last {period}
              </div>
            ) : (
              <div className="h-52 w-full flex items-center justify-center pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryChartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={75}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {categoryChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: any, _name: any, item: any) => [
                        `${val}% (₹${Number(item?.payload?.revenue || 0).toLocaleString('en-IN')})`,
                        item?.payload?.name || 'Collection',
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {categoryChartData.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-stone-100 text-xs">
              {categoryChartData.map((cat) => (
                <div key={cat.name} className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                    <span className="font-medium text-stone-700">{cat.name}</span>
                  </div>
                  <span className="font-mono font-bold text-stone-900">
                    {cat.value}% · ₹{cat.revenue.toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Product Performance Table */}
      <div className="bg-white rounded-3xl border border-stone-200/80 shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-stone-100 flex items-center justify-between bg-[#FAF5EE]">
          <div>
            <h3 className="font-outfit font-bold text-stone-900 text-base">
              Product Performance Rankings
            </h3>
            <p className="text-xs text-stone-500">
              Actual DIY kit sales sorted by revenue in the last {period}
            </p>
          </div>
          <span className="text-xs text-stone-500 font-semibold font-outfit">
            {products.length} {products.length === 1 ? 'Product' : 'Products'} Sold
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-body">
            <thead className="bg-[#FAF5EE]/60 text-stone-600 font-semibold uppercase text-[10px] tracking-wider border-b border-stone-200/80">
              <tr>
                <th className="px-4 py-3">Rank / Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-center">Kits Sold</th>
                <th className="px-4 py-3 text-right">Gross Sales (₹)</th>
                <th className="px-4 py-3 text-center">Remaining Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {products.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-stone-400">
                    No product sales recorded in the last {period}.
                  </td>
                </tr>
              ) : (
                products.map((item, index) => (
                  <tr key={item.id} className="hover:bg-stone-50/60 transition-colors">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center space-x-3">
                        <span className="font-mono font-bold text-stone-400 text-xs w-5">
                          #{index + 1}
                        </span>
                        <div className="font-bold text-stone-900">{item.name}</div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-stone-600">{item.category}</td>
                    <td className="px-4 py-3.5 text-center font-mono font-bold text-stone-800">
                      {item.unitsSold}
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold font-outfit text-stone-900">
                      ₹{item.revenue.toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3.5 text-center font-mono text-stone-600">
                      {item.stockRemaining} units
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
