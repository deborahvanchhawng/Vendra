import express from 'express';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { Product } from '../models/Product.js';

function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
import { Conversation } from '../models/Conversation.js';
import { createOrderRecord, verifyOrderPaymentFromBackend } from '../services/orderService.js';

// Constant-time comparison so the shared bridge secret cannot be guessed by timing.
function safeEqual(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const router = express.Router();

function requireInternalSecret(req, res, next) {
  const token = req.headers['x-internal-secret'];
  if (!token || !safeEqual(token, env.aiInternalSecret)) {
    return res.status(403).json({ error: 'Forbidden internal bridge request.' });
  }
  next();
}

router.use(requireInternalSecret);

export async function searchLiveInventory(businessId, queryText = '') {
  const products = await Product.find({ businessId, isActive: true }).lean();
  const normalized = String(queryText || '').toLowerCase();

  const scored = products
    .map((p) => {
      let score = 0;
      const nameWords = p.name.toLowerCase().split(/\s+/);
      for (const w of nameWords) {
        if (w.length > 2 && normalized.includes(w)) score += 3;
      }
      if (p.category && normalized.includes(p.category.toLowerCase())) score += 2;
      for (const c of p.colours || []) {
        if (normalized.includes(c.toLowerCase())) score += 2;
      }
      for (const s of p.sizes || []) {
        if (new RegExp(`\\b${escapeRegex(s.toLowerCase())}\\b`, 'i').test(normalized)) score += 1;
      }
      return { product: p, score };
    })
    .sort((a, b) => b.score - a.score);

  const matched = scored.filter((s) => s.score > 0).map((s) => s.product);
  return {
    matchedProducts: matched.slice(0, 5),
    allProducts: products,
  };
}

router.post('/inventory/search', async (req, res, next) => {
  try {
    const { businessId, queryText = '' } = req.body;
    if (!businessId) return res.status(400).json({ error: 'businessId is required.' });
    const data = await searchLiveInventory(businessId, queryText);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.post('/orders', async (req, res, next) => {
  try {
    const { conversationId, businessId: claimedBusinessId, ...payload } = req.body;
    if (!conversationId) {
      return res.status(400).json({ error: 'conversationId is required.' });
    }

    // The business is taken from the stored conversation, never from the AI request.
    const conversation = await Conversation.findById(conversationId).select('businessId').lean();
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }
    if (claimedBusinessId && String(claimedBusinessId) !== String(conversation.businessId)) {
      return res.status(403).json({ error: 'businessId does not match the conversation.' });
    }

    const order = await createOrderRecord({
      ...payload,
      businessId: conversation.businessId,
      conversationId: conversation._id,
    });
    res.status(201).json({ order });
  } catch (err) {
    next(err);
  }
});

router.post('/orders/verify-payment', async (req, res, next) => {
  try {
    const { conversationId, businessId: claimedBusinessId, orderNumber, utrReference } = req.body;
    let businessId = claimedBusinessId;

    if (conversationId) {
      const conversation = await Conversation.findById(conversationId).select('businessId').lean();
      if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });
      businessId = conversation.businessId;
    }

    if (!businessId) {
      return res.status(400).json({ error: 'conversationId or businessId is required.' });
    }

    const result = await verifyOrderPaymentFromBackend({
      businessId,
      orderNumber,
      conversationId,
      utrReference,
      createLinkIfMissing: true,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
