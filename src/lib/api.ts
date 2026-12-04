import type {
  ApprovalStatus,
  Complaint,
  ComplaintStatus,
  FulfillmentType,
  GalleryScene,
  LocationArea,
  MenuItem,
  Order,
  OrderStatus,
  PublicUser,
  Review,
  Stall,
  UserRole,
} from '../types';

export interface StallWithMenu extends Stall {
  distanceKm: number | null;
  menuItems: MenuItem[];
}

export interface VendorDashboardData {
  stalls: Stall[];
  activeStall: Stall | null;
  menuItems: MenuItem[];
  orders: Order[];
  sales: {
    totalOrders: number;
    completedOrders: number;
    grossSalesPkr: number;
    commissionPkr: number;
    netEarningsPkr: number;
  };
}

export interface RiderDeliveriesData {
  assigned: Order[];
  available: Order[];
  stats: {
    completedCount: number;
    activeCount: number;
    totalEarningsPkr: number;
  };
}

export interface AdminOverviewData {
  users: PublicUser[];
  stalls: Stall[];
  menuItems: MenuItem[];
  galleryScenes: GalleryScene[];
  orders: Order[];
  riders: PublicUser[];
  complaints: Complaint[];
  settings: {
    defaultCommissionRate: number;
  };
  metrics: {
    totalUsers: number;
    pendingStalls: number;
    totalOrders: number;
    openComplaints: number;
    totalGmvPkr: number;
    totalCommissionPkr: number;
  };
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  health: () =>
    request<{
      ok: boolean;
      mode: string;
      supabaseConfigured: boolean;
      googleMapsConfigured: boolean;
    }>('/api/health'),

  locations: () =>
    request<{ locations: LocationArea[]; categories: string[] }>('/api/locations'),

  adminStatus: () =>
    request<{ adminClaimed: boolean; envPasscodeConfigured: boolean }>(
      '/api/auth/admin-status'
    ),

  claimAdmin: (payload: { email: string; fullName: string; password: string }) =>
    request<{ token: string; user: PublicUser }>('/api/auth/claim-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  signup: (payload: {
    email: string;
    password: string;
    fullName: string;
    phone: string;
    role: Exclude<UserRole, 'admin'>;
    city: string;
    area: string;
  }) =>
    request<{ token: string; user: PublicUser }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ token: string; user: PublicUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  demoLogin: (role: Exclude<UserRole, 'admin'>) =>
    request<{ token: string; user: PublicUser }>('/api/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),

  me: (token: string) => request<{ user: PublicUser }>('/api/auth/me', {}, token),

  getStalls: (params: {
    q?: string;
    category?: string;
    city?: string;
    area?: string;
    lat?: number | null;
    lng?: number | null;
    nearbyOnly?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.category && params.category !== 'All') qs.set('category', params.category);
    if (params.city && params.city !== 'All Cities') qs.set('city', params.city);
    if (params.area && params.area !== 'All Areas') qs.set('area', params.area);
    if (params.lat != null && params.lng != null) {
      qs.set('lat', String(params.lat));
      qs.set('lng', String(params.lng));
    }
    if (params.nearbyOnly) qs.set('nearbyOnly', 'true');
    const query = qs.toString();
    return request<{ stalls: StallWithMenu[]; galleryScenes: GalleryScene[] }>(
      `/api/stalls${query ? `?${query}` : ''}`
    );
  },

  getStallDetail: (stallId: string) =>
    request<{ stall: Stall; menuItems: MenuItem[]; reviews: Review[] }>(
      `/api/stalls/${encodeURIComponent(stallId)}`
    ),

  getFavourites: (token: string) =>
    request<{ favouriteStallIds: string[] }>('/api/favourites', {}, token),

  toggleFavourite: (token: string, stallId: string) =>
    request<{ stallId: string; favourited: boolean }>(
      `/api/favourites/${encodeURIComponent(stallId)}`,
      { method: 'POST' },
      token
    ),

  createOrder: (
    token: string,
    payload: {
      stallId: string;
      fulfillmentType: FulfillmentType;
      deliveryAddress: string;
      deliveryArea: string;
      customerPhone: string;
      notes: string;
      items: Array<{ menuItemId: string; quantity: number }>;
    }
  ) =>
    request<{ order: Order }>(
      '/api/orders',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  getMyOrders: (token: string) => request<{ orders: Order[] }>('/api/orders/mine', {}, token),

  cancelOrder: (token: string, orderId: string) =>
    request<{ order: Order }>(
      `/api/orders/${encodeURIComponent(orderId)}/cancel`,
      { method: 'POST' },
      token
    ),

  submitReview: (
    token: string,
    orderId: string,
    payload: { rating: number; comment: string }
  ) =>
    request<{ review: Review }>(
      `/api/orders/${encodeURIComponent(orderId)}/review`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  createComplaint: (
    token: string,
    payload: { subject: string; description: string; orderId?: string | null }
  ) =>
    request<{ complaint: Complaint }>(
      '/api/complaints',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  getMyComplaints: (token: string) =>
    request<{ complaints: Complaint[] }>('/api/complaints/mine', {}, token),

  // Vendor
  vendorDashboard: (token: string, stallId?: string) =>
    request<VendorDashboardData>(
      `/api/vendor/dashboard${stallId ? `?stallId=${encodeURIComponent(stallId)}` : ''}`,
      {},
      token
    ),

  registerStall: (
    token: string,
    payload: {
      name: string;
      description: string;
      city: string;
      area: string;
      address: string;
      category: string;
      prepTimeMins: number;
      deliveryFeePkr: number;
      selfPickupEnabled: boolean;
    }
  ) =>
    request<{ stall: Stall }>(
      '/api/vendor/stall',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateStall: (token: string, payload: Partial<Stall> & { stallId?: string }) =>
    request<{ stall: Stall }>(
      '/api/vendor/stall',
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  addMenuItem: (
    token: string,
    payload: {
      stallId?: string;
      name: string;
      description: string;
      category: string;
      pricePkr: number;
      spiceLevel: string;
      isAvailable: boolean;
    }
  ) =>
    request<{ menuItem: MenuItem }>(
      '/api/vendor/menu',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateMenuItem: (
    token: string,
    itemId: string,
    payload: Partial<Pick<MenuItem, 'name' | 'description' | 'pricePkr' | 'isAvailable' | 'spiceLevel'>>
  ) =>
    request<{ menuItem: MenuItem }>(
      `/api/vendor/menu/${encodeURIComponent(itemId)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  deleteMenuItem: (token: string, itemId: string) =>
    request<{ deleted: boolean }>(
      `/api/vendor/menu/${encodeURIComponent(itemId)}`,
      { method: 'DELETE' },
      token
    ),

  vendorUpdateOrder: (
    token: string,
    orderId: string,
    payload: { status: OrderStatus; rejectionReason?: string }
  ) =>
    request<{ order: Order }>(
      `/api/vendor/orders/${encodeURIComponent(orderId)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  // Rider
  riderDeliveries: (token: string) =>
    request<RiderDeliveriesData>('/api/rider/deliveries', {}, token),

  riderClaimDelivery: (token: string, orderId: string) =>
    request<{ order: Order }>(
      `/api/rider/deliveries/${encodeURIComponent(orderId)}/claim`,
      { method: 'POST' },
      token
    ),

  riderUpdateStatus: (
    token: string,
    orderId: string,
    status: 'picked_up' | 'on_the_way' | 'delivered'
  ) =>
    request<{ order: Order }>(
      `/api/rider/deliveries/${encodeURIComponent(orderId)}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      token
    ),

  // Admin
  adminOverview: (token: string) =>
    request<AdminOverviewData>('/api/admin/overview', {}, token),

  adminApproveStall: (token: string, stallId: string, approvalStatus: ApprovalStatus) =>
    request<{ stall: Stall }>(
      `/api/admin/stalls/${encodeURIComponent(stallId)}/approval`,
      { method: 'PATCH', body: JSON.stringify({ approvalStatus }) },
      token
    ),

  adminUpdateUser: (
    token: string,
    userId: string,
    payload: { isActive?: boolean; role?: Exclude<UserRole, 'admin'> }
  ) =>
    request<{ user: PublicUser }>(
      `/api/admin/users/${encodeURIComponent(userId)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  adminAssignRider: (token: string, orderId: string, riderId: string) =>
    request<{ order: Order }>(
      `/api/admin/orders/${encodeURIComponent(orderId)}/assign-rider`,
      { method: 'PATCH', body: JSON.stringify({ riderId }) },
      token
    ),

  adminUpdateCommission: (token: string, defaultCommissionRate: number) =>
    request<{ settings: { defaultCommissionRate: number } }>(
      '/api/admin/settings/commission',
      { method: 'PATCH', body: JSON.stringify({ defaultCommissionRate }) },
      token
    ),

  adminUpdateComplaint: (
    token: string,
    complaintId: string,
    payload: { status: ComplaintStatus; adminNote?: string }
  ) =>
    request<{ complaint: Complaint }>(
      `/api/admin/complaints/${encodeURIComponent(complaintId)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  // Owner-Only Catalog, Photos, Prices & Custom Locations
  adminUploadImage: (token: string, dataUrl: string) =>
    request<{ imageUrl: string }>(
      '/api/admin/upload-image',
      { method: 'POST', body: JSON.stringify({ dataUrl }) },
      token
    ),

  adminCreateStall: (
    token: string,
    payload: {
      name: string;
      description?: string;
      city: string;
      area: string;
      address: string;
      category: string;
      prepTimeMins: number;
      deliveryFeePkr: number;
      selfPickupEnabled: boolean;
      coverImage?: string;
      galleryImages?: string[];
    }
  ) =>
    request<{ stall: Stall }>(
      '/api/admin/stalls',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  adminUpdateStall: (token: string, stallId: string, payload: Partial<Stall>) =>
    request<{ stall: Stall }>(
      `/api/admin/stalls/${encodeURIComponent(stallId)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  adminDeleteStall: (token: string, stallId: string) =>
    request<{ deleted: boolean }>(
      `/api/admin/stalls/${encodeURIComponent(stallId)}`,
      { method: 'DELETE' },
      token
    ),

  adminAddMenuItem: (
    token: string,
    payload: {
      stallId: string;
      name: string;
      description?: string;
      category: string;
      pricePkr: number;
      spiceLevel: string;
      isAvailable: boolean;
      imageUrl?: string;
      whereToFind?: string;
    }
  ) =>
    request<{ menuItem: MenuItem }>(
      '/api/admin/menu',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  adminUpdateMenuItem: (
    token: string,
    itemId: string,
    payload: Partial<
      Pick<
        MenuItem,
        'name' | 'description' | 'category' | 'pricePkr' | 'isAvailable' | 'spiceLevel' | 'imageUrl' | 'whereToFind'
      >
    >
  ) =>
    request<{ menuItem: MenuItem }>(
      `/api/admin/menu/${encodeURIComponent(itemId)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  adminDeleteMenuItem: (token: string, itemId: string) =>
    request<{ deleted: boolean }>(
      `/api/admin/menu/${encodeURIComponent(itemId)}`,
      { method: 'DELETE' },
      token
    ),

  adminAddGalleryScene: (
    token: string,
    payload: {
      imageUrl: string;
      title: string;
      locationText: string;
      stallId: string;
      city?: string;
      area?: string;
    }
  ) =>
    request<{ scene: GalleryScene }>(
      '/api/admin/gallery',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  adminDeleteGalleryScene: (token: string, sceneId: string) =>
    request<{ deleted: boolean }>(
      `/api/admin/gallery/${encodeURIComponent(sceneId)}`,
      { method: 'DELETE' },
      token
    ),
};
