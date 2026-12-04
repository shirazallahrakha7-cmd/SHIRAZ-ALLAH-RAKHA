import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bike,
  ChevronRight,
  Clock,
  Compass,
  Folder,
  FolderOpen,
  Heart,
  LocateFixed,
  LogOut,
  MapPin,
  Minus,
  Plus,
  Search,
  Shield,
  ShoppingBag,
  Star,
  Store,
  User,
} from 'lucide-react';
import { AdminPortal } from './components/AdminPortal';
import {
  GaliKaZaiqaMark,
  GrillEmberAccent,
  HeroLivingAtmosphere,
  StreetMoodStrip,
  WaterRippleAccent,
} from './components/AmbientStreetEffects';
import { ApiDocsModal } from './components/ApiDocsModal';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { FoodFrameImage } from './components/FoodFrameImage';
import { OrdersView } from './components/OrdersView';
import { RiderPortal } from './components/RiderPortal';
import { StallDetailModal } from './components/StallDetailModal';
import { VendorPortal } from './components/VendorPortal';
import { api, type StallWithMenu } from './lib/api';
import type {
  CartItem,
  GalleryScene,
  LocationArea,
  MenuItem,
  Order,
  PublicUser,
  Stall,
} from './types';

type ActiveSection = 'explore' | 'orders' | 'vendor' | 'rider' | 'admin' | 'account';

interface MuhallaFolderGroup {
  key: string;
  city: string;
  area: string;
  coverImage: string;
  stalls: StallWithMenu[];
  dishes: Array<{ stall: StallWithMenu; item: MenuItem }>;
  extraScenes: GalleryScene[];
  minDistanceKm: number | null;
}

function getDishAtmosphere(category: string, name: string, description: string): 'water' | 'grill' | 'none' {
  const haystack = `${category} ${name} ${description}`.toLowerCase();
  if (
    haystack.includes('paani') ||
    haystack.includes('gol gappay') ||
    haystack.includes('lassi') ||
    haystack.includes('falooda') ||
    haystack.includes('curry') ||
    haystack.includes('khaosa')
  ) {
    return 'water';
  }
  if (
    haystack.includes('bbq') ||
    haystack.includes('kebab') ||
    haystack.includes('tikka') ||
    haystack.includes('tawa') ||
    haystack.includes('karahi') ||
    haystack.includes('paratha') ||
    haystack.includes('bun kebab')
  ) {
    return 'grill';
  }
  return 'none';
}

export default function App() {
  const [section, setSection] = useState<ActiveSection>('explore');

  // Auth held strictly in React memory (never localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup' | 'admin'>('login');

  // Locations, Muhalla folder navigation & filters
  const [locations, setLocations] = useState<LocationArea[]>([]);
  const [categories, setCategories] = useState<string[]>([
    'All',
    'Bun Kebab & Rolls',
    'Biryani & Pulao',
    'BBQ & Kebabs',
    'Chaat & Snacks',
    'Chai & Paratha',
  ]);
  const [selectedCity, setSelectedCity] = useState<string>('Karachi');
  const [selectedArea, setSelectedArea] = useState<string>('All Areas');
  const [activeMuhallaKey, setActiveMuhallaKey] = useState<string | null>(null);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [favouritesOnly, setFavouritesOnly] = useState(false);

  // Stalls, gallery scenes & favourites
  const [stalls, setStalls] = useState<StallWithMenu[]>([]);
  const [galleryScenes, setGalleryScenes] = useState<GalleryScene[]>([]);
  const [stallsLoading, setStallsLoading] = useState(true);
  const [stallsError, setStallsError] = useState('');
  const [favouriteIds, setFavouriteIds] = useState<string[]>([]);
  const [activeStallId, setActiveStallId] = useState<string | null>(null);

  // Single-vendor Cart
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [pendingSwitchItem, setPendingSwitchItem] = useState<{
    stall: Stall;
    item: MenuItem;
  } | null>(null);

  // Docs & environment status
  const [docsOpen, setDocsOpen] = useState(false);
  const [envStatus, setEnvStatus] = useState({
    supabaseConfigured: false,
    googleMapsConfigured: false,
  });

  // Feedback toast
  const [toast, setToast] = useState<string>('');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? '' : prev));
    }, 3600);
  };

  useEffect(() => {
    api
      .locations()
      .then((res) => {
        setLocations(res.locations);
        setCategories(res.categories);
      })
      .catch(() => {});

    api
      .health()
      .then((res) => {
        setEnvStatus({
          supabaseConfigured: res.supabaseConfigured,
          googleMapsConfigured: res.googleMapsConfigured,
        });
      })
      .catch(() => {});
  }, []);

  const loadStalls = useCallback(async () => {
    setStallsLoading(true);
    setStallsError('');
    try {
      const areaCoords =
        !gpsCoords && selectedArea !== 'All Areas'
          ? locations.find((l) => l.area === selectedArea)
          : null;

      const res = await api.getStalls({
        q: searchQuery.trim(),
        category: selectedCategory,
        city: selectedCity,
        area: selectedArea,
        lat: gpsCoords?.lat ?? areaCoords?.lat ?? null,
        lng: gpsCoords?.lng ?? areaCoords?.lng ?? null,
      });
      setStalls(res.stalls);
      setGalleryScenes(res.galleryScenes ?? []);
    } catch (err) {
      setStallsError(err instanceof Error ? err.message : 'Unable to load stalls.');
    } finally {
      setStallsLoading(false);
    }
  }, [searchQuery, selectedCategory, selectedCity, selectedArea, gpsCoords, locations]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadStalls();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [loadStalls]);

  useEffect(() => {
    if (!token) {
      setFavouriteIds([]);
      return;
    }
    api
      .getFavourites(token)
      .then((res) => setFavouriteIds(res.favouriteStallIds))
      .catch(() => {});
  }, [token]);

  const handleAuthenticated = (nextToken: string, user: PublicUser) => {
    setToken(nextToken);
    setCurrentUser(user);
    if (user.city && selectedCity === 'All Cities') {
      setSelectedCity(user.city);
    }
    showToast(`Signed in as ${user.fullName}`);
  };

  const handleSignOut = () => {
    setToken(null);
    setCurrentUser(null);
    setFavouriteIds([]);
    if (section === 'admin' || section === 'vendor' || section === 'rider') {
      setSection('explore');
    }
    showToast('Signed out');
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      showToast('GPS location is unavailable on this browser.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSelectedCity('Karachi');
        setSelectedArea('All Areas');
        setActiveMuhallaKey(null);
        setGpsLoading(false);
        showToast('Sorted Muhalla folders closest to your GPS location.');
      },
      () => {
        setGpsLoading(false);
        showToast('Location permission declined. Choose a Muhalla folder instead.');
      },
      { timeout: 6000 }
    );
  };

  const handleToggleFavourite = async (stallId: string) => {
    if (!token) {
      setAuthModalMode('login');
      setAuthModalOpen(true);
      return;
    }
    try {
      const res = await api.toggleFavourite(token, stallId);
      setFavouriteIds((prev) =>
        res.favourited ? Array.from(new Set([...prev, stallId])) : prev.filter((id) => id !== stallId)
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update favourite.');
    }
  };

  const handleAddToCart = (stall: Stall, item: MenuItem) => {
    if (cart.length > 0 && cart[0].stall.id !== stall.id) {
      setPendingSwitchItem({ stall, item });
      return;
    }
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItem.id === item.id);
      if (existing) {
        return prev.map((c) =>
          c.menuItem.id === item.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { stall, menuItem: item, quantity: 1 }];
    });
    showToast(`Added ${item.name} to bag`);
  };

  const handleUpdateCartQty = (menuItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.menuItem.id === menuItemId ? { ...c, quantity: c.quantity + delta } : c
        )
        .filter((c) => c.quantity > 0)
    );
  };

  const handleOrderPlaced = (order: Order) => {
    showToast(`Order ${order.orderCode} placed! Track it in Orders.`);
    setSection('orders');
  };

  const handleQuickDemoRole = async (role: 'customer' | 'vendor' | 'rider') => {
    try {
      const res = await api.demoLogin(role);
      handleAuthenticated(res.token, res.user);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Demo login failed.');
    }
  };

  const getCartQty = (menuItemId: string) =>
    cart.find((c) => c.menuItem.id === menuItemId)?.quantity ?? 0;

  const cities = useMemo(
    () =>
      locations.length > 0
        ? Array.from(new Set(locations.map((l) => l.city)))
        : ['Karachi'],
    [locations]
  );

  const areasForSelectedCity = useMemo(() => {
    const locAreas =
      locations.length > 0
        ? locations.filter((l) => l.city === selectedCity).map((l) => l.area)
        : ['Soldier Bazar', 'Burns Road', 'Hussainabad', 'Dhoraji'];
    return ['All Areas', ...Array.from(new Set(locAreas))];
  }, [locations, selectedCity]);

  const displayedStalls = useMemo(() => {
    if (!favouritesOnly) return stalls;
    return stalls.filter((s) => favouriteIds.includes(s.id));
  }, [stalls, favouritesOnly, favouriteIds]);

  // Organize stalls, items, prices, and pictures strictly by Muhalla Folder
  const muhallaFolders = useMemo<MuhallaFolderGroup[]>(() => {
    const folderMap = new Map<string, MuhallaFolderGroup>();
    const normalizedSearch = searchQuery.trim().toLowerCase();

    for (const stall of displayedStalls) {
      const key = `${stall.city.trim().toLowerCase()}::${stall.area.trim().toLowerCase()}`;
      if (!folderMap.has(key)) {
        folderMap.set(key, {
          key,
          city: stall.city,
          area: stall.area,
          coverImage: stall.coverImage,
          stalls: [],
          dishes: [],
          extraScenes: [],
          minDistanceKm: stall.distanceKm,
        });
      }
      const group = folderMap.get(key)!;
      group.stalls.push(stall);
      if (!group.coverImage && stall.coverImage) {
        group.coverImage = stall.coverImage;
      }
      if (
        stall.distanceKm !== null &&
        (group.minDistanceKm === null || stall.distanceKm < group.minDistanceKm)
      ) {
        group.minDistanceKm = stall.distanceKm;
      }

      for (const item of stall.menuItems) {
        const matchesCategory =
          selectedCategory === 'All' || item.category === selectedCategory;
        const dishOrPlaceMatch =
          !normalizedSearch ||
          item.name.toLowerCase().includes(normalizedSearch) ||
          item.description.toLowerCase().includes(normalizedSearch) ||
          (item.whereToFind ?? '').toLowerCase().includes(normalizedSearch) ||
          stall.name.toLowerCase().includes(normalizedSearch) ||
          stall.area.toLowerCase().includes(normalizedSearch) ||
          stall.city.toLowerCase().includes(normalizedSearch);

        if (matchesCategory && dishOrPlaceMatch) {
          group.dishes.push({ stall, item });
        }
      }
    }

    for (const scene of galleryScenes) {
      for (const group of folderMap.values()) {
        const matchesArea =
          scene.area &&
          scene.city &&
          scene.area.toLowerCase() === group.area.toLowerCase() &&
          scene.city.toLowerCase() === group.city.toLowerCase();
        const matchesStall = group.stalls.some((s) => s.id === scene.stallId);
        if (matchesArea || matchesStall) {
          group.extraScenes.push(scene);
        }
      }
    }

    return Array.from(folderMap.values());
  }, [displayedStalls, galleryScenes, selectedCategory, searchQuery]);

  const activeFolder = useMemo(
    () => muhallaFolders.find((f) => f.key === activeMuhallaKey) ?? null,
    [muhallaFolders, activeMuhallaKey]
  );

  // Flat dishes for quick 1-tap ordering below Muhalla folders when overview is shown
  const overviewDishes = useMemo(
    () => muhallaFolders.flatMap((f) => f.dishes),
    [muhallaFolders]
  );

  const totalCartItems = cart.reduce((sum, entry) => sum + entry.quantity, 0);

  const renderDishCard = (stall: StallWithMenu, item: MenuItem, showMuhallaLabel: boolean) => {
    const qty = getCartQty(item.id);
    const unavailable = !item.isAvailable || !stall.isOpen;
    const atmosphere = getDishAtmosphere(item.category, item.name, item.description);

    return (
      <article
        key={item.id}
        className="group rounded-2xl bg-white border border-[#E8D4B8] hover:border-[#EA580C]/70 hover:shadow-md overflow-hidden flex flex-col transition-all duration-200"
      >
        <button
          type="button"
          onClick={() => setActiveStallId(stall.id)}
          className="relative aspect-[4/3] w-full bg-[#180B05] overflow-hidden cursor-pointer text-left"
          aria-label={`Inspect ${item.name} at ${stall.name}`}
        >
          <FoodFrameImage
            src={item.imageUrl}
            alt={item.name}
            containerRatio="card"
            fallbackLabel={item.name}
          />
          {atmosphere === 'water' && <WaterRippleAccent />}
          {atmosphere === 'grill' && <GrillEmberAccent />}
        </button>

        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
          <div className="space-y-1.5">
            <p className="text-xs text-[#7A4B2E] truncate">
              {showMuhallaLabel ? `${stall.area}, ${stall.city} · ` : ''}
              {item.spiceLevel} ·{' '}
              <span className={item.isAvailable ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>
                {item.isAvailable ? 'Fresh' : 'Sold out'}
              </span>
            </p>
            <h3 className="font-display text-base font-extrabold text-[#231109] leading-snug">
              {item.name}
            </h3>
            <p className="text-xs text-[#4A2515] line-clamp-2 leading-relaxed">
              {item.description}
            </p>
            {item.whereToFind && (
              <p className="text-[11px] font-medium text-[#7A4B2E] inline-flex items-start gap-1 pt-0.5">
                <MapPin className="w-3.5 h-3.5 text-[#EA580C] shrink-0 mt-0.5" />
                <span className="line-clamp-1">{item.whereToFind}</span>
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-[#E8D4B8]">
            <div>
              <p className="text-base font-extrabold text-[#EA580C] tabular-nums">
                PKR {item.pricePkr}
              </p>
              <button
                type="button"
                onClick={() => setActiveStallId(stall.id)}
                className="text-[11px] font-semibold text-[#7A4B2E] hover:text-[#231109] truncate max-w-[140px] text-left"
              >
                {stall.name}
              </button>
            </div>

            {qty > 0 ? (
              <div className="flex items-center border border-[#E8D4B8] rounded-xl bg-[#FDF1E0]">
                <button
                  type="button"
                  onClick={() => handleUpdateCartQty(item.id, -1)}
                  className="min-h-[44px] min-w-[40px] flex items-center justify-center text-[#231109] hover:text-[#EA580C]"
                  aria-label={`Decrease ${item.name}`}
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-2 text-sm font-bold tabular-nums">{qty}</span>
                <button
                  type="button"
                  disabled={unavailable}
                  onClick={() => handleUpdateCartQty(item.id, 1)}
                  className="min-h-[44px] min-w-[40px] flex items-center justify-center text-[#231109] hover:text-[#EA580C] disabled:opacity-40"
                  aria-label={`Increase ${item.name}`}
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={unavailable}
                onClick={() => handleAddToCart(stall, item)}
                className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-[#EA580C] to-[#D97706] hover:from-[#C2410C] hover:to-[#B45309] text-white text-xs font-bold transition-all disabled:from-[#E8D4B8] disabled:to-[#E8D4B8] disabled:text-[#7A4B2E] whitespace-nowrap shadow-sm"
              >
                {unavailable ? 'Unavailable' : '+ Add'}
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF9F0] text-[#231109]">
      {/* Desktop Top Bar (3-zone contract: Stylized Bold Brand — 5 Links — Primary Action) */}
      <header className="hidden md:block sticky top-0 z-30 bg-[#FFF9F0]/95 backdrop-blur-md border-b border-[#E8D4B8]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => {
              setSection('explore');
              setActiveMuhallaKey(null);
            }}
            className="whitespace-nowrap shrink-0 focus:outline-none"
          >
            <GaliKaZaiqaMark size="md" />
          </button>

          <nav className="flex items-center gap-6 text-sm font-semibold text-[#4A2515]">
            {(
              [
                { id: 'explore', label: 'Muhalla Folders' },
                { id: 'orders', label: 'Orders' },
                { id: 'vendor', label: 'Vendor' },
                { id: 'rider', label: 'Rider' },
                { id: 'admin', label: 'Owner Studio' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  section === item.id
                    ? 'border-[#EA580C] text-[#231109] font-bold'
                    : 'border-transparent hover:text-[#EA580C]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-[#EA580C] to-[#D97706] hover:from-[#C2410C] hover:to-[#B45309] text-white text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 shadow-sm transition-all"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="tabular-nums">Bag ({totalCartItems})</span>
            </button>
            {currentUser ? (
              <button
                type="button"
                onClick={() => setSection('account')}
                className="min-h-[42px] px-3 rounded-xl border border-[#E8D4B8] bg-[#FDF1E0] hover:bg-[#F5E0C2] text-xs font-bold text-[#231109] whitespace-nowrap shrink-0"
              >
                {currentUser.fullName.split(' ')[0]} · {currentUser.role}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthModalMode('login');
                  setAuthModalOpen(true);
                }}
                className="min-h-[42px] px-4 rounded-xl border border-[#E8D4B8] bg-white hover:bg-[#FDF1E0] text-xs font-bold text-[#231109] whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Compact Sticky Top Bar (52px height) */}
      <header className="md:hidden sticky top-0 z-30 h-[54px] px-3.5 bg-[#FFF9F0]/95 backdrop-blur-md border-b border-[#E8D4B8] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            setSection('explore');
            setActiveMuhallaKey(null);
          }}
          className="whitespace-nowrap shrink-0"
        >
          <GaliKaZaiqaMark size="sm" />
        </button>

        <button
          type="button"
          onClick={() => setSection('explore')}
          className="text-xs font-semibold text-[#4A2515] truncate max-w-[120px] flex items-center gap-1"
        >
          <MapPin className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
          <span className="truncate">
            {activeFolder
              ? activeFolder.area
              : selectedArea !== 'All Areas'
              ? selectedArea
              : 'All Karachi'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (currentUser) {
              setSection('account');
            } else {
              setAuthModalMode('login');
              setAuthModalOpen(true);
            }
          }}
          className="min-h-[38px] px-3 rounded-lg bg-[#231109] text-[#FFF9F0] text-xs font-bold whitespace-nowrap shrink-0"
        >
          {currentUser ? currentUser.fullName.split(' ')[0] : 'Sign In'}
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-8 pb-24 md:pb-12">
        {section === 'explore' && (
          <div className="space-y-8">
            {/* Front Hero Section with Dimmed Street Food Backdrop & Living Fire/Smoke/Water */}
            <section className="relative rounded-3xl overflow-hidden bg-[#180B05] border border-[#5C341E] text-[#FFF9F0] shadow-2xl min-h-[380px] sm:min-h-[430px] flex items-center">
              {/* Dimmed Front Background Picture */}
              <img
                src="/src/assets/images/hero_gali_ka_zaiqa_backdrop_1796311660482.jpg"
                alt="Gali Ka Zaiqa night street food scene with chaat, bun kebab, chai, and fries"
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute inset-0 z-0 w-full h-full object-cover object-center opacity-40"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-[5] bg-gradient-to-r from-[#180B05]/88 via-[#180B05]/68 to-[#180B05]/45"
              />
              <HeroLivingAtmosphere />

              <div className="relative z-20 w-full p-6 sm:p-10 lg:p-12 max-w-3xl space-y-6">
                <div className="space-y-2.5">
                  <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.06] text-balance drop-shadow-sm">
                    Har Gali Ka{' '}
                    <span className="bg-gradient-to-r from-[#FB923C] via-[#F59E0B] to-[#FDE047] bg-clip-text text-transparent">
                      Apna Zaiqa!
                    </span>
                  </h1>
                  <p className="font-display text-lg sm:text-2xl font-bold text-[#FFF9F0]/95 tracking-tight">
                    Your Favourite Food, Just a Click Away!
                  </p>
                  <p className="font-display text-base sm:text-lg font-extrabold text-[#FDE047] tracking-wide">
                    Khushboo Bhi, Zaiqa Bhi, Mazay Bhi!
                  </p>
                  <StreetMoodStrip />
                </div>

                {/* Location & Search Controls */}
                <div className="space-y-3 max-w-2xl">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <select
                      aria-label="Select city"
                      value={selectedCity}
                      onChange={(e) => {
                        setSelectedCity(e.target.value);
                        setSelectedArea('All Areas');
                        setActiveMuhallaKey(null);
                        setGpsCoords(null);
                      }}
                      className="min-h-[44px] px-3 rounded-xl bg-[#231109]/90 border border-[#6E3E22] text-xs font-semibold text-[#FFF9F0] focus:outline-none focus:border-[#F97316]"
                    >
                      {cities.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Select muhalla area"
                      value={selectedArea}
                      onChange={(e) => {
                        const nextArea = e.target.value;
                        setSelectedArea(nextArea);
                        setActiveMuhallaKey(null);
                        setGpsCoords(null);
                      }}
                      className="min-h-[44px] px-3 rounded-xl bg-[#231109]/90 border border-[#6E3E22] text-xs font-semibold text-[#FFF9F0] focus:outline-none focus:border-[#F97316]"
                    >
                      {areasForSelectedCity.map((a) => (
                        <option key={a} value={a}>
                          {a === 'All Areas' ? 'All Areas (Karachi)' : a}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={handleUseGps}
                      disabled={gpsLoading}
                      className="col-span-2 sm:col-span-1 min-h-[44px] px-3 rounded-xl bg-gradient-to-r from-[#EA580C] to-[#D97706] hover:from-[#C2410C] hover:to-[#B45309] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-sm"
                    >
                      <LocateFixed className="w-4 h-4 shrink-0" />
                      <span>{gpsLoading ? 'Locating...' : 'Nearby GPS'}</span>
                    </button>
                  </div>

                  <div className="relative">
                    <Search className="w-4 h-4 text-[#A88470] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search bun kebab, biryani, chaat, ya muhalla..."
                      className="w-full min-h-[48px] pl-10 pr-4 rounded-xl bg-[#FFF9F0]/95 text-[#231109] placeholder-[#7A4B2E] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#F59E0B]"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Category Tabs & Favourites Filter */}
            <section className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex overflow-x-auto no-scrollbar gap-1.5 p-1.5 bg-[#FDF1E0] border border-[#E8D4B8] rounded-2xl max-w-full">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`min-h-[42px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                        selectedCategory === cat
                          ? 'bg-[#EA580C] text-white shadow-sm'
                          : 'text-[#4A2515] hover:text-[#231109] hover:bg-white/60'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!token) {
                      setAuthModalMode('login');
                      setAuthModalOpen(true);
                      return;
                    }
                    setFavouritesOnly((v) => !v);
                  }}
                  className={`min-h-[44px] px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    favouritesOnly
                      ? 'border-[#EA580C] bg-[#EA580C]/10 text-[#EA580C]'
                      : 'border-[#E5D1B8] bg-white text-[#4A2C1D] hover:bg-[#FAF3E8]'
                  }`}
                >
                  <Heart
                    className={`w-4 h-4 ${favouritesOnly ? 'fill-[#EA580C] text-[#EA580C]' : ''}`}
                  />
                  <span>Favourites</span>
                </button>
              </div>

              {stallsError && (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
                  {stallsError}
                </div>
              )}

              {stallsLoading ? (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-72 rounded-2xl bg-[#FAF3E8] border border-[#E5D1B8] animate-pulse"
                    />
                  ))}
                </div>
              ) : muhallaFolders.length === 0 ? (
                <div className="p-10 rounded-2xl bg-white border border-[#E8D4B8] text-center space-y-2">
                  <p className="font-bold text-base">Koi muhalla ya dish nahi mili</p>
                  <p className="text-sm text-[#7A5441]">
                    Search clear karain, ilaka ko All Areas karain, ya Favourites filter band karain.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('All');
                      setSelectedCity('Karachi');
                      setSelectedArea('All Areas');
                      setActiveMuhallaKey(null);
                      setFavouritesOnly(false);
                      setGpsCoords(null);
                    }}
                    className="min-h-[44px] px-5 rounded-xl bg-[#231109] text-white text-xs font-semibold mt-2"
                  >
                    Reset All Filters
                  </button>
                </div>
              ) : activeFolder ? (
                /* OPEN MUHALLA FOLDER VIEW — Contains strictly this Muhalla's stalls, dishes, prices & photos */
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveMuhallaKey(null)}
                      className="min-h-[44px] px-4 rounded-xl bg-[#231109] hover:bg-[#3A1C0F] text-[#FFF9F0] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>All Muhalla Folders</span>
                    </button>

                    <div className="flex overflow-x-auto no-scrollbar gap-1.5 py-1 flex-1">
                      {muhallaFolders.map((f) => (
                        <button
                          key={f.key}
                          type="button"
                          onClick={() => setActiveMuhallaKey(f.key)}
                          className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                            f.key === activeFolder.key
                              ? 'border-[#EA580C] bg-[#EA580C] text-white'
                              : 'border-[#E8D4B8] bg-white text-[#4A2515] hover:bg-[#FDF1E0]'
                          }`}
                        >
                          {f.key === activeFolder.key ? (
                            <FolderOpen className="w-3.5 h-3.5" />
                          ) : (
                            <Folder className="w-3.5 h-3.5 text-[#EA580C]" />
                          )}
                          <span>{f.area}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Active Folder Header Card */}
                  <div className="rounded-3xl bg-white border-2 border-[#EA580C]/40 overflow-hidden shadow-sm">
                    <div className="grid md:grid-cols-12 items-stretch">
                      <div className="md:col-span-5 aspect-[4/3] md:aspect-auto md:min-h-[240px] bg-[#180B05]">
                        <FoodFrameImage
                          src={activeFolder.coverImage}
                          alt={`${activeFolder.area} folder cover`}
                          containerRatio="card"
                        />
                      </div>
                      <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 text-xs font-bold text-[#EA580C] uppercase tracking-wider">
                            <FolderOpen className="w-4 h-4" />
                            <span>
                              {activeFolder.city} · Muhalla Folder
                              {activeFolder.minDistanceKm !== null
                                ? ` · ${activeFolder.minDistanceKm} km away`
                                : ''}
                            </span>
                          </div>
                          <h2 className="font-display text-2xl sm:text-3xl font-black text-[#231109]">
                            {activeFolder.area}
                          </h2>
                          <p className="text-sm text-[#4A2515]">
                            Is folder mein sirf <strong>{activeFolder.area}</strong> ke stalls,
                            tasveerein, aur tawa-hot dishes shamil hain.
                          </p>
                        </div>

                        <div className="space-y-2 pt-3 border-t border-[#E8D4B8]">
                          {activeFolder.stalls.map((stall) => {
                            const isFav = favouriteIds.includes(stall.id);
                            return (
                              <div
                                key={stall.id}
                                className="flex flex-wrap items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="font-bold text-sm text-[#231109]">{stall.name}</p>
                                  <p className="text-[#7A4B2E]">
                                    {stall.isDemo ? 'Demo · ' : ''}
                                    {stall.address} · {stall.prepTimeMins} min · PKR{' '}
                                    {stall.deliveryFeePkr} delivery
                                    {stall.selfPickupEnabled ? ' · Self-Pickup' : ''}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleFavourite(stall.id)}
                                    aria-label={isFav ? 'Remove favourite' : 'Save favourite'}
                                    className="min-h-[42px] min-w-[42px] rounded-xl border border-[#E8D4B8] bg-[#FDF1E0] flex items-center justify-center"
                                  >
                                    <Heart
                                      className={`w-4 h-4 ${
                                        isFav ? 'fill-[#EA580C] text-[#EA580C]' : 'text-[#4A2515]'
                                      }`}
                                    />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setActiveStallId(stall.id)}
                                    className="min-h-[42px] px-3.5 rounded-xl border border-[#E8D4B8] bg-white hover:bg-[#FDF1E0] font-bold text-[#231109] inline-flex items-center gap-1.5"
                                  >
                                    <Star className="w-3.5 h-3.5 text-[#EA580C]" />
                                    <span>
                                      {stall.averageRating !== null
                                        ? `${stall.averageRating.toFixed(1)} (${stall.reviewCount})`
                                        : 'Stall Info & Reviews'}
                                    </span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Dishes Strictly Inside This Muhalla Folder */}
                  <div className="space-y-4">
                    <div className="flex items-baseline justify-between">
                      <h3 className="font-display text-xl sm:text-2xl font-extrabold text-[#231109]">
                        {activeFolder.area} Menu &amp; Pictures
                      </h3>
                      <span className="text-xs font-semibold text-[#7A4B2E] tabular-nums">
                        {activeFolder.dishes.length}{' '}
                        {activeFolder.dishes.length === 1 ? 'dish' : 'dishes'}
                      </span>
                    </div>

                    {activeFolder.dishes.length === 0 ? (
                      <div className="p-8 rounded-2xl bg-white border border-[#E8D4B8] text-center text-sm text-[#7A4B2E]">
                        No dishes match the selected category inside {activeFolder.area}. Switch to{' '}
                        <strong>All</strong> above to view every item in this Muhalla folder.
                      </div>
                    ) : (
                      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                        {activeFolder.dishes.map(({ stall, item }) =>
                          renderDishCard(stall, item, false)
                        )}
                      </div>
                    )}
                  </div>

                  {/* Owner-Added Extra Photos Strictly For This Muhalla */}
                  {activeFolder.extraScenes.length > 0 && (
                    <div className="space-y-3 pt-4 border-t border-[#E8D4B8]">
                      <h3 className="font-display text-lg font-extrabold text-[#231109]">
                        More Photos from {activeFolder.area}
                      </h3>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                        {activeFolder.extraScenes.map((scene) => (
                          <button
                            key={scene.id}
                            type="button"
                            onClick={() => setActiveStallId(scene.stallId)}
                            className="rounded-2xl overflow-hidden bg-white border border-[#E8D4B8] hover:border-[#EA580C] text-left transition-all"
                          >
                            <div className="aspect-[4/3] bg-[#180B05]">
                              <FoodFrameImage
                                src={scene.imageUrl}
                                alt={scene.title}
                                containerRatio="card"
                              />
                            </div>
                            <div className="p-3">
                              <p className="text-xs font-bold text-[#231109] line-clamp-1">
                                {scene.title}
                              </p>
                              <p className="text-[11px] text-[#7A4B2E] truncate">
                                {scene.locationText}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* OVERVIEW: 1) MUHALLA FOLDERS GRID + 2) QUICK 1-TAP DISHES BELOW */
                <div className="space-y-10">
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#231109]">
                        Muhalla Folders
                      </h2>
                      <span className="text-xs font-bold text-[#7A4B2E] tabular-nums">
                        {muhallaFolders.length} Folders
                      </span>
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                      {muhallaFolders.map((folder) => {
                        const primaryStall = folder.stalls[0];
                        const isFav = folder.stalls.some((s) => favouriteIds.includes(s.id));

                        return (
                          <div key={folder.key} className="flex flex-col group">
                            {/* Tactile Folder Top Tab */}
                            <div className="flex items-center justify-between pr-2">
                              <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-t-2xl bg-gradient-to-r from-[#EA580C] to-[#D97706] text-white text-xs font-bold shadow-xs">
                                <Folder className="w-3.5 h-3.5" />
                                <span>{folder.city}</span>
                              </span>
                              <span className="text-[11px] font-semibold text-[#7A4B2E] tabular-nums">
                                {folder.dishes.length}{' '}
                                {folder.dishes.length === 1 ? 'Item' : 'Items'}
                                {folder.minDistanceKm !== null ? ` · ${folder.minDistanceKm} km` : ''}
                              </span>
                            </div>

                            {/* Folder Body */}
                            <article className="flex-1 rounded-b-2xl rounded-tr-2xl bg-white border-2 border-[#E8D4B8] group-hover:border-[#EA580C] group-hover:shadow-md overflow-hidden flex flex-col transition-all duration-200">
                              <div
                                onClick={() => setActiveMuhallaKey(folder.key)}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ')
                                    setActiveMuhallaKey(folder.key);
                                }}
                                className="relative aspect-[4/3] bg-[#180B05] overflow-hidden cursor-pointer"
                              >
                                <FoodFrameImage
                                  src={folder.coverImage}
                                  alt={`${folder.area} muhalla folder`}
                                  containerRatio="card"
                                  fallbackLabel={folder.area}
                                />

                                {primaryStall && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleToggleFavourite(primaryStall.id);
                                    }}
                                    aria-label={
                                      isFav ? 'Remove from favourites' : 'Save muhalla stall'
                                    }
                                    className="absolute top-3 right-3 z-[3] min-h-[44px] min-w-[44px] rounded-xl bg-[#FFF9F0]/92 backdrop-blur-sm flex items-center justify-center text-[#231109] hover:bg-white transition-colors"
                                  >
                                    <Heart
                                      className={`w-5 h-5 ${
                                        isFav ? 'fill-[#EA580C] text-[#EA580C]' : ''
                                      }`}
                                    />
                                  </button>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => setActiveMuhallaKey(folder.key)}
                                className="p-4 flex-1 flex flex-col justify-between gap-3 text-left cursor-pointer"
                              >
                                <div className="space-y-1">
                                  <p className="text-xs text-[#7A4B2E] truncate">
                                    {primaryStall?.isDemo ? 'Demo Folder · ' : ''}
                                    {folder.stalls.map((s) => s.name).join(' · ')}
                                  </p>
                                  <h3 className="font-display text-xl font-black text-[#231109] leading-snug">
                                    {folder.area}
                                  </h3>
                                  <p className="text-xs text-[#4A2515] line-clamp-2 leading-relaxed">
                                    {primaryStall?.description}
                                  </p>
                                </div>

                                <div className="flex items-center justify-between pt-2.5 border-t border-[#E8D4B8] text-xs font-bold">
                                  <span className="text-[#7A4B2E] tabular-nums">
                                    {primaryStall?.prepTimeMins ?? 15} min · PKR{' '}
                                    {primaryStall?.deliveryFeePkr ?? 100} fee
                                  </span>
                                  <span className="text-[#EA580C] inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                                    <span>Open Folder</span>
                                    <ChevronRight className="w-4 h-4" />
                                  </span>
                                </div>
                              </button>
                            </article>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Quick 1-Tap Dishes Grid Across Selected Muhallas */}
                  {overviewDishes.length > 0 && (
                    <div className="space-y-4 pt-6 border-t border-[#E8D4B8]">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#231109]">
                          Fresh Dishes
                        </h2>
                        <span className="text-xs font-semibold text-[#7A4B2E] tabular-nums">
                          {overviewDishes.length} Dishes
                        </span>
                      </div>

                      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                        {overviewDishes.map(({ stall, item }) =>
                          renderDishCard(stall, item, true)
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        )}

        {section === 'orders' && (
          <OrdersView
            token={token}
            currentUser={currentUser}
            onRequireAuth={() => {
              setAuthModalMode('login');
              setAuthModalOpen(true);
            }}
            onRefreshStalls={loadStalls}
          />
        )}

        {section === 'vendor' && (
          <VendorPortal
            token={token}
            currentUser={currentUser}
            locations={locations}
            categories={categories}
            onRequireAuth={(mode = 'login') => {
              setAuthModalMode(mode);
              setAuthModalOpen(true);
            }}
            onQuickDemoVendor={() => handleQuickDemoRole('vendor')}
            onRefreshPublicStalls={loadStalls}
          />
        )}

        {section === 'rider' && (
          <RiderPortal
            token={token}
            currentUser={currentUser}
            onRequireAuth={(mode = 'login') => {
              setAuthModalMode(mode);
              setAuthModalOpen(true);
            }}
            onQuickDemoRider={() => handleQuickDemoRole('rider')}
          />
        )}

        {section === 'admin' && (
          <AdminPortal
            token={token}
            currentUser={currentUser}
            onRequireAdminAuth={() => {
              setAuthModalMode('admin');
              setAuthModalOpen(true);
            }}
            onRefreshPublicStalls={loadStalls}
          />
        )}

        {section === 'account' && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="p-6 rounded-2xl bg-white border border-[#E8D4B8] space-y-4">
              {currentUser ? (
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase text-[#EA580C]">
                      {currentUser.role} Account
                      {currentUser.isDemo ? ' · Demo Sandbox' : ''}
                    </p>
                    <h2 className="text-2xl font-bold mt-0.5">{currentUser.fullName}</h2>
                    <p className="text-sm text-[#4A2515]">{currentUser.email}</p>
                    <p className="text-xs text-[#7A4B2E] mt-1">
                      {currentUser.phone} · {currentUser.city}, {currentUser.area}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="min-h-[44px] px-4 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              ) : (
                <div className="text-center py-4 space-y-3">
                  <div className="flex justify-center">
                    <GaliKaZaiqaMark size="lg" />
                  </div>
                  <p className="text-sm text-[#4A2515]">
                    Sign in or register as a Customer, Vendor, Rider, or Owner/Admin.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthModalMode('login');
                      setAuthModalOpen(true);
                    }}
                    className="min-h-[44px] px-6 rounded-xl bg-gradient-to-r from-[#EA580C] to-[#D97706] hover:from-[#C2410C] hover:to-[#B45309] text-white text-sm font-bold"
                  >
                    Sign In / Create Account
                  </button>
                </div>
              )}
            </div>

            {/* Role Portals Access (Android Thumb Navigation) */}
            <div className="grid sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => setSection('vendor')}
                className="min-h-[64px] p-4 rounded-2xl bg-white border border-[#E8D4B8] hover:border-[#EA580C] text-left flex items-center gap-3"
              >
                <Store className="w-5 h-5 text-[#EA580C] shrink-0" />
                <div>
                  <p className="font-bold text-sm">Vendor Portal</p>
                  <p className="text-xs text-[#7A4B2E]">Stall, menu &amp; sales</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSection('rider')}
                className="min-h-[64px] p-4 rounded-2xl bg-white border border-[#E8D4B8] hover:border-[#EA580C] text-left flex items-center gap-3"
              >
                <Bike className="w-5 h-5 text-[#EA580C] shrink-0" />
                <div>
                  <p className="font-bold text-sm">Rider Portal</p>
                  <p className="text-xs text-[#7A4B2E]">Deliveries &amp; status</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSection('admin')}
                className="min-h-[64px] p-4 rounded-2xl bg-white border border-[#E8D4B8] hover:border-[#EA580C] text-left flex items-center gap-3"
              >
                <Shield className="w-5 h-5 text-[#EA580C] shrink-0" />
                <div>
                  <p className="font-bold text-sm">Owner Studio &amp; Admin</p>
                  <p className="text-xs text-[#7A4B2E]">Photos, prices &amp; locations</p>
                </div>
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[#FDF1E0] border border-[#E8D4B8] flex items-center justify-between gap-3">
              <p className="text-xs text-[#4A2515]">
                Supabase schema (`supabase/schema.sql`) and external API key guide
              </p>
              <button
                type="button"
                onClick={() => setDocsOpen(true)}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#231109] text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                View Docs
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Quiet Footer (Desktop) */}
      <footer className="hidden md:block border-t border-[#E8D4B8] bg-[#FDF1E0]">
        <div className="max-w-7xl mx-auto px-6 py-6 flex items-center justify-between text-xs text-[#7A4B2E]">
          <div className="flex items-center gap-3">
            <GaliKaZaiqaMark size="sm" />
            <span>· Pakistani Street Food Delivery · Muhalla Folders · COD &amp; Self-Pickup</span>
          </div>
          <button
            type="button"
            onClick={() => setDocsOpen(true)}
            className="font-bold text-[#231109] hover:text-[#EA580C] transition-colors"
          >
            Supabase Schema &amp; API Keys
          </button>
        </div>
      </footer>

      {/* Mobile Android Bottom Navigation Bar (Natural Thumb Zone, 64px height) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FFF9F0]/95 backdrop-blur-md border-t border-[#E8D4B8] pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          <button
            type="button"
            onClick={() => setSection('explore')}
            className={`min-h-[48px] flex flex-col items-center justify-center ${
              section === 'explore' ? 'text-[#EA580C]' : 'text-[#4A2515]'
            }`}
          >
            <Compass className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-1">Folders</span>
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="min-h-[48px] flex flex-col items-center justify-center text-[#4A2515]"
          >
            <ShoppingBag className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-1 tabular-nums">
              Bag ({totalCartItems})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSection('orders')}
            className={`min-h-[48px] flex flex-col items-center justify-center ${
              section === 'orders' ? 'text-[#EA580C]' : 'text-[#4A2515]'
            }`}
          >
            <Clock className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-1">Orders</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (currentUser?.role === 'vendor') setSection('vendor');
              else if (currentUser?.role === 'rider') setSection('rider');
              else if (currentUser?.role === 'admin') setSection('admin');
              else setSection('vendor');
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center ${
              section === 'vendor' || section === 'rider' || section === 'admin'
                ? 'text-[#EA580C]'
                : 'text-[#4A2515]'
            }`}
          >
            <Store className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-1">Portal</span>
          </button>

          <button
            type="button"
            onClick={() => setSection('account')}
            className={`min-h-[48px] flex flex-col items-center justify-center ${
              section === 'account' ? 'text-[#EA580C]' : 'text-[#4A2515]'
            }`}
          >
            <User className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-1">Account</span>
          </button>
        </div>
      </nav>

      {/* Single-Vendor Cart Conflict Modal */}
      {pendingSwitchItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E0F09]/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-sm w-full p-5 rounded-2xl bg-[#FFFBF5] border border-[#E5D1B8] space-y-4 shadow-2xl">
            <h3 className="text-lg font-bold">Start a new single-vendor cart?</h3>
            <p className="text-sm text-[#4A2C1D]">
              Your bag currently has items from{' '}
              <strong className="text-[#231109]">{cart[0]?.stall.name}</strong>. GALI KA ZAIQA
              orders support one vendor per order. Replace your bag with{' '}
              <strong className="text-[#231109]">{pendingSwitchItem.stall.name}</strong>?
            </p>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setPendingSwitchItem(null)}
                className="min-h-[44px] px-4 rounded-xl border border-[#E5D1B8] text-xs font-semibold"
              >
                Keep Current Bag
              </button>
              <button
                type="button"
                onClick={() => {
                  const { stall, item } = pendingSwitchItem;
                  setCart([{ stall, menuItem: item, quantity: 1 }]);
                  setPendingSwitchItem(null);
                  showToast(`Started new bag from ${stall.name}`);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-[#EA580C] text-white text-xs font-semibold"
              >
                Replace Bag
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#2A160D] text-[#FFFBF5] text-xs font-semibold shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}

      {/* Modals & Drawers */}
      <StallDetailModal
        stallId={activeStallId}
        isFavourite={activeStallId ? favouriteIds.includes(activeStallId) : false}
        cart={cart}
        onClose={() => setActiveStallId(null)}
        onToggleFavourite={handleToggleFavourite}
        onAddToCart={handleAddToCart}
        onUpdateCartQty={handleUpdateCartQty}
      />

      <CartDrawer
        open={cartOpen}
        cart={cart}
        currentUser={currentUser}
        token={token}
        selectedCity={selectedCity}
        selectedArea={selectedArea}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onClearCart={() => setCart([])}
        onRequireAuth={() => {
          setAuthModalMode('login');
          setAuthModalOpen(true);
        }}
        onOrderPlaced={handleOrderPlaced}
      />

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        locations={locations}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      <ApiDocsModal
        open={docsOpen}
        onClose={() => setDocsOpen(false)}
        supabaseConfigured={envStatus.supabaseConfigured}
        googleMapsConfigured={envStatus.googleMapsConfigured}
      />
    </div>
  );
}
