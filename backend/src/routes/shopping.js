import express from 'express';
import { authenticate, requireRole } from '../middleware/auth.js';
import { ShoppingRecord } from '../models/ShoppingRecord.js';
import { syncShoppingRecordToInventory } from '../services/inventoryService.js';

const router = express.Router();
router.use(authenticate, requireRole('manager'));

router.get('/', async (req, res, next) => {
  try {
    const records = await ShoppingRecord.find({ businessId: req.user.businessId }).sort({
      purchaseDate: -1,
      createdAt: -1,
    });
    const totalExpenditureAllTime = records.reduce(
      (sum, r) => sum + (r.totalExpenditure || 0),
      0
    );
    res.json({ records, totalExpenditureAllTime });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const {
      purchaseDate = new Date(),
      supplierName = 'Local Wholesale Market',
      notes = '',
      items = [],
      syncImmediately = true,
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Add at least one purchased item.' });
    }

    const normalizedItems = items.map((it) => {
      const quantity = Math.max(1, Number(it.quantity) || 1);
      const unitPurchasePrice = Math.max(0, Number(it.unitPurchasePrice) || 0);
      return {
        productId: it.productId || null,
        productName: String(it.productName || '').trim(),
        category: it.category || 'Apparel',
        quantity,
        unitPurchasePrice,
        totalCost: quantity * unitPurchasePrice,
        addedToInventory: false,
      };
    });

    if (normalizedItems.some((i) => !i.productName)) {
      return res.status(400).json({ error: 'Every item must have a product name.' });
    }

    const totalExpenditure = normalizedItems.reduce((sum, i) => sum + i.totalCost, 0);

    let record = await ShoppingRecord.create({
      businessId: req.user.businessId,
      purchaseDate: new Date(purchaseDate),
      supplierName,
      notes,
      items: normalizedItems,
      totalExpenditure,
      inventorySynced: false,
      createdBy: req.user.id,
    });

    if (syncImmediately) {
      record = await syncShoppingRecordToInventory(req.user.businessId, record._id);
    }

    res.status(201).json({ record });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/sync', async (req, res, next) => {
  try {
    const record = await syncShoppingRecordToInventory(req.user.businessId, req.params.id);
    res.json({ record });
  } catch (err) {
    next(err);
  }
});

export default router;
