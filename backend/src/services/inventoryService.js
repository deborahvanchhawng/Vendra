import { Product, computeAvailability } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { PackingTask } from '../models/PackingTask.js';
import { ShoppingRecord } from '../models/ShoppingRecord.js';
import { Business } from '../models/Business.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { AppError } from '../middleware/errorHandler.js';

async function syncProductAvailability(productDoc, businessId) {
  if (!productDoc) return null;
  const availableStock = Math.max(0, productDoc.totalStock - productDoc.reservedStock);
  const availability = computeAvailability(availableStock, productDoc.lowStockThreshold);

  if (productDoc.availableStock !== availableStock || productDoc.availability !== availability) {
    productDoc.availableStock = availableStock;
    productDoc.availability = availability;
    await Product.updateOne(
      { _id: productDoc._id },
      { $set: { availableStock, availability } }
    );
  }

  if (availability === 'Out of Stock') {
    await ActivityLog.create({
      businessId,
      type: 'alert',
      message: `${productDoc.name} is now Out of Stock.`,
      metadata: { productId: productDoc._id, availableStock },
    });
  } else if (availability === 'Low Stock') {
    await ActivityLog.create({
      businessId,
      type: 'alert',
      message: `Low Stock alert: ${productDoc.name} has only ${availableStock} left.`,
      metadata: { productId: productDoc._id, availableStock },
    });
  }

  return productDoc;
}

/**
 * Atomically checks and reserves stock for all order items.
 * Prevents overselling during concurrent requests and rolls back on partial failure.
 */
export async function reserveStockForItems(businessId, rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new AppError('Order must include at least one item.', 400);
  }

  // Merge duplicate productIds when validating total requested quantity per product
  const qtyByProduct = new Map();
  for (const item of rawItems) {
    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      throw new AppError('Item quantity must be a positive integer.', 400);
    }
    const key = String(item.productId);
    qtyByProduct.set(key, (qtyByProduct.get(key) || 0) + qty);
  }

  const reservedEntries = [];
  const resolvedProductMap = new Map();

  try {
    for (const [productId, totalQty] of qtyByProduct.entries()) {
      const updated = await Product.findOneAndUpdate(
        {
          _id: productId,
          businessId,
          isActive: true,
          availableStock: { $gte: totalQty },
        },
        {
          $inc: { reservedStock: totalQty, availableStock: -totalQty },
        },
        { new: true }
      );

      if (!updated) {
        const existing = await Product.findOne({ _id: productId, businessId });
        if (!existing) {
          throw new AppError('Requested product not found in inventory.', 404);
        }
        throw new AppError(
          `Insufficient stock for "${existing.name}". Only ${existing.availableStock} available.`,
          409
        );
      }

      await syncProductAvailability(updated, businessId);
      reservedEntries.push({ productId, quantity: totalQty });
      resolvedProductMap.set(productId, updated);
    }
  } catch (err) {
    // Compensating rollback for any items already reserved in this batch
    for (const entry of reservedEntries) {
      const rolledBack = await Product.findOneAndUpdate(
        { _id: entry.productId, businessId, reservedStock: { $gte: entry.quantity } },
        { $inc: { reservedStock: -entry.quantity, availableStock: entry.quantity } },
        { new: true }
      );
      if (rolledBack) {
        await syncProductAvailability(rolledBack, businessId);
      }
    }
    throw err;
  }

  return rawItems.map((item) => {
    const product = resolvedProductMap.get(String(item.productId));
    const quantity = Number(item.quantity);
    const unitPrice = product.price;
    return {
      productId: product._id,
      productName: product.name,
      imageUrl: product.imageUrl || '',
      colour: item.colour || product.colours?.[0] || '',
      size: item.size || product.sizes?.[0] || '',
      quantity,
      unitPrice,
      lineTotal: unitPrice * quantity,
    };
  });
}

export function buildPackingInstructions(order) {
  const itemText = order.items
    .map((it) => {
      const details = [it.colour, it.size ? `Size ${it.size}` : ''].filter(Boolean).join(', ');
      return `${it.quantity} ${it.productName}${details ? ` (${details})` : ''}`;
    })
    .join(', ');
  return `New order assigned (${order.orderNumber}). Please collect ${itemText}, check the item, pack it properly and place it at the dispatch counter.`;
}

/**
 * Confirms a pending order, atomically deducting reserved stock into soldStock once,
 * and creates an employee packing task.
 */
export async function confirmOrderAndDeductStock(businessId, orderId, managerName = 'Manager') {
  const order = await Order.findOneAndUpdate(
    {
      _id: orderId,
      businessId,
      orderStatus: 'Pending',
      stockDeducted: false,
    },
    {
      $set: {
        orderStatus: 'Confirmed',
        deliveryStatus: 'Preparing Order',
        stockDeducted: true,
        confirmedAt: new Date(),
      },
    },
    { new: true }
  );

  if (!order) {
    const existing = await Order.findOne({ _id: orderId, businessId });
    if (!existing) throw new AppError('Order not found.', 404);
    if (existing.orderStatus === 'Cancelled') {
      throw new AppError('Cancelled orders cannot be confirmed.', 400);
    }
    if (existing.stockDeducted) {
      throw new AppError('Order is already confirmed and stock was already deducted.', 409);
    }
    throw new AppError(`Cannot confirm order in status "${existing.orderStatus}".`, 400);
  }

  const appliedItems = [];
  for (const item of order.items) {
    const updateQuery = order.stockReserved
      ? {
          _id: item.productId,
          businessId,
          totalStock: { $gte: item.quantity },
          reservedStock: { $gte: item.quantity },
        }
      : {
          _id: item.productId,
          businessId,
          totalStock: { $gte: item.quantity },
          availableStock: { $gte: item.quantity },
        };

    const incOps = order.stockReserved
      ? { totalStock: -item.quantity, reservedStock: -item.quantity, soldStock: item.quantity }
      : { totalStock: -item.quantity, availableStock: -item.quantity, soldStock: item.quantity };

    const updatedProduct = await Product.findOneAndUpdate(updateQuery, { $inc: incOps }, { new: true });

    if (!updatedProduct) {
      // Never keep an order confirmed when its stock was not deducted.
      // Undo the items already applied in this order, then put the order back to Pending.
      for (const done of appliedItems) {
        const reverseOps = order.stockReserved
          ? { totalStock: done.quantity, reservedStock: done.quantity, soldStock: -done.quantity }
          : { totalStock: done.quantity, availableStock: done.quantity, soldStock: -done.quantity };
        const reversed = await Product.findOneAndUpdate(
          { _id: done.productId, businessId },
          { $inc: reverseOps },
          { new: true }
        );
        if (reversed) {
          if (reversed.soldStock < 0) {
            reversed.soldStock = 0;
            await Product.updateOne({ _id: reversed._id }, { $set: { soldStock: 0 } });
          }
          await syncProductAvailability(reversed, businessId);
        }
      }

      await Order.updateOne(
        { _id: order._id, businessId },
        {
          $set: {
            orderStatus: 'Pending',
            deliveryStatus: 'Awaiting Confirmation',
            stockDeducted: false,
            confirmedAt: null,
          },
        }
      );

      await ActivityLog.create({
        businessId,
        type: 'alert',
        message: `Order ${order.orderNumber} could not be confirmed: stock for "${item.productName}" was not available to deduct. The order is back to Pending.`,
        metadata: { orderId: order._id, productId: item.productId },
      });

      throw new AppError(
        `Stock could not be deducted for "${item.productName}". The order was returned to Pending.`,
        409
      );
    }

    appliedItems.push(item);
    await syncProductAvailability(updatedProduct, businessId);
  }

  const instructions = buildPackingInstructions(order);
  const packingTask = await PackingTask.findOneAndUpdate(
    { orderId: order._id },
    {
      $setOnInsert: {
        businessId,
        orderId: order._id,
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        deliveryOption: order.deliveryOption,
        instructions,
        items: order.items.map((it) => ({
          productId: it.productId,
          productName: it.productName,
          colour: it.colour,
          size: it.size,
          quantity: it.quantity,
          collected: false,
        })),
        status: 'Unassigned',
      },
    },
    { upsert: true, new: true }
  );

  await ActivityLog.create({
    businessId,
    type: 'order',
    message: `Order ${order.orderNumber} confirmed by ${managerName}. Packing task generated.`,
    metadata: { orderId: order._id, packingTaskId: packingTask._id },
  });

  return { order, packingTask };
}

/**
 * Cancels an order and releases reserved stock (or restores deducted stock if already confirmed).
 * Guarded against duplicate releases.
 */
export async function cancelOrderAndReleaseStock(
  businessId,
  orderId,
  reason = 'Cancelled by manager'
) {
  const order = await Order.findOneAndUpdate(
    {
      _id: orderId,
      businessId,
      orderStatus: { $nin: ['Cancelled', 'Delivered'] },
      stockReleased: false,
    },
    {
      $set: {
        orderStatus: 'Cancelled',
        stockReleased: true,
        cancellationReason: reason,
        cancelledAt: new Date(),
      },
    },
    { new: true }
  );

  if (!order) {
    const existing = await Order.findOne({ _id: orderId, businessId });
    if (!existing) throw new AppError('Order not found.', 404);
    if (existing.orderStatus === 'Cancelled') {
      throw new AppError('Order is already cancelled.', 409);
    }
    if (existing.orderStatus === 'Delivered') {
      throw new AppError('Delivered orders cannot be cancelled.', 400);
    }
    throw new AppError('Unable to cancel order.', 400);
  }

  for (const item of order.items) {
    if (order.stockDeducted) {
      const updated = await Product.findOneAndUpdate(
        { _id: item.productId, businessId },
        {
          $inc: {
            totalStock: item.quantity,
            availableStock: item.quantity,
            soldStock: -item.quantity,
          },
        },
        { new: true }
      );
      if (updated) {
        if (updated.soldStock < 0) {
          updated.soldStock = 0;
          await Product.updateOne({ _id: updated._id }, { $set: { soldStock: 0 } });
        }
        await syncProductAvailability(updated, businessId);
      }
    } else if (order.stockReserved) {
      const updated = await Product.findOneAndUpdate(
        { _id: item.productId, businessId, reservedStock: { $gte: item.quantity } },
        {
          $inc: {
            reservedStock: -item.quantity,
            availableStock: item.quantity,
          },
        },
        { new: true }
      );
      if (updated) {
        await syncProductAvailability(updated, businessId);
      }
    }
  }

  await PackingTask.deleteOne({ orderId: order._id, businessId });

  await ActivityLog.create({
    businessId,
    type: 'inventory',
    message: `Order ${order.orderNumber} cancelled (${reason}). Stock restored to inventory.`,
    metadata: { orderId: order._id },
  });

  return order;
}

/**
 * Applies business failed-payment rule when a payment fails.
 */
export async function handlePaymentFailure(businessId, orderId, reason = 'Payment failed') {
  const business = await Business.findById(businessId);
  const rule = business?.paymentSettings?.failedPaymentRule || 'auto_cancel';

  const order = await Order.findOneAndUpdate(
    { _id: orderId, businessId, orderStatus: { $ne: 'Cancelled' } },
    { $set: { paymentStatus: 'Failed' } },
    { new: true }
  );
  if (!order) throw new AppError('Order not found.', 404);

  if (rule === 'auto_cancel' && !order.stockDeducted) {
    return cancelOrderAndReleaseStock(businessId, orderId, reason);
  }

  await ActivityLog.create({
    businessId,
    type: 'payment',
    message: `Payment failed for ${order.orderNumber}. Order held in Pending per store policy.`,
    metadata: { orderId: order._id },
  });

  return order;
}

/**
 * Cancels pending orders whose reservation expired and returns the stock.
 * Safe to run often: each order is released at most once.
 */
export async function releaseExpiredOrders({ now = new Date(), limit = 100 } = {}) {
  const expired = await Order.find({
    orderStatus: 'Pending',
    stockReleased: false,
    expiresAt: { $lte: now },
  })
    .select('_id businessId')
    .limit(limit)
    .lean();

  const released = [];
  for (const stale of expired) {
    try {
      await cancelOrderAndReleaseStock(
        stale.businessId,
        stale._id,
        'Reservation expired (order was not confirmed in time)'
      );
      await Order.updateOne({ _id: stale._id }, { $set: { expiredAt: now } });
      released.push(stale._id);
    } catch (err) {
      // Another worker may have released it between the query and the update.
      if (!['Order is already cancelled.', 'Order not found.'].includes(err.message)) {
        console.error('[Expiry] Failed to release expired order', String(stale._id), err.message);
      }
    }
  }

  return released;
}

export function startReservationExpirySweeper(intervalMs = 5 * 60 * 1000) {
  const timer = setInterval(() => {
    releaseExpiredOrders().catch((err) => {
      console.error('[Expiry] Sweep failed:', err.message);
    });
  }, intervalMs);
  // Do not keep the process alive just for this timer.
  if (typeof timer.unref === 'function') timer.unref();
  return timer;
}

/**
 * Syncs a shopping/restocking record into live Product inventory atomically.
 */
export async function syncShoppingRecordToInventory(businessId, recordId) {
  const record = await ShoppingRecord.findOneAndUpdate(
    { _id: recordId, businessId, inventorySynced: false },
    { $set: { inventorySynced: true, syncedAt: new Date() } },
    { new: true }
  );

  if (!record) {
    const existing = await ShoppingRecord.findOne({ _id: recordId, businessId });
    if (!existing) throw new AppError('Shopping record not found.', 404);
    throw new AppError('This shopping record has already been synced to inventory.', 409);
  }

  const updatedItems = [];
  for (const item of record.items) {
    let product = null;
    if (item.productId) {
      product = await Product.findOneAndUpdate(
        { _id: item.productId, businessId },
        {
          $inc: { totalStock: item.quantity, availableStock: item.quantity },
          $set: { costPrice: item.unitPurchasePrice },
        },
        { new: true }
      );
    }

    if (!product) {
      product = await Product.findOneAndUpdate(
        {
          businessId,
          name: { $regex: `^${item.productName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
        },
        {
          $inc: { totalStock: item.quantity, availableStock: item.quantity },
          $set: { costPrice: item.unitPurchasePrice },
        },
        { new: true }
      );
    }

    if (!product) {
      product = await Product.create({
        businessId,
        name: item.productName,
        category: item.category || 'Apparel',
        price: Math.round(item.unitPurchasePrice * 1.6),
        costPrice: item.unitPurchasePrice,
        totalStock: item.quantity,
        reservedStock: 0,
        availableStock: item.quantity,
        soldStock: 0,
      });
    } else {
      await syncProductAvailability(product, businessId);
    }

    updatedItems.push({
      ...item.toObject(),
      productId: product._id,
      addedToInventory: true,
    });
  }

  record.items = updatedItems;
  await record.save();

  await ActivityLog.create({
    businessId,
    type: 'shopping',
    message: `Restocked ${record.items.length} item(s) from shopping trip (${record.supplierName}).`,
    metadata: { shoppingRecordId: record._id, totalExpenditure: record.totalExpenditure },
  });

  return record;
}
