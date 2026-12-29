import { auth } from '../firebase/config';

export interface PaymentGatewayConfig {
  provider: 'razorpay';
  configured: boolean;
  keyId: string | null;
}

export interface ServerOrderItemPayload {
  productId: string;
  variantId: string;
  quantity: number;
  giftWrap: boolean;
}

export interface RazorpaySuccessResult {
  razorpayOrderId: string;
  razorpayPaymentId: string;
}

interface RazorpayHandlerResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, handler: (resp: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

let sdkPromise: Promise<boolean> | null = null;

function loadRazorpaySdk(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise<boolean>((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => {
      sdkPromise = null;
      resolve(false);
    };
    document.head.appendChild(script);
  });
  return sdkPromise;
}

export async function fetchPaymentGatewayConfig(): Promise<PaymentGatewayConfig> {
  try {
    const resp = await fetch('/api/payments/config');
    if (!resp.ok) {
      return { provider: 'razorpay', configured: false, keyId: null };
    }
    return (await resp.json()) as PaymentGatewayConfig;
  } catch {
    return { provider: 'razorpay', configured: false, keyId: null };
  }
}

async function getBearerHeader(): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in with Google before paying online.');
  const token = await user.getIdToken();
  return `Bearer ${token}`;
}

export async function startRazorpayCheckout(params: {
  items: ServerOrderItemPayload[];
  state: string;
  promoCode?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
}): Promise<RazorpaySuccessResult> {
  const authorization = await getBearerHeader();

  const createResp = await fetch('/api/payments/create-order', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authorization,
    },
    body: JSON.stringify({
      items: params.items,
      state: params.state,
      promoCode: params.promoCode || '',
    }),
  });

  const createData = (await createResp.json()) as {
    keyId?: string;
    razorpayOrderId?: string;
    amountPaise?: number;
    currency?: string;
    error?: string;
  };

  if (!createResp.ok || !createData.keyId || !createData.razorpayOrderId) {
    throw new Error(createData.error || 'Unable to start online payment.');
  }

  const sdkReady = await loadRazorpaySdk();
  if (!sdkReady || !window.Razorpay) {
    throw new Error(
      'Razorpay checkout script could not load. Please check your connection or use UPI / Cash on Delivery.'
    );
  }

  return new Promise<RazorpaySuccessResult>((resolve, reject) => {
    const instance = new window.Razorpay!({
      key: createData.keyId,
      amount: createData.amountPaise,
      currency: createData.currency || 'INR',
      name: 'Ranga Alta',
      description: 'Handcrafted Bengali Wedding Gachkouto',
      image: `${window.location.origin}/assets/aistudio/Ranga_Alta_Bengali_Bridal_Logo_dfa00654.png`,
      order_id: createData.razorpayOrderId,
      prefill: {
        name: params.customerName,
        email: params.customerEmail,
        contact: params.customerPhone,
      },
      theme: {
        color: '#8F1D21',
      },
      modal: {
        ondismiss: () => {
          reject(new Error('Payment window was closed before completing payment.'));
        },
      },
      handler: async (response: RazorpayHandlerResponse) => {
        try {
          const freshAuth = await getBearerHeader();
          const verifyResp = await fetch('/api/payments/verify', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: freshAuth,
            },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            }),
          });

          const verifyData = (await verifyResp.json()) as {
            verified?: boolean;
            razorpayOrderId?: string;
            razorpayPaymentId?: string;
            error?: string;
          };

          if (!verifyResp.ok || !verifyData.verified || !verifyData.razorpayPaymentId) {
            reject(
              new Error(
                verifyData.error || 'Payment could not be verified. Contact studio with payment ID.'
              )
            );
            return;
          }

          resolve({
            razorpayOrderId: verifyData.razorpayOrderId || response.razorpay_order_id,
            razorpayPaymentId: verifyData.razorpayPaymentId,
          });
        } catch (err) {
          reject(
            err instanceof Error
              ? err
              : new Error('Network error while verifying payment.')
          );
        }
      },
    });

    instance.on('payment.failed', (failure) => {
      reject(
        new Error(
          failure?.error?.description || 'Payment failed or was declined by your bank.'
        )
      );
    });

    instance.open();
  });
}
