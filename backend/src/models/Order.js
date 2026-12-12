import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: { type: String, required: true },
    imageUrl: { type: String, default: '' },
    colour: { type: String, default: '' },
    size: { type: String, default: '' },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },
    orderNumber: { type: String, required: true, unique: true },
    conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', default: null },
    sourceChannel: {
      type: String,
      enum: ['instagram_dm', 'facebook_dm', 'ai_assistant', 'manual'],
      default: 'ai_assistant',
    },
    customerName: { type: String, required: true, trim: true },
    customerPhone: { type: String, required: true, trim: true },
    customerHandle: { type: String, trim: true, default: '' },
    deliveryAddress: { type: String, required: true, trim: true },
    deliveryOption: { type: String, default: 'Standard Local Delivery' },
    deliveryFee: { type: Number, default: 0, min: 0 },
    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ['UPI', 'Cash on Delivery', 'Online Payment'],
      default: 'UPI',
    },
    paymentStatus: {
      type: String,
      enum: ['Awaiting Payment', 'Payment Pending', 'Paid', 'Failed', 'Cash on Delivery'],
      default: 'Awaiting Payment',
    },
    paymentReference: { type: String, default: '' },
    paymentLinkId: { type: String, default: '' },
    paymentLinkUrl: { type: String, default: '' },
    paymentDetails: { type: mongoose.Schema.Types.Mixed, default: null },
    paidAt: { type: Date, default: null },
    orderStatus: {
      type: String,
      enum: ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'],
      default: 'Pending',
    },
    deliveryStatus: {
      type: String,
      enum: [
        'Awaiting Confirmation',
        'Preparing Order',
        'Ready for Dispatch',
        'Shipped',
        'Delivered',
      ],
      default: 'Awaiting Confirmation',
    },
    idempotencyKey: { type: String, default: null, trim: true },
    stockReserved: { type: Boolean, default: false },
    stockDeducted: { type: Boolean, default: false },
    stockReleased: { type: Boolean, default: false },
    // Indexes of items already deducted by a confirmation attempt. A confirm
    // that crashed mid-way resumes from here instead of deducting twice.
    deductedItemIndexes: { type: [Number], default: [] },
    cancellationReason: { type: String, default: '' },
    notes: { type: String, default: '' },
    expiresAt: { type: Date, default: () => new Date(Date.now() + 24 * 60 * 60 * 1000) },
    confirmedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    expiredAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
  },
  { timestamps: true }
);

orderSchema.index({ businessId: 1, createdAt: -1 });
// One order per AI request key. Orders without a key stay out of the index.
orderSchema.index(
  { businessId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const Order = mongoose.model('Order', orderSchema);
