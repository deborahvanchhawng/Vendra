import { env } from '../config/env.js';

function toPlainDmText(markdownText) {
  return String(markdownText || '').replace(/\*\*(.*?)\*\*/g, '$1').trim();
}

async function postMetaMessage(recipientId, messagePayload, accessToken) {
  const resp = await fetch(
    `https://graph.facebook.com/v21.0/me/messages?access_token=${encodeURIComponent(accessToken)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recipient: { id: String(recipientId) },
        messaging_type: 'RESPONSE',
        message: messagePayload,
      }),
    }
  );

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    console.warn('[Meta Graph API] Send failed:', data?.error?.message || resp.status);
    return { sent: false, error: data?.error?.message || `HTTP ${resp.status}` };
  }
  return { sent: true, messageId: data.message_id || '' };
}

/**
 * Sends an outbound DM reply (and optional product image attachment) via Meta's Send API.
 */
export async function sendMetaDirectMessage({
  recipientId,
  text,
  imageUrl = '',
  accessToken = env.metaPageAccessToken,
}) {
  if (!accessToken || !recipientId || (!text && !imageUrl)) {
    return { sent: false, reason: 'missing_token_or_recipient' };
  }

  try {
    let textResult = { sent: false };
    if (text) {
      const plainText = toPlainDmText(text).slice(0, 1900);
      textResult = await postMetaMessage(recipientId, { text: plainText }, accessToken);
    }

    if (imageUrl && /^https?:\/\//i.test(String(imageUrl).trim())) {
      await postMetaMessage(
        recipientId,
        {
          attachment: {
            type: 'image',
            payload: { url: String(imageUrl).trim(), is_reusable: true },
          },
        },
        accessToken
      );
    }

    return textResult;
  } catch (err) {
    console.warn('[Meta Graph API] Network error:', err.message);
    return { sent: false, error: err.message };
  }
}
