import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import type {
  ApprovalStatus,
  ComplaintStatus,
  FulfillmentType,
  GalleryScene,
  Order,
  OrderStatus,
  UserRole,
} from '../src/types.ts';
import {
  hashPassword,
  signSessionToken,
  verifyEnvAdminPasscode,
  verifyPassword,
  verifySessionToken,
} from './auth.ts';
import {
  FOOD_CATEGORIES,
  haversineDistanceKm,
  PAKISTAN_LOCATIONS,
  StreetBiteStore,
  type StoredUser,
} from './store.ts';

interface AuthedRequest extends Request {
  currentUser?: StoredUser;
}

const VALID_SPICE_LEVELS = new Set(['Mild', 'Medium', 'Spicy', 'Extra Spicy']);

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) +
    '-' +
    crypto.randomBytes(3).toString('hex')
  );
}

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

function sanitizeImageUrl(raw: unknown): string {
  const val = String(raw ?? '').trim();
  if (!val) return '';
  if (
    val.startsWith('/uploads/') ||
    val.startsWith('/assets/') ||
    val.startsWith('/src/assets/') ||
    val.startsWith('https://') ||
    val.startsWith('http://')
  ) {
    return val;
  }
  return '';
}

export function createApiApp(store: StreetBiteStore) {
  const app = express();
  const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  app.use('/uploads', express.static(uploadsDir));
  app.use(express.json({ limit: '6mb' }));

  const requireAuth = (req: AuthedRequest, res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Sign in required to access this resource.' });
      return;
    }
    const token = header.slice('Bearer '.length).trim();
    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }
    const user = store.findUserById(payload.sub);
    if (!user || !user.isActive) {
      res.status(403).json({ error: 'Account is disabled or no longer exists.' });
      return;
    }
    req.currentUser = user;
    next();
  };

  const requireRole =
    (...roles: UserRole[]) =>
    (req: AuthedRequest, res: Response, next: NextFunction) => {
      if (!req.currentUser) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      if (!roles.includes(req.currentUser.role)) {
        res.status(403).json({ error: `Access restricted to: ${roles.join(', ')}.` });
        return;
      }
      next();
    };

  // Health & Metadata
  app.get('/api/health', (_req, res) => {
    const supabaseConfigured = Boolean(
      process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
    );
    res.json({
      ok: true,
      mode: supabaseConfigured ? 'supabase' : 'local-persistent-store',
      supabaseConfigured,
      googleMapsConfigured: Boolean(process.env.VITE_GOOGLE_MAPS_API_KEY),
    });
  });

  app.get('/api/locations', (_req, res) => {
    res.json({
      locations: PAKISTAN_LOCATIONS,
      categories: FOOD_CATEGORIES,
    });
  });

  // Auth: Admin bootstrap status
  app.get('/api/auth/admin-status', (_req, res) => {
    res.json({
      adminClaimed: store.hasRole('admin'),
      envPasscodeConfigured: Boolean(process.env.ADMIN_PASSCODE?.trim()),
    });
  });

  // Auth: First-run admin claim (only when no admin exists and ADMIN_PASSCODE env is unset)
  app.post('/api/auth/claim-admin', (req, res) => {
    if (process.env.ADMIN_PASSCODE?.trim()) {
      res.status(403).json({
        error: 'An environment ADMIN_PASSCODE is configured. Use the standard Admin sign-in.',
      });
      return;
    }
    if (store.hasRole('admin')) {
      res.status(409).json({
        error: 'An admin account has already been claimed. Please sign in with your credentials.',
      });
      return;
    }

    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const fullName = String(req.body?.fullName ?? 'GALI KA ZAIQA Owner').trim();
    const password = String(req.body?.password ?? '');

    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Provide a valid admin email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Admin password must be at least 8 characters.' });
      return;
    }
    if (store.findUserByEmail(email)) {
      res.status(409).json({ error: 'That email is already registered to another role.' });
      return;
    }

    const created = store.mutate((draft) => {
      const user: StoredUser = {
        id: `user-${crypto.randomUUID()}`,
        email,
        fullName: fullName || 'GALI KA ZAIQA Owner',
        phone: '+92 300 0000000',
        role: 'admin',
        city: 'Karachi',
        area: 'Burns Road',
        isActive: true,
        isDemo: false,
        createdAt: new Date().toISOString(),
        passwordHash: hashPassword(password),
      };
      draft.users.push(user);
      return user;
    });

    const token = signSessionToken(created);
    res.status(201).json({
      token,
      user: store.toPublicUser(created),
    });
  });

  // Auth: Public Signup (Customer, Vendor, Rider)
  app.post('/api/auth/signup', (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const fullName = String(req.body?.fullName ?? '').trim();
    const phone = String(req.body?.phone ?? '').trim();
    const city = String(req.body?.city ?? 'Karachi').trim() || 'Karachi';
    const area = String(req.body?.area ?? 'Burns Road').trim() || 'Burns Road';
    const requestedRole = String(req.body?.role ?? 'customer').trim() as UserRole;

    if (!['customer', 'vendor', 'rider'].includes(requestedRole)) {
      res.status(400).json({ error: 'Signup role must be customer, vendor, or rider.' });
      return;
    }
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (fullName.length < 2) {
      res.status(400).json({ error: 'Full name is required.' });
      return;
    }
    if (phone.length < 7) {
      res.status(400).json({ error: 'Valid Pakistani phone number is required.' });
      return;
    }
    if (store.findUserByEmail(email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const user = store.mutate((draft) => {
      const created: StoredUser = {
        id: `user-${crypto.randomUUID()}`,
        email,
        fullName,
        phone,
        role: requestedRole,
        city,
        area,
        isActive: true,
        isDemo: false,
        createdAt: new Date().toISOString(),
        passwordHash: hashPassword(password),
      };
      draft.users.push(created);
      return created;
    });

    const token = signSessionToken(user);
    res.status(201).json({
      token,
      user: store.toPublicUser(user),
    });
  });

  // Auth: Login
  app.post('/api/auth/login', (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    // If ADMIN_PASSCODE env var is set and matches, authenticate as admin
    if (verifyEnvAdminPasscode(password) && (email.includes('admin') || !store.findUserByEmail(email))) {
      let adminUser = store.getState().users.find((u) => u.role === 'admin');
      if (!adminUser) {
        adminUser = store.mutate((draft) => {
          const created: StoredUser = {
            id: `user-admin-env`,
            email,
            fullName: 'GALI KA ZAIQA Owner',
            phone: '+92 300 0000000',
            role: 'admin',
            city: 'Karachi',
            area: 'Burns Road',
            isActive: true,
            isDemo: false,
            createdAt: new Date().toISOString(),
            passwordHash: hashPassword(password),
          };
          draft.users.push(created);
          return created;
        });
      }
      const token = signSessionToken(adminUser);
      res.json({ token, user: store.toPublicUser(adminUser) });
      return;
    }

    const user = store.findUserByEmail(email);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (!user.isActive) {
      res.status(403).json({ error: 'This account has been suspended by an administrator.' });
      return;
    }

    // For admin accounts, allow either their claimed password OR ADMIN_PASSCODE if configured
    const passwordOk =
      user.role === 'admin' && process.env.ADMIN_PASSCODE?.trim()
        ? verifyEnvAdminPasscode(password) || verifyPassword(password, user.passwordHash)
        : verifyPassword(password, user.passwordHash);

    if (!passwordOk) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken(user);
    res.json({
      token,
      user: store.toPublicUser(user),
    });
  });

  // Auth: Quick Demo Login (Strictly limited to non-admin demo accounts)
  app.post('/api/auth/demo-login', (req, res) => {
    const role = String(req.body?.role ?? '') as UserRole;
    if (!['customer', 'vendor', 'rider'].includes(role)) {
      res.status(403).json({
        error: 'Demo quick sign-in is only available for Customer, Vendor, and Rider demo roles.',
      });
      return;
    }
    const demoUser = store
      .getState()
      .users.find((u) => u.isDemo && u.role === role && u.isActive);
    if (!demoUser) {
      res.status(404).json({ error: 'Demo user not found.' });
      return;
    }
    const token = signSessionToken(demoUser);
    res.json({
      token,
      user: store.toPublicUser(demoUser),
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: store.toPublicUser(req.currentUser!) });
  });

  // Public Browse: Stalls & Food Search
  app.get('/api/stalls', (req, res) => {
    const q = String(req.query.q ?? '').trim().toLowerCase();
    const category = String(req.query.category ?? 'All').trim();
    const city = String(req.query.city ?? '').trim();
    const area = String(req.query.area ?? '').trim();
    const lat = req.query.lat ? Number(req.query.lat) : null;
    const lng = req.query.lng ? Number(req.query.lng) : null;
    const nearbyOnly = req.query.nearbyOnly === 'true';

    const state = store.getState();

    const approvedStalls = state.stalls
      .filter((s) => s.approvalStatus === 'approved')
      .map((s) => {
        const enriched = store.enrichStall(s);
        const stallMenu = state.menuItems.filter((m) => m.stallId === s.id);
        const distanceKm =
          lat !== null && lng !== null && Number.isFinite(lat) && Number.isFinite(lng)
            ? haversineDistanceKm(lat, lng, s.latitude, s.longitude)
            : null;
        return {
          ...enriched,
          distanceKm,
          menuItems: stallMenu,
        };
      })
      .filter((s) => {
        if (city && city !== 'All Cities' && s.city.toLowerCase() !== city.toLowerCase()) {
          return false;
        }
        if (area && area !== 'All Areas' && s.area.toLowerCase() !== area.toLowerCase()) {
          // If nearbyOnly is false, still allow matching area first unless filtered strictly
          if (nearbyOnly) return false;
        }
        if (category && category !== 'All') {
          const matchesStallCat = s.category.toLowerCase() === category.toLowerCase();
          const matchesItemCat = s.menuItems.some(
            (m) => m.category.toLowerCase() === category.toLowerCase()
          );
          if (!matchesStallCat && !matchesItemCat) return false;
        }
        if (q) {
          const matchesStall =
            s.name.toLowerCase().includes(q) ||
            s.description.toLowerCase().includes(q) ||
            s.area.toLowerCase().includes(q) ||
            s.city.toLowerCase().includes(q) ||
            s.address.toLowerCase().includes(q) ||
            s.category.toLowerCase().includes(q);
          const matchesFood = s.menuItems.some(
            (m) =>
              m.name.toLowerCase().includes(q) ||
              m.description.toLowerCase().includes(q) ||
              m.category.toLowerCase().includes(q) ||
              (m.whereToFind ? m.whereToFind.toLowerCase().includes(q) : false)
          );
          if (!matchesStall && !matchesFood) return false;
        }
        return true;
      });

    approvedStalls.sort((a, b) => {
      if (a.distanceKm !== null && b.distanceKm !== null) {
        return a.distanceKm - b.distanceKm;
      }
      if (area) {
        const aAreaMatch = a.area.toLowerCase() === area.toLowerCase() ? 0 : 1;
        const bAreaMatch = b.area.toLowerCase() === area.toLowerCase() ? 0 : 1;
        if (aAreaMatch !== bAreaMatch) return aAreaMatch - bAreaMatch;
      }
      return a.prepTimeMins - b.prepTimeMins;
    });

    res.json({ stalls: approvedStalls, galleryScenes: state.galleryScenes ?? [] });
  });

  app.get('/api/stalls/:id', (req, res) => {
    const state = store.getState();
    const stall = state.stalls.find((s) => s.id === req.params.id);
    if (!stall || stall.approvalStatus !== 'approved') {
      res.status(404).json({ error: 'Stall not found or not currently approved.' });
      return;
    }
    const menuItems = state.menuItems.filter((m) => m.stallId === stall.id);
    const reviews = state.reviews
      .filter((r) => r.stallId === stall.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    res.json({
      stall: store.enrichStall(stall),
      menuItems,
      reviews,
    });
  });

  // Customer Favourites
  app.get('/api/favourites', requireAuth, (req: AuthedRequest, res) => {
    const ids = store
      .getState()
      .favourites.filter((f) => f.userId === req.currentUser!.id)
      .map((f) => f.stallId);
    res.json({ favouriteStallIds: ids });
  });

  app.post('/api/favourites/:stallId', requireAuth, (req: AuthedRequest, res) => {
    const stallId = String(req.params.stallId);
    const stall = store.getState().stalls.find((s) => s.id === stallId);
    if (!stall) {
      res.status(404).json({ error: 'Stall not found.' });
      return;
    }

    const favourited = store.mutate((draft) => {
      const idx = draft.favourites.findIndex(
        (f) => f.userId === req.currentUser!.id && f.stallId === stallId
      );
      if (idx >= 0) {
        draft.favourites.splice(idx, 1);
        return false;
      }
      draft.favourites.push({ userId: req.currentUser!.id, stallId });
      return true;
    });

    res.json({ stallId, favourited });
  });

  // Customer Orders (Strict One Vendor Per Order Enforcement)
  app.post('/api/orders', requireAuth, (req: AuthedRequest, res) => {
    const stallId = String(req.body?.stallId ?? '').trim();
    const fulfillmentType = String(req.body?.fulfillmentType ?? 'delivery') as FulfillmentType;
    const deliveryAddress = String(req.body?.deliveryAddress ?? '').trim();
    const deliveryArea = String(req.body?.deliveryArea ?? '').trim();
    const customerPhone = String(req.body?.customerPhone ?? req.currentUser!.phone ?? '').trim();
    const notes = String(req.body?.notes ?? '').trim();
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!stallId) {
      res.status(400).json({ error: 'stallId is required.' });
      return;
    }
    if (!['delivery', 'self_pickup'].includes(fulfillmentType)) {
      res.status(400).json({ error: 'Invalid fulfillment type.' });
      return;
    }
    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Cart cannot be empty.' });
      return;
    }
    if (customerPhone.length < 7) {
      res.status(400).json({ error: 'Valid phone number is required for Cash on Delivery.' });
      return;
    }
    if (fulfillmentType === 'delivery' && deliveryAddress.length < 5) {
      res.status(400).json({ error: 'Delivery street address is required.' });
      return;
    }

    const state = store.getState();
    const stall = state.stalls.find((s) => s.id === stallId);
    if (!stall || stall.approvalStatus !== 'approved') {
      res.status(404).json({ error: 'Selected stall is unavailable.' });
      return;
    }
    if (!stall.isOpen) {
      res.status(400).json({ error: `${stall.name} is currently closed for new orders.` });
      return;
    }
    if (fulfillmentType === 'self_pickup' && !stall.selfPickupEnabled) {
      res.status(400).json({ error: `${stall.name} does not offer self-pickup.` });
      return;
    }

    const orderItems: Order['items'] = [];
    const orderId = `order-${crypto.randomUUID()}`;
    let subtotalPkr = 0;

    for (const entry of rawItems) {
      const menuItemId = String(entry?.menuItemId ?? '').trim();
      const quantity = Number(entry?.quantity ?? 0);
      if (!menuItemId || !Number.isInteger(quantity) || quantity <= 0 || quantity > 50) {
        res.status(400).json({ error: 'Invalid item or quantity in cart.' });
        return;
      }
      const item = state.menuItems.find((m) => m.id === menuItemId);
      if (!item) {
        res.status(404).json({ error: `Menu item ${menuItemId} not found.` });
        return;
      }
      // Enforce ONE VENDOR PER ORDER
      if (item.stallId !== stall.id) {
        res.status(400).json({
          error:
            'One vendor per order: all items in an order must belong to the same street food stall.',
        });
        return;
      }
      if (!item.isAvailable) {
        res.status(400).json({ error: `${item.name} is currently sold out.` });
        return;
      }
      subtotalPkr += item.pricePkr * quantity;
      orderItems.push({
        id: `oi-${crypto.randomUUID()}`,
        orderId,
        menuItemId: item.id,
        itemName: item.name,
        unitPricePkr: item.pricePkr,
        quantity,
      });
    }

    const deliveryFeePkr = fulfillmentType === 'self_pickup' ? 0 : stall.deliveryFeePkr;
    const commissionRate = state.settings.defaultCommissionRate;
    const commissionPkr = Math.round(subtotalPkr * commissionRate);
    const totalPkr = subtotalPkr + deliveryFeePkr;

    const created = store.mutate((draft) => {
      const now = new Date().toISOString();
      const orderCode = `SB-${Math.floor(100000 + Math.random() * 900000)}`;
      const newOrder: Order = {
        id: orderId,
        orderCode,
        customerId: req.currentUser!.id,
        customerName: req.currentUser!.fullName,
        stallId: stall.id,
        stallName: stall.name,
        stallArea: stall.area,
        stallCity: stall.city,
        riderId: null,
        riderName: null,
        fulfillmentType,
        paymentMethod: 'cash_on_delivery',
        deliveryAddress:
          fulfillmentType === 'self_pickup'
            ? `Self-Pickup at ${stall.address}`
            : deliveryAddress,
        deliveryArea: deliveryArea || req.currentUser!.area || stall.area,
        customerPhone,
        notes,
        subtotalPkr,
        deliveryFeePkr,
        commissionRate,
        commissionPkr,
        totalPkr,
        status: 'placed',
        rejectionReason: null,
        items: orderItems,
        hasReview: false,
        createdAt: now,
        updatedAt: now,
      };
      draft.orders.unshift(newOrder);
      return newOrder;
    });

    res.status(201).json({ order: created });
  });

  app.get('/api/orders/mine', requireAuth, (req: AuthedRequest, res) => {
    const orders = store
      .getState()
      .orders.filter((o) => o.customerId === req.currentUser!.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ orders });
  });

  app.post('/api/orders/:id/cancel', requireAuth, (req: AuthedRequest, res) => {
    const updated = store.mutate((draft) => {
      const order = draft.orders.find(
        (o) => o.id === req.params.id && o.customerId === req.currentUser!.id
      );
      if (!order) return { error: 'Order not found.', status: 404 as const };
      if (order.status !== 'placed') {
        return {
          error: 'Only orders awaiting vendor acceptance can be cancelled.',
          status: 400 as const,
        };
      }
      order.status = 'cancelled';
      order.updatedAt = new Date().toISOString();
      return { order };
    });

    if ('error' in updated) {
      res.status(updated.status!).json({ error: updated.error });
      return;
    }
    res.json({ order: updated.order });
  });

  app.post('/api/orders/:id/review', requireAuth, (req: AuthedRequest, res) => {
    const rating = Number(req.body?.rating ?? 0);
    const comment = String(req.body?.comment ?? '').trim();

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
      return;
    }
    if (comment.length < 3) {
      res.status(400).json({ error: 'Please write a short review comment.' });
      return;
    }

    const result = store.mutate((draft) => {
      const order = draft.orders.find(
        (o) => o.id === req.params.id && o.customerId === req.currentUser!.id
      );
      if (!order) return { error: 'Order not found.', status: 404 as const };
      if (!['delivered', 'completed'].includes(order.status)) {
        return {
          error: 'You can only review an order after it has been delivered or picked up.',
          status: 400 as const,
        };
      }
      if (order.hasReview || draft.reviews.some((r) => r.orderId === order.id)) {
        return { error: 'This order has already been reviewed.', status: 409 as const };
      }

      const review = {
        id: `rev-${crypto.randomUUID()}`,
        orderId: order.id,
        customerId: req.currentUser!.id,
        customerName: req.currentUser!.fullName,
        stallId: order.stallId,
        rating,
        comment,
        createdAt: new Date().toISOString(),
      };
      draft.reviews.unshift(review);
      order.hasReview = true;
      return { review };
    });

    if ('error' in result) {
      res.status(result.status!).json({ error: result.error });
      return;
    }
    res.status(201).json({ review: result.review });
  });

  // Complaints (Customer / Vendor / Rider can submit)
  app.post('/api/complaints', requireAuth, (req: AuthedRequest, res) => {
    const subject = String(req.body?.subject ?? '').trim();
    const description = String(req.body?.description ?? '').trim();
    const orderId = req.body?.orderId ? String(req.body.orderId).trim() : null;

    if (subject.length < 3 || description.length < 6) {
      res.status(400).json({ error: 'Provide both a subject and detailed description.' });
      return;
    }

    const state = store.getState();
    const linkedOrder = orderId ? state.orders.find((o) => o.id === orderId) : undefined;

    const complaint = store.mutate((draft) => {
      const created = {
        id: `cmp-${crypto.randomUUID()}`,
        orderId: linkedOrder ? linkedOrder.id : null,
        orderCode: linkedOrder ? linkedOrder.orderCode : null,
        userId: req.currentUser!.id,
        userName: req.currentUser!.fullName,
        userRole: req.currentUser!.role,
        subject,
        description,
        status: 'open' as ComplaintStatus,
        adminNote: null,
        createdAt: new Date().toISOString(),
      };
      draft.complaints.unshift(created);
      return created;
    });

    res.status(201).json({ complaint });
  });

  app.get('/api/complaints/mine', requireAuth, (req: AuthedRequest, res) => {
    const complaints = store
      .getState()
      .complaints.filter((c) => c.userId === req.currentUser!.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ complaints });
  });

  // ================= VENDOR PORTAL ROUTES =================
  app.get(
    '/api/vendor/dashboard',
    requireAuth,
    requireRole('vendor', 'admin'),
    (req: AuthedRequest, res) => {
      const state = store.getState();
      const vendorStalls = state.stalls.filter((s) => s.vendorId === req.currentUser!.id);
      const requestedStallId = String(req.query.stallId ?? '');
      const activeStall =
        vendorStalls.find((s) => s.id === requestedStallId) ?? vendorStalls[0] ?? null;

      if (!activeStall) {
        res.json({
          stalls: [],
          activeStall: null,
          menuItems: [],
          orders: [],
          sales: {
            totalOrders: 0,
            completedOrders: 0,
            grossSalesPkr: 0,
            commissionPkr: 0,
            netEarningsPkr: 0,
          },
        });
        return;
      }

      const stallIds = new Set(vendorStalls.map((s) => s.id));
      const menuItems = state.menuItems.filter((m) => m.stallId === activeStall.id);
      const orders = state.orders
        .filter((o) => stallIds.has(o.stallId))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      const completed = orders.filter((o) => ['delivered', 'completed'].includes(o.status));
      const grossSalesPkr = completed.reduce((acc, o) => acc + o.subtotalPkr, 0);
      const commissionPkr = completed.reduce((acc, o) => acc + o.commissionPkr, 0);

      res.json({
        stalls: vendorStalls.map((s) => store.enrichStall(s)),
        activeStall: store.enrichStall(activeStall),
        menuItems,
        orders,
        sales: {
          totalOrders: orders.length,
          completedOrders: completed.length,
          grossSalesPkr,
          commissionPkr,
          netEarningsPkr: grossSalesPkr - commissionPkr,
        },
      });
    }
  );

  app.post(
    '/api/vendor/stall',
    requireAuth,
    requireRole('vendor', 'admin'),
    (req: AuthedRequest, res) => {
      const name = String(req.body?.name ?? '').trim();
      const description = String(req.body?.description ?? '').trim();
      const city = String(req.body?.city ?? req.currentUser!.city ?? 'Karachi').trim();
      const area = String(req.body?.area ?? req.currentUser!.area ?? 'Burns Road').trim();
      const address = String(req.body?.address ?? '').trim();
      const category = String(req.body?.category ?? 'Bun Kebab & Rolls').trim();
      const prepTimeMins = Number(req.body?.prepTimeMins ?? 20);
      const deliveryFeePkr = Number(req.body?.deliveryFeePkr ?? 100);
      const selfPickupEnabled = req.body?.selfPickupEnabled !== false;

      if (name.length < 3 || description.length < 10 || address.length < 5) {
        res.status(400).json({
          error: 'Stall name, detailed description, and street address are required.',
        });
        return;
      }

      const loc =
        PAKISTAN_LOCATIONS.find(
          (l) =>
            l.city.toLowerCase() === city.toLowerCase() &&
            l.area.toLowerCase() === area.toLowerCase()
        ) ??
        PAKISTAN_LOCATIONS.find((l) => l.city.toLowerCase() === city.toLowerCase()) ??
        PAKISTAN_LOCATIONS[0];

      const created = store.mutate((draft) => {
        const stall = {
          id: `stall-${crypto.randomUUID()}`,
          vendorId: req.currentUser!.id,
          name,
          slug: slugify(name),
          description,
          city,
          area,
          address,
          latitude: loc.lat,
          longitude: loc.lng,
          category,
          prepTimeMins: Number.isFinite(prepTimeMins) && prepTimeMins > 0 ? prepTimeMins : 20,
          deliveryFeePkr:
            Number.isFinite(deliveryFeePkr) && deliveryFeePkr >= 0 ? deliveryFeePkr : 100,
          selfPickupEnabled,
          codEnabled: true,
          approvalStatus: 'pending' as ApprovalStatus,
          isOpen: true,
          isDemo: false,
          coverImage: '/src/assets/images/hero_pakistani_street_food_1796220866899.jpg',
          createdAt: new Date().toISOString(),
        };
        draft.stalls.push(stall);
        return stall;
      });

      res.status(201).json({ stall: store.enrichStall(created) });
    }
  );

  app.patch(
    '/api/vendor/stall',
    requireAuth,
    requireRole('vendor', 'admin'),
    (req: AuthedRequest, res) => {
      const stallId = String(req.body?.stallId ?? '').trim();
      const result = store.mutate((draft) => {
        const stall = draft.stalls.find(
          (s) =>
            (stallId ? s.id === stallId : true) &&
            (req.currentUser!.role === 'admin' || s.vendorId === req.currentUser!.id)
        );
        if (!stall) return null;

        if (typeof req.body?.name === 'string' && req.body.name.trim().length >= 3) {
          stall.name = req.body.name.trim();
        }
        if (typeof req.body?.description === 'string' && req.body.description.trim().length >= 5) {
          stall.description = req.body.description.trim();
        }
        if (typeof req.body?.address === 'string' && req.body.address.trim().length >= 5) {
          stall.address = req.body.address.trim();
        }
        if (typeof req.body?.city === 'string' && req.body.city.trim()) {
          stall.city = req.body.city.trim();
        }
        if (typeof req.body?.area === 'string' && req.body.area.trim()) {
          stall.area = req.body.area.trim();
        }
        if (typeof req.body?.category === 'string' && req.body.category.trim()) {
          stall.category = req.body.category.trim();
        }
        if (typeof req.body?.prepTimeMins === 'number' && req.body.prepTimeMins > 0) {
          stall.prepTimeMins = Math.round(req.body.prepTimeMins);
        }
        if (typeof req.body?.deliveryFeePkr === 'number' && req.body.deliveryFeePkr >= 0) {
          stall.deliveryFeePkr = Math.round(req.body.deliveryFeePkr);
        }
        if (typeof req.body?.selfPickupEnabled === 'boolean') {
          stall.selfPickupEnabled = req.body.selfPickupEnabled;
        }
        if (typeof req.body?.isOpen === 'boolean') {
          stall.isOpen = req.body.isOpen;
        }
        return stall;
      });

      if (!result) {
        res.status(404).json({ error: 'Vendor stall not found.' });
        return;
      }
      res.json({ stall: store.enrichStall(result) });
    }
  );

  app.post(
    '/api/vendor/menu',
    requireAuth,
    requireRole('vendor', 'admin'),
    (req: AuthedRequest, res) => {
      const stallId = String(req.body?.stallId ?? '').trim();
      const name = String(req.body?.name ?? '').trim();
      const description = String(req.body?.description ?? '').trim();
      const category = String(req.body?.category ?? 'Bun Kebab & Rolls').trim();
      const pricePkr = Number(req.body?.pricePkr ?? 0);
      const spiceLevel = String(req.body?.spiceLevel ?? 'Medium');
      const isAvailable = req.body?.isAvailable !== false;

      if (name.length < 2 || !Number.isFinite(pricePkr) || pricePkr <= 0) {
        res.status(400).json({ error: 'Dish name and positive PKR price are required.' });
        return;
      }

      const result = store.mutate((draft) => {
        const stall = draft.stalls.find(
          (s) =>
            (stallId ? s.id === stallId : true) &&
            (req.currentUser!.role === 'admin' || s.vendorId === req.currentUser!.id)
        );
        if (!stall) return null;

        const item = {
          id: `item-${crypto.randomUUID()}`,
          stallId: stall.id,
          name,
          description: description || `Freshly prepared ${name} from ${stall.name}.`,
          category,
          pricePkr: Math.round(pricePkr),
          isAvailable,
          spiceLevel: (VALID_SPICE_LEVELS.has(spiceLevel) ? spiceLevel : 'Medium') as
            | 'Mild'
            | 'Medium'
            | 'Spicy'
            | 'Extra Spicy',
          imageUrl: stall.coverImage,
          isDemo: stall.isDemo,
          createdAt: new Date().toISOString(),
        };
        draft.menuItems.push(item);
        return item;
      });

      if (!result) {
        res.status(404).json({ error: 'Vendor stall not found.' });
        return;
      }
      res.status(201).json({ menuItem: result });
    }
  );

  app.patch(
    '/api/vendor/menu/:itemId',
    requireAuth,
    requireRole('vendor', 'admin'),
    (req: AuthedRequest, res) => {
      const result = store.mutate((draft) => {
        const item = draft.menuItems.find((m) => m.id === req.params.itemId);
        if (!item) return null;
        const stall = draft.stalls.find((s) => s.id === item.stallId);
        if (!stall || (req.currentUser!.role !== 'admin' && stall.vendorId !== req.currentUser!.id)) {
          return 'forbidden' as const;
        }

        if (typeof req.body?.name === 'string' && req.body.name.trim().length >= 2) {
          item.name = req.body.name.trim();
        }
        if (typeof req.body?.description === 'string') {
          item.description = req.body.description.trim();
        }
        if (typeof req.body?.pricePkr === 'number' && req.body.pricePkr > 0) {
          item.pricePkr = Math.round(req.body.pricePkr);
        }
        if (typeof req.body?.isAvailable === 'boolean') {
          item.isAvailable = req.body.isAvailable;
        }
        if (typeof req.body?.spiceLevel === 'string' && VALID_SPICE_LEVELS.has(req.body.spiceLevel)) {
          item.spiceLevel = req.body.spiceLevel as typeof item.spiceLevel;
        }
        return item;
      });

      if (result === null) {
        res.status(404).json({ error: 'Menu item not found.' });
        return;
      }
      if (result === 'forbidden') {
        res.status(403).json({ error: 'You do not own this menu item.' });
        return;
      }
      res.json({ menuItem: result });
    }
  );

  app.delete(
    '/api/vendor/menu/:itemId',
    requireAuth,
    requireRole('vendor', 'admin'),
    (req: AuthedRequest, res) => {
      const result = store.mutate((draft) => {
        const idx = draft.menuItems.findIndex((m) => m.id === req.params.itemId);
        if (idx < 0) return 'not_found' as const;
        const item = draft.menuItems[idx];
        const stall = draft.stalls.find((s) => s.id === item.stallId);
        if (!stall || (req.currentUser!.role !== 'admin' && stall.vendorId !== req.currentUser!.id)) {
          return 'forbidden' as const;
        }
        draft.menuItems.splice(idx, 1);
        return 'deleted' as const;
      });

      if (result === 'not_found') {
        res.status(404).json({ error: 'Menu item not found.' });
        return;
      }
      if (result === 'forbidden') {
        res.status(403).json({ error: 'You do not own this menu item.' });
        return;
      }
      res.json({ deleted: true });
    }
  );

  app.patch(
    '/api/vendor/orders/:orderId',
    requireAuth,
    requireRole('vendor', 'admin'),
    (req: AuthedRequest, res) => {
      const nextStatus = String(req.body?.status ?? '') as OrderStatus;
      const rejectionReason = String(req.body?.rejectionReason ?? '').trim();

      const allowedTargets: OrderStatus[] = [
        'accepted',
        'rejected',
        'preparing',
        'ready_for_pickup',
        'completed',
      ];
      if (!allowedTargets.includes(nextStatus)) {
        res.status(400).json({ error: 'Invalid vendor order status transition.' });
        return;
      }

      const result = store.mutate((draft) => {
        const order = draft.orders.find((o) => o.id === req.params.orderId);
        if (!order) return { error: 'Order not found.', status: 404 as const };
        const stall = draft.stalls.find((s) => s.id === order.stallId);
        if (!stall || (req.currentUser!.role !== 'admin' && stall.vendorId !== req.currentUser!.id)) {
          return { error: 'You do not manage this stall order.', status: 403 as const };
        }
        if (nextStatus === 'completed' && order.fulfillmentType !== 'self_pickup') {
          return {
            error: 'Delivery orders must be marked delivered by the assigned rider.',
            status: 400 as const,
          };
        }
        if (['rejected', 'cancelled', 'delivered', 'completed'].includes(order.status)) {
          return { error: 'Order is already finalized.', status: 400 as const };
        }

        order.status = nextStatus;
        if (nextStatus === 'rejected') {
          order.rejectionReason = rejectionReason || 'Stall busy or item unavailable';
        }
        order.updatedAt = new Date().toISOString();
        return { order };
      });

      if ('error' in result) {
        res.status(result.status!).json({ error: result.error });
        return;
      }
      res.json({ order: result.order });
    }
  );

  // ================= RIDER PORTAL ROUTES =================
  app.get(
    '/api/rider/deliveries',
    requireAuth,
    requireRole('rider', 'admin'),
    (req: AuthedRequest, res) => {
      const orders = store.getState().orders;
      const assigned = orders
        .filter((o) => o.riderId === req.currentUser!.id)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

      const available = orders
        .filter(
          (o) =>
            o.fulfillmentType === 'delivery' &&
            o.riderId === null &&
            ['accepted', 'preparing', 'ready_for_pickup'].includes(o.status)
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      const completedDeliveries = assigned.filter((o) => o.status === 'delivered');
      const totalEarningsPkr = completedDeliveries.reduce((acc, o) => acc + o.deliveryFeePkr, 0);

      res.json({
        assigned,
        available,
        stats: {
          completedCount: completedDeliveries.length,
          activeCount: assigned.filter((o) => !['delivered', 'cancelled', 'rejected'].includes(o.status)).length,
          totalEarningsPkr,
        },
      });
    }
  );

  app.post(
    '/api/rider/deliveries/:orderId/claim',
    requireAuth,
    requireRole('rider', 'admin'),
    (req: AuthedRequest, res) => {
      const result = store.mutate((draft) => {
        const order = draft.orders.find((o) => o.id === req.params.orderId);
        if (!order) return { error: 'Order not found.', status: 404 as const };
        if (order.fulfillmentType !== 'delivery') {
          return { error: 'Self-pickup orders do not require a rider.', status: 400 as const };
        }
        if (order.riderId && order.riderId !== req.currentUser!.id) {
          return { error: 'Order is already assigned to another rider.', status: 409 as const };
        }
        if (!['accepted', 'preparing', 'ready_for_pickup'].includes(order.status)) {
          return { error: 'Order is not open for rider pickup.', status: 400 as const };
        }
        order.riderId = req.currentUser!.id;
        order.riderName = req.currentUser!.fullName;
        order.updatedAt = new Date().toISOString();
        return { order };
      });

      if ('error' in result) {
        res.status(result.status!).json({ error: result.error });
        return;
      }
      res.json({ order: result.order });
    }
  );

  app.patch(
    '/api/rider/deliveries/:orderId/status',
    requireAuth,
    requireRole('rider', 'admin'),
    (req: AuthedRequest, res) => {
      const nextStatus = String(req.body?.status ?? '') as OrderStatus;
      if (!['picked_up', 'on_the_way', 'delivered'].includes(nextStatus)) {
        res.status(400).json({ error: 'Rider status must be picked_up, on_the_way, or delivered.' });
        return;
      }

      const result = store.mutate((draft) => {
        const order = draft.orders.find((o) => o.id === req.params.orderId);
        if (!order) return { error: 'Order not found.', status: 404 as const };
        if (req.currentUser!.role !== 'admin' && order.riderId !== req.currentUser!.id) {
          return { error: 'This delivery is not assigned to you.', status: 403 as const };
        }
        if (order.fulfillmentType !== 'delivery') {
          return { error: 'Cannot update delivery status on self-pickup order.', status: 400 as const };
        }
        order.status = nextStatus;
        order.updatedAt = new Date().toISOString();
        return { order };
      });

      if ('error' in result) {
        res.status(result.status!).json({ error: result.error });
        return;
      }
      res.json({ order: result.order });
    }
  );

  // ================= PROTECTED ADMIN PORTAL ROUTES =================
  app.get('/api/admin/overview', requireAuth, requireRole('admin'), (_req, res) => {
    const state = store.getState();
    const users = state.users.map((u) => store.toPublicUser(u));
    const stalls = state.stalls.map((s) => store.enrichStall(s));
    const orders = [...state.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const complaints = [...state.complaints].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    const riders = users.filter((u) => u.role === 'rider');

    const settledOrders = orders.filter((o) => ['delivered', 'completed'].includes(o.status));
    const totalCommissionPkr = settledOrders.reduce((acc, o) => acc + o.commissionPkr, 0);
    const totalGmvPkr = settledOrders.reduce((acc, o) => acc + o.totalPkr, 0);

    res.json({
      users,
      stalls,
      menuItems: state.menuItems,
      galleryScenes: state.galleryScenes ?? [],
      orders,
      riders,
      complaints,
      settings: state.settings,
      metrics: {
        totalUsers: users.length,
        pendingStalls: stalls.filter((s) => s.approvalStatus === 'pending').length,
        totalOrders: orders.length,
        openComplaints: complaints.filter((c) => c.status === 'open').length,
        totalGmvPkr,
        totalCommissionPkr,
      },
    });
  });

  // Owner-Only Photo Upload (Admin Only)
  app.post('/api/admin/upload-image', requireAuth, requireRole('admin'), (req, res) => {
    const dataUrl = String(req.body?.dataUrl ?? '').trim();
    const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Upload a valid JPG, PNG, or WEBP image.' });
      return;
    }

    const mime = match[1].toLowerCase();
    const ext = MIME_TO_EXT[mime];
    if (!ext) {
      res.status(400).json({ error: 'Unsupported image format.' });
      return;
    }

    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      res.status(400).json({ error: 'Image must be smaller than 4 MB.' });
      return;
    }

    const filename = `${crypto.randomUUID()}${ext}`;
    const targetPath = path.resolve(uploadsDir, filename);
    if (!targetPath.startsWith(uploadsDir + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    res.status(201).json({ imageUrl: `/uploads/${filename}` });
  });

  // Owner-Only Create Stall with Custom Location & Photo
  app.post('/api/admin/stalls', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
    const name = String(req.body?.name ?? '').trim();
    const description = String(req.body?.description ?? '').trim();
    const city = String(req.body?.city ?? '').trim() || 'Karachi';
    const area = String(req.body?.area ?? '').trim() || 'Burns Road';
    const address = String(req.body?.address ?? '').trim();
    const category = String(req.body?.category ?? 'Bun Kebab & Rolls').trim();
    const prepTimeMins = Number(req.body?.prepTimeMins ?? 18);
    const deliveryFeePkr = Number(req.body?.deliveryFeePkr ?? 100);
    const selfPickupEnabled = req.body?.selfPickupEnabled !== false;
    const coverImage = sanitizeImageUrl(req.body?.coverImage);
    const rawGallery = Array.isArray(req.body?.galleryImages) ? req.body.galleryImages : [];
    const galleryImages = rawGallery.map(sanitizeImageUrl).filter(Boolean);

    if (name.length < 2 || address.length < 3) {
      res.status(400).json({ error: 'Stall name and custom location/address are required.' });
      return;
    }

    const loc =
      PAKISTAN_LOCATIONS.find(
        (l) =>
          l.city.toLowerCase() === city.toLowerCase() &&
          l.area.toLowerCase() === area.toLowerCase()
      ) ??
      PAKISTAN_LOCATIONS.find((l) => l.city.toLowerCase() === city.toLowerCase()) ??
      PAKISTAN_LOCATIONS[0];

    const finalCover =
      coverImage || galleryImages[0] || '/src/assets/images/hero_pakistani_street_food_1796220866899.jpg';

    const created = store.mutate((draft) => {
      const stall = {
        id: `stall-${crypto.randomUUID()}`,
        vendorId: req.currentUser!.id,
        name,
        slug: slugify(name),
        description: description || `${name} — ${address}, ${area}, ${city}`,
        city,
        area,
        address,
        latitude: loc.lat,
        longitude: loc.lng,
        category,
        prepTimeMins: Number.isFinite(prepTimeMins) && prepTimeMins > 0 ? Math.round(prepTimeMins) : 18,
        deliveryFeePkr:
          Number.isFinite(deliveryFeePkr) && deliveryFeePkr >= 0 ? Math.round(deliveryFeePkr) : 100,
        selfPickupEnabled,
        codEnabled: true,
        approvalStatus: 'approved' as ApprovalStatus,
        isOpen: true,
        isDemo: false,
        coverImage: finalCover,
        galleryImages: galleryImages.length > 0 ? galleryImages : finalCover ? [finalCover] : [],
        createdAt: new Date().toISOString(),
      };
      draft.stalls.unshift(stall);
      return stall;
    });

    res.status(201).json({ stall: store.enrichStall(created) });
  });

  // Owner-Only Update Stall Location, Photos, Fees & Status
  app.patch('/api/admin/stalls/:stallId', requireAuth, requireRole('admin'), (req, res) => {
    const updated = store.mutate((draft) => {
      const stall = draft.stalls.find((s) => s.id === req.params.stallId);
      if (!stall) return null;

      if (typeof req.body?.name === 'string' && req.body.name.trim().length >= 2) {
        stall.name = req.body.name.trim();
      }
      if (typeof req.body?.description === 'string' && req.body.description.trim()) {
        stall.description = req.body.description.trim();
      }
      if (typeof req.body?.city === 'string' && req.body.city.trim()) {
        stall.city = req.body.city.trim();
      }
      if (typeof req.body?.area === 'string' && req.body.area.trim()) {
        stall.area = req.body.area.trim();
      }
      if (typeof req.body?.address === 'string' && req.body.address.trim()) {
        stall.address = req.body.address.trim();
      }
      if (typeof req.body?.category === 'string' && req.body.category.trim()) {
        stall.category = req.body.category.trim();
      }
      if (typeof req.body?.prepTimeMins === 'number' && req.body.prepTimeMins > 0) {
        stall.prepTimeMins = Math.round(req.body.prepTimeMins);
      }
      if (typeof req.body?.deliveryFeePkr === 'number' && req.body.deliveryFeePkr >= 0) {
        stall.deliveryFeePkr = Math.round(req.body.deliveryFeePkr);
      }
      if (typeof req.body?.selfPickupEnabled === 'boolean') {
        stall.selfPickupEnabled = req.body.selfPickupEnabled;
      }
      if (typeof req.body?.isOpen === 'boolean') {
        stall.isOpen = req.body.isOpen;
      }
      if (typeof req.body?.coverImage === 'string') {
        stall.coverImage = sanitizeImageUrl(req.body.coverImage);
      }
      if (Array.isArray(req.body?.galleryImages)) {
        stall.galleryImages = req.body.galleryImages.map(sanitizeImageUrl).filter(Boolean);
      }
      return stall;
    });

    if (!updated) {
      res.status(404).json({ error: 'Stall not found.' });
      return;
    }
    res.json({ stall: store.enrichStall(updated) });
  });

  // Owner-Only Delete Stall
  app.delete('/api/admin/stalls/:stallId', requireAuth, requireRole('admin'), (req, res) => {
    const deleted = store.mutate((draft) => {
      const idx = draft.stalls.findIndex((s) => s.id === req.params.stallId);
      if (idx < 0) return false;
      const [removed] = draft.stalls.splice(idx, 1);
      if (!Array.isArray(draft.deletedDemoIds)) draft.deletedDemoIds = [];
      if (removed.isDemo && !draft.deletedDemoIds.includes(removed.id)) {
        draft.deletedDemoIds.push(removed.id);
      }

      const removedItems = draft.menuItems.filter((m) => m.stallId === removed.id);
      for (const item of removedItems) {
        if (item.isDemo && !draft.deletedDemoIds.includes(item.id)) {
          draft.deletedDemoIds.push(item.id);
        }
      }
      draft.menuItems = draft.menuItems.filter((m) => m.stallId !== removed.id);

      if (Array.isArray(draft.galleryScenes)) {
        draft.galleryScenes = draft.galleryScenes.filter((g) => g.stallId !== removed.id);
      }
      return true;
    });

    if (!deleted) {
      res.status(404).json({ error: 'Stall not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  // Owner-Only Add Menu Item (with Price, Photo, and Custom whereToFind Location)
  app.post('/api/admin/menu', requireAuth, requireRole('admin'), (req, res) => {
    const stallId = String(req.body?.stallId ?? '').trim();
    const name = String(req.body?.name ?? '').trim();
    const description = String(req.body?.description ?? '').trim();
    const category = String(req.body?.category ?? 'Bun Kebab & Rolls').trim();
    const pricePkr = Number(req.body?.pricePkr ?? 0);
    const spiceLevel = String(req.body?.spiceLevel ?? 'Medium');
    const isAvailable = req.body?.isAvailable !== false;
    const imageUrl = sanitizeImageUrl(req.body?.imageUrl);
    const whereToFind = String(req.body?.whereToFind ?? '').trim();

    if (!stallId || name.length < 2 || !Number.isFinite(pricePkr) || pricePkr <= 0) {
      res.status(400).json({ error: 'Stall, dish name, and valid PKR price are required.' });
      return;
    }

    const created = store.mutate((draft) => {
      const stall = draft.stalls.find((s) => s.id === stallId);
      if (!stall) return null;

      const item = {
        id: `item-${crypto.randomUUID()}`,
        stallId: stall.id,
        name,
        description: description || `Freshly prepared ${name} from ${stall.name}.`,
        category,
        pricePkr: Math.round(pricePkr),
        isAvailable,
        spiceLevel: (VALID_SPICE_LEVELS.has(spiceLevel) ? spiceLevel : 'Medium') as
          | 'Mild'
          | 'Medium'
          | 'Spicy'
          | 'Extra Spicy',
        imageUrl: imageUrl || stall.coverImage,
        ...(whereToFind ? { whereToFind } : {}),
        isDemo: false,
        createdAt: new Date().toISOString(),
      };
      draft.menuItems.unshift(item);
      return item;
    });

    if (!created) {
      res.status(404).json({ error: 'Selected stall not found.' });
      return;
    }
    res.status(201).json({ menuItem: created });
  });

  // Owner-Only Update Menu Item (Price, Photo, Availability, Custom whereToFind)
  app.patch('/api/admin/menu/:itemId', requireAuth, requireRole('admin'), (req, res) => {
    const updated = store.mutate((draft) => {
      const item = draft.menuItems.find((m) => m.id === req.params.itemId);
      if (!item) return null;

      if (typeof req.body?.name === 'string' && req.body.name.trim().length >= 2) {
        item.name = req.body.name.trim();
      }
      if (typeof req.body?.description === 'string') {
        item.description = req.body.description.trim();
      }
      if (typeof req.body?.category === 'string' && req.body.category.trim()) {
        item.category = req.body.category.trim();
      }
      if (typeof req.body?.pricePkr === 'number' && Number.isFinite(req.body.pricePkr) && req.body.pricePkr > 0) {
        item.pricePkr = Math.round(req.body.pricePkr);
      }
      if (typeof req.body?.isAvailable === 'boolean') {
        item.isAvailable = req.body.isAvailable;
      }
      if (typeof req.body?.spiceLevel === 'string' && VALID_SPICE_LEVELS.has(req.body.spiceLevel)) {
        item.spiceLevel = req.body.spiceLevel as typeof item.spiceLevel;
      }
      if (typeof req.body?.imageUrl === 'string') {
        item.imageUrl = sanitizeImageUrl(req.body.imageUrl);
      }
      if (typeof req.body?.whereToFind === 'string') {
        const trimmedLoc = req.body.whereToFind.trim();
        if (trimmedLoc) {
          item.whereToFind = trimmedLoc;
        } else {
          delete item.whereToFind;
        }
      }
      return item;
    });

    if (!updated) {
      res.status(404).json({ error: 'Menu item not found.' });
      return;
    }
    res.json({ menuItem: updated });
  });

  // Owner-Only Delete Menu Item
  app.delete('/api/admin/menu/:itemId', requireAuth, requireRole('admin'), (req, res) => {
    const deleted = store.mutate((draft) => {
      const idx = draft.menuItems.findIndex((m) => m.id === req.params.itemId);
      if (idx < 0) return false;
      const [removed] = draft.menuItems.splice(idx, 1);
      if (!Array.isArray(draft.deletedDemoIds)) draft.deletedDemoIds = [];
      if (removed.isDemo && !draft.deletedDemoIds.includes(removed.id)) {
        draft.deletedDemoIds.push(removed.id);
      }
      return true;
    });

    if (!deleted) {
      res.status(404).json({ error: 'Menu item not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  // Owner-Only Food Street Gallery Scene Add & Delete
  app.post('/api/admin/gallery', requireAuth, requireRole('admin'), (req, res) => {
    const imageUrl = sanitizeImageUrl(req.body?.imageUrl);
    const title = String(req.body?.title ?? '').trim();
    const locationText = String(req.body?.locationText ?? '').trim();
    const stallId = String(req.body?.stallId ?? '').trim();
    const customCity = String(req.body?.city ?? '').trim();
    const customArea = String(req.body?.area ?? '').trim();

    if (!imageUrl || title.length < 2 || locationText.length < 2 || !stallId) {
      res.status(400).json({ error: 'Photo, title, custom location text, and linked stall are required.' });
      return;
    }

    const scene = store.mutate((draft) => {
      const stall = draft.stalls.find((s) => s.id === stallId);
      if (!stall) return null;
      if (!Array.isArray(draft.galleryScenes)) draft.galleryScenes = [];
      const created: GalleryScene = {
        id: `scene-${crypto.randomUUID()}`,
        imageUrl,
        title,
        locationText,
        stallId: stall.id,
        city: customCity || stall.city,
        area: customArea || stall.area,
      };
      draft.galleryScenes.unshift(created);
      return created;
    });

    if (!scene) {
      res.status(404).json({ error: 'Linked stall not found.' });
      return;
    }
    res.status(201).json({ scene });
  });

  app.delete('/api/admin/gallery/:sceneId', requireAuth, requireRole('admin'), (req, res) => {
    const deleted = store.mutate((draft) => {
      if (!Array.isArray(draft.galleryScenes)) return false;
      const idx = draft.galleryScenes.findIndex((g) => g.id === req.params.sceneId);
      if (idx < 0) return false;
      const [removed] = draft.galleryScenes.splice(idx, 1);
      if (!Array.isArray(draft.deletedDemoIds)) draft.deletedDemoIds = [];
      if (!draft.deletedDemoIds.includes(removed.id)) {
        draft.deletedDemoIds.push(removed.id);
      }
      return true;
    });

    if (!deleted) {
      res.status(404).json({ error: 'Gallery photo not found.' });
      return;
    }
    res.json({ deleted: true });
  });

  app.patch(
    '/api/admin/stalls/:stallId/approval',
    requireAuth,
    requireRole('admin'),
    (req, res) => {
      const approvalStatus = String(req.body?.approvalStatus ?? '') as ApprovalStatus;
      if (!['pending', 'approved', 'rejected', 'suspended'].includes(approvalStatus)) {
        res.status(400).json({ error: 'Invalid approval status.' });
        return;
      }

      const stall = store.mutate((draft) => {
        const target = draft.stalls.find((s) => s.id === req.params.stallId);
        if (!target) return null;
        target.approvalStatus = approvalStatus;
        return target;
      });

      if (!stall) {
        res.status(404).json({ error: 'Stall not found.' });
        return;
      }
      res.json({ stall: store.enrichStall(stall) });
    }
  );

  app.patch('/api/admin/users/:userId', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
    const result = store.mutate((draft) => {
      const user = draft.users.find((u) => u.id === req.params.userId);
      if (!user) return { error: 'User not found.', status: 404 as const };
      if (user.id === req.currentUser!.id && req.body?.isActive === false) {
        return { error: 'You cannot suspend your own admin account.', status: 400 as const };
      }

      if (typeof req.body?.isActive === 'boolean') {
        user.isActive = req.body.isActive;
      }
      if (typeof req.body?.role === 'string') {
        const newRole = req.body.role as UserRole;
        if (!['customer', 'vendor', 'rider'].includes(newRole)) {
          return { error: 'Role can only be changed to customer, vendor, or rider.', status: 400 as const };
        }
        if (user.role === 'admin') {
          return { error: 'Cannot downgrade an admin account here.', status: 400 as const };
        }
        user.role = newRole;
      }
      return { user: store.toPublicUser(user) };
    });

    if ('error' in result) {
      res.status(result.status!).json({ error: result.error });
      return;
    }
    res.json({ user: result.user });
  });

  app.patch(
    '/api/admin/orders/:orderId/assign-rider',
    requireAuth,
    requireRole('admin'),
    (req, res) => {
      const riderId = String(req.body?.riderId ?? '').trim();
      const result = store.mutate((draft) => {
        const order = draft.orders.find((o) => o.id === req.params.orderId);
        if (!order) return { error: 'Order not found.', status: 404 as const };
        if (order.fulfillmentType !== 'delivery') {
          return { error: 'Self-pickup orders cannot be assigned to a rider.', status: 400 as const };
        }
        const rider = draft.users.find((u) => u.id === riderId && u.role === 'rider' && u.isActive);
        if (!rider) {
          return { error: 'Active rider not found.', status: 404 as const };
        }
        order.riderId = rider.id;
        order.riderName = rider.fullName;
        order.updatedAt = new Date().toISOString();
        return { order };
      });

      if ('error' in result) {
        res.status(result.status!).json({ error: result.error });
        return;
      }
      res.json({ order: result.order });
    }
  );

  app.patch('/api/admin/settings/commission', requireAuth, requireRole('admin'), (req, res) => {
    const rate = Number(req.body?.defaultCommissionRate);
    if (!Number.isFinite(rate) || rate < 0 || rate > 0.35) {
      res.status(400).json({ error: 'Commission rate must be between 0% and 35% (0 to 0.35).' });
      return;
    }

    const settings = store.mutate((draft) => {
      draft.settings.defaultCommissionRate = Number(rate.toFixed(4));
      return draft.settings;
    });

    res.json({ settings });
  });

  app.patch(
    '/api/admin/complaints/:complaintId',
    requireAuth,
    requireRole('admin'),
    (req, res) => {
      const status = String(req.body?.status ?? '') as ComplaintStatus;
      const adminNote = String(req.body?.adminNote ?? '').trim();

      if (!['open', 'in_review', 'resolved', 'dismissed'].includes(status)) {
        res.status(400).json({ error: 'Invalid complaint status.' });
        return;
      }

      const complaint = store.mutate((draft) => {
        const target = draft.complaints.find((c) => c.id === req.params.complaintId);
        if (!target) return null;
        target.status = status;
        if (adminNote) target.adminNote = adminNote;
        return target;
      });

      if (!complaint) {
        res.status(404).json({ error: 'Complaint not found.' });
        return;
      }
      res.json({ complaint });
    }
  );

  return app;
}
