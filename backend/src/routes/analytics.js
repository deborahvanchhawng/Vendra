import express from 'express';
import mongoose from 'mongoose';
import { authenticate, requireRole } from '../middleware/auth.js';
import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { ShoppingRecord } from '../models/ShoppingRecord.js';

const router = express.Router();
router.use(authenticate, requireRole('manager'));

router.get('/', async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const businessObjectId = new mongoose.Types.ObjectId(String(businessId));
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    // The charts look at most 6 months back, so that is all we load. All-time
    // totals come from aggregation rather than summing every document in Node.
    const sixMonthsAgo = new Date(now - 182 * dayMs);

    const [products, orders, shoppingRecords, revenueRows, expenditureRows] = await Promise.all([
      Product.find({ businessId, isActive: true }).lean(),
      Order.find({ businessId, createdAt: { $gte: sixMonthsAgo } })
        .select('totalAmount orderStatus createdAt')
        .lean(),
      ShoppingRecord.find({ businessId, purchaseDate: { $gte: sixMonthsAgo } })
        .select('totalExpenditure purchaseDate')
        .lean(),
      Order.aggregate([
        { $match: { businessId: businessObjectId, orderStatus: { $ne: 'Cancelled' } } },
        { $group: { _id: null, total: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
      ]),
      ShoppingRecord.aggregate([
        { $match: { businessId: businessObjectId } },
        { $group: { _id: null, total: { $sum: '$totalExpenditure' } } },
      ]),
    ]);

    const activeOrders = orders.filter((o) => o.orderStatus !== 'Cancelled');

    // Daily sales (last 14 days)
    const dailyMap = new Map();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now - i * dayMs);
      const key = d.toISOString().slice(0, 10);
      dailyMap.set(key, {
        period: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        revenue: 0,
        orders: 0,
        expenditure: 0,
      });
    }

    for (const o of activeOrders) {
      const key = new Date(o.createdAt).toISOString().slice(0, 10);
      if (dailyMap.has(key)) {
        const entry = dailyMap.get(key);
        entry.revenue += o.totalAmount || 0;
        entry.orders += 1;
      }
    }

    for (const s of shoppingRecords) {
      const key = new Date(s.purchaseDate).toISOString().slice(0, 10);
      if (dailyMap.has(key)) {
        dailyMap.get(key).expenditure += s.totalExpenditure || 0;
      }
    }

    // Weekly sales (last 4 weeks)
    const weeklySales = [3, 2, 1, 0].map((w) => {
      const start = now - (w + 1) * 7 * dayMs;
      const end = now - w * 7 * dayMs;
      const rev = activeOrders
        .filter((o) => {
          const t = new Date(o.createdAt).getTime();
          return t >= start && t < end;
        })
        .reduce((sum, o) => sum + (o.totalAmount || 0), 0);
      const exp = shoppingRecords
        .filter((s) => {
          const t = new Date(s.purchaseDate).getTime();
          return t >= start && t < end;
        })
        .reduce((sum, s) => sum + (s.totalExpenditure || 0), 0);
      return {
        period: w === 0 ? 'This Week' : `${w}w ago`,
        revenue: rev,
        expenditure: exp,
      };
    });

    // Monthly sales (last 6 months)
    const monthlyMap = new Map();
    for (let m = 5; m >= 0; m--) {
      const d = new Date();
      d.setMonth(d.getMonth() - m);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyMap.set(key, {
        period: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
        revenue: 0,
        expenditure: 0,
      });
    }
    for (const o of activeOrders) {
      const d = new Date(o.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (monthlyMap.has(key)) monthlyMap.get(key).revenue += o.totalAmount || 0;
    }
    for (const s of shoppingRecords) {
      const d = new Date(s.purchaseDate);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (monthlyMap.has(key)) monthlyMap.get(key).expenditure += s.totalExpenditure || 0;
    }

    const sortedBySold = [...products].sort((a, b) => (b.soldStock || 0) - (a.soldStock || 0));
    const bestSellingProducts = sortedBySold.slice(0, 5);
    const slowMovingProducts = [...products]
      .sort((a, b) => (a.soldStock || 0) - (b.soldStock || 0))
      .slice(0, 5);

    const inventoryTrends = products.map((p) => ({
      name: p.name.length > 18 ? `${p.name.slice(0, 16)}..` : p.name,
      available: p.availableStock,
      reserved: p.reservedStock,
      sold: p.soldStock,
    }));

    const totalRevenue = revenueRows[0]?.total || 0;
    const paidOrderCount = revenueRows[0]?.count || 0;
    const totalExpenditure = expenditureRows[0]?.total || 0;
    const averageOrderValue = paidOrderCount ? Math.round(totalRevenue / paidOrderCount) : 0;

    res.json({
      summary: {
        totalRevenue,
        totalExpenditure,
        netMargin: totalRevenue - totalExpenditure,
        averageOrderValue,
        totalUnitsSold: products.reduce((sum, p) => sum + (p.soldStock || 0), 0),
      },
      dailySales: Array.from(dailyMap.values()),
      weeklySales,
      monthlySales: Array.from(monthlyMap.values()),
      bestSellingProducts,
      slowMovingProducts,
      inventoryTrends,
    });
  } catch (err) {
    next(err);
  }
});


export default router;
