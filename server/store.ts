import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  Complaint,
  LocationArea,
  MenuItem,
  Order,
  PublicUser,
  Review,
  Stall,
  UserRole,
} from '../src/types.ts';
import { hashPassword } from './auth.ts';

export interface StoredUser extends PublicUser {
  passwordHash: string;
}

export interface StoredStall extends Omit<Stall, 'averageRating' | 'reviewCount'> {}

export interface DatabaseState {
  users: StoredUser[];
  stalls: StoredStall[];
  menuItems: MenuItem[];
  favourites: Array<{ userId: string; stallId: string }>;
  orders: Order[];
  reviews: Review[];
  complaints: Complaint[];
  settings: {
    defaultCommissionRate: number;
  };
}

export const PAKISTAN_LOCATIONS: LocationArea[] = [
  { city: 'Karachi', area: 'Burns Road', lat: 24.8569, lng: 67.0149 },
  { city: 'Karachi', area: 'Saddar', lat: 24.8607, lng: 67.0291 },
  { city: 'Karachi', area: 'Clifton', lat: 24.8138, lng: 67.0299 },
  { city: 'Karachi', area: 'Gulshan-e-Iqbal', lat: 24.9204, lng: 67.0942 },
  { city: 'Karachi', area: 'DHA Phase 6', lat: 24.7937, lng: 67.0644 },
  { city: 'Lahore', area: 'Lakshmi Chowk', lat: 31.5646, lng: 74.3198 },
  { city: 'Lahore', area: 'Gawalmandi', lat: 31.5692, lng: 74.3177 },
  { city: 'Lahore', area: 'Gulberg III', lat: 31.5102, lng: 74.3441 },
  { city: 'Lahore', area: 'DHA Phase 5', lat: 31.4697, lng: 74.4094 },
  { city: 'Islamabad', area: 'F-7 Markaz', lat: 33.7215, lng: 73.0561 },
  { city: 'Islamabad', area: 'F-10 Markaz', lat: 33.6967, lng: 73.0119 },
  { city: 'Islamabad', area: 'Melody Food Park', lat: 33.7138, lng: 73.0844 },
  { city: 'Peshawar', area: 'Qissa Khwani Bazaar', lat: 34.0085, lng: 71.5724 },
];

export const FOOD_CATEGORIES = [
  'All',
  'Bun Kebab & Rolls',
  'Biryani & Pulao',
  'BBQ & Kebabs',
  'Chaat & Snacks',
  'Chai & Paratha',
] as const;

function createSeedState(): DatabaseState {
  const now = new Date().toISOString();

  // Demo non-admin accounts (clearly labelled isDemo: true).
  // Note: No hardcoded admin credentials are ever seeded here.
  // Admin access uses either process.env.ADMIN_PASSCODE or the first-run Admin Claim flow.
  const demoCustomerId = 'user-demo-customer';
  const demoVendor1Id = 'user-demo-vendor-1';
  const demoVendor2Id = 'user-demo-vendor-2';
  const demoVendor3Id = 'user-demo-vendor-3';
  const demoRiderId = 'user-demo-rider-1';

  const demoPassPlaceholder = hashPassword(crypto.randomBytes(24).toString('hex'));

  const users: StoredUser[] = [
    {
      id: demoCustomerId,
      email: 'demo.customer@streetbite.pk',
      fullName: 'Ayesha Siddiqui (Demo Customer)',
      phone: '+92 300 2145678',
      role: 'customer',
      city: 'Karachi',
      area: 'Burns Road',
      isActive: true,
      isDemo: true,
      createdAt: now,
      passwordHash: demoPassPlaceholder,
    },
    {
      id: demoVendor1Id,
      email: 'demo.vendor@streetbite.pk',
      fullName: 'Ustad Rasheed Qureshi (Demo Vendor)',
      phone: '+92 321 8943210',
      role: 'vendor',
      city: 'Karachi',
      area: 'Burns Road',
      isActive: true,
      isDemo: true,
      createdAt: now,
      passwordHash: demoPassPlaceholder,
    },
    {
      id: demoVendor2Id,
      email: 'demo.lahore.vendor@streetbite.pk',
      fullName: 'Haji Iqbal Butt (Demo Vendor)',
      phone: '+92 333 4412908',
      role: 'vendor',
      city: 'Lahore',
      area: 'Lakshmi Chowk',
      isActive: true,
      isDemo: true,
      createdAt: now,
      passwordHash: demoPassPlaceholder,
    },
    {
      id: demoVendor3Id,
      email: 'demo.isb.vendor@streetbite.pk',
      fullName: 'Tariq Khan (Demo Vendor)',
      phone: '+92 345 5567123',
      role: 'vendor',
      city: 'Islamabad',
      area: 'F-7 Markaz',
      isActive: true,
      isDemo: true,
      createdAt: now,
      passwordHash: demoPassPlaceholder,
    },
    {
      id: demoRiderId,
      email: 'demo.rider@streetbite.pk',
      fullName: 'Bilal Ahmed (Demo Rider)',
      phone: '+92 312 7789012',
      role: 'rider',
      city: 'Karachi',
      area: 'Saddar',
      isActive: true,
      isDemo: true,
      createdAt: now,
      passwordHash: demoPassPlaceholder,
    },
  ];

  const stalls: StoredStall[] = [
    {
      id: 'stall-demo-burns-road',
      vendorId: demoVendor1Id,
      name: 'Burns Road Bun Kebab Corner',
      slug: 'burns-road-bun-kebab',
      description:
        'Tawa-seared beef shami and daal patties with fluffy omelette, green coriander chutney, and pickled onions.',
      city: 'Karachi',
      area: 'Burns Road',
      address: 'Main Burns Road Food Street, Karachi',
      latitude: 24.8569,
      longitude: 67.0149,
      category: 'Bun Kebab & Rolls',
      prepTimeMins: 15,
      deliveryFeePkr: 90,
      selfPickupEnabled: true,
      codEnabled: true,
      approvalStatus: 'approved',
      isOpen: true,
      isDemo: true,
      coverImage: '/src/assets/images/dish_bun_kebab_1796220866550.jpg',
      createdAt: now,
    },
    {
      id: 'stall-demo-saddar-biryani',
      vendorId: demoVendor1Id,
      name: 'Saddar Handi Biryani House',
      slug: 'saddar-handi-biryani',
      description:
        'Aromatic layered Sindhi chicken & beef nalli biryani cooked in copper degs with whole spices and saffron.',
      city: 'Karachi',
      area: 'Saddar',
      address: 'Zaibunnisa Street, Saddar, Karachi',
      latitude: 24.8607,
      longitude: 67.0291,
      category: 'Biryani & Pulao',
      prepTimeMins: 20,
      deliveryFeePkr: 110,
      selfPickupEnabled: true,
      codEnabled: true,
      approvalStatus: 'approved',
      isOpen: true,
      isDemo: true,
      coverImage: '/src/assets/images/dish_chicken_biryani_1796220869025.jpg',
      createdAt: now,
    },
    {
      id: 'stall-demo-lakshmi-tikka',
      vendorId: demoVendor2Id,
      name: 'Lakshmi Charcoal Tikka & Seekh',
      slug: 'lakshmi-charcoal-tikka',
      description:
        'Hand-minced beef seekh kebabs and smoky malai chicken tikka grilled live over glowing kikar charcoal.',
      city: 'Lahore',
      area: 'Lakshmi Chowk',
      address: 'Abbot Road, Lakshmi Chowk, Lahore',
      latitude: 31.5646,
      longitude: 74.3198,
      category: 'BBQ & Kebabs',
      prepTimeMins: 25,
      deliveryFeePkr: 120,
      selfPickupEnabled: true,
      codEnabled: true,
      approvalStatus: 'approved',
      isOpen: true,
      isDemo: true,
      coverImage: '/src/assets/images/dish_seekh_kebab_1796220868097.jpg',
      createdAt: now,
    },
    {
      id: 'stall-demo-clifton-chaat',
      vendorId: demoVendor1Id,
      name: 'Clifton Chaat & Gol Gappay Cart',
      slug: 'clifton-chaat-gol-gappay',
      description:
        'Crisp suji gol gappay served with tangy imli & spicy pudina paani, plus creamy papri dahi chaat.',
      city: 'Karachi',
      area: 'Clifton',
      address: 'Block 4 Boat Basin Lane, Clifton, Karachi',
      latitude: 24.8138,
      longitude: 67.0299,
      category: 'Chaat & Snacks',
      prepTimeMins: 12,
      deliveryFeePkr: 100,
      selfPickupEnabled: true,
      codEnabled: true,
      approvalStatus: 'approved',
      isOpen: true,
      isDemo: true,
      coverImage: '/src/assets/images/dish_gol_gappay_1796220869141.jpg',
      createdAt: now,
    },
    {
      id: 'stall-demo-f7-chai',
      vendorId: demoVendor3Id,
      name: 'F-7 Kulhad Chai & Paratha Dhaba',
      slug: 'f7-kulhad-chai-paratha',
      description:
        'Slow-simmered cardamom doodh patti chai poured into clay kulhads alongside crisp layered lachha parathas.',
      city: 'Islamabad',
      area: 'F-7 Markaz',
      address: 'Jinnah Super Market Courtyard, F-7, Islamabad',
      latitude: 33.7215,
      longitude: 73.0561,
      category: 'Chai & Paratha',
      prepTimeMins: 14,
      deliveryFeePkr: 100,
      selfPickupEnabled: true,
      codEnabled: true,
      approvalStatus: 'approved',
      isOpen: true,
      isDemo: true,
      coverImage: '/src/assets/images/dish_chai_paratha_1796220869107.jpg',
      createdAt: now,
    },
  ];

  const menuItems: MenuItem[] = [
    {
      id: 'item-demo-1',
      stallId: 'stall-demo-burns-road',
      name: 'Anday Wala Shami Bun Kebab',
      description: 'Spiced beef & chana daal patty topped with beaten egg omelette and green chutney.',
      category: 'Bun Kebab & Rolls',
      pricePkr: 280,
      isAvailable: true,
      spiceLevel: 'Medium',
      imageUrl: '/src/assets/images/dish_bun_kebab_1796220866550.jpg',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-2',
      stallId: 'stall-demo-burns-road',
      name: 'Double Beef Tawa Bun Kebab',
      description: 'Two seared patties, sliced red onions, crispy cabbage slaw, and imli glaze.',
      category: 'Bun Kebab & Rolls',
      pricePkr: 420,
      isAvailable: true,
      spiceLevel: 'Spicy',
      imageUrl: '/src/assets/images/dish_bun_kebab_1796220866550.jpg',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-3',
      stallId: 'stall-demo-burns-road',
      name: 'Chutney Garlic Paratha Roll',
      description: 'Charcoal bihari strips wrapped in flaky paratha with mint raita.',
      category: 'Bun Kebab & Rolls',
      pricePkr: 340,
      isAvailable: true,
      spiceLevel: 'Spicy',
      imageUrl: '/src/assets/images/dish_seekh_kebab_1796220868097.jpg',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-4',
      stallId: 'stall-demo-saddar-biryani',
      name: 'Karachi Special Chicken Biryani',
      description: 'Full plate fragrant basmati biryani with spicy masala chicken, potato, and raita.',
      category: 'Biryani & Pulao',
      pricePkr: 480,
      isAvailable: true,
      spiceLevel: 'Spicy',
      imageUrl: '/src/assets/images/dish_chicken_biryani_1796220869025.jpg',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-5',
      stallId: 'stall-demo-saddar-biryani',
      name: 'Beef Nalli Dum Biryani',
      description: 'Slow-cooked marrow beef biryani topped with caramelized onions and mint.',
      category: 'Biryani & Pulao',
      pricePkr: 680,
      isAvailable: true,
      spiceLevel: 'Medium',
      imageUrl: '/src/assets/images/dish_chicken_biryani_1796220869025.jpg',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-6',
      stallId: 'stall-demo-lakshmi-tikka',
      name: 'Beef Seekh Kebab Platter (4 pcs)',
      description: 'Juicy charcoal seekh kebabs with blistered tomatoes, lemon, and fresh naan.',
      category: 'BBQ & Kebabs',
      pricePkr: 650,
      isAvailable: true,
      spiceLevel: 'Spicy',
      imageUrl: '/src/assets/images/dish_seekh_kebab_1796220868097.jpg',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-7',
      stallId: 'stall-demo-lakshmi-tikka',
      name: 'Charcoal Chicken Tikka Quarter',
      description: 'Marinated leg piece roasted over coals with garlic naan and imli chutney.',
      category: 'BBQ & Kebabs',
      pricePkr: 450,
      isAvailable: true,
      spiceLevel: 'Medium',
      imageUrl: '/src/assets/images/dish_seekh_kebab_1796220868097.jpg',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-8',
      stallId: 'stall-demo-clifton-chaat',
      name: 'Crispy Gol Gappay (12 pcs)',
      description: 'Hollow crisp puris stuffed with spiced chickpeas, potatoes, imli & mint water.',
      category: 'Chaat & Snacks',
      pricePkr: 350,
      isAvailable: true,
      spiceLevel: 'Extra Spicy',
      imageUrl: '/src/assets/images/dish_gol_gappay_1796220869141.jpg',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-9',
      stallId: 'stall-demo-clifton-chaat',
      name: 'Lahori Papri Dahi Chaat',
      description: 'Crunchy papri, whipped sweet yogurt, chana masala, sev, and pomegranate.',
      category: 'Chaat & Snacks',
      pricePkr: 300,
      isAvailable: true,
      spiceLevel: 'Mild',
      imageUrl: '/src/assets/images/dish_gol_gappay_1796220869141.jpg',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-10',
      stallId: 'stall-demo-f7-chai',
      name: 'Kulhad Cardamom Doodh Patti',
      description: 'Rich slow-brewed Assam tea simmered in whole milk and crushed green elaichi.',
      category: 'Chai & Paratha',
      pricePkr: 160,
      isAvailable: true,
      spiceLevel: 'Mild',
      imageUrl: '/src/assets/images/dish_chai_paratha_1796220869107.jpg',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-11',
      stallId: 'stall-demo-f7-chai',
      name: 'Crispy Ghee Lachha Paratha',
      description: 'Flaky golden multi-layered tawa paratha brushed with desi ghee.',
      category: 'Chai & Paratha',
      pricePkr: 150,
      isAvailable: true,
      spiceLevel: 'Mild',
      imageUrl: '/src/assets/images/dish_chai_paratha_1796220869107.jpg',
      isDemo: true,
      createdAt: now,
    },
  ];

  // Strictly NO fake live orders, NO fake ratings, NO fake complaints.
  return {
    users,
    stalls,
    menuItems,
    favourites: [],
    orders: [],
    reviews: [],
    complaints: [],
    settings: {
      defaultCommissionRate: 0.12,
    },
  };
}

export class StreetBiteStore {
  private filePath: string;
  private state: DatabaseState;

  constructor(customPath?: string) {
    this.filePath = customPath ?? path.resolve(process.cwd(), 'data', 'streetbite.json');
    this.state = this.loadOrInit();
  }

  private loadOrInit(): DatabaseState {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw) as DatabaseState;
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.stalls)) {
          return parsed;
        }
      }
    } catch (err) {
      console.error('Failed to read store file, initializing fresh state:', err);
    }
    const fresh = createSeedState();
    this.persist(fresh);
    return fresh;
  }

  private persist(nextState: DatabaseState) {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(nextState, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
  }

  getState(): DatabaseState {
    return this.state;
  }

  mutate<T>(fn: (draft: DatabaseState) => T): T {
    const result = fn(this.state);
    this.persist(this.state);
    return result;
  }

  resetToSeed() {
    this.state = createSeedState();
    this.persist(this.state);
  }

  toPublicUser(user: StoredUser): PublicUser {
    const { passwordHash: _ignored, ...rest } = user;
    return rest;
  }

  enrichStall(stall: StoredStall): Stall {
    const stallReviews = this.state.reviews.filter((r) => r.stallId === stall.id);
    const reviewCount = stallReviews.length;
    const averageRating =
      reviewCount > 0
        ? Number((stallReviews.reduce((acc, r) => acc + r.rating, 0) / reviewCount).toFixed(1))
        : null;
    return {
      ...stall,
      averageRating,
      reviewCount,
    };
  }

  findUserByEmail(email: string): StoredUser | undefined {
    const normalized = email.trim().toLowerCase();
    return this.state.users.find((u) => u.email.toLowerCase() === normalized);
  }

  findUserById(id: string): StoredUser | undefined {
    return this.state.users.find((u) => u.id === id);
  }

  hasRole(role: UserRole): boolean {
    return this.state.users.some((u) => u.role === role);
  }
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}
