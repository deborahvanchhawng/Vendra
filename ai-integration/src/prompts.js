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
        ).join(', ')}] | Sizes:[${(p.sizes || []).join(', ')}]`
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
3. If availableStock is 0, clearly state the item is Out of Stock and suggest in-stock items.
4. When a customer wants to buy, confirm product, colour/size, quantity, and total price, then naturally ask for: name, phone number, complete delivery address, preferred delivery option (${deliveryContext}), and payment method (${paymentMethods}).

LIVE INVENTORY SNAPSHOT:
${catalogContext || 'No products in inventory yet.'}

RECENT CHAT:
${(conversation?.messages || [])
  .slice(-8)
  .map((m) => `${String(m.sender).toUpperCase()}: ${m.text}`)
  .join('\n')}`;
}
