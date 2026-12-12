import mongoose from 'mongoose';

const inventoryTraceSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    productName: String,
    price: Number,
    availableStock: Number,
    availability: String,
    colours: [String],
    sizes: [String],
    imageUrl: String,
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    sender: { type: String, enum: ['customer', 'ai', 'manager'], required: true },
    text: { type: String, required: true },
    imageUrl: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now },
    inventoryTrace: { type: [inventoryTraceSchema], default: [] },
    actionTaken: { type: String, default: '' },
  },
  { _id: false }
);

const conversationSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },
    customerName: { type: String, required: true, trim: true },
    customerHandle: { type: String, trim: true, default: '' },
    channel: {
      type: String,
      enum: ['instagram', 'facebook', 'web_simulator'],
      default: 'instagram',
    },
    status: {
      type: String,
      enum: [
        'Active',
        'Awaiting Customer',
        'Collecting Order Details',
        'Order Placed',
        'Ghosting Risk',
        'Resolved',
      ],
      default: 'Active',
    },
    aiPaused: { type: Boolean, default: false },
    interestedProducts: [
      {
        productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
        productName: String,
      },
    ],
    draftOrder: {
      productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
      productName: { type: String, default: '' },
      colour: { type: String, default: '' },
      size: { type: String, default: '' },
      quantity: { type: Number, default: 1 },
      customerName: { type: String, default: '' },
      customerPhone: { type: String, default: '' },
      deliveryAddress: { type: String, default: '' },
      deliveryOption: { type: String, default: '' },
      paymentMethod: { type: String, default: '' },
      stage: {
        type: String,
        enum: ['browsing', 'confirming_item', 'collecting_contact', 'collecting_address', 'collecting_delivery', 'collecting_payment', 'ready_to_place', 'placed'],
        default: 'browsing',
      },
    },
    lastMessageAt: { type: Date, default: Date.now },
    messages: { type: [messageSchema], default: [] },
  },
  { timestamps: true }
);

conversationSchema.index({ businessId: 1, lastMessageAt: -1 });

export const Conversation = mongoose.model('Conversation', conversationSchema);
