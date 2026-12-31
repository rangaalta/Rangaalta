export type OrderStatus =
  | 'placed'
  | 'painting'
  | 'packed'
  | 'dispatched'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'cod' | 'upi' | 'whatsapp' | 'razorpay';

export type PaymentStatus = 'pending' | 'verification_submitted' | 'paid' | 'refunded';

export type ProductCategory = 'all' | 'sindur' | 'halud' | 'sets' | 'custom';

export const FIELD_LIMITS = {
  id: 128,
  orderNumber: 32,
  customerName: 120,
  email: 200,
  phone: 20,
  addressLine: 300,
  city: 80,
  state: 80,
  pinCode: 12,
  weddingDate: 32,
  specialNotes: 500,
  promoCode: 32,
  upiReference: 64,
  gatewayOrderId: 80,
  gatewayPaymentId: 80,
  trackingNumber: 80,
  courierName: 80,
  adminNote: 400,
  cancelReason: 250,
  timelineNote: 300,
  inquiryMessage: 800,
  reviewAuthor: 80,
  reviewTitle: 100,
  reviewBody: 1200,
  reviewDateLabel: 40,
  reviewUrl: 500,
  slideTitle: 80,
  slideEyebrow: 40,
  slideSubtitle: 160,
  slideCtaLabel: 40,
  slideCtaHref: 200,
  teamMemberName: 80,
  teamMemberRole: 80,
  teamMemberPhotoUrl: 500,
  maxItems: 20,
} as const;

export const ADMIN_EMAIL = 'daskushan1@gmail.com';

export interface ProductVariant {
  id: string;
  label: string;
  priceDelta: number;
  note: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  bengaliName: string;
  category: Exclude<ProductCategory, 'all'>;
  categoryLabel: string;
  basePrice: number;
  tagline: string;
  description: string;
  images: string[];
  badge?: string;
  dimensions: string;
  material: string;
  leadTime: string;
  variants: ProductVariant[];
  allowInscription: boolean;
  inStock: boolean;
  published?: boolean;
  source?: 'starter' | 'firestore';
}

export interface CartItem {
  cartKey: string;
  productId: string;
  slug: string;
  name: string;
  image: string;
  variantId: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  inscription?: string;
  giftWrap: boolean;
}

export interface OrderItemSnapshot {
  productId: string;
  name: string;
  image: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  inscription?: string;
  giftWrap: boolean;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  addressLine: string;
  city: string;
  state: string;
  pinCode: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  items: OrderItemSnapshot[];
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
  weddingDate?: string;
  specialNotes?: string;
  promoCode?: string;
  upiReference?: string;
  gatewayOrderId?: string;
  gatewayPaymentId?: string;
  trackingNumber?: string;
  courierName?: string;
  adminNote?: string;
  cancelReason?: string;
  createdAt?: { seconds: number; nanoseconds: number } | null;
  updatedAt?: { seconds: number; nanoseconds: number } | null;
}

export interface OrderTimelineEvent {
  id: string;
  orderId: string;
  status: OrderStatus;
  note: string;
  actorUid: string;
  actorRole: 'customer' | 'admin';
  createdAt?: { seconds: number; nanoseconds: number } | null;
}

export interface UserProfile {
  userId: string;
  displayName: string;
  email: string;
  phone?: string;
  defaultAddress?: string;
  defaultCity?: string;
  defaultState?: string;
  defaultPinCode?: string;
  updatedAt?: { seconds: number; nanoseconds: number } | null;
}

export interface Inquiry {
  id: string;
  userId: string;
  name: string;
  phone: string;
  email: string;
  eventDate?: string;
  quantity: number;
  message: string;
  status: 'new' | 'contacted' | 'closed';
  createdAt?: { seconds: number; nanoseconds: number } | null;
  updatedAt?: { seconds: number; nanoseconds: number } | null;
}

export type ReviewSource = 'website' | 'facebook' | 'instagram';

export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface Review {
  id: string;
  productId: string;
  productName: string;
  userId: string;
  authorName: string;
  rating: number;
  title?: string;
  body: string;
  source: ReviewSource;
  sourceUrl?: string;
  photoUrl?: string;
  reviewDateLabel?: string;
  status: ReviewStatus;
  createdAt?: { seconds: number; nanoseconds: number } | null;
  updatedAt?: { seconds: number; nanoseconds: number } | null;
}

export interface Slide {
  id: string;
  title: string;
  eyebrow?: string;
  subtitle?: string;
  imageUrl: string;
  ctaLabel?: string;
  ctaHref?: string;
  sortOrder: number;
  active: boolean;
  source?: 'starter' | 'firestore';
  createdAt?: { seconds: number; nanoseconds: number } | null;
  updatedAt?: { seconds: number; nanoseconds: number } | null;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  photoUrl?: string;
  sortOrder: number;
  active: boolean;
  source?: 'starter' | 'firestore';
  createdAt?: { seconds: number; nanoseconds: number } | null;
  updatedAt?: { seconds: number; nanoseconds: number } | null;
}

export type AppRoute =
  | { page: 'home' }
  | { page: 'shop'; category?: ProductCategory }
  | { page: 'craft' }
  | { page: 'contact' }
  | { page: 'product'; slug: string }
  | { page: 'checkout' }
  | { page: 'orders'; orderId?: string; tab?: 'my-orders' | 'studio' | 'inquiries' }
  | { page: 'admin-products' }
  | { page: 'admin-reviews' }
  | { page: 'admin-slides' }
  | { page: 'admin-team' }
  | { page: 'admin-analytics' }
  | { page: 'delivery-policy' }
  | { page: 'terms' };
