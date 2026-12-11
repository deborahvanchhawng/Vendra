import mongoose from 'mongoose';

const deliveryOptionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    fee: { type: Number, default: 0, min: 0 },
    estimatedDays: { type: String, default: '2-3 days' },
    enabled: { type: Boolean, default: true },
  },
  { _id: false }
);

const businessSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Thrift Shop', 'Cafe', 'Boutique', 'Clothing Store', 'Other'],
      default: 'Boutique',
    },
    tagline: { type: String, default: 'Curated local goods, fast DM ordering.' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    currency: { type: String, enum: ['INR', 'USD'], default: 'INR' },
    operatingModel: {
      type: String,
      enum: ['in_built', 'independent_assistant', 'full_management', 'hybrid'],
      default: 'hybrid',
    },
    deliveryOptions: {
      type: [deliveryOptionSchema],
      default: [
        { name: 'Standard Local Delivery', fee: 49, estimatedDays: '2-3 days', enabled: true },
        { name: 'Express Same-Day Delivery', fee: 99, estimatedDays: 'Same day', enabled: true },
        { name: 'In-Store Pickup', fee: 0, estimatedDays: 'Ready in 2 hours', enabled: true },
      ],
    },
    paymentSettings: {
      upiEnabled: { type: Boolean, default: true },
      upiId: { type: String, default: 'store@okaxis' },
      codEnabled: { type: Boolean, default: true },
      onlinePaymentEnabled: { type: Boolean, default: true },
      razorpayKeyId: { type: String, default: '' },
      failedPaymentRule: {
        type: String,
        enum: ['auto_cancel', 'hold_pending'],
        default: 'auto_cancel',
      },
    },
    socialIntegrations: {
      instagramConnected: { type: Boolean, default: true },
      instagramHandle: { type: String, default: '' },
      instagramPageId: { type: String, default: '' },
      facebookConnected: { type: Boolean, default: false },
      facebookPageName: { type: String, default: '' },
      facebookPageId: { type: String, default: '' },
      webhookVerifyToken: { type: String, default: 'vendra_meta_verify_token' },
      autoReplyEnabled: { type: Boolean, default: true },
    },
    lowStockDefaultThreshold: { type: Number, default: 5, min: 1 },
  },
  { timestamps: true }
);

export const Business = mongoose.model('Business', businessSchema);
