import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { createApiApp } from '../server/app.ts';
import { StreetBiteStore } from '../server/store.ts';

let server: http.Server;
let baseUrl = '';
let tempDir = '';

before(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'streetbite-test-'));
  const store = new StreetBiteStore(path.join(tempDir, 'db.json'));
  const app = createApiApp(store);
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  fs.rmSync(tempDir, { recursive: true, force: true });
});

async function apiJson(
  urlPath: string,
  options: RequestInit = {},
  token?: string
): Promise<{ status: number; data: any }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${urlPath}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

test('Demo seed and locations strictly cover Karachi Soldier Bazar, Burns Road, Hussainabad, and Dhoraji with zero duplicate photos', async () => {
  const locRes = await apiJson('/api/locations');
  assert.equal(locRes.status, 200);
  assert.deepEqual(
    locRes.data.locations.map((l: { city: string; area: string }) => `${l.city}:${l.area}`),
    [
      'Karachi:Soldier Bazar',
      'Karachi:Burns Road',
      'Karachi:Hussainabad',
      'Karachi:Dhoraji',
    ]
  );

  const { status, data } = await apiJson('/api/stalls');
  assert.equal(status, 200);
  assert.equal(data.stalls.length, 4);

  const expectedAreas = new Set([
    'Soldier Bazar',
    'Burns Road',
    'Hussainabad',
    'Dhoraji',
  ]);

  const seenImages = new Set<string>([
    '/src/assets/images/hero_gali_ka_zaiqa_backdrop_1796311660482.jpg',
  ]);

  for (const stall of data.stalls) {
    assert.equal(stall.isDemo, true);
    assert.equal(stall.city, 'Karachi');
    assert.equal(stall.averageRating, null);
    assert.equal(stall.reviewCount, 0);
    assert.ok(expectedAreas.has(stall.area), `Unexpected area: ${stall.area}`);
    expectedAreas.delete(stall.area);

    assert.ok(stall.coverImage, `Missing coverImage for ${stall.name}`);
    assert.equal(
      seenImages.has(stall.coverImage),
      false,
      `Duplicate coverImage detected: ${stall.coverImage}`
    );
    seenImages.add(stall.coverImage);

    assert.ok(stall.menuItems.length >= 2, `Expected menuItems for ${stall.area}`);
    for (const item of stall.menuItems) {
      assert.ok(item.imageUrl, `Missing imageUrl for ${item.name}`);
      assert.equal(
        seenImages.has(item.imageUrl),
        false,
        `Duplicate menu imageUrl detected: ${item.imageUrl}`
      );
      seenImages.add(item.imageUrl);
    }
  }
  assert.equal(expectedAreas.size, 0);
  assert.equal(seenImages.size, 26);
});

test('End-to-end Customer, Vendor, Rider, and Protected Admin flows', async () => {
  // 1. Customer signup & search & favourites
  const custSignup = await apiJson('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({
      email: 'zainab.khan@example.com',
      password: 'password123',
      fullName: 'Zainab Khan',
      phone: '+92 300 9988776',
      role: 'customer',
      city: 'Karachi',
      area: 'Burns Road',
    }),
  });
  assert.equal(custSignup.status, 201);
  const custToken = custSignup.data.token;

  // Non-admin blocked from Admin overview
  const blockedAdmin = await apiJson('/api/admin/overview', {}, custToken);
  assert.equal(blockedAdmin.status, 403);

  // Search for Biryani
  const searchRes = await apiJson('/api/stalls?q=biryani&city=Karachi');
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.data.stalls.length, 1);
  const biryaniStall = searchRes.data.stalls[0];

  // Toggle favourite
  const favRes = await apiJson(
    `/api/favourites/${biryaniStall.id}`,
    { method: 'POST' },
    custToken
  );
  assert.equal(favRes.status, 200);
  assert.equal(favRes.data.favourited, true);

  // 2. Enforce ONE VENDOR PER ORDER
  const hussainabadRes = await apiJson('/api/stalls?q=Khaosa');
  const khaosaStall = hussainabadRes.data.stalls[0];
  const mixedOrder = await apiJson(
    '/api/orders',
    {
      method: 'POST',
      body: JSON.stringify({
        stallId: biryaniStall.id,
        fulfillmentType: 'delivery',
        deliveryAddress: 'Flat 4, Soldier Bazar No. 2',
        deliveryArea: 'Soldier Bazar',
        customerPhone: '+92 300 9988776',
        items: [
          { menuItemId: biryaniStall.menuItems[0].id, quantity: 1 },
          { menuItemId: khaosaStall.menuItems[0].id, quantity: 1 },
        ],
      }),
    },
    custToken
  );
  assert.equal(mixedOrder.status, 400);
  assert.match(mixedOrder.data.error, /One vendor per order/i);

  // 3. Vendor registration -> Admin claim -> Admin approves vendor -> Vendor adds dish
  const vendorSignup = await apiJson('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({
      email: 'ali.grill@example.com',
      password: 'password123',
      fullName: 'Ali Grill Master',
      phone: '+92 321 1122334',
      role: 'vendor',
      city: 'Lahore',
      area: 'Gawalmandi',
    }),
  });
  assert.equal(vendorSignup.status, 201);
  const vendorToken = vendorSignup.data.token;

  const newStallRes = await apiJson(
    '/api/vendor/stall',
    {
      method: 'POST',
      body: JSON.stringify({
        name: 'Gawalmandi Tawa Chicken',
        description: 'Butter-seared spicy tawa chicken pieces with fresh tandoori roti.',
        city: 'Lahore',
        area: 'Gawalmandi',
        address: 'Gawalmandi Food Street, Lahore',
        category: 'BBQ & Kebabs',
        prepTimeMins: 18,
        deliveryFeePkr: 110,
        selfPickupEnabled: true,
      }),
    },
    vendorToken
  );
  assert.equal(newStallRes.status, 201);
  assert.equal(newStallRes.data.stall.approvalStatus, 'pending');
  const newStallId = newStallRes.data.stall.id;

  // Pending stall must NOT appear publicly yet
  const beforeApprove = await apiJson('/api/stalls?q=Gawalmandi+Tawa+Chicken');
  assert.equal(beforeApprove.data.stalls.length, 0);

  // First-run Admin Claim
  const adminClaim = await apiJson('/api/auth/claim-admin', {
    method: 'POST',
    body: JSON.stringify({
      email: 'admin@streetbite.pk',
      fullName: 'StreetBite Admin',
      password: 'AdminStrongPassword99',
    }),
  });
  assert.equal(adminClaim.status, 201);
  const adminToken = adminClaim.data.token;

  // Second claim attempt must fail (locked)
  const secondClaim = await apiJson('/api/auth/claim-admin', {
    method: 'POST',
    body: JSON.stringify({
      email: 'hacker@example.com',
      fullName: 'Hacker',
      password: 'Password123',
    }),
  });
  assert.equal(secondClaim.status, 409);

  // Admin approves new stall
  const approveRes = await apiJson(
    `/api/admin/stalls/${newStallId}/approval`,
    {
      method: 'PATCH',
      body: JSON.stringify({ approvalStatus: 'approved' }),
    },
    adminToken
  );
  assert.equal(approveRes.status, 200);
  assert.equal(approveRes.data.stall.approvalStatus, 'approved');

  // Vendor adds menu item
  const menuRes = await apiJson(
    '/api/vendor/menu',
    {
      method: 'POST',
      body: JSON.stringify({
        stallId: newStallId,
        name: 'Special Makhan Tawa Chicken',
        description: 'Whole leg cooked on iron tawa with green chillies.',
        category: 'BBQ & Kebabs',
        pricePkr: 560,
        spiceLevel: 'Spicy',
        isAvailable: true,
      }),
    },
    vendorToken
  );
  assert.equal(menuRes.status, 201);
  const tawaItemId = menuRes.data.menuItem.id;

  // 4. Customer places valid Cash on Delivery order for the newly approved stall
  const orderRes = await apiJson(
    '/api/orders',
    {
      method: 'POST',
      body: JSON.stringify({
        stallId: newStallId,
        fulfillmentType: 'delivery',
        deliveryAddress: 'House 12, Beadon Road',
        deliveryArea: 'Gawalmandi',
        customerPhone: '+92 300 9988776',
        notes: 'Extra lemon',
        items: [{ menuItemId: tawaItemId, quantity: 2 }],
      }),
    },
    custToken
  );
  assert.equal(orderRes.status, 201);
  const order = orderRes.data.order;
  assert.equal(order.subtotalPkr, 1120);
  assert.equal(order.deliveryFeePkr, 110);
  assert.equal(order.totalPkr, 1230);
  assert.equal(order.paymentMethod, 'cash_on_delivery');

  // 5. Vendor accepts & prepares order
  const acceptRes = await apiJson(
    `/api/vendor/orders/${order.id}`,
    { method: 'PATCH', body: JSON.stringify({ status: 'accepted' }) },
    vendorToken
  );
  assert.equal(acceptRes.status, 200);
  assert.equal(acceptRes.data.order.status, 'accepted');

  const readyRes = await apiJson(
    `/api/vendor/orders/${order.id}`,
    { method: 'PATCH', body: JSON.stringify({ status: 'ready_for_pickup' }) },
    vendorToken
  );
  assert.equal(readyRes.status, 200);

  // 6. Rider signs up, claims delivery, and completes delivery
  const riderSignup = await apiJson('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({
      email: 'usman.rider@example.com',
      password: 'password123',
      fullName: 'Usman Rider',
      phone: '+92 315 6677889',
      role: 'rider',
      city: 'Lahore',
      area: 'Gawalmandi',
    }),
  });
  assert.equal(riderSignup.status, 201);
  const riderToken = riderSignup.data.token;

  const claimRes = await apiJson(
    `/api/rider/deliveries/${order.id}/claim`,
    { method: 'POST' },
    riderToken
  );
  assert.equal(claimRes.status, 200);

  for (const status of ['picked_up', 'on_the_way', 'delivered']) {
    const upd = await apiJson(
      `/api/rider/deliveries/${order.id}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      riderToken
    );
    assert.equal(upd.status, 200);
    assert.equal(upd.data.order.status, status);
  }

  // 7. Customer submits real review -> stall rating becomes 5.0 (1 review)
  const reviewRes = await apiJson(
    `/api/orders/${order.id}/review`,
    {
      method: 'POST',
      body: JSON.stringify({ rating: 5, comment: 'Piping hot tawa chicken!' }),
    },
    custToken
  );
  assert.equal(reviewRes.status, 201);

  const detailAfterReview = await apiJson(`/api/stalls/${newStallId}`);
  assert.equal(detailAfterReview.data.stall.averageRating, 5);
  assert.equal(detailAfterReview.data.stall.reviewCount, 1);

  // 8. Customer files complaint & Admin resolves it + updates commission
  const cmpRes = await apiJson(
    '/api/complaints',
    {
      method: 'POST',
      body: JSON.stringify({
        orderId: order.id,
        subject: 'Extra raita cup missing',
        description: 'The food was great, just missing one raita cup.',
      }),
    },
    custToken
  );
  assert.equal(cmpRes.status, 201);

  const resolveRes = await apiJson(
    `/api/admin/complaints/${cmpRes.data.complaint.id}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status: 'resolved', adminNote: 'Credited customer note.' }),
    },
    adminToken
  );
  assert.equal(resolveRes.status, 200);
  assert.equal(resolveRes.data.complaint.status, 'resolved');

  const commRes = await apiJson(
    '/api/admin/settings/commission',
    {
      method: 'PATCH',
      body: JSON.stringify({ defaultCommissionRate: 0.15 }),
    },
    adminToken
  );
  assert.equal(commRes.status, 200);
  assert.equal(commRes.data.settings.defaultCommissionRate, 0.15);

  // 9. Deleted images must never appear in stalls, menus, or galleryScenes
  const publicFeed = await apiJson('/api/stalls');
  const serializedFeed = JSON.stringify(publicFeed.data);
  for (const removedFile of [
    'images__3__c3669b5c.jpg',
    'images__13__df45f6d7.jpg',
    'images__15__b046e136.jpg',
  ]) {
    assert.equal(serializedFeed.includes(removedFile), false);
  }
  assert.ok(Array.isArray(publicFeed.data.galleryScenes));
  assert.equal(publicFeed.data.galleryScenes.length, 0);

  // 10. Non-admin users are blocked from Owner-Only Catalog & Upload routes
  const blockedUpload = await apiJson(
    '/api/admin/upload-image',
    {
      method: 'POST',
      body: JSON.stringify({
        dataUrl:
          'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      }),
    },
    vendorToken
  );
  assert.equal(blockedUpload.status, 403);

  const blockedAdminMenu = await apiJson(
    '/api/admin/menu',
    {
      method: 'POST',
      body: JSON.stringify({
        stallId: newStallId,
        name: 'Unauthorized Dish',
        pricePkr: 100,
      }),
    },
    custToken
  );
  assert.equal(blockedAdminMenu.status, 403);

  // 11. Owner/Admin can upload photo, create custom stall location, add/edit/delete dish & gallery scene
  const uploadRes = await apiJson(
    '/api/admin/upload-image',
    {
      method: 'POST',
      body: JSON.stringify({
        dataUrl:
          'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      }),
    },
    adminToken
  );
  assert.equal(uploadRes.status, 201);
  assert.match(uploadRes.data.imageUrl, /^\/uploads\/[a-f0-9-]+\.png$/);

  const uploadedPath = path.resolve(process.cwd(), 'public', uploadRes.data.imageUrl.slice(1));
  try {
    const customStallRes = await apiJson(
      '/api/admin/stalls',
      {
        method: 'POST',
        body: JSON.stringify({
          name: 'Tariq Road Chaat Point',
          city: 'Karachi',
          area: 'Tariq Road',
          address: 'Opposite Dupatta Gali, Tariq Road, Karachi',
          category: 'Chaat & Snacks',
          prepTimeMins: 15,
          deliveryFeePkr: 90,
          selfPickupEnabled: true,
          coverImage: uploadRes.data.imageUrl,
        }),
      },
      adminToken
    );
    assert.equal(customStallRes.status, 201);
    const customStallId = customStallRes.data.stall.id;

    const ownerDishRes = await apiJson(
      '/api/admin/menu',
      {
        method: 'POST',
        body: JSON.stringify({
          stallId: customStallId,
          name: 'Special Tariq Road Papri Chaat',
          category: 'Chaat & Snacks',
          pricePkr: 290,
          spiceLevel: 'Spicy',
          isAvailable: true,
          imageUrl: uploadRes.data.imageUrl,
          whereToFind: 'Tariq Road Main Gate Stall #2',
        }),
      },
      adminToken
    );
    assert.equal(ownerDishRes.status, 201);
    assert.equal(ownerDishRes.data.menuItem.whereToFind, 'Tariq Road Main Gate Stall #2');
    const ownerDishId = ownerDishRes.data.menuItem.id;

    const patchDishRes = await apiJson(
      `/api/admin/menu/${ownerDishId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          pricePkr: 320,
          whereToFind: 'Near Rabi Centre Corner, Tariq Road',
          imageUrl: '',
        }),
      },
      adminToken
    );
    assert.equal(patchDishRes.status, 200);
    assert.equal(patchDishRes.data.menuItem.pricePkr, 320);
    assert.equal(patchDishRes.data.menuItem.whereToFind, 'Near Rabi Centre Corner, Tariq Road');
    assert.equal(patchDishRes.data.menuItem.imageUrl, '');

    const addSceneRes = await apiJson(
      '/api/admin/gallery',
      {
        method: 'POST',
        body: JSON.stringify({
          imageUrl: uploadRes.data.imageUrl,
          title: 'Tariq Road Live Chaat',
          locationText: 'Tariq Road, Karachi',
          stallId: customStallId,
        }),
      },
      adminToken
    );
    assert.equal(addSceneRes.status, 201);
    assert.equal(addSceneRes.data.scene.city, 'Karachi');
    assert.equal(addSceneRes.data.scene.area, 'Tariq Road');

    const delSceneRes = await apiJson(
      `/api/admin/gallery/${addSceneRes.data.scene.id}`,
      { method: 'DELETE' },
      adminToken
    );
    assert.equal(delSceneRes.status, 200);

    const delDishRes = await apiJson(
      `/api/admin/menu/${ownerDishId}`,
      { method: 'DELETE' },
      adminToken
    );
    assert.equal(delDishRes.status, 200);
  } finally {
    if (fs.existsSync(uploadedPath)) {
      fs.unlinkSync(uploadedPath);
    }
  }
});
