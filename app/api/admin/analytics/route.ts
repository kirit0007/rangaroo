import { safeCsvCell } from '@/lib/security/validators';
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { requireAdminPermission, checkRolePermission } from '@/lib/admin/adminAuth';
import { categories as staticCategories, collections as staticCollections } from '@/data/products';

export const dynamic = 'force-dynamic';

const CATEGORY_LABEL_MAP = new Map<string, string>([
  ...staticCollections.map((c) => [c.id, c.name.replace(/\s+Collection$/i, '')] as [string, string]),
  ...staticCategories.map((c) => [c.id, c.name] as [string, string]),
]);

function formatCategoryLabel(rawId: string): string {
  if (!rawId) return 'Other Kits';
  return (
    CATEGORY_LABEL_MAP.get(rawId) ||
    rawId
      .replace(/[-_]/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase())
  );
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdminPermission(request, ['orders.read', 'orders.read_masked']);
    if (auth.errorResponse) {
      return auth.errorResponse;
    }

    const admin = auth.admin;
    const canViewFinancials = checkRolePermission(admin.role, 'orders.read');

    if (admin.role === 'SUPPORT_AGENT' || !canViewFinancials) {
      return NextResponse.json(
        { error: 'Forbidden: SUPPORT_AGENT is not permitted to access financial analytics' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const ALLOWED_RANGES = new Set(['7d', '30d', '90d', '12m']);
    const rawRange = searchParams.get('range') || '30d';
    const range = ALLOWED_RANGES.has(rawRange) ? rawRange : '30d';
    const exportFormat = searchParams.get('export');
    const ALLOWED_REPORTS = new Set(['overview', 'revenue', 'orders', 'products', 'categories']);
    const rawReport = searchParams.get('report') || 'overview';
    const reportType = ALLOWED_REPORTS.has(rawReport) ? rawReport : 'overview';

    const now = new Date();
    const rangeDays = range === '7d' ? 7 : range === '90d' ? 90 : range === '12m' ? 365 : 30;
    const startDate = new Date(now.getTime() - rangeDays * 24 * 60 * 60 * 1000);
    const prevStartDate = new Date(startDate.getTime() - rangeDays * 24 * 60 * 60 * 1000);

    const supabase = createServerClient();

    // Fetch current + previous period orders in one query for real period-over-period comparison
    const [{ data: dbOrders, error: ordersErr }, { data: dbProducts }] = await Promise.all([
      supabase
        .from('orders')
        .select('*')
        .gte('created_at', prevStartDate.toISOString())
        .order('created_at', { ascending: true }),
      supabase
        .from('products')
        .select('id, slug, name, category_id, collection_id, price, stock, reserved_quantity'),
    ]);

    if (ordersErr) {
      console.error('[Analytics Orders Query Error]', ordersErr);
      return NextResponse.json({ error: ordersErr.message }, { status: 500 });
    }

    const allOrders = dbOrders || [];
    const currentOrders = allOrders.filter(
      (o: any) => new Date(o.created_at).getTime() >= startDate.getTime()
    );
    const previousOrders = allOrders.filter(
      (o: any) => new Date(o.created_at).getTime() < startDate.getTime()
    );

    const productMap = new Map<string, any>();
    (dbProducts || []).forEach((p: any) => {
      if (p.id) productMap.set(String(p.id), p);
      if (p.slug) productMap.set(String(p.slug), p);
    });

    // Zero-filled daily timeline for the selected period (UTC-aligned date & label)
    const dailyMap = new Map<string, { date: string; label: string; revenue: number; orders: number; aov: number }>();
    for (let i = 0; i < rangeDays; i++) {
      const d = new Date(now.getTime() - (rangeDays - 1 - i) * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      dailyMap.set(key, {
        date: key,
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
        revenue: 0,
        orders: 0,
        aov: 0,
      });
    }

    let totalGrossRevenue = 0;
    let totalDiscounts = 0;
    let totalShippingRevenue = 0;
    let totalRefunds = 0;
    let paidOrdersCount = 0;
    let activeOrdersCount = 0;
    let pendingOrdersCount = 0;
    let cancelledOrdersCount = 0;

    const customerOrderCounts = new Map<string, number>();

    const productStats = new Map<
      string,
      {
        id: string;
        name: string;
        unitsSold: number;
        revenue: number;
        orderCount: number;
        category: string;
        stockRemaining: number;
      }
    >();

    const categoryStats = new Map<
      string,
      {
        categoryId: string;
        name: string;
        orderCount: number;
        revenue: number;
        unitsSold: number;
      }
    >();

    currentOrders.forEach((o: any) => {
      const total = Number(o.total ?? o.total_amount ?? 0);
      const discount = Number(o.discount_amount ?? 0);
      const shipping = Number(o.shipping_fee ?? 0);
      const status = String(o.status || o.order_status || 'pending').toLowerCase();
      const paymentStatus = String(o.payment_status || 'pending').toLowerCase();
      const isCancelled = status === 'cancelled' || status === 'refunded';

      if (paymentStatus === 'paid') paidOrdersCount++;
      if (status === 'pending') pendingOrdersCount++;

      if (isCancelled) {
        cancelledOrdersCount++;
        totalRefunds += total;
        return;
      }

      activeOrdersCount++;
      totalGrossRevenue += total;
      totalDiscounts += discount;
      totalShippingRevenue += shipping;

      // Customer repeat rate tracking
      let shippingAddr: any = {};
      try {
        shippingAddr =
          typeof o.shipping_address === 'string'
            ? JSON.parse(o.shipping_address)
            : o.shipping_address || {};
      } catch {
        shippingAddr = {};
      }
      const customerKey = String(
        o.customer_email || shippingAddr.email || o.user_id || ''
      )
        .trim()
        .toLowerCase();
      if (customerKey) {
        customerOrderCounts.set(customerKey, (customerOrderCounts.get(customerKey) || 0) + 1);
      }

      // Daily bucket
      const dayKey = String(o.created_at || '').slice(0, 10);
      const bucket = dailyMap.get(dayKey);
      if (bucket) {
        bucket.revenue += total;
        bucket.orders += 1;
      }

      // Line items breakdown
      try {
        const items = typeof o.items === 'string' ? JSON.parse(o.items) : o.items || [];
        if (Array.isArray(items)) {
          items.forEach((item: any) => {
            const pId = String(item.productId || item.product_id || item.id || 'unknown');
            const pName = String(item.productName || item.name || 'Product');
            const qty = Math.max(1, Number(item.quantity || 1));
            const price = Number(item.unitPrice ?? item.price ?? 0);
            const lineRev = Number(item.totalPrice ?? price * qty);
            const catalogItem = productMap.get(pId);
            const catId = String(
              catalogItem?.collection_id || catalogItem?.category_id || item.categoryId || 'other'
            );
            const stockRemaining = catalogItem
              ? Math.max(0, Number(catalogItem.stock ?? 0) - Number(catalogItem.reserved_quantity ?? 0))
              : 0;

            const pStat = productStats.get(pId) || {
              id: pId,
              name: catalogItem?.name || pName,
              unitsSold: 0,
              revenue: 0,
              orderCount: 0,
              category: formatCategoryLabel(String(catalogItem?.category_id || catId)),
              stockRemaining,
            };
            pStat.unitsSold += qty;
            pStat.revenue += lineRev;
            pStat.orderCount += 1;
            productStats.set(pId, pStat);

            const catStat = categoryStats.get(catId) || {
              categoryId: catId,
              name: formatCategoryLabel(catId),
              orderCount: 0,
              revenue: 0,
              unitsSold: 0,
            };
            catStat.orderCount += 1;
            catStat.revenue += lineRev;
            catStat.unitsSold += qty;
            categoryStats.set(catId, catStat);
          });
        }
      } catch {}
    });

    // Previous period comparison
    let prevGrossRevenue = 0;
    let prevActiveOrders = 0;
    previousOrders.forEach((o: any) => {
      const status = String(o.status || o.order_status || 'pending').toLowerCase();
      if (status === 'cancelled' || status === 'refunded') return;
      prevActiveOrders++;
      prevGrossRevenue += Number(o.total ?? o.total_amount ?? 0);
    });

    const revenueChangePct =
      prevGrossRevenue > 0
        ? Math.round(((totalGrossRevenue - prevGrossRevenue) / prevGrossRevenue) * 1000) / 10
        : null;
    const ordersChangePct =
      prevActiveOrders > 0
        ? Math.round(((activeOrdersCount - prevActiveOrders) / prevActiveOrders) * 1000) / 10
        : null;

    const uniqueCustomers = customerOrderCounts.size;
    const repeatCustomers = Array.from(customerOrderCounts.values()).filter((c) => c > 1).length;
    const repeatCustomerRate =
      uniqueCustomers > 0 ? Math.round((repeatCustomers / uniqueCustomers) * 1000) / 10 : 0;

    const netRevenue = Math.max(0, totalGrossRevenue - totalDiscounts);
    const averageOrderValue =
      activeOrdersCount > 0 ? Math.round(totalGrossRevenue / activeOrdersCount) : 0;

    const timeline = Array.from(dailyMap.values()).map((d) => ({
      ...d,
      aov: d.orders > 0 ? Math.round(d.revenue / d.orders) : 0,
    }));

    const productRanking = Array.from(productStats.values()).sort((a, b) => b.revenue - a.revenue);

    const totalCategoryRev = Array.from(categoryStats.values()).reduce(
      (sum, c) => sum + c.revenue,
      0
    );
    const categoryRanking = Array.from(categoryStats.values())
      .sort((a, b) => b.revenue - a.revenue)
      .map((c) => ({
        ...c,
        sharePct: totalCategoryRev > 0 ? Math.round((c.revenue / totalCategoryRev) * 100) : 0,
      }));

    if (exportFormat === 'csv') {
      if (reportType === 'orders' && !checkRolePermission(auth.admin.role, 'customers.export')) {
        return NextResponse.json(
          { error: 'Forbidden: customers.export permission required' },
          { status: 403 }
        );
      }
      let csvContent = '';
      if (reportType === 'products') {
        csvContent = 'Product ID,Product Name,Category,Units Sold,Revenue (INR),Order Count\n';
        productRanking.forEach((p) => {
          csvContent += `${safeCsvCell(p.id)},${safeCsvCell(p.name)},${safeCsvCell(p.category)},${p.unitsSold},${p.revenue},${p.orderCount}\n`;
        });
      } else if (reportType === 'orders') {
        csvContent =
          'Order ID,Date,Status,Payment Status,Customer Email,Total (INR),Discount (INR),Shipping (INR)\n';
        currentOrders.forEach((o: any) => {
          csvContent += `${safeCsvCell(o.order_number || o.id)},${safeCsvCell(o.created_at)},${safeCsvCell(o.status || o.order_status)},${safeCsvCell(o.payment_status)},${safeCsvCell(o.customer_email || '')},${o.total || o.total_amount || 0},${o.discount_amount || 0},${o.shipping_fee || 0}\n`;
        });
      } else {
        csvContent = 'Date,Total Orders,Gross Revenue (INR),Average Order Value (INR)\n';
        timeline.forEach((t) => {
          csvContent += `${safeCsvCell(t.date)},${t.orders},${t.revenue},${t.aov}\n`;
        });
      }

      return new NextResponse(csvContent, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="rangaroo-analytics-${reportType}-${range}.csv"`,
        },
      });
    }

    return NextResponse.json(
      {
        summary: {
          grossRevenue: totalGrossRevenue,
          netRevenue,
          discounts: totalDiscounts,
          refunds: totalRefunds,
          shippingRevenue: totalShippingRevenue,
          averageOrderValue,
          totalOrders: currentOrders.length,
          activeOrders: activeOrdersCount,
          paidOrders: paidOrdersCount,
          pendingOrders: pendingOrdersCount,
          cancelledOrders: cancelledOrdersCount,
          uniqueCustomers,
          repeatCustomers,
          repeatCustomerRate,
          revenueChangePct,
          ordersChangePct,
        },
        timeline,
        products: productRanking,
        categories: categoryRanking,
        filter: {
          range,
          startDate: startDate.toISOString(),
          endDate: now.toISOString(),
        },
        generatedAt: now.toISOString(),
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        },
      }
    );
  } catch (error: any) {
    console.error('[Admin Analytics API Error]', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
