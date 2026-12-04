import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  calculateDeliveryFeePaise,
  checkCheckoutIdentity,
  computeOrderQuote,
  computeReviewSummary,
  isGmailAddress,
  maskIndianPhone,
  sanitizePublicDisplayName,
  validateDeliveryAddress,
  type CatalogProduct
} from './domain';
import { ShoporaStore } from './store';

const sampleCatalog: CatalogProduct[] = [
  {
    id: 'sony-wh1000xm3',
    sku: 'SHP-EL-101',
    name: 'Sony WH-1000XM3 Wireless Headphones',
    brand: 'Sony',
    variant: 'Black · Over-Ear ANC',
    category: 'Electronics',
    pricePaise: 49900,
    priceDisplayInr: 499,
    stock: 5,
    available: true,
    imageUrl: 'https://commons.wikimedia.org/wiki/File:Sony.jpg',
    cachedImagePath: '/catalog-images/sony-wh1000xm3_0.jpg',
    additionalImages: [],
    description: 'Over-ear wireless headphones',
    specs: [],
    provenance: {
      productSource: 'SHOPORA Curated',
      imageSource: 'https://commons.wikimedia.org/wiki/File:Sony.jpg',
      reuseTerms: 'CC BY 4.0',
      priceSource: 'SHOPORA demo price',
      priceObservedDate: '2026-12-03',
      priceNote: 'Simulated checkout price',
      dateChecked: '2026-12-03',
      attributionRequired: true,
      attributionText: 'Wikimedia Commons'
    }
  },
  {
    id: 'classic-cotton-crew-tee',
    sku: 'SHP-FA-204',
    name: 'Classic Printed Cotton Crew T-Shirt',
    brand: 'SHOPORA Essentials',
    variant: 'Crisp White',
    category: 'Fashion',
    pricePaise: 50000,
    priceDisplayInr: 500,
    stock: 4,
    available: true,
    imageUrl: 'https://commons.wikimedia.org/wiki/File:Tee.jpg',
    cachedImagePath: '/catalog-images/classic-cotton-crew-tee_0.jpg',
    additionalImages: [],
    description: 'Cotton tee',
    specs: [],
    provenance: {
      productSource: 'SHOPORA Curated',
      imageSource: 'https://commons.wikimedia.org/wiki/File:Tee.jpg',
      reuseTerms: 'CC BY-SA 3.0',
      priceSource: 'SHOPORA demo price',
      priceObservedDate: '2026-12-03',
      priceNote: 'Simulated checkout price',
      dateChecked: '2026-12-03',
      attributionRequired: true,
      attributionText: 'Wikimedia Commons'
    }
  }
];

const validAddress = {
  recipientName: 'Ananya Sharma',
  houseFlat: 'Flat 402, Lavender Enclave',
  street: '100 Feet Road, HAL 2nd Stage',
  locality: 'Indiranagar',
  city: 'Bengaluru',
  state: 'Karnataka',
  pinCode: '560038'
};

test('Gmail domain validation strictly allows gmail.com only', () => {
  assert.equal(isGmailAddress('Shopper@GMAIL.COM '), true);
  assert.equal(isGmailAddress('shopper@googlemail.com'), false);
  assert.equal(isGmailAddress('shopper@yahoo.com'), false);
  assert.equal(isGmailAddress('not-an-email'), false);
});

test('Checkout identity requires both verified Gmail and verified phone on same UID', () => {
  assert.equal(
    checkCheckoutIdentity({
      uid: 'u1',
      email: 'a@gmail.com',
      emailVerified: true,
      phoneNumber: '+919876543210'
    }).ok,
    true
  );
  const missingPhone = checkCheckoutIdentity({
    uid: 'u1',
    email: 'a@gmail.com',
    emailVerified: true,
    phoneNumber: ''
  });
  assert.equal(missingPhone.ok, false);
  assert.equal(missingPhone.missingPhone, true);
  assert.equal(missingPhone.missingGmail, false);

  const missingGmail = checkCheckoutIdentity({
    uid: 'u1',
    email: 'a@gmail.com',
    emailVerified: false,
    phoneNumber: '+919876543210'
  });
  assert.equal(missingGmail.ok, false);
  assert.equal(missingGmail.missingGmail, true);
});

test('Indian 6-digit PIN code and delivery fee policy boundaries (₹998, ₹999, ₹1000)', () => {
  assert.equal(validateDeliveryAddress({ ...validAddress, pinCode: '060038' }).ok, false);
  assert.equal(validateDeliveryAddress({ ...validAddress, pinCode: '56003' }).ok, false);
  assert.equal(validateDeliveryAddress({ ...validAddress, houseFlat: '' }).ok, false);
  assert.equal(validateDeliveryAddress(validAddress).ok, true);

  assert.equal(calculateDeliveryFeePaise(99800), 4000);
  assert.equal(calculateDeliveryFeePaise(99900), 0);
  assert.equal(calculateDeliveryFeePaise(100000), 0);
  assert.equal(maskIndianPhone('+919876543210'), '+91 ••••••3210');
});

test('Quote computes exact integer paise for below ₹999 and exact ₹999', () => {
  const map = new Map(sampleCatalog.map((p) => [p.id, p]));
  const below = computeOrderQuote([{ productId: 'sony-wh1000xm3', quantity: 2 }], validAddress, map);
  assert.equal(below.ok, true);
  if (below.ok) {
    assert.equal(below.quote.subtotalPaise, 99800);
    assert.equal(below.quote.deliveryFeePaise, 4000);
    assert.equal(below.quote.totalPaise, 103800);
  }

  const exact999 = computeOrderQuote(
    [
      { productId: 'sony-wh1000xm3', quantity: 1 },
      { productId: 'classic-cotton-crew-tee', quantity: 1 }
    ],
    validAddress,
    map
  );
  assert.equal(exact999.ok, true);
  if (exact999.ok) {
    assert.equal(exact999.quote.subtotalPaise, 99900);
    assert.equal(exact999.quote.deliveryFeePaise, 0);
    assert.equal(exact999.quote.totalPaise, 99900);
  }
});

test('SQLite store persists cart/wishlist merge, Buy Now bag preservation, idempotency, and reviews', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shopora-sqlite-test-'));
  const catPath = path.join(tmpDir, 'catalog.json');
  const dbPath = path.join(tmpDir, 'shopora.sqlite');
  fs.writeFileSync(catPath, JSON.stringify({ products: sampleCatalog }));

  const store = new ShoporaStore(catPath, dbPath);
  const user1 = {
    uid: 'user-1',
    email: 'ananya@gmail.com',
    emailVerified: true,
    phoneNumber: '+919876543210',
    name: 'Ananya'
  };
  const user2 = {
    uid: 'user-2',
    email: 'rohan@gmail.com',
    emailVerified: true,
    phoneNumber: '+919811112222',
    name: 'Rohan'
  };

  // Sync merges guest cart & wishlist
  const sync1 = store.syncUser(user1, {
    guestCart: [{ productId: 'classic-cotton-crew-tee', quantity: 2 }],
    guestWishlist: ['sony-wh1000xm3']
  });
  assert.equal(sync1.cart.length, 1);
  assert.equal(sync1.cart[0].quantity, 2);
  assert.deepEqual(sync1.wishlist, ['sony-wh1000xm3']);

  // Save & retrieve user address
  const addrRes = store.saveAddress(user1.uid, validAddress);
  assert.equal(addrRes.ok, true);
  assert.equal(store.getAddresses(user2.uid).length, 0);

  // Zero reviews -> null average
  const emptySummary = computeReviewSummary('sony-wh1000xm3', []);
  assert.equal(emptySummary.averageRating, null);
  assert.equal(emptySummary.reviewCount, 0);

  // User 1 cannot review before ordering
  const ineligible = store.submitReview(user1.uid, {
    productId: 'sony-wh1000xm3',
    displayName: 'Ananya',
    rating: 5,
    comment: 'Super comfy'
  });
  assert.equal(ineligible.ok, false);
  assert.equal(ineligible.code, 'NOT_ELIGIBLE');

  // Buy Now for sony-wh1000xm3 preserves classic-cotton-crew-tee in user1's bag
  const quoteRes = store.quoteOrder(user1, [{ productId: 'sony-wh1000xm3', quantity: 1 }], validAddress);
  assert.equal(quoteRes.ok, true);
  if (!quoteRes.ok) return;

  const place1 = store.placeOrder(user1, {
    idempotencyKey: 'req-buynow-001',
    expectedQuoteHash: quoteRes.quote.quoteHash,
    items: [{ productId: 'sony-wh1000xm3', quantity: 1 }],
    address: validAddress,
    mode: 'buy_now'
  });
  const place2 = store.placeOrder(user1, {
    idempotencyKey: 'req-buynow-001',
    expectedQuoteHash: quoteRes.quote.quoteHash,
    items: [{ productId: 'sony-wh1000xm3', quantity: 1 }],
    address: validAddress,
    mode: 'buy_now'
  });

  assert.equal(place1.ok, true);
  assert.equal(place2.ok, true);
  if (place1.ok && place2.ok) {
    assert.equal(place1.receipt.orderId, place2.receipt.orderId);
    assert.equal(place2.idempotentReplay, true);
  }
  // Bag item was preserved!
  assert.equal(store.getCart(user1.uid).length, 1);
  assert.equal(store.getCart(user1.uid)[0].productId, 'classic-cotton-crew-tee');

  // Reopen DB from disk to confirm durable SQLite persistence
  store.close();
  const reopened = new ShoporaStore(catPath, dbPath);
  assert.equal(reopened.getUserOrders(user1.uid).length, 1);
  assert.equal(reopened.getUserOrders(user2.uid).length, 0);
  const prodAfter = reopened.getProductById('sony-wh1000xm3');
  assert.equal(prodAfter?.stock, 4);

  // User 1 can review once and edit; PII stripped from displayName
  const rev1 = reopened.submitReview(user1.uid, {
    productId: 'sony-wh1000xm3',
    displayName: 'ananya@gmail.com',
    rating: 4,
    comment: 'Clean ANC and great comfort.'
  });
  assert.equal(rev1.ok, true);
  if (rev1.ok) {
    assert.equal(sanitizePublicDisplayName('ananya@gmail.com'), 'SHOPORA Shopper');
    assert.equal(rev1.summary.reviewCount, 1);
    assert.equal(rev1.summary.averageRating, 4);
  }

  const revEdit = reopened.submitReview(user1.uid, {
    productId: 'sony-wh1000xm3',
    displayName: 'Ananya S.',
    rating: 5,
    comment: 'Updated after a week: battery life is rock solid.'
  });
  assert.equal(revEdit.ok, true);
  if (revEdit.ok) {
    assert.equal(revEdit.summary.reviewCount, 1);
    assert.equal(revEdit.summary.averageRating, 5);
  }
  reopened.close();
});
