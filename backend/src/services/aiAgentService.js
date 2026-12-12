import { env } from '../config/env.js';
import { Business } from '../models/Business.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { createOrderRecord, verifyOrderPaymentFromBackend } from './orderService.js';
import { searchLiveInventory } from '../routes/internalAi.js';
import { generateAgentResponse } from '../../../ai-integration/src/agent.js';

async function callRemoteAiService({ business, conversation, customerText }) {
  const resp = await fetch(`${env.aiServiceUrl}/respond`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ business, conversation, customerText }),
  });
  if (!resp.ok) {
    const errBody = await resp.json().catch(() => ({}));
    throw new Error(errBody.error || `AI service returned ${resp.status}`);
  }
  return resp.json();
}

export async function processCustomerMessage({ businessId, conversation, customerText }) {
  const business = await Business.findById(businessId).lean();

  conversation.messages.push({
    sender: 'customer',
    text: customerText,
    timestamp: new Date(),
  });
  conversation.lastMessageAt = new Date();

  if (conversation.aiPaused) {
    await conversation.save();
    return { conversation, aiReplied: false, createdOrder: null };
  }

  let result = null;
  if (env.aiServiceUrl) {
    try {
      result = await callRemoteAiService({
        business,
        conversation: conversation.toObject(),
        customerText,
      });
    } catch (err) {
      console.warn('[AI Bridge] Remote AI service unreachable, using local ai-integration module:', err.message);
    }
  }

  if (!result) {
    result = await generateAgentResponse({
      business,
      conversation: conversation.toObject(),
      customerText,
      geminiApiKey: env.geminiApiKey,
      geminiModel: env.geminiModel,
      tools: {
        searchInventory: (queryText) => searchLiveInventory(businessId, queryText),
        createOrder: (orderPayload) => createOrderRecord({ ...orderPayload, businessId }),
        verifyPayment: (paymentQuery) =>
          verifyOrderPaymentFromBackend({
            businessId,
            conversationId: conversation._id,
            createLinkIfMissing: true,
            // Only these two fields come from the model. businessId, conversationId
            // and createLinkIfMissing above are trusted and cannot be overridden.
            orderNumber: paymentQuery?.orderNumber ?? '',
            utrReference: paymentQuery?.utrReference ?? '',
          }),
      },
    });
  }

  if (result.conversationPatch) {
    if (result.conversationPatch.status) {
      conversation.status = result.conversationPatch.status;
    }
    if (Array.isArray(result.conversationPatch.interestedProducts)) {
      conversation.interestedProducts = result.conversationPatch.interestedProducts;
    }
    if (result.conversationPatch.draftOrder) {
      conversation.draftOrder = {
        ...conversation.draftOrder?.toObject?.(),
        ...result.conversationPatch.draftOrder,
      };
    }
  }

  conversation.messages.push({
    sender: 'ai',
    text: result.replyText,
    imageUrl: result.imageUrl || '',
    timestamp: new Date(),
    inventoryTrace: result.inventoryTrace || [],
    actionTaken: result.actionTaken || '',
  });
  conversation.lastMessageAt = new Date();
  await conversation.save();

  await ActivityLog.create({
    businessId,
    type: 'dm',
    message: `AI replied to ${conversation.customerName} (${conversation.channel}) — ${
      result.actionTaken || 'response sent'
    }.`,
    metadata: { conversationId: conversation._id },
  });

  return {
    conversation,
    aiReplied: true,
    createdOrder: result.createdOrder || null,
  };
}
