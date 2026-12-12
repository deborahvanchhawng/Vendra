import { runGeminiEngine } from './geminiEngine.js';
import { runDeterministicEngine } from './deterministicEngine.js';

/**
 * Generates an AI sales/inventory response without direct database access.
 * All inventory lookups and order creation requests go through injected backend tools.
 */
export async function generateAgentResponse({
  business,
  conversation,
  customerText,
  tools,
  // No env default here: callers pass the key on purpose. Tests stay offline.
  geminiApiKey = '',
  geminiModel = 'gemini-3.5-flash-lite',
}) {
  if (!tools || typeof tools.searchInventory !== 'function' || typeof tools.createOrder !== 'function') {
    throw new Error('AI Agent requires backend tools: searchInventory and createOrder.');
  }

  if (geminiApiKey) {
    try {
      const { allProducts } = await tools.searchInventory(customerText);
      return await runGeminiEngine({
        apiKey: geminiApiKey,
        model: geminiModel,
        business,
        conversation,
        customerText,
        allProducts,
        tools,
      });
    } catch (err) {
      console.warn('[AI Integration] Gemini API fallback triggered:', err.message);
    }
  }

  return runDeterministicEngine({
    business,
    conversation,
    customerText,
    tools,
  });
}
