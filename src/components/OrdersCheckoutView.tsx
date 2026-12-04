import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lock,
  MapPin,
  PackageCheck,
  ShieldAlert
} from 'lucide-react';
import {
  placeOrder as placeOrderApi,
  quoteOrder as quoteOrderApi,
  saveServerAddress
} from '../lib/api';
import { apiUrl } from '../lib/api-url';
import {
  formatInrFromPaise,
  isGmailAddressClient,
  type CartLineInput,
  type CatalogProduct,
  type DeliveryAddressInput,
  type OrderQuote,
  type OrderReceipt,
  type SavedDeliveryAddress,
  type UserProfileRecord
} from '../types';

interface OrdersCheckoutViewProps {
  isSignedIn: boolean;
  profile: UserProfileRecord | null;
  checkoutMode: 'none' | 'bag' | 'buy_now';
  checkoutItems: CartLineInput[];
  productsById: Map<string, CatalogProduct>;
  savedAddresses: SavedDeliveryAddress[];
  orders: OrderReceipt[];
  onGoToLogin: (reason?: string) => void;
  onGoToProfile: () => void;
  onCancelCheckout: () => void;
  onOrderPlaced: (receipt: OrderReceipt, updatedBag: CartLineInput[]) => void;
  onAddressesUpdated: (addresses: SavedDeliveryAddress[]) => void;
}

const EMPTY_ADDRESS: DeliveryAddressInput = {
  recipientName: '',
  houseFlat: '',
  street: '',
  locality: '',
  city: '',
  state: '',
  pinCode: ''
};

export function OrdersCheckoutView({
  isSignedIn,
  profile,
  checkoutMode,
  checkoutItems,
  productsById,
  savedAddresses,
  orders,
  onGoToLogin,
  onGoToProfile,
  onCancelCheckout,
  onOrderPlaced,
  onAddressesUpdated
}: OrdersCheckoutViewProps) {
  const [address, setAddress] = useState<DeliveryAddressInput>(EMPTY_ADDRESS);
  const [saveAddressChecked, setSaveAddressChecked] = useState(true);
  const [confirmedQuote, setConfirmedQuote] = useState<OrderQuote | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [quoting, setQuoting] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [justPlacedOrderId, setJustPlacedOrderId] = useState('');
  const [expandedOrderIds, setExpandedOrderIds] = useState<Record<string, boolean>>({});

  // Pre-fill default saved address when checkout opens cleanly
  useEffect(() => {
    if (checkoutMode === 'none') return;
    setConfirmedQuote(null);
    setCheckoutError('');
    setIdempotencyKey('');

    if (savedAddresses.length > 0 && !address.recipientName) {
      const def = savedAddresses.find((a) => a.isDefault) || savedAddresses[0];
      setAddress({
        id: def.id,
        recipientName: def.recipientName,
        houseFlat: def.houseFlat,
        street: def.street,
        locality: def.locality,
        city: def.city,
        state: def.state,
        pinCode: def.pinCode
      });
    } else if (profile?.displayName && !address.recipientName) {
      setAddress((prev) => ({
        ...prev,
        recipientName: profile.displayName === 'SHOPORA Shopper' ? '' : profile.displayName
      }));
    }
  }, [checkoutMode, savedAddresses, profile?.displayName]);

  // Any edit to address invalidates confirmed quote immediately
  function handleAddressFieldChange<K extends keyof DeliveryAddressInput>(
    field: K,
    value: DeliveryAddressInput[K]
  ) {
    setConfirmedQuote(null);
    setIdempotencyKey('');
    setCheckoutError('');
    setAddress((prev) => ({
      ...prev,
      id: undefined,
      [field]: value
    }));
  }

  function handleSelectSavedAddress(saved: SavedDeliveryAddress) {
    setConfirmedQuote(null);
    setIdempotencyKey('');
    setCheckoutError('');
    setAddress({
      id: saved.id,
      recipientName: saved.recipientName,
      houseFlat: saved.houseFlat,
      street: saved.street,
      locality: saved.locality,
      city: saved.city,
      state: saved.state,
      pinCode: saved.pinCode
    });
  }

  const identityReady = Boolean(
    profile &&
      profile.emailVerified &&
      isGmailAddressClient(profile.email) &&
      profile.phoneNumber
  );

  async function handleConfirmAddress(e: FormEvent) {
    e.preventDefault();
    setCheckoutError('');
    setQuoting(true);
    try {
      const quoteRes = await quoteOrderApi({
        items: checkoutItems,
        address
      });

      if (saveAddressChecked && !address.id) {
        try {
          const saved = await saveServerAddress({
            ...address,
            isDefault: savedAddresses.length === 0
          });
          onAddressesUpdated(saved.addresses);
        } catch {
          // Non-blocking save
        }
      }

      setConfirmedQuote(quoteRes.quote);
      setIdempotencyKey(`shp_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);
    } catch (err) {
      setConfirmedQuote(null);
      setCheckoutError(err instanceof Error ? err.message : 'Unable to validate delivery address.');
    } finally {
      setQuoting(false);
    }
  }

  async function handlePlaceOrder() {
    if (!confirmedQuote || !idempotencyKey || placing) return;
    setCheckoutError('');
    setPlacing(true);
    try {
      const res = await placeOrderApi({
        idempotencyKey,
        expectedQuoteHash: confirmedQuote.quoteHash,
        items: checkoutItems,
        address: confirmedQuote.address,
        mode: checkoutMode === 'buy_now' ? 'buy_now' : 'bag'
      });
      setJustPlacedOrderId(res.receipt.orderId);
      setExpandedOrderIds((prev) => ({ ...prev, [res.receipt.orderId]: true }));
      setConfirmedQuote(null);
      setIdempotencyKey('');
      onOrderPlaced(res.receipt, res.cart);
    } catch (err: unknown) {
      const updated = (err as { updatedQuote?: OrderQuote })?.updatedQuote;
      if (updated) {
        setConfirmedQuote(updated);
      }
      setCheckoutError(err instanceof Error ? err.message : 'Unable to place simulated order.');
    } finally {
      setPlacing(false);
    }
  }

  if (!isSignedIn) {
    return (
      <div className="max-w-lg mx-auto py-8">
        <div className="rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF] dark:bg-[#1C1428] p-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#F2ECF9] dark:bg-[#261D36] mx-auto flex items-center justify-center">
            <Lock className="w-5 h-5 text-[#6B3FA0] dark:text-[#A77BE8]" />
          </div>
          <h1 className="text-xl font-bold text-[#191124] dark:text-[#F5EFFB]">
            Sign in to view orders & checkout
          </h1>
          <p className="text-sm text-[#5D4F6E] dark:text-[#B6A8CA]">
            Any items currently in your bag stay preserved while you sign in.
          </p>
          <button
            type="button"
            onClick={() => onGoToLogin('Sign in to continue to your orders and checkout.')}
            className="min-h-[48px] px-6 rounded-xl bg-[#6B3FA0] hover:bg-[#59308A] dark:bg-[#A77BE8] dark:hover:bg-[#9362DC] text-white dark:text-[#120D1A] text-sm font-semibold cursor-pointer"
          >
            Sign in
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[#191124] dark:text-[#F5EFFB]">
          My Orders
        </h1>
        {checkoutMode !== 'none' && (
          <button
            type="button"
            onClick={onCancelCheckout}
            className="min-h-[40px] px-3.5 rounded-xl border border-[#EAE3F3] dark:border-[#2F2442] text-xs font-semibold text-[#5D4F6E] dark:text-[#B6A8CA] cursor-pointer"
          >
            Close checkout
          </button>
        )}
      </div>

      {justPlacedOrderId && (
        <div className="rounded-2xl border border-emerald-300 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/30 p-4 flex items-center gap-3 text-sm text-emerald-900 dark:text-emerald-200">
          <PackageCheck className="w-5 h-5 shrink-0" />
          <div>
            <p className="font-semibold">
              Order {justPlacedOrderId} confirmed (Simulated checkout)
            </p>
            <p className="text-xs opacity-85">
              Your receipt is saved permanently below. No real payment was collected.
            </p>
          </div>
        </div>
      )}

      {/* Inline Address-First Checkout Flow */}
      {checkoutMode !== 'none' && checkoutItems.length > 0 && (
        <section
          aria-label="Simulated checkout"
          className="rounded-2xl border border-[#D8CEE8] dark:border-[#3A2D50] bg-[#FFFFFF] dark:bg-[#1C1428] p-5 md:p-6 space-y-5 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE3F3] dark:border-[#2F2442] pb-3.5">
            <div>
              <h2 className="text-lg font-semibold text-[#191124] dark:text-[#F5EFFB]">
                {checkoutMode === 'buy_now' ? 'Express Buy Now Checkout' : 'Bag Checkout'}
              </h2>
              <p className="text-xs text-[#5D4F6E] dark:text-[#B6A8CA]">
                {checkoutMode === 'buy_now'
                  ? 'Placing order for this selection only. Unrelated items remain in your bag.'
                  : 'Confirm your Indian delivery address to calculate final INR order total.'}
              </p>
            </div>
          </div>

          {/* Items Preview */}
          <div className="space-y-2">
            {checkoutItems.map((line) => {
              const prod = productsById.get(line.productId);
              if (!prod) return null;
              return (
                <div
                  key={line.productId}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF8FC] dark:bg-[#150F20] border border-[#EAE3F3] dark:border-[#2F2442] p-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={apiUrl(prod.cachedImagePath)}
                      alt=""
                      className="w-12 h-12 rounded-lg object-contain bg-white dark:bg-[#221931] p-1 border border-[#EAE3F3] dark:border-[#2F2442] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#191124] dark:text-[#F5EFFB] truncate">
                        {prod.name}
                      </p>
                      <p className="text-xs text-[#5D4F6E] dark:text-[#B6A8CA]">
                        Qty {line.quantity} × {formatInrFromPaise(prod.pricePaise)}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-[#191124] dark:text-[#F5EFFB] shrink-0">
                    {formatInrFromPaise(prod.pricePaise * line.quantity)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Identity Verification Gate */}
          {!identityReady ? (
            <div className="rounded-2xl border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-5 h-5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs text-amber-900 dark:text-amber-200">
                  <p className="font-semibold text-sm">
                    Complete account verification before checkout
                  </p>
                  <p>
                    Both a verified <span className="font-semibold">@gmail.com</span> address and an OTP-verified mobile number must be attached to this account before placing orders.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onGoToLogin('Verify both @gmail.com and your +91 mobile OTP to finish checkout.')
                  }
                  className="min-h-[42px] px-4 rounded-xl bg-[#6B3FA0] dark:bg-[#A77BE8] text-white dark:text-[#120D1A] text-xs font-semibold cursor-pointer"
                >
                  Verify Gmail / Mobile
                </button>
                <button
                  type="button"
                  onClick={onGoToProfile}
                  className="min-h-[42px] px-4 rounded-xl border border-amber-400 dark:border-amber-700 text-xs font-semibold text-amber-900 dark:text-amber-200 cursor-pointer"
                >
                  Manage in Profile
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Saved Address Selector */}
              {savedAddresses.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5D4F6E] dark:text-[#B6A8CA]">
                    Saved Indian addresses
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {savedAddresses.map((saved) => {
                      const active = address.id === saved.id;
                      return (
                        <button
                          key={saved.id}
                          type="button"
                          onClick={() => handleSelectSavedAddress(saved)}
                          className={`text-left p-3 rounded-xl border text-xs transition-colors cursor-pointer ${
                            active
                              ? 'border-[#6B3FA0] dark:border-[#A77BE8] bg-[#F2ECF9] dark:bg-[#2A1F3E]'
                              : 'border-[#EAE3F3] dark:border-[#2F2442] bg-[#FAF8FC] dark:bg-[#150F20]'
                          }`}
                        >
                          <p className="font-semibold text-[#191124] dark:text-[#F5EFFB]">
                            {saved.recipientName}
                          </p>
                          <p className="text-[#5D4F6E] dark:text-[#B6A8CA] line-clamp-2 mt-0.5">
                            {saved.houseFlat}, {saved.street}, {saved.locality}, {saved.city},{' '}
                            {saved.state} — {saved.pinCode}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Address Form */}
              <form onSubmit={handleConfirmAddress} className="space-y-3">
                <div className="flex items-center justify-between text-xs text-[#5D4F6E] dark:text-[#B6A8CA]">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <MapPin className="w-3.5 h-3.5 text-[#6B3FA0] dark:text-[#A77BE8]" />
                    Delivery address
                  </span>
                  <span>
                    Contact: <span className="font-semibold text-[#191124] dark:text-[#F5EFFB]">{profile?.maskedPhone || profile?.phoneNumber}</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#5D4F6E] dark:text-[#B6A8CA]">
                      Recipient name
                    </span>
                    <input
                      type="text"
                      required
                      value={address.recipientName}
                      onChange={(e) => handleAddressFieldChange('recipientName', e.target.value)}
                      placeholder="Full name"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF8FC] dark:bg-[#150F20] border border-[#EAE3F3] dark:border-[#2F2442] text-sm text-[#191124] dark:text-[#F5EFFB]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#5D4F6E] dark:text-[#B6A8CA]">
                      House / flat / building
                    </span>
                    <input
                      type="text"
                      required
                      value={address.houseFlat}
                      onChange={(e) => handleAddressFieldChange('houseFlat', e.target.value)}
                      placeholder="Flat 402, Sapphire Heights"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF8FC] dark:bg-[#150F20] border border-[#EAE3F3] dark:border-[#2F2442] text-sm text-[#191124] dark:text-[#F5EFFB]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#5D4F6E] dark:text-[#B6A8CA]">
                      Street / road
                    </span>
                    <input
                      type="text"
                      required
                      value={address.street}
                      onChange={(e) => handleAddressFieldChange('street', e.target.value)}
                      placeholder="100 Feet Road"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF8FC] dark:bg-[#150F20] border border-[#EAE3F3] dark:border-[#2F2442] text-sm text-[#191124] dark:text-[#F5EFFB]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#5D4F6E] dark:text-[#B6A8CA]">
                      Locality / area
                    </span>
                    <input
                      type="text"
                      required
                      value={address.locality}
                      onChange={(e) => handleAddressFieldChange('locality', e.target.value)}
                      placeholder="Indiranagar"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF8FC] dark:bg-[#150F20] border border-[#EAE3F3] dark:border-[#2F2442] text-sm text-[#191124] dark:text-[#F5EFFB]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#5D4F6E] dark:text-[#B6A8CA]">
                      City
                    </span>
                    <input
                      type="text"
                      required
                      value={address.city}
                      onChange={(e) => handleAddressFieldChange('city', e.target.value)}
                      placeholder="Bengaluru"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF8FC] dark:bg-[#150F20] border border-[#EAE3F3] dark:border-[#2F2442] text-sm text-[#191124] dark:text-[#F5EFFB]"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[#5D4F6E] dark:text-[#B6A8CA]">
                        State
                      </span>
                      <input
                        type="text"
                        required
                        value={address.state}
                        onChange={(e) => handleAddressFieldChange('state', e.target.value)}
                        placeholder="Karnataka"
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF8FC] dark:bg-[#150F20] border border-[#EAE3F3] dark:border-[#2F2442] text-sm text-[#191124] dark:text-[#F5EFFB]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[#5D4F6E] dark:text-[#B6A8CA]">
                        6-digit PIN code
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={address.pinCode}
                        onChange={(e) =>
                          handleAddressFieldChange('pinCode', e.target.value.replace(/\D/g, ''))
                        }
                        placeholder="560038"
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF8FC] dark:bg-[#150F20] border border-[#EAE3F3] dark:border-[#2F2442] text-sm tabular-nums text-[#191124] dark:text-[#F5EFFB]"
                      />
                    </label>
                  </div>
                </div>

                {!address.id && (
                  <label className="inline-flex items-center gap-2 text-xs text-[#5D4F6E] dark:text-[#B6A8CA] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveAddressChecked}
                      onChange={(e) => setSaveAddressChecked(e.target.checked)}
                      className="rounded accent-[#6B3FA0]"
                    />
                    <span>Save this address to my profile</span>
                  </label>
                )}

                {!confirmedQuote && (
                  <button
                    type="submit"
                    disabled={quoting}
                    className="w-full min-h-[48px] rounded-xl bg-[#F2ECF9] hover:bg-[#E5DAF3] dark:bg-[#2A1F3E] dark:hover:bg-[#372952] text-[#4C2978] dark:text-[#F5EFFB] font-semibold text-sm transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {quoting ? 'Calculating order total...' : 'Confirm this address'}
                  </button>
                )}
              </form>

              {checkoutError && (
                <div className="rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 p-3 text-xs text-red-700 dark:text-red-300">
                  {checkoutError}
                </div>
              )}

              {/* Server-Calculated Quote & Simulated Order Placement */}
              {confirmedQuote && (
                <div className="rounded-2xl border border-[#D8CEE8] dark:border-[#3A2D50] bg-[#FAF8FC] dark:bg-[#150F20] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Address confirmed for {confirmedQuote.address.pinCode}</span>
                  </div>

                  <div className="space-y-1.5 text-sm border-t border-[#EAE3F3] dark:border-[#2F2442] pt-3">
                    <div className="flex justify-between text-[#5D4F6E] dark:text-[#B6A8CA]">
                      <span>Items subtotal</span>
                      <span className="tabular-nums font-medium text-[#191124] dark:text-[#F5EFFB]">
                        {formatInrFromPaise(confirmedQuote.subtotalPaise)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#5D4F6E] dark:text-[#B6A8CA]">
                      <span>Delivery</span>
                      <span className="tabular-nums font-medium text-[#191124] dark:text-[#F5EFFB]">
                        {confirmedQuote.deliveryFeePaise === 0
                          ? 'Free'
                          : formatInrFromPaise(confirmedQuote.deliveryFeePaise)}
                      </span>
                    </div>
                    <div className="flex justify-between text-base font-bold text-[#191124] dark:text-[#F5EFFB] pt-1.5 border-t border-[#EAE3F3] dark:border-[#2F2442]">
                      <span>Total</span>
                      <span className="tabular-nums">
                        {formatInrFromPaise(confirmedQuote.totalPaise)}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-[#5D4F6E] dark:text-[#B6A8CA]">
                    Simulated checkout — no payment collected.
                  </p>

                  <button
                    type="button"
                    disabled={placing}
                    onClick={handlePlaceOrder}
                    className="w-full min-h-[48px] rounded-xl bg-[#6B3FA0] hover:bg-[#59308A] dark:bg-[#A77BE8] dark:hover:bg-[#9362DC] text-white dark:text-[#120D1A] font-semibold text-sm transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {placing
                      ? 'Placing order...'
                      : `Place order · ${formatInrFromPaise(confirmedQuote.totalPaise)}`}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Immutable Order Receipts */}
      <section aria-label="Order receipts" className="space-y-3">
        <h2 className="text-base font-semibold text-[#191124] dark:text-[#F5EFFB]">
          Order history
        </h2>

        {orders.length === 0 ? (
          <div className="rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF] dark:bg-[#1C1428] p-8 text-center text-sm text-[#5D4F6E] dark:text-[#B6A8CA]">
            No orders placed yet. Add items to your bag or tap Buy now on any product to try simulated checkout.
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => {
              const expanded = Boolean(expandedOrderIds[order.orderId]);
              return (
                <article
                  key={order.orderId}
                  className="rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FFFFFF] dark:bg-[#1C1428] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedOrderIds((prev) => ({
                        ...prev,
                        [order.orderId]: !expanded
                      }))
                    }
                    className="w-full p-4 md:p-5 text-left flex items-center justify-between gap-3 cursor-pointer hover:bg-[#FAF8FC] dark:hover:bg-[#221931] transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#6B3FA0] dark:text-[#A77BE8]">
                          {order.orderId}
                        </span>
                        <span className="text-xs text-[#5D4F6E] dark:text-[#B6A8CA]">
                          {new Date(order.createdAt).toLocaleString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                          })}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#191124] dark:text-[#F5EFFB]">
                        {order.status} · {order.items.length}{' '}
                        {order.items.length === 1 ? 'item' : 'items'}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-base font-bold tabular-nums text-[#191124] dark:text-[#F5EFFB]">
                        {formatInrFromPaise(order.totalPaise)}
                      </span>
                      {expanded ? (
                        <ChevronUp className="w-4 h-4 text-[#5D4F6E] dark:text-[#B6A8CA]" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#5D4F6E] dark:text-[#B6A8CA]" />
                      )}
                    </div>
                  </button>

                  {expanded && (
                    <div className="px-4 pb-4 md:px-5 md:pb-5 pt-2 border-t border-[#EAE3F3] dark:border-[#2F2442] space-y-4">
                      <div className="space-y-2">
                        {order.items.map((item) => (
                          <div
                            key={`${order.orderId}-${item.productId}`}
                            className="flex items-center justify-between gap-3 text-sm"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={apiUrl(item.cachedImagePath)}
                                alt=""
                                className="w-11 h-11 rounded-lg object-contain bg-[#FAF8FC] dark:bg-[#261D36] p-1 border border-[#EAE3F3] dark:border-[#2F2442] shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="font-medium text-[#191124] dark:text-[#F5EFFB] truncate">
                                  {item.name}
                                </p>
                                <p className="text-xs text-[#5D4F6E] dark:text-[#B6A8CA]">
                                  Qty {item.quantity} × {formatInrFromPaise(item.unitPricePaise)}
                                </p>
                              </div>
                            </div>
                            <span className="tabular-nums font-semibold text-[#191124] dark:text-[#F5EFFB] shrink-0">
                              {formatInrFromPaise(item.lineTotalPaise)}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#EAE3F3] dark:border-[#2F2442] text-xs">
                        <div className="space-y-0.5 text-[#5D4F6E] dark:text-[#B6A8CA]">
                          <p className="font-semibold text-[#191124] dark:text-[#F5EFFB]">
                            Delivered to {order.addressSnapshot.recipientName}
                          </p>
                          <p>
                            {order.addressSnapshot.houseFlat}, {order.addressSnapshot.street}
                          </p>
                          <p>
                            {order.addressSnapshot.locality}, {order.addressSnapshot.city},{' '}
                            {order.addressSnapshot.state} — {order.addressSnapshot.pinCode}
                          </p>
                          <p>Contact: {order.maskedPhone}</p>
                        </div>

                        <div className="space-y-1 sm:text-right text-[#5D4F6E] dark:text-[#B6A8CA]">
                          <p>Subtotal: {formatInrFromPaise(order.subtotalPaise)}</p>
                          <p>
                            Delivery:{' '}
                            {order.deliveryFeePaise === 0
                              ? 'Free'
                              : formatInrFromPaise(order.deliveryFeePaise)}
                          </p>
                          <p className="text-sm font-bold text-[#191124] dark:text-[#F5EFFB]">
                            Total paid (simulated): {formatInrFromPaise(order.totalPaise)}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
