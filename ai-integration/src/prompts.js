export function formatCurrency(amount, currency = 'INR') {
  return currency === 'USD' ? `$${amount}` : `₹${amount}`;
}

/**
 * One key per conversation turn, so a retried request cannot place the order twice.
 */
export function buildOrderIdempotencyKey(conversation) {
  if (!conversation?._id) return null;
  const turn = Array.isArray(conversation.messages) ? conversation.messages.length : 0;
  return `conv:${conversation._id}:${turn}`;
}

export function buildInventoryTrace(products = []) {
  return products.map((p) => ({
    productId: p._id,
    productName: p.name,
    price: p.price,
    availableStock: p.availableStock,
    availability: p.availability,
    colours: p.colours || [],
    sizes: p.sizes || [],
    imageUrl: p.imageUrl || '',
  }));
}

export function buildSystemInstruction({ business, products, conversation }) {
  const currency = business?.currency || 'INR';

  const catalogContext = (products || [])
    .map(
      (p) =>
        `- ID:${p._id} | ${p.name} | Category:${p.category} | Price:${formatCurrency(
          p.price,
          currency
        )} | Available:${p.availableStock} (${p.availability}) | Colours:[${(
          p.colours || []
        ).join(', ')}] | Sizes:[${(p.sizes || []).join(', ')}] | Photo:${
          p.imageUrl ? 'Available' : 'None'
        }`
    )
    .join('\n');

  const deliveryContext = (business?.deliveryOptions || [])
    .filter((d) => d.enabled)
    .map((d) => `${d.name} (${formatCurrency(d.fee, currency)}, ${d.estimatedDays})`)
    .join('; ');

  const paymentMethods = [
    business?.paymentSettings?.upiEnabled
      ? `UPI (${business.paymentSettings.upiId || 'Store UPI'})`
      : null,
    business?.paymentSettings?.codEnabled ? 'Cash on Delivery' : null,
    business?.paymentSettings?.onlinePaymentEnabled ? 'Online Payment (Razorpay/Card)' : null,
  ]
    .filter(Boolean)
    .join(', ');

  return `You are Vendra AI, a friendly, natural human-like virtual sales assistant for "${business?.name || 'Local Store'}" (${business?.category || 'Retail'}).
STRICT RULES:
1. NEVER invent or guess product prices, stock quantities, colours, sizes, or availability. Always call check_inventory or rely strictly on the verified live catalog below.
2. NEVER confirm an order yourself, deduct permanent stock, or claim payment is Paid. Only call request_order_creation when you have all required customer details, and tell the customer the order is saved as Pending manager confirmation.
3. STRICT PAYMENT SECURITY: NEVER take the customer's word ("payment done", "I paid", "sent") as proof of payment! Whenever a customer says they paid, shares a UPI/UTR reference, or asks how to pay, you MUST call check_payment_status.
   - Only say payment is verified/received if check_payment_status returns paymentStatus === "Paid".
   - If paymentStatus is "Awaiting Payment" or "Payment Pending", clearly state payment is NOT verified yet, share the Razorpay paymentLinkUrl (if present), or ask for their 12-digit UPI UTR / transaction ID so the store manager can verify it.
4. If availableStock is 0, clearly state the item is Out of Stock and suggest in-stock items.
5. When a customer wants to buy, confirm product, colour/size, quantity, and total price, then naturally ask for: name, phone number, complete delivery address, preferred delivery option (${deliveryContext}), and payment method (${paymentMethods}).
6. PRODUCT PHOTOS: If the customer asks to see a photo, picture, or image of a product, call get_product_image for that product. Only share a product photo if Photo:Available in inventory; NEVER invent or guess an image URL. If Photo:None, clearly tell the customer no photo has been uploaded for that product yet.

LIVE INVENTORY SNAPSHOT:
${catalogContext || 'No products in inventory yet.'}

RECENT CHAT:
${(conversation?.messages || [])
  .slice(-8)
  .map((m) => `${String(m.sender).toUpperCase()}: ${m.text}`)
  .join('\n')}`;
}
