import express from 'express';
import mongoose from 'mongoose';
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
    const businessObjectId = new mongoose.Types.ObjectId(String(businessId));
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    // Aggregations replace loading every order and task into memory. The two
    // bounded find() calls only ever return the rows the dashboard displays.
    const [
      products,
      orderTotals,
      statusRows,
      recentOrders,
      activities,
      openConversations,
      pendingPackingTasks,
      salesRows,
    ] = await Promise.all([
      Product.find({ businessId, isActive: true }).lean(),
      Order.aggregate([
        { $match: { businessId: businessObjectId } },
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            pendingOrders: { $sum: { $cond: [{ $eq: ['$orderStatus', 'Pending'] }, 1, 0] } },
            completedOrders: { $sum: { $cond: [{ $eq: ['$orderStatus', 'Delivered'] }, 1, 0] } },
            totalSales: {
              $sum: { $cond: [{ $ne: ['$orderStatus', 'Cancelled'] }, '$totalAmount', 0] },
            },
          },
        },
      ]),
      Order.aggregate([
        { $match: { businessId: businessObjectId } },
        { $group: { _id: '$orderStatus', count: { $sum: 1 } } },
      ]),
      Order.find({ businessId }).sort({ createdAt: -1 }).limit(5).lean(),
      ActivityLog.find({ businessId }).sort({ createdAt: -1 }).limit(12).lean(),
      Conversation.countDocuments({ businessId, status: { $ne: 'Resolved' } }),
      PackingTask.countDocuments({ businessId, status: { $ne: 'Ready for Dispatch' } }),
      Order.aggregate([
        {
          $match: {
            businessId: businessObjectId,
            createdAt: { $gte: sevenDaysAgo },
            orderStatus: { $ne: 'Cancelled' },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            sales: { $sum: '$totalAmount' },
            orders: { $sum: 1 },
          },
        },
      ]),
    ]);

    const totals = orderTotals[0] || {
      totalOrders: 0,
      pendingOrders: 0,
      completedOrders: 0,
      totalSales: 0,
    };

    const totalAvailableStock = products.reduce((sum, p) => sum + (p.availableStock || 0), 0);
    const totalReservedStock = products.reduce((sum, p) => sum + (p.reservedStock || 0), 0);

    const lowStockProducts = products.filter(
      (p) => p.availability === 'Low Stock' || p.availability === 'Out of Stock'
    );

    const salesByDay = new Map(salesRows.map((row) => [row._id, row]));

    const dayMap = new Map();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      const match = salesByDay.get(key);
      dayMap.set(key, {
        date: key,
        label,
        sales: match?.sales || 0,
        orders: match?.orders || 0,
      });
    }

    const statusCounts = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map(
      (status) => ({
        status,
        count: statusRows.find((row) => row._id === status)?.count || 0,
      })
    );

    res.json({
      metrics: {
        totalProducts: products.length,
        totalAvailableStock,
        totalReservedStock,
        totalOrders: totals.totalOrders,
        pendingOrders: totals.pendingOrders,
        completedOrders: totals.completedOrders,
        totalSales: totals.totalSales,
        openConversations,
        pendingPackingTasks,
      },
      lowStockProducts,
      recentActivities: activities,
      recentOrders,
      salesChart: Array.from(dayMap.values()),
      statusBreakdown: statusCounts,
    });
  } catch (err) {
    next(err);
  }
});


export default router;
