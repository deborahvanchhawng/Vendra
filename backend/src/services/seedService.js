import bcrypt from 'bcryptjs';
import { Business } from '../models/Business.js';
import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { PackingTask } from '../models/PackingTask.js';
import { Conversation } from '../models/Conversation.js';
import { ShoppingRecord } from '../models/ShoppingRecord.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { env } from '../config/env.js';

function svgCard(title, subtitle, c1, c2) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs>
    <rect width="400" height="400" rx="24" fill="url(#g)"/>
    <circle cx="320" cy="80" r="64" fill="rgba(255,255,255,0.12)"/>
    <circle cx="80" cy="330" r="90" fill="rgba(255,255,255,0.08)"/>
    <text x="32" y="210" font-family="system-ui,sans-serif" font-size="26" font-weight="700" fill="#ffffff">${title}</text>
    <text x="32" y="244" font-family="system-ui,sans-serif" font-size="16" fill="rgba(255,255,255,0.85)">${subtitle}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export async function seedSampleCatalogForBusiness(businessId, createdByUserId = null) {
  const products = await Product.insertMany([
    {
      businessId,
      name: 'Oversized Linen Shirt',
      description: 'Breathable 100% washed linen button-down, relaxed fit for everyday layering.',
      imageUrl: svgCard('Linen Shirt', 'Black · Ivory · Sage', '#312E81', '#4F46E5'),
      category: 'Shirts',
      sku: 'VND-SH-101',
      price: 1299,
      costPrice: 680,
      totalStock: 18,
      reservedStock: 2,
      soldStock: 24,
      lowStockThreshold: 5,
      colours: ['Black', 'Ivory', 'Sage'],
      sizes: ['S', 'M', 'L', 'XL'],
    },
    {
      businessId,
      name: 'Vintage Denim Trucker Jacket',
      description: 'Thrifted 90s heavyweight denim jacket with brass hardware.',
      imageUrl: svgCard('Denim Jacket', 'Charcoal · Indigo', '#0F172A', '#334155'),
      category: 'Outerwear',
      sku: 'VND-JK-102',
      price: 2499,
      costPrice: 1350,
      totalStock: 5,
      reservedStock: 1,
      soldStock: 14,
      lowStockThreshold: 5,
      colours: ['Black', 'Washed Indigo'],
      sizes: ['M', 'L'],
    },
    {
      businessId,
      name: 'Ribbed Knit Midi Dress',
      description: 'Soft stretch ribbed knit midi dress with flattering square neckline.',
      imageUrl: svgCard('Knit Dress', 'Espresso · Cream', '#7C2D12', '#C2410C'),
      category: 'Dresses',
      sku: 'VND-DR-103',
      price: 1899,
      costPrice: 950,
      totalStock: 12,
      reservedStock: 0,
      soldStock: 19,
      lowStockThreshold: 4,
      colours: ['Espresso', 'Cream', 'Black'],
      sizes: ['XS', 'S', 'M', 'L'],
    },
    {
      businessId,
      name: 'Canvas Everyday Tote Bag',
      description: 'Heavy 16oz organic cotton tote with inner zip pocket.',
      imageUrl: svgCard('Canvas Tote', 'Natural · Olive', '#065F46', '#10B981'),
      category: 'Accessories',
      sku: 'VND-BG-104',
      price: 699,
      costPrice: 310,
      totalStock: 25,
      reservedStock: 0,
      soldStock: 38,
      lowStockThreshold: 6,
      colours: ['Natural', 'Olive', 'Black'],
      sizes: ['One Size'],
    },
    {
      businessId,
      name: 'Pleated Wide-Leg Trousers',
      description: 'High-waist tailored trousers with clean drape.',
      imageUrl: svgCard('Wide Trousers', 'Charcoal · Sand', '#1E293B', '#475569'),
      category: 'Bottoms',
      sku: 'VND-TR-105',
      price: 1599,
      costPrice: 820,
      totalStock: 3,
      reservedStock: 0,
      soldStock: 11,
      lowStockThreshold: 5,
      colours: ['Charcoal', 'Sand'],
      sizes: ['S', 'M', 'L'],
    },
    {
      businessId,
      name: 'Artisan Cold Brew Bottle (300ml)',
      description: 'Slow-steeped 18-hour single-origin Arabica cold brew.',
      imageUrl: svgCard('Cold Brew', 'Original · Vanilla', '#451A03', '#92400E'),
      category: 'Cafe & Beverages',
      sku: 'VND-CF-106',
      price: 249,
      costPrice: 95,
      totalStock: 0,
      reservedStock: 0,
      soldStock: 62,
      lowStockThreshold: 8,
      colours: ['Original', 'Hazelnut'],
      sizes: ['300ml'],
    },
  ]);

  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  const [shirt, jacket, dress, tote, trousers] = products;

  const orders = await Order.insertMany([
    {
      businessId,
      orderNumber: 'VND-1041',
      sourceChannel: 'instagram_dm',
      customerName: 'Ananya Sharma',
      customerPhone: '+91 98201 44510',
      customerHandle: '@ananya.sharma',
      deliveryAddress: '42 Linking Road, Bandra West, Mumbai 400050',
      deliveryOption: 'Express Same-Day Delivery',
      deliveryFee: 99,
      items: [
        {
          productId: shirt._id,
          productName: shirt.name,
          imageUrl: shirt.imageUrl,
          colour: 'Black',
          size: 'M',
          quantity: 2,
          unitPrice: shirt.price,
          lineTotal: shirt.price * 2,
        },
      ],
      subtotal: shirt.price * 2,
      totalAmount: shirt.price * 2 + 99,
      paymentMethod: 'UPI',
      paymentStatus: 'Paid',
      paymentReference: 'UPI-40928172',
      orderStatus: 'Pending',
      deliveryStatus: 'Awaiting Confirmation',
      stockReserved: true,
      stockDeducted: false,
      createdAt: new Date(now - 2 * 60 * 60 * 1000),
    },
    {
      businessId,
      orderNumber: 'VND-1040',
      sourceChannel: 'facebook_dm',
      customerName: 'Rohan Mehta',
      customerPhone: '+91 98112 77320',
      customerHandle: 'rohan.mehta',
      deliveryAddress: '18 Indiranagar 100ft Rd, Bengaluru 560038',
      deliveryOption: 'Standard Local Delivery',
      deliveryFee: 49,
      items: [
        {
          productId: jacket._id,
          productName: jacket.name,
          imageUrl: jacket.imageUrl,
          colour: 'Black',
          size: 'L',
          quantity: 1,
          unitPrice: jacket.price,
          lineTotal: jacket.price,
        },
      ],
      subtotal: jacket.price,
      totalAmount: jacket.price + 49,
      paymentMethod: 'Cash on Delivery',
      paymentStatus: 'Cash on Delivery',
      orderStatus: 'Confirmed',
      deliveryStatus: 'Preparing Order',
      stockReserved: true,
      stockDeducted: true,
      confirmedAt: new Date(now - 5 * 60 * 60 * 1000),
      createdAt: new Date(now - 7 * 60 * 60 * 1000),
    },
    {
      businessId,
      orderNumber: 'VND-1039',
      sourceChannel: 'instagram_dm',
      customerName: 'Meera Nair',
      customerPhone: '+91 97450 22819',
      customerHandle: '@meera.nair',
      deliveryAddress: '7 Koregaon Park Lane 5, Pune 411001',
      deliveryOption: 'Standard Local Delivery',
      deliveryFee: 49,
      items: [
        {
          productId: dress._id,
          productName: dress.name,
          imageUrl: dress.imageUrl,
          colour: 'Espresso',
          size: 'S',
          quantity: 1,
          unitPrice: dress.price,
          lineTotal: dress.price,
        },
        {
          productId: tote._id,
          productName: tote.name,
          imageUrl: tote.imageUrl,
          colour: 'Natural',
          size: 'One Size',
          quantity: 1,
          unitPrice: tote.price,
          lineTotal: tote.price,
        },
      ],
      subtotal: dress.price + tote.price,
      totalAmount: dress.price + tote.price + 49,
      paymentMethod: 'Online Payment',
      paymentStatus: 'Paid',
      paymentReference: 'RZP-pay_9821039',
      orderStatus: 'Delivered',
      deliveryStatus: 'Delivered',
      stockReserved: true,
      stockDeducted: true,
      confirmedAt: new Date(now - 2 * dayMs),
      deliveredAt: new Date(now - 1 * dayMs),
      createdAt: new Date(now - 2 * dayMs),
    },
    {
      businessId,
      orderNumber: 'VND-1038',
      sourceChannel: 'ai_assistant',
      customerName: 'Kabir Verma',
      customerPhone: '+91 99001 66541',
      customerHandle: '@kabir.v',
      deliveryAddress: '109 Hauz Khas Village, New Delhi 110016',
      deliveryOption: 'Standard Local Delivery',
      deliveryFee: 49,
      items: [
        {
          productId: trousers._id,
          productName: trousers.name,
          imageUrl: trousers.imageUrl,
          colour: 'Charcoal',
          size: 'M',
          quantity: 2,
          unitPrice: trousers.price,
          lineTotal: trousers.price * 2,
        },
      ],
      subtotal: trousers.price * 2,
      totalAmount: trousers.price * 2 + 49,
      paymentMethod: 'UPI',
      paymentStatus: 'Paid',
      paymentReference: 'UPI-39811204',
      orderStatus: 'Delivered',
      deliveryStatus: 'Delivered',
      stockReserved: true,
      stockDeducted: true,
      confirmedAt: new Date(now - 4 * dayMs),
      deliveredAt: new Date(now - 3 * dayMs),
      createdAt: new Date(now - 4 * dayMs),
    },
    {
      businessId,
      orderNumber: 'VND-1037',
      sourceChannel: 'instagram_dm',
      customerName: 'Sanya Kapoor',
      customerPhone: '+91 98330 11882',
      customerHandle: '@sanya.k',
      deliveryAddress: '23 Jubilee Hills Rd 12, Hyderabad 500033',
      deliveryOption: 'In-Store Pickup',
      deliveryFee: 0,
      items: [
        {
          productId: shirt._id,
          productName: shirt.name,
          imageUrl: shirt.imageUrl,
          colour: 'Sage',
          size: 'S',
          quantity: 1,
          unitPrice: shirt.price,
          lineTotal: shirt.price,
        },
      ],
      subtotal: shirt.price,
      totalAmount: shirt.price,
      paymentMethod: 'UPI',
      paymentStatus: 'Paid',
      orderStatus: 'Shipped',
      deliveryStatus: 'Shipped',
      stockReserved: true,
      stockDeducted: true,
      confirmedAt: new Date(now - 1 * dayMs),
      createdAt: new Date(now - 1 * dayMs),
    },
  ]);

  const confirmedOrder = orders[1];
  await PackingTask.create({
    businessId,
    orderId: confirmedOrder._id,
    orderNumber: confirmedOrder.orderNumber,
    customerName: confirmedOrder.customerName,
    deliveryOption: confirmedOrder.deliveryOption,
    assignedTo: createdByUserId,
    assignedToName: 'Riya (Packing Staff)',
    instructions:
      'New order assigned (VND-1040). Please collect 1 Vintage Denim Trucker Jacket (Black, Size L), check the item, pack it properly and place it at the dispatch counter.',
    items: confirmedOrder.items.map((it) => ({
      productId: it.productId,
      productName: it.productName,
      colour: it.colour,
      size: it.size,
      quantity: it.quantity,
      collected: false,
    })),
    status: 'Assigned',
  });

  await Conversation.insertMany([
    {
      businessId,
      customerName: 'Ananya Sharma',
      customerHandle: '@ananya.sharma',
      channel: 'instagram',
      status: 'Order Placed',
      interestedProducts: [{ productId: shirt._id, productName: shirt.name }],
      draftOrder: {
        productId: shirt._id,
        productName: shirt.name,
        colour: 'Black',
        size: 'M',
        quantity: 2,
        customerName: 'Ananya Sharma',
        customerPhone: '+91 98201 44510',
        deliveryAddress: '42 Linking Road, Bandra West, Mumbai 400050',
        deliveryOption: 'Express Same-Day Delivery',
        paymentMethod: 'UPI',
        stage: 'placed',
      },
      lastMessageAt: new Date(now - 90 * 60 * 1000),
      messages: [
        {
          sender: 'customer',
          text: 'Hi! Do you have the Oversized Linen Shirt in Black size M? What is the price?',
          timestamp: new Date(now - 110 * 60 * 1000),
        },
        {
          sender: 'ai',
          text: 'Yes, **Oversized Linen Shirt** is **In Stock**! \n• Price: ₹1299\n• Colours: Black, Ivory, Sage\n• Sizes: S, M, L, XL\n\nWould you like to place an order for it?',
          timestamp: new Date(now - 109 * 60 * 1000),
          inventoryTrace: [
            {
              productId: shirt._id,
              productName: shirt.name,
              price: shirt.price,
              availableStock: shirt.availableStock,
              availability: shirt.availability,
              colours: shirt.colours,
              sizes: shirt.sizes,
            },
          ],
          actionTaken: 'checked_inventory',
        },
        {
          sender: 'customer',
          text: 'Yes please, 2 in Black size M! Order placed via UPI.',
          timestamp: new Date(now - 90 * 60 * 1000),
        },
        {
          sender: 'ai',
          text: 'Order **VND-1041** has been created and 2 units are reserved! Status: Pending manager confirmation.',
          timestamp: new Date(now - 89 * 60 * 1000),
          actionTaken: 'order_created:VND-1041',
        },
      ],
    },
    {
      businessId,
      customerName: 'Zoya Khan',
      customerHandle: '@zoya.k',
      channel: 'instagram',
      status: 'Ghosting Risk',
      interestedProducts: [{ productId: dress._id, productName: dress.name }],
      lastMessageAt: new Date(now - 6 * 60 * 60 * 1000),
      messages: [
        {
          sender: 'customer',
          text: 'Is the Ribbed Knit Midi Dress still available in S?',
          timestamp: new Date(now - 7 * 60 * 60 * 1000),
        },
        {
          sender: 'ai',
          text: 'Yes! **Ribbed Knit Midi Dress** is **In Stock** (12 units available) at ₹1899 in Espresso, Cream, and Black (sizes XS, S, M, L). Would you like me to reserve one for you?',
          timestamp: new Date(now - 6 * 60 * 60 * 1000),
          inventoryTrace: [
            {
              productId: dress._id,
              productName: dress.name,
              price: dress.price,
              availableStock: dress.availableStock,
              availability: dress.availability,
              colours: dress.colours,
              sizes: dress.sizes,
            },
          ],
          actionTaken: 'checked_inventory',
        },
      ],
    },
    {
      businessId,
      customerName: 'Dev Patel',
      customerHandle: 'dev.patel',
      channel: 'facebook',
      status: 'Active',
      interestedProducts: [{ productId: jacket._id, productName: jacket.name }],
      lastMessageAt: new Date(now - 25 * 60 * 1000),
      messages: [
        {
          sender: 'customer',
          text: 'Hey, do you deliver to Pune? Looking at the Vintage Denim Trucker Jacket.',
          timestamp: new Date(now - 26 * 60 * 1000),
        },
        {
          sender: 'ai',
          text: 'Yes, we offer Standard Local Delivery (₹49, 2-3 days) and Express Same-Day Delivery (₹99). **Vintage Denim Trucker Jacket** is currently **Low Stock** with 4 available at ₹2499 in Black & Washed Indigo (sizes M, L). Would you like to order?',
          timestamp: new Date(now - 25 * 60 * 1000),
          inventoryTrace: [
            {
              productId: jacket._id,
              productName: jacket.name,
              price: jacket.price,
              availableStock: jacket.availableStock,
              availability: jacket.availability,
              colours: jacket.colours,
              sizes: jacket.sizes,
            },
          ],
          actionTaken: 'checked_inventory',
        },
      ],
    },
  ]);

  await ShoppingRecord.insertMany([
    {
      businessId,
      purchaseDate: new Date(now - 5 * dayMs),
      supplierName: 'Surat Looms Wholesale',
      notes: 'Restocked linen shirts & wide-leg trousers for weekend drop.',
      items: [
        {
          productId: shirt._id,
          productName: shirt.name,
          category: shirt.category,
          quantity: 15,
          unitPurchasePrice: 680,
          totalCost: 10200,
          addedToInventory: true,
        },
        {
          productId: trousers._id,
          productName: trousers.name,
          category: trousers.category,
          quantity: 10,
          unitPurchasePrice: 820,
          totalCost: 8200,
          addedToInventory: true,
        },
      ],
      totalExpenditure: 18400,
      inventorySynced: true,
      syncedAt: new Date(now - 5 * dayMs),
      createdBy: createdByUserId,
    },
    {
      businessId,
      purchaseDate: new Date(now - 1 * dayMs),
      supplierName: 'Colaba Vintage Thrift Lot',
      notes: 'Curated thrift denim jackets and canvas totes.',
      items: [
        {
          productId: jacket._id,
          productName: jacket.name,
          category: jacket.category,
          quantity: 6,
          unitPurchasePrice: 1350,
          totalCost: 8100,
          addedToInventory: true,
        },
        {
          productId: tote._id,
          productName: tote.name,
          category: tote.category,
          quantity: 20,
          unitPurchasePrice: 310,
          totalCost: 6200,
          addedToInventory: true,
        },
      ],
      totalExpenditure: 14300,
      inventorySynced: true,
      syncedAt: new Date(now - 1 * dayMs),
      createdBy: createdByUserId,
    },
  ]);

  await ActivityLog.insertMany([
    {
      businessId,
      type: 'order',
      message: 'New Instagram DM order VND-1041 placed by Ananya Sharma (₹2,697). Stock reserved.',
      createdAt: new Date(now - 90 * 60 * 1000),
    },
    {
      businessId,
      type: 'alert',
      message: 'Low Stock alert: Pleated Wide-Leg Trousers has only 3 left.',
      createdAt: new Date(now - 3 * 60 * 60 * 1000),
    },
    {
      businessId,
      type: 'alert',
      message: 'Artisan Cold Brew Bottle (300ml) is Out of Stock.',
      createdAt: new Date(now - 4 * 60 * 60 * 1000),
    },
    {
      businessId,
      type: 'packing',
      message: 'Packing task for VND-1040 assigned to Riya (Packing Staff).',
      createdAt: new Date(now - 5 * 60 * 60 * 1000),
    },
  ]);
}

/**
 * The demo business ships with known credentials (owner@vendra.shop /
 * password123). Creating it on a production database would publish a working
 * manager login to anyone who reads the README, so it only runs outside
 * production unless SEED_DEMO=true is set on purpose.
 */
export function shouldSeedDemoData() {
  const flag = String(process.env.SEED_DEMO || env.seedDemoData || '')
    .trim()
    .toLowerCase();
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return env.nodeEnv !== 'production';
}

export async function seedDemoBusinessIfEmpty() {
  if (!shouldSeedDemoData()) {
    return null;
  }

  const existingUsers = await User.countDocuments();
  if (existingUsers > 0) return null;

  const business = await Business.create({
    name: 'Velvet & Vine Boutique',
    category: 'Thrift Shop',
    tagline: 'Curated vintage fashion, linen essentials & cold brew.',
    email: 'hello@velvetandvine.in',
    phone: '+91 98200 12345',
    address: '14 Chapel Road, Bandra West, Mumbai 400050',
    currency: 'INR',
    operatingModel: 'hybrid',
    socialIntegrations: {
      instagramConnected: true,
      instagramHandle: '@velvetandvine.in',
      instagramPageId: 'ig_90218471',
      facebookConnected: true,
      facebookPageName: 'Velvet & Vine Thrift Boutique',
      facebookPageId: 'fb_44102938',
      webhookVerifyToken: 'vendra_meta_verify_token',
      autoReplyEnabled: true,
    },
  });

  const passwordHash = await bcrypt.hash('password123', 10);

  await User.create({
    businessId: business._id,
    name: 'Aria Deshmukh',
    email: 'owner@vendra.shop',
    passwordHash,
    role: 'manager',
    phone: '+91 98200 12345',
  });

  const employee = await User.create({
    businessId: business._id,
    name: 'Riya (Packing Staff)',
    email: 'staff@vendra.shop',
    passwordHash,
    role: 'employee',
    phone: '+91 98200 54321',
  });

  await seedSampleCatalogForBusiness(business._id, employee._id);
}
