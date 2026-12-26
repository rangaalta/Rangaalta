import { Product } from '../types';

export const BRAND_INFO = {
  name: 'Ranga Alta',
  bengaliName: 'রাঙা আলতা',
  tagline: 'রঙে রঙে বিয়ের গল্প',
  taglineEnglish: 'Wedding stories told in colour',
  location: 'Chakipara Dakshin, Nabadwip, West Bengal 741302',
  shortLocation: 'Nabadwip, West Bengal',
  phone: '+91 76027 54627',
  phoneDigits: '917602754627',
  email: 'daskushan1@gmail.com',
  instagramHandle: '@ranga_alta',
  managerName: 'Gouranga D',
  upiId: '7602754627@upi',
  freeShippingThreshold: 999,
  giftWrapFee: 50,
  westBengalShipping: 60,
  indiaShipping: 90,
  promoCodes: {
    BIYE10: { discountPercent: 10, minSubtotal: 500, label: '10% off orders above ₹500' },
  } as Record<string, { discountPercent: number; minSubtotal: number; label: string }>,
};

export const INDIAN_STATES = [
  'West Bengal',
  'Assam',
  'Bihar',
  'Delhi',
  'Gujarat',
  'Jharkhand',
  'Karnataka',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Other',
];

export const ORDER_STATUS_META: Record<
  string,
  { label: string; bengali: string; description: string; stepIndex: number }
> = {
  placed: {
    label: 'Order Placed',
    bengali: 'অর্ডার গৃহীত',
    description: 'Received by our Nabadwip studio and queued for painting.',
    stepIndex: 0,
  },
  painting: {
    label: 'Hand-Painting',
    bengali: 'হাতে রঙ করা হচ্ছে',
    description: 'Gouranga D is painting your vessel and lettering any inscription.',
    stepIndex: 1,
  },
  packed: {
    label: 'Packed & Sealed',
    bengali: 'প্যাকিং সম্পন্ন',
    description: 'Varnished, inspected, and cushioned for safe bridal delivery.',
    stepIndex: 2,
  },
  dispatched: {
    label: 'Dispatched',
    bengali: 'পাঠানো হয়েছে',
    description: 'Handed to courier and on the way to your doorstep.',
    stepIndex: 3,
  },
  delivered: {
    label: 'Delivered',
    bengali: 'পৌঁছে গেছে',
    description: 'Delivered safely. Wishing you a blessed Shubho Bibaho.',
    stepIndex: 4,
  },
  cancelled: {
    label: 'Cancelled',
    bengali: 'বাতিল',
    description: 'This order has been cancelled.',
    stepIndex: -1,
  },
};

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  pending: 'Payment Pending',
  verification_submitted: 'UPI Reference Submitted',
  paid: 'Paid',
  refunded: 'Refunded',
};

export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  razorpay: 'Online Payment (Razorpay)',
  cod: 'Cash on Delivery',
  upi: 'UPI / QR Transfer',
  whatsapp: 'Confirm via WhatsApp',
};

export const CATALOG: Product[] = [
  {
    id: 'sindur-pearl-gachkouto',
    slug: 'sindur-pearl-gachkouto',
    name: 'Sindur Pearl Gachkouto',
    bengaliName: 'সিঁদুর মুক্তো গাছকৌটো',
    category: 'sindur',
    categoryLabel: 'Sindur Gachkouto',
    basePrice: 350,
    tagline: 'Deep alta-red wooden kouto framed with hand-set white pearls and delicate floral brushwork.',
    description:
      'Our signature bridal Gachkouto from Nabadwip. Turned in seasoned wood, hand-lacquered in auspicious sindur crimson, and detailed with luminous white-gold kolka vines. Double rows of ivory pearls encircle the neck and pedestal base for a keepsake built for Shubho Drishti and Sindoor Daan.',
    images: [
      '/assets/brand/sindur_pearl_gachkouto.jpg',
      '/assets/brand/sindur_pearl_detail.jpg',
      '/assets/brand/wedding_plate.jpg',
    ],
    badge: 'Signature Piece',
    dimensions: 'Height 16 cm · Base 6.5 cm',
    material: 'Seasoned wood, acrylic lacquer, pearl beads, protective gloss varnish',
    leadTime: '3–4 days crafting + shipping',
    variants: [
      { id: 'classic-pearl', label: 'Classic Pearl Finish', priceDelta: 0, note: 'Standard twin-row pearl trim' },
      { id: 'with-sindur', label: 'With Bridal Sindur Pack', priceDelta: 60, note: 'Includes auspicious pure vermilion' },
      { id: 'extra-pearl', label: 'Full Crown Pearl Edition', priceDelta: 90, note: 'Additional pearl highlights on body' },
    ],
    allowInscription: true,
    inStock: true,
  },
  {
    id: 'halud-alta-gachkouto',
    slug: 'halud-alta-gachkouto',
    name: 'Halud Alta Classic Gachkouto',
    bengaliName: 'হলুদ আলতা গাছকৌটো',
    category: 'halud',
    categoryLabel: 'Halud & Alta',
    basePrice: 320,
    tagline: 'Sunlit turmeric yellow belly wrapped in maroon Bengal scrollwork and hand-dotted borders.',
    description:
      'Inspired by the warmth of Gaye Holud mornings across Bengal. Each vessel pairs a rich turmeric-yellow body with deep maroon swirls, crisp white kolka strokes along the spire, and a traditional striped pedestal base.',
    images: [
      '/assets/brand/halud_gachkouto_1.jpg',
      '/assets/brand/halud_gachkouto_2.jpg',
      '/assets/brand/halud_detail.jpg',
    ],
    badge: 'Hand-Painted',
    dimensions: 'Height 15.5 cm · Base 6.2 cm',
    material: 'Seasoned wood, weather-sealed enamel & acrylic motif, matte-gloss coat',
    leadTime: '3–4 days crafting + shipping',
    variants: [
      { id: 'classic-halud', label: 'Traditional Maroon & Yellow', priceDelta: 0, note: 'As photographed from our studio' },
      { id: 'halud-pearl', label: 'Add Subtle Pearl Ring', priceDelta: 50, note: 'Pearl collar on upper neck' },
    ],
    allowInscription: true,
    inStock: true,
  },
  {
    id: 'bridal-couple-plate',
    slug: 'bridal-couple-plate',
    name: 'Bridal Couple Ceremonial Plate',
    bengaliName: 'বিয়ে বাড়ির আঁকা থালা',
    category: 'custom',
    categoryLabel: 'Custom Bridal Art',
    basePrice: 590,
    tagline: 'Hand-illustrated Bengali bride and groom portrait plate bordered in crimson floral garlands.',
    description:
      'Crafted as a matching centrepiece alongside your Gachkouto for Tatta presentation, Ashirbad, or wedding table styling. Features delicate line portraits of the Bengali Bor and Kone in traditional Topor and Mukut framed by painted red blossoms.',
    images: ['/assets/brand/wedding_plate.jpg', '/assets/brand/badge_bengal.jpg'],
    badge: 'Made to Order',
    dimensions: 'Diameter 22 cm · Display stand compatible',
    material: 'Hand-primed ceramic/wood plate, fine brush acrylic, sealed coat',
    leadTime: '5–6 days crafting + shipping',
    variants: [
      { id: 'plate-8in', label: '8-inch Keepsake Plate', priceDelta: 0, note: 'Ideal for Tatta & mantel display' },
      { id: 'plate-10in', label: '10-inch Ceremony Platter', priceDelta: 160, note: 'Larger portrait scale with stand' },
    ],
    allowInscription: true,
    inStock: true,
  },
  {
    id: 'ranga-alta-wedding-duo',
    slug: 'ranga-alta-wedding-duo',
    name: 'Ranga Alta Bridal Duo Set',
    bengaliName: 'রাঙা আলতা বিয়ের যুগল সেট',
    category: 'sets',
    categoryLabel: 'Bridal Sets',
    basePrice: 640,
    tagline: 'One Sindur Pearl Gachkouto paired with one Halud Alta Classic for the complete wedding ritual.',
    description:
      'Our most-gifted bridal pairing — uniting the deep alta-red Pearl Gachkouto for the wedding night with the sunlit turmeric Halud Gachkouto for Gaye Holud. Packed securely in cushioned studio wrapping with a handwritten blessing card.',
    images: [
      '/assets/brand/halud_gachkouto_2.jpg',
      '/assets/brand/sindur_pearl_gachkouto.jpg',
      '/assets/brand/halud_gachkouto_1.jpg',
    ],
    badge: 'Saves ₹30',
    dimensions: 'Set of 2 vessels · 15.5–16 cm height each',
    material: 'Two hand-turned, hand-painted wooden vessels with protective seal',
    leadTime: '4–5 days crafting + shipping',
    variants: [
      { id: 'duo-classic', label: 'Classic Duo (Red + Halud)', priceDelta: 0, note: 'Both signature pieces included' },
      { id: 'duo-keepsake', label: 'Duo + Gift Box & Ribbon', priceDelta: 80, note: 'Presented ready for Tatta gifting' },
    ],
    allowInscription: true,
    inStock: true,
  },
  {
    id: 'custom-inscribed-gachkouto',
    slug: 'custom-inscribed-gachkouto',
    name: 'Name-Inscribed Sindur Gachkouto',
    bengaliName: 'নাম লেখা সিঁদুর গাছকৌটো',
    category: 'custom',
    categoryLabel: 'Custom Bridal Art',
    basePrice: 420,
    tagline: 'Personalised Bengali calligraphy weaving the couple’s names and wedding date into crimson kolka.',
    description:
      'Turn your ceremonial vessel into a lasting family heirloom. Our artist carefully letters the bride and groom’s names or Shubho Bibaho date directly into the white floral vines before pearl-trimming and varnishing the crimson body.',
    images: [
      '/assets/brand/sindur_pearl_detail.jpg',
      '/assets/brand/sindur_pearl_gachkouto.jpg',
    ],
    badge: 'Personalised',
    dimensions: 'Height 16 cm · Base 6.5 cm',
    material: 'Seasoned wood, hand-lettered Bengali calligraphy, pearl trim, gloss seal',
    leadTime: '4–6 days crafting + shipping',
    variants: [
      { id: 'bengali-script', label: 'Bengali Calligraphy', priceDelta: 0, note: 'e.g. শুভ পরিণয় · Names in Bangla' },
      { id: 'english-script', label: 'English Serif Lettering', priceDelta: 0, note: 'e.g. Ananya & Sourav' },
    ],
    allowInscription: true,
    inStock: true,
  },
  {
    id: 'gaye-holud-keepsake',
    slug: 'gaye-holud-keepsake',
    name: 'Gaye Holud Keepsake Gachkouto',
    bengaliName: 'গায়ে হলুদ উপহার কৌটো',
    category: 'halud',
    categoryLabel: 'Halud & Alta',
    basePrice: 380,
    tagline: 'Detailed ochre-and-alta brushwork finished with a double-lacquer sheen for trousseau gifting.',
    description:
      'A close-up celebration of traditional Bengal alpana strokes in marigold ochre, alta maroon, and crisp white dots. Sealed with an extra protective coat so it stays radiant as a cherished home keepsake long after the festivities.',
    images: [
      '/assets/brand/halud_detail.jpg',
      '/assets/brand/halud_gachkouto_1.jpg',
      '/assets/brand/halud_gachkouto_2.jpg',
    ],
    dimensions: 'Height 15.5 cm · Base 6.2 cm',
    material: 'Seasoned wood, fine brushwork, extra-durability gloss varnish',
    leadTime: '3–4 days crafting + shipping',
    variants: [
      { id: 'single-keepsake', label: 'Single Vessel', priceDelta: 0, note: 'Hand-wrapped studio parcel' },
      { id: 'with-alta-jar', label: 'With Mini Alta Set', priceDelta: 70, note: 'Includes decorative alta pot & brush' },
    ],
    allowInscription: true,
    inStock: true,
  },
];

export function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function calculateShipping(subtotalAfterDiscount: number, state: string): number {
  if (subtotalAfterDiscount <= 0) return 0;
  if (subtotalAfterDiscount >= BRAND_INFO.freeShippingThreshold) return 0;
  return state === 'West Bengal' ? BRAND_INFO.westBengalShipping : BRAND_INFO.indiaShipping;
}

export function buildWhatsAppLink(message: string): string {
  return `https://wa.me/${BRAND_INFO.phoneDigits}?text=${encodeURIComponent(message)}`;
}

export function findProductBySlug(slug: string): Product | undefined {
  return CATALOG.find((item) => item.slug === slug);
}
