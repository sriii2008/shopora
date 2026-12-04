import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  DELIVERY_POLICY_LABEL,
  FREE_DELIVERY_THRESHOLD_PAISE,
  SHOPORA_DEPARTMENTS,
  STANDARD_DELIVERY_FEE_PAISE,
  type VerifiedAuthIdentity
} from './backend/domain';
import { ShoporaStore } from './backend/store';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const firebaseConfigPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = fs.existsSync(firebaseConfigPath)
  ? JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'))
  : { projectId: process.env.FIREBASE_PROJECT_ID || '' };

if (firebaseConfig.projectId && firebaseConfig.projectId !== 'remixed-project-id') {
  if (!getApps().length) {
    initializeApp({ projectId: firebaseConfig.projectId });
  } else {
    getApp();
  }
}

const catalogPath = path.join(__dirname, 'catalog', 'catalog.json');
const dbPath = path.join(__dirname, 'backend', 'data', 'shopora.sqlite');
const store = new ShoporaStore(catalogPath, dbPath);

interface AuthenticatedRequest extends Request {
  authIdentity?: VerifiedAuthIdentity;
}

async function extractVerifiedIdentity(req: Request): Promise<VerifiedAuthIdentity | null> {
  const header = String(req.headers.authorization || '');
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;

  if (!getApps().length) {
    throw new Error('Firebase authentication is not configured on backend.');
  }

  const decoded = await getAuth().verifyIdToken(token);
  const signInIdentities = decoded.firebase?.identities || {};
  const providerIds = Object.keys(signInIdentities);
  if (decoded.firebase?.sign_in_provider && !providerIds.includes(decoded.firebase.sign_in_provider)) {
    providerIds.push(decoded.firebase.sign_in_provider);
  }

  return {
    uid: decoded.uid,
    email: String(decoded.email || ''),
    emailVerified: Boolean(decoded.email_verified),
    phoneNumber: String(decoded.phone_number || ''),
    name: typeof decoded.name === 'string' ? decoded.name : undefined,
    providerIds
  };
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const identity = await extractVerifiedIdentity(req);
    if (!identity) {
      res.status(401).json({
        code: 'UNAUTHENTICATED',
        error: 'Sign in with your SHOPORA account to continue.'
      });
      return;
    }
    req.authIdentity = identity;
    next();
  } catch (err) {
    res.status(401).json({
      code: 'INVALID_TOKEN',
      error: err instanceof Error ? err.message : 'Invalid or expired authentication session.'
    });
  }
}

async function startServer() {
  const app = express();
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header(
      'Access-Control-Allow-Headers',
      'Origin, X-Requested-With, Content-Type, Accept, Authorization'
    );
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') return res.sendStatus(200);
    next();
  });
  app.use(express.json({ limit: '256kb' }));

  app.use(
    '/catalog-images',
    express.static(path.join(__dirname, 'backend', 'public', 'catalog-images'), {
      maxAge: '7d'
    })
  );

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'shopora-storefront',
      database: 'sqlite',
      catalogCount: store.getCatalog().length
    });
  });

  app.get('/api/firebase-public-config', (_req, res) => {
    const apiKey = process.env.VITE_FIREBASE_API_KEY || firebaseConfig.apiKey || '';
    const authDomain = process.env.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfig.authDomain || '';
    const projectId = process.env.VITE_FIREBASE_PROJECT_ID || firebaseConfig.projectId || '';
    const appId = process.env.VITE_FIREBASE_APP_ID || firebaseConfig.appId || '';
    const messagingSenderId =
      process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfig.messagingSenderId || '';
    const storageBucket =
      process.env.VITE_FIREBASE_STORAGE_BUCKET || firebaseConfig.storageBucket || '';

    res.json({
      configured: Boolean(apiKey && authDomain && projectId && appId),
      config: {
        apiKey,
        authDomain,
        projectId,
        appId,
        messagingSenderId,
        storageBucket
      }
    });
  });

  app.get('/api/catalog', (req, res) => {
    const allProducts = store.getCatalog();
    const q = String(req.query.q || '').trim().toLowerCase();
    const dept = String(req.query.category || '').trim();
    const reviewAggregates = store.getAllReviewAggregates();

    const filtered = allProducts.filter((p) => {
      if (dept && dept !== 'All' && p.category !== dept) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.variant.toLowerCase().includes(q)
      );
    });

    res.json({
      currency: 'INR',
      deliveryPolicy: {
        feeBelowThresholdPaise: STANDARD_DELIVERY_FEE_PAISE,
        freeThresholdPaise: FREE_DELIVERY_THRESHOLD_PAISE,
        label: DELIVERY_POLICY_LABEL
      },
      categories: Array.from(SHOPORA_DEPARTMENTS),
      reviewAggregates,
      products: filtered
    });
  });

  app.get('/api/catalog/:productId', async (req, res) => {
    const product = store.getProductById(req.params.productId);
    if (!product) {
      res.status(404).json({ code: 'NOT_FOUND', error: 'Product not found.' });
      return;
    }
    let viewerUid: string | undefined;
    try {
      const identity = await extractVerifiedIdentity(req);
      viewerUid = identity?.uid;
    } catch {
      // Public product detail view
    }
    const reviewData = store.getProductReviews(product.id, viewerUid);
    res.json({
      ok: true,
      product,
      reviews: reviewData
    });
  });

  app.get('/api/products/:productId/reviews', async (req, res) => {
    let viewerUid: string | undefined;
    try {
      const identity = await extractVerifiedIdentity(req);
      viewerUid = identity?.uid;
    } catch {
      // Optional auth for viewer eligibility check
    }
    res.json(store.getProductReviews(req.params.productId, viewerUid));
  });

  app.post('/api/auth/sync', requireAuth, (req: AuthenticatedRequest, res) => {
    const identity = req.authIdentity!;
    const guestCart = Array.isArray(req.body?.guestCart) ? req.body.guestCart : [];
    const guestWishlist = Array.isArray(req.body?.guestWishlist) ? req.body.guestWishlist : [];
    const synced = store.syncUser(identity, { guestCart, guestWishlist });
    res.json({ ok: true, ...synced });
  });

  app.patch('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const identity = req.authIdentity!;
    const profile = store.updateProfile(identity, {
      displayName: req.body?.displayName,
      themePreference: req.body?.themePreference
    });
    res.json({ ok: true, profile });
  });

  app.get('/api/cart', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ ok: true, cart: store.getCart(req.authIdentity!.uid) });
  });

  app.put('/api/cart', requireAuth, (req: AuthenticatedRequest, res) => {
    const cart = store.replaceCart(req.authIdentity!.uid, req.body?.items || []);
    res.json({ ok: true, cart });
  });

  app.post('/api/cart/items', requireAuth, (req: AuthenticatedRequest, res) => {
    const productId = String(req.body?.productId || '').trim();
    const quantity = Number(req.body?.quantity);
    if (!productId || !Number.isFinite(quantity)) {
      res.status(400).json({ error: 'productId and numeric quantity are required.' });
      return;
    }
    const result = store.setCartItemQuantity(req.authIdentity!.uid, productId, quantity);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, cart: result.cart });
  });

  app.delete('/api/cart/items/:productId', requireAuth, (req: AuthenticatedRequest, res) => {
    const result = store.setCartItemQuantity(req.authIdentity!.uid, req.params.productId, 0);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, cart: result.cart });
  });

  app.get('/api/wishlist', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ ok: true, wishlist: store.getWishlist(req.authIdentity!.uid) });
  });

  app.post('/api/wishlist/toggle', requireAuth, (req: AuthenticatedRequest, res) => {
    const productId = String(req.body?.productId || '').trim();
    if (!productId) {
      res.status(400).json({ error: 'productId is required.' });
      return;
    }
    const result = store.toggleWishlist(req.authIdentity!.uid, productId);
    res.json({ ok: true, ...result });
  });

  app.get('/api/addresses', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ ok: true, addresses: store.getAddresses(req.authIdentity!.uid) });
  });

  app.post('/api/addresses', requireAuth, (req: AuthenticatedRequest, res) => {
    const saved = store.saveAddress(req.authIdentity!.uid, req.body);
    if (!saved.ok) {
      res.status(400).json({ code: 'INVALID_ADDRESS', error: saved.error });
      return;
    }
    res.json({ ok: true, address: saved.address, addresses: saved.addresses });
  });

  app.patch('/api/addresses/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const saved = store.saveAddress(req.authIdentity!.uid, {
      ...req.body,
      id: req.params.id
    });
    if (!saved.ok) {
      res.status(400).json({ code: 'INVALID_ADDRESS', error: saved.error });
      return;
    }
    res.json({ ok: true, address: saved.address, addresses: saved.addresses });
  });

  app.delete('/api/addresses/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const addresses = store.deleteAddress(req.authIdentity!.uid, req.params.id);
    res.json({ ok: true, addresses });
  });

  app.post('/api/orders/quote', requireAuth, (req: AuthenticatedRequest, res) => {
    const identity = req.authIdentity!;
    const result = store.quoteOrder(identity, req.body?.items, req.body?.address);
    if (!result.ok) {
      res.status(result.status).json({ code: result.code, error: result.error });
      return;
    }
    res.json({ ok: true, quote: result.quote });
  });

  app.post('/api/orders/place', requireAuth, (req: AuthenticatedRequest, res) => {
    const identity = req.authIdentity!;
    const result = store.placeOrder(identity, {
      idempotencyKey: req.body?.idempotencyKey,
      expectedQuoteHash: req.body?.expectedQuoteHash,
      items: req.body?.items,
      address: req.body?.address,
      mode: req.body?.mode === 'buy_now' ? 'buy_now' : 'bag'
    });
    if (!result.ok) {
      res.status(result.status).json({
        code: result.code,
        error: result.error,
        updatedQuote: 'updatedQuote' in result ? result.updatedQuote : undefined
      });
      return;
    }
    res.json({
      ok: true,
      idempotentReplay: result.idempotentReplay,
      receipt: result.receipt,
      cart: store.getCart(identity.uid)
    });
  });

  app.get('/api/orders', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({
      ok: true,
      orders: store.getUserOrders(req.authIdentity!.uid)
    });
  });

  app.post('/api/reviews', requireAuth, (req: AuthenticatedRequest, res) => {
    const identity = req.authIdentity!;
    const result = store.submitReview(identity.uid, {
      productId: req.body?.productId,
      displayName: req.body?.displayName,
      rating: req.body?.rating,
      comment: req.body?.comment
    });
    if (!result.ok) {
      res.status(result.status).json({ code: result.code, error: result.error });
      return;
    }
    res.json({
      ok: true,
      review: result.review,
      summary: result.summary
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`SHOPORA storefront & API listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SHOPORA server:', err);
  process.exit(1);
});
