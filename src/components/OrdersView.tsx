import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Clock, RefreshCw, Star } from 'lucide-react';
import { api } from '../lib/api';
import type { Complaint, Order, PublicUser } from '../types';

interface OrdersViewProps {
  token: string | null;
  currentUser: PublicUser | null;
  onRequireAuth: () => void;
  onRefreshStalls: () => void;
}

const STATUS_LABEL: Record<string, string> = {
  placed: 'Placed — Waiting for Vendor',
  accepted: 'Accepted by Stall',
  preparing: 'Cooking on Tawa / Grill',
  ready_for_pickup: 'Ready for Pickup',
  picked_up: 'Picked Up by Rider',
  on_the_way: 'Rider On the Way',
  delivered: 'Delivered (COD Settled)',
  completed: 'Picked Up & Completed',
  rejected: 'Rejected by Stall',
  cancelled: 'Cancelled',
};

export function OrdersView({
  token,
  currentUser,
  onRequireAuth,
  onRefreshStalls,
}: OrdersViewProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Review state
  const [reviewingOrderId, setReviewingOrderId] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewSaving, setReviewSaving] = useState(false);

  // Complaint state
  const [complaintOrderId, setComplaintOrderId] = useState<string | null>(null);
  const [complaintSubject, setComplaintSubject] = useState('');
  const [complaintDescription, setComplaintDescription] = useState('');
  const [complaintSaving, setComplaintSaving] = useState(false);
  const [bannerMsg, setBannerMsg] = useState('');

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const [ordRes, cmpRes] = await Promise.all([
        api.getMyOrders(token),
        api.getMyComplaints(token),
      ]);
      setOrders(ordRes.orders);
      setComplaints(cmpRes.complaints);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load orders.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!token || !currentUser) {
    return (
      <div className="max-w-xl mx-auto my-8 p-6 rounded-2xl bg-white border border-[#E5D1B8] text-center space-y-3">
        <Clock className="w-9 h-9 text-[#EA580C] mx-auto" />
        <h2 className="text-xl font-bold">Track Your StreetBite Orders</h2>
        <p className="text-sm text-[#4A2C1D]">
          Sign in to view real orders, follow rider delivery status, rate stalls, or report an
          issue.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="min-h-[44px] px-6 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold"
        >
          Sign In / Sign Up
        </button>
      </div>
    );
  }

  const handleCancel = async (orderId: string) => {
    setError('');
    try {
      await api.cancelOrder(token, orderId);
      setBannerMsg('Order cancelled.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel order.');
    }
  };

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewingOrderId) return;
    setReviewSaving(true);
    setError('');
    try {
      await api.submitReview(token, reviewingOrderId, { rating, comment });
      setReviewingOrderId(null);
      setComment('');
      setRating(5);
      setBannerMsg('Thank you! Your verified review is now live on the stall profile.');
      await loadData();
      onRefreshStalls();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit review.');
    } finally {
      setReviewSaving(false);
    }
  };

  const handleSubmitComplaint = async (e: FormEvent) => {
    e.preventDefault();
    setComplaintSaving(true);
    setError('');
    try {
      await api.createComplaint(token, {
        subject: complaintSubject,
        description: complaintDescription,
        orderId: complaintOrderId,
      });
      setComplaintOrderId(null);
      setComplaintSubject('');
      setComplaintDescription('');
      setBannerMsg('Complaint submitted to StreetBite Admin support.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit complaint.');
    } finally {
      setComplaintSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Order History & Reviews</h2>
          <p className="text-sm text-[#7A5441]">
            Only real orders placed by your account appear here.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setComplaintOrderId('');
              setComplaintSubject('');
              setComplaintDescription('');
            }}
            className="min-h-[44px] px-4 rounded-xl border border-[#E5D1B8] bg-white hover:bg-[#FAF3E8] text-xs font-semibold text-[#2A160D]"
          >
            Report an Issue
          </button>
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-[#E5D1B8] bg-white hover:bg-[#FAF3E8] flex items-center gap-1.5 text-xs font-semibold"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {bannerMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{bannerMsg}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Inline Complaint Composer */}
      {complaintOrderId !== null && (
        <form
          onSubmit={handleSubmitComplaint}
          className="p-5 rounded-2xl bg-white border border-[#E5D1B8] space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base">Submit Support Complaint</h3>
            <button
              type="button"
              onClick={() => setComplaintOrderId(null)}
              className="text-xs font-semibold text-[#7A5441] hover:text-[#2A160D]"
            >
              Cancel
            </button>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">Subject</label>
            <input
              type="text"
              required
              value={complaintSubject}
              onChange={(e) => setComplaintSubject(e.target.value)}
              placeholder="e.g. Missing item or late rider delivery"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4A2C1D] mb-1">Details</label>
            <textarea
              required
              rows={3}
              value={complaintDescription}
              onChange={(e) => setComplaintDescription(e.target.value)}
              placeholder="Describe what happened so our Admin team can resolve it..."
              className="w-full p-3.5 rounded-xl bg-[#FFFBF5] border border-[#E5D1B8] text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={complaintSaving}
            className="min-h-[44px] px-5 rounded-xl bg-[#2A160D] text-white text-xs font-semibold"
          >
            {complaintSaving ? 'Sending...' : 'Send Complaint to Admin'}
          </button>
        </form>
      )}

      {/* Orders List */}
      {orders.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white border border-[#E5D1B8] text-center space-y-2">
          <p className="font-semibold text-[#2A160D]">No orders placed yet</p>
          <p className="text-sm text-[#7A5441]">
            Browse Pakistani street food stalls on the Explore tab to place your first Cash on
            Delivery or Self-Pickup order.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const canReview =
              ['delivered', 'completed'].includes(order.status) && !order.hasReview;
            return (
              <article
                key={order.id}
                className="p-5 rounded-2xl bg-white border border-[#E5D1B8] space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-[#7A5441] font-mono tabular-nums">
                      {order.orderCode} · {new Date(order.createdAt).toLocaleString()}
                    </p>
                    <h3 className="text-lg font-bold text-[#2A160D]">{order.stallName}</h3>
                    <p className="text-xs text-[#4A2C1D]">
                      {order.fulfillmentType === 'self_pickup'
                        ? 'Self-Pickup'
                        : 'Independent Rider Delivery'}{' '}
                      · Cash on Delivery
                      {order.riderName ? ` · Rider: ${order.riderName}` : ''}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-[#EA580C] tabular-nums">
                      PKR {order.totalPkr}
                    </p>
                    <p className="text-xs font-semibold text-[#2A160D] mt-0.5">
                      {STATUS_LABEL[order.status] || order.status}
                    </p>
                  </div>
                </div>

                <ul className="text-sm text-[#4A2C1D] space-y-1 border-t border-b border-[#E5D1B8] py-2.5">
                  {order.items.map((item) => (
                    <li key={item.id} className="flex justify-between tabular-nums">
                      <span>
                        {item.quantity} × {item.itemName}
                      </span>
                      <span>PKR {item.unitPricePkr * item.quantity}</span>
                    </li>
                  ))}
                </ul>

                {order.rejectionReason && (
                  <p className="text-xs text-red-700">
                    Rejection note: {order.rejectionReason}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {order.status === 'placed' && (
                    <button
                      type="button"
                      onClick={() => handleCancel(order.id)}
                      className="min-h-[40px] px-3.5 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold"
                    >
                      Cancel Order
                    </button>
                  )}

                  {canReview && (
                    <button
                      type="button"
                      onClick={() => {
                        setReviewingOrderId(order.id);
                        setRating(5);
                        setComment('');
                      }}
                      className="min-h-[40px] px-4 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Star className="w-3.5 h-3.5" />
                      <span>Leave Review</span>
                    </button>
                  )}

                  {order.hasReview && (
                    <span className="text-xs text-emerald-700 font-medium">
                      Reviewed by you
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setComplaintOrderId(order.id);
                      setComplaintSubject(`Issue with order ${order.orderCode}`);
                      setComplaintDescription('');
                    }}
                    className="min-h-[40px] px-3.5 rounded-xl border border-[#E5D1B8] text-[#4A2C1D] hover:bg-[#FAF3E8] text-xs font-semibold ml-auto"
                  >
                    Report Issue
                  </button>
                </div>

                {reviewingOrderId === order.id && (
                  <form
                    onSubmit={handleSubmitReview}
                    className="mt-3 p-4 rounded-xl bg-[#FAF3E8] border border-[#E5D1B8] space-y-3"
                  >
                    <p className="text-xs font-bold text-[#2A160D]">
                      Rate {order.stallName}
                    </p>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          className={`min-h-[40px] min-w-[40px] rounded-lg border text-xs font-bold ${
                            rating >= star
                              ? 'bg-[#EA580C] border-[#EA580C] text-white'
                              : 'bg-white border-[#E5D1B8] text-[#4A2C1D]'
                          }`}
                        >
                          {star}★
                        </button>
                      ))}
                    </div>
                    <textarea
                      required
                      rows={2}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="How was the taste, spice level, and packaging?"
                      className="w-full p-3 rounded-xl bg-white border border-[#E5D1B8] text-sm"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={reviewSaving}
                        className="min-h-[40px] px-4 rounded-xl bg-[#2A160D] text-white text-xs font-semibold"
                      >
                        {reviewSaving ? 'Submitting...' : 'Submit Verified Review'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setReviewingOrderId(null)}
                        className="min-h-[40px] px-3 text-xs font-semibold text-[#7A5441]"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* User's Complaints */}
      {complaints.length > 0 && (
        <section className="space-y-3 pt-4 border-t border-[#E5D1B8]">
          <h3 className="text-lg font-bold">Your Support Complaints</h3>
          <div className="space-y-2.5">
            {complaints.map((c) => (
              <div
                key={c.id}
                className="p-4 rounded-xl bg-white border border-[#E5D1B8] space-y-1 text-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#2A160D]">{c.subject}</span>
                  <span className="text-xs font-semibold text-[#EA580C] uppercase">
                    {c.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-xs text-[#4A2C1D]">{c.description}</p>
                {c.adminNote && (
                  <p className="text-xs text-emerald-800 pt-1">
                    Admin response: {c.adminNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
