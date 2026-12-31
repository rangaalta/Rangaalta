import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  LogOut,
  Package,
  Printer,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  BRAND_INFO,
  buildWhatsAppLink,
  formatINR,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
} from '../data/catalog';
import {
  cancelOrderByAdmin,
  cancelOrderByCustomer,
  fetchAllOrdersAdmin,
  fetchInquiriesAdmin,
  fetchMyOrders,
  fetchOrderTimeline,
  submitUpiReference,
  updateInquiryStatusAdmin,
  updateOrderAdmin,
} from '../firebase/orders';
import {
  AppRoute,
  FIELD_LIMITS,
  Inquiry,
  Order,
  OrderStatus,
  OrderTimelineEvent,
  PaymentStatus,
} from '../types';
import { BrandImage } from './BrandImage';

interface OrdersViewProps {
  initialOrderId?: string;
  initialTab?: 'my-orders' | 'studio' | 'inquiries';
  onNavigate: (next: AppRoute, sectionId?: string) => void;
}

const TIMELINE_STEPS: OrderStatus[] = [
  'placed',
  'painting',
  'packed',
  'dispatched',
  'delivered',
];

function formatDate(ts?: { seconds: number } | null): string {
  if (!ts?.seconds) return 'Just now';
  return new Date(ts.seconds * 1000).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function OrdersView({
  initialOrderId,
  initialTab,
  onNavigate,
}: OrdersViewProps) {
  const { user, authReady, isAdmin, signInWithGoogle, signOut, signingIn } = useAuth();

  const [tab, setTab] = useState<'my-orders' | 'studio' | 'inquiries'>(
    initialTab || (isAdmin ? 'studio' : 'my-orders')
  );

  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [studioOrders, setStudioOrders] = useState<Order[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(
    initialOrderId || null
  );
  const [timeline, setTimeline] = useState<OrderTimelineEvent[]>([]);
  const [timelineLoading, setTimelineLoading] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Customer actions
  const [upiInput, setUpiInput] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  // Admin editor state
  const [adminStatus, setAdminStatus] = useState<OrderStatus>('placed');
  const [adminPaymentStatus, setAdminPaymentStatus] = useState<PaymentStatus>('pending');
  const [adminCourier, setAdminCourier] = useState('');
  const [adminTracking, setAdminTracking] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [adminCancelOpen, setAdminCancelOpen] = useState(false);
  const [adminCancelReason, setAdminCancelReason] = useState('');
  const [adminMarkRefunded, setAdminMarkRefunded] = useState(false);

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!isAdmin && (tab === 'studio' || tab === 'inquiries')) {
      setTab('my-orders');
    }
  }, [isAdmin, tab]);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const mine = await fetchMyOrders(user.uid);
      setMyOrders(mine);

      if (isAdmin) {
        const [allOrders, allInquiries] = await Promise.all([
          fetchAllOrdersAdmin(),
          fetchInquiriesAdmin(),
        ]);
        setStudioOrders(allOrders);
        setInquiries(allInquiries);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load orders from Firestore.'
      );
    } finally {
      setLoading(false);
    }
  }, [user, isAdmin]);

  useEffect(() => {
    if (authReady && user) {
      void loadData();
    }
  }, [authReady, user, loadData]);

  const activeList = tab === 'studio' ? studioOrders : myOrders;

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return activeList.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.city.toLowerCase().includes(q)
      );
    });
  }, [activeList, statusFilter, searchTerm]);

  const selectedOrder = useMemo(() => {
    const fromActive = filteredOrders.find((o) => o.id === selectedOrderId);
    if (fromActive) return fromActive;
    const fromAll = activeList.find((o) => o.id === selectedOrderId);
    if (fromAll) return fromAll;
    return filteredOrders[0] || null;
  }, [filteredOrders, activeList, selectedOrderId]);

  useEffect(() => {
    if (!selectedOrder) {
      setTimeline([]);
      return;
    }
    setAdminStatus(selectedOrder.status);
    setAdminPaymentStatus(selectedOrder.paymentStatus);
    setAdminCourier(selectedOrder.courierName || '');
    setAdminTracking(selectedOrder.trackingNumber || '');
    setAdminNote(selectedOrder.adminNote || '');
    setAdminCancelOpen(false);
    setAdminCancelReason(selectedOrder.cancelReason || '');
    setAdminMarkRefunded(false);
    setUpiInput(selectedOrder.upiReference || '');
    setActionMessage(null);

    let active = true;
    setTimelineLoading(true);
    fetchOrderTimeline(selectedOrder.id)
      .then((events) => {
        if (active) setTimeline(events);
      })
      .catch(() => {
        if (active) setTimeline([]);
      })
      .finally(() => {
        if (active) setTimelineLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedOrder?.id, selectedOrder?.status]);

  // Admin metrics
  const adminMetrics = useMemo(() => {
    const active = studioOrders.filter((o) => o.status !== 'cancelled');
    return {
      totalOrders: studioOrders.length,
      pendingAction: studioOrders.filter((o) =>
        ['placed', 'painting', 'packed'].includes(o.status)
      ).length,
      revenue: active.reduce((sum, o) => sum + o.totalAmount, 0),
      delivered: studioOrders.filter((o) => o.status === 'delivered').length,
    };
  }, [studioOrders]);

  const handleCustomerCancel = async () => {
    if (!selectedOrder) return;
    setActionBusy(true);
    setActionMessage(null);
    try {
      await cancelOrderByCustomer(selectedOrder.id, cancelReason);
      setCancelReason('');
      setActionMessage({ ok: true, text: 'Order cancelled and studio notified.' });
      await loadData();
    } catch (err) {
      setActionMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to cancel order.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleCustomerUpi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setActionBusy(true);
    setActionMessage(null);
    try {
      await submitUpiReference(selectedOrder.id, upiInput);
      setActionMessage({
        ok: true,
        text: 'UPI reference submitted for verification.',
      });
      await loadData();
    } catch (err) {
      setActionMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not save UPI reference.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleAdminSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setActionBusy(true);
    setActionMessage(null);
    try {
      const changedStatus = adminStatus !== selectedOrder.status;
      const meta = ORDER_STATUS_META[adminStatus];
      const reasonTrimmed = adminCancelReason.trim();
      await updateOrderAdmin(
        selectedOrder.id,
        {
          status: adminStatus,
          paymentStatus: adminPaymentStatus,
          courierName: adminCourier,
          trackingNumber: adminTracking,
          adminNote,
          ...(adminStatus === 'cancelled'
            ? { cancelReason: reasonTrimmed || 'Cancelled by studio' }
            : {}),
        },
        changedStatus
          ? adminStatus === 'cancelled'
            ? `Studio cancelled order: ${reasonTrimmed || 'Cancelled by studio'}`
            : `${meta.label}${adminTracking ? ` · Tracking: ${adminTracking}` : ''}`
          : undefined
      );
      setAdminCancelOpen(false);
      setActionMessage({ ok: true, text: 'Order updated successfully.' });
      await loadData();
    } catch (err) {
      setActionMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to update order.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleAdminCancel = async () => {
    if (!selectedOrder) return;
    setActionBusy(true);
    setActionMessage(null);
    try {
      await cancelOrderByAdmin(selectedOrder.id, {
        reason: adminCancelReason,
        markRefunded: adminMarkRefunded,
        currentPaymentStatus: selectedOrder.paymentStatus,
      });
      setAdminCancelOpen(false);
      setAdminMarkRefunded(false);
      setActionMessage({
        ok: true,
        text:
          adminMarkRefunded && selectedOrder.paymentStatus === 'paid'
            ? 'Order cancelled and payment marked as Refunded.'
            : 'Order cancelled and recorded in the activity log.',
      });
      await loadData();
    } catch (err) {
      setActionMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to cancel order.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleInquiryStatus = async (
    inquiryId: string,
    status: 'new' | 'contacted' | 'closed'
  ) => {
    try {
      await updateInquiryStatusAdmin(inquiryId, status);
      setInquiries((prev) =>
        prev.map((inq) => (inq.id === inquiryId ? { ...inq, status } : inq))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update inquiry status.');
    }
  };

  if (!authReady) {
    return (
      <main className="max-w-4xl mx-auto px-6 py-24 text-center text-sm text-[#66594F]">
        Loading your Ranga Alta account…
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
            Orders & Tracking
          </h1>
          <p className="text-sm text-[#66594F] leading-relaxed">
            Sign in with Google to view your wedding Gachkouto orders, track live hand-painting
            & shipping updates, or manage the Nabadwip studio queue.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          disabled={signingIn}
          className="inline-flex items-center justify-center px-7 py-3 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] disabled:opacity-60 transition-colors rounded-sm cursor-pointer"
        >
          {signingIn ? 'Signing in…' : 'Sign in with Google'}
        </button>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-6 py-10 space-y-8">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6DDD0] pb-6">
        <div className="space-y-1">
          <h1 className="font-display text-4xl font-semibold text-[#1F1916]">
            {tab === 'studio'
              ? 'Studio Order Queue'
              : tab === 'inquiries'
              ? 'Custom Inquiries'
              : 'My Orders'}
          </h1>
          <p className="text-xs text-[#66594F]">
            Signed in as {user.email}
            {isAdmin ? ' · Store Manager' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'admin-analytics' })}
                className="px-4 py-2 text-xs font-medium border border-[#D8CCBC] bg-white text-[#8F1D21] hover:border-[#8F1D21] rounded-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                Analytics
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'admin-products' })}
                className="px-4 py-2 text-xs font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] rounded-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                Manage Products
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#E6DDD0] bg-white text-[#1F1916] hover:border-[#8F1D21] rounded-sm cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#E6DDD0] text-[#66594F] hover:text-[#1F1916] rounded-sm cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex p-1 bg-[#F4EFE6] border border-[#E6DDD0] rounded-sm">
          <button
            type="button"
            onClick={() => setTab('my-orders')}
            className={`px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
              tab === 'my-orders'
                ? 'bg-white text-[#1F1916] border border-[#E6DDD0]'
                : 'text-[#66594F] hover:text-[#1F1916] border border-transparent'
            }`}
          >
            My Orders ({myOrders.length})
          </button>
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => setTab('studio')}
                className={`px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  tab === 'studio'
                    ? 'bg-white text-[#1F1916] border border-[#E6DDD0]'
                    : 'text-[#66594F] hover:text-[#1F1916] border border-transparent'
                }`}
              >
                Studio Orders ({studioOrders.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('inquiries')}
                className={`px-4 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  tab === 'inquiries'
                    ? 'bg-white text-[#1F1916] border border-[#E6DDD0]'
                    : 'text-[#66594F] hover:text-[#1F1916] border border-transparent'
                }`}
              >
                Inquiries ({inquiries.length})
              </button>
            </>
          )}
        </div>

        {tab !== 'inquiries' && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#66594F] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Order ID, name or city"
                className="pl-8 pr-3 py-2 text-xs border border-[#E6DDD0] bg-white rounded-sm w-48 focus:border-[#8F1D21]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs border border-[#E6DDD0] bg-white rounded-sm focus:border-[#8F1D21]"
            >
              <option value="all">All Statuses</option>
              <option value="placed">Order Placed</option>
              <option value="painting">Hand-Painting</option>
              <option value="packed">Packed & Sealed</option>
              <option value="dispatched">Dispatched</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        )}
      </div>

      {error && (
        <p className="text-xs text-[#8F1D21] bg-[#8F1D21]/5 border border-[#8F1D21]/20 p-3">
          {error}
        </p>
      )}

      {/* Admin KPI strip */}
      {isAdmin && tab === 'studio' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E6DDD0] p-4">
            <p className="text-xs text-[#66594F]">Total Orders</p>
            <p className="font-display text-3xl font-semibold text-[#1F1916] tabular-nums mt-1">
              {adminMetrics.totalOrders}
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD0] p-4">
            <p className="text-xs text-[#66594F]">To Craft / Pack</p>
            <p className="font-display text-3xl font-semibold text-[#8F1D21] tabular-nums mt-1">
              {adminMetrics.pendingAction}
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD0] p-4">
            <p className="text-xs text-[#66594F]">Delivered</p>
            <p className="font-display text-3xl font-semibold text-[#1F1916] tabular-nums mt-1">
              {adminMetrics.delivered}
            </p>
          </div>
          <div className="bg-white border border-[#E6DDD0] p-4">
            <p className="text-xs text-[#66594F]">Order Value</p>
            <p className="font-display text-3xl font-semibold text-[#1F1916] tabular-nums mt-1">
              {formatINR(adminMetrics.revenue)}
            </p>
          </div>
        </div>
      )}

      {/* Inquiries Tab (Admin) */}
      {isAdmin && tab === 'inquiries' ? (
        inquiries.length === 0 ? (
          <div className="bg-white border border-[#E6DDD0] p-14 text-center text-sm text-[#66594F]">
            No custom bridal inquiries yet.
          </div>
        ) : (
          <div className="bg-white border border-[#E6DDD0] overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F4EFE6] text-xs text-[#66594F] border-b border-[#E6DDD0]">
                <tr>
                  <th className="py-3 px-4 font-medium">Customer</th>
                  <th className="py-3 px-4 font-medium">Qty / Date</th>
                  <th className="py-3 px-4 font-medium">Design Note</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DDD0]">
                {inquiries.map((inq) => (
                  <tr key={inq.id}>
                    <td className="py-3.5 px-4 align-top">
                      <p className="font-medium text-[#1F1916]">{inq.name}</p>
                      <p className="text-xs text-[#66594F] tabular-nums">{inq.phone}</p>
                      <p className="text-xs text-[#66594F]">{inq.email}</p>
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs tabular-nums">
                      <p className="font-medium text-[#1F1916]">{inq.quantity} piece(s)</p>
                      {inq.eventDate && <p className="text-[#66594F]">Event: {inq.eventDate}</p>}
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs text-[#1F1916] max-w-sm">
                      {inq.message}
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <select
                        value={inq.status}
                        onChange={(e) =>
                          void handleInquiryStatus(
                            inq.id,
                            e.target.value as 'new' | 'contacted' | 'closed'
                          )
                        }
                        className="px-2.5 py-1.5 text-xs border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm"
                      >
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="closed">Closed</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white border border-[#E6DDD0] p-14 text-center space-y-3">
          <Package className="w-8 h-8 text-[#C7B8A5] mx-auto" aria-hidden="true" />
          <p className="font-display text-2xl font-semibold text-[#1F1916]">
            {loading ? 'Fetching orders…' : 'No orders found'}
          </p>
          <p className="text-sm text-[#66594F]">
            {activeList.length === 0
              ? 'Once you place a Gachkouto order, its live status timeline will appear here.'
              : 'Try clearing your search or status filter.'}
          </p>
          {activeList.length === 0 && (
            <button
              type="button"
              onClick={() => onNavigate({ page: 'shop' })}
              className="mt-2 px-6 py-2.5 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] rounded-sm cursor-pointer"
            >
              Shop Collection
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Orders List */}
          <div className="lg:col-span-5 space-y-3">
            {filteredOrders.map((order) => {
              const meta = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.placed;
              const isSelected = selectedOrder?.id === order.id;
              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => setSelectedOrderId(order.id)}
                  className={`w-full text-left p-4 border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-white border-[#8F1D21]'
                      : 'bg-white border-[#E6DDD0] hover:border-[#C7B8A5]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#1F1916] tabular-nums">
                        {order.orderNumber}
                      </p>
                      <p className="text-xs text-[#66594F] mt-0.5">
                        {order.customerName} · {formatDate(order.createdAt)}
                      </p>
                    </div>
                    <p className="text-sm font-semibold text-[#1F1916] tabular-nums shrink-0">
                      {formatINR(order.totalAmount)}
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-[#E6DDD0] flex items-center justify-between text-xs">
                    <span
                      className={`font-medium ${
                        order.status === 'cancelled'
                          ? 'text-[#66594F]'
                          : order.status === 'delivered'
                          ? 'text-[#2D6A4F]'
                          : 'text-[#8F1D21]'
                      }`}
                    >
                      {meta.label}
                    </span>
                    <span className="text-[#66594F] tabular-nums">
                      {order.items.reduce((s, i) => s + i.quantity, 0)} piece(s) ·{' '}
                      {order.paymentMethod.toUpperCase()}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Order Detail & Receipt */}
          {selectedOrder && (
            <section className="lg:col-span-7 bg-white border border-[#E6DDD0] p-6 sm:p-7 space-y-6 print-receipt">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6DDD0] pb-5">
                <div>
                  <p className="text-xs text-[#66594F]">Order Receipt</p>
                  <h2 className="font-display text-3xl font-semibold text-[#1F1916] tabular-nums">
                    {selectedOrder.orderNumber}
                  </h2>
                  <p className="text-xs text-[#66594F] mt-1">
                    Placed {formatDate(selectedOrder.createdAt)} ·{' '}
                    {PAYMENT_METHOD_LABEL[selectedOrder.paymentMethod]} ·{' '}
                    {selectedOrder.gatewayPaymentId && selectedOrder.paymentStatus === 'verification_submitted'
                      ? 'Gateway Verified'
                      : PAYMENT_STATUS_LABEL[selectedOrder.paymentStatus]}
                  </p>
                  {selectedOrder.gatewayPaymentId && (
                    <p className="text-xs text-[#2D6A4F] mt-0.5 tabular-nums">
                      Razorpay Payment ID: {selectedOrder.gatewayPaymentId}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 no-print">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#E6DDD0] text-[#1F1916] hover:border-[#8F1D21] rounded-sm cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print
                  </button>
                  <a
                    href={buildWhatsAppLink(
                      `Namaskar Ranga Alta! Following up on order ${selectedOrder.orderNumber} (${selectedOrder.customerName}).`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 text-xs font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] rounded-sm"
                  >
                    WhatsApp
                  </a>
                </div>
              </div>

              {/* Progress Stepper */}
              {selectedOrder.status !== 'cancelled' ? (
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-[#1F1916]">
                    {ORDER_STATUS_META[selectedOrder.status]?.label} ·{' '}
                    <span className="font-bengali text-[#8F1D21]">
                      {ORDER_STATUS_META[selectedOrder.status]?.bengali}
                    </span>
                  </p>
                  <div className="grid grid-cols-5 gap-2">
                    {TIMELINE_STEPS.map((st, idx) => {
                      const activeStep =
                        ORDER_STATUS_META[selectedOrder.status]?.stepIndex ?? 0;
                      const done = idx <= activeStep;
                      return (
                        <div key={st} className="space-y-1.5">
                          <div
                            className={`h-1.5 w-full ${
                              done ? 'bg-[#8F1D21]' : 'bg-[#E6DDD0]'
                            }`}
                          />
                          <p
                            className={`text-[10px] leading-tight ${
                              done ? 'text-[#1F1916] font-medium' : 'text-[#66594F]'
                            }`}
                          >
                            {ORDER_STATUS_META[st].label}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-xs text-[#66594F]">
                    {ORDER_STATUS_META[selectedOrder.status]?.description}
                  </p>
                </div>
              ) : (
                <div className="p-3 bg-[#F4EFE6] border border-[#E6DDD0] text-xs text-[#66594F]">
                  <span className="font-semibold text-[#1F1916]">Order Cancelled.</span>{' '}
                  {selectedOrder.cancelReason || 'Cancelled before dispatch.'}
                </div>
              )}

              {/* Tracking Info */}
              {(selectedOrder.courierName || selectedOrder.trackingNumber) && (
                <div className="p-3.5 bg-[#FAF7F2] border border-[#E6DDD0] text-xs flex flex-wrap justify-between gap-2">
                  <div>
                    <span className="text-[#66594F]">Courier: </span>
                    <span className="font-medium text-[#1F1916]">
                      {selectedOrder.courierName || 'Studio Dispatch'}
                    </span>
                  </div>
                  <div className="tabular-nums">
                    <span className="text-[#66594F]">Tracking No.: </span>
                    <span className="font-semibold text-[#8F1D21]">
                      {selectedOrder.trackingNumber || 'Pending'}
                    </span>
                  </div>
                </div>
              )}

              {/* Items */}
              <div className="border-t border-[#E6DDD0] pt-4 space-y-3">
                <p className="text-xs font-semibold text-[#1F1916]">Ordered Pieces</p>
                {selectedOrder.items.map((item, idx) => (
                  <div key={`${item.productId}-${idx}`} className="flex gap-3 text-sm">
                    <BrandImage
                      src={item.image}
                      alt={item.name}
                      className="w-14 h-16 object-cover bg-[#F4EFE6] border border-[#E6DDD0] shrink-0"
                      fallbackTitle={item.name}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-[#1F1916]">
                        {item.name} × {item.quantity}
                      </p>
                      <p className="text-xs text-[#66594F]">
                        {item.variantLabel}
                        {item.giftWrap ? ' · Bridal Gift Box' : ''}
                      </p>
                      {item.inscription && (
                        <p className="text-xs text-[#8F1D21] font-bengali">
                          Inscription: “{item.inscription}”
                        </p>
                      )}
                    </div>
                    <p className="font-medium text-[#1F1916] tabular-nums shrink-0">
                      {formatINR(item.unitPrice * item.quantity)}
                    </p>
                  </div>
                ))}
              </div>

              {/* Totals & Address */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-[#E6DDD0] pt-4 text-xs">
                <div className="space-y-1">
                  <p className="font-semibold text-[#1F1916]">Delivery Address</p>
                  <p className="text-[#1F1916]">{selectedOrder.customerName}</p>
                  <p className="text-[#66594F]">{selectedOrder.addressLine}</p>
                  <p className="text-[#66594F]">
                    {selectedOrder.city}, {selectedOrder.state} — {selectedOrder.pinCode}
                  </p>
                  <p className="text-[#66594F] tabular-nums">{selectedOrder.customerPhone}</p>
                  {selectedOrder.weddingDate && (
                    <p className="text-[#8F1D21] pt-1">
                      Wedding Date: {selectedOrder.weddingDate}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#66594F] text-xs">
                    <span>Subtotal</span>
                    <span className="tabular-nums">{formatINR(selectedOrder.subtotal)}</span>
                  </div>
                  {selectedOrder.discountAmount > 0 && (
                    <div className="flex justify-between text-[#2D6A4F] text-xs">
                      <span>Discount ({selectedOrder.promoCode})</span>
                      <span className="tabular-nums">
                        −{formatINR(selectedOrder.discountAmount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#66594F] text-xs">
                    <span>Shipping</span>
                    <span className="tabular-nums">
                      {selectedOrder.shippingFee === 0
                        ? 'Free'
                        : formatINR(selectedOrder.shippingFee)}
                    </span>
                  </div>
                  <div className="flex justify-between font-semibold text-[#1F1916] border-t border-[#E6DDD0] pt-2">
                    <span>Total</span>
                    <span className="tabular-nums text-[#8F1D21]">
                      {formatINR(selectedOrder.totalAmount)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Customer self-service actions */}
              {!isAdmin && selectedOrder.status === 'placed' && (
                <div className="border-t border-[#E6DDD0] pt-5 space-y-4 no-print">
                  {selectedOrder.paymentMethod === 'upi' && (
                    <form onSubmit={handleCustomerUpi} className="space-y-2">
                      <label className="block text-xs font-medium text-[#1F1916]">
                        Submit / Update UPI Reference ({BRAND_INFO.upiId})
                      </label>
                      <div className="flex gap-2">
                        <input
                          required
                          type="text"
                          value={upiInput}
                          onChange={(e) => setUpiInput(e.target.value)}
                          placeholder="12-digit UTR number"
                          className="flex-1 px-3 py-2 text-xs border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm tabular-nums"
                        />
                        <button
                          type="submit"
                          disabled={actionBusy}
                          className="px-4 py-2 text-xs font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] rounded-sm cursor-pointer"
                        >
                          Save UTR
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Optional reason for cancellation"
                      className="flex-1 min-w-[200px] px-3 py-2 text-xs border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm"
                    />
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleCustomerCancel()}
                      className="px-4 py-2 text-xs font-medium border border-[#8F1D21] text-[#8F1D21] hover:bg-[#8F1D21] hover:text-white rounded-sm cursor-pointer"
                    >
                      Cancel Order
                    </button>
                  </div>
                </div>
              )}

              {/* Admin lifecycle management form */}
              {isAdmin && (
                <form
                  onSubmit={handleAdminSave}
                  className="border-t border-[#E6DDD0] pt-5 space-y-4 no-print"
                >
                  <p className="text-xs font-semibold text-[#1F1916]">
                    Update Fulfillment Status (Studio Manager)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-[#66594F] mb-1">
                        Order Stage
                      </label>
                      <select
                        value={adminStatus}
                        onChange={(e) => setAdminStatus(e.target.value as OrderStatus)}
                        className="w-full px-3 py-2 text-xs border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm"
                      >
                        <option value="placed">Order Placed</option>
                        <option value="painting">Hand-Painting</option>
                        <option value="packed">Packed & Sealed</option>
                        <option value="dispatched">Dispatched</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#66594F] mb-1">
                        Payment Status
                      </label>
                      <select
                        value={adminPaymentStatus}
                        onChange={(e) =>
                          setAdminPaymentStatus(e.target.value as PaymentStatus)
                        }
                        className="w-full px-3 py-2 text-xs border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm"
                      >
                        <option value="pending">Payment Pending</option>
                        <option value="verification_submitted">
                          UPI Verification Submitted
                        </option>
                        <option value="paid">Paid</option>
                        <option value="refunded">Refunded</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-[#66594F] mb-1">
                        Courier Partner
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={adminCourier}
                        onChange={(e) => setAdminCourier(e.target.value)}
                        placeholder="India Post / Delhivery / DTDC"
                        className="w-full px-3 py-2 text-xs border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#66594F] mb-1">
                        Tracking Number
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={adminTracking}
                        onChange={(e) => setAdminTracking(e.target.value)}
                        placeholder="AWB / Consignment No."
                        className="w-full px-3 py-2 text-xs border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#66594F] mb-1">
                      Studio Note (visible on order)
                    </label>
                    <input
                      type="text"
                      maxLength={400}
                      value={adminNote}
                      onChange={(e) => setAdminNote(e.target.value)}
                      placeholder="e.g. Dispatched with double bubble wrap"
                      className="w-full px-3 py-2 text-xs border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm"
                    />
                  </div>

                  {adminStatus === 'cancelled' && (
                    <div>
                      <label className="block text-[11px] text-[#66594F] mb-1">
                        Cancellation Reason (shown to customer)
                      </label>
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.cancelReason}
                        value={adminCancelReason}
                        onChange={(e) => setAdminCancelReason(e.target.value)}
                        placeholder="e.g. Requested on WhatsApp / Out of stock"
                        className="w-full px-3 py-2 text-base sm:text-xs border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      disabled={actionBusy}
                      className="px-5 py-2.5 text-xs font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] disabled:opacity-60 rounded-sm cursor-pointer"
                    >
                      {actionBusy ? 'Saving…' : 'Save Order Update'}
                    </button>

                    {selectedOrder.status !== 'cancelled' && !adminCancelOpen && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => {
                          setAdminCancelReason('');
                          setAdminMarkRefunded(false);
                          setAdminCancelOpen(true);
                        }}
                        className="px-4 py-2.5 text-xs font-medium border border-[#8F1D21] text-[#8F1D21] hover:bg-[#8F1D21] hover:text-white disabled:opacity-60 rounded-sm transition-colors cursor-pointer"
                      >
                        Cancel Order
                      </button>
                    )}
                  </div>

                  {selectedOrder.status !== 'cancelled' && adminCancelOpen && (
                    <div className="p-4 bg-[#FAF7F2] border border-[#E6DDD0] space-y-3">
                      <p className="text-xs font-semibold text-[#1F1916]">
                        Cancel Order {selectedOrder.orderNumber}?
                      </p>
                      <p className="text-[11px] text-[#66594F] leading-relaxed">
                        The customer will see this cancellation and reason on their order receipt,
                        and the order value will be removed from active studio totals.
                      </p>

                      <div>
                        <label className="block text-[11px] text-[#66594F] mb-1">
                          Cancellation Reason (optional)
                        </label>
                        <input
                          type="text"
                          maxLength={FIELD_LIMITS.cancelReason}
                          value={adminCancelReason}
                          onChange={(e) => setAdminCancelReason(e.target.value)}
                          placeholder="e.g. Requested on WhatsApp / Out of stock"
                          className="w-full px-3 py-2 text-base sm:text-xs border border-[#E6DDD0] bg-white rounded-sm focus:border-[#8F1D21]"
                        />
                      </div>

                      {selectedOrder.paymentStatus === 'paid' && (
                        <label className="inline-flex items-center gap-2 text-xs text-[#1F1916] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={adminMarkRefunded}
                            onChange={(e) => setAdminMarkRefunded(e.target.checked)}
                            className="accent-[#8F1D21]"
                          />
                          <span>Mark payment as Refunded</span>
                        </label>
                      )}

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleAdminCancel()}
                          className="px-4 py-2 text-xs font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] disabled:opacity-60 rounded-sm cursor-pointer"
                        >
                          {actionBusy ? 'Cancelling…' : 'Confirm Cancellation'}
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => {
                            setAdminCancelOpen(false);
                            setAdminMarkRefunded(false);
                          }}
                          className="px-3 py-2 text-xs font-medium text-[#66594F] hover:text-[#1F1916] cursor-pointer"
                        >
                          Keep Order
                        </button>
                      </div>
                    </div>
                  )}
                </form>
              )}

              {actionMessage && (
                <p
                  className={`text-xs flex items-center gap-1.5 ${
                    actionMessage.ok ? 'text-[#2D6A4F]' : 'text-[#8F1D21]'
                  }`}
                >
                  {actionMessage.ok && <CheckCircle2 className="w-3.5 h-3.5" />}
                  {actionMessage.text}
                </p>
              )}

              {/* Activity Timeline */}
              <div className="border-t border-[#E6DDD0] pt-4 space-y-2.5">
                <p className="text-xs font-semibold text-[#1F1916]">Activity Log</p>
                {timelineLoading ? (
                  <p className="text-xs text-[#66594F]">Loading timeline…</p>
                ) : timeline.length === 0 ? (
                  <p className="text-xs text-[#66594F]">
                    Order logged on {formatDate(selectedOrder.createdAt)}.
                  </p>
                ) : (
                  <ul className="space-y-2 text-xs">
                    {timeline.map((ev) => (
                      <li key={ev.id} className="flex justify-between gap-4 text-[#66594F]">
                        <span>
                          <strong className="font-medium text-[#1F1916]">
                            {ORDER_STATUS_META[ev.status]?.label || ev.status}:
                          </strong>{' '}
                          {ev.note}
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {formatDate(ev.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
