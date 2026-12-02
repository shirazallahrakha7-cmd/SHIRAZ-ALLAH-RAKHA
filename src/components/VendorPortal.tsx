import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Plus,
  RefreshCw,
  Store,
  Trash2,
} from 'lucide-react';
import { api, type VendorDashboardData } from '../lib/api';
import type { LocationArea, MenuItem, OrderStatus, PublicUser } from '../types';

interface VendorPortalProps {
  token: string | null;
  currentUser: PublicUser | null;
  locations: LocationArea[];
  categories: string[];
  onRequireAuth: (mode?: 'login' | 'signup') => void;
  onQuickDemoVendor: () => void;
  onRefreshPublicStalls: () => void;
}

export function VendorPortal({
  token,
  currentUser,
  locations,
  categories,
  onRequireAuth,
  onQuickDemoVendor,
  onRefreshPublicStalls,
}: VendorPortalProps) {
  const [data, setData] = useState<VendorDashboardData | null>(null);
  const [selectedStallId, setSelectedStallId] = useState<string>('');
  const [tab, setTab] = useState<'orders' | 'menu' | 'profile' | 'sales'>('orders');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // New stall registration form
  const [regName, setRegName] = useState('');
  const [regDesc, setRegDesc] = useState('');
  const [regCity, setRegCity] = useState('Karachi');
  const [regArea, setRegArea] = useState('Burns Road');
  const [regAddress, setRegAddress] = useState('');
  const [regCategory, setRegCategory] = useState('Bun Kebab & Rolls');
  const [regPrep, setRegPrep] = useState(20);
  const [regFee, setRegFee] = useState(100);
  const [regPickup, setRegPickup] = useState(true);

  // Add menu item form
  const [itemName, setItemName] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemCategory, setItemCategory] = useState('Bun Kebab & Rolls');
  const [itemPrice, setItemPrice] = useState('250');
  const [itemSpice, setItemSpice] = useState<'Mild' | 'Medium' | 'Spicy' | 'Extra Spicy'>('Medium');

  // Edit stall form
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editPrep, setEditPrep] = useState(20);
  const [editFee, setEditFee] = useState(100);
  const [editPickup, setEditPickup] = useState(true);

  // Inline price edits
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});

  const isAuthorized = currentUser && (currentUser.role === 'vendor' || currentUser.role === 'admin');

  const loadDashboard = useCallback(async () => {
    if (!token || !isAuthorized) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.vendorDashboard(token, selectedStallId || undefined);
      setData(res);
      if (res.activeStall) {
        setEditName(res.activeStall.name);
        setEditDesc(res.activeStall.description);
        setEditAddress(res.activeStall.address);
        setEditPrep(res.activeStall.prepTimeMins);
        setEditFee(res.activeStall.deliveryFeePkr);
        setEditPickup(res.activeStall.selfPickupEnabled);
        setItemCategory(res.activeStall.category);
        const drafts: Record<string, string> = {};
        res.menuItems.forEach((m) => {
          drafts[m.id] = String(m.pricePkr);
        });
        setPriceDrafts(drafts);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load vendor dashboard.');
    } finally {
      setLoading(false);
    }
  }, [token, isAuthorized, selectedStallId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (!token || !currentUser || !isAuthorized) {
    return (
      <div className="max-w-xl mx-auto my-8 p-6 rounded-2xl bg-white border border-[#E5D1B8] text-center space-y-4">
        <Store className="w-10 h-10 text-[#EA580C] mx-auto" />
        <h2 className="text-xl font-bold">Vendor Stall Portal</h2>
        <p className="text-sm text-[#4A2C1D]">
          Register your Pakistani street food stall, manage dishes & prices, toggle item
          availability, accept or reject orders, and track real sales.
        </p>
        <div className="flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={() => onRequireAuth('signup')}
            className="min-h-[44px] px-5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold"
          >
            Register as Vendor
          </button>
          <button
            type="button"
            onClick={onQuickDemoVendor}
            className="min-h-[44px] px-5 rounded-xl border border-[#E5D1B8] bg-[#FAF3E8] hover:bg-[#F2E5D5] text-[#2A160D] text-sm font-semibold"
          >
            Try Demo Vendor
          </button>
        </div>
      </div>
    );
  }

  const cities = Array.from(new Set(locations.map((l) => l.city)));
  const areasForCity = locations.filter((l) => l.city === regCity).map((l) => l.area);
  const dishCategories = categories.filter((c) => c !== 'All');

  const handleRegisterStall = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await api.registerStall(token, {
        name: regName,
        description: regDesc,
        city: regCity,
        area: regArea,
        address: regAddress,
        category: regCategory,
        prepTimeMins: Number(regPrep),
        deliveryFeePkr: Number(regFee),
        selfPickupEnabled: regPickup,
      });
      setNotice('Stall submitted! An Admin will review and approve it shortly.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to register stall.');
    }
  };

  const handleToggleOpen = async () => {
    if (!data?.activeStall) return;
    try {
      await api.updateStall(token, {
        stallId: data.activeStall.id,
        isOpen: !data.activeStall.isOpen,
      });
      await loadDashboard();
      onRefreshPublicStalls();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update stall status.');
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!data?.activeStall) return;
    setError('');
    setNotice('');
    try {
      await api.updateStall(token, {
        stallId: data.activeStall.id,
        name: editName,
        description: editDesc,
        address: editAddress,
        prepTimeMins: Number(editPrep),
        deliveryFeePkr: Number(editFee),
        selfPickupEnabled: editPickup,
      });
      setNotice('Stall profile updated.');
      await loadDashboard();
      onRefreshPublicStalls();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update stall.');
    }
  };

  const handleAddMenuItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!data?.activeStall) return;
    setError('');
    setNotice('');
    try {
      await api.addMenuItem(token, {
        stallId: data.activeStall.id,
        name: itemName,
        description: itemDesc,
        category: itemCategory,
        pricePkr: Number(itemPrice),
        spiceLevel: itemSpice,
        isAvailable: true,
      });
      setItemName('');
      setItemDesc('');
      setNotice('New dish added to menu.');
      await loadDashboard();
      onRefreshPublicStalls();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add menu item.');
    }
  };

  const handleToggleItemAvailability = async (item: MenuItem) => {
    try {
      await api.updateMenuItem(token, item.id, { isAvailable: !item.isAvailable });
      await loadDashboard();
      onRefreshPublicStalls();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update item availability.');
    }
  };

  const handleSavePrice = async (itemId: string) => {
    const val = Number(priceDrafts[itemId]);
    if (!Number.isFinite(val) || val <= 0) return;
    try {
      await api.updateMenuItem(token, itemId, { pricePkr: val });
      setNotice('Price updated.');
      await loadDashboard();
      onRefreshPublicStalls();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update price.');
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    try {
      await api.deleteMenuItem(token, itemId);
      await loadDashboard();
      onRefreshPublicStalls();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete item.');
    }
  };

  const handleOrderTransition = async (orderId: string, status: OrderStatus) => {
    setError('');
    try {
      await api.vendorUpdateOrder(token, orderId, {
        status,
        rejectionReason: status === 'rejected' ? 'Vendor unavailable at the moment' : undefined,
      });
      setNotice(`Order marked as ${status.replace(/_/g, ' ')}.`);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update order status.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Vendor Kitchen Console</h2>
          <p className="text-sm text-[#7A5441]">
            Signed in as {currentUser.fullName}
          </p>
        </div>
        <button
          type="button"
          onClick={loadDashboard}
          disabled={loading}
          className="min-h-[44px] px-4 rounded-xl border border-[#E5D1B8] bg-white hover:bg-[#FAF3E8] text-xs font-semibold flex items-center gap-1.5"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* No Stall Yet -> Registration Form */}
      {data && !data.activeStall && (
        <form
          onSubmit={handleRegisterStall}
          className="max-w-2xl p-6 rounded-2xl bg-white border border-[#E5D1B8] space-y-4"
        >
          <h3 className="text-lg font-bold">Register Your Street Food Stall</h3>
          <p className="text-sm text-[#4A2C1D]">
            Submit your stall details below. Once an Admin approves your stall, customers in your
            neighborhood can discover and order from your menu.
          </p>

          <div className="grid sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
                Stall Name
              </label>
              <input
                type="text"
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="e.g. Iqbal Chaat & Bun Kebab"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
                Primary Category
              </label>
              <select
                value={regCategory}
                onChange={(e) => setRegCategory(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-sm"
              >
                {dishCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
              Stall Description
            </label>
            <textarea
              required
              rows={2}
              value={regDesc}
              onChange={(e) => setRegDesc(e.target.value)}
              placeholder="Tell customers about your signature dishes, tawa recipes, and hygiene..."
              className="w-full p-3.5 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">City</label>
              <select
                value={regCity}
                onChange={(e) => {
                  setRegCity(e.target.value);
                  setRegArea(
                    locations.find((l) => l.city === e.target.value)?.area ?? ''
                  );
                }}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-sm"
              >
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">Area</label>
              <select
                value={regArea}
                onChange={(e) => setRegArea(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-sm"
              >
                {areasForCity.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
              Exact Street / Bazaar Address
            </label>
            <input
              type="text"
              required
              value={regAddress}
              onChange={(e) => setRegAddress(e.target.value)}
              placeholder="Opposite Allied Bank, Main Food Street"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-3.5 items-end">
            <div>
              <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
                Prep Time (mins)
              </label>
              <input
                type="number"
                min={5}
                max={90}
                value={regPrep}
                onChange={(e) => setRegPrep(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
                Delivery Fee (PKR)
              </label>
              <input
                type="number"
                min={0}
                max={500}
                value={regFee}
                onChange={(e) => setRegFee(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-sm tabular-nums"
              />
            </div>
            <label className="min-h-[44px] flex items-center gap-2 text-xs font-semibold text-[#2A160D] cursor-pointer">
              <input
                type="checkbox"
                checked={regPickup}
                onChange={(e) => setRegPickup(e.target.checked)}
                className="w-4 h-4 accent-[#EA580C]"
              />
              <span>Allow Self-Pickup</span>
            </label>
          </div>

          <button
            type="submit"
            className="min-h-[48px] px-6 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold"
          >
            Submit Stall for Admin Approval
          </button>
        </form>
      )}

      {data?.activeStall && (
        <>
          {/* Stall Switcher & Status Header */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E5D1B8] flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#7A5441]">
                <span>
                  Approval:{' '}
                  <strong className="text-[#2A160D] uppercase">
                    {data.activeStall.approvalStatus}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {data.activeStall.city}, {data.activeStall.area}
                </span>
              </div>
              {data.stalls.length > 1 ? (
                <select
                  value={data.activeStall.id}
                  onChange={(e) => setSelectedStallId(e.target.value)}
                  className="text-lg font-bold bg-[#FAF3E8] border border-[#E5D1B8] rounded-xl px-3 py-1.5"
                >
                  {data.stalls.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              ) : (
                <h3 className="text-xl font-bold">{data.activeStall.name}</h3>
              )}
            </div>

            <button
              type="button"
              onClick={handleToggleOpen}
              className={`min-h-[44px] px-4 rounded-xl text-xs font-semibold transition-colors ${
                data.activeStall.isOpen
                  ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                  : 'bg-red-700 text-white hover:bg-red-800'
              }`}
            >
              {data.activeStall.isOpen ? 'Stall Open (Tap to Close)' : 'Stall Closed (Tap to Open)'}
            </button>
          </div>

          {/* Vendor Tabs */}
          <div className="flex overflow-x-auto no-scrollbar gap-1.5 p-1 bg-[#FAF3E8] border border-[#E5D1B8] rounded-xl">
            {(
              [
                { id: 'orders', label: `Orders (${data.orders.length})` },
                { id: 'menu', label: `Menu (${data.menuItems.length})` },
                { id: 'profile', label: 'Stall Profile' },
                { id: 'sales', label: 'Sales & Earnings' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  tab === t.id
                    ? 'bg-[#2A160D] text-[#FFFBF5]'
                    : 'text-[#4A2C1D] hover:text-[#2A160D]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Tab 1: Orders */}
          {tab === 'orders' && (
            <div className="space-y-3">
              {data.orders.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white border border-[#E5D1B8] text-center text-sm text-[#7A5441]">
                  No incoming customer orders yet. Real customer orders will appear here as soon as
                  placed.
                </div>
              ) : (
                data.orders.map((order) => (
                  <div
                    key={order.id}
                    className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E5D1B8] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-mono text-[#7A5441] tabular-nums">
                          {order.orderCode} · {order.stallName}
                        </p>
                        <p className="font-bold text-base">
                          {order.customerName} · {order.customerPhone}
                        </p>
                        <p className="text-xs text-[#4A2C1D]">
                          {order.fulfillmentType === 'self_pickup'
                            ? 'Self-Pickup'
                            : `Delivery to ${order.deliveryAddress}`}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-[#EA580C] tabular-nums">
                          PKR {order.subtotalPkr}
                        </p>
                        <p className="text-xs font-semibold uppercase text-[#2A160D]">
                          {order.status.replace(/_/g, ' ')}
                        </p>
                      </div>
                    </div>

                    <ul className="text-sm text-[#4A2C1D] border-t border-[#E5D1B8] pt-2 space-y-1">
                      {order.items.map((i) => (
                        <li key={i.id} className="tabular-nums">
                          {i.quantity} × {i.itemName} (PKR {i.unitPricePkr})
                        </li>
                      ))}
                    </ul>

                    {order.notes && (
                      <p className="text-xs text-[#7A5441]">Customer note: {order.notes}</p>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      {order.status === 'placed' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOrderTransition(order.id, 'accepted')}
                            className="min-h-[40px] px-4 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold"
                          >
                            Accept Order
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOrderTransition(order.id, 'rejected')}
                            className="min-h-[40px] px-4 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {order.status === 'accepted' && (
                        <button
                          type="button"
                          onClick={() => handleOrderTransition(order.id, 'preparing')}
                          className="min-h-[40px] px-4 rounded-xl bg-[#2A160D] text-white text-xs font-semibold"
                        >
                          Start Preparing
                        </button>
                      )}
                      {order.status === 'preparing' && (
                        <button
                          type="button"
                          onClick={() => handleOrderTransition(order.id, 'ready_for_pickup')}
                          className="min-h-[40px] px-4 rounded-xl bg-[#EA580C] text-white text-xs font-semibold"
                        >
                          Mark Ready for Pickup
                        </button>
                      )}
                      {order.status === 'ready_for_pickup' &&
                        order.fulfillmentType === 'self_pickup' && (
                          <button
                            type="button"
                            onClick={() => handleOrderTransition(order.id, 'completed')}
                            className="min-h-[40px] px-4 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
                          >
                            Confirm Customer Picked Up (COD Paid)
                          </button>
                        )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab 2: Menu Management */}
          {tab === 'menu' && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddMenuItem}
                className="p-5 rounded-2xl bg-white border border-[#E5D1B8] space-y-3"
              >
                <h4 className="font-bold text-base flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-[#EA580C]" />
                  <span>Add New Dish</span>
                </h4>
                <div className="grid sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder="Dish name (e.g. Aloo Samosa)"
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-sm"
                  />
                  <input
                    type="number"
                    required
                    min={10}
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                    placeholder="Price PKR"
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-sm tabular-nums"
                  />
                  <select
                    value={itemSpice}
                    onChange={(e) => setItemSpice(e.target.value as typeof itemSpice)}
                    className="min-h-[44px] px-3 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-sm"
                  >
                    <option value="Mild">Mild</option>
                    <option value="Medium">Medium</option>
                    <option value="Spicy">Spicy</option>
                    <option value="Extra Spicy">Extra Spicy</option>
                  </select>
                </div>
                <div className="grid sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={itemDesc}
                    onChange={(e) => setItemDesc(e.target.value)}
                    placeholder="Short description of ingredients..."
                    className="sm:col-span-2 min-h-[44px] px-3.5 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-sm"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] px-4 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold"
                  >
                    Add to Menu
                  </button>
                </div>
              </form>

              <div className="divide-y divide-[#E5D1B8] rounded-2xl bg-white border border-[#E5D1B8] overflow-hidden">
                {data.menuItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-sm text-[#2A160D]">{item.name}</p>
                      <p className="text-xs text-[#7A5441]">{item.spiceLevel} spice</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-[#7A5441]">PKR</span>
                        <input
                          type="number"
                          min={10}
                          value={priceDrafts[item.id] ?? String(item.pricePkr)}
                          onChange={(e) =>
                            setPriceDrafts((p) => ({ ...p, [item.id]: e.target.value }))
                          }
                          className="w-20 min-h-[40px] px-2 rounded-lg bg-[#FFFBF5] border border-[#E5D1B8] text-xs font-semibold tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => handleSavePrice(item.id)}
                          className="min-h-[40px] px-2.5 rounded-lg bg-[#FAF3E8] border border-[#E5D1B8] text-xs font-semibold"
                        >
                          Save
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleItemAvailability(item)}
                        className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold ${
                          item.isAvailable
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-red-50 text-red-800 border border-red-200'
                        }`}
                      >
                        {item.isAvailable ? 'Available' : 'Sold Out'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item.id)}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-red-700 hover:bg-red-50"
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab 3: Stall Profile */}
          {tab === 'profile' && (
            <form
              onSubmit={handleSaveProfile}
              className="max-w-2xl p-5 rounded-2xl bg-white border border-[#E5D1B8] space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
                  Stall Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  required
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full p-3.5 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
                  Address
                </label>
                <input
                  type="text"
                  required
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-sm"
                />
              </div>
              <div className="grid sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
                    Prep Time (mins)
                  </label>
                  <input
                    type="number"
                    min={5}
                    value={editPrep}
                    onChange={(e) => setEditPrep(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">
                    Delivery Fee (PKR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editFee}
                    onChange={(e) => setEditFee(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-sm tabular-nums"
                  />
                </div>
                <label className="min-h-[44px] flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editPickup}
                    onChange={(e) => setEditPickup(e.target.checked)}
                    className="w-4 h-4 accent-[#EA580C]"
                  />
                  <span>Self-Pickup Enabled</span>
                </label>
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-6 rounded-xl bg-[#2A160D] text-white text-xs font-semibold"
              >
                Save Stall Changes
              </button>
            </form>
          )}

          {/* Tab 4: Sales */}
          {tab === 'sales' && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl bg-white border border-[#E5D1B8]">
                <p className="text-xs text-[#7A5441]">Total Orders</p>
                <p className="text-2xl font-bold tabular-nums mt-1">{data.sales.totalOrders}</p>
              </div>
              <div className="p-4 rounded-2xl bg-white border border-[#E5D1B8]">
                <p className="text-xs text-[#7A5441]">Completed Orders</p>
                <p className="text-2xl font-bold tabular-nums mt-1">
                  {data.sales.completedOrders}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-white border border-[#E5D1B8]">
                <p className="text-xs text-[#7A5441]">Gross Food Sales</p>
                <p className="text-2xl font-bold tabular-nums mt-1">
                  PKR {data.sales.grossSalesPkr}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-white border border-[#E5D1B8]">
                <p className="text-xs text-[#7A5441]">Net After Commission</p>
                <p className="text-2xl font-bold text-[#EA580C] tabular-nums mt-1">
                  PKR {data.sales.netEarningsPkr}
                </p>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
