import express from 'express';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { Business } from '../models/Business.js';
import { Conversation } from '../models/Conversation.js';
import { Order } from '../models/Order.js';
import { processCustomerMessage } from '../services/aiAgentService.js';
import { handlePaymentFailure } from '../services/inventoryService.js';

const router = express.Router();

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Checks the Meta signature on the raw request body.
 * An unsigned or badly signed call is always rejected.
 */
function verifyMetaSignature(req) {
  const header = req.get('x-hub-signature-256') || '';
  if (!header.startsWith('sha256=')) return false;

  const rawBody = req.rawBody;
  if (!rawBody) return false;

  const expected = crypto.createHmac('sha256', env.metaAppSecret).update(rawBody).digest('hex');
  return safeEqual(header.slice('sha256='.length), expected);
}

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
    // No secret means no way to prove the call came from Meta. Reject it.
    if (!env.metaAppSecret) {
      console.error('[Webhook] META_APP_SECRET is not set. Rejecting Meta webhook call.');
      return res.status(503).json({ error: 'Meta webhook is not configured on this server.' });
    }

    if (!verifyMetaSignature(req)) {
      return res.status(403).json({ error: 'Invalid webhook signature.' });
    }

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
 * Razorpay-Ready Payment Verification Webhook.
 * Never marks an order Paid without a valid signature.
 */
router.post('/razorpay', async (req, res, next) => {
  try {
    if (!env.razorpayKeySecret) {
      return res.status(503).json({ error: 'Payment webhook is not configured on this server.' });
    }

    const { orderNumber, event, paymentId, signature, razorpayOrderId } = req.body;
    if (!orderNumber) {
      return res.status(400).json({ error: 'orderNumber is required.' });
    }
    if (!signature || !razorpayOrderId || !paymentId) {
      return res.status(400).json({ error: 'Missing payment signature fields.' });
    }

    const expected = crypto
      .createHmac('sha256', env.razorpayKeySecret)
      .update(`${razorpayOrderId}|${paymentId}`)
      .digest('hex');
    if (!safeEqual(signature, expected)) {
      return res.status(400).json({ error: 'Invalid payment signature.' });
    }

    const order = await Order.findOne({ orderNumber });
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    if (event === 'payment.captured') {
      if (order.paymentStatus === 'Paid' && order.paymentReference === paymentId) {
        return res.json({ ok: true, order });
      }
      order.paymentStatus = 'Paid';
      order.paymentReference = paymentId;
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
