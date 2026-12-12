import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { PackingTask } from '../models/PackingTask.js';
import { Order } from '../models/Order.js';
import { ActivityLog } from '../models/ActivityLog.js';

const router = express.Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const filter = { businessId: req.user.businessId };
    if (req.user.role === 'employee') {
      filter.$or = [{ assignedTo: req.user.id }, { assignedTo: null }];
    }

    const tasks = await PackingTask.find(filter).sort({ createdAt: -1 });
    res.json({ tasks });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const task = await PackingTask.findOne({
      _id: req.params.id,
      businessId: req.user.businessId,
    });
    if (!task) return res.status(404).json({ error: 'Packing task not found.' });

    // An employee may only work on their own task or one nobody has claimed yet.
    if (
      req.user.role === 'employee' &&
      task.assignedTo &&
      String(task.assignedTo) !== String(req.user.id)
    ) {
      return res.status(403).json({
        error: 'This packing task is assigned to another team member.',
      });
    }

    const { toggleItemIndex, packingCompleted, readyAtDispatch, claimTask } = req.body;

    if (claimTask && !task.assignedTo) {
      task.assignedTo = req.user.id;
      task.assignedToName = req.user.name;
      if (task.status === 'Unassigned') task.status = 'Assigned';
    }

    if (typeof toggleItemIndex === 'number' && task.items[toggleItemIndex]) {
      task.items[toggleItemIndex].collected = !task.items[toggleItemIndex].collected;
      const allCollected = task.items.every((it) => it.collected);
      const anyCollected = task.items.some((it) => it.collected);
      if (allCollected && task.packingCompleted) {
        task.status = task.readyAtDispatch ? 'Ready for Dispatch' : 'Packed';
      } else if (anyCollected) {
        task.status = 'Collecting';
      }
    }

    if (packingCompleted !== undefined) {
      task.packingCompleted = Boolean(packingCompleted);
      if (task.packingCompleted) {
        task.items.forEach((it) => {
          it.collected = true;
        });
        task.status = task.readyAtDispatch ? 'Ready for Dispatch' : 'Packed';
      }
    }

    if (readyAtDispatch !== undefined) {
      task.readyAtDispatch = Boolean(readyAtDispatch);
      if (task.readyAtDispatch) {
        task.packingCompleted = true;
        task.items.forEach((it) => {
          it.collected = true;
        });
        task.status = 'Ready for Dispatch';
        task.completedAt = new Date();

        await Order.updateOne(
          { _id: task.orderId, businessId: req.user.businessId, orderStatus: { $in: ['Confirmed', 'Processing'] } },
          { $set: { orderStatus: 'Processing', deliveryStatus: 'Ready for Dispatch' } }
        );

        await ActivityLog.create({
          businessId: req.user.businessId,
          type: 'packing',
          message: `${req.user.name} placed order ${task.orderNumber} at the dispatch counter (Ready for Dispatch).`,
          metadata: { taskId: task._id, orderId: task.orderId },
        });
      }
    }

    await task.save();
    res.json({ task });
  } catch (err) {
    next(err);
  }
});

export default router;
