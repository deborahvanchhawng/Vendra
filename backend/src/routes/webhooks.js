import express from 'express';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { Business } from '../models/Business.js';
import { Conversation } from '../models/Conversation.js';
import { Order } from '../models/Order.js';
import { processCustomerMessage } from '../services/aiAgentService.js';
import { handlePaymentFailure } from '../services/inventoryService.js';

const router = express.Router();

/**
 * Meta (Instagram & Facebook Messenger) Webhook Verification Endpoint
 */
router.get('/meta', async (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === env.metaWebhookVerifyToken) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

/**
 * Meta Incoming DM Ingestion Endpoint (Future Instagram/Facebook Integration Ready)
 */
router.post('/meta', async (req, res, next) => {
  try {
    const { pageId, senderId, senderName, channel = 'instagram', messageText } = req.body;
    if (!pageId || !messageText) {
      return res.status(400).json({ error: 'pageId and messageText are required.' });
    }

    const business = await Business.findOne({
      $or: [
        { 'socialIntegrations.instagramPageId': pageId },
        { 'socialIntegrations.facebookPageId': pageId },
      ],
    });
    if (!business) {
      return res.status(404).json({ error: 'No business matched that Meta Page ID.' });
    }

    let conversation = await Conversation.findOne({
      businessId: business._id,
      customerHandle: senderId || senderName,
      channel,
    });

    if (!conversation) {
      conversation = await Conversation.create({
        businessId: business._id,
        customerName: senderName || 'Social Customer',
        customerHandle: senderId || '',
        channel,
        status: 'Active',
      });
    }

    const result = await processCustomerMessage({
      businessId: business._id,
      conversation,
      customerText: messageText,
    });

    res.json({ ok: true, result });
  } catch (err) {
    next(err);
  }
});

/**
 * Razorpay-Ready Payment Verification Webhook
 */
router.post('/razorpay', async (req, res, next) => {
  try {
    const { orderNumber, event, paymentId, signature, razorpayOrderId } = req.body;
    if (!orderNumber) {
      return res.status(400).json({ error: 'orderNumber is required.' });
    }

    const order = await Order.findOne({ orderNumber });
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    if (env.razorpayKeySecret && signature && razorpayOrderId && paymentId) {
      const expected = crypto
        .createHmac('sha256', env.razorpayKeySecret)
        .update(`${razorpayOrderId}|${paymentId}`)
        .digest('hex');
      if (expected !== signature) {
        return res.status(400).json({ error: 'Invalid payment signature.' });
      }
    }

    if (event === 'payment.captured') {
      order.paymentStatus = 'Paid';
      order.paymentReference = paymentId || `RZP-${Date.now()}`;
      await order.save();
      return res.json({ ok: true, order });
    }

    if (event === 'payment.failed') {
      const updated = await handlePaymentFailure(order.businessId, order._id, 'Gateway payment failed');
      return res.json({ ok: true, order: updated });
    }

    res.json({ ok: true, order });
  } catch (err) {
    next(err);
  }
});

export default router;
