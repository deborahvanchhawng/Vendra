import {
  buildInventoryTrace,
  buildOrderIdempotencyKey,
  buildSystemInstruction,
  formatCurrency,
} from './prompts.js';

// Loaded on first use so the service boots without the Gemini package installed.
let genaiModulePromise = null;
async function loadGenai() {
  if (!genaiModulePromise) {
    genaiModulePromise = import('@google/genai').catch((err) => {
      genaiModulePromise = null;
      throw new Error(
        `@google/genai is not installed (${err.message}). Install it in ai-integration, or leave GEMINI_API_KEY empty to use the deterministic engine.`
      );
    });
  }
  return genaiModulePromise;
}

export async function runGeminiEngine({
  apiKey,
  model = 'gemini-3.5-flash-lite',
  business,
  conversation,
  customerText,
  allProducts,
  tools,
}) {
  const { GoogleGenAI, Type } = await loadGenai();
  const ai = new GoogleGenAI({ apiKey });
  const currency = business?.currency || 'INR';

  const checkInventoryTool = {
    name: 'check_inventory',
    description:
      'Check live backend database inventory for products, prices, colours, sizes, and available stock.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        searchTerm: { type: Type.STRING, description: 'Product name, category, or keyword' },
      },
    },
  };

  const requestOrderCreationTool = {
    name: 'request_order_creation',
    description:
      'Request the backend API to reserve stock and create a Pending customer order after collecting all delivery and payment details.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        productId: { type: Type.STRING },
        quantity: { type: Type.INTEGER },
        colour: { type: Type.STRING },
        size: { type: Type.STRING },
        customerName: { type: Type.STRING },
        customerPhone: { type: Type.STRING },
        deliveryAddress: { type: Type.STRING },
        deliveryOption: { type: Type.STRING },
        paymentMethod: {
          type: Type.STRING,
          description: 'One of: UPI, Cash on Delivery, Online Payment',
        },
      },
      required: [
        'productId',
        'quantity',
        'customerName',
        'customerPhone',
        'deliveryAddress',
        'paymentMethod',
      ],
    },
  };

  const checkPaymentStatusTool = {
    name: 'check_payment_status',
    description:
      'Verify the real backend/Razorpay payment status for the customer order, retrieve its Razorpay paymentLinkUrl, or record a submitted UPI transaction/UTR reference as Payment Pending for manager check.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        orderNumber: { type: Type.STRING, description: 'Optional order number like VND-123456' },
        utrReference: {
          type: Type.STRING,
          description: 'Optional UPI UTR / transaction reference ID shared by the customer',
        },
      },
    },
  };

  const getProductImageTool = {
    name: 'get_product_image',
    description:
      'Retrieve and attach the real product photo uploaded by the store owner when a customer asks to see a picture or photo of a product.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        searchTerm: { type: Type.STRING, description: 'Product name or keyword' },
      },
      required: ['searchTerm'],
    },
  };

  const systemInstruction = buildSystemInstruction({
    business,
    products: allProducts,
    conversation,
  });

  const toolDeclarations = [checkInventoryTool, requestOrderCreationTool, getProductImageTool];
  if (typeof tools.verifyPayment === 'function') {
    toolDeclarations.push(checkPaymentStatusTool);
  }

  const response = await ai.models.generateContent({
    model,
    contents: customerText,
    config: {
      systemInstruction,
      tools: [{ functionDeclarations: toolDeclarations }],
      temperature: 0.3,
    },
  });

  if (response.functionCalls && response.functionCalls.length > 0) {
    const fc = response.functionCalls[0];

    if (fc.name === 'get_product_image') {
      const term = fc.args?.searchTerm || customerText;
      const { matchedProducts, allProducts: latestProducts } = await tools.searchInventory(term);
      const target = matchedProducts[0] || latestProducts[0] || null;

      if (!target) {
        return {
          replyText: `I couldn't find a matching product in our catalog for "${term}". Let me know which item you'd like to see!`,
          inventoryTrace: buildInventoryTrace(latestProducts.slice(0, 3)),
          actionTaken: 'no_product_image',
        };
      }

      const trace = buildInventoryTrace([target]);
      if (!target.imageUrl) {
        return {
          replyText: `Sorry, the store owner hasn't uploaded a photo for **${target.name}** yet. It is priced at ${formatCurrency(
            target.price,
            currency
          )} (${target.availability}, ${target.availableStock} left).`,
          inventoryTrace: trace,
          actionTaken: 'no_product_image',
        };
      }

      return {
        replyText: `Here is the photo of **${target.name}** — ${formatCurrency(
          target.price,
          currency
        )} (${target.availability}, ${target.availableStock} available). Let me know if you'd like to order it!`,
        imageUrl: target.imageUrl,
        inventoryTrace: trace,
        actionTaken: 'sent_product_image',
      };
    }

    if (fc.name === 'check_inventory') {
      const term = fc.args?.searchTerm || customerText;
      const { matchedProducts, allProducts: latestProducts } = await tools.searchInventory(term);
      const list = matchedProducts.length > 0 ? matchedProducts : latestProducts.slice(0, 4);
      const trace = buildInventoryTrace(list);
      const wantsImage = /\b(image|photo|pic|picture|look like|show me)\b/i.test(customerText);
      const attachedImageUrl = wantsImage && list[0]?.imageUrl ? list[0].imageUrl : '';

      const safeTraceForPrompt = trace.map(({ imageUrl: _img, ...rest }) => ({
        ...rest,
        hasPhoto: Boolean(_img),
      }));

      const followUp = await ai.models.generateContent({
        model,
        contents: [
          { role: 'user', parts: [{ text: customerText }] },
          {
            role: 'user',
            parts: [
              {
                text: `Verified backend inventory result:\n${JSON.stringify(
                  safeTraceForPrompt,
                  null,
                  2
                )}\nReply naturally and accurately using only this data.`,
              },
            ],
          },
        ],
        config: { systemInstruction, temperature: 0.3 },
      });

      return {
        replyText: followUp.text || 'Here is what we currently have available in stock.',
        imageUrl: attachedImageUrl,
        inventoryTrace: trace,
        actionTaken: attachedImageUrl ? 'sent_product_image' : 'checked_inventory',
      };
    }

    if (fc.name === 'request_order_creation') {
      try {
        const args = fc.args || {};
        const order = await tools.createOrder({
          items: [
            {
              productId: args.productId,
              quantity: Number(args.quantity) || 1,
              colour: args.colour || '',
              size: args.size || '',
            },
          ],
          customerName: args.customerName,
          customerPhone: args.customerPhone,
          customerHandle: conversation.customerHandle || '',
          deliveryAddress: args.deliveryAddress,
          deliveryOption: args.deliveryOption,
          paymentMethod: args.paymentMethod,
          sourceChannel:
            conversation.channel === 'instagram'
              ? 'instagram_dm'
              : conversation.channel === 'facebook'
                ? 'facebook_dm'
                : 'ai_assistant',
          conversationId: conversation._id,
          idempotencyKey: buildOrderIdempotencyKey(conversation),
        });

        const paymentLine = order.paymentLinkUrl
          ? `\n• Pay Securely via Razorpay: ${order.paymentLinkUrl}`
          : '';

        return {
          replyText: `Thank you, ${order.customerName}! Your order **${order.orderNumber}** has been placed and your items are reserved.\n\n• Total Amount: ${formatCurrency(order.totalAmount, currency)} (incl. ${order.deliveryOption})\n• Payment Method: ${order.paymentMethod} (${order.paymentStatus})${paymentLine}\n• Status: Pending manager confirmation.\n\nOnce you complete payment, let me know and I will verify it automatically!`,
          inventoryTrace: buildInventoryTrace(
            allProducts.filter((p) => String(p._id) === String(args.productId))
          ),
          actionTaken: `order_created:${order.orderNumber}`,
          createdOrder: order,
          conversationPatch: {
            status: 'Order Placed',
            draftOrder: { ...(conversation.draftOrder || {}), stage: 'placed' },
          },
        };
      } catch (err) {
        return {
          replyText: `I couldn't place that order yet: ${err.message}`,
          inventoryTrace: buildInventoryTrace(allProducts.slice(0, 3)),
          actionTaken: 'order_rejected_by_backend',
        };
      }
    }

    if (fc.name === 'check_payment_status' && typeof tools.verifyPayment === 'function') {
      const args = fc.args || {};
      const paymentResult = await tools.verifyPayment({
        orderNumber: args.orderNumber || '',
        utrReference: args.utrReference || '',
      });

      const followUp = await ai.models.generateContent({
        model,
        contents: [
          { role: 'user', parts: [{ text: customerText }] },
          {
            role: 'user',
            parts: [
              {
                text: `Verified backend/Razorpay payment status result:\n${JSON.stringify(
                  paymentResult,
                  null,
                  2
                )}\nRemember: NEVER claim payment is confirmed unless paymentStatus === "Paid". If paymentStatus is not "Paid", tell the customer payment is not verified yet, share paymentLinkUrl if present, or ask for a valid 12-digit UPI UTR reference.`,
              },
            ],
          },
        ],
        config: { systemInstruction, temperature: 0.2 },
      });

      return {
        replyText:
          followUp.text ||
          (paymentResult.verified
            ? `Payment for order ${paymentResult.order?.orderNumber} is verified (Paid)!`
            : `Payment for order ${paymentResult.order?.orderNumber || ''} is currently ${
                paymentResult.order?.paymentStatus || 'Awaiting Payment'
              } and not verified yet.`),
        inventoryTrace: buildInventoryTrace(allProducts.slice(0, 3)),
        actionTaken: paymentResult.verified ? 'payment_verified' : 'payment_not_verified',
      };
    }
  }

  return {
    replyText: response.text || 'Thanks for reaching out! How can I help you with our collection today?',
    inventoryTrace: buildInventoryTrace(allProducts.slice(0, 3)),
    actionTaken: 'gemini_reply',
  };
}
