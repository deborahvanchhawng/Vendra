import express from 'express';
import mongoose from 'mongoose';
import { authenticate, requireRole } from '../middleware/auth.js';
import { readPagination } from '../utils/pagination.js';
import { Order } from '../models/Order.js';
import { PackingTask } from '../models/PackingTask.js';
import { User } from '../models/User.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { createOrderRecord, verifyOrderPaymentFromBackend } from '../services/orderService.js';
import { fetchRecentRazorpayPayments } from '../services/razorpayService.js';
import {
  confirmOrderAndDeductStock,
  cancelOrderAndReleaseStock,
  handlePaymentFailure,
} from '../services/inventoryService.js';

const router = express.Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const { orderStatus = '', paymentStatus = '' } = req.query;
    const filter = { businessId: req.user.businessId };
    if (orderStatus && orderStatus !== 'All') filter.orderStatus = orderStatus;
    if (paymentStatus && paymentStatus !== 'All') filter.paymentStatus = paymentStatus;

    const { limit, page, skip } = readPagination(req.query);

    const [orders, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Order.countDocuments(filter),
    ]);

    const orderIds = orders.map((o) => o._id);
    const tasks = await PackingTask.find({
      businessId: req.user.businessId,
      orderId: { $in: orderIds },
    }).lean();

    const taskByOrder = new Map(tasks.map((t) => [String(t.orderId), t]));
    const enriched = orders.map((o) => ({
      ...o,
      packingTask: taskByOrder.get(String(o._id)) || null,
    }));

    res.json({ orders: enriched, total, page, limit });
  } catch (err) {
    next(err);
  }
});


router.get('/transactions', requireRole('manager'), async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { limit, page, skip } = readPagination(req.query);

    // Totals come from the database so they stay correct while the list itself
    // is paginated. Loading every order just to sum it does not scale.
    const [orders, total, summaryRows] = await Promise.all([
      Order.find({ businessId }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Order.countDocuments({ businessId }),
      Order.aggregate([
        { $match: { businessId: new mongoose.Types.ObjectId(String(businessId)) } },
        {
          $group: {
            _id: null,
            paidTotal: {
              $sum: { $cond: [{ $eq: ['$paymentStatus', 'Paid'] }, '$totalAmount', 0] },
            },
            pendingTotal: {
              $sum: {
                $cond: [
                  { $in: ['$paymentStatus', ['Awaiting Payment', 'Payment Pending']] },
                  '$totalAmount',
                  0,
                ],
              },
            },
            codTotal: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$paymentStatus', 'Cash on Delivery'] },
                      { $ne: ['$orderStatus', 'Cancelled'] },
                    ],
                  },
                  '$totalAmount',
                  0,
                ],
              },
            },
          },
        },
      ]),
    ]);

    const transactions = orders.map((o) => ({
      orderId: o._id,
      orderNumber: o.orderNumber,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      customerHandle: o.customerHandle,
      sourceChannel: o.sourceChannel,
      totalAmount: o.totalAmount,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      paymentReference: o.paymentReference || '',
      paymentLinkUrl: o.paymentLinkUrl || '',
      paymentDetails: o.paymentDetails || null,
      orderStatus: o.orderStatus,
      paidAt: o.paidAt,
      createdAt: o.createdAt,
    }));

    const summary = summaryRows[0] || { paidTotal: 0, pendingTotal: 0, codTotal: 0 };
    const razorpayFeed = await fetchRecentRazorpayPayments(15);

    res.json({
      summary: {
        paidTotal: summary.paidTotal,
        pendingTotal: summary.pendingTotal,
        codTotal: summary.codTotal,
        totalTransactions: total,
      },
      transactions,
      total,
      page,
      limit,
      razorpayFeed,
    });
  } catch (err) {
    next(err);
  }
});


router.post('/', requireRole('manager'), async (req, res, next) => {
  try {
    const order = await createOrderRecord({
      businessId: req.user.businessId,
      ...req.body,
      sourceChannel: req.body.sourceChannel || 'manual',
    });
    res.status(201).json({ order });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/confirm', requireRole('manager'), async (req, res, next) => {
  try {
    const result = await confirmOrderAndDeductStock(
      req.user.businessId,
      req.params.id,
      req.user.name
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/:id/cancel', requireRole('manager'), async (req, res, next) => {
  try {
    const reason = req.body?.reason || 'Cancelled by manager';
    const order = await cancelOrderAndReleaseStock(req.user.businessId, req.params.id, reason);
    res.json({ order });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', requireRole('manager'), async (req, res, next) => {
  try {
    const { orderStatus, deliveryStatus } = req.body;
    const order = await Order.findOne({ _id: req.params.id, businessId: req.user.businessId });
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    if (orderStatus === 'Cancelled') {
      const cancelled = await cancelOrderAndReleaseStock(
        req.user.businessId,
        order._id,
        req.body.reason || 'Cancelled via status update'
      );
      return res.json({ order: cancelled });
    }

    if (orderStatus === 'Confirmed' && !order.stockDeducted) {
      const result = await confirmOrderAndDeductStock(req.user.businessId, order._id, req.user.name);
      return res.json({ order: result.order });
    }

    if (orderStatus) order.orderStatus = orderStatus;
    if (deliveryStatus) order.deliveryStatus = deliveryStatus;
    if (orderStatus === 'Delivered' || deliveryStatus === 'Delivered') {
      order.orderStatus = 'Delivered';
      order.deliveryStatus = 'Delivered';
      order.deliveredAt = new Date();
    } else if (orderStatus === 'Shipped') {
      order.deliveryStatus = 'Shipped';
    } else if (orderStatus === 'Processing' && order.deliveryStatus === 'Awaiting Confirmation') {
      order.deliveryStatus = 'Preparing Order';
    }

    await order.save();

    await ActivityLog.create({
      businessId: req.user.businessId,
      type: 'order',
      message: `Order ${order.orderNumber} updated to ${order.orderStatus} (${order.deliveryStatus}).`,
      metadata: { orderId: order._id },
    });

    res.json({ order });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/payment', requireRole('manager'), async (req, res, next) => {
  try {
    const { paymentStatus, paymentReference = '' } = req.body;
    if (paymentStatus === 'Failed') {
      const order = await handlePaymentFailure(req.user.businessId, req.params.id, 'Payment verification failed');
      return res.json({ order });
    }

    const order = await Order.findOne({ _id: req.params.id, businessId: req.user.businessId });
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    if (paymentStatus === 'Paid') {
      order.paidAt = order.paidAt || new Date();
      if (!paymentReference && order.paymentMethod !== 'Cash on Delivery') {
        // Allow verified manual UPI/Online reference or auto-tag verified ref
        order.paymentReference = order.paymentReference || `VERIFIED-${Date.now().toString().slice(-6)}`;
      } else if (paymentReference) {
        order.paymentReference = paymentReference;
      }
    } else if (paymentReference) {
      order.paymentReference = paymentReference;
    }

    order.paymentStatus = paymentStatus;
    await order.save();

    await ActivityLog.create({
      businessId: req.user.businessId,
      type: 'payment',
      message: `Payment for ${order.orderNumber} marked as ${paymentStatus}.`,
      metadata: { orderId: order._id },
    });

    res.json({ order });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/verify-payment', requireRole('manager'), async (req, res, next) => {
  try {
    const result = await verifyOrderPaymentFromBackend({
      businessId: req.user.businessId,
      orderId: req.params.id,
      createLinkIfMissing: Boolean(req.body?.createLinkIfMissing),
    });
    if (!result.found) return res.status(404).json({ error: 'Order not found.' });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/:id/assign-task', requireRole('manager'), async (req, res, next) => {
  try {
    const { employeeId } = req.body;
    const employee = await User.findOne({
      _id: employeeId,
      businessId: req.user.businessId,
      isActive: true,
    });
    if (!employee) return res.status(404).json({ error: 'Team member not found.' });

    const task = await PackingTask.findOneAndUpdate(
      { orderId: req.params.id, businessId: req.user.businessId },
      {
        $set: {
          assignedTo: employee._id,
          assignedToName: employee.name,
          status: 'Assigned',
        },
      },
      { returnDocument: 'after' }
    );

    if (!task) {
      return res.status(404).json({ error: 'Confirm the order first to generate its packing task.' });
    }

    await ActivityLog.create({
      businessId: req.user.businessId,
      type: 'packing',
      message: `Packing task ${task.orderNumber} assigned to ${employee.name}.`,
      metadata: { taskId: task._id, employeeId: employee._id },
    });

    res.json({ task });
  } catch (err) {
    next(err);
  }
});

export default router;
