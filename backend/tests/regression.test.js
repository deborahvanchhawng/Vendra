import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { ActivityLog } from '../src/models/ActivityLog.js';
import { Order } from '../src/models/Order.js';
import { PackingTask } from '../src/models/PackingTask.js';
import { Product } from '../src/models/Product.js';
import { shouldSeedDemoData } from '../src/services/seedService.js';
import { createApp } from '../src/app.js';

let app;
let managerToken;
let employeeAToken;
let employeeBToken;

async function registerManager() {
  const res = await request(app).post('/api/auth/register').send({
    name: 'Regression Manager',
    email: 'regression.manager@testboutique.com',
    password: 'regressionPass123',
    businessName: 'Regression Boutique',
    businessCategory: 'Boutique',
  });
  assert.equal(res.status, 201);
  return res.body.token;
}

async function createEmployee(name, email) {
  const created = await request(app)
    .post('/api/settings/team')
    .set('Authorization', `Bearer ${managerToken}`)
    .send({ name, email, password: 'employeePass123', role: 'employee' });
  assert.equal(created.status, 201);

  const login = await request(app)
    .post('/api/auth/login')
    .send({ email, password: 'employeePass123' });
  assert.equal(login.status, 200);
  return login.body.token;
}

before(async () => {
  // Keep the suite offline: no Gemini, no AI bridge, no live Razorpay.
  env.geminiApiKey = '';
  env.aiServiceUrl = '';
  env.razorpayKeyId = '';
  env.razorpayKeySecret = '';
  // Store uploads on local disk so the suite never calls out to Cloudinary.
  env.cloudinaryCloudName = '';
  env.cloudinaryApiKey = '';
  env.cloudinaryApiSecret = '';
  await connectDatabase('');
  app = createApp();

  managerToken = await registerManager();
  employeeAToken = await createEmployee('Packer A', 'packer.a@testboutique.com');
  employeeBToken = await createEmployee('Packer B', 'packer.b@testboutique.com');
});

after(async () => {
  await disconnectDatabase();
});

describe('Security and correctness regressions', () => {
  it('never seeds demo credentials in production', () => {
    const previousNodeEnv = env.nodeEnv;
    const previousSeedFlag = process.env.SEED_DEMO;
    try {
      env.nodeEnv = 'production';
      delete process.env.SEED_DEMO;
      assert.equal(
        shouldSeedDemoData(),
        false,
        'Demo accounts with known passwords must never be seeded in production.'
      );

      env.nodeEnv = 'development';
      assert.equal(shouldSeedDemoData(), true, 'Local development still gets demo data.');

      env.nodeEnv = 'production';
      process.env.SEED_DEMO = 'true';
      assert.equal(shouldSeedDemoData(), true, 'An explicit SEED_DEMO=true still allows it.');
    } finally {
      env.nodeEnv = previousNodeEnv;
      if (previousSeedFlag === undefined) delete process.env.SEED_DEMO;
      else process.env.SEED_DEMO = previousSeedFlag;
    }
  });

  it('never stores an upload under a non-image extension', async () => {
    // A client can lie about Content-Type. The saved extension decides how the
    // file is later served from /uploads, so it must always be an image type.
    const res = await request(app)
      .post('/api/products/upload')
      .set('Authorization', `Bearer ${managerToken}`)
      .attach('image', Buffer.from('<script>alert(1)</script>'), {
        filename: 'evil.html',
        contentType: 'image/png',
      });

    if (res.status === 200) {
      assert.ok(
        /\.(png|jpe?g|webp|gif|avif)$/i.test(res.body.imageUrl || ''),
        `Upload must be stored under an image extension, got "${res.body.imageUrl}".`
      );
    } else {
      assert.equal(res.status, 400, 'A rejected upload must be reported as a client error.');
    }
  });

  it('rejects an upload whose declared type is not an image', async () => {
    const res = await request(app)
      .post('/api/products/upload')
      .set('Authorization', `Bearer ${managerToken}`)
      .attach('image', Buffer.from('<script>alert(1)</script>'), {
        filename: 'evil.html',
        contentType: 'text/html',
      });

    assert.equal(res.status, 400, 'A non-image upload must be rejected with 400.');
  });

  it('returns 400 (not 500) when the upload has no file attached', async () => {
    const res = await request(app)
      .post('/api/products/upload')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({});

    assert.equal(res.status, 400, 'A missing file is a client error, not a server fault.');
  });


  it('stops an employee from modifying a packing task assigned to someone else', async () => {
    const product = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ name: 'Task Guard Shirt', category: 'Shirts', price: 500, totalStock: 3 });
    assert.equal(product.status, 201);

    const order = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        items: [{ productId: product.body.product._id, quantity: 1 }],
        customerName: 'Task Guard Customer',
        customerPhone: '9000000100',
        deliveryAddress: '1 Guard Street, Mumbai',
        paymentMethod: 'UPI',
      });
    assert.equal(order.status, 201);

    const confirmed = await request(app)
      .post(`/api/orders/${order.body.order._id}/confirm`)
      .set('Authorization', `Bearer ${managerToken}`);
    assert.equal(confirmed.status, 200);
    const taskId = confirmed.body.packingTask._id;

    // Employee A claims it.
    const claimed = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${employeeAToken}`)
      .send({ claimTask: true });
    assert.equal(claimed.status, 200);

    // Employee B must not be able to touch it.
    const intruded = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${employeeBToken}`)
      .send({ readyAtDispatch: true });

    assert.equal(
      intruded.status,
      403,
      'A task assigned to another employee must not be editable by a different employee.'
    );

    const task = await PackingTask.findById(taskId).lean();
    assert.equal(task.readyAtDispatch, false);
  });

  it('writes one stock alert per availability transition, not one per mutation', async () => {
    const product = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Alert Dedupe Shirt',
        category: 'Shirts',
        price: 600,
        totalStock: 6,
        lowStockThreshold: 5,
      });
    assert.equal(product.status, 201);
    const productId = product.body.product._id;

    // Reserve 3 -> available 3 (Low Stock). Then confirm -> available 3, still Low.
    const order = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        items: [{ productId, quantity: 3 }],
        customerName: 'Alert Customer',
        customerPhone: '9000000101',
        deliveryAddress: '2 Alert Street, Pune',
        paymentMethod: 'UPI',
      });
    assert.equal(order.status, 201);

    const confirmed = await request(app)
      .post(`/api/orders/${order.body.order._id}/confirm`)
      .set('Authorization', `Bearer ${managerToken}`);
    assert.equal(confirmed.status, 200);

    const alerts = await ActivityLog.find({
      businessId: product.body.product.businessId,
      type: 'alert',
      'metadata.productId': new mongoose.Types.ObjectId(String(productId)),
    }).lean();

    assert.equal(
      alerts.length,
      1,
      `Expected exactly one Low Stock alert for the In Stock -> Low Stock transition, got ${alerts.length}.`
    );
  });

  it('keeps availableStock equal to totalStock - reservedStock after every mutation', async () => {
    const product = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ name: 'Invariant Shirt', category: 'Shirts', price: 700, totalStock: 10 });
    assert.equal(product.status, 201);
    const productId = product.body.product._id;

    const order = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        items: [{ productId, quantity: 4 }],
        customerName: 'Invariant Customer',
        customerPhone: '9000000102',
        deliveryAddress: '3 Invariant Road, Nashik',
        paymentMethod: 'UPI',
      });
    assert.equal(order.status, 201);

    // The invariant must already hold straight after a bare $inc update, without
    // relying on the caller remembering to resync.
    const afterReserve = await Product.findById(productId).lean();
    assert.equal(afterReserve.reservedStock, 4);
    assert.equal(
      afterReserve.availableStock,
      afterReserve.totalStock - afterReserve.reservedStock,
      'availableStock drifted from totalStock - reservedStock after reserving.'
    );

    await request(app)
      .post(`/api/orders/${order.body.order._id}/confirm`)
      .set('Authorization', `Bearer ${managerToken}`);

    const afterConfirm = await Product.findById(productId).lean();
    assert.equal(afterConfirm.soldStock, 4);
    assert.equal(
      afterConfirm.availableStock,
      afterConfirm.totalStock - afterConfirm.reservedStock,
      'availableStock drifted from totalStock - reservedStock after confirming.'
    );

    await request(app)
      .post(`/api/orders/${order.body.order._id}/cancel`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ reason: 'Invariant check cleanup' });

    const afterCancel = await Product.findById(productId).lean();
    assert.equal(
      afterCancel.availableStock,
      afterCancel.totalStock - afterCancel.reservedStock,
      'availableStock drifted from totalStock - reservedStock after cancelling.'
    );
  });

  it('leaves an order Pending (never Confirmed) when stock cannot be deducted, and can resume it', async () => {
    const productA = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ name: 'Resume Shirt A', category: 'Shirts', price: 800, totalStock: 3 });
    const productB = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ name: 'Resume Shirt B', category: 'Shirts', price: 900, totalStock: 2 });
    const idA = productA.body.product._id;
    const idB = productB.body.product._id;

    const order = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        items: [
          { productId: idA, quantity: 1 },
          { productId: idB, quantity: 1 },
        ],
        customerName: 'Resume Customer',
        customerPhone: '9000000103',
        deliveryAddress: '4 Resume Lane, Delhi',
        paymentMethod: 'UPI',
      });
    assert.equal(order.status, 201);
    const orderId = order.body.order._id;

    // Simulate stock vanishing between reservation and confirmation.
    await Product.updateOne(
      { _id: idB },
      { $set: { totalStock: 0, reservedStock: 0, availableStock: 0, availability: 'Out of Stock' } }
    );

    const failed = await request(app)
      .post(`/api/orders/${orderId}/confirm`)
      .set('Authorization', `Bearer ${managerToken}`);
    assert.equal(failed.status, 409);

    const stuck = await Order.findById(orderId).lean();
    assert.equal(stuck.orderStatus, 'Pending', 'A failed confirm must not leave the order Confirmed.');
    assert.equal(stuck.stockDeducted, false);
    assert.deepEqual(
      stuck.deductedItemIndexes || [],
      [],
      'Partial deductions must be cleared on rollback.'
    );

    const restoredA = await Product.findById(idA).lean();
    assert.equal(restoredA.totalStock, 3, 'Item A must be restored after the rollback.');
    assert.equal(restoredA.soldStock, 0);

    // Put the stock back and confirm again: it must succeed exactly once.
    await Product.updateOne(
      { _id: idB },
      { $set: { totalStock: 1, reservedStock: 1, availableStock: 0, availability: 'Out of Stock' } }
    );
    const retried = await request(app)
      .post(`/api/orders/${orderId}/confirm`)
      .set('Authorization', `Bearer ${managerToken}`);
    assert.equal(retried.status, 200);
    assert.equal(retried.body.order.orderStatus, 'Confirmed');

    const finalA = await Product.findById(idA).lean();
    assert.equal(finalA.soldStock, 1, 'The resumed confirm must deduct item A exactly once.');
    assert.equal(finalA.totalStock, 2);
  });

  it('serves dashboard and analytics from aggregation pipelines', async () => {
    const dashboard = await request(app)
      .get('/api/dashboard/overview')
      .set('Authorization', `Bearer ${managerToken}`);

    assert.equal(dashboard.status, 200);
    assert.equal(typeof dashboard.body.metrics.totalOrders, 'number');
    assert.equal(typeof dashboard.body.metrics.totalSales, 'number');
    assert.equal(typeof dashboard.body.metrics.openConversations, 'number');
    assert.ok(Array.isArray(dashboard.body.salesChart));
    assert.equal(dashboard.body.salesChart.length, 7);
    assert.ok(Array.isArray(dashboard.body.statusBreakdown));
    assert.equal(dashboard.body.statusBreakdown.length, 6);

    const analytics = await request(app)
      .get('/api/analytics')
      .set('Authorization', `Bearer ${managerToken}`);

    assert.equal(analytics.status, 200);
    assert.equal(typeof analytics.body.summary.totalRevenue, 'number');
    assert.equal(analytics.body.dailySales.length, 14);
    assert.equal(analytics.body.weeklySales.length, 4);
    assert.equal(analytics.body.monthlySales.length, 6);
  });

  it('paginates order and product listings instead of returning everything', async () => {
    const products = await request(app)
      .get('/api/products?limit=1')
      .set('Authorization', `Bearer ${managerToken}`);
    assert.equal(products.status, 200);
    assert.ok(products.body.products.length <= 1, 'Product listing must honour a limit.');
    assert.equal(typeof products.body.total, 'number', 'Product listing must report a total count.');

    const orders = await request(app)
      .get('/api/orders?limit=1')
      .set('Authorization', `Bearer ${managerToken}`);
    assert.equal(orders.status, 200);
    assert.ok(orders.body.orders.length <= 1, 'Order listing must honour a limit.');
    assert.equal(typeof orders.body.total, 'number', 'Order listing must report a total count.');
  });
});
