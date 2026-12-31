import { auth } from '../firebase/config';

export type AnalyticsEventName =
  | 'page_view'
  | 'product_view'
  | 'add_to_bag'
  | 'checkout_start'
  | 'order_placed';

export type AnalyticsSource =
  | 'instagram'
  | 'whatsapp'
  | 'google'
  | 'facebook'
  | 'direct'
  | 'other';

export interface AnalyticsDayRow {
  date: string;
  sessions: number;
  pageViews: number;
  productViews: number;
  addToBag: number;
  checkoutStarts: number;
  ordersPlaced: number;
}

export interface AnalyticsSummary {
  rangeDays: 7 | 30 | 90;
  startDate: string;
  endDate: string;
  totals: {
    sessions: number;
    pageViews: number;
    productViews: number;
    addToBag: number;
    checkoutStarts: number;
    ordersPlaced: number;
  };
  daily: AnalyticsDayRow[];
  sources: Record<AnalyticsSource, number>;
  topPages: { page: string; views: number }[];
  topProducts: { slug: string; views: number; addToBag: number }[];
}

const SESSION_KEY = 'ranga_alta_session_v1';
const TRACKED_PAGES = new Set([
  'home',
  'shop',
  'craft',
  'contact',
  'product',
  'checkout',
  'orders',
  'delivery-policy',
  'terms',
]);

let analyticsSuppressed = false;
let sessionCountedInMemory = false;
let checkoutStartedInSession = false;

export function setAnalyticsSuppressed(suppressed: boolean): void {
  analyticsSuppressed = suppressed;
}

function mapSourceToken(raw: string): AnalyticsSource | null {
  const token = raw.trim().toLowerCase();
  if (!token) return null;
  if (token.includes('insta') || token === 'ig') return 'instagram';
  if (token.includes('whatsapp') || token === 'wa') return 'whatsapp';
  if (token.includes('google') || token === 'gads') return 'google';
  if (token.includes('facebook') || token === 'fb' || token.includes('meta')) return 'facebook';
  if (token === 'direct') return 'direct';
  return 'other';
}

function detectTrafficSource(): AnalyticsSource {
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const hashQuery = window.location.hash.includes('?')
      ? window.location.hash.split('?')[1]
      : '';
    const hashParams = hashQuery ? new URLSearchParams(hashQuery) : null;

    const utm =
      searchParams.get('utm_source') ||
      searchParams.get('source') ||
      hashParams?.get('utm_source') ||
      hashParams?.get('source') ||
      '';
    const mappedUtm = mapSourceToken(utm);
    if (mappedUtm) return mappedUtm;

    const ref = document.referrer;
    if (!ref) return 'direct';
    const parsed = new URL(ref);
    if (parsed.hostname === window.location.hostname) return 'direct';
    const host = parsed.hostname.toLowerCase();
    if (host.includes('instagram.') || host === 'ig.me') return 'instagram';
    if (host.includes('whatsapp.') || host === 'wa.me') return 'whatsapp';
    if (host.includes('google.')) return 'google';
    if (host.includes('facebook.') || host === 'fb.com' || host === 'fb.me') {
      return 'facebook';
    }
    return 'other';
  } catch {
    return 'direct';
  }
}

function claimNewSession(): boolean {
  if (sessionCountedInMemory) return false;
  try {
    if (window.sessionStorage.getItem(SESSION_KEY) === '1') {
      sessionCountedInMemory = true;
      return false;
    }
    window.sessionStorage.setItem(SESSION_KEY, '1');
    sessionCountedInMemory = true;
    return true;
  } catch {
    sessionCountedInMemory = true;
    return true;
  }
}

function sendEvent(payload: {
  event: AnalyticsEventName;
  page?: string;
  productSlug?: string;
}): void {
  if (typeof window === 'undefined' || analyticsSuppressed) return;
  if (window.location.hash.startsWith('#/admin')) return;

  const isNew = claimNewSession();
  const body = JSON.stringify({
    event: payload.event,
    page: payload.page,
    productSlug: payload.productSlug,
    newSession: isNew,
    source: isNew ? detectTrafficSource() : undefined,
  });

  try {
    void fetch('/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {
      // Never interrupt shopper flows for analytics network failures.
    });
  } catch {
    // Ignore errors silently.
  }
}

export function trackPageView(page: string): void {
  if (!TRACKED_PAGES.has(page)) return;
  sendEvent({ event: 'page_view', page });
}

export function trackProductView(slug: string): void {
  const clean = slug.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(clean)) return;
  sendEvent({ event: 'product_view', productSlug: clean });
}

export function trackAddToBag(slug: string): void {
  const clean = slug.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(clean)) return;
  sendEvent({ event: 'add_to_bag', productSlug: clean });
}

export function trackCheckoutStart(): void {
  if (checkoutStartedInSession) return;
  checkoutStartedInSession = true;
  sendEvent({ event: 'checkout_start' });
}

export function trackOrderPlaced(): void {
  checkoutStartedInSession = false;
  sendEvent({ event: 'order_placed' });
}

export async function fetchAdminAnalytics(days: 7 | 30 | 90): Promise<AnalyticsSummary> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with your store manager Google account.');
  }
  const idToken = await user.getIdToken();
  const resp = await fetch(`/api/admin/analytics?days=${days}`, {
    headers: { Authorization: `Bearer ${idToken}` },
    cache: 'no-store',
  });
  if (!resp.ok) {
    let message = 'Unable to load website analytics right now.';
    try {
      const data = (await resp.json()) as { error?: string };
      if (data && typeof data.error === 'string' && data.error.trim()) {
        message = data.error;
      }
    } catch {
      // Ignore parse failures
    }
    throw new Error(message);
  }
  return (await resp.json()) as AnalyticsSummary;
}
