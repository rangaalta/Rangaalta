import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  FIELD_LIMITS,
  Inquiry,
  Order,
  OrderItemSnapshot,
  OrderStatus,
  OrderTimelineEvent,
  PaymentMethod,
  PaymentStatus,
  UserProfile,
} from '../types';
import { auth, db, handleFirestoreError, OperationType } from './config';

function clip(value: string | undefined, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `RA-${year}-${suffix}`;
}

export interface CreateOrderInput {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  addressLine: string;
  city: string;
  state: string;
  pinCode: string;
  paymentMethod: PaymentMethod;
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
}

export async function createOrder(input: CreateOrderInput): Promise<Order> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with Google before placing your order.');
  }

  const orderRef = doc(collection(db, 'orders'));
  const eventRef = doc(collection(db, 'orders', orderRef.id, 'timeline'));
  const orderNumber = generateOrderNumber();

  const sanitizedItems: OrderItemSnapshot[] = input.items
    .slice(0, FIELD_LIMITS.maxItems)
    .map((item) => {
      const base: OrderItemSnapshot = {
        productId: clip(item.productId, 80),
        name: clip(item.name, 120),
        image: clip(item.image, 240),
        variantLabel: clip(item.variantLabel, 80),
        unitPrice: Math.max(0, Math.round(item.unitPrice)),
        quantity: Math.max(1, Math.min(99, Math.round(item.quantity))),
        giftWrap: Boolean(item.giftWrap),
      };
      const cleanedInscription = clip(item.inscription, 120);
      if (cleanedInscription) {
        base.inscription = cleanedInscription;
      }
      return base;
    });

  const cleanUpi = clip(input.upiReference, FIELD_LIMITS.upiReference);
  const cleanGatewayOrderId = clip(input.gatewayOrderId, FIELD_LIMITS.gatewayOrderId);
  const cleanGatewayPaymentId = clip(input.gatewayPaymentId, FIELD_LIMITS.gatewayPaymentId);
  const paymentStatus: PaymentStatus =
    (input.paymentMethod === 'upi' && cleanUpi) ||
    (input.paymentMethod === 'razorpay' && cleanGatewayPaymentId)
      ? 'verification_submitted'
      : 'pending';

  const orderPayload: Record<string, unknown> = {
    orderNumber: clip(orderNumber, FIELD_LIMITS.orderNumber),
    userId: user.uid,
    customerName: clip(input.customerName, FIELD_LIMITS.customerName),
    customerEmail: clip(input.customerEmail || user.email || '', FIELD_LIMITS.email),
    customerPhone: clip(input.customerPhone, FIELD_LIMITS.phone),
    addressLine: clip(input.addressLine, FIELD_LIMITS.addressLine),
    city: clip(input.city, FIELD_LIMITS.city),
    state: clip(input.state, FIELD_LIMITS.state),
    pinCode: clip(input.pinCode, FIELD_LIMITS.pinCode),
    paymentMethod: input.paymentMethod,
    paymentStatus,
    status: 'placed' as OrderStatus,
    items: sanitizedItems,
    subtotal: Math.round(input.subtotal),
    discountAmount: Math.round(input.discountAmount),
    shippingFee: Math.round(input.shippingFee),
    totalAmount: Math.round(input.totalAmount),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const weddingDate = clip(input.weddingDate, FIELD_LIMITS.weddingDate);
  const specialNotes = clip(input.specialNotes, FIELD_LIMITS.specialNotes);
  const promoCode = clip(input.promoCode, FIELD_LIMITS.promoCode).toUpperCase();

  if (weddingDate) orderPayload.weddingDate = weddingDate;
  if (specialNotes) orderPayload.specialNotes = specialNotes;
  if (promoCode) orderPayload.promoCode = promoCode;
  if (cleanUpi) orderPayload.upiReference = cleanUpi;
  if (cleanGatewayOrderId) orderPayload.gatewayOrderId = cleanGatewayOrderId;
  if (cleanGatewayPaymentId) orderPayload.gatewayPaymentId = cleanGatewayPaymentId;

  const eventPayload = {
    orderId: orderRef.id,
    status: 'placed' as OrderStatus,
    note: clip(
      cleanGatewayPaymentId
        ? `Online payment verified via Razorpay (${cleanGatewayPaymentId}).`
        : cleanUpi
        ? `Order placed with UPI reference ${cleanUpi}.`
        : `Order received via ${input.paymentMethod.toUpperCase()} checkout.`,
      FIELD_LIMITS.timelineNote
    ),
    actorUid: user.uid,
    actorRole: 'customer' as const,
    createdAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(orderRef, orderPayload);
    batch.set(eventRef, eventPayload);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${orderRef.id}`);
  }

  // Persist customer shipping defaults for faster repeat checkout (non-blocking).
  try {
    await setDoc(
      doc(db, 'users', user.uid),
      {
        userId: user.uid,
        displayName: clip(input.customerName, FIELD_LIMITS.customerName),
        email: clip(input.customerEmail || user.email || '', FIELD_LIMITS.email),
        phone: clip(input.customerPhone, FIELD_LIMITS.phone),
        defaultAddress: clip(input.addressLine, FIELD_LIMITS.addressLine),
        defaultCity: clip(input.city, FIELD_LIMITS.city),
        defaultState: clip(input.state, FIELD_LIMITS.state),
        defaultPinCode: clip(input.pinCode, FIELD_LIMITS.pinCode),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('Could not save profile defaults:', err);
  }

  return {
    id: orderRef.id,
    orderNumber,
    userId: user.uid,
    customerName: orderPayload.customerName as string,
    customerEmail: orderPayload.customerEmail as string,
    customerPhone: orderPayload.customerPhone as string,
    addressLine: orderPayload.addressLine as string,
    city: orderPayload.city as string,
    state: orderPayload.state as string,
    pinCode: orderPayload.pinCode as string,
    paymentMethod: input.paymentMethod,
    paymentStatus,
    status: 'placed',
    items: sanitizedItems,
    subtotal: Math.round(input.subtotal),
    discountAmount: Math.round(input.discountAmount),
    shippingFee: Math.round(input.shippingFee),
    totalAmount: Math.round(input.totalAmount),
    weddingDate: weddingDate || undefined,
    specialNotes: specialNotes || undefined,
    promoCode: promoCode || undefined,
    upiReference: cleanUpi || undefined,
    gatewayOrderId: cleanGatewayOrderId || undefined,
    gatewayPaymentId: cleanGatewayPaymentId || undefined,
    createdAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 },
    updatedAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 },
  };
}

export async function fetchMyOrders(uid: string): Promise<Order[]> {
  try {
    const q = query(collection(db, 'orders'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Order);
    return list.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchAllOrdersAdmin(): Promise<Order[]> {
  try {
    const q = query(collection(db, 'orders'), limit(100));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Order);
    return list.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchOrderTimeline(orderId: string): Promise<OrderTimelineEvent[]> {
  try {
    const q = query(collection(db, 'orders', orderId, 'timeline'), limit(30));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as OrderTimelineEvent);
    return list.sort((a, b) => (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `orders/${orderId}/timeline`);
  }
}

export async function cancelOrderByCustomer(orderId: string, reason: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');
  const safeReason = clip(reason || 'Cancelled by customer', FIELD_LIMITS.cancelReason);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', orderId), {
      status: 'cancelled',
      cancelReason: safeReason,
      updatedAt: serverTimestamp(),
    });
    const eventRef = doc(collection(db, 'orders', orderId, 'timeline'));
    batch.set(eventRef, {
      orderId,
      status: 'cancelled',
      note: clip(`Customer cancelled order: ${safeReason}`, FIELD_LIMITS.timelineNote),
      actorUid: user.uid,
      actorRole: 'customer',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function submitUpiReference(orderId: string, upiReference: string): Promise<void> {
  const cleanRef = clip(upiReference, FIELD_LIMITS.upiReference);
  if (!cleanRef) throw new Error('Please enter a valid UPI transaction reference.');
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      upiReference: cleanRef,
      paymentStatus: 'verification_submitted',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function updateOrderAdmin(
  orderId: string,
  updates: {
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    courierName?: string;
    trackingNumber?: string;
    adminNote?: string;
    cancelReason?: string;
  },
  timelineNote?: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Admin sign in required.');
  const patch: Record<string, unknown> = {
    status: updates.status,
    paymentStatus: updates.paymentStatus,
    updatedAt: serverTimestamp(),
  };
  if (updates.courierName !== undefined) {
    patch.courierName = clip(updates.courierName, FIELD_LIMITS.courierName);
  }
  if (updates.trackingNumber !== undefined) {
    patch.trackingNumber = clip(updates.trackingNumber, FIELD_LIMITS.trackingNumber);
  }
  if (updates.adminNote !== undefined) {
    patch.adminNote = clip(updates.adminNote, FIELD_LIMITS.adminNote);
  }
  if (updates.cancelReason !== undefined) {
    patch.cancelReason = clip(updates.cancelReason, FIELD_LIMITS.cancelReason);
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', orderId), patch);
    if (timelineNote) {
      const eventRef = doc(collection(db, 'orders', orderId, 'timeline'));
      batch.set(eventRef, {
        orderId,
        status: updates.status,
        note: clip(timelineNote, FIELD_LIMITS.timelineNote),
        actorUid: user.uid,
        actorRole: 'admin',
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function cancelOrderByAdmin(
  orderId: string,
  options: {
    reason?: string;
    markRefunded?: boolean;
    currentPaymentStatus: PaymentStatus;
  }
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Admin sign in required.');

  const safeReason = clip(options.reason || 'Cancelled by studio', FIELD_LIMITS.cancelReason);
  const nextPaymentStatus: PaymentStatus =
    options.markRefunded && options.currentPaymentStatus === 'paid'
      ? 'refunded'
      : options.currentPaymentStatus;

  const noteSuffix =
    nextPaymentStatus === 'refunded' && options.currentPaymentStatus === 'paid'
      ? ' (marked Refunded)'
      : '';

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', orderId), {
      status: 'cancelled',
      paymentStatus: nextPaymentStatus,
      cancelReason: safeReason,
      updatedAt: serverTimestamp(),
    });
    const eventRef = doc(collection(db, 'orders', orderId, 'timeline'));
    batch.set(eventRef, {
      orderId,
      status: 'cancelled',
      note: clip(`Studio cancelled order: ${safeReason}${noteSuffix}`, FIELD_LIMITS.timelineNote),
      actorUid: user.uid,
      actorRole: 'admin',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }
}

export async function submitInquiry(input: {
  name: string;
  phone: string;
  email: string;
  eventDate?: string;
  quantity: number;
  message: string;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with Google to send a custom bridal inquiry.');
  }
  const ref = doc(collection(db, 'inquiries'));
  const payload: Record<string, unknown> = {
    userId: user.uid,
    name: clip(input.name, FIELD_LIMITS.customerName),
    phone: clip(input.phone, FIELD_LIMITS.phone),
    email: clip(input.email || user.email || '', FIELD_LIMITS.email),
    quantity: Math.max(1, Math.min(5000, Math.round(input.quantity || 1))),
    message: clip(input.message, FIELD_LIMITS.inquiryMessage),
    status: 'new',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const eventDate = clip(input.eventDate, FIELD_LIMITS.weddingDate);
  if (eventDate) payload.eventDate = eventDate;

  try {
    await setDoc(ref, payload);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `inquiries/${ref.id}`);
  }
}

export async function fetchInquiriesAdmin(): Promise<Inquiry[]> {
  try {
    const q = query(collection(db, 'inquiries'), limit(50));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Inquiry);
    return list.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'inquiries');
  }
}

export async function updateInquiryStatusAdmin(
  inquiryId: string,
  status: 'new' | 'contacted' | 'closed'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'inquiries', inquiryId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `inquiries/${inquiryId}`);
  }
}
