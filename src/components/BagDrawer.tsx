import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { apiUrl } from '../lib/api-url';
import {
  formatInrFromPaise,
  type CartLineInput,
  type CatalogProduct,
  type DeliveryPolicy
} from '../types';

interface BagDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartLineInput[];
  productsById: Map<string, CatalogProduct>;
  deliveryPolicy: DeliveryPolicy;
  onUpdateQuantity: (productId: string, nextQty: number) => void;
  onOpenProduct: (productId: string) => void;
  onCheckout: () => void;
}

export function BagDrawer({
  open,
  onClose,
  cart,
  productsById,
  deliveryPolicy,
  onUpdateQuantity,
  onOpenProduct,
  onCheckout
}: BagDrawerProps) {
  if (!open) return null;

  const lines = cart
    .map((line) => {
      const product = productsById.get(line.productId);
      if (!product) return null;
      return { product, quantity: line.quantity };
    })
    .filter((item): item is { product: CatalogProduct; quantity: number } => item !== null);

  const subtotalPaise = lines.reduce(
    (sum, item) => sum + item.product.pricePaise * item.quantity,
    0
  );
  const totalCount = lines.reduce((sum, item) => sum + item.quantity, 0);
  const thresholdPaise = deliveryPolicy.freeThresholdPaise || 99900;
  const remainingForFree = Math.max(0, thresholdPaise - subtotalPaise);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-md bg-[#FFFFFF] dark:bg-[#1C1428] border-t md:border-t-0 md:border-l border-[#EAE3F3] dark:border-[#2F2442] rounded-t-3xl md:rounded-none max-h-[88vh] md:max-h-screen md:h-full flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="md:hidden w-10 h-1.5 rounded-full bg-[#D8CEE8] dark:bg-[#3A2D50] mx-auto mt-3" />

        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EAE3F3] dark:border-[#2F2442]">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#6B3FA0] dark:text-[#A77BE8]" />
            <h2 className="text-lg font-semibold text-[#191124] dark:text-[#F5EFFB]">
              Your Bag {totalCount > 0 ? `(${totalCount})` : ''}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#5D4F6E] dark:text-[#B6A8CA] hover:bg-[#F2ECF9] dark:hover:bg-[#261D36] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {lines.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#F2ECF9] dark:bg-[#261D36] mx-auto flex items-center justify-center">
                <ShoppingBag className="w-5 h-5 text-[#6B3FA0] dark:text-[#A77BE8]" />
              </div>
              <p className="text-base font-medium text-[#191124] dark:text-[#F5EFFB]">
                Your bag is empty
              </p>
              <p className="text-sm text-[#5D4F6E] dark:text-[#B6A8CA] max-w-xs mx-auto">
                Add electronics, sneakers, bags, or home essentials to start a simulated checkout.
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-2xl bg-[#F2ECF9] dark:bg-[#261D36] px-4 py-3 text-xs text-[#191124] dark:text-[#F5EFFB]">
                {remainingForFree === 0 ? (
                  <span>
                    Unlocked <span className="font-semibold">free simulated delivery</span> on orders{' '}
                    {formatInrFromPaise(thresholdPaise)} and above.
                  </span>
                ) : (
                  <span>
                    Add <span className="font-semibold tabular-nums">{formatInrFromPaise(remainingForFree)}</span>{' '}
                    more for free delivery ({formatInrFromPaise(deliveryPolicy.feeBelowThresholdPaise)} below{' '}
                    {formatInrFromPaise(thresholdPaise)}).
                  </span>
                )}
              </div>

              {lines.map(({ product, quantity }) => (
                <div
                  key={product.id}
                  className="flex gap-3.5 p-3 rounded-2xl border border-[#EAE3F3] dark:border-[#2F2442] bg-[#FAF8FC] dark:bg-[#150F20]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenProduct(product.id);
                    }}
                    className="w-20 h-20 rounded-xl bg-white dark:bg-[#221931] border border-[#EAE3F3] dark:border-[#2F2442] shrink-0 overflow-hidden p-1.5"
                  >
                    <img
                      src={apiUrl(product.cachedImagePath)}
                      alt={product.name}
                      className="w-full h-full object-contain"
                    />
                  </button>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenProduct(product.id);
                          }}
                          className="text-left text-sm font-semibold text-[#191124] dark:text-[#F5EFFB] line-clamp-2 hover:text-[#6B3FA0] dark:hover:text-[#A77BE8]"
                        >
                          {product.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, 0)}
                          aria-label={`Remove ${product.name}`}
                          className="min-h-[36px] min-w-[36px] -mt-1 -mr-1 flex items-center justify-center rounded-lg text-[#5D4F6E] dark:text-[#B6A8CA] hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-[#5D4F6E] dark:text-[#B6A8CA] truncate mt-0.5">
                        {product.variant}
                      </p>
                    </div>

                    <div className="flex items-center justify-between mt-2.5">
                      <span className="text-sm font-semibold tabular-nums text-[#191124] dark:text-[#F5EFFB]">
                        {formatInrFromPaise(product.pricePaise * quantity)}
                        <span className="text-xs font-normal text-[#5D4F6E] dark:text-[#B6A8CA] ml-1">
                          ({formatInrFromPaise(product.pricePaise)} ea)
                        </span>
                      </span>

                      <div className="inline-flex items-center rounded-xl border border-[#EAE3F3] dark:border-[#2F2442] bg-white dark:bg-[#1C1428]">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, quantity - 1)}
                          aria-label={`Decrease ${product.name} quantity`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#191124] dark:text-[#F5EFFB] hover:bg-[#F2ECF9] dark:hover:bg-[#261D36] rounded-l-xl"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-semibold tabular-nums text-[#191124] dark:text-[#F5EFFB]">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQuantity(product.id, Math.min(product.stock, quantity + 1))
                          }
                          disabled={quantity >= product.stock}
                          aria-label={`Increase ${product.name} quantity`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#191124] dark:text-[#F5EFFB] hover:bg-[#F2ECF9] dark:hover:bg-[#261D36] rounded-r-xl disabled:opacity-40"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>

        {lines.length > 0 && (
          <div className="p-5 border-t border-[#EAE3F3] dark:border-[#2F2442] bg-[#FAF8FC] dark:bg-[#150F20] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#5D4F6E] dark:text-[#B6A8CA]">Subtotal</span>
              <span className="text-lg font-bold tabular-nums text-[#191124] dark:text-[#F5EFFB]">
                {formatInrFromPaise(subtotalPaise)}
              </span>
            </div>
            <button
              type="button"
              onClick={onCheckout}
              className="w-full min-h-[48px] rounded-xl bg-[#6B3FA0] hover:bg-[#59308A] dark:bg-[#A77BE8] dark:hover:bg-[#9362DC] text-white dark:text-[#120D1A] font-semibold text-sm transition-colors cursor-pointer"
            >
              Continue to checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
