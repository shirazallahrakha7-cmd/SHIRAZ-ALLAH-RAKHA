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

test('Demo seed contains zero fake live orders and zero fake ratings', async () => {
  const { status, data } = await apiJson('/api/stalls');
  assert.equal(status, 200);
  assert.ok(data.stalls.length >= 5);
  for (const stall of data.stalls) {
    assert.equal(stall.isDemo, true);
    assert.equal(stall.averageRating, null);
    assert.equal(stall.reviewCount, 0);
  }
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
  const burnsRoadRes = await apiJson('/api/stalls?q=Bun+Kebab');
  const bunKebabStall = burnsRoadRes.data.stalls[0];
  const mixedOrder = await apiJson(
    '/api/orders',
    {
      method: 'POST',
      body: JSON.stringify({
        stallId: biryaniStall.id,
        fulfillmentType: 'delivery',
        deliveryAddress: 'Flat 4, Saddar Street',
        deliveryArea: 'Saddar',
        customerPhone: '+92 300 9988776',
        items: [
          { menuItemId: biryaniStall.menuItems[0].id, quantity: 1 },
          { menuItemId: bunKebabStall.menuItems[0].id, quantity: 1 },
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
  const beforeApprove = await apiJson('/api/stalls?q=Gawalmandi');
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
});
