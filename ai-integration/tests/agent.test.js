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
});
