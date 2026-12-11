import mongoose from 'mongoose';

export function computeAvailability(availableStock, lowStockThreshold = 5) {
  if (availableStock <= 0) return 'Out of Stock';
  if (availableStock <= lowStockThreshold) return 'Low Stock';
  return 'In Stock';
}

const productSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    imageUrl: { type: String, default: '' },
    category: { type: String, required: true, trim: true, default: 'Apparel' },
    sku: { type: String, trim: true, default: '' },
    price: { type: Number, required: true, min: 0 },
    costPrice: { type: Number, default: 0, min: 0 },
    totalStock: { type: Number, required: true, min: 0, default: 0 },
    reservedStock: { type: Number, required: true, min: 0, default: 0 },
    availableStock: { type: Number, required: true, min: 0, default: 0 },
    soldStock: { type: Number, required: true, min: 0, default: 0 },
    lowStockThreshold: { type: Number, default: 5, min: 0 },
    availability: {
      type: String,
      enum: ['In Stock', 'Low Stock', 'Out of Stock'],
      default: 'In Stock',
    },
    colours: { type: [String], default: [] },
    sizes: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

productSchema.pre('validate', function (next) {
  this.totalStock = Math.max(0, Number(this.totalStock) || 0);
  this.reservedStock = Math.max(0, Number(this.reservedStock) || 0);
  this.soldStock = Math.max(0, Number(this.soldStock) || 0);
  if (this.reservedStock > this.totalStock) {
    this.reservedStock = this.totalStock;
  }
  this.availableStock = Math.max(0, this.totalStock - this.reservedStock);
  this.availability = computeAvailability(this.availableStock, this.lowStockThreshold);
  next();
});

productSchema.index({ businessId: 1, name: 'text', category: 'text', description: 'text' });

export const Product = mongoose.model('Product', productSchema);
