import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { generateAgentResponse } from './agent.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const AI_PORT = Number(process.env.AI_PORT) || 5001;
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:5000';
const INTERNAL_SECRET = process.env.AI_INTERNAL_SECRET || 'vendra_internal_bridge_secret';

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'Vendra AI Integration Service',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.post('/respond', async (req, res) => {
  try {
    const { business, conversation, customerText } = req.body;
    if (!business?._id || !customerText) {
      return res.status(400).json({ error: 'business and customerText are required.' });
    }

    const headers = {
      'Content-Type': 'application/json',
      'x-internal-secret': INTERNAL_SECRET,
    };

    const tools = {
      searchInventory: async (queryText) => {
        const resp = await fetch(`${BACKEND_URL}/api/internal/inventory/search`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ businessId: business._id, queryText }),
        });
        if (!resp.ok) {
          throw new Error('Backend inventory check failed.');
        }
        return resp.json();
      },
      createOrder: async (orderPayload) => {
        const resp = await fetch(`${BACKEND_URL}/api/internal/orders`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ businessId: business._id, ...orderPayload }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || 'Backend order creation rejected.');
        }
        return data.order;
      },
      verifyPayment: async (paymentQuery) => {
        const resp = await fetch(`${BACKEND_URL}/api/internal/orders/verify-payment`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            businessId: business._id,
            conversationId: conversation?._id,
            ...paymentQuery,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || 'Payment verification check failed.');
        }
        return data;
      },
    };

    const result = await generateAgentResponse({
      business,
      conversation,
      customerText,
      tools,
      geminiApiKey: process.env.GEMINI_API_KEY || '',
      geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    });

    res.json(result);
  } catch (err) {
    console.error('[AI Service Error]', err);
    res.status(500).json({ error: err.message || 'AI service error' });
  }
});

app.listen(AI_PORT, () => {
  console.log(`[Vendra AI Service] Running on http://localhost:${AI_PORT}`);
});
