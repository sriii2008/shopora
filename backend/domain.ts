import crypto from 'node:crypto';

export const FREE_DELIVERY_THRESHOLD_PAISE = Number(
  process.env.SHOPORA_FREE_DELIVERY_THRESHOLD_PAISE || 99900
); // Default ₹999.00
export const STANDARD_DELIVERY_FEE_PAISE = Number(
  process.env.SHOPORA_DELIVERY_FEE_PAISE || 4000
); // Default ₹40.00
export const DELIVERY_POLICY_LABEL = `SHOPORA simulated delivery policy: ₹${Math.round(
  STANDARD_DELIVERY_FEE_PAISE / 100
)} below ₹${Math.round(
  FREE_DELIVERY_THRESHOLD_PAISE / 100
)}, free delivery from ₹${Math.round(FREE_DELIVERY_THRESHOLD_PAISE / 100)}.`;

export const SHOPORA_DEPARTMENTS = [
  'Electronics',
  'Fashion',
  'Bags & Accessories',
  'Home & Living',
  'Sports & Fitness'
] as const;

export type ShoporaDepartment = (typeof SHOPORA_DEPARTMENTS)[number];
export type ThemePreference = 'light' | 'dark' | 'system';

export interface CatalogImage {
  remoteUrl: string;
  backendPath: string;
  androidAssetPath?: string;
}

export interface CatalogProduct {
  id: string;
  sku: string;
  name: string;
  brand: string;
  variant: string;
  category: string;
  pricePaise: number;
  priceDisplayInr: number;
  stock: number;
  available: boolean;
  imageUrl: string;
  cachedImagePath: string;
  androidAssetPath?: string;
  additionalImages: CatalogImage[];
  description: string;
  specs: Array<{ label: string; value: string }>;
  provenance: {
    productSource: string;
    imageSource: string;
    reuseTerms: string;
    priceSource: string;
    priceObservedDate: string;
    priceNote: string;
    dateChecked: string;
    attributionRequired: boolean;
    attributionText: string;
  };
}

export interface DeliveryAddressInput {
  id?: string;
  recipientName: string;
  houseFlat: string;
  street: string;
  locality: string;
  city: string;
  state: string;
  pinCode: string;
  isDefault?: boolean;
}

export interface SavedDeliveryAddress extends DeliveryAddressInput {
  id: string;
  userId: string;
  updatedAt: string;
}

export interface CartLineInput {
  productId: string;
  quantity: number;
}

export interface QuotedLineItem {
  productId: string;
  sku: string;
  name: string;
  brand: string;
  variant: string;
  quantity: number;
  unitPricePaise: number;
  lineTotalPaise: number;
  imageUrl: string;
  cachedImagePath: string;
}

export interface OrderQuote {
  items: QuotedLineItem[];
  subtotalPaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
  deliveryPolicyLabel: string;
  address: DeliveryAddressInput;
  quoteHash: string;
}

export interface OrderReceipt {
  orderId: string;
  userId: string;
  idempotencyKey: string;
  items: QuotedLineItem[];
  subtotalPaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
  deliveryPolicyLabel: string;
  addressSnapshot: DeliveryAddressInput;
  maskedPhone: string;
  status: string;
  isSimulated: true;
  createdAt: string;
}

export interface StoredReview {
  id: string;
  productId: string;
  userId: string;
  displayName: string;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicReview {
  id: string;
  productId: string;
  displayName: string;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductReviewSummary {
  productId: string;
  reviewCount: number;
  averageRating: number | null;
  starDistribution: Record<'5' | '4' | '3' | '2' | '1', number>;
  reviews: PublicReview[];
}

export interface VerifiedAuthIdentity {
  uid: string;
  email: string;
  emailVerified: boolean;
  phoneNumber: string;
  name?: string;
  providerIds?: string[];
}

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  emailVerified: boolean;
  phoneNumber: string;
  maskedPhone: string;
  themePreference: ThemePreference;
  providerIds: string[];
  updatedAt: string;
}

export function normalizeGmail(email: string | undefined | null): string {
  return String(email || '').trim().toLowerCase();
}

export function isGmailAddress(email: string | undefined | null): boolean {
  const normalized = normalizeGmail(email);
  const parts = normalized.split('@');
  return parts.length === 2 && parts[0].length > 0 && parts[1] === 'gmail.com';
}

export function checkCheckoutIdentity(identity: {
  uid?: string;
  email?: string | null;
  emailVerified?: boolean;
  phoneNumber?: string | null;
}): {
  ok: boolean;
  missingGmail: boolean;
  missingPhone: boolean;
  reason?: string;
} {
  const hasVerifiedGmail =
    Boolean(identity.emailVerified) && isGmailAddress(identity.email);
  const phone = String(identity.phoneNumber || '').trim();
  const hasVerifiedPhone = /^\+[1-9][0-9]{7,14}$/.test(phone);

  if (!identity.uid) {
    return {
      ok: false,
      missingGmail: true,
      missingPhone: true,
      reason: 'Sign in required before checkout.'
    };
  }
  if (!hasVerifiedGmail && !hasVerifiedPhone) {
    return {
      ok: false,
      missingGmail: true,
      missingPhone: true,
      reason:
        'Verify both a @gmail.com address and a mobile number (OTP) on this account before placing an order.'
    };
  }
  if (!hasVerifiedGmail) {
    return {
      ok: false,
      missingGmail: true,
      missingPhone: false,
      reason: 'A verified @gmail.com address is required on this account before checkout.'
    };
  }
  if (!hasVerifiedPhone) {
    return {
      ok: false,
      missingGmail: false,
      missingPhone: true,
      reason: 'A verified mobile number (OTP) is required on this account before checkout.'
    };
  }
  return { ok: true, missingGmail: false, missingPhone: false };
}

export function validateDeliveryAddress(
  raw: Partial<DeliveryAddressInput> | undefined | null
): { ok: true; address: DeliveryAddressInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Delivery address is required.' };
  }
  const recipientName = String(raw.recipientName || '').trim();
  const houseFlat = String(raw.houseFlat || '').trim();
  const street = String(raw.street || '').trim();
  const locality = String(raw.locality || '').trim();
  const city = String(raw.city || '').trim();
  const state = String(raw.state || '').trim();
  const pinCode = String(raw.pinCode || '').trim();

  if (recipientName.length < 2 || recipientName.length > 80) {
    return { ok: false, error: 'Recipient name must be between 2 and 80 characters.' };
  }
  if (houseFlat.length < 1 || houseFlat.length > 100) {
    return { ok: false, error: 'House or flat number is required (1–100 characters).' };
  }
  if (street.length < 3 || street.length > 120) {
    return { ok: false, error: 'Street or road name must be between 3 and 120 characters.' };
  }
  if (locality.length < 2 || locality.length > 100) {
    return { ok: false, error: 'Locality must be between 2 and 100 characters.' };
  }
  if (city.length < 2 || city.length > 80) {
    return { ok: false, error: 'City must be between 2 and 80 characters.' };
  }
  if (state.length < 2 || state.length > 80) {
    return { ok: false, error: 'State must be between 2 and 80 characters.' };
  }
  if (!/^[1-9][0-9]{5}$/.test(pinCode)) {
    return { ok: false, error: 'Enter a valid 6-digit Indian PIN code (cannot start with 0).' };
  }

  return {
    ok: true,
    address: {
      id: raw.id ? String(raw.id).trim() : undefined,
      recipientName,
      houseFlat,
      street,
      locality,
      city,
      state,
      pinCode,
      isDefault: Boolean(raw.isDefault)
    }
  };
}

export function calculateDeliveryFeePaise(subtotalPaise: number): number {
  if (!Number.isInteger(subtotalPaise) || subtotalPaise < 0) {
    throw new Error('Subtotal must be a non-negative integer in paise.');
  }
  if (subtotalPaise === 0) return 0;
  return subtotalPaise >= FREE_DELIVERY_THRESHOLD_PAISE ? 0 : STANDARD_DELIVERY_FEE_PAISE;
}

export function maskIndianPhone(phoneNumber: string): string {
  const trimmed = String(phoneNumber || '').trim();
  if (!trimmed) return '';
  if (trimmed.length <= 4) return '••••';
  const last4 = trimmed.slice(-4);
  if (trimmed.startsWith('+91')) {
    return `+91 ••••••${last4}`;
  }
  return `••••••${last4}`;
}

export function mergeCartLines(
  existing: CartLineInput[],
  incoming: CartLineInput[],
  catalogById: Map<string, CatalogProduct>
): CartLineInput[] {
  const totals = new Map<string, number>();
  for (const row of existing) {
    const id = String(row?.productId || '').trim();
    const qty = Number(row?.quantity);
    const prod = catalogById.get(id);
    if (!prod || !prod.available || prod.stock <= 0 || !Number.isInteger(qty) || qty < 1) continue;
    totals.set(id, Math.min(prod.stock, 50, (totals.get(id) || 0) + qty));
  }
  for (const row of incoming) {
    const id = String(row?.productId || '').trim();
    const qty = Number(row?.quantity);
    const prod = catalogById.get(id);
    if (!prod || !prod.available || prod.stock <= 0 || !Number.isInteger(qty) || qty < 1) continue;
    totals.set(id, Math.min(prod.stock, 50, (totals.get(id) || 0) + qty));
  }
  return Array.from(totals.entries()).map(([productId, quantity]) => ({ productId, quantity }));
}

export function computeOrderQuote(
  rawItems: CartLineInput[],
  rawAddress: Partial<DeliveryAddressInput> | undefined | null,
  catalogById: Map<string, CatalogProduct>
): { ok: true; quote: OrderQuote } | { ok: false; status: number; code: string; error: string } {
  const addrCheck = validateDeliveryAddress(rawAddress);
  if (!addrCheck.ok) {
    return { ok: false, status: 400, code: 'INVALID_ADDRESS', error: addrCheck.error };
  }

  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { ok: false, status: 400, code: 'EMPTY_CART', error: 'Your bag is empty.' };
  }

  const mergedQty = new Map<string, number>();
  for (const line of rawItems) {
    const productId = String(line?.productId || '').trim();
    const qty = Number(line?.quantity);
    if (!productId || !Number.isInteger(qty) || qty < 1 || qty > 50) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_QUANTITY',
        error: `Invalid quantity for product ${productId || '(unknown)'}.`
      };
    }
    mergedQty.set(productId, (mergedQty.get(productId) || 0) + qty);
  }

  const quotedItems: QuotedLineItem[] = [];
  let subtotalPaise = 0;

  for (const [productId, quantity] of Array.from(mergedQty.entries()).sort(([a], [b]) =>
    a.localeCompare(b)
  )) {
    const product = catalogById.get(productId);
    if (!product) {
      return {
        ok: false,
        status: 404,
        code: 'PRODUCT_NOT_FOUND',
        error: `Product ${productId} is not available in the SHOPORA catalog.`
      };
    }
    if (!Number.isInteger(product.pricePaise) || product.pricePaise <= 0) {
      return {
        ok: false,
        status: 409,
        code: 'INVALID_PRICE',
        error: `${product.name} does not have a valid live price.`
      };
    }
    if (!product.available || product.stock < quantity) {
      return {
        ok: false,
        status: 409,
        code: 'INSUFFICIENT_STOCK',
        error:
          product.stock <= 0
            ? `${product.name} is currently out of stock.`
            : `Only ${product.stock} unit(s) of ${product.name} available.`
      };
    }

    const lineTotalPaise = product.pricePaise * quantity;
    subtotalPaise += lineTotalPaise;
    quotedItems.push({
      productId: product.id,
      sku: product.sku,
      name: product.name,
      brand: product.brand,
      variant: product.variant,
      quantity,
      unitPricePaise: product.pricePaise,
      lineTotalPaise,
      imageUrl: product.imageUrl,
      cachedImagePath: product.cachedImagePath
    });
  }

  const deliveryFeePaise = calculateDeliveryFeePaise(subtotalPaise);
  const totalPaise = subtotalPaise + deliveryFeePaise;

  const canonical = JSON.stringify({
    items: quotedItems.map((i) => ({
      id: i.productId,
      qty: i.quantity,
      unitPricePaise: i.unitPricePaise
    })),
    subtotalPaise,
    deliveryFeePaise,
    totalPaise,
    address: {
      recipientName: addrCheck.address.recipientName,
      houseFlat: addrCheck.address.houseFlat,
      street: addrCheck.address.street,
      locality: addrCheck.address.locality,
      city: addrCheck.address.city,
      state: addrCheck.address.state,
      pinCode: addrCheck.address.pinCode
    }
  });
  const quoteHash = crypto.createHash('sha256').update(canonical).digest('hex').slice(0, 24);

  return {
    ok: true,
    quote: {
      items: quotedItems,
      subtotalPaise,
      deliveryFeePaise,
      totalPaise,
      deliveryPolicyLabel: DELIVERY_POLICY_LABEL,
      address: addrCheck.address,
      quoteHash
    }
  };
}

export function sanitizePublicDisplayName(rawName: string | undefined | null): string {
  const trimmed = String(rawName || '').trim();
  if (!trimmed) return 'SHOPORA Shopper';
  if (trimmed.includes('@') || /\+?[0-9]{7,}/.test(trimmed)) {
    return 'SHOPORA Shopper';
  }
  return trimmed.slice(0, 48);
}

export function computeReviewSummary(
  productId: string,
  allReviews: StoredReview[]
): ProductReviewSummary {
  const matching = allReviews
    .filter((r) => r.productId === productId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const dist: Record<'5' | '4' | '3' | '2' | '1', number> = {
    '5': 0,
    '4': 0,
    '3': 0,
    '2': 0,
    '1': 0
  };

  let sum = 0;
  const publicReviews: PublicReview[] = [];

  for (const r of matching) {
    const clamped = Math.min(5, Math.max(1, Math.round(r.rating)));
    dist[String(clamped) as '5' | '4' | '3' | '2' | '1'] += 1;
    sum += clamped;
    publicReviews.push({
      id: r.id,
      productId: r.productId,
      displayName: sanitizePublicDisplayName(r.displayName),
      rating: clamped,
      comment: r.comment,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt
    });
  }

  return {
    productId,
    reviewCount: matching.length,
    averageRating: matching.length === 0 ? null : Number((sum / matching.length).toFixed(2)),
    starDistribution: dist,
    reviews: publicReviews
  };
}

export function isUserEligibleToReview(
  userId: string,
  productId: string,
  orders: OrderReceipt[]
): boolean {
  if (!userId || !productId) return false;
  return orders.some(
    (order) =>
      order.userId === userId &&
      order.items.some((item) => item.productId === productId)
  );
}
