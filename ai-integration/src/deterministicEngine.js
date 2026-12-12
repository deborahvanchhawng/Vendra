import { buildInventoryTrace, buildOrderIdempotencyKey, formatCurrency } from './prompts.js';

export async function runDeterministicEngine({
  business,
  conversation,
  customerText,
  tools,
}) {
  const currency = business?.currency || 'INR';
  const text = String(customerText || '').trim();
  const lower = text.toLowerCase();

  const draft = { ...(conversation.draftOrder || {}) };
  const interestedProducts = [...(conversation.interestedProducts || [])];
  let conversationStatus = conversation.status || 'Active';

  const { matchedProducts, allProducts } = await tools.searchInventory(text);

  const activeProduct =
    matchedProducts[0] ||
    (draft.productId ? allProducts.find((p) => String(p._id) === String(draft.productId)) : null);

  if (matchedProducts.length > 0) {
    for (const mp of matchedProducts.slice(0, 2)) {
      const exists = interestedProducts.some((ip) => String(ip.productId) === String(mp._id));
      if (!exists) {
        interestedProducts.push({ productId: mp._id, productName: mp.name });
      }
    }
  }

  const trace = buildInventoryTrace(
    matchedProducts.length > 0
      ? matchedProducts
      : activeProduct
        ? [activeProduct]
        : allProducts.slice(0, 4)
  );

  const qtyMatch = lower.match(
    /\b(\d+)\s*(?:pcs|pieces|qty|x|units|shirts?|jackets?|dresses?|bags?|coffees?|cups?)?\b/
  );
  const explicitQty = qtyMatch ? Number(qtyMatch[1]) : null;

  let requestedSize = '';
  let requestedColour = '';
  if (activeProduct) {
    for (const s of activeProduct.sizes || []) {
      if (new RegExp(`\\b${s.toLowerCase()}\\b`, 'i').test(lower)) {
        requestedSize = s;
        break;
      }
    }
    for (const c of activeProduct.colours || []) {
      if (lower.includes(c.toLowerCase())) {
        requestedColour = c;
        break;
      }
    }
  }

  const phoneMatch = text.match(/(?:\+?\d[\d\s-]{8,14}\d)/);
  const hasBuyIntent = /\b(buy|order|purchase|book|take it|want this|checkout|place an order|get this|i'll take|send it)\b/i.test(
    lower
  );
  const asksDelivery = /\b(deliver|delivery|shipping|ship|pickup)\b/i.test(lower);
  const asksPrice = /\b(price|cost|how much|rate|rs|inr|\$)\b/i.test(lower);
  const asksStock = /\b(available|stock|have|size|colour|color|left|still)\b/i.test(lower);
  const asksImage = /\b(image|photo|pic|picture|see it|look like|show me)\b/i.test(lower);

  const enabledDeliveries = (business?.deliveryOptions || []).filter((d) => d.enabled);
  const enabledPayments = [
    business?.paymentSettings?.upiEnabled ? 'UPI' : null,
    business?.paymentSettings?.codEnabled ? 'Cash on Delivery' : null,
    business?.paymentSettings?.onlinePaymentEnabled ? 'Online Payment' : null,
  ].filter(Boolean);

  if (activeProduct && (hasBuyIntent || matchedProducts.length > 0)) {
    draft.productId = activeProduct._id;
    draft.productName = activeProduct.name;
    if (requestedColour) draft.colour = requestedColour;
    if (requestedSize) draft.size = requestedSize;
    if (explicitQty && explicitQty > 0 && explicitQty < 100 && !phoneMatch) {
      draft.quantity = explicitQty;
    }
  }

  const wrap = (payload) => ({
    ...payload,
    conversationPatch: {
      status: conversationStatus,
      interestedProducts,
      draftOrder: draft,
    },
  });

  if (
    draft.stage === 'placed' &&
    typeof tools.verifyPayment === 'function' &&
    /\b(paid|payment|pay|upi|utr|ref|reference|link|done|verify|status)\b/i.test(lower)
  ) {
    const refMatch =
      text.match(/\bpay_[A-Za-z0-9]+\b/i) ||
      text.match(/\b(\d{10,18})\b/) ||
      text.match(/(?:utr|ref|reference|txn)\s*[:#-]?\s*([A-Za-z0-9]{6,24})/i);
    const utrReference = refMatch ? (refMatch[1] || refMatch[0]) : '';

    const payCheck = await tools.verifyPayment({ utrReference });
    if (payCheck?.found && payCheck.order) {
      const ord = payCheck.order;
      if (payCheck.verified) {
        return wrap({
          replyText: `Payment for order **${ord.orderNumber}** is **verified (Paid)**${
            ord.paymentReference ? ` (Ref: ${ord.paymentReference})` : ''
          }! Our manager will confirm and prepare your order shortly.`,
          inventoryTrace: trace,
          actionTaken: 'payment_verified',
        });
      }
      if (payCheck.pendingManagerCheck) {
        return wrap({
          replyText: `Thanks! I've recorded your payment reference **${ord.paymentReference}** for order **${ord.orderNumber}** as **Payment Pending**.\n\nOur store manager will verify the transaction in our account before confirming your order.`,
          inventoryTrace: trace,
          actionTaken: 'payment_ref_recorded_pending',
        });
      }
      const payGuide = ord.paymentLinkUrl
        ? `\n• Pay securely via Razorpay: ${ord.paymentLinkUrl}`
        : `\n• Pay via UPI to **${business?.paymentSettings?.upiId || 'store@okaxis'}** and reply with your 12-digit UTR / transaction ID.`;
      return wrap({
        replyText: `I checked our payment system for order **${ord.orderNumber}**, and your payment is currently **${ord.paymentStatus}** (not verified yet).${payGuide}\n\nOnce paid via the link (or once you share your UTR reference), let me know and I will check again!`,
        inventoryTrace: trace,
        actionTaken: 'payment_not_verified',
      });
    }
  }

  if (!hasBuyIntent && (draft.stage || 'browsing') === 'browsing') {
    if (asksDelivery && !activeProduct) {
      const delivText = enabledDeliveries
        .map((d) => `• ${d.name}: ${formatCurrency(d.fee, currency)} (${d.estimatedDays})`)
        .join('\n');
      return wrap({
        replyText: `Yes, we do offer delivery! Here are our options:\n${delivText}\n\nLet me know which item you'd like to check or order!`,
        inventoryTrace: trace,
        actionTaken: 'checked_delivery_options',
      });
    }

    if (activeProduct) {
      if (asksImage) {
        if (!activeProduct.imageUrl) {
          return wrap({
            replyText: `Sorry, the store owner hasn't uploaded a photo for **${activeProduct.name}** yet. It is priced at ${formatCurrency(
              activeProduct.price,
              currency
            )} (${activeProduct.availability}, ${activeProduct.availableStock} left).`,
            inventoryTrace: trace,
            actionTaken: 'no_product_image',
          });
        }
        return wrap({
          replyText: `Here is the photo of **${activeProduct.name}** — ${formatCurrency(
            activeProduct.price,
            currency
          )} (${activeProduct.availability}, ${activeProduct.availableStock} available). Let me know if you'd like to order it!`,
          imageUrl: activeProduct.imageUrl,
          inventoryTrace: trace,
          actionTaken: 'sent_product_image',
        });
      }

      const stockInfo =
        activeProduct.availableStock > 0
          ? `Yes, **${activeProduct.name}** is **${activeProduct.availability}** with **${activeProduct.availableStock}** unit(s) available right now!`
          : `Sorry, **${activeProduct.name}** is currently **Out of Stock** (0 available).`;

      const details = [
        `• Price: ${formatCurrency(activeProduct.price, currency)}`,
        activeProduct.colours?.length ? `• Colours: ${activeProduct.colours.join(', ')}` : null,
        activeProduct.sizes?.length ? `• Sizes: ${activeProduct.sizes.join(', ')}` : null,
      ]
        .filter(Boolean)
        .join('\n');

      let extraNote = '';
      if (requestedSize && activeProduct.sizes?.length && !activeProduct.sizes.includes(requestedSize)) {
        extraNote = `\nNote: Size ${requestedSize} is not listed; available sizes are ${activeProduct.sizes.join(', ')}.`;
      }
      if (requestedColour && activeProduct.colours?.length && !activeProduct.colours.includes(requestedColour)) {
        extraNote += `\nNote: ${requestedColour} isn't available; available colours are ${activeProduct.colours.join(', ')}.`;
      }

      if (activeProduct.availableStock === 0) {
        const alternatives = allProducts
          .filter((p) => p.availableStock > 0 && String(p._id) !== String(activeProduct._id))
          .slice(0, 2)
          .map((p) => `${p.name} (${formatCurrency(p.price, currency)})`)
          .join(' or ');
        return wrap({
          replyText: `${stockInfo}${alternatives ? `\n\nYou might like these in-stock options instead: ${alternatives}.` : ''}`,
          inventoryTrace: trace,
          actionTaken: 'checked_inventory_out_of_stock',
        });
      }

      const cta = `\n\nWould you like to place an order for it? Just let me know the quantity${
        activeProduct.sizes?.length ? ', size' : ''
      }${activeProduct.colours?.length ? ', and colour' : ''}!`;

      return wrap({
        replyText: `${stockInfo}\n${details}${extraNote}${cta}`,
        inventoryTrace: trace,
        actionTaken: asksPrice || asksStock ? 'checked_inventory' : 'product_info',
      });
    }

    if (allProducts.length === 0) {
      return wrap({
        replyText: `Welcome to ${business?.name || 'our store'}! Our catalog is currently being updated. Please check back shortly!`,
        inventoryTrace: [],
        actionTaken: 'empty_catalog',
      });
    }

    const preview = allProducts
      .filter((p) => p.availableStock > 0)
      .slice(0, 4)
      .map((p) => `• **${p.name}** — ${formatCurrency(p.price, currency)} (${p.availableStock} left)`)
      .join('\n');

    return wrap({
      replyText: `Hi ${conversation.customerName}! Welcome to **${business?.name || 'our store'}**. Here are some popular items currently in stock:\n${preview}\n\nAsk me about any item's price, sizes, colours, or tell me what you'd like to order!`,
      inventoryTrace: buildInventoryTrace(allProducts.slice(0, 4)),
      actionTaken: 'catalog_overview',
    });
  }

  if (!activeProduct) {
    const preview = allProducts
      .filter((p) => p.availableStock > 0)
      .slice(0, 3)
      .map((p) => `${p.name} (${formatCurrency(p.price, currency)})`)
      .join(', ');
    return wrap({
      replyText: `I'd love to help you place an order! Which product would you like? Currently available: ${preview}.`,
      inventoryTrace: trace,
      actionTaken: 'request_product_selection',
    });
  }

  const qty = draft.quantity || 1;
  if (activeProduct.availableStock <= 0) {
    draft.stage = 'browsing';
    return wrap({
      replyText: `Sorry! **${activeProduct.name}** just went **Out of Stock** (0 available). Would you like to check another item?`,
      inventoryTrace: trace,
      actionTaken: 'out_of_stock_blocked',
    });
  }
  if (qty > activeProduct.availableStock) {
    return wrap({
      replyText: `We currently only have **${activeProduct.availableStock}** unit(s) of **${activeProduct.name}** available. Would you like to order ${activeProduct.availableStock} instead?`,
      inventoryTrace: trace,
      actionTaken: 'insufficient_stock_blocked',
    });
  }

  conversationStatus = 'Collecting Order Details';

  if (phoneMatch) {
    draft.customerPhone = phoneMatch[0].trim();
    const beforePhone = text.slice(0, phoneMatch.index).replace(/[,:-]+$/, '').trim();
    if (beforePhone && beforePhone.length >= 2 && beforePhone.length <= 50 && !draft.customerName) {
      draft.customerName = beforePhone.replace(/^(my name is|i am|name:?)\s+/i, '').trim();
    }
  } else if (draft.stage === 'collecting_contact' && !draft.customerName && text.length >= 2 && text.length <= 50) {
    draft.customerName = text.replace(/^(my name is|i am|name:?)\s+/i, '').trim();
  }

  if (draft.stage === 'collecting_address' && !phoneMatch && text.length >= 6) {
    draft.deliveryAddress = text.replace(/^(address:?|deliver to)\s+/i, '').trim();
  } else {
    const addrHint = text.match(/(?:address\s*:?\s*)(.+)/i);
    if (addrHint) draft.deliveryAddress = addrHint[1].trim();
  }

  for (const opt of enabledDeliveries) {
    const firstWord = opt.name.toLowerCase().split(' ')[0];
    if (lower.includes(opt.name.toLowerCase()) || lower.includes(firstWord)) {
      draft.deliveryOption = opt.name;
      break;
    }
  }

  if (/\b(upi|gpay|phonepe|paytm)\b/i.test(lower) && enabledPayments.includes('UPI')) {
    draft.paymentMethod = 'UPI';
  } else if (/\b(cod|cash on delivery|cash)\b/i.test(lower) && enabledPayments.includes('Cash on Delivery')) {
    draft.paymentMethod = 'Cash on Delivery';
  } else if (/\b(online|card|razorpay|netbanking)\b/i.test(lower) && enabledPayments.includes('Online Payment')) {
    draft.paymentMethod = 'Online Payment';
  }

  if (!draft.colour && activeProduct.colours?.length === 1) {
    draft.colour = activeProduct.colours[0];
  }
  if (!draft.size && activeProduct.sizes?.length === 1) {
    draft.size = activeProduct.sizes[0];
  }

  if (!draft.customerName || !draft.customerPhone) {
    draft.stage = 'collecting_contact';
    const subtotal = activeProduct.price * qty;
    const variant = [draft.colour, draft.size ? `Size ${draft.size}` : ''].filter(Boolean).join(', ');
    return wrap({
      replyText: `Great choice! I've checked our live stock — **${qty}x ${activeProduct.name}**${
        variant ? ` (${variant})` : ''
      } is available at **${formatCurrency(subtotal, currency)}**.\n\nTo get started, please share your **full name** and **phone number**.`,
      inventoryTrace: trace,
      actionTaken: 'collecting_contact',
    });
  }

  if (!draft.deliveryAddress) {
    draft.stage = 'collecting_address';
    return wrap({
      replyText: `Thanks, ${draft.customerName}! Please share your **complete delivery address** (street, landmark, city & pincode).`,
      inventoryTrace: trace,
      actionTaken: 'collecting_address',
    });
  }

  if (!draft.deliveryOption && enabledDeliveries.length > 0) {
    draft.stage = 'collecting_delivery';
    const opts = enabledDeliveries
      .map((d) => `• **${d.name}** — ${formatCurrency(d.fee, currency)} (${d.estimatedDays})`)
      .join('\n');
    return wrap({
      replyText: `Got your address! Which delivery option would you prefer?\n${opts}`,
      inventoryTrace: trace,
      actionTaken: 'collecting_delivery',
    });
  }

  if (!draft.paymentMethod) {
    draft.stage = 'collecting_payment';
    const payOpts = enabledPayments.map((p) => `• **${p}**`).join('\n');
    return wrap({
      replyText: `Almost done! How would you like to pay?\n${payOpts}`,
      inventoryTrace: trace,
      actionTaken: 'collecting_payment',
    });
  }

  // Request order creation through the Backend Tool API (AI never writes DB directly)
  try {
    const order = await tools.createOrder({
      items: [
        {
          productId: activeProduct._id,
          quantity: qty,
          colour: draft.colour || activeProduct.colours?.[0] || '',
          size: draft.size || activeProduct.sizes?.[0] || '',
        },
      ],
      customerName: draft.customerName,
      customerPhone: draft.customerPhone,
      customerHandle: conversation.customerHandle || '',
      deliveryAddress: draft.deliveryAddress,
      deliveryOption:
        draft.deliveryOption || enabledDeliveries[0]?.name || 'Standard Local Delivery',
      paymentMethod: draft.paymentMethod,
      sourceChannel:
        conversation.channel === 'instagram'
          ? 'instagram_dm'
          : conversation.channel === 'facebook'
            ? 'facebook_dm'
            : 'ai_assistant',
      conversationId: conversation._id,
      idempotencyKey: buildOrderIdempotencyKey(conversation),
    });

    conversationStatus = 'Order Placed';
    draft.stage = 'placed';

    const paymentNote =
      order.paymentLinkUrl
        ? `Complete your payment securely via Razorpay: ${order.paymentLinkUrl}\n(Or if paying directly to UPI **${business?.paymentSettings?.upiId || 'store@okaxis'}**, share your 12-digit UTR reference ID so our manager can verify it.)`
        : order.paymentMethod === 'UPI'
          ? `Please complete UPI payment to **${business?.paymentSettings?.upiId || 'store@okaxis'}** and share your 12-digit UTR reference ID.`
          : order.paymentMethod === 'Online Payment'
            ? 'Our payment link (Razorpay) will be sent once generated by the store.'
            : 'You can pay in cash when your order arrives.';

    return wrap({
      replyText: `Awesome, ${order.customerName}! Your order **${order.orderNumber}** is placed and we've reserved **${qty}x ${activeProduct.name}** for you.\n\n• Subtotal: ${formatCurrency(order.subtotal, currency)}\n• Delivery (${order.deliveryOption}): ${formatCurrency(order.deliveryFee, currency)}\n• **Total: ${formatCurrency(order.totalAmount, currency)}**\n• Payment: ${order.paymentMethod} (${order.paymentStatus})\n\n${paymentNote}\n\nNote: Your order is currently **Pending manager confirmation**. We'll update you right here once confirmed!`,
      inventoryTrace: trace,
      actionTaken: `order_created:${order.orderNumber}`,
      createdOrder: order,
    });
  } catch (err) {
    return wrap({
      replyText: `Unable to place the order right now: ${err.message}`,
      inventoryTrace: trace,
      actionTaken: 'order_failed',
    });
  }
}
