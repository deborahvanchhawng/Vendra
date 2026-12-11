import express from 'express';
import { env } from '../config/env.js';
import { Product } from '../models/Product.js';
import { createOrderRecord } from '../services/orderService.js';

const router = express.Router();

function requireInternalSecret(req, res, next) {
  const token = req.headers['x-internal-secret'];
  if (!token || token !== env.aiInternalSecret) {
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
        if (new RegExp(`\\b${s.toLowerCase()}\\b`, 'i').test(normalized)) score += 1;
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
    const order = await createOrderRecord(req.body);
    res.status(201).json({ order });
  } catch (err) {
    next(err);
  }
});

export default router;
