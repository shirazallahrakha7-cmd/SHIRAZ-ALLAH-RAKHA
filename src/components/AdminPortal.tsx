import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ImagePlus,
  MapPin,
  Plus,
  RefreshCw,
  Save,
  Shield,
  Store,
  Trash2,
  Utensils,
} from 'lucide-react';
import { api, type AdminOverviewData } from '../lib/api';
import { FoodFrameImage } from './FoodFrameImage';
import type {
  ApprovalStatus,
  ComplaintStatus,
  MenuItem,
  PublicUser,
  Stall,
  UserRole,
} from '../types';

interface AdminPortalProps {
  token: string | null;
  currentUser: PublicUser | null;
  onRequireAdminAuth: () => void;
  onRefreshPublicStalls: () => void;
}

const CATEGORIES = [
  'Bun Kebab & Rolls',
  'Biryani & Pulao',
  'BBQ & Kebabs',
  'Chaat & Snacks',
  'Chai & Paratha',
  'Sweets & Desserts',
];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected image file.'));
    reader.readAsDataURL(file);
  });
}

export function AdminPortal({
  token,
  currentUser,
  onRequireAdminAuth,
  onRefreshPublicStalls,
}: AdminPortalProps) {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [tab, setTab] = useState<
    'catalog' | 'stalls' | 'orders' | 'users' | 'commissions' | 'complaints'
  >('catalog');
  const [catalogSection, setCatalogSection] = useState<'dishes' | 'locations' | 'gallery'>(
    'dishes'
  );
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [commissionPct, setCommissionPct] = useState('12');
  const [riderPick, setRiderPick] = useState<Record<string, string>>({});
  const [complaintNotes, setComplaintNotes] = useState<Record<string, string>>({});

  // Filter for dishes inside catalog studio
  const [dishStallFilter, setDishStallFilter] = useState<string>('all');

  // Add New Dish state
  const [newDishStallId, setNewDishStallId] = useState('');
  const [newDishName, setNewDishName] = useState('');
  const [newDishPrice, setNewDishPrice] = useState('');
  const [newDishCategory, setNewDishCategory] = useState(CATEGORIES[0]);
  const [newDishSpice, setNewDishSpice] = useState<MenuItem['spiceLevel']>('Medium');
  const [newDishWhereToFind, setNewDishWhereToFind] = useState('');
  const [newDishDescription, setNewDishDescription] = useState('');
  const [newDishImage, setNewDishImage] = useState('');

  // Editable existing dishes state
  const [dishEdits, setDishEdits] = useState<
    Record<
      string,
      {
        name: string;
        pricePkr: string;
        whereToFind: string;
        imageUrl: string;
        isAvailable: boolean;
      }
    >
  >({});

  // Add New Stall / Food Spot state
  const [newStallName, setNewStallName] = useState('');
  const [newStallCity, setNewStallCity] = useState('Karachi');
  const [newStallArea, setNewStallArea] = useState('');
  const [newStallAddress, setNewStallAddress] = useState('');
  const [newStallCategory, setNewStallCategory] = useState(CATEGORIES[0]);
  const [newStallFee, setNewStallFee] = useState('100');
  const [newStallPrep, setNewStallPrep] = useState('18');
  const [newStallDescription, setNewStallDescription] = useState('');
  const [newStallCover, setNewStallCover] = useState('');

  // Editable existing stalls state
  const [stallEdits, setStallEdits] = useState<
    Record<
      string,
      {
        name: string;
        city: string;
        area: string;
        address: string;
        deliveryFeePkr: string;
        coverImage: string;
        isOpen: boolean;
      }
    >
  >({});

  // Add New Food Street Gallery Photo state
  const [newSceneTitle, setNewSceneTitle] = useState('');
  const [newSceneLocation, setNewSceneLocation] = useState('');
  const [newSceneStallId, setNewSceneStallId] = useState('');
  const [newSceneImage, setNewSceneImage] = useState('');

  const isAdmin = currentUser?.role === 'admin';

  const syncEditBuffers = useCallback((res: AdminOverviewData) => {
    const nextDishEdits: Record<
      string,
      {
        name: string;
        pricePkr: string;
        whereToFind: string;
        imageUrl: string;
        isAvailable: boolean;
      }
    > = {};
    for (const item of res.menuItems) {
      nextDishEdits[item.id] = {
        name: item.name,
        pricePkr: String(item.pricePkr),
        whereToFind: item.whereToFind ?? '',
        imageUrl: item.imageUrl ?? '',
        isAvailable: item.isAvailable,
      };
    }
    setDishEdits(nextDishEdits);

    const nextStallEdits: Record<
      string,
      {
        name: string;
        city: string;
        area: string;
        address: string;
        deliveryFeePkr: string;
        coverImage: string;
        isOpen: boolean;
      }
    > = {};
    for (const stall of res.stalls) {
      nextStallEdits[stall.id] = {
        name: stall.name,
        city: stall.city,
        area: stall.area,
        address: stall.address,
        deliveryFeePkr: String(stall.deliveryFeePkr),
        coverImage: stall.coverImage ?? '',
        isOpen: stall.isOpen,
      };
    }
    setStallEdits(nextStallEdits);

    if (res.stalls.length > 0) {
      setNewDishStallId((prev) => prev || res.stalls[0].id);
      setNewSceneStallId((prev) => prev || res.stalls[0].id);
    }
  }, []);

  const loadOverview = useCallback(async () => {
    if (!token || !isAdmin) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.adminOverview(token);
      setData(res);
      syncEditBuffers(res);
      setCommissionPct(String(Math.round(res.settings.defaultCommissionRate * 1000) / 10));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load owner console.');
    } finally {
      setLoading(false);
    }
  }, [token, isAdmin, syncEditBuffers]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (!token || !currentUser || !isAdmin) {
    return (
      <div className="max-w-lg mx-auto my-10 p-6 sm:p-8 rounded-3xl bg-white border border-[#E8D4B8] shadow-sm text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#FDF1E0] border border-[#E8D4B8] flex items-center justify-center mx-auto">
          <Shield className="w-7 h-7 text-[#EA580C]" />
        </div>
        <h2 className="text-xl font-extrabold text-[#231109]">Owner-Only Admin Studio</h2>
        <p className="text-sm text-[#4A2515] leading-relaxed">
          Sirf app owner is section ko access kar sakte hain. Yahan se aap pictures, prices, aur
          custom jagah (locations) add ya remove kar sakte hain, aur vendors, riders, aur orders
          manage kar sakte hain.
        </p>
        <button
          type="button"
          onClick={onRequireAdminAuth}
          className="min-h-[48px] px-6 rounded-xl bg-gradient-to-r from-[#EA580C] to-[#D97706] hover:from-[#C2410C] hover:to-[#B45309] text-white text-sm font-bold shadow-sm transition-all"
        >
          Owner Sign In / Claim Access
        </button>
      </div>
    );
  }

  const uploadPhotoFile = async (
    file: File,
    onDone: (uploadedUrl: string) => void,
    key: string
  ) => {
    setError('');
    setNotice('');
    setBusyKey(key);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await api.adminUploadImage(token, dataUrl);
      onDone(res.imageUrl);
      setNotice('Picture uploaded successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setBusyKey('');
    }
  };

  const handleCreateDish = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const price = Number(newDishPrice);
    if (!newDishStallId || newDishName.trim().length < 2 || !Number.isFinite(price) || price <= 0) {
      setError('Select a stall and enter a valid dish name and PKR price.');
      return;
    }
    setBusyKey('create-dish');
    try {
      await api.adminAddMenuItem(token, {
        stallId: newDishStallId,
        name: newDishName.trim(),
        description: newDishDescription.trim() || undefined,
        category: newDishCategory,
        pricePkr: Math.round(price),
        spiceLevel: newDishSpice,
        isAvailable: true,
        imageUrl: newDishImage.trim() || undefined,
        whereToFind: newDishWhereToFind.trim() || undefined,
      });
      setNewDishName('');
      setNewDishPrice('');
      setNewDishWhereToFind('');
      setNewDishDescription('');
      setNewDishImage('');
      setNotice('New dish, price & location added to GALI KA ZAIQA!');
      await loadOverview();
      onRefreshPublicStalls();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add dish.');
    } finally {
      setBusyKey('');
    }
  };

  const handleSaveDish = async (itemId: string) => {
    const draft = dishEdits[itemId];
    if (!draft) return;
    const price = Number(draft.pricePkr);
    if (!Number.isFinite(price) || price <= 0) {
      setError('Enter a valid positive PKR price.');
      return;
    }
    setError('');
    setNotice('');
    setBusyKey(`save-dish-${itemId}`);
    try {
      await api.adminUpdateMenuItem(token, itemId, {
        name: draft.name.trim(),
        pricePkr: Math.round(price),
        whereToFind: draft.whereToFind.trim(),
        imageUrl: draft.imageUrl.trim(),
        isAvailable: draft.isAvailable,
      });
      setNotice(`Updated "${draft.name}".`);
      await loadOverview();
      onRefreshPublicStalls();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update dish.');
    } finally {
      setBusyKey('');
    }
  };

  const handleDeleteDish = async (item: MenuItem) => {
    setError('');
    setNotice('');
    setBusyKey(`del-dish-${item.id}`);
    try {
      await api.adminDeleteMenuItem(token, item.id);
      setNotice(`Removed "${item.name}".`);
      await loadOverview();
      onRefreshPublicStalls();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete dish.');
    } finally {
      setBusyKey('');
    }
  };

  const handleCreateStall = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (newStallName.trim().length < 2 || newStallAddress.trim().length < 3) {
      setError('Enter a stall name and exact custom street/bazaar location.');
      return;
    }
    setBusyKey('create-stall');
    try {
      await api.adminCreateStall(token, {
        name: newStallName.trim(),
        description: newStallDescription.trim() || undefined,
        city: newStallCity.trim() || 'Karachi',
        area: newStallArea.trim() || 'Main Bazaar',
        address: newStallAddress.trim(),
        category: newStallCategory,
        prepTimeMins: Number(newStallPrep) || 18,
        deliveryFeePkr: Number(newStallFee) || 100,
        selfPickupEnabled: true,
        coverImage: newStallCover.trim() || undefined,
      });
      setNewStallName('');
      setNewStallArea('');
      setNewStallAddress('');
      setNewStallDescription('');
      setNewStallCover('');
      setNotice('New stall & custom location published live!');
      await loadOverview();
      onRefreshPublicStalls();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add stall.');
    } finally {
      setBusyKey('');
    }
  };

  const handleSaveStall = async (stallId: string) => {
    const draft = stallEdits[stallId];
    if (!draft) return;
    setError('');
    setNotice('');
    setBusyKey(`save-stall-${stallId}`);
    try {
      await api.adminUpdateStall(token, stallId, {
        name: draft.name.trim(),
        city: draft.city.trim(),
        area: draft.area.trim(),
        address: draft.address.trim(),
        deliveryFeePkr: Number(draft.deliveryFeePkr) || 0,
        coverImage: draft.coverImage.trim(),
        isOpen: draft.isOpen,
      });
      setNotice(`Updated stall "${draft.name}" location & photo.`);
      await loadOverview();
      onRefreshPublicStalls();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update stall.');
    } finally {
      setBusyKey('');
    }
  };

  const handleDeleteStall = async (stall: Stall) => {
    setError('');
    setNotice('');
    setBusyKey(`del-stall-${stall.id}`);
    try {
      await api.adminDeleteStall(token, stall.id);
      setNotice(`Removed stall "${stall.name}".`);
      await loadOverview();
      onRefreshPublicStalls();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove stall.');
    } finally {
      setBusyKey('');
    }
  };

  const handleAddGalleryScene = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (
      !newSceneImage.trim() ||
      newSceneTitle.trim().length < 2 ||
      newSceneLocation.trim().length < 2 ||
      !newSceneStallId
    ) {
      setError('Upload a photo and fill title, custom location text, and linked stall.');
      return;
    }
    const linkedStall = data?.stalls.find((s) => s.id === newSceneStallId);
    setBusyKey('create-scene');
    try {
      await api.adminAddGalleryScene(token, {
        imageUrl: newSceneImage.trim(),
        title: newSceneTitle.trim(),
        locationText: newSceneLocation.trim(),
        stallId: newSceneStallId,
        city: linkedStall?.city,
        area: linkedStall?.area,
      });
      setNewSceneTitle('');
      setNewSceneLocation('');
      setNewSceneImage('');
      setNotice('Photo added to Muhalla Folder gallery!');
      await loadOverview();
      onRefreshPublicStalls();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add gallery photo.');
    } finally {
      setBusyKey('');
    }
  };

  const handleDeleteGalleryScene = async (sceneId: string) => {
    setError('');
    setNotice('');
    setBusyKey(`del-scene-${sceneId}`);
    try {
      await api.adminDeleteGalleryScene(token, sceneId);
      setNotice('Picture removed from gallery.');
      await loadOverview();
      onRefreshPublicStalls();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete gallery photo.');
    } finally {
      setBusyKey('');
    }
  };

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

  const filteredMenuItems =
    data?.menuItems.filter((m) => dishStallFilter === 'all' || m.stallId === dishStallFilter) ?? [];
  const stallNameMap = new Map((data?.stalls ?? []).map((s) => [s.id, s.name]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5 rounded-3xl bg-gradient-to-r from-[#231109] to-[#3A1C0F] text-[#FFF9F0] border border-[#5C341E]">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
            Owner-Only Control Studio
          </p>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-0.5">
            GALI KA ZAIQA Admin Operations
          </h2>
          <p className="text-xs text-[#E8D4B8] mt-0.5">Signed in privately as {currentUser.email}</p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          disabled={loading}
          className="min-h-[44px] px-4 rounded-xl border border-[#7A4B2E] bg-[#3A1C0F] hover:bg-[#5C341E] text-[#FFF9F0] text-xs font-semibold flex items-center gap-1.5"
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
            <div className="p-4 rounded-2xl bg-white border border-[#E8D4B8]">
              <p className="text-xs text-[#7A5441]">Live Menu Dishes</p>
              <p className="text-2xl font-extrabold text-[#231109] tabular-nums mt-1">
                {data.menuItems.length}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-[#E8D4B8]">
              <p className="text-xs text-[#7A5441]">Pending Approvals</p>
              <p className="text-2xl font-extrabold text-[#231109] tabular-nums mt-1">
                {data.metrics.pendingStalls}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-[#E8D4B8]">
              <p className="text-xs text-[#7A5441]">Total Orders</p>
              <p className="text-2xl font-extrabold text-[#231109] tabular-nums mt-1">
                {data.metrics.totalOrders}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-[#E8D4B8]">
              <p className="text-xs text-[#7A5441]">Settled Commission</p>
              <p className="text-2xl font-extrabold text-[#EA580C] tabular-nums mt-1">
                PKR {data.metrics.totalCommissionPkr}
              </p>
            </div>
          </div>

          {/* Admin Tabs */}
          <div className="flex overflow-x-auto no-scrollbar gap-1.5 p-1.5 bg-[#FDF1E0] border border-[#E8D4B8] rounded-2xl">
            {(
              [
                { id: 'catalog', label: 'Owner Catalog & Photos' },
                { id: 'stalls', label: `Approvals (${data.stalls.length})` },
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
                className={`min-h-[42px] px-4 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                  tab === t.id
                    ? 'bg-[#EA580C] text-white shadow-sm'
                    : 'text-[#4A2515] hover:text-[#231109] hover:bg-white/60'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* OWNER CATALOG & PHOTOS STUDIO */}
          {tab === 'catalog' && (
            <div className="space-y-6">
              {/* Sub-switcher inside Owner Catalog Studio */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setCatalogSection('dishes')}
                  className={`min-h-[44px] px-4 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition-colors ${
                    catalogSection === 'dishes'
                      ? 'border-[#231109] bg-[#231109] text-[#FFF9F0]'
                      : 'border-[#E8D4B8] bg-white text-[#4A2515] hover:bg-[#FDF1E0]'
                  }`}
                >
                  <Utensils className="w-4 h-4" />
                  <span>Dishes, Prices & Dish Locations ({data.menuItems.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCatalogSection('locations')}
                  className={`min-h-[44px] px-4 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition-colors ${
                    catalogSection === 'locations'
                      ? 'border-[#231109] bg-[#231109] text-[#FFF9F0]'
                      : 'border-[#E8D4B8] bg-white text-[#4A2515] hover:bg-[#FDF1E0]'
                  }`}
                >
                  <MapPin className="w-4 h-4" />
                  <span>Stalls & Custom Places ({data.stalls.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCatalogSection('gallery')}
                  className={`min-h-[44px] px-4 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition-colors ${
                    catalogSection === 'gallery'
                      ? 'border-[#231109] bg-[#231109] text-[#FFF9F0]'
                      : 'border-[#E8D4B8] bg-white text-[#4A2515] hover:bg-[#FDF1E0]'
                  }`}
                >
                  <Camera className="w-4 h-4" />
                  <span>Food Street Gallery ({data.galleryScenes.length})</span>
                </button>
              </div>

              {/* 1. DISHES, PRICES, PHOTOS & CUSTOM WHERE-TO-FIND */}
              {catalogSection === 'dishes' && (
                <div className="space-y-6">
                  {/* Add New Dish Form */}
                  <form
                    onSubmit={handleCreateDish}
                    className="p-5 sm:p-6 rounded-2xl bg-white border border-[#E8D4B8] space-y-4"
                  >
                    <div className="flex items-center gap-2">
                      <Plus className="w-5 h-5 text-[#EA580C]" />
                      <h3 className="text-base font-extrabold text-[#231109]">
                        Add New Item, Price, Picture & Where to Find It
                      </h3>
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#4A2515] mb-1">
                          Stall / Food Spot
                        </label>
                        <select
                          value={newDishStallId}
                          onChange={(e) => setNewDishStallId(e.target.value)}
                          className="w-full min-h-[44px] px-3 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-sm"
                        >
                          {data.stalls.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.area})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#4A2515] mb-1">
                          Dish Name
                        </label>
                        <input
                          type="text"
                          required
                          value={newDishName}
                          onChange={(e) => setNewDishName(e.target.value)}
                          placeholder="e.g. Special Beef Nihari"
                          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#4A2515] mb-1">
                          Price (PKR)
                        </label>
                        <input
                          type="number"
                          required
                          min={1}
                          value={newDishPrice}
                          onChange={(e) => setNewDishPrice(e.target.value)}
                          placeholder="e.g. 350"
                          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-sm tabular-nums"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#4A2515] mb-1">
                          Category & Spice
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                          <select
                            value={newDishCategory}
                            onChange={(e) => setNewDishCategory(e.target.value)}
                            className="min-h-[44px] px-2 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-xs"
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                          <select
                            value={newDishSpice}
                            onChange={(e) =>
                              setNewDishSpice(e.target.value as MenuItem['spiceLevel'])
                            }
                            className="min-h-[44px] px-2 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-xs"
                          >
                            <option value="Mild">Mild</option>
                            <option value="Medium">Medium</option>
                            <option value="Spicy">Spicy</option>
                            <option value="Extra Spicy">Extra Spicy</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#4A2515] mb-1">
                          Kahan se milay gi (Custom Place / Street / Landmark)
                        </label>
                        <input
                          type="text"
                          value={newDishWhereToFind}
                          onChange={(e) => setNewDishWhereToFind(e.target.value)}
                          placeholder="e.g. Burns Road near Fresco Bakery, Stall #4"
                          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#4A2515] mb-1">
                          Short Description (Optional)
                        </label>
                        <input
                          type="text"
                          value={newDishDescription}
                          onChange={(e) => setNewDishDescription(e.target.value)}
                          placeholder="Freshly prepared with desi spices..."
                          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-sm"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <label className="min-h-[44px] px-4 rounded-xl border border-[#E8D4B8] bg-[#FDF1E0] hover:bg-[#F5E0C2] text-xs font-bold text-[#231109] inline-flex items-center gap-2 cursor-pointer">
                        <ImagePlus className="w-4 h-4 text-[#EA580C]" />
                        <span>
                          {busyKey === 'upload-new-dish' ? 'Uploading...' : 'Upload Dish Picture'}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e: ChangeEvent<HTMLInputElement>) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              uploadPhotoFile(file, setNewDishImage, 'upload-new-dish');
                            }
                            e.target.value = '';
                          }}
                        />
                      </label>

                      <input
                        type="text"
                        value={newDishImage}
                        onChange={(e) => setNewDishImage(e.target.value)}
                        placeholder="Or paste photo URL (/uploads/... or https://...)"
                        className="flex-1 min-w-[220px] min-h-[44px] px-3.5 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-xs"
                      />

                      {newDishImage && (
                        <div className="flex items-center gap-2">
                          <div className="w-12 h-12 rounded-xl overflow-hidden border border-[#E8D4B8]">
                            <FoodFrameImage src={newDishImage} alt="Dish preview" containerRatio="square" />
                          </div>
                          <button
                            type="button"
                            onClick={() => setNewDishImage('')}
                            className="min-h-[40px] px-2.5 rounded-lg text-xs text-red-700 hover:bg-red-50 font-semibold"
                          >
                            Clear
                          </button>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={busyKey === 'create-dish'}
                        className="min-h-[44px] px-5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold inline-flex items-center gap-1.5 ml-auto"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Add Item to Menu</span>
                      </button>
                    </div>
                  </form>

                  {/* Filter & Existing Menu List */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-base font-extrabold text-[#231109]">
                        Edit Prices, Pictures & Locations on Existing Items
                      </h3>
                      <select
                        value={dishStallFilter}
                        onChange={(e) => setDishStallFilter(e.target.value)}
                        className="min-h-[42px] px-3.5 rounded-xl bg-white border border-[#E8D4B8] text-xs font-semibold text-[#231109]"
                      >
                        <option value="all">All Stalls ({data.menuItems.length} items)</option>
                        {data.stalls.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-3">
                      {filteredMenuItems.map((item) => {
                        const edit = dishEdits[item.id] ?? {
                          name: item.name,
                          pricePkr: String(item.pricePkr),
                          whereToFind: item.whereToFind ?? '',
                          imageUrl: item.imageUrl ?? '',
                          isAvailable: item.isAvailable,
                        };
                        return (
                          <div
                            key={item.id}
                            className="p-4 rounded-2xl bg-white border border-[#E8D4B8] flex flex-col lg:flex-row lg:items-center gap-4"
                          >
                            <div className="flex items-center gap-3 shrink-0">
                              <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#180B05] border border-[#E8D4B8] shrink-0">
                                <FoodFrameImage
                                  src={edit.imageUrl}
                                  alt={edit.name}
                                  containerRatio="square"
                                />
                              </div>
                              <div className="flex flex-col gap-1.5">
                                <label className="min-h-[36px] px-3 rounded-lg bg-[#FDF1E0] hover:bg-[#F5E0C2] border border-[#E8D4B8] text-[11px] font-bold text-[#231109] inline-flex items-center gap-1.5 cursor-pointer">
                                  <Camera className="w-3.5 h-3.5 text-[#EA580C]" />
                                  <span>Change Photo</span>
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    className="hidden"
                                    onChange={(e: ChangeEvent<HTMLInputElement>) => {
                                      const file = e.target.files?.[0];
                                      if (file) {
                                        uploadPhotoFile(
                                          file,
                                          (url) =>
                                            setDishEdits((prev) => ({
                                              ...prev,
                                              [item.id]: { ...edit, imageUrl: url },
                                            })),
                                          `upload-dish-${item.id}`
                                        );
                                      }
                                      e.target.value = '';
                                    }}
                                  />
                                </label>
                                {edit.imageUrl && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDishEdits((prev) => ({
                                        ...prev,
                                        [item.id]: { ...edit, imageUrl: '' },
                                      }))
                                    }
                                    className="min-h-[34px] px-3 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-[11px] font-semibold"
                                  >
                                    Remove Photo
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="flex-1 grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                              <div>
                                <label className="block text-[11px] font-semibold text-[#7A5441] mb-0.5">
                                  Dish Name ({stallNameMap.get(item.stallId) || 'Stall'})
                                </label>
                                <input
                                  type="text"
                                  value={edit.name}
                                  onChange={(e) =>
                                    setDishEdits((prev) => ({
                                      ...prev,
                                      [item.id]: { ...edit, name: e.target.value },
                                    }))
                                  }
                                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-xs font-semibold"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-semibold text-[#7A5441] mb-0.5">
                                  Price (PKR)
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  value={edit.pricePkr}
                                  onChange={(e) =>
                                    setDishEdits((prev) => ({
                                      ...prev,
                                      [item.id]: { ...edit, pricePkr: e.target.value },
                                    }))
                                  }
                                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-xs font-bold text-[#EA580C] tabular-nums"
                                />
                              </div>

                              <div>
                                <label className="block text-[11px] font-semibold text-[#7A5441] mb-0.5">
                                  Kahan se milay gi (Custom Location)
                                </label>
                                <input
                                  type="text"
                                  value={edit.whereToFind}
                                  onChange={(e) =>
                                    setDishEdits((prev) => ({
                                      ...prev,
                                      [item.id]: { ...edit, whereToFind: e.target.value },
                                    }))
                                  }
                                  placeholder="e.g. Tariq Road near Dupatta Gali"
                                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-xs"
                                />
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setDishEdits((prev) => ({
                                    ...prev,
                                    [item.id]: { ...edit, isAvailable: !edit.isAvailable },
                                  }))
                                }
                                className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold ${
                                  edit.isAvailable
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                    : 'border-amber-200 bg-amber-50 text-amber-800'
                                }`}
                              >
                                {edit.isAvailable ? 'Available' : 'Sold Out'}
                              </button>
                              <button
                                type="button"
                                disabled={busyKey === `save-dish-${item.id}`}
                                onClick={() => handleSaveDish(item.id)}
                                className="min-h-[40px] px-3.5 rounded-xl bg-[#231109] hover:bg-[#3A1C0F] text-white text-xs font-bold inline-flex items-center gap-1.5"
                              >
                                <Save className="w-3.5 h-3.5" />
                                <span>Save</span>
                              </button>
                              <button
                                type="button"
                                disabled={busyKey === `del-dish-${item.id}`}
                                onClick={() => handleDeleteDish(item)}
                                className="min-h-[40px] px-3 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* 2. STALLS & CUSTOM PLACES / ADDRESSES */}
              {catalogSection === 'locations' && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleCreateStall}
                    className="p-5 sm:p-6 rounded-2xl bg-white border border-[#E8D4B8] space-y-4"
                  >
                    <div className="flex items-center gap-2">
                      <Store className="w-5 h-5 text-[#EA580C]" />
                      <h3 className="text-base font-extrabold text-[#231109]">
                        Add New Stall or Custom Street Food Place
                      </h3>
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#4A2515] mb-1">
                          Stall / Shop Name
                        </label>
                        <input
                          type="text"
                          required
                          value={newStallName}
                          onChange={(e) => setNewStallName(e.target.value)}
                          placeholder="e.g. Tariq Road Chaat Point"
                          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#4A2515] mb-1">
                          City (Apni marzi ka shehar)
                        </label>
                        <input
                          type="text"
                          required
                          value={newStallCity}
                          onChange={(e) => setNewStallCity(e.target.value)}
                          placeholder="Karachi"
                          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#4A2515] mb-1">
                          Muhalla Folder (Area / Bazaar)
                        </label>
                        <input
                          type="text"
                          required
                          value={newStallArea}
                          onChange={(e) => setNewStallArea(e.target.value)}
                          placeholder="Soldier Bazar, Burns Road, Hussainabad, Dhoraji"
                          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#4A2515] mb-1">
                          Category
                        </label>
                        <select
                          value={newStallCategory}
                          onChange={(e) => setNewStallCategory(e.target.value)}
                          className="w-full min-h-[44px] px-3 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-sm"
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-[#4A2515] mb-1">
                          Exact Place / Where to Find (Kahan se milay gi)
                        </label>
                        <input
                          type="text"
                          required
                          value={newStallAddress}
                          onChange={(e) => setNewStallAddress(e.target.value)}
                          placeholder="Shop #7, Opposite Main Masjid, Tariq Road, Karachi"
                          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-sm"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-xs font-semibold text-[#4A2515] mb-1">
                            Delivery Fee
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={newStallFee}
                            onChange={(e) => setNewStallFee(e.target.value)}
                            className="w-full min-h-[44px] px-3 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-sm tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#4A2515] mb-1">
                            Prep (min)
                          </label>
                          <input
                            type="number"
                            min={5}
                            value={newStallPrep}
                            onChange={(e) => setNewStallPrep(e.target.value)}
                            className="w-full min-h-[44px] px-3 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-sm tabular-nums"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <label className="min-h-[44px] px-4 rounded-xl border border-[#E8D4B8] bg-[#FDF1E0] hover:bg-[#F5E0C2] text-xs font-bold text-[#231109] inline-flex items-center gap-2 cursor-pointer">
                        <ImagePlus className="w-4 h-4 text-[#EA580C]" />
                        <span>Upload Stall Cover Photo</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e: ChangeEvent<HTMLInputElement>) => {
                            const file = e.target.files?.[0];
                            if (file) uploadPhotoFile(file, setNewStallCover, 'upload-new-stall');
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <input
                        type="text"
                        value={newStallDescription}
                        onChange={(e) => setNewStallDescription(e.target.value)}
                        placeholder="Short description of specialties..."
                        className="flex-1 min-w-[200px] min-h-[44px] px-3.5 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-xs"
                      />
                      {newStallCover && (
                        <div className="w-12 h-12 rounded-xl overflow-hidden border border-[#E8D4B8]">
                          <FoodFrameImage src={newStallCover} alt="Stall preview" containerRatio="square" />
                        </div>
                      )}
                      <button
                        type="submit"
                        disabled={busyKey === 'create-stall'}
                        className="min-h-[44px] px-5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold inline-flex items-center gap-1.5 ml-auto"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Publish Stall</span>
                      </button>
                    </div>
                  </form>

                  <div className="space-y-3">
                    {data.stalls.map((stall) => {
                      const edit = stallEdits[stall.id] ?? {
                        name: stall.name,
                        city: stall.city,
                        area: stall.area,
                        address: stall.address,
                        deliveryFeePkr: String(stall.deliveryFeePkr),
                        coverImage: stall.coverImage ?? '',
                        isOpen: stall.isOpen,
                      };
                      return (
                        <div
                          key={stall.id}
                          className="p-4 rounded-2xl bg-white border border-[#E8D4B8] flex flex-col lg:flex-row lg:items-center gap-4"
                        >
                          <div className="flex items-center gap-3 shrink-0">
                            <div className="w-24 h-20 rounded-xl overflow-hidden bg-[#180B05] border border-[#E8D4B8]">
                              <FoodFrameImage
                                src={edit.coverImage}
                                alt={edit.name}
                                containerRatio="card"
                              />
                            </div>
                            <div className="flex flex-col gap-1.5">
                              <label className="min-h-[34px] px-3 rounded-lg bg-[#FDF1E0] border border-[#E8D4B8] text-[11px] font-bold text-[#231109] inline-flex items-center gap-1 cursor-pointer">
                                <Camera className="w-3.5 h-3.5 text-[#EA580C]" />
                                <span>Swap Cover</span>
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp"
                                  className="hidden"
                                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                                    const file = e.target.files?.[0];
                                    if (file) {
                                      uploadPhotoFile(
                                        file,
                                        (url) =>
                                          setStallEdits((prev) => ({
                                            ...prev,
                                            [stall.id]: { ...edit, coverImage: url },
                                          })),
                                        `upload-stall-${stall.id}`
                                      );
                                    }
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                              {edit.coverImage && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setStallEdits((prev) => ({
                                      ...prev,
                                      [stall.id]: { ...edit, coverImage: '' },
                                    }))
                                  }
                                  className="min-h-[32px] px-2.5 rounded-lg border border-red-200 text-red-700 text-[11px] font-semibold"
                                >
                                  Remove Cover
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="flex-1 grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                            <div>
                              <label className="block text-[11px] font-semibold text-[#7A5441] mb-0.5">
                                Stall Name
                              </label>
                              <input
                                type="text"
                                value={edit.name}
                                onChange={(e) =>
                                  setStallEdits((prev) => ({
                                    ...prev,
                                    [stall.id]: { ...edit, name: e.target.value },
                                  }))
                                }
                                className="w-full min-h-[40px] px-3 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-xs font-semibold"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#7A5441] mb-0.5">
                                City
                              </label>
                              <input
                                type="text"
                                value={edit.city}
                                onChange={(e) =>
                                  setStallEdits((prev) => ({
                                    ...prev,
                                    [stall.id]: { ...edit, city: e.target.value },
                                  }))
                                }
                                className="w-full min-h-[40px] px-3 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#7A5441] mb-0.5">
                                Area / Bazaar
                              </label>
                              <input
                                type="text"
                                value={edit.area}
                                onChange={(e) =>
                                  setStallEdits((prev) => ({
                                    ...prev,
                                    [stall.id]: { ...edit, area: e.target.value },
                                  }))
                                }
                                className="w-full min-h-[40px] px-3 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#7A5441] mb-0.5">
                                Exact Location (Kahan milay ga)
                              </label>
                              <input
                                type="text"
                                value={edit.address}
                                onChange={(e) =>
                                  setStallEdits((prev) => ({
                                    ...prev,
                                    [stall.id]: { ...edit, address: e.target.value },
                                  }))
                                }
                                className="w-full min-h-[40px] px-3 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-xs"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleSaveStall(stall.id)}
                              disabled={busyKey === `save-stall-${stall.id}`}
                              className="min-h-[40px] px-3.5 rounded-xl bg-[#231109] hover:bg-[#3A1C0F] text-white text-xs font-bold inline-flex items-center gap-1"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteStall(stall)}
                              disabled={busyKey === `del-stall-${stall.id}`}
                              className="min-h-[40px] px-3 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. FOOD STREET GALLERY SCENES */}
              {catalogSection === 'gallery' && (
                <div className="space-y-6">
                  <form
                    onSubmit={handleAddGalleryScene}
                    className="p-5 sm:p-6 rounded-2xl bg-white border border-[#E8D4B8] space-y-4"
                  >
                    <h3 className="text-base font-extrabold text-[#231109]">
                      Add Extra Photo to a Muhalla Folder
                    </h3>
                    <div className="grid sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#4A2515] mb-1">
                          Photo Title
                        </label>
                        <input
                          type="text"
                          required
                          value={newSceneTitle}
                          onChange={(e) => setNewSceneTitle(e.target.value)}
                          placeholder="e.g. Tariq Road Spicy Chaat"
                          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#4A2515] mb-1">
                          Custom Location Text
                        </label>
                        <input
                          type="text"
                          required
                          value={newSceneLocation}
                          onChange={(e) => setNewSceneLocation(e.target.value)}
                          placeholder="e.g. Tariq Road, Karachi"
                          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#4A2515] mb-1">
                          Opens Stall When Tapped
                        </label>
                        <select
                          value={newSceneStallId}
                          onChange={(e) => setNewSceneStallId(e.target.value)}
                          className="w-full min-h-[44px] px-3 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-sm"
                        >
                          {data.stalls.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <label className="min-h-[44px] px-4 rounded-xl border border-[#E8D4B8] bg-[#FDF1E0] hover:bg-[#F5E0C2] text-xs font-bold text-[#231109] inline-flex items-center gap-2 cursor-pointer">
                        <ImagePlus className="w-4 h-4 text-[#EA580C]" />
                        <span>Upload Gallery Picture</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e: ChangeEvent<HTMLInputElement>) => {
                            const file = e.target.files?.[0];
                            if (file) uploadPhotoFile(file, setNewSceneImage, 'upload-scene');
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <input
                        type="text"
                        value={newSceneImage}
                        onChange={(e) => setNewSceneImage(e.target.value)}
                        placeholder="Or paste image URL..."
                        className="flex-1 min-w-[200px] min-h-[44px] px-3.5 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-xs"
                      />
                      {newSceneImage && (
                        <div className="w-12 h-12 rounded-xl overflow-hidden border border-[#E8D4B8]">
                          <FoodFrameImage src={newSceneImage} alt="Gallery preview" containerRatio="square" />
                        </div>
                      )}
                      <button
                        type="submit"
                        disabled={busyKey === 'create-scene'}
                        className="min-h-[44px] px-5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold ml-auto"
                      >
                        Add to Muhalla Folder
                      </button>
                    </div>
                  </form>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                    {data.galleryScenes.map((scene) => (
                      <div
                        key={scene.id}
                        className="rounded-2xl bg-white border border-[#E8D4B8] overflow-hidden flex flex-col"
                      >
                        <div className="aspect-[4/3] bg-[#180B05] overflow-hidden">
                          <FoodFrameImage
                            src={scene.imageUrl}
                            alt={scene.title}
                            containerRatio="card"
                          />
                        </div>
                        <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                          <div>
                            <p className="text-xs font-bold text-[#231109] line-clamp-1">
                              {scene.title}
                            </p>
                            <p className="text-[11px] text-[#7A5441] truncate">
                              {scene.locationText}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={busyKey === `del-scene-${scene.id}`}
                            onClick={() => handleDeleteGalleryScene(scene.id)}
                            className="w-full min-h-[38px] rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold inline-flex items-center justify-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove Picture</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Stalls Approval Tab */}
          {tab === 'stalls' && (
            <div className="space-y-3">
              {data.stalls.map((stall) => (
                <div
                  key={stall.id}
                  className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E8D4B8] flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs text-[#7A5441]">
                      {stall.isDemo ? 'Demo Stall · ' : ''}
                      {stall.city}, {stall.area} · Status:{' '}
                      <strong className="uppercase text-[#231109]">{stall.approvalStatus}</strong>
                    </p>
                    <h4 className="font-bold text-base">{stall.name}</h4>
                    <p className="text-xs text-[#4A2515]">{stall.address}</p>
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
                      className="min-h-[40px] px-3.5 rounded-xl border border-[#E8D4B8] text-[#4A2515] hover:bg-[#FDF1E0] text-xs font-semibold"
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
                <div className="p-8 rounded-2xl bg-white border border-[#E8D4B8] text-center text-sm text-[#7A5441]">
                  No orders have been placed yet.
                </div>
              ) : (
                data.orders.map((order) => (
                  <div
                    key={order.id}
                    className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E8D4B8] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-mono text-[#7A5441] tabular-nums">
                        {order.orderCode} · {order.status.replace(/_/g, ' ')} · PKR {order.totalPkr}{' '}
                        (Comm: PKR {order.commissionPkr})
                      </p>
                      <h4 className="font-bold text-sm">
                        {order.customerName} ← {order.stallName}
                      </h4>
                      <p className="text-xs text-[#4A2515]">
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
                          className="min-h-[40px] px-3 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-xs"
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
            <div className="divide-y divide-[#E8D4B8] rounded-2xl bg-white border border-[#E8D4B8] overflow-hidden">
              {data.users.map((user) => (
                <div
                  key={user.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-semibold text-sm text-[#231109]">
                      {user.fullName}{' '}
                      <span className="text-xs font-normal text-[#7A5441]">({user.email})</span>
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
                        className="min-h-[40px] px-2.5 rounded-lg bg-[#FFF9F0] border border-[#E8D4B8] text-xs font-semibold"
                      >
                        <option value="customer">Customer</option>
                        <option value="vendor">Vendor</option>
                        <option value="rider">Rider</option>
                      </select>
                    ) : (
                      <span className="text-xs font-bold uppercase text-[#EA580C] px-2">
                        Owner / Admin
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
              className="max-w-lg p-5 rounded-2xl bg-white border border-[#E8D4B8] space-y-4"
            >
              <h3 className="font-bold text-base">Platform Commission Rate</h3>
              <p className="text-xs text-[#4A2515]">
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
                  className="w-28 min-h-[44px] px-3.5 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-sm font-bold tabular-nums"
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
                <div className="p-8 rounded-2xl bg-white border border-[#E8D4B8] text-center text-sm text-[#7A5441]">
                  No complaints filed yet.
                </div>
              ) : (
                data.complaints.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E8D4B8] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-[#7A5441]">
                          {c.userName} ({c.userRole})
                          {c.orderCode ? ` · Order ${c.orderCode}` : ''}
                        </p>
                        <h4 className="font-bold text-base">{c.subject}</h4>
                        <p className="text-sm text-[#4A2515] mt-1">{c.description}</p>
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
                        className="flex-1 min-w-[200px] min-h-[40px] px-3 rounded-xl bg-[#FFF9F0] border border-[#E8D4B8] text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleComplaintUpdate(c.id, 'in_review')}
                        className="min-h-[40px] px-3 rounded-xl border border-[#E8D4B8] text-xs font-semibold"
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
