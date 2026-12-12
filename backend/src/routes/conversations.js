import express from 'express';
import { authenticate, requireRole } from '../middleware/auth.js';
import { env } from '../config/env.js';
import { Conversation } from '../models/Conversation.js';
import { processCustomerMessage } from '../services/aiAgentService.js';
import { sendMetaDirectMessage } from '../services/metaGraphService.js';

const router = express.Router();
router.use(authenticate, requireRole('manager'));

router.get('/', async (req, res, next) => {
  try {
    const { channel = '', status = '' } = req.query;
    const filter = { businessId: req.user.businessId };
    if (channel && channel !== 'All') filter.channel = channel;
    if (status && status !== 'All') filter.status = status;

    const conversations = await Conversation.find(filter).sort({ lastMessageAt: -1 });
    res.json({ conversations });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const {
      customerName,
      customerHandle = '',
      channel = 'instagram',
      initialMessage = '',
    } = req.body;

    if (!customerName) {
      return res.status(400).json({ error: 'Customer name is required.' });
    }

    const conversation = await Conversation.create({
      businessId: req.user.businessId,
      customerName: String(customerName).trim(),
      customerHandle: String(customerHandle).trim(),
      channel,
      status: 'Active',
      lastMessageAt: new Date(),
      messages: [],
    });

    if (initialMessage && String(initialMessage).trim()) {
      const result = await processCustomerMessage({
        businessId: req.user.businessId,
        conversation,
        customerText: String(initialMessage).trim(),
      });
      return res.status(201).json(result);
    }

    res.status(201).json({ conversation, aiReplied: false, createdOrder: null });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/customer-message', async (req, res, next) => {
  try {
    const { text } = req.body;
    if (!text || !String(text).trim()) {
      return res.status(400).json({ error: 'Message text is required.' });
    }

    const conversation = await Conversation.findOne({
      _id: req.params.id,
      businessId: req.user.businessId,
    });
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    const result = await processCustomerMessage({
      businessId: req.user.businessId,
      conversation,
      customerText: String(text).trim(),
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/:id/manager-message', async (req, res, next) => {
  try {
    const { text } = req.body;
    if (!text || !String(text).trim()) {
      return res.status(400).json({ error: 'Reply text is required.' });
    }

    const conversation = await Conversation.findOne({
      _id: req.params.id,
      businessId: req.user.businessId,
    });
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    conversation.messages.push({
      sender: 'manager',
      text: String(text).trim(),
      timestamp: new Date(),
      actionTaken: 'manager_manual_reply',
    });
    conversation.lastMessageAt = new Date();
    await conversation.save();

    if (
      env.metaPageAccessToken &&
      ['instagram', 'facebook'].includes(conversation.channel) &&
      /^\d+$/.test(String(conversation.customerHandle || ''))
    ) {
      await sendMetaDirectMessage({
        recipientId: conversation.customerHandle,
        text: String(text).trim(),
      });
    }

    res.json({ conversation });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const { status, aiPaused } = req.body;
    const conversation = await Conversation.findOne({
      _id: req.params.id,
      businessId: req.user.businessId,
    });
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    if (status !== undefined) conversation.status = status;
    if (aiPaused !== undefined) conversation.aiPaused = Boolean(aiPaused);
    await conversation.save();

    res.json({ conversation });
  } catch (err) {
    next(err);
  }
});

export default router;
