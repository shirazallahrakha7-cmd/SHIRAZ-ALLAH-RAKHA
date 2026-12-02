import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bike,
  Clock,
  Compass,
  Heart,
  LocateFixed,
  LogOut,
  MapPin,
  Search,
  Shield,
  ShoppingBag,
  Star,
  Store,
  User,
  Utensils,
} from 'lucide-react';
import { AdminPortal } from './components/AdminPortal';
import { ApiDocsModal } from './components/ApiDocsModal';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { OrdersView } from './components/OrdersView';
import { RiderPortal } from './components/RiderPortal';
import { StallDetailModal } from './components/StallDetailModal';
import { VendorPortal } from './components/VendorPortal';
import { api, type StallWithMenu } from './lib/api';
import type { CartItem, LocationArea, MenuItem, Order, PublicUser, Stall } from './types';

type ActiveSection = 'explore' | 'orders' | 'vendor' | 'rider' | 'admin' | 'account';

export default function App() {
  const [section, setSection] = useState<ActiveSection>('explore');

  // Auth held strictly in React memory (never localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup' | 'admin'>('login');

  // Locations & filters
  const [locations, setLocations] = useState<LocationArea[]>([]);
  const [categories, setCategories] = useState<string[]>([
    'All',
    'Bun Kebab & Rolls',
    'Biryani & Pulao',
    'BBQ & Kebabs',
    'Chaat & Snacks',
    'Chai & Paratha',
  ]);
  const [selectedCity, setSelectedCity] = useState<string>('All Cities');
  const [selectedArea, setSelectedArea] = useState<string>('All Areas');
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [favouritesOnly, setFavouritesOnly] = useState(false);

  // Stalls & favourites
  const [stalls, setStalls] = useState<StallWithMenu[]>([]);
  const [stallsLoading, setStallsLoading] = useState(true);
  const [stallsError, setStallsError] = useState('');
  const [favouriteIds, setFavouriteIds] = useState<string[]>([]);
  const [activeStallId, setActiveStallId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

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
        setSelectedCity('All Cities');
        setSelectedArea('All Areas');
        setGpsLoading(false);
        showToast('Sorted stalls closest to your GPS coordinates.');
      },
      () => {
        setGpsLoading(false);
        showToast('Location permission declined. Select a city & area instead.');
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

  const cities = useMemo(
    () => ['All Cities', ...Array.from(new Set(locations.map((l) => l.city)))],
    [locations]
  );

  const areasForSelectedCity = useMemo(() => {
    if (selectedCity === 'All Cities') {
      return ['All Areas', ...locations.map((l) => l.area)];
    }
    return [
      'All Areas',
      ...locations.filter((l) => l.city === selectedCity).map((l) => l.area),
    ];
  }, [locations, selectedCity]);

  const displayedStalls = useMemo(() => {
    if (!favouritesOnly) return stalls;
    return stalls.filter((s) => favouriteIds.includes(s.id));
  }, [stalls, favouritesOnly, favouriteIds]);

  const totalCartItems = cart.reduce((sum, entry) => sum + entry.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFBF5] text-[#2A160D]">
      {/* Desktop Top Bar (3-zone contract: Wordmark — 5 Links — 1 Primary Action) */}
      <header className="hidden md:block sticky top-0 z-30 bg-[#FFFBF5]/95 backdrop-blur-md border-b border-[#E5D1B8]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setSection('explore')}
            className="text-xl font-extrabold tracking-tight text-[#2A160D] whitespace-nowrap shrink-0"
          >
            Street<span className="text-[#EA580C]">Bite</span>
          </button>

          <nav className="flex items-center gap-6 text-sm font-medium text-[#4A2C1D]">
            {(
              [
                { id: 'explore', label: 'Explore' },
                { id: 'orders', label: 'Orders' },
                { id: 'vendor', label: 'Vendor' },
                { id: 'rider', label: 'Rider' },
                { id: 'admin', label: 'Admin' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  section === item.id
                    ? 'border-[#EA580C] text-[#2A160D] font-semibold'
                    : 'border-transparent hover:text-[#2A160D]'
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
              className="min-h-[40px] px-4 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="tabular-nums">Bag ({totalCartItems})</span>
            </button>
            {currentUser ? (
              <button
                type="button"
                onClick={() => setSection('account')}
                className="min-h-[40px] px-3 rounded-xl border border-[#E5D1B8] bg-[#FAF3E8] hover:bg-[#F2E5D5] text-xs font-semibold text-[#2A160D] whitespace-nowrap shrink-0"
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
                className="min-h-[40px] px-4 rounded-xl border border-[#E5D1B8] bg-white hover:bg-[#FAF3E8] text-xs font-semibold text-[#2A160D] whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Compact Sticky Top Bar (52px height) */}
      <header className="md:hidden sticky top-0 z-30 h-[52px] px-4 bg-[#FFFBF5]/95 backdrop-blur-md border-b border-[#E5D1B8] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setSection('explore')}
          className="text-lg font-extrabold tracking-tight text-[#2A160D] whitespace-nowrap shrink-0"
        >
          Street<span className="text-[#EA580C]">Bite</span>
        </button>

        <button
          type="button"
          onClick={() => setSection('explore')}
          className="text-xs font-medium text-[#4A2C1D] truncate max-w-[170px] flex items-center gap-1"
        >
          <MapPin className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
          <span className="truncate">
            {selectedArea !== 'All Areas'
              ? `${selectedArea}`
              : selectedCity !== 'All Cities'
              ? selectedCity
              : 'All Pakistan'}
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
          className="min-h-[40px] px-3 rounded-lg bg-[#2A160D] text-[#FFFBF5] text-xs font-semibold whitespace-nowrap shrink-0"
        >
          {currentUser ? currentUser.fullName.split(' ')[0] : 'Sign In'}
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-8 pb-24 md:pb-12">
        {section === 'explore' && (
          <div className="space-y-8">
            {/* Hero Split Section */}
            <section className="grid lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-6 p-6 sm:p-8 rounded-3xl bg-[#2A160D] text-[#FFFBF5] flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <p className="text-xs font-medium text-[#F97316]">
                    Pakistan Neighborhood Street Stalls · Cash on Delivery & Self-Pickup
                  </p>
                  <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.1] text-balance">
                    Tawa-hot street food, straight from your bazaar.
                  </h1>
                  <p className="text-sm sm:text-base text-[#F2E5D5] max-w-xl leading-relaxed">
                    Order Burns Road bun kebabs, Karachi biryani, charcoal seekh tikka, gol
                    gappay, and kulhad chai. One stall per order for fresh, piping-hot dispatch.
                  </p>
                </div>

                {/* Location & Search Controls */}
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <select
                      aria-label="Select city"
                      value={selectedCity}
                      onChange={(e) => {
                        setSelectedCity(e.target.value);
                        setSelectedArea('All Areas');
                        setGpsCoords(null);
                      }}
                      className="min-h-[44px] px-3 rounded-xl bg-[#3E2216] border border-[#593525] text-xs font-medium text-[#FFFBF5] focus:outline-none focus:border-[#EA580C]"
                    >
                      {cities.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Select neighborhood area"
                      value={selectedArea}
                      onChange={(e) => {
                        setSelectedArea(e.target.value);
                        setGpsCoords(null);
                      }}
                      className="min-h-[44px] px-3 rounded-xl bg-[#3E2216] border border-[#593525] text-xs font-medium text-[#FFFBF5] focus:outline-none focus:border-[#EA580C]"
                    >
                      {areasForSelectedCity.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={handleUseGps}
                      disabled={gpsLoading}
                      className="col-span-2 sm:col-span-1 min-h-[44px] px-3 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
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
                      placeholder="Search bun kebab, biryani, seekh tikka, or area..."
                      className="w-full min-h-[48px] pl-10 pr-4 rounded-xl bg-[#FFFBF5] text-[#2A160D] placeholder-[#7A5441] text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                    />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 relative rounded-3xl overflow-hidden min-h-[240px] lg:min-h-[380px] bg-[#2A160D]">
                {!failedImages['hero'] ? (
                  <img
                    src="/src/assets/images/hero_pakistani_street_food_1796220866899.jpg"
                    alt="Authentic Pakistani street food spread with charcoal seekh kebabs, saffron biryani, and samosas"
                    referrerPolicy="no-referrer"
                    onError={() => setFailedImages((p) => ({ ...p, hero: true }))}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#FAF3E8]/70">
                    <Utensils className="w-12 h-12" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#1E0F09]/85 via-[#1E0F09]/25 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-3 text-[#FFFBF5]">
                  <div>
                    <p className="text-xs text-[#F2E5D5]">
                      Sample Demo Catalog · Real Orders & Reviews
                    </p>
                    <p className="text-lg font-bold">
                      Independent Riders & Self-Pickup Stalls
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Category Tabs & Favourites Filter */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex overflow-x-auto no-scrollbar gap-1.5 p-1 bg-[#FAF3E8] border border-[#E5D1B8] rounded-xl max-w-full">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        selectedCategory === cat
                          ? 'bg-[#2A160D] text-[#FFFBF5]'
                          : 'text-[#4A2C1D] hover:text-[#2A160D]'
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

              {/* Stalls Grid */}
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
              ) : displayedStalls.length === 0 ? (
                <div className="p-10 rounded-2xl bg-white border border-[#E5D1B8] text-center space-y-2">
                  <p className="font-bold text-base">No matching street food stalls found</p>
                  <p className="text-sm text-[#7A5441]">
                    Try clearing your search query, switching to All Cities, or turning off the
                    Favourites filter.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('All');
                      setSelectedCity('All Cities');
                      setSelectedArea('All Areas');
                      setFavouritesOnly(false);
                      setGpsCoords(null);
                    }}
                    className="min-h-[44px] px-5 rounded-xl bg-[#2A160D] text-white text-xs font-semibold mt-2"
                  >
                    Reset All Filters
                  </button>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {displayedStalls.map((stall) => {
                    const isFav = favouriteIds.includes(stall.id);
                    const matchingDishes = searchQuery.trim()
                      ? stall.menuItems.filter((m) =>
                          m.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
                        )
                      : stall.menuItems.slice(0, 2);

                    return (
                      <article
                        key={stall.id}
                        className="group rounded-2xl bg-white border border-[#E5D1B8] overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
                      >
                        <div
                          onClick={() => setActiveStallId(stall.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') setActiveStallId(stall.id);
                          }}
                          className="relative aspect-[4/3] bg-[#2A160D] overflow-hidden cursor-pointer"
                        >
                          {!failedImages[stall.id] && stall.coverImage ? (
                            <img
                              src={stall.coverImage}
                              alt={stall.name}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedImages((p) => ({ ...p, [stall.id]: true }))
                              }
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#FAF3E8]/70">
                              <Utensils className="w-8 h-8" />
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleFavourite(stall.id);
                            }}
                            aria-label={isFav ? 'Remove from favourites' : 'Save stall to favourites'}
                            className="absolute top-3 right-3 min-h-[44px] min-w-[44px] rounded-xl bg-[#FFFBF5]/90 backdrop-blur-sm flex items-center justify-center text-[#2A160D] hover:bg-white transition-colors"
                          >
                            <Heart
                              className={`w-5 h-5 ${
                                isFav ? 'fill-[#EA580C] text-[#EA580C]' : ''
                              }`}
                            />
                          </button>
                        </div>

                        <div
                          onClick={() => setActiveStallId(stall.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') setActiveStallId(stall.id);
                          }}
                          className="p-4 flex-1 flex flex-col justify-between gap-3 cursor-pointer text-left"
                        >
                          <div className="space-y-1.5">
                            {/* Clean unboxed metadata (Zero-pill discipline) */}
                            <p className="text-xs text-[#7A5441] truncate">
                              {stall.isDemo ? 'Demo Stall · ' : ''}
                              {stall.city}, {stall.area}
                              {stall.distanceKm !== null ? ` · ${stall.distanceKm} km` : ''}
                            </p>
                            <h2 className="text-lg font-bold text-[#2A160D] leading-snug">
                              {stall.name}
                            </h2>
                            <p className="text-xs text-[#4A2C1D] line-clamp-2 leading-relaxed">
                              {stall.description}
                            </p>
                          </div>

                          <div className="space-y-2.5 pt-2 border-t border-[#E5D1B8]">
                            {matchingDishes.length > 0 && (
                              <p className="text-xs text-[#4A2C1D] truncate">
                                Menu: {matchingDishes.map((d) => `${d.name} (PKR ${d.pricePkr})`).join(' · ')}
                              </p>
                            )}
                            <div className="flex items-center justify-between text-xs">
                              <span className="inline-flex items-center gap-1 text-[#2A160D] font-medium">
                                <Star className="w-3.5 h-3.5 text-[#EA580C]" />
                                {stall.averageRating !== null
                                  ? `${stall.averageRating.toFixed(1)} (${stall.reviewCount})`
                                  : 'No reviews yet'}
                              </span>
                              <span className="text-[#7A5441] tabular-nums">
                                {stall.prepTimeMins} min · PKR {stall.deliveryFeePkr} fee
                              </span>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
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
            <div className="p-6 rounded-2xl bg-white border border-[#E5D1B8] space-y-4">
              {currentUser ? (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase text-[#EA580C]">
                        {currentUser.role} Account
                        {currentUser.isDemo ? ' · Demo Sandbox' : ''}
                      </p>
                      <h2 className="text-2xl font-bold mt-0.5">{currentUser.fullName}</h2>
                      <p className="text-sm text-[#4A2C1D]">{currentUser.email}</p>
                      <p className="text-xs text-[#7A5441] mt-1">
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
                </>
              ) : (
                <div className="text-center py-4 space-y-3">
                  <User className="w-10 h-10 text-[#EA580C] mx-auto" />
                  <h2 className="text-xl font-bold">Welcome to StreetBite</h2>
                  <p className="text-sm text-[#4A2C1D]">
                    Sign in or register as a Customer, Vendor, Rider, or Admin.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthModalMode('login');
                      setAuthModalOpen(true);
                    }}
                    className="min-h-[44px] px-6 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold"
                  >
                    Sign In / Create Account
                  </button>
                </div>
              )}
            </div>

            {/* Role Portals Access (Great for Android Thumb Navigation) */}
            <div className="grid sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => setSection('vendor')}
                className="min-h-[64px] p-4 rounded-2xl bg-white border border-[#E5D1B8] hover:border-[#EA580C] text-left flex items-center gap-3"
              >
                <Store className="w-5 h-5 text-[#EA580C] shrink-0" />
                <div>
                  <p className="font-bold text-sm">Vendor Portal</p>
                  <p className="text-xs text-[#7A5441]">Stall, menu & sales</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSection('rider')}
                className="min-h-[64px] p-4 rounded-2xl bg-white border border-[#E5D1B8] hover:border-[#EA580C] text-left flex items-center gap-3"
              >
                <Bike className="w-5 h-5 text-[#EA580C] shrink-0" />
                <div>
                  <p className="font-bold text-sm">Rider Portal</p>
                  <p className="text-xs text-[#7A5441]">Deliveries & status</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setSection('admin')}
                className="min-h-[64px] p-4 rounded-2xl bg-white border border-[#E5D1B8] hover:border-[#EA580C] text-left flex items-center gap-3"
              >
                <Shield className="w-5 h-5 text-[#EA580C] shrink-0" />
                <div>
                  <p className="font-bold text-sm">Admin Portal</p>
                  <p className="text-xs text-[#7A5441]">Approvals & support</p>
                </div>
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF3E8] border border-[#E5D1B8] flex items-center justify-between gap-3">
              <p className="text-xs text-[#4A2C1D]">
                Supabase schema (`supabase/schema.sql`) and external API key guide
              </p>
              <button
                type="button"
                onClick={() => setDocsOpen(true)}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#2A160D] text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                View Docs
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Quiet Footer (Desktop) */}
      <footer className="hidden md:block border-t border-[#E5D1B8] bg-[#FAF3E8]">
        <div className="max-w-7xl mx-auto px-6 py-6 flex items-center justify-between text-xs text-[#7A5441]">
          <span>
            StreetBite · Pakistani Street Food Delivery · Demo stalls clearly marked · Cash on
            Delivery & Self-Pickup
          </span>
          <button
            type="button"
            onClick={() => setDocsOpen(true)}
            className="font-semibold text-[#2A160D] hover:text-[#EA580C] transition-colors"
          >
            Supabase Schema & API Keys
          </button>
        </div>
      </footer>

      {/* Mobile Android Bottom Navigation Bar (Natural Thumb Zone, 64px height) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FFFBF5]/95 backdrop-blur-md border-t border-[#E5D1B8] pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          <button
            type="button"
            onClick={() => setSection('explore')}
            className={`min-h-[48px] flex flex-col items-center justify-center ${
              section === 'explore' ? 'text-[#EA580C]' : 'text-[#4A2C1D]'
            }`}
          >
            <Compass className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-1">Explore</span>
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="min-h-[48px] flex flex-col items-center justify-center text-[#4A2C1D]"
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
              section === 'orders' ? 'text-[#EA580C]' : 'text-[#4A2C1D]'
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
                : 'text-[#4A2C1D]'
            }`}
          >
            <Store className="w-5 h-5" />
            <span className="text-[10px] font-semibold mt-1">Portal</span>
          </button>

          <button
            type="button"
            onClick={() => setSection('account')}
            className={`min-h-[48px] flex flex-col items-center justify-center ${
              section === 'account' ? 'text-[#EA580C]' : 'text-[#4A2C1D]'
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
              <strong className="text-[#2A160D]">{cart[0]?.stall.name}</strong>. StreetBite
              orders support one vendor per order. Replace your bag with{' '}
              <strong className="text-[#2A160D]">{pendingSwitchItem.stall.name}</strong>?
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
