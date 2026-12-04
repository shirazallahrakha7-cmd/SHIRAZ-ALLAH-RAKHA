import { useEffect, useState, type FormEvent } from 'react';
import { Bike, Minus, Plus, ShoppingBag, Store, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import type { CartItem, FulfillmentType, Order, PublicUser } from '../types';

interface CartDrawerProps {
  open: boolean;
  cart: CartItem[];
  currentUser: PublicUser | null;
  token: string | null;
  selectedCity: string;
  selectedArea: string;
  onClose: () => void;
  onUpdateQty: (menuItemId: string, delta: number) => void;
  onClearCart: () => void;
  onRequireAuth: () => void;
  onOrderPlaced: (order: Order) => void;
}

export function CartDrawer({
  open,
  cart,
  currentUser,
  token,
  selectedCity,
  selectedArea,
  onClose,
  onUpdateQty,
  onClearCart,
  onRequireAuth,
  onOrderPlaced,
}: CartDrawerProps) {
  const [fulfillmentType, setFulfillmentType] = useState<FulfillmentType>('delivery');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryArea, setDeliveryArea] = useState(selectedArea || 'Burns Road');
  const [customerPhone, setCustomerPhone] = useState(currentUser?.phone || '+92 3');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (selectedArea && selectedArea !== 'All Areas') {
      setDeliveryArea(selectedArea);
    }
  }, [selectedArea]);

  useEffect(() => {
    if (currentUser?.phone) {
      setCustomerPhone(currentUser.phone);
    }
  }, [currentUser]);

  if (!open) return null;

  const stall = cart[0]?.stall ?? null;
  const subtotalPkr = cart.reduce(
    (sum, entry) => sum + entry.menuItem.pricePkr * entry.quantity,
    0
  );
  const effectiveFulfillment =
    stall && !stall.selfPickupEnabled ? 'delivery' : fulfillmentType;
  const deliveryFeePkr =
    !stall || effectiveFulfillment === 'self_pickup' ? 0 : stall.deliveryFeePkr;
  const totalPkr = subtotalPkr + deliveryFeePkr;

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!token || !currentUser) {
      onRequireAuth();
      return;
    }
    if (!stall || cart.length === 0) return;

    setSubmitting(true);
    try {
      const res = await api.createOrder(token, {
        stallId: stall.id,
        fulfillmentType: effectiveFulfillment,
        deliveryAddress:
          effectiveFulfillment === 'self_pickup'
            ? stall.address
            : deliveryAddress.trim(),
        deliveryArea: deliveryArea.trim() || selectedCity,
        customerPhone: customerPhone.trim(),
        notes: notes.trim(),
        items: cart.map((c) => ({
          menuItemId: c.menuItem.id,
          quantity: c.quantity,
        })),
      });
      onClearCart();
      onOrderPlaced(res.order);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#1E0F09]/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Your Order Cart"
    >
      <div className="w-full sm:max-w-md h-full flex flex-col bg-[#FFFBF5] text-[#2A160D] border-l border-[#E5D1B8] shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5D1B8]">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#EA580C]" />
            <h2 className="text-lg font-bold tracking-tight">Your Order Bag</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4A2C1D] hover:bg-[#FAF3E8]"
            aria-label="Close cart"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {cart.length === 0 || !stall ? (
            <div className="py-16 text-center space-y-2">
              <ShoppingBag className="w-10 h-10 text-[#A88470] mx-auto" />
              <p className="font-semibold text-[#2A160D]">Your bag is empty</p>
              <p className="text-sm text-[#7A5441]">
                Pick a street food stall and add dishes to start an order. One vendor per order.
              </p>
            </div>
          ) : (
            <>
              {/* Single Vendor Banner */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#FAF3E8] border border-[#E5D1B8]">
                <div>
                  <p className="text-xs text-[#7A5441]">Single-vendor order from</p>
                  <p className="font-bold text-sm text-[#2A160D]">{stall.name}</p>
                </div>
                <button
                  type="button"
                  onClick={onClearCart}
                  className="min-h-[40px] px-2.5 rounded-lg text-xs font-medium text-red-700 hover:bg-red-50 flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              </div>

              {/* Cart Items */}
              <div className="divide-y divide-[#E5D1B8] border border-[#E5D1B8] rounded-xl bg-white">
                {cart.map(({ menuItem, quantity }) => (
                  <div key={menuItem.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-sm text-[#2A160D] truncate">
                        {menuItem.name}
                      </p>
                      <p className="text-xs text-[#7A5441] tabular-nums">
                        PKR {menuItem.pricePkr} each
                      </p>
                    </div>
                    <div className="flex items-center border border-[#E5D1B8] rounded-xl bg-[#FAF3E8]">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(menuItem.id, -1)}
                        className="min-h-[40px] min-w-[36px] flex items-center justify-center"
                        aria-label={`Remove one ${menuItem.name}`}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2 text-xs font-bold tabular-nums">{quantity}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(menuItem.id, 1)}
                        className="min-h-[40px] min-w-[36px] flex items-center justify-center"
                        aria-label={`Add one ${menuItem.name}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Fulfillment Toggle */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#4A2C1D]">
                  Fulfillment Option
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFulfillmentType('delivery')}
                    className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-colors flex items-center gap-2 ${
                      effectiveFulfillment === 'delivery'
                        ? 'border-[#EA580C] bg-[#EA580C]/10 text-[#2A160D]'
                        : 'border-[#E5D1B8] bg-white text-[#4A2C1D]'
                    }`}
                  >
                    <Bike className="w-4 h-4 text-[#EA580C] shrink-0" />
                    <div>
                      <p className="text-xs font-semibold">Rider Delivery</p>
                      <p className="text-[11px] text-[#7A5441] tabular-nums">
                        PKR {stall.deliveryFeePkr}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={!stall.selfPickupEnabled}
                    onClick={() => setFulfillmentType('self_pickup')}
                    className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-colors flex items-center gap-2 disabled:opacity-45 ${
                      effectiveFulfillment === 'self_pickup'
                        ? 'border-[#EA580C] bg-[#EA580C]/10 text-[#2A160D]'
                        : 'border-[#E5D1B8] bg-white text-[#4A2C1D]'
                    }`}
                  >
                    <Store className="w-4 h-4 text-[#EA580C] shrink-0" />
                    <div>
                      <p className="text-xs font-semibold">Self-Pickup</p>
                      <p className="text-[11px] text-[#7A5441]">PKR 0 fee</p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Checkout Form */}
              <form id="cod-checkout-form" onSubmit={handleCheckout} className="space-y-3">
                {error && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
                    {error}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
                    Contact Mobile (Cash on Delivery)
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+92 300 1234567"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E5D1B8] text-sm focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                {effectiveFulfillment === 'delivery' ? (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
                        Neighborhood / Area ({stall.city})
                      </label>
                      <input
                        type="text"
                        required
                        value={deliveryArea}
                        onChange={(e) => setDeliveryArea(e.target.value)}
                        placeholder="e.g. Soldier Bazar, Burns Road, Hussainabad, Dhoraji"
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E5D1B8] text-sm focus:outline-none focus:border-[#EA580C]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
                        House / Flat & Street Address
                      </label>
                      <input
                        type="text"
                        required
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="Flat 3B, Al-Noor Mansion, near ..."
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E5D1B8] text-sm focus:outline-none focus:border-[#EA580C]"
                      />
                    </div>
                  </>
                ) : (
                  <div className="p-3 rounded-xl bg-[#FAF3E8] border border-[#E5D1B8] text-xs text-[#4A2C1D]">
                    Pickup directly from <span className="font-semibold text-[#2A160D]">{stall.address}</span>{' '}
                    after vendor marks order ready.
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
                    Spice / Cooking Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Extra green chutney, less mirch..."
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E5D1B8] text-sm focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAF3E8] border border-[#E5D1B8] space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#4A2C1D]">
                    <span>Items subtotal</span>
                    <span className="tabular-nums">PKR {subtotalPkr}</span>
                  </div>
                  <div className="flex justify-between text-[#4A2C1D]">
                    <span>
                      {effectiveFulfillment === 'self_pickup'
                        ? 'Self-Pickup'
                        : 'Independent Rider Fee'}
                    </span>
                    <span className="tabular-nums">PKR {deliveryFeePkr}</span>
                  </div>
                  <div className="flex justify-between text-xs text-[#7A5441]">
                    <span>Payment Method</span>
                    <span className="font-semibold text-[#2A160D]">Cash on Delivery</span>
                  </div>
                  <div className="pt-2 border-t border-[#E5D1B8] flex justify-between font-bold text-[#2A160D]">
                    <span>Total Payable</span>
                    <span className="tabular-nums text-[#EA580C]">PKR {totalPkr}</span>
                  </div>
                </div>
              </form>
            </>
          )}
        </div>

        {cart.length > 0 && stall && (
          <div className="p-4 border-t border-[#E5D1B8] bg-[#FFFBF5]">
            <button
              type="submit"
              form="cod-checkout-form"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold text-sm transition-colors disabled:opacity-60"
            >
              {!currentUser
                ? 'Sign In to Place COD Order'
                : submitting
                ? 'Placing Order...'
                : `Place Cash on Delivery Order · PKR ${totalPkr}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
