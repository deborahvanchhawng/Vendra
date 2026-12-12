import express from 'express';
import { authenticate, requireRole } from '../middleware/auth.js';
import { uploadMiddleware } from '../middleware/upload.js';
import { Product } from '../models/Product.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { uploadProductImage } from '../services/cloudinaryService.js';
import { readPagination } from '../utils/pagination.js';

const router = express.Router();
router.use(authenticate);

// User text must never be treated as a regular expression.
function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeList(val) {
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  if (typeof val === 'string') {
    return val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

router.get('/', async (req, res, next) => {
  try {
    const { search = '', category = '', availability = '' } = req.query;
    const filter = { businessId: req.user.businessId, isActive: true };

    if (category && category !== 'All') {
      filter.category = category;
    }
    if (availability && availability !== 'All') {
      filter.availability = availability;
    }
    if (search) {
      const regex = new RegExp(escapeRegex(String(search).trim().slice(0, 100)), 'i');
      filter.$or = [{ name: regex }, { description: regex }, { category: regex }, { sku: regex }];
    }

    const { limit, page, skip } = readPagination(req.query);

    const [products, total] = await Promise.all([
      Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Product.countDocuments(filter),
    ]);

    res.json({ products, total, page, limit });
  } catch (err) {
    next(err);
  }
});


router.post('/upload', requireRole('manager'), uploadMiddleware.single('image'), async (req, res, next) => {
  try {
    const result = await uploadProductImage(req.file);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/', requireRole('manager'), async (req, res, next) => {
  try {
    const {
      name,
      description = '',
      imageUrl = '',
      category = 'Apparel',
      sku = '',
      price,
      costPrice = 0,
      totalStock = 0,
      lowStockThreshold = 5,
      colours = [],
      sizes = [],
    } = req.body;

    if (!name || price === undefined || Number(price) < 0) {
      return res.status(400).json({ error: 'Product name and valid price are required.' });
    }

    const stockQty = Math.max(0, Number(totalStock) || 0);
    const product = await Product.create({
      businessId: req.user.businessId,
      name: String(name).trim(),
      description,
      imageUrl,
      category,
      sku,
      price: Number(price),
      costPrice: Number(costPrice) || 0,
      totalStock: stockQty,
      reservedStock: 0,
      availableStock: stockQty,
      soldStock: 0,
      lowStockThreshold: Math.max(0, Number(lowStockThreshold) || 5),
      colours: normalizeList(colours),
      sizes: normalizeList(sizes),
    });

    await ActivityLog.create({
      businessId: req.user.businessId,
      type: 'inventory',
      message: `Added product "${product.name}" with ${product.totalStock} units.`,
      metadata: { productId: product._id },
    });

    res.status(201).json({ product });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireRole('manager'), async (req, res, next) => {
  try {
    const product = await Product.findOne({
      _id: req.params.id,
      businessId: req.user.businessId,
      isActive: true,
    });
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const {
      name,
      description,
      imageUrl,
      category,
      sku,
      price,
      costPrice,
      totalStock,
      lowStockThreshold,
      colours,
      sizes,
    } = req.body;

    if (name !== undefined) product.name = String(name).trim();
    if (description !== undefined) product.description = description;
    if (imageUrl !== undefined) product.imageUrl = imageUrl;
    if (category !== undefined) product.category = category;
    if (sku !== undefined) product.sku = sku;
    if (price !== undefined) product.price = Math.max(0, Number(price));
    if (costPrice !== undefined) product.costPrice = Math.max(0, Number(costPrice));
    if (lowStockThreshold !== undefined) {
      product.lowStockThreshold = Math.max(0, Number(lowStockThreshold));
    }
    if (colours !== undefined) product.colours = normalizeList(colours);
    if (sizes !== undefined) product.sizes = normalizeList(sizes);

    if (totalStock !== undefined) {
      const parsedTotal = Math.max(0, Number(totalStock));
      if (parsedTotal < product.reservedStock) {
        return res.status(400).json({
          error: `Total stock cannot be less than currently reserved stock (${product.reservedStock}).`,
        });
      }
      product.totalStock = parsedTotal;
    }

    await product.save();

    await ActivityLog.create({
      businessId: req.user.businessId,
      type: 'inventory',
      message: `Updated product "${product.name}" (Available: ${product.availableStock}).`,
      metadata: { productId: product._id },
    });

    res.json({ product });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireRole('manager'), async (req, res, next) => {
  try {
    const product = await Product.findOne({
      _id: req.params.id,
      businessId: req.user.businessId,
      isActive: true,
    });
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    if (product.reservedStock > 0) {
      return res.status(409).json({
        error: 'Cannot delete a product with active reserved stock in pending orders.',
      });
    }

    product.isActive = false;
    await product.save();

    await ActivityLog.create({
      businessId: req.user.businessId,
      type: 'inventory',
      message: `Archived product "${product.name}" from active inventory.`,
      metadata: { productId: product._id },
    });

    res.json({ message: 'Product removed from inventory.' });
  } catch (err) {
    next(err);
  }
});

export default router;
