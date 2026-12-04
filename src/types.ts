export type UserRole = 'customer' | 'vendor' | 'rider' | 'admin';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export type FulfillmentType = 'delivery' | 'self_pickup';

export type OrderStatus =
  | 'placed'
  | 'accepted'
  | 'preparing'
  | 'ready_for_pickup'
  | 'picked_up'
  | 'on_the_way'
  | 'delivered'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export type ComplaintStatus = 'open' | 'in_review' | 'resolved' | 'dismissed';

export interface PublicUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  city: string;
  area: string;
  isActive: boolean;
  isDemo: boolean;
  createdAt: string;
}

export interface Stall {
  id: string;
  vendorId: string;
  name: string;
  slug: string;
  description: string;
  city: string;
  area: string;
  address: string;
  latitude: number;
  longitude: number;
  category: string;
  prepTimeMins: number;
  deliveryFeePkr: number;
  selfPickupEnabled: boolean;
  codEnabled: boolean;
  approvalStatus: ApprovalStatus;
  isOpen: boolean;
  isDemo: boolean;
  coverImage: string;
  galleryImages?: string[];
  createdAt: string;
  // Computed strictly from real submitted reviews (0 = no fake ratings)
  averageRating: number | null;
  reviewCount: number;
}

export interface MenuItem {
  id: string;
  stallId: string;
  name: string;
  description: string;
  category: string;
  pricePkr: number;
  isAvailable: boolean;
  spiceLevel: 'Mild' | 'Medium' | 'Spicy' | 'Extra Spicy';
  imageUrl: string;
  whereToFind?: string;
  isDemo: boolean;
  createdAt: string;
}

export interface GalleryScene {
  id: string;
  imageUrl: string;
  title: string;
  locationText: string;
  stallId: string;
  city?: string;
  area?: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  menuItemId: string;
  itemName: string;
  unitPricePkr: number;
  quantity: number;
}

export interface Order {
  id: string;
  orderCode: string;
  customerId: string;
  customerName: string;
  stallId: string;
  stallName: string;
  stallArea: string;
  stallCity: string;
  riderId: string | null;
  riderName: string | null;
  fulfillmentType: FulfillmentType;
  paymentMethod: 'cash_on_delivery';
  deliveryAddress: string;
  deliveryArea: string;
  customerPhone: string;
  notes: string;
  subtotalPkr: number;
  deliveryFeePkr: number;
  commissionRate: number;
  commissionPkr: number;
  totalPkr: number;
  status: OrderStatus;
  rejectionReason: string | null;
  items: OrderItem[];
  hasReview: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  orderId: string;
  customerId: string;
  customerName: string;
  stallId: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface Complaint {
  id: string;
  orderId: string | null;
  orderCode: string | null;
  userId: string;
  userName: string;
  userRole: UserRole;
  subject: string;
  description: string;
  status: ComplaintStatus;
  adminNote: string | null;
  createdAt: string;
}

export interface CartItem {
  menuItem: MenuItem;
  stall: Stall;
  quantity: number;
}

export interface LocationArea {
  city: string;
  area: string;
  lat: number;
  lng: number;
}
