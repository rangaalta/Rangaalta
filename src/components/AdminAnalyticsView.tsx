import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { formatINR } from '../data/catalog';
import { fetchAllOrdersAdmin } from '../firebase/orders';
import { formatAdminError } from '../firebase/products';
import {
  AnalyticsSource,
  AnalyticsSummary,
  fetchAdminAnalytics,
} from '../services/analytics';
import { AppRoute, Order } from '../types';
import { BrandImage } from './BrandImage';

interface AdminAnalyticsViewProps {
  onNavigate: (next: AppRoute) => void;
}

type RangeDays = 7 | 30 | 90;
type ChartMetric = 'pageViews' | 'orders' | 'revenue';
type PieceTab = 'best-selling' | 'most-viewed';

const SOURCE_LABELS: Record<AnalyticsSource, string> = {
  instagram: 'Instagram',
  whatsapp: 'WhatsApp',
  google: 'Google',
  facebook: 'Facebook',
  direct: 'Direct / Typed URL',
  other: 'Other Websites',
};

const SOURCE_ORDER: AnalyticsSource[] = [
  'instagram',
  'whatsapp',
  'google',
  'facebook',
  'direct',
  'other',
];

const PAGE_LABELS: Record<string, string> = {
  home: 'Home',
  shop: 'Shop Collection',
  craft: 'Our Craft',
  contact: 'Contact & Custom Orders',
  product: 'Product Detail Pages',
  checkout: 'Checkout',
  orders: 'Orders & Tracking',
  'delivery-policy': 'Delivery Policy',
  terms: 'Terms & Conditions',
};

function getIstDateKeyFromMs(ms: number): string {
  const d = new Date(ms + 5.5 * 60 * 60 * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTodayIstKey(offsetDays = 0): string {
  return getIstDateKeyFromMs(Date.now() + offsetDays * 86400 * 1000);
}

function formatShortDate(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const monthIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
  return `${Number(parts[2])} ${monthNames[monthIdx]}`;
}

function formatPercent(part: number, whole: number): string {
  if (!whole || whole <= 0) return '0%';
  const pct = (part / whole) * 100;
  return pct >= 10 || pct === 0 ? `${Math.round(pct)}%` : `${pct.toFixed(1)}%`;
}

export function AdminAnalyticsView({ onNavigate }: AdminAnalyticsViewProps) {
  const { user, authReady, isAdmin, signInWithGoogle, signingIn } = useAuth();
  const { products } = useCatalog();

  const [rangeDays, setRangeDays] = useState<RangeDays>(30);
  const [chartMetric, setChartMetric] = useState<ChartMetric>('pageViews');
  const [pieceTab, setPieceTab] = useState<PieceTab>('best-selling');
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [trafficError, setTrafficError] = useState<string | null>(null);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async (days: RangeDays) => {
    if (!isAdmin) return;
    setLoading(true);
    setTrafficError(null);
    setOrdersError(null);

    const [trafficResult, ordersResult] = await Promise.allSettled([
      fetchAdminAnalytics(days),
      fetchAllOrdersAdmin(),
    ]);

    if (trafficResult.status === 'fulfilled') {
      setSummary(trafficResult.value);
    } else {
      setTrafficError(
        formatAdminError(trafficResult.reason, 'Could not load visitor traffic right now.')
      );
    }

    if (ordersResult.status === 'fulfilled') {
      setOrders(ordersResult.value);
    } else {
      setOrdersError(
        formatAdminError(ordersResult.reason, 'Could not load order totals right now.')
      );
    }

    setLoading(false);
  }, [isAdmin]);

  useEffect(() => {
    if (authReady && isAdmin) {
      void loadAnalytics(rangeDays);
    }
  }, [authReady, isAdmin, rangeDays, loadAnalytics]);

  const productsBySlug = useMemo(() => {
    const map = new Map<string, (typeof products)[number]>();
    for (const p of products) {
      map.set(p.slug.toLowerCase(), p);
    }
    return map;
  }, [products]);

  const productsById = useMemo(() => {
    const map = new Map<string, (typeof products)[number]>();
    for (const p of products) {
      map.set(p.id, p);
    }
    return map;
  }, [products]);

  // Continuous IST date keys for the selected window
  const dateKeys = useMemo(() => {
    if (summary && summary.daily.length === rangeDays) {
      return summary.daily.map((d) => d.date);
    }
    const keys: string[] = [];
    for (let i = rangeDays - 1; i >= 0; i -= 1) {
      keys.push(getTodayIstKey(-i));
    }
    return keys;
  }, [summary, rangeDays]);

  // Filter live Firestore orders to the selected range and compute financial & product metrics
  const orderMetrics = useMemo(() => {
    const startKey = dateKeys[0] || getTodayIstKey(-(rangeDays - 1));
    const endKey = dateKeys[dateKeys.length - 1] || getTodayIstKey(0);

    const byDate = new Map<string, { orders: number; revenue: number }>();
    for (const k of dateKeys) {
      byDate.set(k, { orders: 0, revenue: 0 });
    }

    let placedCount = 0;
    let activeOrderCount = 0;
    let cancelledCount = 0;
    let refundedCount = 0;
    let paidCount = 0;
    let netRevenue = 0;
    let unitsSold = 0;

    const productSales = new Map<
      string,
      { key: string; name: string; slug?: string; units: number; orderIds: Set<string>; revenue: number }
    >();

    for (const order of orders) {
      const createdSec = order.createdAt?.seconds;
      if (!createdSec) continue;
      const dayKey = getIstDateKeyFromMs(createdSec * 1000);
      if (dayKey < startKey || dayKey > endKey) continue;

      placedCount += 1;
      if (order.paymentStatus === 'refunded') refundedCount += 1;
      if (order.paymentStatus === 'paid') paidCount += 1;

      if (order.status === 'cancelled') {
        cancelledCount += 1;
        continue;
      }

      activeOrderCount += 1;
      const amount = Math.max(0, Number(order.totalAmount) || 0);
      netRevenue += amount;

      const bucket = byDate.get(dayKey);
      if (bucket) {
        bucket.orders += 1;
        bucket.revenue += amount;
      }

      for (const item of order.items || []) {
        const qty = Math.max(0, Number(item.quantity) || 0);
        const lineRev = Math.max(0, (Number(item.unitPrice) || 0) * qty);
        unitsSold += qty;

        const linked = productsById.get(item.productId);
        const mapKey = linked?.slug || item.productId || item.name;
        let agg = productSales.get(mapKey);
        if (!agg) {
          agg = {
            key: mapKey,
            name: linked?.name || item.name,
            slug: linked?.slug,
            units: 0,
            orderIds: new Set<string>(),
            revenue: 0,
          };
          productSales.set(mapKey, agg);
        }
        agg.units += qty;
        agg.orderIds.add(order.id);
        agg.revenue += lineRev;
      }
    }

    const bestSelling = Array.from(productSales.values())
      .map((entry) => ({
        key: entry.key,
        name: entry.name,
        slug: entry.slug,
        units: entry.units,
        orderCount: entry.orderIds.size,
        revenue: entry.revenue,
      }))
      .sort((a, b) => b.revenue - a.revenue || b.units - a.units)
      .slice(0, 10);

    const avgOrderValue = activeOrderCount > 0 ? Math.round(netRevenue / activeOrderCount) : 0;

    return {
      placedCount,
      activeOrderCount,
      cancelledCount,
      refundedCount,
      paidCount,
      netRevenue,
      unitsSold,
      avgOrderValue,
      byDate,
      bestSelling,
    };
  }, [orders, dateKeys, rangeDays, productsById]);

  const dailySeries = useMemo(() => {
    const trafficByDate = new Map((summary?.daily ?? []).map((d) => [d.date, d]));
    return dateKeys.map((date) => {
      const t = trafficByDate.get(date);
      const o = orderMetrics.byDate.get(date);
      return {
        date,
        label: formatShortDate(date),
        pageViews: t?.pageViews ?? 0,
        orders: o?.orders ?? 0,
        revenue: o?.revenue ?? 0,
      };
    });
  }, [dateKeys, summary, orderMetrics]);

  const maxChartValue = useMemo(() => {
    let max = 0;
    for (const row of dailySeries) {
      if (row[chartMetric] > max) max = row[chartMetric];
    }
    return max;
  }, [dailySeries, chartMetric]);

  const activePoint = useMemo(() => {
    if (dailySeries.length === 0) return null;
    if (hoveredDate) {
      const found = dailySeries.find((r) => r.date === hoveredDate);
      if (found) return found;
    }
    return dailySeries[dailySeries.length - 1];
  }, [dailySeries, hoveredDate]);

  const sourceRows = useMemo(() => {
    const totals = summary?.sources;
    const rows = SOURCE_ORDER.map((key) => ({
      key,
      label: SOURCE_LABELS[key],
      sessions: totals ? totals[key] || 0 : 0,
    }));
    const sum = rows.reduce((acc, r) => acc + r.sessions, 0);
    return {
      total: sum,
      rows: rows.sort((a, b) => b.sessions - a.sessions),
    };
  }, [summary]);

  const topSourceLabel = useMemo(() => {
    if (sourceRows.total === 0) return 'Waiting for visits';
    const top = sourceRows.rows[0];
    return `${top.label.split(' ')[0]} (${formatPercent(top.sessions, sourceRows.total)})`;
  }, [sourceRows]);

  const funnelSteps = useMemo(() => {
    const sessions = summary?.totals.sessions ?? 0;
    const productViews = summary?.totals.productViews ?? 0;
    const addToBag = summary?.totals.addToBag ?? 0;
    const checkoutStarts = summary?.totals.checkoutStarts ?? 0;
    const ordersPlaced = Math.max(
      summary?.totals.ordersPlaced ?? 0,
      orderMetrics.placedCount
    );
    const maxVal = Math.max(sessions, productViews, addToBag, checkoutStarts, ordersPlaced, 1);

    return [
      { label: 'Store Visits', count: sessions, maxVal, rateFromTop: '100%' },
      {
        label: 'Product Views',
        count: productViews,
        maxVal,
        rateFromTop: sessions > 0 ? formatPercent(productViews, sessions) : '—',
      },
      {
        label: 'Add to Bag',
        count: addToBag,
        maxVal,
        rateFromTop: sessions > 0 ? formatPercent(addToBag, sessions) : '—',
      },
      {
        label: 'Checkout Started',
        count: checkoutStarts,
        maxVal,
        rateFromTop: sessions > 0 ? formatPercent(checkoutStarts, sessions) : '—',
      },
      {
        label: 'Orders Placed',
        count: ordersPlaced,
        maxVal,
        rateFromTop: sessions > 0 ? formatPercent(ordersPlaced, sessions) : '—',
      },
    ];
  }, [summary, orderMetrics.placedCount]);

  if (!authReady) {
    return (
      <main className="max-w-4xl mx-auto px-6 py-24 text-center text-sm text-[#66594F]">
        Checking store access…
      </main>
    );
  }

  if (!user) {
    return (
      <main className="max-w-lg mx-auto px-6 py-24 text-center space-y-5">
        <BrandImage
          src="/assets/aistudio/Ranga_Alta_Bengali_Bridal_Logo_dfa00654.png"
          alt="Ranga Alta"
          className="h-20 w-auto object-contain mx-auto"
          fallbackTitle="Ranga Alta"
        />
        <div className="space-y-2">
          <h1 className="font-display text-4xl font-semibold text-[#1F1916]">
            Analytics
          </h1>
          <p className="text-sm text-[#66594F]">
            Sign in with your store manager Google account to view website traffic, sales, and conversion insights.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          disabled={signingIn}
          className="px-7 py-3 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] disabled:opacity-60 rounded-sm cursor-pointer"
        >
          {signingIn ? 'Signing in…' : 'Sign in with Google'}
        </button>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="max-w-lg mx-auto px-6 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold text-[#1F1916]">
          Admin Access Required
        </h1>
        <p className="text-sm text-[#66594F]">
          This dashboard is reserved for the Ranga Alta studio owner. You are currently signed in as{' '}
          <span className="font-medium text-[#1F1916]">{user.email}</span>.
        </p>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'shop' })}
          className="px-6 py-2.5 text-sm font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] rounded-sm cursor-pointer"
        >
          Browse Shop
        </button>
      </main>
    );
  }

  const sessionsTotal = summary?.totals.sessions ?? 0;
  const pageViewsTotal = summary?.totals.pageViews ?? 0;
  const productViewsTotal = summary?.totals.productViews ?? 0;
  const addToBagTotal = summary?.totals.addToBag ?? 0;
  const hasAnyTraffic =
    pageViewsTotal > 0 || sessionsTotal > 0 || productViewsTotal > 0 || addToBagTotal > 0;

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E6DDD0] pb-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#66594F]">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'orders', tab: 'studio' })}
              className="inline-flex items-center gap-1 hover:text-[#8F1D21] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Studio Orders
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'admin-products' })}
              className="hover:text-[#8F1D21] cursor-pointer"
            >
              Manage Products
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'admin-reviews' })}
              className="hover:text-[#8F1D21] cursor-pointer"
            >
              Manage Reviews
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'admin-slides' })}
              className="hover:text-[#8F1D21] cursor-pointer"
            >
              Manage Slides
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'admin-team' })}
              className="hover:text-[#8F1D21] cursor-pointer"
            >
              Manage Team
            </button>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1916]">
            Website Analytics
          </h1>
          <p className="text-xs text-[#66594F] tabular-nums">
            {formatShortDate(dateKeys[0])} – {formatShortDate(dateKeys[dateKeys.length - 1])} · IST
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Date range segmented control */}
          <div
            role="tablist"
            aria-label="Analytics date range"
            className="inline-flex items-center bg-[#F4EFE6] border border-[#E6DDD0] p-1 rounded-sm"
          >
            {([7, 30, 90] as RangeDays[]).map((days) => (
              <button
                key={days}
                type="button"
                role="tab"
                aria-selected={rangeDays === days}
                onClick={() => setRangeDays(days)}
                className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  rangeDays === days
                    ? 'bg-white text-[#1F1916] border border-[#E6DDD0]'
                    : 'text-[#66594F] hover:text-[#1F1916] border border-transparent'
                }`}
              >
                {days} Days
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadAnalytics(rangeDays)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#E6DDD0] bg-white text-[#1F1916] hover:border-[#8F1D21] rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Inline error notices */}
      {(trafficError || ordersError) && (
        <div className="bg-[#8F1D21]/5 border border-[#8F1D21]/25 text-[#8F1D21] text-xs p-3.5 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            {trafficError && <p>{trafficError}</p>}
            {ordersError && <p>{ordersError}</p>}
          </div>
        </div>
      )}

      {/* Primary KPI Grid */}
      <section aria-label="Key metrics" className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white border border-[#E6DDD0] p-4 sm:p-5">
            <p className="text-xs text-[#66594F]">Page Views</p>
            <p className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1916] tabular-nums mt-1">
              {loading && !summary ? '—' : pageViewsTotal.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-[#66594F] mt-1 tabular-nums">
              {productViewsTotal.toLocaleString('en-IN')} product views
            </p>
          </div>

          <div className="bg-white border border-[#E6DDD0] p-4 sm:p-5">
            <p className="text-xs text-[#66594F]">Store Visits</p>
            <p className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1916] tabular-nums mt-1">
              {loading && !summary ? '—' : sessionsTotal.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-[#66594F] mt-1 truncate">
              Top: {topSourceLabel}
            </p>
          </div>

          <div className="bg-white border border-[#E6DDD0] p-4 sm:p-5">
            <p className="text-xs text-[#66594F]">Orders</p>
            <p className="font-display text-3xl sm:text-4xl font-semibold text-[#8F1D21] tabular-nums mt-1">
              {loading && orders.length === 0 ? '—' : orderMetrics.activeOrderCount}
            </p>
            <p className="text-[11px] text-[#66594F] mt-1 tabular-nums">
              {orderMetrics.unitsSold} pieces · {orderMetrics.cancelledCount} cancelled
            </p>
          </div>

          <div className="bg-white border border-[#E6DDD0] p-4 sm:p-5">
            <p className="text-xs text-[#66594F]">Net Revenue</p>
            <p className="font-display text-3xl sm:text-4xl font-semibold text-[#2D6A4F] tabular-nums mt-1">
              {loading && orders.length === 0 ? '—' : formatINR(orderMetrics.netRevenue)}
            </p>
            <p className="text-[11px] text-[#66594F] mt-1 tabular-nums">
              Avg {formatINR(orderMetrics.avgOrderValue)} · {orderMetrics.paidCount} paid
            </p>
          </div>
        </div>

        {/* Quiet inline secondary stats line */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#66594F] px-1 tabular-nums">
          <span>
            Visit-to-Order:{' '}
            <strong className="font-medium text-[#1F1916]">
              {sessionsTotal > 0 ? formatPercent(orderMetrics.placedCount, sessionsTotal) : '—'}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            View-to-Bag:{' '}
            <strong className="font-medium text-[#1F1916]">
              {productViewsTotal > 0 ? formatPercent(addToBagTotal, productViewsTotal) : '—'}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Refunded Orders:{' '}
            <strong className="font-medium text-[#1F1916]">{orderMetrics.refundedCount}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span className="text-[#66594F]">Admin browsing excluded automatically</span>
        </div>
      </section>

      {/* Daily Activity Bar Chart */}
      <section className="bg-white border border-[#E6DDD0] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-[#1F1916]">
              Daily Activity
            </h2>
            {activePoint && (
              <p className="text-xs text-[#66594F] tabular-nums">
                {activePoint.label}:{' '}
                <strong className="font-semibold text-[#1F1916]">
                  {chartMetric === 'revenue'
                    ? formatINR(activePoint.revenue)
                    : chartMetric === 'orders'
                      ? `${activePoint.orders} order${activePoint.orders === 1 ? '' : 's'}`
                      : `${activePoint.pageViews} view${activePoint.pageViews === 1 ? '' : 's'}`}
                </strong>
              </p>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Daily chart metric"
            className="inline-flex items-center bg-[#F4EFE6] border border-[#E6DDD0] p-1 rounded-sm self-start sm:self-auto"
          >
            {(
              [
                { id: 'pageViews', label: 'Page Views' },
                { id: 'orders', label: 'Orders' },
                { id: 'revenue', label: 'Revenue' },
              ] as { id: ChartMetric; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={chartMetric === tab.id}
                onClick={() => setChartMetric(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  chartMetric === tab.id
                    ? 'bg-white text-[#1F1916] border border-[#E6DDD0]'
                    : 'text-[#66594F] hover:text-[#1F1916] border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Bar chart canvas */}
        {maxChartValue === 0 && !loading ? (
          <div className="h-44 border-t border-b border-[#E6DDD0]/80 flex flex-col items-center justify-center text-center px-4">
            <p className="text-sm font-medium text-[#1F1916]">
              No {chartMetric === 'pageViews' ? 'page views' : chartMetric} recorded yet in this window
            </p>
            <p className="text-xs text-[#66594F] mt-1 max-w-md leading-relaxed">
              {chartMetric === 'pageViews'
                ? 'Visitor counts start recording automatically whenever customers browse Ranga Alta.'
                : 'Orders placed on the storefront appear here right away.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <div
              className="h-48 pt-3 flex items-end gap-[2px] sm:gap-1 border-b border-[#E6DDD0]"
              onMouseLeave={() => setHoveredDate(null)}
            >
              {dailySeries.map((row) => {
                const value = row[chartMetric];
                const pct = maxChartValue > 0 ? Math.max((value / maxChartValue) * 100, value > 0 ? 4 : 0) : 0;
                const isSelected = activePoint?.date === row.date;
                const barColor =
                  chartMetric === 'revenue'
                    ? isSelected
                      ? 'bg-[#1F513B]'
                      : 'bg-[#2D6A4F]/80'
                    : isSelected
                      ? 'bg-[#6E1216]'
                      : 'bg-[#8F1D21]/80';

                return (
                  <button
                    key={row.date}
                    type="button"
                    onMouseEnter={() => setHoveredDate(row.date)}
                    onFocus={() => setHoveredDate(row.date)}
                    onClick={() => setHoveredDate(row.date)}
                    aria-label={`${row.label}: ${
                      chartMetric === 'revenue' ? formatINR(value) : value
                    }`}
                    className="group flex-1 h-full flex items-end cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#8F1D21]"
                  >
                    <span
                      style={{ height: value > 0 ? `${pct}%` : '3px' }}
                      className={`w-full rounded-t-[2px] transition-colors ${
                        value > 0 ? barColor : 'bg-[#F4EFE6]'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Clean date axis labels */}
            <div className="flex items-center justify-between text-[11px] text-[#66594F] tabular-nums">
              {rangeDays === 7 ? (
                dailySeries.map((row) => (
                  <span key={row.date} className="flex-1 text-center truncate">
                    {row.label}
                  </span>
                ))
              ) : (
                <>
                  <span>{dailySeries[0]?.label}</span>
                  <span>{dailySeries[Math.floor(dailySeries.length / 2)]?.label}</span>
                  <span>{dailySeries[dailySeries.length - 1]?.label}</span>
                </>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Shopping Funnel + Traffic Sources */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Funnel */}
        <section className="lg:col-span-6 bg-white border border-[#E6DDD0] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-[#1F1916]">
              Shopping Funnel
            </h2>
            <p className="text-xs text-[#66594F]">
              How visits convert from browsing to placed orders
            </p>
          </div>

          <div className="space-y-4">
            {funnelSteps.map((step, idx) => {
              const barPct =
                step.count > 0 ? Math.max((step.count / step.maxVal) * 100, 3) : 0;
              return (
                <div key={step.label} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#1F1916]">
                      {idx + 1}. {step.label}
                    </span>
                    <span className="tabular-nums text-[#66594F]">
                      <strong className="font-semibold text-[#1F1916]">
                        {step.count.toLocaleString('en-IN')}
                      </strong>
                      {idx > 0 && (
                        <>
                          {' '}
                          <span aria-hidden="true">·</span> {step.rateFromTop}
                        </>
                      )}
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-[#F4EFE6] overflow-hidden">
                    <div
                      style={{ width: `${barPct}%` }}
                      className={`h-full transition-all duration-300 ${
                        idx === funnelSteps.length - 1 ? 'bg-[#2D6A4F]' : 'bg-[#8F1D21]'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Traffic Sources */}
        <section className="lg:col-span-6 bg-white border border-[#E6DDD0] p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-[#1F1916]">
              Where Visitors Come From
            </h2>
            <p className="text-xs text-[#66594F]">
              Sessions attributed by referrer and campaign link tag
            </p>
          </div>

          <div className="space-y-3.5">
            {sourceRows.rows.map((row) => {
              const sharePct =
                sourceRows.total > 0 ? (row.sessions / sourceRows.total) * 100 : 0;
              return (
                <div key={row.key} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#1F1916]">{row.label}</span>
                    <span className="tabular-nums text-[#66594F]">
                      <strong className="font-semibold text-[#1F1916]">
                        {row.sessions.toLocaleString('en-IN')}
                      </strong>{' '}
                      <span aria-hidden="true">·</span>{' '}
                      {formatPercent(row.sessions, sourceRows.total)}
                    </span>
                  </div>
                  <div className="h-2 w-full bg-[#F4EFE6] overflow-hidden">
                    <div
                      style={{ width: `${sharePct > 0 ? Math.max(sharePct, 2) : 0}%` }}
                      className="h-full bg-[#1F1916]/85 transition-all duration-300"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-[11px] text-[#66594F] border-t border-[#E6DDD0]/80 pt-3 leading-relaxed">
            Tip: Add <code className="bg-[#F4EFE6] px-1 py-0.5 text-[#1F1916]">?utm_source=instagram</code> or{' '}
            <code className="bg-[#F4EFE6] px-1 py-0.5 text-[#1F1916]">?utm_source=whatsapp</code> when sharing links in bios and status updates for exact tracking.
          </p>
        </section>
      </div>

      {/* Top Pieces Table (Best Sellers vs Most Viewed) */}
      <section className="bg-white border border-[#E6DDD0] overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[#E6DDD0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h2 className="font-display text-2xl font-semibold text-[#1F1916]">
              Top Pieces
            </h2>
            <p className="text-xs text-[#66594F]">
              {pieceTab === 'best-selling'
                ? 'Ranked by net revenue from non-cancelled orders'
                : 'Ranked by product page views and add-to-bag actions'}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Top pieces view"
            className="inline-flex items-center bg-[#F4EFE6] border border-[#E6DDD0] p-1 rounded-sm self-start sm:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={pieceTab === 'best-selling'}
              onClick={() => setPieceTab('best-selling')}
              className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                pieceTab === 'best-selling'
                  ? 'bg-white text-[#1F1916] border border-[#E6DDD0]'
                  : 'text-[#66594F] hover:text-[#1F1916] border border-transparent'
              }`}
            >
              Best-Selling
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={pieceTab === 'most-viewed'}
              onClick={() => setPieceTab('most-viewed')}
              className={`px-3 py-1.5 text-xs font-medium rounded-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                pieceTab === 'most-viewed'
                  ? 'bg-white text-[#1F1916] border border-[#E6DDD0]'
                  : 'text-[#66594F] hover:text-[#1F1916] border border-transparent'
              }`}
            >
              Most-Viewed
            </button>
          </div>
        </div>

        {pieceTab === 'best-selling' ? (
          orderMetrics.bestSelling.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#66594F]">
              No completed orders recorded in the last {rangeDays} days yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E6DDD0] bg-[#FAF7F2] text-xs font-medium text-[#66594F]">
                    <th className="py-3 px-5 text-left">Piece</th>
                    <th className="py-3 px-4 text-right tabular-nums">Units Sold</th>
                    <th className="py-3 px-4 text-right tabular-nums">Orders</th>
                    <th className="py-3 px-5 text-right tabular-nums">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6DDD0]/70">
                  {orderMetrics.bestSelling.map((row) => (
                    <tr key={row.key} className="hover:bg-[#FAF7F2]/60 transition-colors">
                      <td className="py-3 px-5">
                        {row.slug ? (
                          <button
                            type="button"
                            onClick={() => onNavigate({ page: 'product', slug: row.slug! })}
                            className="font-medium text-[#1F1916] hover:text-[#8F1D21] text-left cursor-pointer"
                          >
                            {row.name}
                          </button>
                        ) : (
                          <span className="font-medium text-[#1F1916]">{row.name}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-[#1F1916]">
                        {row.units}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-[#66594F]">
                        {row.orderCount}
                      </td>
                      <td className="py-3 px-5 text-right tabular-nums font-medium text-[#1F1916]">
                        {formatINR(row.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : !summary || summary.topProducts.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#66594F]">
            No product page views tracked in the last {rangeDays} days yet. Views appear as visitors open pieces.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6DDD0] bg-[#FAF7F2] text-xs font-medium text-[#66594F]">
                  <th className="py-3 px-5 text-left">Piece</th>
                  <th className="py-3 px-4 text-right tabular-nums">Views</th>
                  <th className="py-3 px-4 text-right tabular-nums">Add to Bag</th>
                  <th className="py-3 px-5 text-right tabular-nums">Bag Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DDD0]/70">
                {summary.topProducts.map((row) => {
                  const prod = productsBySlug.get(row.slug);
                  return (
                    <tr key={row.slug} className="hover:bg-[#FAF7F2]/60 transition-colors">
                      <td className="py-3 px-5">
                        <button
                          type="button"
                          onClick={() => onNavigate({ page: 'product', slug: row.slug })}
                          className="font-medium text-[#1F1916] hover:text-[#8F1D21] text-left cursor-pointer"
                        >
                          {prod?.name || row.slug}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-[#1F1916]">
                        {row.views}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-[#66594F]">
                        {row.addToBag}
                      </td>
                      <td className="py-3 px-5 text-right tabular-nums font-medium text-[#1F1916]">
                        {formatPercent(row.addToBag, row.views)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Top Pages Table */}
      <section className="bg-white border border-[#E6DDD0] overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[#E6DDD0] space-y-0.5">
          <h2 className="font-display text-2xl font-semibold text-[#1F1916]">
            Most-Visited Pages
          </h2>
          <p className="text-xs text-[#66594F]">
            Breakdown of storefront views across sections
          </p>
        </div>

        {!hasAnyTraffic || !summary || summary.topPages.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#66594F]">
            Page view totals will populate automatically as shoppers visit your homepage, shop, craft story, and products.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E6DDD0] bg-[#FAF7F2] text-xs font-medium text-[#66594F]">
                  <th className="py-3 px-5 text-left">Page</th>
                  <th className="py-3 px-4 text-right tabular-nums">Views</th>
                  <th className="py-3 px-5 text-right tabular-nums">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DDD0]/70">
                {summary.topPages.map((row) => (
                  <tr key={row.page} className="hover:bg-[#FAF7F2]/60 transition-colors">
                    <td className="py-3 px-5 font-medium text-[#1F1916]">
                      {PAGE_LABELS[row.page] || row.page}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#1F1916]">
                      {row.views.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-5 text-right tabular-nums text-[#66594F]">
                      {formatPercent(row.views, pageViewsTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
