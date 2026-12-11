import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { PackingTask } from '../models/PackingTask.js';
import { Conversation } from '../models/Conversation.js';

const router = express.Router();
router.use(authenticate);

router.get('/overview', async (req, res, next) => {
  try {
    const businessId = req.user.businessId;

    const [products, orders, activities, packingTasks, conversations] = await Promise.all([
      Product.find({ businessId, isActive: true }).lean(),
      Order.find({ businessId }).sort({ createdAt: -1 }).lean(),
      ActivityLog.find({ businessId }).sort({ createdAt: -1 }).limit(12).lean(),
      PackingTask.find({ businessId }).sort({ createdAt: -1 }).lean(),
      Conversation.find({ businessId }).sort({ lastMessageAt: -1 }).limit(5).lean(),
    ]);

    const totalProducts = products.length;
    const totalAvailableStock = products.reduce((sum, p) => sum + (p.availableStock || 0), 0);
    const totalReservedStock = products.reduce((sum, p) => sum + (p.reservedStock || 0), 0);

    const lowStockProducts = products.filter(
      (p) => p.availability === 'Low Stock' || p.availability === 'Out of Stock'
    );

    const totalOrders = orders.length;
    const pendingOrders = orders.filter((o) => o.orderStatus === 'Pending').length;
    const completedOrders = orders.filter((o) => o.orderStatus === 'Delivered').length;
    const totalSales = orders
      .filter((o) => o.orderStatus !== 'Cancelled')
      .reduce((sum, o) => sum + (o.totalAmount || 0), 0);

    // Build 7-day sales chart data from real orders
    const dayMap = new Map();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      dayMap.set(key, { date: key, label, sales: 0, orders: 0 });
    }

    for (const o of orders) {
      if (o.orderStatus === 'Cancelled') continue;
      const key = new Date(o.createdAt).toISOString().slice(0, 10);
      if (dayMap.has(key)) {
        const entry = dayMap.get(key);
        entry.sales += o.totalAmount || 0;
        entry.orders += 1;
      }
    }

    const statusCounts = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map(
      (status) => ({
        status,
        count: orders.filter((o) => o.orderStatus === status).length,
      })
    );

    res.json({
      metrics: {
        totalProducts,
        totalAvailableStock,
        totalReservedStock,
        totalOrders,
        pendingOrders,
        completedOrders,
        totalSales,
        openConversations: conversations.filter((c) => c.status !== 'Resolved').length,
        pendingPackingTasks: packingTasks.filter((t) => t.status !== 'Ready for Dispatch').length,
      },
      lowStockProducts,
      recentActivities: activities,
      recentOrders: orders.slice(0, 5),
      salesChart: Array.from(dayMap.values()),
      statusBreakdown: statusCounts,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
