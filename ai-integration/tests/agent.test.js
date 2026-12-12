import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateAgentResponse } from '../src/agent.js';

const mockBusiness = {
  _id: 'biz_1',
  name: 'Velvet & Vine',
  category: 'Thrift Shop',
  currency: 'INR',
  deliveryOptions: [
    { name: 'Standard Local Delivery', fee: 49, estimatedDays: '2-3 days', enabled: true },
  ],
  paymentSettings: {
    upiEnabled: true,
    upiId: 'velvet@okaxis',
    codEnabled: true,
    onlinePaymentEnabled: true,
  },
};

const mockProducts = [
  {
    _id: 'prod_1',
    name: 'Oversized Linen Shirt',
    category: 'Shirts',
    price: 1299,
    availableStock: 4,
    availability: 'Low Stock',
    colours: ['Black', 'Ivory'],
    sizes: ['M', 'L'],
  },
];

describe('Vendra AI Integration Package', () => {
  it('answers inventory queries strictly from backend tool results without hallucination', async () => {
    const result = await generateAgentResponse({
      business: mockBusiness,
      conversation: { customerName: 'Aarav', channel: 'instagram', messages: [] },
      customerText: 'Is Oversized Linen Shirt available in M? What is the price?',
      tools: {
        searchInventory: async () => ({
          matchedProducts: mockProducts,
          allProducts: mockProducts,
        }),
        createOrder: async () => {
          throw new Error('Should not create order on inquiry');
        },
      },
    });

    assert.ok(result.replyText.includes('1299'));
    assert.ok(result.replyText.includes('4'));
    assert.equal(result.inventoryTrace.length, 1);
    assert.equal(result.actionTaken, 'checked_inventory');
  });

  it('blocks ordering more units than available stock reported by backend', async () => {
    const result = await generateAgentResponse({
      business: mockBusiness,
      conversation: { customerName: 'Aarav', channel: 'instagram', messages: [] },
      customerText: 'I want to buy 10 Oversized Linen Shirt',
      tools: {
        searchInventory: async () => ({
          matchedProducts: mockProducts,
          allProducts: mockProducts,
        }),
        createOrder: async () => {
          throw new Error('Should not call createOrder when stock insufficient');
        },
      },
    });

    assert.equal(result.actionTaken, 'insufficient_stock_blocked');
    assert.ok(result.replyText.includes('4'));
  });

  it('refuses to treat unverified "payment done" messages as Paid', async () => {
    const result = await generateAgentResponse({
      business: mockBusiness,
      conversation: {
        customerName: 'Aarav',
        channel: 'facebook',
        draftOrder: { stage: 'placed', productId: 'prod_1', productName: 'Oversized Linen Shirt' },
        messages: [],
      },
      customerText: 'payment done',
      tools: {
        searchInventory: async () => ({
          matchedProducts: mockProducts,
          allProducts: mockProducts,
        }),
        createOrder: async () => {
          throw new Error('Should not create duplicate order');
        },
        verifyPayment: async () => ({
          found: true,
          verified: false,
          pendingManagerCheck: false,
          order: {
            orderNumber: 'VND-9991',
            paymentStatus: 'Awaiting Payment',
            paymentLinkUrl: 'https://rzp.io/i/test123',
          },
        }),
      },
    });

    assert.equal(result.actionTaken, 'payment_not_verified');
    assert.ok(result.replyText.includes('Awaiting Payment'));
    assert.ok(result.replyText.includes('https://rzp.io/i/test123'));
  });

  it('sends product photo only when imageUrl exists on the product', async () => {
    const withPhoto = [{ ...mockProducts[0], imageUrl: 'https://res.cloudinary.com/demo/shirt.jpg' }];
    const resPhoto = await generateAgentResponse({
      business: mockBusiness,
      conversation: { customerName: 'Aarav', channel: 'facebook', messages: [] },
      customerText: 'Can you send a photo of Oversized Linen Shirt?',
      tools: {
        searchInventory: async () => ({ matchedProducts: withPhoto, allProducts: withPhoto }),
        createOrder: async () => {
          throw new Error('Should not create order');
        },
      },
    });
    assert.equal(resPhoto.actionTaken, 'sent_product_image');
    assert.equal(resPhoto.imageUrl, 'https://res.cloudinary.com/demo/shirt.jpg');

    const withoutPhoto = [{ ...mockProducts[0], imageUrl: '' }];
    const resNoPhoto = await generateAgentResponse({
      business: mockBusiness,
      conversation: { customerName: 'Aarav', channel: 'facebook', messages: [] },
      customerText: 'Show me a picture of Oversized Linen Shirt',
      tools: {
        searchInventory: async () => ({ matchedProducts: withoutPhoto, allProducts: withoutPhoto }),
        createOrder: async () => {
          throw new Error('Should not create order');
        },
      },
    });
    assert.equal(resNoPhoto.actionTaken, 'no_product_image');
    assert.ok(!resNoPhoto.imageUrl);
  });
});
