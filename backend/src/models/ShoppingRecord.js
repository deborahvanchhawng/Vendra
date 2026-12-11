import mongoose from 'mongoose';

const shoppingItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
    productName: { type: String, required: true, trim: true },
    category: { type: String, default: 'Apparel' },
    quantity: { type: Number, required: true, min: 1 },
    unitPurchasePrice: { type: Number, required: true, min: 0 },
    totalCost: { type: Number, required: true, min: 0 },
    addedToInventory: { type: Boolean, default: false },
  },
  { _id: false }
);

const shoppingRecordSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },
    purchaseDate: { type: Date, required: true, default: Date.now },
    supplierName: { type: String, trim: true, default: 'Local Wholesale Market' },
    notes: { type: String, trim: true, default: '' },
    items: { type: [shoppingItemSchema], required: true },
    totalExpenditure: { type: Number, required: true, min: 0 },
    inventorySynced: { type: Boolean, default: false },
    syncedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

shoppingRecordSchema.index({ businessId: 1, purchaseDate: -1 });

export const ShoppingRecord = mongoose.model('ShoppingRecord', shoppingRecordSchema);
