import mongoose from 'mongoose';

const packingItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: { type: String, required: true },
    colour: { type: String, default: '' },
    size: { type: String, default: '' },
    quantity: { type: Number, required: true, min: 1 },
    collected: { type: Boolean, default: false },
  },
  { _id: false }
);

const packingTaskSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    orderNumber: { type: String, required: true },
    customerName: { type: String, default: '' },
    deliveryOption: { type: String, default: '' },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    assignedToName: { type: String, default: '' },
    instructions: { type: String, required: true },
    items: { type: [packingItemSchema], default: [] },
    packingCompleted: { type: Boolean, default: false },
    readyAtDispatch: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['Unassigned', 'Assigned', 'Collecting', 'Packed', 'Ready for Dispatch'],
      default: 'Unassigned',
    },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const PackingTask = mongoose.model('PackingTask', packingTaskSchema);
