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
  model = 'gemini-2.5-flash',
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

  const systemInstruction = buildSystemInstruction({
    business,
    products: allProducts,
    conversation,
  });

  const response = await ai.models.generateContent({
    model,
    contents: customerText,
    config: {
      systemInstruction,
      tools: [{ functionDeclarations: [checkInventoryTool, requestOrderCreationTool] }],
      temperature: 0.3,
    },
  });

  if (response.functionCalls && response.functionCalls.length > 0) {
    const fc = response.functionCalls[0];

    if (fc.name === 'check_inventory') {
      const term = fc.args?.searchTerm || customerText;
      const { matchedProducts, allProducts: latestProducts } = await tools.searchInventory(term);
      const list = matchedProducts.length > 0 ? matchedProducts : latestProducts.slice(0, 4);
      const trace = buildInventoryTrace(list);

      const followUp = await ai.models.generateContent({
        model,
        contents: [
          { role: 'user', parts: [{ text: customerText }] },
          {
            role: 'user',
            parts: [
              {
                text: `Verified backend inventory result:\n${JSON.stringify(
                  trace,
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
        inventoryTrace: trace,
        actionTaken: 'checked_inventory',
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

        return {
          replyText: `Thank you, ${order.customerName}! Your order **${order.orderNumber}** has been placed and your items are reserved.\n\n• Total Amount: ${formatCurrency(order.totalAmount, currency)} (incl. ${order.deliveryOption})\n• Payment Method: ${order.paymentMethod} (${order.paymentStatus})\n• Status: Pending manager confirmation.\n\nOur team will confirm your order shortly and send updates right here!`,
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
  }

  return {
    replyText: response.text || 'Thanks for reaching out! How can I help you with our collection today?',
    inventoryTrace: buildInventoryTrace(allProducts.slice(0, 3)),
    actionTaken: 'gemini_reply',
  };
}
