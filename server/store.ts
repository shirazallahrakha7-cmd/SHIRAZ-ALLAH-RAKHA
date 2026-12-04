import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  Complaint,
  GalleryScene,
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
  galleryScenes: GalleryScene[];
  deletedDemoIds?: string[];
  favourites: Array<{ userId: string; stallId: string }>;
  orders: Order[];
  reviews: Review[];
  complaints: Complaint[];
  settings: {
    defaultCommissionRate: number;
  };
}

export const PAKISTAN_LOCATIONS: LocationArea[] = [
  { city: 'Karachi', area: 'Soldier Bazar', lat: 24.8758, lng: 67.0289 },
  { city: 'Karachi', area: 'Burns Road', lat: 24.8569, lng: 67.0149 },
  { city: 'Karachi', area: 'Hussainabad', lat: 24.9222, lng: 67.0642 },
  { city: 'Karachi', area: 'Dhoraji', lat: 24.8856, lng: 67.0725 },
];

export const FOOD_CATEGORIES = [
  'All',
  'Bun Kebab & Rolls',
  'Biryani & Pulao',
  'BBQ & Kebabs',
  'Chaat & Snacks',
  'Chai & Paratha',
  'Sweets & Desserts',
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
      email: 'demo.hussainabad.vendor@streetbite.pk',
      fullName: 'Haji Iqbal Memon (Demo Vendor)',
      phone: '+92 333 4412908',
      role: 'vendor',
      city: 'Karachi',
      area: 'Hussainabad',
      isActive: true,
      isDemo: true,
      createdAt: now,
      passwordHash: demoPassPlaceholder,
    },
    {
      id: demoVendor3Id,
      email: 'demo.dhoraji.vendor@streetbite.pk',
      fullName: 'Tariq Patel (Demo Vendor)',
      phone: '+92 345 5567123',
      role: 'vendor',
      city: 'Karachi',
      area: 'Dhoraji',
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
      area: 'Soldier Bazar',
      isActive: true,
      isDemo: true,
      createdAt: now,
      passwordHash: demoPassPlaceholder,
    },
  ];

  // Strictly unique coverImage per Karachi Muhalla stall and unique imageUrl per dish (zero duplicates).
  const stalls: StoredStall[] = [
    {
      id: 'stall-demo-soldier-bazar',
      vendorId: demoVendor1Id,
      name: 'Soldier Bazar Street Kitchen & Mithai',
      slug: 'soldier-bazar-street-kitchen',
      description:
        'Karahi crispy aloo & keema samosas, fresh bazaar kachori, kulhad chai & paratha, chilled kulhad lassi, and warm gulab jamun.',
      city: 'Karachi',
      area: 'Soldier Bazar',
      address: 'Soldier Bazar No. 2, Near Jamat Khana, Karachi',
      latitude: 24.8758,
      longitude: 67.0289,
      category: 'Chai & Paratha',
      prepTimeMins: 15,
      deliveryFeePkr: 90,
      selfPickupEnabled: true,
      codEnabled: true,
      approvalStatus: 'approved',
      isOpen: true,
      isDemo: true,
      coverImage: '/src/assets/images/hero_pakistani_street_food_1796220866899.jpg',
      galleryImages: [],
      createdAt: now,
    },
    {
      id: 'stall-demo-burns-road',
      vendorId: demoVendor1Id,
      name: 'Burns Road Bun Kebab & Biryani Corner',
      slug: 'burns-road-bun-kebab',
      description:
        'Iconic Burns Road street cart serving tawa-seared beef shami bun kebabs, loaded cheese buns, masala fries, and aromatic chicken biryani.',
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
      coverImage: '/assets/aistudio/images__12__f17476d5.jpg',
      galleryImages: [],
      createdAt: now,
    },
    {
      id: 'stall-demo-hussainabad-khaosa',
      vendorId: demoVendor2Id,
      name: 'Hussainabad Food Street Kitchen',
      slug: 'hussainabad-food-street-kitchen',
      description:
        'Steaming Memoni coconut-curry khaosa, famous Kathiyawari cholay, sizzling iron-wok karahi, charcoal seekh & chapli kebabs, and lachha paratha.',
      city: 'Karachi',
      area: 'Hussainabad',
      address: 'Hussainabad Food Street, Block 3 FB Area, Karachi',
      latitude: 24.9222,
      longitude: 67.0642,
      category: 'BBQ & Kebabs',
      prepTimeMins: 18,
      deliveryFeePkr: 100,
      selfPickupEnabled: true,
      codEnabled: true,
      approvalStatus: 'approved',
      isOpen: true,
      isDemo: true,
      coverImage: '/assets/aistudio/images__6__34732f16.jpg',
      galleryImages: [],
      createdAt: now,
    },
    {
      id: 'stall-demo-dhoraji',
      vendorId: demoVendor3Id,
      name: 'Dhoraji Chaat, Gol Gappay & Desserts',
      slug: 'dhoraji-chaat-desserts',
      description:
        'Famous Dhoraji food lane serving crisp suji gol gappay with mint paani, masala aloo chaat, rabri falooda, cold-plate ice cream, and molten chocolate rolls.',
      city: 'Karachi',
      area: 'Dhoraji',
      address: 'C.P. & Berar Society, Dhoraji Food Lane, Karachi',
      latitude: 24.8856,
      longitude: 67.0725,
      category: 'Chaat & Snacks',
      prepTimeMins: 14,
      deliveryFeePkr: 95,
      selfPickupEnabled: true,
      codEnabled: true,
      approvalStatus: 'approved',
      isOpen: true,
      isDemo: true,
      coverImage: '/src/assets/images/dish_gol_gappay_1796220869141.jpg',
      galleryImages: [],
      createdAt: now,
    },
  ];

  const menuItems: MenuItem[] = [
    // Muhalla 1: Soldier Bazar
    {
      id: 'item-demo-8',
      stallId: 'stall-demo-soldier-bazar',
      name: 'Karahi Crispy Aloo & Keema Samosas (4 pcs)',
      description: 'Piping hot flaky pastry triangles fried fresh in iron karahi with mint chutney.',
      category: 'Chaat & Snacks',
      pricePkr: 240,
      isAvailable: true,
      spiceLevel: 'Medium',
      imageUrl: '/assets/aistudio/images__17__376d5d7d.jpg',
      whereToFind: 'Soldier Bazar No. 2, Near Jamat Khana',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-11',
      stallId: 'stall-demo-soldier-bazar',
      name: 'Chilled Kulhad Lassi & Mint Paani',
      description: 'Creamy mango & sweet kulhad lassi paired with chilled tangy pudina chaat water.',
      category: 'Chaat & Snacks',
      pricePkr: 290,
      isAvailable: true,
      spiceLevel: 'Mild',
      imageUrl: '/src/assets/images/dish_kulhad_lassi_ripples_1796308864994.jpg',
      whereToFind: 'Soldier Bazar No. 1, Lassi Counter',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-17',
      stallId: 'stall-demo-soldier-bazar',
      name: 'Hot Clay-Bowl Gulab Jamun (3 pcs)',
      description: 'Soft golden khoya gulab jamuns served warm in cardamom sugar syrup.',
      category: 'Sweets & Desserts',
      pricePkr: 240,
      isAvailable: true,
      spiceLevel: 'Mild',
      imageUrl: '/assets/aistudio/images__10__a413c507.jpg',
      whereToFind: 'Soldier Bazar No. 3, Mithai Corner',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-20',
      stallId: 'stall-demo-soldier-bazar',
      name: 'Cardamom Kulhad Chai & Crispy Paratha',
      description: 'Slow-simmered elaichi doodh patti poured piping hot into clay kulhad with flaky paratha.',
      category: 'Chai & Paratha',
      pricePkr: 220,
      isAvailable: true,
      spiceLevel: 'Mild',
      imageUrl: '/src/assets/images/dish_chai_paratha_1796220869107.jpg',
      whereToFind: 'Soldier Bazar Main Chai Hotel',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-21',
      stallId: 'stall-demo-soldier-bazar',
      name: 'Bazaar Kachori, Roll & Nimko Platter',
      description: 'Freshly fried crispy street kachori, spicy potato rolls, and crunchy dal moth.',
      category: 'Chaat & Snacks',
      pricePkr: 260,
      isAvailable: true,
      spiceLevel: 'Medium',
      imageUrl: '/assets/aistudio/images__11__bb19f53b.jpg',
      whereToFind: 'Soldier Bazar No. 3, Evening Cart',
      isDemo: true,
      createdAt: now,
    },
    // Muhalla 2: Burns Road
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
      whereToFind: 'Main Burns Road, near Fresco Bakery',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-2',
      stallId: 'stall-demo-burns-road',
      name: 'Burns Road Loaded Cheese Bun & Fries',
      description: 'Stuffed garlic mayo chicken bun served in a steel basket with crispy golden fries.',
      category: 'Bun Kebab & Rolls',
      pricePkr: 460,
      isAvailable: true,
      spiceLevel: 'Medium',
      imageUrl: '/assets/aistudio/images__14__43f78856.jpg',
      whereToFind: 'Burns Road Food Street, Corner Cart #3',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-3',
      stallId: 'stall-demo-burns-road',
      name: 'Karachi Street Platter & Karak Chai',
      description: 'Assorted bun kebabs, rolls, pakoras, and green chutneys paired with hot kulhad chai.',
      category: 'Bun Kebab & Rolls',
      pricePkr: 580,
      isAvailable: true,
      spiceLevel: 'Spicy',
      imageUrl: '/assets/aistudio/images_907715ba.jpg',
      whereToFind: 'Opposite Burns Road Masjid, Stall #1',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-4',
      stallId: 'stall-demo-burns-road',
      name: 'Crispy Masala Street Fries Box',
      description: 'Hand-cut golden fries tossed in tangy chaat masala and packed hot.',
      category: 'Chaat & Snacks',
      pricePkr: 220,
      isAvailable: true,
      spiceLevel: 'Medium',
      imageUrl: '/assets/aistudio/images__2__edc6bb1f.jpg',
      whereToFind: 'Burns Road Crossing, Near Waheed Kabab',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-7',
      stallId: 'stall-demo-burns-road',
      name: 'Burns Road Special Chicken Biryani',
      description: 'Full plate fragrant basmati biryani with spicy masala chicken, potato, and raita.',
      category: 'Biryani & Pulao',
      pricePkr: 480,
      isAvailable: true,
      spiceLevel: 'Spicy',
      imageUrl: '/src/assets/images/dish_chicken_biryani_1796220869025.jpg',
      whereToFind: 'Burns Road Biryani Deg Corner, Karachi',
      isDemo: true,
      createdAt: now,
    },
    // Muhalla 3: Hussainabad
    {
      id: 'item-demo-5',
      stallId: 'stall-demo-hussainabad-khaosa',
      name: 'Memoni Curry Khaosa Bowl',
      description: 'Spaghetti noodles in rich coconut-gram flour curry topped with crispy papri, onions & lemon.',
      category: 'Chaat & Snacks',
      pricePkr: 420,
      isAvailable: true,
      spiceLevel: 'Spicy',
      imageUrl: '/assets/aistudio/images__9__85f32a62.jpg',
      whereToFind: 'Hussainabad Food Street, Block 3 FB Area',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-6',
      stallId: 'stall-demo-hussainabad-khaosa',
      name: 'Famous Kathiyawari Cholay',
      description: 'Thick tangy chickpea gravy topped with crispy papri, red chilli oil, and fresh coriander.',
      category: 'Chaat & Snacks',
      pricePkr: 260,
      isAvailable: true,
      spiceLevel: 'Extra Spicy',
      imageUrl: '/assets/aistudio/images__4__65f24786.jpg',
      whereToFind: 'Hussainabad Lane 2, near Madni Mosque',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-15',
      stallId: 'stall-demo-hussainabad-khaosa',
      name: 'Hussainabad Iron-Wok Chicken Karahi',
      description: 'Half-kg fresh chicken cooked in spiced tomato gravy with julienned ginger and green chillies.',
      category: 'BBQ & Kebabs',
      pricePkr: 850,
      isAvailable: true,
      spiceLevel: 'Spicy',
      imageUrl: '/src/assets/images/dish_lahore_chicken_karahi_1796308864349.jpg',
      whereToFind: 'Hussainabad Food Street Tawa & Karahi Point',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-16',
      stallId: 'stall-demo-hussainabad-khaosa',
      name: 'Beef Seekh Kebab Platter (4 pcs)',
      description: 'Juicy charcoal seekh kebabs with blistered tomatoes, lemon, and fresh naan.',
      category: 'BBQ & Kebabs',
      pricePkr: 650,
      isAvailable: true,
      spiceLevel: 'Spicy',
      imageUrl: '/src/assets/images/dish_seekh_kebab_1796220868097.jpg',
      whereToFind: 'Hussainabad BBQ Lane, FB Area Block 3',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-18',
      stallId: 'stall-demo-hussainabad-khaosa',
      name: 'Crispy Desi Ghee Lachha Paratha & Chutney',
      description: 'Flaky golden multi-layered tawa paratha brushed with desi ghee and fresh mint chutney.',
      category: 'Chai & Paratha',
      pricePkr: 180,
      isAvailable: true,
      spiceLevel: 'Mild',
      imageUrl: '/src/assets/images/dish_lachha_paratha_tawa_1796308863277.jpg',
      whereToFind: 'Hussainabad Chai & Paratha Corner',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-19',
      stallId: 'stall-demo-hussainabad-khaosa',
      name: 'Tawa Chapli Kebab Platter',
      description: 'Charred pomegranate-seed chapli kebabs seared on iron tawa with warm naan.',
      category: 'BBQ & Kebabs',
      pricePkr: 540,
      isAvailable: true,
      spiceLevel: 'Spicy',
      imageUrl: '/src/assets/images/dish_peshawari_chapli_kebab_1796308862990.jpg',
      whereToFind: 'Hussainabad Grill House, FB Area',
      isDemo: true,
      createdAt: now,
    },
    // Muhalla 4: Dhoraji
    {
      id: 'item-demo-9',
      stallId: 'stall-demo-dhoraji',
      name: 'Dhoraji Crisp Suji Pani Puri Platter (12 pcs)',
      description: 'Hollow crisp puris stuffed with spiced chickpeas, potatoes, imli & mint water.',
      category: 'Chaat & Snacks',
      pricePkr: 350,
      isAvailable: true,
      spiceLevel: 'Extra Spicy',
      imageUrl: '/assets/aistudio/images__16__45032206.jpg',
      whereToFind: 'Dhoraji Main Lane, Opposite Gola Ganda Row',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-10',
      stallId: 'stall-demo-dhoraji',
      name: 'Dhoraji Masala Aloo & Crispy Roll Chaat',
      description: 'Spiced red masala potatoes, tangy red chutney, and crunchy hollow papri rolls.',
      category: 'Chaat & Snacks',
      pricePkr: 280,
      isAvailable: true,
      spiceLevel: 'Spicy',
      imageUrl: '/assets/aistudio/images__1__b9f60bff.jpg',
      whereToFind: 'Dhoraji Chaat Corner, C.P. Berar',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-12',
      stallId: 'stall-demo-dhoraji',
      name: 'Special Dry-Fruit Rabri Falooda',
      description: 'Thick rabri milk, vermicelli, basil seeds, rose syrup, and cashew topping.',
      category: 'Sweets & Desserts',
      pricePkr: 390,
      isAvailable: true,
      spiceLevel: 'Mild',
      imageUrl: '/assets/aistudio/images__7__c5b086fb.jpg',
      whereToFind: 'Dhoraji Rabri & Falooda Point',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-13',
      stallId: 'stall-demo-dhoraji',
      name: 'Cold Plate Waffle Ice Cream Cup',
      description: 'Hand-rolled cold-plate chocolate ice cream with wafer bar and sprinkles.',
      category: 'Sweets & Desserts',
      pricePkr: 340,
      isAvailable: true,
      spiceLevel: 'Mild',
      imageUrl: '/assets/aistudio/images__8__8bb0de2b.jpg',
      whereToFind: 'Dhoraji Dessert & Cold Plate Cart',
      isDemo: true,
      createdAt: now,
    },
    {
      id: 'item-demo-14',
      stallId: 'stall-demo-dhoraji',
      name: 'Molten Chocolate Lava Shak Roll',
      description: 'Warm chocolate-filled crisp dessert roll with rich fudge dip.',
      category: 'Sweets & Desserts',
      pricePkr: 320,
      isAvailable: true,
      spiceLevel: 'Mild',
      imageUrl: '/assets/aistudio/images__5__0de7f4a1.jpg',
      whereToFind: 'Dhoraji Night Food Stall #4',
      isDemo: true,
      createdAt: now,
    },
  ];

  // Empty by default so zero duplicate photos exist in seed; Owner can add extra Muhalla photos anytime.
  const galleryScenes: GalleryScene[] = [];

  // Strictly NO fake live orders, NO fake ratings, NO fake complaints.
  return {
    users,
    stalls,
    menuItems,
    galleryScenes,
    deletedDemoIds: [],
    favourites: [],
    orders: [],
    reviews: [],
    complaints: [],
    settings: {
      defaultCommissionRate: 0.12,
    },
  };
}

const REMOVED_IMAGE_PATHS = new Set([
  '/assets/aistudio/images__3__c3669b5c.jpg',
  '/assets/aistudio/images__13__df45f6d7.jpg',
  '/assets/aistudio/images__15__b046e136.jpg',
]);

const CONSOLIDATED_DEMO_STALLS: Record<string, string> = {
  'stall-demo-hussainabad-momos': 'stall-demo-hussainabad-khaosa',
  'stall-demo-karachi-desserts': 'stall-demo-dhoraji',
  'stall-demo-clifton-chaat': 'stall-demo-dhoraji',
  'stall-demo-saddar-biryani': 'stall-demo-soldier-bazar',
  'stall-demo-lakshmi-tikka': 'stall-demo-hussainabad-khaosa',
  'stall-demo-lahore-mithai': 'stall-demo-soldier-bazar',
  'stall-demo-f7-chai': 'stall-demo-hussainabad-khaosa',
};

export class StreetBiteStore {
  private filePath: string;
  private state: DatabaseState;

  constructor(customPath?: string) {
    this.filePath = customPath ?? path.resolve(process.cwd(), 'data', 'streetbite.json');
    this.state = this.loadOrInit();
  }

  private loadOrInit(): DatabaseState {
    const seed = createSeedState();
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw) as DatabaseState;
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.stalls)) {
          const deletedSet = new Set(parsed.deletedDemoIds ?? []);
          const seedStallMap = new Map(seed.stalls.map((s) => [s.id, s]));
          const seedItemMap = new Map(seed.menuItems.map((m) => [m.id, m]));

          // Remove legacy split demo stalls that were consolidated into Muhalla folders
          parsed.stalls = parsed.stalls
            .filter((s) => !CONSOLIDATED_DEMO_STALLS[s.id])
            .map((existing) => {
              const seedMatch = seedStallMap.get(existing.id);
              if (seedMatch) {
                return {
                  ...existing,
                  name: seedMatch.name,
                  area: seedMatch.area,
                  city: seedMatch.city,
                  description: seedMatch.description,
                  coverImage: seedMatch.coverImage,
                  galleryImages: [],
                };
              }
              return {
                ...existing,
                coverImage: REMOVED_IMAGE_PATHS.has(existing.coverImage)
                  ? '/src/assets/images/hero_charcoal_grill_flames_1796308862926.jpg'
                  : existing.coverImage,
                galleryImages: (existing.galleryImages ?? []).filter(
                  (url) => !REMOVED_IMAGE_PATHS.has(url)
                ),
              };
            });

          const existingStallIds = new Set(parsed.stalls.map((s) => s.id));
          for (const demoStall of seed.stalls) {
            if (!existingStallIds.has(demoStall.id) && !deletedSet.has(demoStall.id)) {
              parsed.stalls.push(demoStall);
            }
          }

          // Reassign or refresh demo menu items so zero duplicate photos remain, while keeping custom edits/items
          const keptCustomItems = parsed.menuItems
            .filter((item) => !item.isDemo && !REMOVED_IMAGE_PATHS.has(item.imageUrl))
            .map((item) => ({
              ...item,
              stallId: CONSOLIDATED_DEMO_STALLS[item.stallId] || item.stallId,
            }));

          const existingDemoItemsMap = new Map(
            parsed.menuItems.filter((m) => m.isDemo).map((m) => [m.id, m])
          );

          const refreshedDemoItems: MenuItem[] = [];
          for (const seedItem of seed.menuItems) {
            if (deletedSet.has(seedItem.id)) continue;
            const prev = existingDemoItemsMap.get(seedItem.id);
            refreshedDemoItems.push({
              ...seedItem,
              pricePkr: prev?.pricePkr ?? seedItem.pricePkr,
              isAvailable: prev?.isAvailable ?? seedItem.isAvailable,
              whereToFind: prev?.whereToFind ?? seedItem.whereToFind,
            });
          }

          parsed.menuItems = [...keptCustomItems, ...refreshedDemoItems];

          // Remove legacy duplicate demo gallery scenes while preserving any custom owner-uploaded gallery scenes
          const activeStallIds = new Set(parsed.stalls.map((s) => s.id));
          parsed.galleryScenes = (parsed.galleryScenes ?? [])
            .filter((g) => !g.id.startsWith('scene-demo-') && !REMOVED_IMAGE_PATHS.has(g.imageUrl))
            .map((g) => ({
              ...g,
              stallId: CONSOLIDATED_DEMO_STALLS[g.stallId] || g.stallId,
            }))
            .filter((g) => activeStallIds.has(g.stallId));

          if (!Array.isArray(parsed.deletedDemoIds)) {
            parsed.deletedDemoIds = [];
          }

          // Keep non-seed items' integrity if any seed ID was deleted
          void seedItemMap;
          this.persist(parsed);
          return parsed;
        }
      }
    } catch (err) {
      console.error('Failed to read store file, initializing fresh state:', err);
    }
    this.persist(seed);
    return seed;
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
