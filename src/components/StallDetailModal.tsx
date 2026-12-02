import { useEffect, useState } from 'react';
import { Heart, MapPin, Minus, Plus, Star, Utensils, X } from 'lucide-react';
import { api } from '../lib/api';
import type { CartItem, MenuItem, Review, Stall } from '../types';

interface StallDetailModalProps {
  stallId: string | null;
  isFavourite: boolean;
  cart: CartItem[];
  onClose: () => void;
  onToggleFavourite: (stallId: string) => void;
  onAddToCart: (stall: Stall, item: MenuItem) => void;
  onUpdateCartQty: (menuItemId: string, delta: number) => void;
}

export function StallDetailModal({
  stallId,
  isFavourite,
  cart,
  onClose,
  onToggleFavourite,
  onAddToCart,
  onUpdateCartQty,
}: StallDetailModalProps) {
  const [stall, setStall] = useState<Stall | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!stallId) return;
    setLoading(true);
    setError('');
    api
      .getStallDetail(stallId)
      .then((res) => {
        setStall(res.stall);
        setMenuItems(res.menuItems);
        setReviews(res.reviews);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load stall.');
      })
      .finally(() => setLoading(false));
  }, [stallId]);

  if (!stallId) return null;

  const getItemQty = (menuItemId: string) =>
    cart.find((c) => c.menuItem.id === menuItemId)?.quantity ?? 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1E0F09]/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={stall?.name || 'Stall menu'}
    >
      <div className="w-full sm:max-w-3xl max-h-[92vh] overflow-y-auto bg-[#FFFBF5] text-[#2A160D] rounded-t-3xl sm:rounded-2xl border border-[#E5D1B8] shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 bg-[#FFFBF5]/95 backdrop-blur-md border-b border-[#E5D1B8]">
          <span className="text-sm font-semibold truncate pr-4">
            {stall ? stall.name : 'Loading stall...'}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            {stall && (
              <button
                type="button"
                onClick={() => onToggleFavourite(stall.id)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#FAF3E8] transition-colors"
                aria-label={isFavourite ? 'Remove from favourites' : 'Save to favourites'}
              >
                <Heart
                  className={`w-5 h-5 ${
                    isFavourite ? 'fill-[#EA580C] text-[#EA580C]' : 'text-[#4A2C1D]'
                  }`}
                />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#FAF3E8] text-[#4A2C1D]"
              aria-label="Close stall details"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {loading && (
          <div className="p-8 text-center text-sm text-[#7A5441]">
            Loading stall profile & menu...
          </div>
        )}

        {error && !loading && (
          <div className="p-6 m-5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
            {error}
          </div>
        )}

        {stall && !loading && (
          <div>
            {/* Cover Banner */}
            <div className="relative h-52 sm:h-64 bg-[#2A160D] overflow-hidden">
              {!failedImages[stall.id] && stall.coverImage ? (
                <img
                  src={stall.coverImage}
                  alt={stall.name}
                  referrerPolicy="no-referrer"
                  onError={() => setFailedImages((p) => ({ ...p, [stall.id]: true }))}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#3E2216] to-[#1E0F09] flex items-center justify-center text-[#FAF3E8]/60">
                  <Utensils className="w-10 h-10" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#1E0F09]/90 via-[#1E0F09]/35 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 text-[#FFFBF5]">
                <p className="text-xs text-[#F2E5D5] mb-1">
                  {stall.isDemo ? 'Demo Stall · ' : ''}
                  {stall.category} · {stall.city}, {stall.area}
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">{stall.name}</h2>
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-6">
              {/* Stall Summary Metadata (Unboxed, clean separators) */}
              <div className="space-y-2 pb-5 border-b border-[#E5D1B8]">
                <p className="text-sm text-[#4A2C1D] leading-relaxed">{stall.description}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#7A5441]">
                  <span className="inline-flex items-center gap-1 text-[#2A160D] font-medium">
                    <MapPin className="w-3.5 h-3.5 text-[#EA580C]" />
                    {stall.address}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{stall.prepTimeMins} min prep</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">PKR {stall.deliveryFeePkr} delivery</span>
                  <span aria-hidden="true">·</span>
                  <span>{stall.selfPickupEnabled ? 'Self-pickup available' : 'Delivery only'}</span>
                  <span aria-hidden="true">·</span>
                  <span className={stall.isOpen ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>
                    {stall.isOpen ? 'Open now' : 'Currently closed'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-[#4A2C1D] pt-1">
                  <Star className="w-3.5 h-3.5 text-[#EA580C]" />
                  {stall.averageRating !== null ? (
                    <span className="font-semibold tabular-nums">
                      {stall.averageRating.toFixed(1)} ({stall.reviewCount}{' '}
                      {stall.reviewCount === 1 ? 'review' : 'reviews'})
                    </span>
                  ) : (
                    <span>No customer reviews yet</span>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>One vendor per order</span>
                </div>
              </div>

              {/* Menu Items */}
              <section className="space-y-3">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-lg font-bold tracking-tight">Street Food Menu</h3>
                  <span className="text-xs text-[#7A5441] tabular-nums">
                    {menuItems.length} {menuItems.length === 1 ? 'dish' : 'dishes'}
                  </span>
                </div>

                {menuItems.length === 0 ? (
                  <p className="text-sm text-[#7A5441] py-6 text-center bg-[#FAF3E8] rounded-xl">
                    This stall has not added menu items yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E5D1B8] border border-[#E5D1B8] rounded-2xl bg-white overflow-hidden">
                    {menuItems.map((item) => {
                      const qty = getItemQty(item.id);
                      const disabled = !item.isAvailable || !stall.isOpen;
                      return (
                        <div
                          key={item.id}
                          className="p-4 flex items-center gap-3.5 sm:gap-4"
                        >
                          <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#FAF3E8] shrink-0">
                            {!failedImages[item.id] && item.imageUrl ? (
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setFailedImages((p) => ({ ...p, [item.id]: true }))
                                }
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[#7A5441]">
                                <Utensils className="w-5 h-5" />
                              </div>
                            )}
                          </div>

                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-[#7A5441] mb-0.5">
                              {item.spiceLevel} spice ·{' '}
                              <span className={item.isAvailable ? 'text-emerald-700' : 'text-red-700'}>
                                {item.isAvailable ? 'Available' : 'Sold out'}
                              </span>
                            </p>
                            <h4 className="font-semibold text-[#2A160D] text-sm sm:text-base leading-snug">
                              {item.name}
                            </h4>
                            <p className="text-xs text-[#4A2C1D] line-clamp-2 mt-0.5">
                              {item.description}
                            </p>
                            <p className="text-sm font-bold text-[#EA580C] tabular-nums mt-1.5">
                              PKR {item.pricePkr}
                            </p>
                          </div>

                          <div className="shrink-0">
                            {qty > 0 ? (
                              <div className="flex items-center border border-[#E5D1B8] rounded-xl bg-[#FAF3E8]">
                                <button
                                  type="button"
                                  onClick={() => onUpdateCartQty(item.id, -1)}
                                  className="min-h-[44px] min-w-[40px] flex items-center justify-center text-[#2A160D] hover:text-[#EA580C]"
                                  aria-label={`Decrease quantity of ${item.name}`}
                                >
                                  <Minus className="w-4 h-4" />
                                </button>
                                <span className="px-2 text-sm font-bold tabular-nums">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  disabled={disabled}
                                  onClick={() => onUpdateCartQty(item.id, 1)}
                                  className="min-h-[44px] min-w-[40px] flex items-center justify-center text-[#2A160D] hover:text-[#EA580C] disabled:opacity-40"
                                  aria-label={`Increase quantity of ${item.name}`}
                                >
                                  <Plus className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={disabled}
                                onClick={() => onAddToCart(stall, item)}
                                className="min-h-[44px] px-4 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold transition-colors disabled:bg-[#E5D1B8] disabled:text-[#7A5441] whitespace-nowrap"
                              >
                                {disabled ? 'Unavailable' : 'Add'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Real Customer Reviews */}
              <section className="space-y-3 pt-2 border-t border-[#E5D1B8]">
                <h3 className="text-base font-bold tracking-tight">Customer Reviews</h3>
                {reviews.length === 0 ? (
                  <p className="text-xs text-[#7A5441] py-3">
                    No verified order reviews yet. Reviews appear here after real orders are
                    delivered or picked up.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {reviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="p-3.5 rounded-xl bg-white border border-[#E5D1B8] space-y-1"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#2A160D]">
                            {rev.customerName}
                          </span>
                          <span className="font-semibold text-[#EA580C] tabular-nums">
                            {rev.rating}/5 ★
                          </span>
                        </div>
                        <p className="text-sm text-[#4A2C1D]">{rev.comment}</p>
                        <p className="text-[11px] text-[#7A5441]">
                          {new Date(rev.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
