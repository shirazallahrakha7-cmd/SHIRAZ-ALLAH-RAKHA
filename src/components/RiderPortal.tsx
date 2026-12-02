import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Bike, CheckCircle2, RefreshCw } from 'lucide-react';
import { api, type RiderDeliveriesData } from '../lib/api';
import type { PublicUser } from '../types';

interface RiderPortalProps {
  token: string | null;
  currentUser: PublicUser | null;
  onRequireAuth: (mode?: 'login' | 'signup') => void;
  onQuickDemoRider: () => void;
}

export function RiderPortal({
  token,
  currentUser,
  onRequireAuth,
  onQuickDemoRider,
}: RiderPortalProps) {
  const [data, setData] = useState<RiderDeliveriesData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const isAuthorized = currentUser && (currentUser.role === 'rider' || currentUser.role === 'admin');

  const loadDeliveries = useCallback(async () => {
    if (!token || !isAuthorized) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.riderDeliveries(token);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load rider deliveries.');
    } finally {
      setLoading(false);
    }
  }, [token, isAuthorized]);

  useEffect(() => {
    loadDeliveries();
  }, [loadDeliveries]);

  if (!token || !currentUser || !isAuthorized) {
    return (
      <div className="max-w-xl mx-auto my-8 p-6 rounded-2xl bg-white border border-[#E5D1B8] text-center space-y-4">
        <Bike className="w-10 h-10 text-[#EA580C] mx-auto" />
        <h2 className="text-xl font-bold">Independent Rider Portal</h2>
        <p className="text-sm text-[#4A2C1D]">
          Claim neighborhood Cash on Delivery dispatches, update pickup and on-the-way status, and
          collect your delivery fees.
        </p>
        <div className="flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={() => onRequireAuth('signup')}
            className="min-h-[44px] px-5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold"
          >
            Sign Up as Rider
          </button>
          <button
            type="button"
            onClick={onQuickDemoRider}
            className="min-h-[44px] px-5 rounded-xl border border-[#E5D1B8] bg-[#FAF3E8] hover:bg-[#F2E5D5] text-[#2A160D] text-sm font-semibold"
          >
            Try Demo Rider
          </button>
        </div>
      </div>
    );
  }

  const handleClaim = async (orderId: string) => {
    setError('');
    setNotice('');
    try {
      await api.riderClaimDelivery(token, orderId);
      setNotice('Delivery claimed and assigned to you.');
      await loadDeliveries();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to claim delivery.');
    }
  };

  const handleUpdateStatus = async (
    orderId: string,
    status: 'picked_up' | 'on_the_way' | 'delivered'
  ) => {
    setError('');
    setNotice('');
    try {
      await api.riderUpdateStatus(token, orderId, status);
      setNotice(`Delivery updated to ${status.replace(/_/g, ' ')}.`);
      await loadDeliveries();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Rider Dispatch Board</h2>
          <p className="text-sm text-[#7A5441]">
            {currentUser.fullName} · {currentUser.city}, {currentUser.area}
          </p>
        </div>
        <button
          type="button"
          onClick={loadDeliveries}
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

      {data && (
        <>
          {/* Metrics */}
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            <div className="p-4 rounded-2xl bg-white border border-[#E5D1B8]">
              <p className="text-xs text-[#7A5441]">Active Runs</p>
              <p className="text-2xl font-bold tabular-nums mt-1">{data.stats.activeCount}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-[#E5D1B8]">
              <p className="text-xs text-[#7A5441]">Delivered</p>
              <p className="text-2xl font-bold tabular-nums mt-1">{data.stats.completedCount}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-[#E5D1B8]">
              <p className="text-xs text-[#7A5441]">Delivery Fees</p>
              <p className="text-2xl font-bold text-[#EA580C] tabular-nums mt-1">
                PKR {data.stats.totalEarningsPkr}
              </p>
            </div>
          </div>

          {/* Assigned Deliveries */}
          <section className="space-y-3">
            <h3 className="text-lg font-bold">My Assigned Deliveries</h3>
            {data.assigned.length === 0 ? (
              <div className="p-6 rounded-2xl bg-white border border-[#E5D1B8] text-sm text-[#7A5441]">
                No deliveries assigned to you yet. Claim an available pickup below or wait for
                Admin assignment.
              </div>
            ) : (
              <div className="space-y-3">
                {data.assigned.map((order) => (
                  <div
                    key={order.id}
                    className="p-5 rounded-2xl bg-white border border-[#E5D1B8] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-mono text-[#7A5441] tabular-nums">
                          {order.orderCode} · Collect COD: PKR {order.totalPkr}
                        </p>
                        <h4 className="font-bold text-base">
                          Pickup: {order.stallName} ({order.stallArea})
                        </h4>
                        <p className="text-xs text-[#4A2C1D]">
                          Drop-off: {order.deliveryAddress} ({order.deliveryArea}) ·{' '}
                          {order.customerPhone}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-semibold uppercase text-[#EA580C]">
                          {order.status.replace(/_/g, ' ')}
                        </p>
                        <p className="text-xs text-[#7A5441] tabular-nums">
                          Fee: PKR {order.deliveryFeePkr}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {['accepted', 'preparing', 'ready_for_pickup'].includes(order.status) && (
                        <button
                          type="button"
                          onClick={() => handleUpdateStatus(order.id, 'picked_up')}
                          className="min-h-[44px] px-4 rounded-xl bg-[#2A160D] text-white text-xs font-semibold"
                        >
                          Mark Picked Up from Stall
                        </button>
                      )}
                      {order.status === 'picked_up' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateStatus(order.id, 'on_the_way')}
                          className="min-h-[44px] px-4 rounded-xl bg-[#EA580C] text-white text-xs font-semibold"
                        >
                          Mark On the Way
                        </button>
                      )}
                      {order.status === 'on_the_way' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateStatus(order.id, 'delivered')}
                          className="min-h-[44px] px-4 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
                        >
                          Confirm Delivered & COD Collected
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Available Open Pickups */}
          <section className="space-y-3">
            <h3 className="text-lg font-bold">Open Neighborhood Pickups</h3>
            {data.available.length === 0 ? (
              <div className="p-6 rounded-2xl bg-white border border-[#E5D1B8] text-sm text-[#7A5441]">
                No unassigned delivery orders waiting right now.
              </div>
            ) : (
              <div className="space-y-3">
                {data.available.map((order) => (
                  <div
                    key={order.id}
                    className="p-5 rounded-2xl bg-white border border-[#E5D1B8] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-mono text-[#7A5441] tabular-nums">
                        {order.orderCode} · Status: {order.status.replace(/_/g, ' ')}
                      </p>
                      <h4 className="font-bold text-base">
                        {order.stallName} → {order.deliveryArea}
                      </h4>
                      <p className="text-xs text-[#4A2C1D] tabular-nums">
                        Rider Fee: PKR {order.deliveryFeePkr} · COD Total: PKR {order.totalPkr}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleClaim(order.id)}
                      className="min-h-[44px] px-5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold"
                    >
                      Accept Delivery
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
