import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { createApp } from '../src/app.js';

let app;
let managerToken;
let employeeToken;
let productId;

before(async () => {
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
});
