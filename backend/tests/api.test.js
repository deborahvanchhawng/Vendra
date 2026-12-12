import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import request from 'supertest';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { Order } from '../src/models/Order.js';
import { Product } from '../src/models/Product.js';
import { releaseExpiredOrders } from '../src/services/inventoryService.js';
import { createApp } from '../src/app.js';

let app;
let managerToken;
let employeeToken;
let productId;

before(async () => {
  // Keep tests offline: no live Gemini call, no remote AI bridge, no live Razorpay API.
  env.geminiApiKey = '';
  env.aiServiceUrl = '';
  env.razorpayKeyId = '';
  env.razorpayKeySecret = '';
  await connectDatabase('');
  app = createApp();
});

after(async () => {
  await disconnectDatabase();
});

describe('Vendra AutoCommerce Backend Integration Tests', () => {
  it('registers a business owner, logs in, and handles forgot/reset password', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Maya Lin',
      email: 'maya@testboutique.com',
      password: 'secret123',
      businessName: 'Maya Thrift Studio',
      businessCategory: 'Thrift Shop',
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.body.token);
    managerToken = reg.body.token;

    const forgot = await request(app).post('/api/auth/forgot-password').send({
      email: 'maya@testboutique.com',
    });
    assert.equal(forgot.status, 200);
    assert.ok(forgot.body.resetCode);

    const reset = await request(app).post('/api/auth/reset-password').send({
      email: 'maya@testboutique.com',
      resetCode: forgot.body.resetCode,
      newPassword: 'newpassword123',
    });
    assert.equal(reset.status, 200);

    const login = await request(app).post('/api/auth/login').send({
      email: 'maya@testboutique.com',
      password: 'newpassword123',
    });
    assert.equal(login.status, 200);
    managerToken = login.body.token;
  });

  it('creates inventory product and enforces employee RBAC', async () => {
    const prodRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Black Cargo Shirt',
        category: 'Shirts',
        price: 1199,
        totalStock: 5,
        lowStockThreshold: 2,
        colours: ['Black', 'Olive'],
        sizes: ['M', 'L'],
      });
    assert.equal(prodRes.status, 201);
    assert.equal(prodRes.body.product.availableStock, 5);
    assert.equal(prodRes.body.product.availability, 'In Stock');
    productId = prodRes.body.product._id;

    // Create employee
    const empCreate = await request(app)
      .post('/api/settings/team')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Sam Packer',
        email: 'sam@testboutique.com',
        password: 'password123',
        role: 'employee',
      });
    assert.equal(empCreate.status, 201);

    const empLogin = await request(app).post('/api/auth/login').send({
      email: 'sam@testboutique.com',
      password: 'password123',
    });
    assert.equal(empLogin.status, 200);
    employeeToken = empLogin.body.token;

    // Employee must be blocked from deleting inventory
    const forbiddenDel = await request(app)
      .delete(`/api/products/${productId}`)
      .set('Authorization', `Bearer ${employeeToken}`);
    assert.equal(forbiddenDel.status, 403);
  });

  it('prevents overselling under concurrent order requests and syncs reserve -> confirm -> cancel', async () => {
    // 5 available; fire two concurrent orders requesting 3 each -> only 1 can succeed!
    const orderPayload = (name) => ({
      items: [{ productId, quantity: 3, colour: 'Black', size: 'M' }],
      customerName: name,
      customerPhone: '9876543210',
      deliveryAddress: '12 Main St, Mumbai',
      deliveryOption: 'Standard Local Delivery',
      paymentMethod: 'UPI',
    });

    const [res1, res2] = await Promise.all([
      request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${managerToken}`)
        .send(orderPayload('Customer One')),
      request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${managerToken}`)
        .send(orderPayload('Customer Two')),
    ]);

    const statuses = [res1.status, res2.status].sort();
    assert.deepEqual(statuses, [201, 409]);

    const succeededOrder = res1.status === 201 ? res1.body.order : res2.body.order;

    // Check product: total=5, reserved=3, available=2 (Low Stock!)
    const invCheck1 = await request(app)
      .get('/api/products')
      .set('Authorization', `Bearer ${managerToken}`);
    const prod1 = invCheck1.body.products.find((p) => p._id === productId);
    assert.equal(prod1.totalStock, 5);
    assert.equal(prod1.reservedStock, 3);
    assert.equal(prod1.availableStock, 2);
    assert.equal(prod1.availability, 'Low Stock');

    // Confirm order -> deducts total=2, reserved=0, available=2, sold=3, creates packing task
    const confirm = await request(app)
      .post(`/api/orders/${succeededOrder._id}/confirm`)
      .set('Authorization', `Bearer ${managerToken}`);
    assert.equal(confirm.status, 200);
    assert.equal(confirm.body.order.orderStatus, 'Confirmed');
    assert.ok(confirm.body.packingTask);

    // Duplicate confirm must fail with 409 (never deduct twice)
    const dupConfirm = await request(app)
      .post(`/api/orders/${succeededOrder._id}/confirm`)
      .set('Authorization', `Bearer ${managerToken}`);
    assert.equal(dupConfirm.status, 409);

    // Employee can complete packing task and place at dispatch counter
    const taskId = confirm.body.packingTask._id;
    const empTask = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ claimTask: true, readyAtDispatch: true });
    assert.equal(empTask.status, 200);
    assert.equal(empTask.body.task.status, 'Ready for Dispatch');

    // Create another order of 2 units (bringing available to 0 -> Out of Stock), then trigger payment failure
    const order2Res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        items: [{ productId, quantity: 2, colour: 'Black', size: 'M' }],
        customerName: 'Customer Three',
        customerPhone: '9876543211',
        deliveryAddress: '99 Park Ave, Pune',
        paymentMethod: 'UPI',
      });
    assert.equal(order2Res.status, 201);

    const invOut = await request(app)
      .get('/api/products')
      .set('Authorization', `Bearer ${managerToken}`);
    assert.equal(invOut.body.products[0].availableStock, 0);
    assert.equal(invOut.body.products[0].availability, 'Out of Stock');

    // Payment fails -> auto_cancel rule releases reserved stock back to 2
    const payFail = await request(app)
      .patch(`/api/orders/${order2Res.body.order._id}/payment`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ paymentStatus: 'Failed' });
    assert.equal(payFail.status, 200);
    assert.equal(payFail.body.order.orderStatus, 'Cancelled');

    const invRestored = await request(app)
      .get('/api/products')
      .set('Authorization', `Bearer ${managerToken}`);
    assert.equal(invRestored.body.products[0].availableStock, 2);
    assert.equal(invRestored.body.products[0].reservedStock, 0);
  });

  it('handles AI DM product check and full conversational order placement without hallucination', async () => {
    const convRes = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        customerName: 'Priya',
        customerHandle: '@priya.dm',
        channel: 'instagram',
        initialMessage: 'Hi! Is Black Cargo Shirt available in M? What is the price?',
      });
    assert.equal(convRes.status, 201);
    const convId = convRes.body.conversation._id;
    const aiReply1 = convRes.body.conversation.messages.at(-1).text;
    assert.ok(aiReply1.includes('1199'));
    assert.ok(aiReply1.includes('2'));

    // Multi-turn order placement
    await request(app)
      .post(`/api/conversations/${convId}/customer-message`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ text: 'I want to buy 1 Black Cargo Shirt size M' });

    await request(app)
      .post(`/api/conversations/${convId}/customer-message`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ text: 'Priya Nair, 9988776655' });

    await request(app)
      .post(`/api/conversations/${convId}/customer-message`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ text: '22 MG Road, Bengaluru 560001' });

    await request(app)
      .post(`/api/conversations/${convId}/customer-message`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ text: 'Standard' });

    const finalTurn = await request(app)
      .post(`/api/conversations/${convId}/customer-message`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ text: 'UPI' });

    assert.equal(finalTurn.status, 200);
    assert.ok(finalTurn.body.createdOrder);
    assert.equal(finalTurn.body.createdOrder.orderStatus, 'Pending');
    assert.equal(finalTurn.body.createdOrder.stockReserved, true);
    assert.equal(finalTurn.body.createdOrder.stockDeducted, false);
  });

  it('records daily shopping trip and syncs restocked quantities into inventory', async () => {
    const shopRes = await request(app)
      .post('/api/shopping')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        supplierName: 'City Textile Hub',
        items: [
          {
            productId,
            productName: 'Black Cargo Shirt',
            category: 'Shirts',
            quantity: 10,
            unitPurchasePrice: 600,
          },
        ],
        syncImmediately: true,
      });
    assert.equal(shopRes.status, 201);
    assert.equal(shopRes.body.record.totalExpenditure, 6000);
    assert.equal(shopRes.body.record.inventorySynced, true);

    const inv = await request(app)
      .get('/api/products')
      .set('Authorization', `Bearer ${managerToken}`);
    // Previously 2 total (1 reserved from Priya's AI order, 1 available) + 10 restocked = 12 total, 11 available
    const p = inv.body.products.find((item) => item._id === productId);
    assert.equal(p.totalStock, 12);
    assert.equal(p.availableStock, 11);
    assert.equal(p.availability, 'In Stock');
  });

  it('releases reserved stock when a pending order expires', async () => {
    const prodRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ name: 'Expiry Test Shirt', category: 'Shirts', price: 499, totalStock: 2 });
    assert.equal(prodRes.status, 201);
    const expiryProductId = prodRes.body.product._id;

    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        items: [{ productId: expiryProductId, quantity: 2 }],
        customerName: 'Late Customer',
        customerPhone: '9000000001',
        deliveryAddress: '5 Expiry Lane, Delhi',
        paymentMethod: 'UPI',
      });
    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.body.order.stockReserved, true);

    await Order.updateOne(
      { _id: orderRes.body.order._id },
      { $set: { expiresAt: new Date(Date.now() - 60 * 1000) } }
    );

    const released = await releaseExpiredOrders();
    assert.ok(released.some((id) => String(id) === String(orderRes.body.order._id)));

    const inv = await request(app)
      .get('/api/products')
      .set('Authorization', `Bearer ${managerToken}`);
    const restored = inv.body.products.find((p) => p._id === expiryProductId);
    assert.equal(restored.reservedStock, 0);
    assert.equal(restored.availableStock, 2);

    const cancelled = await Order.findById(orderRes.body.order._id).lean();
    assert.equal(cancelled.orderStatus, 'Cancelled');
    assert.ok(cancelled.stockReleased);
    assert.ok(cancelled.expiredAt);

    // A second sweep must not release the same order again.
    const secondSweep = await releaseExpiredOrders();
    assert.equal(secondSweep.length, 0);
  });

  it('rejects a repeated AI order request and keeps the business from the conversation', async () => {
    const prodRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ name: 'Idempotent Tee', category: 'Shirts', price: 899, totalStock: 5 });
    assert.equal(prodRes.status, 201);
    const idemProductId = prodRes.body.product._id;

    const convRes = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ customerName: 'Ravi', customerHandle: '@ravi.dm', channel: 'instagram' });
    assert.equal(convRes.status, 201);
    const convId = convRes.body.conversation._id;

    const payload = {
      conversationId: convId,
      idempotencyKey: `conv:${convId}:1`,
      items: [{ productId: idemProductId, quantity: 2 }],
      customerName: 'Ravi',
      customerPhone: '9000000002',
      deliveryAddress: '9 Retry Road, Pune',
      paymentMethod: 'UPI',
    };

    const first = await request(app)
      .post('/api/internal/orders')
      .set('x-internal-secret', env.aiInternalSecret)
      .send(payload);
    assert.equal(first.status, 201);

    const second = await request(app)
      .post('/api/internal/orders')
      .set('x-internal-secret', env.aiInternalSecret)
      .send(payload);
    assert.equal(second.status, 201);
    assert.equal(second.body.order.orderNumber, first.body.order.orderNumber);

    const inv = await request(app)
      .get('/api/products')
      .set('Authorization', `Bearer ${managerToken}`);
    const after = inv.body.products.find((p) => p._id === idemProductId);
    assert.equal(after.reservedStock, 2);
    assert.equal(after.availableStock, 3);

    // A request with no conversation is refused.
    const noConv = await request(app)
      .post('/api/internal/orders')
      .set('x-internal-secret', env.aiInternalSecret)
      .send({ ...payload, conversationId: undefined });
    assert.equal(noConv.status, 400);
  });

  it('rejects unsigned Meta webhook calls and unverified payment webhooks', async () => {
    const health = await request(app).get('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.database, 'up');

    // With no app secret, even a development server rejects the call.
    const previousSecret = env.metaAppSecret;
    env.metaAppSecret = '';
    try {
      const unconfigured = await request(app)
        .post('/api/webhooks/meta')
        .send({ pageId: 'page_1', senderId: 'user_1', messageText: 'Hi' });
      assert.equal(unconfigured.status, 503);
    } finally {
      env.metaAppSecret = previousSecret;
    }

    env.metaAppSecret = 'test_meta_app_secret';
    try {
      const unsigned = await request(app)
        .post('/api/webhooks/meta')
        .send({ pageId: 'page_1', senderId: 'user_1', messageText: 'Hi' });
      assert.equal(unsigned.status, 403);

      const wrongSignature = await request(app)
        .post('/api/webhooks/meta')
        .set('x-hub-signature-256', 'sha256=deadbeef')
        .send({ pageId: 'page_1', senderId: 'user_1', messageText: 'Hi' });
      assert.equal(wrongSignature.status, 403);
    } finally {
      env.metaAppSecret = previousSecret;
    }

    const previousRazorpaySecret = env.razorpayKeySecret;
    env.razorpayKeySecret = 'test_razorpay_secret';
    try {
      const badSignature = await request(app).post('/api/webhooks/razorpay').send({
        orderNumber: 'VND-00000000',
        event: 'payment.captured',
        paymentId: 'pay_1',
        razorpayOrderId: 'order_1',
        signature: 'not-valid',
      });
      assert.equal(badSignature.status, 400);
    } finally {
      env.razorpayKeySecret = previousRazorpaySecret;
    }
  });

  it('rolls back a confirmation when one item cannot be deducted', async () => {
    const productA = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ name: 'Rollback Shirt A', category: 'Shirts', price: 700, totalStock: 4 });
    const productB = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ name: 'Rollback Shirt B', category: 'Shirts', price: 800, totalStock: 2 });
    assert.equal(productA.status, 201);
    assert.equal(productB.status, 201);

    const idA = productA.body.product._id;
    const idB = productB.body.product._id;

    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        items: [
          { productId: idA, quantity: 1 },
          { productId: idB, quantity: 1 },
        ],
        customerName: 'Rollback Customer',
        customerPhone: '9000000003',
        deliveryAddress: '7 Undo Street, Nashik',
        paymentMethod: 'UPI',
      });
    assert.equal(orderRes.status, 201);
    const orderId = orderRes.body.order._id;

    // Simulate stock losing the reserved unit after the order was placed.
    await Product.updateOne(
      { _id: idB },
      { $set: { totalStock: 0, reservedStock: 0, availableStock: 0, availability: 'Out of Stock' } }
    );

    const confirm = await request(app)
      .post(`/api/orders/${orderId}/confirm`)
      .set('Authorization', `Bearer ${managerToken}`);
    assert.equal(confirm.status, 409);

    const orderAfter = await Order.findById(orderId).lean();
    assert.equal(orderAfter.orderStatus, 'Pending');
    assert.equal(orderAfter.stockDeducted, false);
    assert.equal(orderAfter.confirmedAt, null);

    // Item A was deducted first, then put back by the rollback.
    const inv = await request(app)
      .get('/api/products')
      .set('Authorization', `Bearer ${managerToken}`);
    const afterA = inv.body.products.find((p) => p._id === idA);
    assert.equal(afterA.totalStock, 4);
    assert.equal(afterA.reservedStock, 1);
    assert.equal(afterA.availableStock, 3);
    assert.equal(afterA.soldStock, 0);

    // The order can be confirmed again once the reserved unit is back.
    await Product.updateOne(
      { _id: idB },
      { $set: { totalStock: 1, reservedStock: 1, availableStock: 0, availability: 'Out of Stock' } }
    );
    const retry = await request(app)
      .post(`/api/orders/${orderId}/confirm`)
      .set('Authorization', `Bearer ${managerToken}`);
    assert.equal(retry.status, 200);
    assert.equal(retry.body.order.orderStatus, 'Confirmed');

    await request(app)
      .post(`/api/orders/${orderId}/cancel`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ reason: 'Test cleanup' });
  });

  it('rate-limits repeated login failures', async () => {
    const attempts = [];
    for (let i = 0; i < 32; i += 1) {
      attempts.push(
        request(app).post('/api/auth/login').send({
          email: 'nobody@example.com',
          password: 'wrong-password',
        })
      );
    }
    const results = await Promise.all(attempts);
    assert.ok(results.some((r) => r.status === 429));
  });

  it('verifies Meta webhook token and Razorpay webhook signature', async () => {
    const metaOk = await request(app).get('/api/webhooks/meta').query({
      'hub.mode': 'subscribe',
      'hub.verify_token': env.metaWebhookVerifyToken,
      'hub.challenge': 'challenge_123',
    });
    assert.equal(metaOk.status, 200);
    assert.equal(metaOk.text, 'challenge_123');

    const metaBad = await request(app).get('/api/webhooks/meta').query({
      'hub.mode': 'subscribe',
      'hub.verify_token': 'wrong_token',
      'hub.challenge': 'challenge_123',
    });
    assert.equal(metaBad.status, 403);

    const ordersRes = await request(app)
      .get('/api/orders')
      .set('Authorization', `Bearer ${managerToken}`);
    const targetOrder = ordersRes.body.orders.find((o) => o.orderStatus === 'Pending');
    assert.ok(targetOrder);

    const rawPayload = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_test_999',
            notes: { orderNumber: targetOrder.orderNumber },
          },
        },
      },
    });

    const sig = crypto
      .createHmac('sha256', env.razorpayWebhookSecret)
      .update(rawPayload)
      .digest('hex');

    const rzpBad = await request(app)
      .post('/api/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', '0'.repeat(64))
      .send(rawPayload);
    assert.equal(rzpBad.status, 400);

    const rzpOk = await request(app)
      .post('/api/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', sig)
      .send(rawPayload);
    assert.equal(rzpOk.status, 200);
    assert.equal(rzpOk.body.order.paymentStatus, 'Paid');
    assert.equal(rzpOk.body.order.paymentReference, 'pay_test_999');
  });

  it('ingests signed Meta Messenger webhook DMs and ignores echo events', async () => {
    await request(app)
      .put('/api/settings/business')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        socialIntegrations: {
          facebookConnected: true,
          facebookPageName: 'Experimentvendra',
          facebookPageId: '1530130646842531',
        },
      });

    const prevAppSecret = env.metaAppSecret;
    const prevPageToken = env.metaPageAccessToken;
    env.metaAppSecret = 'test_meta_app_secret';
    env.metaPageAccessToken = '';

    try {
      const metaRaw = JSON.stringify({
        object: 'page',
        entry: [
          {
            id: '1530130646842531',
            messaging: [
              {
                sender: { id: 'psid_998877' },
                message: { text: 'What is the price of Black Cargo Shirt?' },
              },
              {
                sender: { id: '1530130646842531' },
                message: { is_echo: true, text: 'Echo should be ignored' },
              },
            ],
          },
        ],
      });

      const metaSig =
        'sha256=' +
        crypto.createHmac('sha256', env.metaAppSecret).update(metaRaw).digest('hex');

      const webhookRes = await request(app)
        .post('/api/webhooks/meta')
        .set('Content-Type', 'application/json')
        .set('x-hub-signature-256', metaSig)
        .send(metaRaw);

      assert.equal(webhookRes.status, 200);
      assert.equal(webhookRes.body.processedCount, 1);

      const convs = await request(app)
        .get('/api/conversations')
        .set('Authorization', `Bearer ${managerToken}`);
      const fbThread = convs.body.conversations.find((c) => c.customerHandle === 'psid_998877');
      assert.ok(fbThread);
      assert.equal(fbThread.channel, 'facebook');
      assert.ok(fbThread.messages.at(-1).text.includes('1199'));
    } finally {
      env.metaAppSecret = prevAppSecret;
      env.metaPageAccessToken = prevPageToken;
    }
  });

  it('rejects unverified payment claims and records UTR as Payment Pending for manager check', async () => {
    const convRes = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        customerName: 'Tanya',
        customerHandle: '@tanya',
        channel: 'facebook',
        initialMessage: 'I want to buy 1 Black Cargo Shirt size M',
      });
    const convId = convRes.body.conversation._id;

    await request(app)
      .post(`/api/conversations/${convId}/customer-message`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ text: 'Tanya Roy, 9876500011' });
    await request(app)
      .post(`/api/conversations/${convId}/customer-message`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ text: '14 Hill Road, Mumbai 400050' });
    await request(app)
      .post(`/api/conversations/${convId}/customer-message`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ text: 'Standard' });
    const placed = await request(app)
      .post(`/api/conversations/${convId}/customer-message`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ text: 'UPI' });

    const orderNum = placed.body.createdOrder.orderNumber;

    // Customer says "payment done" without paying -> must NOT become Paid
    const claimRes = await request(app)
      .post(`/api/conversations/${convId}/customer-message`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ text: 'payment done' });
    assert.equal(claimRes.body.conversation.messages.at(-1).actionTaken, 'payment_not_verified');

    // Customer provides UTR -> becomes Payment Pending (still NOT Paid!)
    const utrRes = await request(app)
      .post(`/api/conversations/${convId}/customer-message`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ text: 'UTR 412345678901' });
    assert.equal(
      utrRes.body.conversation.messages.at(-1).actionTaken,
      'payment_ref_recorded_pending'
    );

    const ordersRes = await request(app)
      .get('/api/orders')
      .set('Authorization', `Bearer ${managerToken}`);
    const saved = ordersRes.body.orders.find((o) => o.orderNumber === orderNum);
    assert.equal(saved.paymentStatus, 'Payment Pending');
    assert.equal(saved.paymentReference, '412345678901');

    const txRes = await request(app)
      .get('/api/orders/transactions')
      .set('Authorization', `Bearer ${managerToken}`);
    assert.equal(txRes.status, 200);
    assert.ok(txRes.body.summary.totalTransactions >= 1);
    const txItem = txRes.body.transactions.find((t) => t.orderNumber === orderNum);
    assert.ok(txItem);
    assert.equal(txItem.paymentReference, '412345678901');
  });

  it('shares product image in AI chat only when owner uploaded a photo', async () => {
    const withPhotoRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Emerald Silk Scarf',
        category: 'Accessories',
        price: 799,
        totalStock: 4,
        imageUrl: 'https://res.cloudinary.com/demo/scarf.jpg',
      });
    assert.equal(withPhotoRes.status, 201);

    const noPhotoRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Plain Cotton Cap',
        category: 'Accessories',
        price: 399,
        totalStock: 6,
        imageUrl: '',
      });
    assert.equal(noPhotoRes.status, 201);

    const conv1 = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        customerName: 'Mira',
        channel: 'facebook',
        initialMessage: 'Can I see a photo of Emerald Silk Scarf?',
      });
    const last1 = conv1.body.conversation.messages.at(-1);
    assert.equal(last1.actionTaken, 'sent_product_image');
    assert.equal(last1.imageUrl, 'https://res.cloudinary.com/demo/scarf.jpg');

    const conv2 = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        customerName: 'Mira',
        channel: 'facebook',
        initialMessage: 'Send photo of Plain Cotton Cap',
      });
    const last2 = conv2.body.conversation.messages.at(-1);
    assert.equal(last2.actionTaken, 'no_product_image');
    assert.equal(last2.imageUrl, '');
  });

  it('keeps unknown /api routes 404 JSON and serves frontend SPA when built', async () => {
    const apiNotFound = await request(app).get('/api/nonexistent-endpoint');
    assert.equal(apiNotFound.status, 404);
    assert.match(apiNotFound.body.error || '', /Route not found/);

    const rootRes = await request(app).get('/');
    if (rootRes.status === 200) {
      assert.match(rootRes.headers['content-type'] || '', /text\/html/);
    } else {
      assert.equal(rootRes.status, 404);
    }
  });
});
