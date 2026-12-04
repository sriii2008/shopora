import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onIdTokenChanged, type User } from 'firebase/auth';
import { Home, Package, ShoppingBag, User as UserIcon } from 'lucide-react';
import { BagDrawer } from './components/BagDrawer';
import { HomeView } from './components/HomeView';
import { LoginView } from './components/LoginView';
import { OrdersCheckoutView } from './components/OrdersCheckoutView';
import { ProductDetailView } from './components/ProductDetailView';
import { ProfileView } from './components/ProfileView';
import { ShoporaLogo } from './components/ShoporaLogo';
import {
  fetchCatalog,
  setServerCartItem,
  syncAccount,
  toggleServerWishlist,
  updateProfile
} from './lib/api';
import { initFirebaseAuth } from './lib/firebase';
import type {
  CartLineInput,
  CatalogProduct,
  DeliveryPolicy,
  OrderReceipt,
  ProductReviewSummary,
  ReviewAggregate,
  SavedDeliveryAddress,
  ShoporaDepartment,
  ThemePreference,
  UserProfileRecord
} from './types';

type RouteState =
  | { screen: 'home' }
  | { screen: 'login' }
  | { screen: 'orders' }
  | { screen: 'profile' }
  | { screen: 'product'; productId: string };

const GUEST_CART_KEY = 'shopora_guest_bag_v1';
const GUEST_WISHLIST_KEY = 'shopora_guest_wishlist_v1';
const THEME_KEY = 'shopora_theme_v1';

function parseRoute(pathname: string): RouteState {
  if (pathname === '/login') return { screen: 'login' };
  if (pathname === '/orders') return { screen: 'orders' };
  if (pathname === '/profile') return { screen: 'profile' };
  if (pathname.startsWith('/product/')) {
    const id = decodeURIComponent(pathname.slice('/product/'.length).split('/')[0] || '');
    if (id) return { screen: 'product', productId: id };
  }
  return { screen: 'home' };
}

function routeToPath(route: RouteState): string {
  switch (route.screen) {
    case 'login':
      return '/login';
    case 'orders':
      return '/orders';
    case 'profile':
      return '/profile';
    case 'product':
      return `/product/${encodeURIComponent(route.productId)}`;
    default:
      return '/';
  }
}

function loadStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(() => parseRoute(window.location.pathname));

  // Theme preference (`light` | `dark` | `system`)
  const [theme, setTheme] = useState<ThemePreference>(() => {
    const saved = window.localStorage.getItem(THEME_KEY);
    return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
  });

  // Catalog state (always available immediately without login)
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [reviewAggregates, setReviewAggregates] = useState<Record<string, ReviewAggregate>>({});
  const [deliveryPolicy, setDeliveryPolicy] = useState<DeliveryPolicy>({
    feeBelowThresholdPaise: 4000,
    freeThresholdPaise: 99900,
    label: 'SHOPORA simulated delivery policy: ₹40 below ₹999, free delivery from ₹999.'
  });
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  // Preserved Home discovery state across Product Details navigation & Back
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState<ShoporaDepartment>('All');
  const homeScrollYRef = useRef(0);

  // Guest + Authenticated state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authConfigured, setAuthConfigured] = useState(true);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [cart, setCart] = useState<CartLineInput[]>(() => loadStoredJson(GUEST_CART_KEY, []));
  const [wishlist, setWishlist] = useState<string[]>(() => loadStoredJson(GUEST_WISHLIST_KEY, []));
  const [savedAddresses, setSavedAddresses] = useState<SavedDeliveryAddress[]>([]);
  const [orders, setOrders] = useState<OrderReceipt[]>([]);

  // Bag & Checkout UI state
  const [bagOpen, setBagOpen] = useState(false);
  const [checkoutMode, setCheckoutMode] = useState<'none' | 'bag' | 'buy_now'>('none');
  const [buyNowItems, setBuyNowItems] = useState<CartLineInput[]>([]);
  const [loginReason, setLoginReason] = useState('');
  const [pendingPostLoginRoute, setPendingPostLoginRoute] = useState<RouteState | null>(null);
  const [toastMessage, setToastMessage] = useState('');

  // Apply theme class (`dark`) onto <html>
  useEffect(() => {
    window.localStorage.setItem(THEME_KEY, theme);
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const isDark = theme === 'dark' || (theme === 'system' && media.matches);
      root.classList.toggle('dark', isDark);
    };

    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);

  // Persist guest bag & wishlist when signed out
  useEffect(() => {
    if (!firebaseUser) {
      window.localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cart));
    }
  }, [cart, firebaseUser]);

  useEffect(() => {
    if (!firebaseUser) {
      window.localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(wishlist));
    }
  }, [wishlist, firebaseUser]);

  // Browser history navigation
  useEffect(() => {
    const onPopState = () => {
      const next = parseRoute(window.location.pathname);
      setRoute(next);
      if (next.screen === 'home') {
        requestAnimationFrame(() => window.scrollTo(0, homeScrollYRef.current));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = useCallback(
    (next: RouteState) => {
      if (route.screen === 'home' && next.screen !== 'home') {
        homeScrollYRef.current = window.scrollY;
      }
      const nextPath = routeToPath(next);
      if (window.location.pathname !== nextPath) {
        window.history.pushState({}, '', nextPath);
      }
      setRoute(next);
      if (next.screen === 'home') {
        requestAnimationFrame(() => window.scrollTo(0, homeScrollYRef.current));
      } else {
        window.scrollTo(0, 0);
      }
    },
    [route.screen]
  );

  // Initial catalog fetch
  const loadCatalog = useCallback(async () => {
    try {
      setCatalogLoading(true);
      const data = await fetchCatalog();
      setProducts(data.products);
      setDeliveryPolicy(data.deliveryPolicy);
      setReviewAggregates(data.reviewAggregates || {});
      setCatalogError('');
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Unable to load storefront catalog.');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  // Sync Firebase user & merge guest bag/wishlist into backend SQLite
  const performAccountSync = useCallback(async (user: User | null) => {
    if (!user) {
      setProfile(null);
      setSavedAddresses([]);
      setOrders([]);
      return;
    }
    try {
      const guestCart = loadStoredJson<CartLineInput[]>(GUEST_CART_KEY, []);
      const guestWishlist = loadStoredJson<string[]>(GUEST_WISHLIST_KEY, []);
      const synced = await syncAccount({ guestCart, guestWishlist });
      setProfile(synced.profile);
      setCart(synced.cart);
      setWishlist(synced.wishlist);
      setSavedAddresses(synced.addresses);
      setOrders(synced.orders);
      if (
        synced.profile.themePreference === 'light' ||
        synced.profile.themePreference === 'dark' ||
        synced.profile.themePreference === 'system'
      ) {
        setTheme(synced.profile.themePreference);
      }
      window.localStorage.removeItem(GUEST_CART_KEY);
      window.localStorage.removeItem(GUEST_WISHLIST_KEY);
    } catch {
      // Keep local items intact if backend sync fails transiently
    }
  }, []);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    initFirebaseAuth().then((auth) => {
      if (!auth) {
        setAuthConfigured(false);
        return;
      }
      setAuthConfigured(true);
      unsubscribe = onIdTokenChanged(auth, (user) => {
        setFirebaseUser(user);
        performAccountSync(user);
      });
    });
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [performAccountSync]);

  const productsById = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const bagCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  function showToast(msg: string) {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage((cur) => (cur === msg ? '' : cur)), 2400);
  }

  async function handleAddToBag(productId: string, addQty = 1) {
    const product = productsById.get(productId);
    if (!product || !product.available) return;

    const existing = cart.find((c) => c.productId === productId)?.quantity || 0;
    const nextQty = Math.min(product.stock, 50, existing + addQty);

    const optimistic = existing
      ? cart.map((c) => (c.productId === productId ? { ...c, quantity: nextQty } : c))
      : [...cart, { productId, quantity: nextQty }];
    setCart(optimistic);
    showToast(`${product.name} added to bag`);

    if (firebaseUser) {
      try {
        const res = await setServerCartItem(productId, nextQty);
        setCart(res.cart);
      } catch {
        // Keep optimistic UI or revert on failure
      }
    }
  }

  async function handleUpdateCartQuantity(productId: string, nextQty: number) {
    const updated =
      nextQty <= 0
        ? cart.filter((c) => c.productId !== productId)
        : cart.map((c) => (c.productId === productId ? { ...c, quantity: nextQty } : c));
    setCart(updated);

    if (firebaseUser) {
      try {
        const res = await setServerCartItem(productId, nextQty);
        setCart(res.cart);
      } catch {
        // ignore transient error
      }
    }
  }

  async function handleToggleWishlist(productId: string) {
    const exists = wishlist.includes(productId);
    setWishlist((prev) => (exists ? prev.filter((id) => id !== productId) : [productId, ...prev]));

    if (firebaseUser) {
      try {
        const res = await toggleServerWishlist(productId);
        setWishlist(res.wishlist);
      } catch {
        // ignore
      }
    }
  }

  function handleContinueToCheckout() {
    setBagOpen(false);
    setCheckoutMode('bag');
    setBuyNowItems([]);
    if (!firebaseUser) {
      setLoginReason('Sign in with your Gmail and mobile number to complete checkout. Your bag is saved.');
      setPendingPostLoginRoute({ screen: 'orders' });
      navigateTo({ screen: 'login' });
      return;
    }
    navigateTo({ screen: 'orders' });
  }

  function handleBuyNow(productId: string, quantity: number) {
    setCheckoutMode('buy_now');
    setBuyNowItems([{ productId, quantity }]);
    if (!firebaseUser) {
      setLoginReason('Sign in to complete your Buy Now checkout. Existing bag items stay untouched.');
      setPendingPostLoginRoute({ screen: 'orders' });
      navigateTo({ screen: 'login' });
      return;
    }
    navigateTo({ screen: 'orders' });
  }

  function handleChangeTheme(next: ThemePreference) {
    setTheme(next);
    if (firebaseUser) {
      updateProfile({ themePreference: next })
        .then((res) => setProfile(res.profile))
        .catch(() => {});
    }
  }

  const activeCheckoutItems =
    checkoutMode === 'buy_now' ? buyNowItems : checkoutMode === 'bag' ? cart : [];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8FC] dark:bg-[#120D1A] text-[#191124] dark:text-[#F5EFFB]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 h-14 md:h-16 border-b border-[#EAE3F3] dark:border-[#2F2442] bg-[#FAF8FC]/92 dark:bg-[#120D1A]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigateTo({ screen: 'home' })}
            aria-label="SHOPORA Home"
            className="min-h-[44px] flex items-center cursor-pointer"
          >
            <ShoporaLogo size="md" />
          </button>

          {/* Desktop Center Nav */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-1.5">
            {(
              [
                { screen: 'home', label: 'Storefront' },
                { screen: 'orders', label: 'My Orders' },
                { screen: 'profile', label: 'Profile' }
              ] as const
            ).map((item) => {
              const active =
                route.screen === item.screen ||
                (item.screen === 'home' && route.screen === 'product');
              return (
                <button
                  key={item.screen}
                  type="button"
                  onClick={() => navigateTo({ screen: item.screen })}
                  className={`min-h-[40px] px-4 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F2ECF9] dark:bg-[#2A1F3E] text-[#4C2978] dark:text-[#F5EFFB]'
                      : 'text-[#5D4F6E] dark:text-[#B6A8CA] hover:bg-[#F2ECF9]/60 dark:hover:bg-[#261D36]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Account & Bag Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (firebaseUser) {
                  navigateTo({ screen: 'profile' });
                } else {
                  setLoginReason('');
                  setPendingPostLoginRoute({ screen: 'home' });
                  navigateTo({ screen: 'login' });
                }
              }}
              className="min-h-[44px] px-3 rounded-xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF] dark:bg-[#1C1428] text-xs font-semibold text-[#191124] dark:text-[#F5EFFB] inline-flex items-center gap-1.5 hover:border-[#C5B3DF] dark:hover:border-[#4F3B6E] transition-colors cursor-pointer"
            >
              <UserIcon className="w-4 h-4 text-[#6B3FA0] dark:text-[#A77BE8]" />
              <span className="max-w-[96px] truncate">
                {firebaseUser
                  ? profile?.displayName && profile.displayName !== 'SHOPORA Shopper'
                    ? profile.displayName
                    : 'Account'
                  : 'Sign in'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setBagOpen(true)}
              aria-label={`Open shopping bag (${bagCount} items)`}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#6B3FA0] hover:bg-[#59308A] dark:bg-[#A77BE8] dark:hover:bg-[#9362DC] text-white dark:text-[#120D1A] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="tabular-nums">Bag ({bagCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-24 md:pb-12">
        {route.screen === 'home' && (
          <>
            {catalogLoading && products.length === 0 ? (
              <div className="py-16 text-center text-sm text-[#5D4F6E] dark:text-[#B6A8CA]">
                Loading SHOPORA catalog...
              </div>
            ) : catalogError && products.length === 0 ? (
              <div className="rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF] dark:bg-[#1C1428] p-8 text-center space-y-3">
                <p className="text-sm text-red-600 dark:text-red-400">{catalogError}</p>
                <button
                  type="button"
                  onClick={loadCatalog}
                  className="min-h-[44px] px-5 rounded-xl bg-[#6B3FA0] text-white text-sm font-semibold"
                >
                  Retry
                </button>
              </div>
            ) : (
              <HomeView
                products={products}
                reviewAggregates={reviewAggregates}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                selectedDepartment={selectedDepartment}
                onSelectDepartment={setSelectedDepartment}
                wishlist={wishlist}
                onToggleWishlist={handleToggleWishlist}
                onAddToBag={(id) => handleAddToBag(id, 1)}
                onOpenProduct={(id) => navigateTo({ screen: 'product', productId: id })}
                onClearFilters={() => {
                  setSearchQuery('');
                  setSelectedDepartment('All');
                }}
              />
            )}
          </>
        )}

        {route.screen === 'product' && (
          <ProductDetailView
            productId={route.productId}
            initialProduct={productsById.get(route.productId) || null}
            wishlist={wishlist}
            isSignedIn={Boolean(firebaseUser)}
            defaultDisplayName={profile?.displayName}
            onBack={() => {
              if (window.history.length > 1) {
                window.history.back();
              } else {
                navigateTo({ screen: 'home' });
              }
            }}
            onToggleWishlist={handleToggleWishlist}
            onAddToBag={handleAddToBag}
            onBuyNow={handleBuyNow}
            onReviewsUpdated={(pid, summary: ProductReviewSummary) => {
              setReviewAggregates((prev) => ({
                ...prev,
                [pid]: {
                  reviewCount: summary.reviewCount,
                  averageRating: summary.averageRating
                }
              }));
            }}
          />
        )}

        {route.screen === 'orders' && (
          <OrdersCheckoutView
            isSignedIn={Boolean(firebaseUser)}
            profile={profile}
            checkoutMode={checkoutMode}
            checkoutItems={activeCheckoutItems}
            productsById={productsById}
            savedAddresses={savedAddresses}
            orders={orders}
            onGoToLogin={(reason) => {
              setLoginReason(reason || '');
              setPendingPostLoginRoute({ screen: 'orders' });
              navigateTo({ screen: 'login' });
            }}
            onGoToProfile={() => navigateTo({ screen: 'profile' })}
            onCancelCheckout={() => {
              setCheckoutMode('none');
              setBuyNowItems([]);
            }}
            onOrderPlaced={(receipt, updatedBag) => {
              setOrders((prev) => [receipt, ...prev.filter((o) => o.orderId !== receipt.orderId)]);
              setCart(updatedBag);
              setCheckoutMode('none');
              setBuyNowItems([]);
              loadCatalog();
            }}
            onAddressesUpdated={setSavedAddresses}
          />
        )}

        {route.screen === 'profile' && (
          <ProfileView
            firebaseUser={firebaseUser}
            profile={profile}
            theme={theme}
            onChangeTheme={handleChangeTheme}
            savedAddresses={savedAddresses}
            wishlist={wishlist}
            productsById={productsById}
            onGoToLogin={(reason) => {
              setLoginReason(reason || '');
              setPendingPostLoginRoute({ screen: 'profile' });
              navigateTo({ screen: 'login' });
            }}
            onGoToOrders={() => navigateTo({ screen: 'orders' })}
            onOpenProduct={(id) => navigateTo({ screen: 'product', productId: id })}
            onToggleWishlist={handleToggleWishlist}
            onProfileUpdated={setProfile}
            onAddressesUpdated={setSavedAddresses}
            onUserReloaded={async () => {
              if (firebaseUser) {
                await firebaseUser.reload();
                await performAccountSync(firebaseUser);
              }
            }}
          />
        )}

        {route.screen === 'login' && (
          <LoginView
            firebaseUser={firebaseUser}
            authConfigured={authConfigured}
            reasonMessage={loginReason}
            onSuccess={() => {
              const target = pendingPostLoginRoute || { screen: 'home' };
              setPendingPostLoginRoute(null);
              setLoginReason('');
              navigateTo(target);
            }}
            onUserUpdated={async () => {
              const auth = await initFirebaseAuth();
              if (auth?.currentUser) {
                setFirebaseUser(auth.currentUser);
                await performAccountSync(auth.currentUser);
              }
            }}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 border-t border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF]/95 dark:bg-[#1C1428]/95 backdrop-blur-md grid grid-cols-3 items-center"
      >
        {(
          [
            { screen: 'home', label: 'Home', icon: Home },
            { screen: 'orders', label: 'My Orders', icon: Package },
            { screen: 'profile', label: 'Profile', icon: UserIcon }
          ] as const
        ).map(({ screen, label, icon: Icon }) => {
          const active =
            route.screen === screen || (screen === 'home' && route.screen === 'product');
          return (
            <button
              key={screen}
              type="button"
              onClick={() => navigateTo({ screen })}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                active
                  ? 'text-[#6B3FA0] dark:text-[#A77BE8]'
                  : 'text-[#5D4F6E] dark:text-[#B6A8CA]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-semibold tracking-tight">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bag Drawer / Sheet */}
      <BagDrawer
        open={bagOpen}
        onClose={() => setBagOpen(false)}
        cart={cart}
        productsById={productsById}
        deliveryPolicy={deliveryPolicy}
        onUpdateQuantity={handleUpdateCartQuantity}
        onOpenProduct={(id) => navigateTo({ screen: 'product', productId: id })}
        onCheckout={handleContinueToCheckout}
      />

      {/* Lightweight Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-40 px-4 py-2.5 rounded-xl bg-[#191124] dark:bg-[#F5EFFB] text-white dark:text-[#120D1A] text-xs font-semibold shadow-lg pointer-events-none"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
