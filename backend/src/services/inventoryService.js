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

  // `$inc` updates never touch availability, so the document returned by
  // findOneAndUpdate still carries the value stored before this mutation. That
  // makes it the previous state, which is what we need to log a real transition
  // instead of alerting on every single mutation.
  const previousAvailability = productDoc.availability;

  if (productDoc.availableStock !== availableStock || previousAvailability !== availability) {
    productDoc.availableStock = availableStock;
    productDoc.availability = availability;
    await Product.updateOne(
      { _id: productDoc._id },
      { $set: { availableStock, availability } }
    );
  }

  if (previousAvailability && previousAvailability !== availability) {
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
        { returnDocument: 'after' }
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
        { returnDocument: 'after' }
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
 *
 * The order is flipped to Confirmed only AFTER its stock is deducted, so a
 * failure (or a crash) can never leave an order reading Confirmed with stock
 * still on the shelf. Per-item progress is persisted, so a retry resumes from
 * where it stopped instead of deducting the same item twice.
 */
export async function confirmOrderAndDeductStock(businessId, orderId, managerName = 'Manager') {
  const order = await Order.findOne({ _id: orderId, businessId });

  if (!order) throw new AppError('Order not found.', 404);
  if (order.orderStatus === 'Cancelled') {
    throw new AppError('Cancelled orders cannot be confirmed.', 400);
  }
  if (order.stockDeducted) {
    throw new AppError('Order is already confirmed and stock was already deducted.', 409);
  }
  if (order.orderStatus !== 'Pending') {
    throw new AppError(`Cannot confirm order in status "${order.orderStatus}".`, 400);
  }

  // Items an earlier attempt already deducted before it failed or crashed.
  const alreadyDeducted = new Set((order.deductedItemIndexes || []).map(Number));
  const appliedItems = [];

  const undoApplied = async () => {
    for (const done of appliedItems) {
      const reverseOps = order.stockReserved
        ? { totalStock: done.quantity, reservedStock: done.quantity, soldStock: -done.quantity }
        : { totalStock: done.quantity, availableStock: done.quantity, soldStock: -done.quantity };

      const reversed = await Product.findOneAndUpdate(
        { _id: done.productId, businessId },
        { $inc: reverseOps },
        { returnDocument: 'after' }
      );

      if (reversed) {
        if (reversed.soldStock < 0) {
          reversed.soldStock = 0;
          await Product.updateOne({ _id: reversed._id }, { $set: { soldStock: 0 } });
        }
        await syncProductAvailability(reversed, businessId);
      }
    }

    // Clear the resume markers: nothing is deducted any more.
    await Order.updateOne({ _id: order._id, businessId }, { $set: { deductedItemIndexes: [] } });
  };

  for (let index = 0; index < order.items.length; index += 1) {
    if (alreadyDeducted.has(index)) continue;

    const item = order.items[index];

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

    const updatedProduct = await Product.findOneAndUpdate(updateQuery, { $inc: incOps }, { returnDocument: 'after' });

    if (!updatedProduct) {
      await undoApplied();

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

    // Persist progress before moving on so a crash here is resumable.
    await Order.updateOne(
      { _id: order._id, businessId },
      { $addToSet: { deductedItemIndexes: index } }
    );

    appliedItems.push({ productId: item.productId, quantity: item.quantity });
    await syncProductAvailability(updatedProduct, businessId);
  }

  // Commit last. Only one caller can flip a Pending order, so a concurrent
  // confirm loses here and undoes its own deduction instead of double-counting.
  const confirmed = await Order.findOneAndUpdate(
    {
      _id: order._id,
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
    { returnDocument: 'after' }
  );

  if (!confirmed) {
    await undoApplied();

    const existing = await Order.findOne({ _id: order._id, businessId });
    if (existing?.stockDeducted) {
      const existingTask = await PackingTask.findOne({ orderId: order._id, businessId });
      return { order: existing, packingTask: existingTask };
    }
    throw new AppError('Unable to confirm this order.', 409);
  }

  const instructions = buildPackingInstructions(confirmed);
  const packingTask = await PackingTask.findOneAndUpdate(
    { orderId: confirmed._id },
    {
      $setOnInsert: {
        businessId,
        orderId: confirmed._id,
        orderNumber: confirmed.orderNumber,
        customerName: confirmed.customerName,
        deliveryOption: confirmed.deliveryOption,
        instructions,
        items: confirmed.items.map((it) => ({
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
    { upsert: true, returnDocument: 'after' }
  );

  await ActivityLog.create({
    businessId,
    type: 'order',
    message: `Order ${confirmed.orderNumber} confirmed by ${managerName}. Packing task generated.`,
    metadata: { orderId: confirmed._id, packingTaskId: packingTask._id },
  });

  return { order: confirmed, packingTask };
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
    { returnDocument: 'after' }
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

  // An order can be cancelled while a confirmation attempt had already deducted
  // some of its items, so restore item by item instead of trusting stockDeducted.
  const deductedIndexes = new Set((order.deductedItemIndexes || []).map(Number));

  for (let index = 0; index < order.items.length; index += 1) {
    const item = order.items[index];
    const wasDeducted = order.stockDeducted || deductedIndexes.has(index);

    if (wasDeducted) {
      const updated = await Product.findOneAndUpdate(
        { _id: item.productId, businessId },
        {
          $inc: {
            totalStock: item.quantity,
            availableStock: item.quantity,
            soldStock: -item.quantity,
          },
        },
        { returnDocument: 'after' }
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
        { returnDocument: 'after' }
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
    { returnDocument: 'after' }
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
    { returnDocument: 'after' }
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
        { returnDocument: 'after' }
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
        { returnDocument: 'after' }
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
