import { Business } from '../models/Business.js';
import { Order } from '../models/Order.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { AppError } from '../middleware/errorHandler.js';
import { reserveStockForItems } from './inventoryService.js';
import {
  createRazorpayPaymentLink,
  fetchRazorpayPaymentLinkStatus,
  isRazorpayConfigured,
} from './razorpayService.js';

export async function generateOrderNumber() {
  const randomPart = Math.floor(1000 + Math.random() * 9000);
  const timePart = String(Date.now()).slice(-4);
  return `VND-${timePart}${randomPart}`;
}

export async function createOrderRecord({
  businessId,
  items,
  customerName,
  customerPhone,
  customerHandle = '',
  deliveryAddress,
  deliveryOption = 'Standard Local Delivery',
  paymentMethod = 'UPI',
  sourceChannel = 'manual',
  conversationId = null,
  notes = '',
  idempotencyKey = null,
}) {
  if (!customerName || !customerPhone || !deliveryAddress) {
    throw new AppError('Customer name, phone number, and delivery address are required.', 400);
  }

  // A repeated request from the AI returns the first order instead of reserving stock twice.
  const normalizedKey = typeof idempotencyKey === 'string' ? idempotencyKey.trim().slice(0, 200) : '';
  if (normalizedKey) {
    const existingOrder = await Order.findOne({ businessId, idempotencyKey: normalizedKey });
    if (existingOrder) return existingOrder;
  }

  const business = await Business.findById(businessId);
  if (!business) {
    throw new AppError('Business not found.', 404);
  }

  // Validate payment method against store configuration
  if (paymentMethod === 'Cash on Delivery' && !business.paymentSettings?.codEnabled) {
    throw new AppError('Cash on Delivery is not enabled for this store.', 400);
  }
  if (paymentMethod === 'UPI' && !business.paymentSettings?.upiEnabled) {
    throw new AppError('UPI payment is not enabled for this store.', 400);
  }
  if (paymentMethod === 'Online Payment' && !business.paymentSettings?.onlinePaymentEnabled) {
    throw new AppError('Online payment is not enabled for this store.', 400);
  }

  // Determine delivery fee from business settings
  const matchedDelivery = business.deliveryOptions?.find(
    (opt) => opt.enabled && opt.name.toLowerCase() === String(deliveryOption).toLowerCase()
  );
  const resolvedDeliveryOption = matchedDelivery
    ? matchedDelivery.name
    : business.deliveryOptions?.find((o) => o.enabled)?.name || 'Standard Local Delivery';
  const deliveryFee = matchedDelivery ? Number(matchedDelivery.fee) || 0 : 0;

  // Atomically verify and reserve stock for all requested items
  const resolvedItems = await reserveStockForItems(businessId, items);

  const subtotal = resolvedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const totalAmount = subtotal + deliveryFee;

  const paymentStatus =
    paymentMethod === 'Cash on Delivery' ? 'Cash on Delivery' : 'Awaiting Payment';

  const orderNumber = await generateOrderNumber();

  try {
    const order = await Order.create({
      businessId,
      orderNumber,
      conversationId,
      sourceChannel,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerHandle: customerHandle.trim(),
      deliveryAddress: deliveryAddress.trim(),
      deliveryOption: resolvedDeliveryOption,
      deliveryFee,
      items: resolvedItems,
      subtotal,
      totalAmount,
      paymentMethod,
      paymentStatus,
      orderStatus: 'Pending',
      deliveryStatus: 'Awaiting Confirmation',
      idempotencyKey: normalizedKey || null,
      stockReserved: true,
      stockDeducted: false,
      stockReleased: false,
      notes,
    });

    await ActivityLog.create({
      businessId,
      type: 'order',
      message: `New order ${order.orderNumber} placed by ${order.customerName} (${resolvedItems.length} item(s), total ₹${totalAmount}). Stock reserved.`,
      metadata: { orderId: order._id, sourceChannel },
    });

    if (paymentMethod === 'Online Payment' || paymentMethod === 'UPI') {
      const linkInfo = await createRazorpayPaymentLink(order, business);
      if (linkInfo?.paymentLinkUrl) {
        order.paymentLinkId = linkInfo.paymentLinkId;
        order.paymentLinkUrl = linkInfo.paymentLinkUrl;
        await order.save();
      }
    }

    return order;
  } catch (err) {
    // If order creation itself fails after reservation, release the stock
    const { Product, computeAvailability } = await import('../models/Product.js');
    for (const item of resolvedItems) {
      const restored = await Product.findOneAndUpdate(
        { _id: item.productId, businessId, reservedStock: { $gte: item.quantity } },
        { $inc: { reservedStock: -item.quantity, availableStock: item.quantity } },
        { returnDocument: 'after' }
      );
      if (restored) {
        const availability = computeAvailability(restored.availableStock, restored.lowStockThreshold);
        await Product.updateOne({ _id: restored._id }, { $set: { availability } });
      }
    }

    // Two identical requests raced past the check above. Stock is already released.
    if (err?.code === 11000 && normalizedKey) {
      const existingOrder = await Order.findOne({ businessId, idempotencyKey: normalizedKey });
      if (existingOrder) return existingOrder;
    }

    throw err;
  }
}

/**
 * Verifies an order's real payment status against DB and Razorpay Payment Link API.
 * Never marks an order Paid from unverified customer text; optionally records a submitted
 * UPI UTR reference as 'Payment Pending' for manager verification.
 */
export async function verifyOrderPaymentFromBackend({
  businessId,
  orderId = null,
  orderNumber = '',
  conversationId = null,
  utrReference = '',
  createLinkIfMissing = false,
}) {
  let order = null;
  if (orderId) {
    order = await Order.findOne({ _id: orderId, businessId });
  } else if (orderNumber) {
    order = await Order.findOne({
      businessId,
      orderNumber: String(orderNumber).trim().toUpperCase(),
    });
  } else if (conversationId) {
    order = await Order.findOne({ businessId, conversationId }).sort({ createdAt: -1 });
  }

  if (!order) {
    return { found: false, verified: false, message: 'No matching order found.' };
  }

  if (order.paymentStatus === 'Paid') {
    return { found: true, verified: true, order };
  }

  // Check live Razorpay Payment Link status if linked
  if (order.paymentLinkId && isRazorpayConfigured()) {
    const rzpStatus = await fetchRazorpayPaymentLinkStatus(order.paymentLinkId);
    if (rzpStatus?.status === 'paid') {
      order.paymentStatus = 'Paid';
      order.paymentReference = rzpStatus.paymentId || order.paymentLinkId;
      order.paidAt = order.paidAt || new Date();
      order.paymentDetails = {
        gateway: 'razorpay',
        paymentId: rzpStatus.paymentId || order.paymentLinkId,
        method: rzpStatus.method || order.paymentMethod,
        amountPaid: rzpStatus.amountPaid || order.totalAmount,
      };
      await order.save();

      await ActivityLog.create({
        businessId,
        type: 'payment',
        message: `Payment verified via Razorpay for ${order.orderNumber} (${order.paymentReference}).`,
        metadata: { orderId: order._id },
      });

      return { found: true, verified: true, order };
    }
  }

  if (
    createLinkIfMissing &&
    !order.paymentLinkUrl &&
    (order.paymentMethod === 'Online Payment' || order.paymentMethod === 'UPI') &&
    isRazorpayConfigured()
  ) {
    const business = await Business.findById(businessId);
    const linkInfo = await createRazorpayPaymentLink(order, business);
    if (linkInfo?.paymentLinkUrl) {
      order.paymentLinkId = linkInfo.paymentLinkId;
      order.paymentLinkUrl = linkInfo.paymentLinkUrl;
      await order.save();
    }
  }

  // If customer provided a UPI transaction/UTR reference, record it as Payment Pending for manager check
  const cleanedRef = String(utrReference || '').trim();
  if (cleanedRef && cleanedRef.length >= 6) {
    order.paymentReference = cleanedRef;
    if (order.paymentStatus === 'Awaiting Payment') {
      order.paymentStatus = 'Payment Pending';
    }
    await order.save();

    await ActivityLog.create({
      businessId,
      type: 'payment',
      message: `Customer submitted payment reference "${cleanedRef}" for ${order.orderNumber}. Marked Payment Pending for manager verification.`,
      metadata: { orderId: order._id },
    });

    return { found: true, verified: false, pendingManagerCheck: true, order };
  }

  return { found: true, verified: false, pendingManagerCheck: false, order };
}

