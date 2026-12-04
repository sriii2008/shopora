import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  checkCheckoutIdentity,
  computeOrderQuote,
  computeReviewSummary,
  maskIndianPhone,
  mergeCartLines,
  sanitizePublicDisplayName,
  validateDeliveryAddress,
  type CartLineInput,
  type CatalogProduct,
  type DeliveryAddressInput,
  type OrderQuote,
  type OrderReceipt,
  type ProductReviewSummary,
  type PublicReview,
  type QuotedLineItem,
  type SavedDeliveryAddress,
  type StoredReview,
  type ThemePreference,
  type UserProfileRecord,
  type VerifiedAuthIdentity
} from './domain';

interface ProductRow {
  id: string;
  sku: string;
  sort_order: number;
  name: string;
  brand: string;
  variant: string;
  category: string;
  price_paise: number;
  price_display_inr: number;
  stock: number;
  available: number;
  image_url: string;
  cached_image_path: string;
  android_asset_path: string | null;
  additional_images_json: string;
  description: string;
  specs_json: string;
  provenance_json: string;
}

interface ReviewRow {
  id: string;
  product_id: string;
  user_id: string;
  display_name: string;
  rating: number;
  comment: string;
  created_at: string;
  updated_at: string;
}

interface OrderRow {
  order_id: string;
  user_id: string;
  idempotency_key: string;
  subtotal_paise: number;
  delivery_fee_paise: number;
  total_paise: number;
  delivery_policy_label: string;
  address_snapshot_json: string;
  masked_phone: string;
  status: string;
  is_simulated: number;
  created_at: string;
}

interface OrderItemRow {
  order_id: string;
  product_id: string;
  sku: string;
  name: string;
  brand: string;
  variant: string;
  quantity: number;
  unit_price_paise: number;
  line_total_paise: number;
  image_url: string;
  cached_image_path: string;
}

interface AddressRow {
  id: string;
  user_id: string;
  recipient_name: string;
  house_flat: string;
  street: string;
  locality: string;
  city: string;
  state: string;
  pin_code: string;
  is_default: number;
  updated_at: string;
}

interface UserRow {
  uid: string;
  display_name: string;
  email: string;
  email_verified: number;
  phone_number: string;
  theme_preference: string;
  provider_ids_json: string;
  updated_at: string;
}

export class ShoporaStore {
  private readonly db: DatabaseSync;
  private readonly catalogPath: string;

  constructor(catalogPath: string, dbPath: string) {
    this.catalogPath = catalogPath;
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.initSchema();
    this.seedCatalogFromDisk();
  }

  close(): void {
    this.db.close();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        sku TEXT NOT NULL,
        sort_order INTEGER NOT NULL,
        name TEXT NOT NULL,
        brand TEXT NOT NULL,
        variant TEXT NOT NULL,
        category TEXT NOT NULL,
        price_paise INTEGER NOT NULL,
        price_display_inr INTEGER NOT NULL,
        stock INTEGER NOT NULL,
        available INTEGER NOT NULL DEFAULT 1,
        image_url TEXT NOT NULL,
        cached_image_path TEXT NOT NULL,
        android_asset_path TEXT,
        additional_images_json TEXT NOT NULL,
        description TEXT NOT NULL,
        specs_json TEXT NOT NULL,
        provenance_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS users (
        uid TEXT PRIMARY KEY,
        display_name TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '',
        email_verified INTEGER NOT NULL DEFAULT 0,
        phone_number TEXT NOT NULL DEFAULT '',
        theme_preference TEXT NOT NULL DEFAULT 'system',
        provider_ids_json TEXT NOT NULL DEFAULT '[]',
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS cart_items (
        user_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (user_id, product_id)
      );

      CREATE TABLE IF NOT EXISTS wishlist_items (
        user_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (user_id, product_id)
      );

      CREATE TABLE IF NOT EXISTS addresses (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        recipient_name TEXT NOT NULL,
        house_flat TEXT NOT NULL,
        street TEXT NOT NULL,
        locality TEXT NOT NULL,
        city TEXT NOT NULL,
        state TEXT NOT NULL,
        pin_code TEXT NOT NULL,
        is_default INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS orders (
        order_id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        idempotency_key TEXT NOT NULL,
        subtotal_paise INTEGER NOT NULL,
        delivery_fee_paise INTEGER NOT NULL,
        total_paise INTEGER NOT NULL,
        delivery_policy_label TEXT NOT NULL,
        address_snapshot_json TEXT NOT NULL,
        masked_phone TEXT NOT NULL,
        status TEXT NOT NULL,
        is_simulated INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        UNIQUE (user_id, idempotency_key)
      );

      CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id TEXT NOT NULL REFERENCES orders(order_id) ON DELETE CASCADE,
        product_id TEXT NOT NULL,
        sku TEXT NOT NULL,
        name TEXT NOT NULL,
        brand TEXT NOT NULL,
        variant TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        unit_price_paise INTEGER NOT NULL,
        line_total_paise INTEGER NOT NULL,
        image_url TEXT NOT NULL,
        cached_image_path TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS reviews (
        id TEXT PRIMARY KEY,
        product_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        display_name TEXT NOT NULL,
        rating INTEGER NOT NULL,
        comment TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (product_id, user_id)
      );
    `);
  }

  private seedCatalogFromDisk(): void {
    if (!fs.existsSync(this.catalogPath)) return;
    const raw = JSON.parse(fs.readFileSync(this.catalogPath, 'utf8'));
    const items: CatalogProduct[] = Array.isArray(raw.products) ? raw.products : [];
    const now = new Date().toISOString();

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existingIds = new Set(
        (this.db.prepare('SELECT id FROM products').all() as Array<{ id: string }>).map(
          (r) => r.id
        )
      );
      const nextIds = new Set(items.map((p) => p.id));

      for (const oldId of existingIds) {
        if (!nextIds.has(oldId)) {
          this.db.prepare('DELETE FROM products WHERE id = ?').run(oldId);
          this.db.prepare('DELETE FROM cart_items WHERE product_id = ?').run(oldId);
          this.db.prepare('DELETE FROM wishlist_items WHERE product_id = ?').run(oldId);
        }
      }

      const upsert = this.db.prepare(`
        INSERT INTO products (
          id, sku, sort_order, name, brand, variant, category,
          price_paise, price_display_inr, stock, available,
          image_url, cached_image_path, android_asset_path,
          additional_images_json, description, specs_json, provenance_json, updated_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?,
          ?, ?, ?, ?, ?
        )
        ON CONFLICT(id) DO UPDATE SET
          sku = excluded.sku,
          sort_order = excluded.sort_order,
          name = excluded.name,
          brand = excluded.brand,
          variant = excluded.variant,
          category = excluded.category,
          price_paise = excluded.price_paise,
          price_display_inr = excluded.price_display_inr,
          image_url = excluded.image_url,
          cached_image_path = excluded.cached_image_path,
          android_asset_path = excluded.android_asset_path,
          additional_images_json = excluded.additional_images_json,
          description = excluded.description,
          specs_json = excluded.specs_json,
          provenance_json = excluded.provenance_json,
          updated_at = excluded.updated_at
      `);

      items.forEach((p, idx) => {
        upsert.run(
          p.id,
          p.sku,
          idx,
          p.name,
          p.brand,
          p.variant,
          p.category,
          p.pricePaise,
          p.priceDisplayInr,
          p.stock,
          p.available ? 1 : 0,
          p.imageUrl,
          p.cachedImagePath,
          p.androidAssetPath || '',
          JSON.stringify(p.additionalImages || []),
          p.description,
          JSON.stringify(p.specs || []),
          JSON.stringify(p.provenance || {}),
          now
        );
      });

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  private rowToProduct(row: ProductRow): CatalogProduct {
    return {
      id: row.id,
      sku: row.sku,
      name: row.name,
      brand: row.brand,
      variant: row.variant,
      category: row.category,
      pricePaise: row.price_paise,
      priceDisplayInr: row.price_display_inr,
      stock: row.stock,
      available: row.available === 1 && row.stock > 0,
      imageUrl: row.image_url,
      cachedImagePath: row.cached_image_path,
      androidAssetPath: row.android_asset_path || undefined,
      additionalImages: JSON.parse(row.additional_images_json || '[]'),
      description: row.description,
      specs: JSON.parse(row.specs_json || '[]'),
      provenance: JSON.parse(row.provenance_json || '{}')
    };
  }

  getCatalog(): CatalogProduct[] {
    const rows = this.db
      .prepare('SELECT * FROM products ORDER BY sort_order ASC')
      .all() as unknown as ProductRow[];
    return rows.map((r) => this.rowToProduct(r));
  }

  getCatalogMap(): Map<string, CatalogProduct> {
    return new Map(this.getCatalog().map((p) => [p.id, p]));
  }

  getProductById(productId: string): CatalogProduct | null {
    const row = this.db
      .prepare('SELECT * FROM products WHERE id = ?')
      .get(productId) as unknown as ProductRow | undefined;
    return row ? this.rowToProduct(row) : null;
  }

  getAllReviewAggregates(): Record<string, { reviewCount: number; averageRating: number | null }> {
    const rows = this.db
      .prepare(
        `SELECT product_id, COUNT(*) AS cnt, AVG(rating) AS avg_rating
         FROM reviews GROUP BY product_id`
      )
      .all() as Array<{ product_id: string; cnt: number; avg_rating: number }>;
    const out: Record<string, { reviewCount: number; averageRating: number | null }> = {};
    for (const r of rows) {
      out[r.product_id] = {
        reviewCount: Number(r.cnt),
        averageRating: r.cnt > 0 ? Number(Number(r.avg_rating).toFixed(2)) : null
      };
    }
    return out;
  }

  private getAllReviews(): StoredReview[] {
    const rows = this.db
      .prepare('SELECT * FROM reviews ORDER BY updated_at DESC')
      .all() as unknown as ReviewRow[];
    return rows.map((r) => ({
      id: r.id,
      productId: r.product_id,
      userId: r.user_id,
      displayName: r.display_name,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    }));
  }

  getProductReviews(
    productId: string,
    viewerUid?: string
  ): ProductReviewSummary & { eligibleToReview: boolean; existingReview: PublicReview | null } {
    const rows = this.db
      .prepare('SELECT * FROM reviews WHERE product_id = ? ORDER BY updated_at DESC')
      .all(productId) as unknown as ReviewRow[];
    const stored: StoredReview[] = rows.map((r) => ({
      id: r.id,
      productId: r.product_id,
      userId: r.user_id,
      displayName: r.display_name,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    }));
    const summary = computeReviewSummary(productId, stored);

    let eligibleToReview = false;
    let existingReview: PublicReview | null = null;
    if (viewerUid) {
      const orderHit = this.db
        .prepare(
          `SELECT 1 FROM orders o
           JOIN order_items oi ON oi.order_id = o.order_id
           WHERE o.user_id = ? AND oi.product_id = ?
           LIMIT 1`
        )
        .get(viewerUid, productId);
      eligibleToReview = Boolean(orderHit);

      const mine = stored.find((r) => r.userId === viewerUid);
      if (mine) {
        existingReview = {
          id: mine.id,
          productId: mine.productId,
          displayName: sanitizePublicDisplayName(mine.displayName),
          rating: mine.rating,
          comment: mine.comment,
          createdAt: mine.createdAt,
          updatedAt: mine.updatedAt
        };
      }
    }

    return {
      ...summary,
      eligibleToReview,
      existingReview
    };
  }

  syncUser(
    identity: VerifiedAuthIdentity,
    options?: {
      guestCart?: CartLineInput[];
      guestWishlist?: string[];
    }
  ): {
    profile: UserProfileRecord;
    cart: CartLineInput[];
    wishlist: string[];
    addresses: SavedDeliveryAddress[];
    orders: OrderReceipt[];
  } {
    const now = new Date().toISOString();
    const catalogMap = this.getCatalogMap();

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existing = this.db
        .prepare('SELECT * FROM users WHERE uid = ?')
        .get(identity.uid) as unknown as UserRow | undefined;

      const defaultName =
        existing?.display_name ||
        sanitizePublicDisplayName(identity.name) ||
        'SHOPORA Shopper';
      const themePref: ThemePreference =
        existing?.theme_preference === 'light' ||
        existing?.theme_preference === 'dark' ||
        existing?.theme_preference === 'system'
          ? existing.theme_preference
          : 'system';
      const providers = Array.isArray(identity.providerIds)
        ? identity.providerIds
        : JSON.parse(existing?.provider_ids_json || '[]');

      this.db
        .prepare(
          `INSERT INTO users (
            uid, display_name, email, email_verified, phone_number,
            theme_preference, provider_ids_json, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(uid) DO UPDATE SET
            email = excluded.email,
            email_verified = excluded.email_verified,
            phone_number = excluded.phone_number,
            provider_ids_json = excluded.provider_ids_json,
            updated_at = excluded.updated_at`
        )
        .run(
          identity.uid,
          defaultName,
          identity.email,
          identity.emailVerified ? 1 : 0,
          identity.phoneNumber,
          themePref,
          JSON.stringify(providers),
          now
        );

      if (Array.isArray(options?.guestCart) && options.guestCart.length > 0) {
        const currentCart = this.getCart(identity.uid);
        const merged = mergeCartLines(currentCart, options.guestCart, catalogMap);
        this.db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(identity.uid);
        const ins = this.db.prepare(
          'INSERT INTO cart_items (user_id, product_id, quantity, updated_at) VALUES (?, ?, ?, ?)'
        );
        for (const line of merged) {
          ins.run(identity.uid, line.productId, line.quantity, now);
        }
      }

      if (Array.isArray(options?.guestWishlist) && options.guestWishlist.length > 0) {
        const insWish = this.db.prepare(
          'INSERT OR IGNORE INTO wishlist_items (user_id, product_id, created_at) VALUES (?, ?, ?)'
        );
        for (const pid of options.guestWishlist) {
          if (catalogMap.has(pid)) {
            insWish.run(identity.uid, pid, now);
          }
        }
      }

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return {
      profile: this.getProfile(identity)!,
      cart: this.getCart(identity.uid),
      wishlist: this.getWishlist(identity.uid),
      addresses: this.getAddresses(identity.uid),
      orders: this.getUserOrders(identity.uid)
    };
  }

  getProfile(identity: VerifiedAuthIdentity): UserProfileRecord {
    const row = this.db
      .prepare('SELECT * FROM users WHERE uid = ?')
      .get(identity.uid) as unknown as UserRow | undefined;
    const themePref: ThemePreference =
      row?.theme_preference === 'light' ||
      row?.theme_preference === 'dark' ||
      row?.theme_preference === 'system'
        ? row.theme_preference
        : 'system';
    const providers = Array.isArray(identity.providerIds)
      ? identity.providerIds
      : JSON.parse(row?.provider_ids_json || '[]');
    return {
      uid: identity.uid,
      displayName: row?.display_name || sanitizePublicDisplayName(identity.name),
      email: identity.email,
      emailVerified: identity.emailVerified,
      phoneNumber: identity.phoneNumber,
      maskedPhone: maskIndianPhone(identity.phoneNumber),
      themePreference: themePref,
      providerIds: providers,
      updatedAt: row?.updated_at || new Date().toISOString()
    };
  }

  updateProfile(
    identity: VerifiedAuthIdentity,
    patch: { displayName?: string; themePreference?: ThemePreference }
  ): UserProfileRecord {
    const current = this.getProfile(identity);
    const nextName =
      typeof patch.displayName === 'string' && patch.displayName.trim().length >= 1
        ? sanitizePublicDisplayName(patch.displayName.trim())
        : current.displayName;
    const nextTheme: ThemePreference =
      patch.themePreference === 'light' ||
      patch.themePreference === 'dark' ||
      patch.themePreference === 'system'
        ? patch.themePreference
        : current.themePreference;
    const now = new Date().toISOString();

    this.db
      .prepare(
        `INSERT INTO users (
          uid, display_name, email, email_verified, phone_number,
          theme_preference, provider_ids_json, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(uid) DO UPDATE SET
          display_name = excluded.display_name,
          theme_preference = excluded.theme_preference,
          updated_at = excluded.updated_at`
      )
      .run(
        identity.uid,
        nextName,
        identity.email,
        identity.emailVerified ? 1 : 0,
        identity.phoneNumber,
        nextTheme,
        JSON.stringify(identity.providerIds || current.providerIds || []),
        now
      );

    return this.getProfile(identity);
  }

  getCart(userId: string): CartLineInput[] {
    const rows = this.db
      .prepare('SELECT product_id, quantity FROM cart_items WHERE user_id = ? ORDER BY updated_at ASC')
      .all(userId) as Array<{ product_id: string; quantity: number }>;
    return rows.map((r) => ({ productId: r.product_id, quantity: r.quantity }));
  }

  replaceCart(userId: string, rawItems: CartLineInput[]): CartLineInput[] {
    const catalogMap = this.getCatalogMap();
    const cleaned = mergeCartLines([], rawItems || [], catalogMap);
    const now = new Date().toISOString();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(userId);
      const ins = this.db.prepare(
        'INSERT INTO cart_items (user_id, product_id, quantity, updated_at) VALUES (?, ?, ?, ?)'
      );
      for (const item of cleaned) {
        ins.run(userId, item.productId, item.quantity, now);
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
    return this.getCart(userId);
  }

  setCartItemQuantity(
    userId: string,
    productId: string,
    quantity: number
  ): { ok: true; cart: CartLineInput[] } | { ok: false; status: number; error: string } {
    const product = this.getProductById(productId);
    if (!product) {
      return { ok: false, status: 404, error: 'Product not found.' };
    }
    if (quantity <= 0) {
      this.db
        .prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?')
        .run(userId, productId);
      return { ok: true, cart: this.getCart(userId) };
    }
    if (!product.available || product.stock <= 0) {
      return { ok: false, status: 409, error: `${product.name} is currently out of stock.` };
    }
    const clamped = Math.min(product.stock, 50, Math.floor(quantity));
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO cart_items (user_id, product_id, quantity, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(user_id, product_id) DO UPDATE SET
           quantity = excluded.quantity,
           updated_at = excluded.updated_at`
      )
      .run(userId, productId, clamped, now);
    return { ok: true, cart: this.getCart(userId) };
  }

  getWishlist(userId: string): string[] {
    const rows = this.db
      .prepare('SELECT product_id FROM wishlist_items WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId) as Array<{ product_id: string }>;
    return rows.map((r) => r.product_id);
  }

  toggleWishlist(userId: string, productId: string): { added: boolean; wishlist: string[] } {
    const exists = this.db
      .prepare('SELECT 1 FROM wishlist_items WHERE user_id = ? AND product_id = ?')
      .get(userId, productId);
    if (exists) {
      this.db
        .prepare('DELETE FROM wishlist_items WHERE user_id = ? AND product_id = ?')
        .run(userId, productId);
      return { added: false, wishlist: this.getWishlist(userId) };
    }
    const product = this.getProductById(productId);
    if (!product) {
      return { added: false, wishlist: this.getWishlist(userId) };
    }
    this.db
      .prepare('INSERT INTO wishlist_items (user_id, product_id, created_at) VALUES (?, ?, ?)')
      .run(userId, productId, new Date().toISOString());
    return { added: true, wishlist: this.getWishlist(userId) };
  }

  getAddresses(userId: string): SavedDeliveryAddress[] {
    const rows = this.db
      .prepare(
        'SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, updated_at DESC'
      )
      .all(userId) as unknown as AddressRow[];
    return rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      recipientName: r.recipient_name,
      houseFlat: r.house_flat,
      street: r.street,
      locality: r.locality,
      city: r.city,
      state: r.state,
      pinCode: r.pin_code,
      isDefault: r.is_default === 1,
      updatedAt: r.updated_at
    }));
  }

  saveAddress(
    userId: string,
    raw: Partial<DeliveryAddressInput>
  ): { ok: true; address: SavedDeliveryAddress; addresses: SavedDeliveryAddress[] } | { ok: false; error: string } {
    const check = validateDeliveryAddress(raw);
    if (!check.ok) return { ok: false, error: check.error };
    const now = new Date().toISOString();
    const id = check.address.id || `addr_${crypto.randomBytes(6).toString('hex')}`;

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existingCount = (
        this.db
          .prepare('SELECT COUNT(*) AS cnt FROM addresses WHERE user_id = ?')
          .get(userId) as { cnt: number }
      ).cnt;
      const shouldBeDefault = Boolean(check.address.isDefault) || existingCount === 0;
      if (shouldBeDefault) {
        this.db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(userId);
      }

      const owned = check.address.id
        ? this.db
            .prepare('SELECT 1 FROM addresses WHERE id = ? AND user_id = ?')
            .get(check.address.id, userId)
        : null;

      if (owned) {
        this.db
          .prepare(
            `UPDATE addresses SET
              recipient_name = ?, house_flat = ?, street = ?, locality = ?,
              city = ?, state = ?, pin_code = ?, is_default = ?, updated_at = ?
             WHERE id = ? AND user_id = ?`
          )
          .run(
            check.address.recipientName,
            check.address.houseFlat,
            check.address.street,
            check.address.locality,
            check.address.city,
            check.address.state,
            check.address.pinCode,
            shouldBeDefault ? 1 : 0,
            now,
            id,
            userId
          );
      } else {
        this.db
          .prepare(
            `INSERT INTO addresses (
              id, user_id, recipient_name, house_flat, street, locality,
              city, state, pin_code, is_default, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            id,
            userId,
            check.address.recipientName,
            check.address.houseFlat,
            check.address.street,
            check.address.locality,
            check.address.city,
            check.address.state,
            check.address.pinCode,
            shouldBeDefault ? 1 : 0,
            now
          );
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    const addresses = this.getAddresses(userId);
    const saved = addresses.find((a) => a.id === id)!;
    return { ok: true, address: saved, addresses };
  }

  deleteAddress(userId: string, addressId: string): SavedDeliveryAddress[] {
    this.db
      .prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?')
      .run(addressId, userId);
    return this.getAddresses(userId);
  }

  quoteOrder(
    identity: VerifiedAuthIdentity,
    rawItems: CartLineInput[],
    rawAddress: Partial<DeliveryAddressInput>
  ):
    | { ok: true; quote: OrderQuote }
    | { ok: false; status: number; code: string; error: string } {
    const idCheck = checkCheckoutIdentity(identity);
    if (!idCheck.ok) {
      return {
        ok: false,
        status: 403,
        code: 'INCOMPLETE_IDENTITY',
        error: idCheck.reason || 'Complete verification first.'
      };
    }
    return computeOrderQuote(rawItems, rawAddress, this.getCatalogMap());
  }

  placeOrder(
    identity: VerifiedAuthIdentity,
    params: {
      idempotencyKey: string;
      expectedQuoteHash?: string;
      items: CartLineInput[];
      address: Partial<DeliveryAddressInput>;
      mode?: 'bag' | 'buy_now';
    }
  ):
    | { ok: true; idempotentReplay: boolean; receipt: OrderReceipt }
    | { ok: false; status: number; code: string; error: string; updatedQuote?: OrderQuote } {
    const idCheck = checkCheckoutIdentity(identity);
    if (!idCheck.ok) {
      return {
        ok: false,
        status: 403,
        code: 'INCOMPLETE_IDENTITY',
        error: idCheck.reason || 'Complete Gmail and mobile OTP verification first.'
      };
    }

    const idemKey = String(params.idempotencyKey || '').trim();
    if (idemKey.length < 8 || idemKey.length > 128) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_IDEMPOTENCY_KEY',
        error: 'A unique order request key is required.'
      };
    }

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existingOrder = this.db
        .prepare('SELECT * FROM orders WHERE user_id = ? AND idempotency_key = ?')
        .get(identity.uid, idemKey) as unknown as OrderRow | undefined;

      if (existingOrder) {
        const receipt = this.hydrateOrder(existingOrder);
        this.db.exec('COMMIT');
        return { ok: true, idempotentReplay: true, receipt };
      }

      const quoteRes = computeOrderQuote(params.items, params.address, this.getCatalogMap());
      if (!quoteRes.ok) {
        this.db.exec('ROLLBACK');
        return quoteRes;
      }

      if (
        params.expectedQuoteHash &&
        params.expectedQuoteHash !== quoteRes.quote.quoteHash
      ) {
        this.db.exec('ROLLBACK');
        return {
          ok: false,
          status: 409,
          code: 'PRICE_OR_CART_CHANGED',
          error: 'Prices, stock, or address changed. Review your updated summary before confirming.',
          updatedQuote: quoteRes.quote
        };
      }

      const updateStockStmt = this.db.prepare(
        'UPDATE products SET stock = stock - ?, available = CASE WHEN stock - ? > 0 THEN 1 ELSE 0 END WHERE id = ? AND stock >= ?'
      );
      for (const line of quoteRes.quote.items) {
        const res = updateStockStmt.run(
          line.quantity,
          line.quantity,
          line.productId,
          line.quantity
        );
        if (res.changes !== 1) {
          this.db.exec('ROLLBACK');
          return {
            ok: false,
            status: 409,
            code: 'INSUFFICIENT_STOCK',
            error: `${line.name} stock changed while placing your order.`
          };
        }
      }

      const now = new Date().toISOString();
      const orderId = `SHP-${now.slice(0, 10).replace(/-/g, '')}-${crypto
        .randomBytes(3)
        .toString('hex')
        .toUpperCase()}`;
      const maskedPhone = maskIndianPhone(identity.phoneNumber);

      this.db
        .prepare(
          `INSERT INTO orders (
            order_id, user_id, idempotency_key, subtotal_paise, delivery_fee_paise,
            total_paise, delivery_policy_label, address_snapshot_json, masked_phone,
            status, is_simulated, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
        )
        .run(
          orderId,
          identity.uid,
          idemKey,
          quoteRes.quote.subtotalPaise,
          quoteRes.quote.deliveryFeePaise,
          quoteRes.quote.totalPaise,
          quoteRes.quote.deliveryPolicyLabel,
          JSON.stringify(quoteRes.quote.address),
          maskedPhone,
          'Simulated Order Confirmed',
          now
        );

      const insItem = this.db.prepare(
        `INSERT INTO order_items (
          order_id, product_id, sku, name, brand, variant, quantity,
          unit_price_paise, line_total_paise, image_url, cached_image_path
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      for (const line of quoteRes.quote.items) {
        insItem.run(
          orderId,
          line.productId,
          line.sku,
          line.name,
          line.brand,
          line.variant,
          line.quantity,
          line.unitPricePaise,
          line.lineTotalPaise,
          line.imageUrl,
          line.cachedImagePath
        );
      }

      // Preserve unrelated bag items during Buy Now; clear bag only on bag checkout
      if (params.mode !== 'buy_now') {
        this.db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(identity.uid);
      }

      const receipt: OrderReceipt = {
        orderId,
        userId: identity.uid,
        idempotencyKey: idemKey,
        items: quoteRes.quote.items,
        subtotalPaise: quoteRes.quote.subtotalPaise,
        deliveryFeePaise: quoteRes.quote.deliveryFeePaise,
        totalPaise: quoteRes.quote.totalPaise,
        deliveryPolicyLabel: quoteRes.quote.deliveryPolicyLabel,
        addressSnapshot: quoteRes.quote.address,
        maskedPhone,
        status: 'Simulated Order Confirmed',
        isSimulated: true,
        createdAt: now
      };

      this.db.exec('COMMIT');
      return { ok: true, idempotentReplay: false, receipt };
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  private hydrateOrder(row: OrderRow): OrderReceipt {
    const items = this.db
      .prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC')
      .all(row.order_id) as unknown as OrderItemRow[];
    const quotedItems: QuotedLineItem[] = items.map((i) => ({
      productId: i.product_id,
      sku: i.sku,
      name: i.name,
      brand: i.brand,
      variant: i.variant,
      quantity: i.quantity,
      unitPricePaise: i.unit_price_paise,
      lineTotalPaise: i.line_total_paise,
      imageUrl: i.image_url,
      cachedImagePath: i.cached_image_path
    }));
    return {
      orderId: row.order_id,
      userId: row.user_id,
      idempotencyKey: row.idempotency_key,
      items: quotedItems,
      subtotalPaise: row.subtotal_paise,
      deliveryFeePaise: row.delivery_fee_paise,
      totalPaise: row.total_paise,
      deliveryPolicyLabel: row.delivery_policy_label,
      addressSnapshot: JSON.parse(row.address_snapshot_json),
      maskedPhone: row.masked_phone,
      status: row.status,
      isSimulated: true,
      createdAt: row.created_at
    };
  }

  getUserOrders(userId: string): OrderReceipt[] {
    const rows = this.db
      .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId) as unknown as OrderRow[];
    return rows.map((r) => this.hydrateOrder(r));
  }

  submitReview(
    userId: string,
    params: {
      productId: string;
      displayName?: string;
      rating: number;
      comment: string;
    }
  ):
    | { ok: true; review: StoredReview; summary: ProductReviewSummary }
    | { ok: false; status: number; code: string; error: string } {
    const productId = String(params.productId || '').trim();
    if (!this.getProductById(productId)) {
      return { ok: false, status: 404, code: 'PRODUCT_NOT_FOUND', error: 'Product not found.' };
    }

    const orderHit = this.db
      .prepare(
        `SELECT 1 FROM orders o
         JOIN order_items oi ON oi.order_id = o.order_id
         WHERE o.user_id = ? AND oi.product_id = ?
         LIMIT 1`
      )
      .get(userId, productId);

    if (!orderHit) {
      return {
        ok: false,
        status: 403,
        code: 'NOT_ELIGIBLE',
        error: 'Only customers who have placed an order for this item can review it.'
      };
    }

    const rating = Number(params.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_RATING',
        error: 'Choose a star rating between 1 and 5.'
      };
    }

    const comment = String(params.comment || '').trim();
    if (comment.length < 3 || comment.length > 600) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_COMMENT',
        error: 'Review feedback must be between 3 and 600 characters.'
      };
    }

    const now = new Date().toISOString();
    const safeName = sanitizePublicDisplayName(params.displayName);

    const existing = this.db
      .prepare('SELECT * FROM reviews WHERE product_id = ? AND user_id = ?')
      .get(productId, userId) as unknown as ReviewRow | undefined;

    const reviewId = existing?.id || `rev_${crypto.randomBytes(6).toString('hex')}`;
    const createdAt = existing?.created_at || now;

    this.db
      .prepare(
        `INSERT INTO reviews (id, product_id, user_id, display_name, rating, comment, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(product_id, user_id) DO UPDATE SET
           display_name = excluded.display_name,
           rating = excluded.rating,
           comment = excluded.comment,
           updated_at = excluded.updated_at`
      )
      .run(reviewId, productId, userId, safeName, rating, comment, createdAt, now);

    const savedReview: StoredReview = {
      id: reviewId,
      productId,
      userId,
      displayName: safeName,
      rating,
      comment,
      createdAt,
      updatedAt: now
    };

    const summary = computeReviewSummary(
      productId,
      this.getAllReviews().filter((r) => r.productId === productId)
    );

    return { ok: true, review: savedReview, summary };
  }
}
