export type ThemePreference = 'light' | 'dark' | 'system';

export type ShoporaDepartment =
  | 'All'
  | 'Electronics'
  | 'Fashion'
  | 'Bags & Accessories'
  | 'Home & Living'
  | 'Sports & Fitness';

export const DEPARTMENTS: Array<Exclude<ShoporaDepartment, 'All'>> = [
  'Electronics',
  'Fashion',
  'Bags & Accessories',
  'Home & Living',
  'Sports & Fitness'
];

export interface CatalogImage {
  remoteUrl: string;
  backendPath: string;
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

export interface ReviewAggregate {
  reviewCount: number;
  averageRating: number | null;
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
  eligibleToReview?: boolean;
  existingReview?: PublicReview | null;
}

export interface CartLineInput {
  productId: string;
  quantity: number;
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

export interface DeliveryPolicy {
  feeBelowThresholdPaise: number;
  freeThresholdPaise: number;
  label: string;
}

export function formatInrFromPaise(paise: number): string {
  const rupees = Math.round(paise) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2
  }).format(rupees);
}

export function isGmailAddressClient(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const parts = normalized.split('@');
  return parts.length === 2 && parts[0].length > 0 && parts[1] === 'gmail.com';
}
