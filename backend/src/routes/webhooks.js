import express from 'express';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { Business } from '../models/Business.js';
import { Conversation } from '../models/Conversation.js';
import { Order } from '../models/Order.js';
import { processCustomerMessage } from '../services/aiAgentService.js';
import { handlePaymentFailure } from '../services/inventoryService.js';
import { sendMetaDirectMessage } from '../services/metaGraphService.js';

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

  if (mode === 'subscribe' && safeEqual(token || '', env.metaWebhookVerifyToken)) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

/**
 * Meta Incoming DM Ingestion Endpoint (Supports official Meta webhook payload & simulator payload).
 * Always verifies x-hub-signature-256 against META_APP_SECRET.
 */
router.post('/meta', async (req, res, next) => {
  try {
    if (!env.metaAppSecret) {
      console.error('[Webhook] META_APP_SECRET is not set. Rejecting Meta webhook call.');
      return res.status(503).json({ error: 'Meta webhook is not configured on this server.' });
    }

    if (!verifyMetaSignature(req)) {
      return res.status(403).json({ error: 'Invalid webhook signature.' });
    }

    if (Array.isArray(req.body?.entry) && req.body.entry.length > 0) {
      const channel = req.body.object === 'instagram' ? 'instagram' : 'facebook';
      const processed = [];

      for (const entry of req.body.entry) {
        const pageId = String(entry.id || '');
        const events = entry.messaging || [];
        const business = await Business.findOne({
          $or: [
            { 'socialIntegrations.instagramPageId': pageId },
            { 'socialIntegrations.facebookPageId': pageId },
          ],
        });
        if (!business) {
          console.warn(`[Webhook] No business matched Meta Page/Account ID: ${pageId}`);
          continue;
        }

        for (const ev of events) {
          if (ev.message?.is_echo) continue;
          const messageText = ev.message?.text;
          const senderId = ev.sender?.id ? String(ev.sender.id) : '';
          if (!messageText || !senderId || senderId === pageId) continue;

          let conversation = await Conversation.findOne({
            businessId: business._id,
            customerHandle: senderId,
            channel,
          });
          if (!conversation) {
            conversation = await Conversation.create({
              businessId: business._id,
              customerName: `${channel === 'instagram' ? 'IG' : 'FB'} User ${senderId.slice(-4)}`,
              customerHandle: senderId,
              channel,
              status: 'Active',
            });
          }

          const result = await processCustomerMessage({
            businessId: business._id,
            conversation,
            customerText: messageText,
          });

          if (result.aiReplied && env.metaPageAccessToken) {
            const aiMsg = result.conversation.messages.at(-1);
            await sendMetaDirectMessage({
              recipientId: senderId,
              text: aiMsg?.text,
              imageUrl: aiMsg?.imageUrl || '',
            });
          }

          processed.push(result);
        }
      }

      return res.status(200).json({ ok: true, processedCount: processed.length });
    }

    const { pageId, senderId, senderName, channel = 'instagram', messageText } = req.body;
    if (!pageId || !messageText) {
      return res.status(400).json({ error: 'pageId and messageText are required.' });
    }

    const business = await Business.findOne({
      $or: [
        { 'socialIntegrations.instagramPageId': String(pageId) },
        { 'socialIntegrations.facebookPageId': String(pageId) },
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

    if (result.aiReplied && senderId && env.metaPageAccessToken) {
      const aiMsg = result.conversation.messages.at(-1);
      await sendMetaDirectMessage({
        recipientId: senderId,
        text: aiMsg?.text,
        imageUrl: aiMsg?.imageUrl || '',
      });
    }

    res.json({ ok: true, result });
  } catch (err) {
    next(err);
  }
});

/**
 * Razorpay-Ready Payment Verification Webhook.
 * Never marks an order Paid without a valid signature (via x-razorpay-signature or body signature).
 */
router.post('/razorpay', async (req, res, next) => {
  try {
    const razorpaySignature = req.headers['x-razorpay-signature'];
    const paymentEntity = req.body?.payload?.payment?.entity;
    const paymentLinkEntity = req.body?.payload?.payment_link?.entity;
    const event = req.body?.event;
    const orderNumber =
      req.body?.orderNumber ||
      paymentEntity?.notes?.orderNumber ||
      paymentLinkEntity?.reference_id ||
      paymentLinkEntity?.notes?.orderNumber ||
      paymentEntity?.receipt;
    const paymentId = req.body?.paymentId || paymentEntity?.id;

    if (razorpaySignature) {
      if (!env.razorpayWebhookSecret) {
        return res
          .status(503)
          .json({ error: 'Payment webhook secret is not configured on this server.' });
      }
      const payloadBuffer = req.rawBody || Buffer.from(JSON.stringify(req.body));
      const expectedSig = crypto
        .createHmac('sha256', env.razorpayWebhookSecret)
        .update(payloadBuffer)
        .digest('hex');

      if (!safeEqual(expectedSig, String(razorpaySignature))) {
        return res.status(400).json({ error: 'Invalid Razorpay webhook signature.' });
      }
    } else {
      if (!env.razorpayKeySecret) {
        return res.status(503).json({ error: 'Payment webhook is not configured on this server.' });
      }
      const { signature, razorpayOrderId } = req.body;
      if (!orderNumber) {
        return res.status(200).json({
          ok: true,
          ignored: true,
          message: 'No orderNumber present in webhook payload.',
        });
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
    }

    if (!orderNumber) {
      return res.status(200).json({
        ok: true,
        ignored: true,
        message: 'No orderNumber present in webhook payload.',
      });
    }

    const order = await Order.findOne({ orderNumber });
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    if (event === 'payment.captured' || event === 'payment_link.paid') {
      if (order.paymentStatus === 'Paid' && order.paymentReference === paymentId) {
        return res.json({ ok: true, order });
      }
      order.paymentStatus = 'Paid';
      order.paymentReference = paymentId || `RZP-${Date.now()}`;
      order.paidAt = order.paidAt || new Date();
      order.paymentDetails = {
        gateway: 'razorpay_webhook',
        paymentId: order.paymentReference,
        event,
        method: paymentEntity?.method || order.paymentMethod,
      };
      await order.save();

      if (order.conversationId && env.metaPageAccessToken && order.customerHandle) {
        await sendMetaDirectMessage({
          recipientId: order.customerHandle,
          text: `Payment verified for order ${order.orderNumber} (Ref: ${order.paymentReference}). Our store manager will confirm and pack your order shortly!`,
        });
      }

      return res.json({ ok: true, order });
    }

    if (event === 'payment.failed') {
      const updated = await handlePaymentFailure(
        order.businessId,
        order._id,
        'Gateway payment failed'
      );
      return res.json({ ok: true, order: updated });
    }

    res.json({ ok: true, order });
  } catch (err) {
    next(err);
  }
});

export default router;
