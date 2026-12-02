import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw, Shield } from 'lucide-react';
import { api, type AdminOverviewData } from '../lib/api';
import type { ApprovalStatus, ComplaintStatus, PublicUser, UserRole } from '../types';

interface AdminPortalProps {
  token: string | null;
  currentUser: PublicUser | null;
  onRequireAdminAuth: () => void;
  onRefreshPublicStalls: () => void;
}

export function AdminPortal({
  token,
  currentUser,
  onRequireAdminAuth,
  onRefreshPublicStalls,
}: AdminPortalProps) {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [tab, setTab] = useState<'stalls' | 'orders' | 'users' | 'commissions' | 'complaints'>(
    'stalls'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [commissionPct, setCommissionPct] = useState('12');
  const [riderPick, setRiderPick] = useState<Record<string, string>>({});
  const [complaintNotes, setComplaintNotes] = useState<Record<string, string>>({});

  const isAdmin = currentUser?.role === 'admin';

  const loadOverview = useCallback(async () => {
    if (!token || !isAdmin) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.adminOverview(token);
      setData(res);
      setCommissionPct(String(Math.round(res.settings.defaultCommissionRate * 1000) / 10));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  }, [token, isAdmin]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (!token || !currentUser || !isAdmin) {
    return (
      <div className="max-w-lg mx-auto my-10 p-6 rounded-2xl bg-white border border-[#E5D1B8] text-center space-y-4">
        <Shield className="w-10 h-10 text-[#EA580C] mx-auto" />
        <h2 className="text-xl font-bold">Protected Admin Console</h2>
        <p className="text-sm text-[#4A2C1D]">
          Role-based access control restricts vendor approvals, user management, rider assignment,
          commissions, and complaint resolution to authenticated Admin accounts.
        </p>
        <button
          type="button"
          onClick={onRequireAdminAuth}
          className="min-h-[44px] px-6 rounded-xl bg-[#2A160D] hover:bg-[#3E2216] text-white text-sm font-semibold"
        >
          Admin Sign In / Claim Access
        </button>
      </div>
    );
  }

  const handleStallApproval = async (stallId: string, approvalStatus: ApprovalStatus) => {
    setError('');
    setNotice('');
    try {
      await api.adminApproveStall(token, stallId, approvalStatus);
      setNotice(`Stall status updated to ${approvalStatus}.`);
      await loadOverview();
      onRefreshPublicStalls();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update stall approval.');
    }
  };

  const handleToggleUserActive = async (user: PublicUser) => {
    setError('');
    try {
      await api.adminUpdateUser(token, user.id, { isActive: !user.isActive });
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user.');
    }
  };

  const handleChangeUserRole = async (userId: string, role: Exclude<UserRole, 'admin'>) => {
    setError('');
    try {
      await api.adminUpdateUser(token, userId, { role });
      setNotice('User role updated.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update role.');
    }
  };

  const handleAssignRider = async (orderId: string) => {
    const riderId = riderPick[orderId] || data?.riders[0]?.id;
    if (!riderId) {
      setError('No active riders available to assign.');
      return;
    }
    setError('');
    try {
      await api.adminAssignRider(token, orderId, riderId);
      setNotice('Rider assigned to order.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign rider.');
    }
  };

  const handleSaveCommission = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const pct = Number(commissionPct);
    if (!Number.isFinite(pct) || pct < 0 || pct > 35) {
      setError('Enter a commission percentage between 0% and 35%.');
      return;
    }
    try {
      await api.adminUpdateCommission(token, pct / 100);
      setNotice(`Platform commission updated to ${pct}%.`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update commission.');
    }
  };

  const handleComplaintUpdate = async (complaintId: string, status: ComplaintStatus) => {
    setError('');
    try {
      await api.adminUpdateComplaint(token, complaintId, {
        status,
        adminNote: complaintNotes[complaintId] || undefined,
      });
      setNotice(`Complaint marked ${status}.`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update complaint.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">StreetBite Admin Operations</h2>
          <p className="text-sm text-[#7A5441]">Authenticated as {currentUser.email}</p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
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
          {/* Admin KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-4 rounded-2xl bg-white border border-[#E5D1B8]">
              <p className="text-xs text-[#7A5441]">Pending Vendor Approvals</p>
              <p className="text-2xl font-bold tabular-nums mt-1">{data.metrics.pendingStalls}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-[#E5D1B8]">
              <p className="text-xs text-[#7A5441]">Total Users</p>
              <p className="text-2xl font-bold tabular-nums mt-1">{data.metrics.totalUsers}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-[#E5D1B8]">
              <p className="text-xs text-[#7A5441]">Total Orders</p>
              <p className="text-2xl font-bold tabular-nums mt-1">{data.metrics.totalOrders}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-[#E5D1B8]">
              <p className="text-xs text-[#7A5441]">Settled Commission</p>
              <p className="text-2xl font-bold text-[#EA580C] tabular-nums mt-1">
                PKR {data.metrics.totalCommissionPkr}
              </p>
            </div>
          </div>

          {/* Admin Tabs */}
          <div className="flex overflow-x-auto no-scrollbar gap-1.5 p-1 bg-[#FAF3E8] border border-[#E5D1B8] rounded-xl">
            {(
              [
                { id: 'stalls', label: `Vendors (${data.stalls.length})` },
                { id: 'orders', label: `Orders & Riders (${data.orders.length})` },
                { id: 'users', label: `Users (${data.users.length})` },
                { id: 'commissions', label: 'Commissions' },
                { id: 'complaints', label: `Complaints (${data.complaints.length})` },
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

          {/* Stalls Approval Tab */}
          {tab === 'stalls' && (
            <div className="space-y-3">
              {data.stalls.map((stall) => (
                <div
                  key={stall.id}
                  className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E5D1B8] flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs text-[#7A5441]">
                      {stall.isDemo ? 'Demo Stall · ' : ''}
                      {stall.city}, {stall.area} · Status:{' '}
                      <strong className="uppercase text-[#2A160D]">{stall.approvalStatus}</strong>
                    </p>
                    <h4 className="font-bold text-base">{stall.name}</h4>
                    <p className="text-xs text-[#4A2C1D]">{stall.address}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleStallApproval(stall.id, 'approved')}
                      className="min-h-[40px] px-3.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStallApproval(stall.id, 'rejected')}
                      className="min-h-[40px] px-3.5 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStallApproval(stall.id, 'suspended')}
                      className="min-h-[40px] px-3.5 rounded-xl border border-[#E5D1B8] text-[#4A2C1D] hover:bg-[#FAF3E8] text-xs font-semibold"
                    >
                      Suspend
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Orders & Rider Assignment Tab */}
          {tab === 'orders' && (
            <div className="space-y-3">
              {data.orders.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white border border-[#E5D1B8] text-center text-sm text-[#7A5441]">
                  No orders have been placed yet.
                </div>
              ) : (
                data.orders.map((order) => (
                  <div
                    key={order.id}
                    className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E5D1B8] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-mono text-[#7A5441] tabular-nums">
                        {order.orderCode} · {order.status.replace(/_/g, ' ')} · PKR {order.totalPkr}{' '}
                        (Comm: PKR {order.commissionPkr})
                      </p>
                      <h4 className="font-bold text-sm">
                        {order.customerName} ← {order.stallName}
                      </h4>
                      <p className="text-xs text-[#4A2C1D]">
                        {order.fulfillmentType === 'self_pickup'
                          ? 'Self-Pickup'
                          : `Delivery (${order.deliveryArea}) · Rider: ${
                              order.riderName || 'Unassigned'
                            }`}
                      </p>
                    </div>
                    {order.fulfillmentType === 'delivery' && (
                      <div className="flex items-center gap-2">
                        <select
                          value={riderPick[order.id] ?? order.riderId ?? data.riders[0]?.id ?? ''}
                          onChange={(e) =>
                            setRiderPick((p) => ({ ...p, [order.id]: e.target.value }))
                          }
                          className="min-h-[40px] px-3 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-xs"
                        >
                          {data.riders.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.fullName}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleAssignRider(order.id)}
                          className="min-h-[40px] px-3.5 rounded-xl bg-[#EA580C] text-white text-xs font-semibold"
                        >
                          Assign Rider
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* Users Tab */}
          {tab === 'users' && (
            <div className="divide-y divide-[#E5D1B8] rounded-2xl bg-white border border-[#E5D1B8] overflow-hidden">
              {data.users.map((user) => (
                <div
                  key={user.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-sm text-[#2A160D]">
                      {user.fullName}{' '}
                      <span className="text-xs font-normal text-[#7A5441]">
                        ({user.email})
                      </span>
                    </p>
                    <p className="text-xs text-[#7A5441]">
                      {user.isDemo ? 'Demo · ' : ''}
                      {user.city}, {user.area} · {user.isActive ? 'Active' : 'Suspended'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {user.role !== 'admin' ? (
                      <select
                        value={user.role}
                        onChange={(e) =>
                          handleChangeUserRole(
                            user.id,
                            e.target.value as Exclude<UserRole, 'admin'>
                          )
                        }
                        className="min-h-[40px] px-2.5 rounded-lg bg-[#FFFBF5] border border-[#E5D1B8] text-xs font-semibold"
                      >
                        <option value="customer">Customer</option>
                        <option value="vendor">Vendor</option>
                        <option value="rider">Rider</option>
                      </select>
                    ) : (
                      <span className="text-xs font-bold uppercase text-[#EA580C] px-2">
                        Admin
                      </span>
                    )}
                    {user.id !== currentUser.id && (
                      <button
                        type="button"
                        onClick={() => handleToggleUserActive(user)}
                        className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold ${
                          user.isActive
                            ? 'border border-red-200 text-red-700 hover:bg-red-50'
                            : 'bg-emerald-700 text-white'
                        }`}
                      >
                        {user.isActive ? 'Suspend' : 'Activate'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Commissions Tab */}
          {tab === 'commissions' && (
            <form
              onSubmit={handleSaveCommission}
              className="max-w-lg p-5 rounded-2xl bg-white border border-[#E5D1B8] space-y-4"
            >
              <h3 className="font-bold text-base">Platform Commission Rate</h3>
              <p className="text-xs text-[#4A2C1D]">
                Applied automatically to food subtotals on newly placed orders. Total settled GMV:
                PKR <span className="font-semibold tabular-nums">{data.metrics.totalGmvPkr}</span>{' '}
                · Total earned commission: PKR{' '}
                <span className="font-semibold text-[#EA580C] tabular-nums">
                  {data.metrics.totalCommissionPkr}
                </span>
              </p>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={35}
                  value={commissionPct}
                  onChange={(e) => setCommissionPct(e.target.value)}
                  className="w-28 min-h-[44px] px-3.5 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-sm font-bold tabular-nums"
                />
                <span className="text-sm font-semibold">%</span>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold"
                >
                  Save Rate
                </button>
              </div>
            </form>
          )}

          {/* Complaints Tab */}
          {tab === 'complaints' && (
            <div className="space-y-3">
              {data.complaints.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white border border-[#E5D1B8] text-center text-sm text-[#7A5441]">
                  No complaints filed yet.
                </div>
              ) : (
                data.complaints.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E5D1B8] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-[#7A5441]">
                          {c.userName} ({c.userRole})
                          {c.orderCode ? ` · Order ${c.orderCode}` : ''}
                        </p>
                        <h4 className="font-bold text-base">{c.subject}</h4>
                        <p className="text-sm text-[#4A2C1D] mt-1">{c.description}</p>
                      </div>
                      <span className="text-xs font-bold uppercase text-[#EA580C]">
                        {c.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={complaintNotes[c.id] ?? c.adminNote ?? ''}
                        onChange={(e) =>
                          setComplaintNotes((p) => ({ ...p, [c.id]: e.target.value }))
                        }
                        placeholder="Add admin resolution note..."
                        className="flex-1 min-w-[200px] min-h-[40px] px-3 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleComplaintUpdate(c.id, 'in_review')}
                        className="min-h-[40px] px-3 rounded-xl border border-[#E5D1B8] text-xs font-semibold"
                      >
                        In Review
                      </button>
                      <button
                        type="button"
                        onClick={() => handleComplaintUpdate(c.id, 'resolved')}
                        className="min-h-[40px] px-3.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
                      >
                        Resolve
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
