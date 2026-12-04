import { getFreshIdToken } from './firebase';
import { apiUrl } from './api-url';
import type {
  CartLineInput,
  CatalogProduct,
  DeliveryAddressInput,
  DeliveryPolicy,
  OrderQuote,
  OrderReceipt,
  ProductReviewSummary,
  ReviewAggregate,
  SavedDeliveryAddress,
  ThemePreference,
  UserProfileRecord
} from '../types';

async function apiFetch<T>(
  path: string,
  options: RequestInit & { requireAuth?: boolean } = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  const token = await getFreshIdToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  } else if (options.requireAuth) {
    throw new Error('Sign in to your SHOPORA account to continue.');
  }

  const res = await fetch(apiUrl(path), { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`) as Error & {
      code?: string;
      status?: number;
      updatedQuote?: OrderQuote;
    };
    err.code = data?.code;
    err.status = res.status;
    err.updatedQuote = data?.updatedQuote;
    throw err;
  }
  return data as T;
}

export async function fetchCatalog(): Promise<{
  currency: string;
  deliveryPolicy: DeliveryPolicy;
  categories: string[];
  reviewAggregates: Record<string, ReviewAggregate>;
  products: CatalogProduct[];
}> {
  return apiFetch('/api/catalog');
}

export async function fetchProductDetail(productId: string): Promise<{
  ok: true;
  product: CatalogProduct;
  reviews: ProductReviewSummary;
}> {
  return apiFetch(`/api/catalog/${encodeURIComponent(productId)}`);
}

export async function fetchProductReviews(productId: string): Promise<ProductReviewSummary> {
  return apiFetch(`/api/products/${encodeURIComponent(productId)}/reviews`);
}

export async function syncAccount(payload: {
  guestCart: CartLineInput[];
  guestWishlist: string[];
}): Promise<{
  ok: true;
  profile: UserProfileRecord;
  cart: CartLineInput[];
  wishlist: string[];
  addresses: SavedDeliveryAddress[];
  orders: OrderReceipt[];
}> {
  return apiFetch('/api/auth/sync', {
    method: 'POST',
    body: JSON.stringify(payload),
    requireAuth: true
  });
}

export async function updateProfile(payload: {
  displayName?: string;
  themePreference?: ThemePreference;
}): Promise<{ ok: true; profile: UserProfileRecord }> {
  return apiFetch('/api/profile', {
    method: 'PATCH',
    body: JSON.stringify(payload),
    requireAuth: true
  });
}

export async function setServerCartItem(
  productId: string,
  quantity: number
): Promise<{ ok: true; cart: CartLineInput[] }> {
  return apiFetch('/api/cart/items', {
    method: 'POST',
    body: JSON.stringify({ productId, quantity }),
    requireAuth: true
  });
}

export async function toggleServerWishlist(
  productId: string
): Promise<{ ok: true; added: boolean; wishlist: string[] }> {
  return apiFetch('/api/wishlist/toggle', {
    method: 'POST',
    body: JSON.stringify({ productId }),
    requireAuth: true
  });
}

export async function saveServerAddress(
  address: DeliveryAddressInput
): Promise<{ ok: true; address: SavedDeliveryAddress; addresses: SavedDeliveryAddress[] }> {
  const path = address.id ? `/api/addresses/${encodeURIComponent(address.id)}` : '/api/addresses';
  const method = address.id ? 'PATCH' : 'POST';
  return apiFetch(path, {
    method,
    body: JSON.stringify(address),
    requireAuth: true
  });
}

export async function deleteServerAddress(
  id: string
): Promise<{ ok: true; addresses: SavedDeliveryAddress[] }> {
  return apiFetch(`/api/addresses/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    requireAuth: true
  });
}

export async function quoteOrder(payload: {
  items: CartLineInput[];
  address: DeliveryAddressInput;
}): Promise<{ ok: true; quote: OrderQuote }> {
  return apiFetch('/api/orders/quote', {
    method: 'POST',
    body: JSON.stringify(payload),
    requireAuth: true
  });
}

export async function placeOrder(payload: {
  idempotencyKey: string;
  expectedQuoteHash?: string;
  items: CartLineInput[];
  address: DeliveryAddressInput;
  mode: 'bag' | 'buy_now';
}): Promise<{
  ok: true;
  idempotentReplay: boolean;
  receipt: OrderReceipt;
  cart: CartLineInput[];
}> {
  return apiFetch('/api/orders/place', {
    method: 'POST',
    body: JSON.stringify(payload),
    requireAuth: true
  });
}

export async function fetchOrders(): Promise<{ ok: true; orders: OrderReceipt[] }> {
  return apiFetch('/api/orders', { requireAuth: true });
}

export async function submitProductReview(payload: {
  productId: string;
  displayName?: string;
  rating: number;
  comment: string;
}): Promise<{ ok: true; summary: ProductReviewSummary }> {
  return apiFetch('/api/reviews', {
    method: 'POST',
    body: JSON.stringify(payload),
    requireAuth: true
  });
}
