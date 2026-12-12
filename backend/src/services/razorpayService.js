import { env } from '../config/env.js';

export function isRazorpayConfigured() {
  return Boolean(env.razorpayKeyId && env.razorpayKeySecret);
}

function getAuthHeader() {
  const credentials = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString(
    'base64'
  );
  return `Basic ${credentials}`;
}

function normalizeContact(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length > 10) return `+${digits}`;
  return undefined;
}

/**
 * Creates a Razorpay Payment Link (supports UPI, Cards, Netbanking, Wallets) for an order.
 */
export async function createRazorpayPaymentLink(order, business) {
  if (!isRazorpayConfigured()) {
    return null;
  }

  const amountPaise = Math.max(100, Math.round(Number(order.totalAmount) * 100));
  const currency = business?.currency === 'USD' ? 'USD' : 'INR';
  const contact = normalizeContact(order.customerPhone);

  const payload = {
    amount: amountPaise,
    currency,
    accept_partial: false,
    reference_id: order.orderNumber,
    description: `${business?.name || 'Vendra'} Order ${order.orderNumber}`,
    customer: {
      name: order.customerName,
      ...(contact ? { contact } : {}),
    },
    notify: {
      sms: false,
      email: false,
    },
    notes: {
      orderNumber: order.orderNumber,
      businessId: String(order.businessId),
      paymentMethod: order.paymentMethod,
    },
  };

  try {
    const resp = await fetch('https://api.razorpay.com/v1/payment_links', {
      method: 'POST',
      headers: {
        Authorization: getAuthHeader(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      console.warn('[Razorpay] Payment link creation failed:', data?.error?.description || resp.status);
      return null;
    }

    return {
      paymentLinkId: data.id || '',
      paymentLinkUrl: data.short_url || '',
    };
  } catch (err) {
    console.warn('[Razorpay] Payment link network error:', err.message);
    return null;
  }
}

/**
 * Fetches live payment link status directly from Razorpay's API.
 * Never trusts client claims — only Razorpay's verified status.
 */
export async function fetchRazorpayPaymentLinkStatus(paymentLinkId) {
  if (!isRazorpayConfigured() || !paymentLinkId) {
    return null;
  }

  try {
    const resp = await fetch(
      `https://api.razorpay.com/v1/payment_links/${encodeURIComponent(paymentLinkId)}`,
      {
        headers: {
          Authorization: getAuthHeader(),
        },
      }
    );
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      console.warn('[Razorpay] Fetch link failed:', data?.error?.description || resp.status);
      return null;
    }

    const paidPayment = Array.isArray(data.payments)
      ? data.payments.find((p) => p.status === 'captured') || data.payments[0]
      : null;

    return {
      status: data.status, // 'created' | 'partially_paid' | 'paid' | 'expired' | 'cancelled'
      amountPaid: data.amount_paid ? data.amount_paid / 100 : 0,
      paymentId: paidPayment?.payment_id || '',
      method: paidPayment?.method || '',
      shortUrl: data.short_url || '',
    };
  } catch (err) {
    console.warn('[Razorpay] Fetch link network error:', err.message);
    return null;
  }
}

/**
 * Fetches recent Razorpay payments directly from Razorpay API for the Transactions view.
 */
export async function fetchRecentRazorpayPayments(count = 15) {
  if (!isRazorpayConfigured()) {
    return { configured: false, items: [] };
  }

  try {
    const resp = await fetch(
      `https://api.razorpay.com/v1/payments?count=${Math.min(50, Math.max(1, Number(count) || 15))}`,
      {
        headers: {
          Authorization: getAuthHeader(),
        },
      }
    );
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return {
        configured: true,
        error: data?.error?.description || `HTTP ${resp.status}`,
        items: [],
      };
    }

    const items = (data.items || []).map((p) => ({
      id: p.id,
      amount: (p.amount || 0) / 100,
      currency: p.currency || 'INR',
      status: p.status,
      method: p.method || 'unknown',
      vpa: p.vpa || '',
      contact: p.contact || '',
      email: p.email || '',
      orderNumber: p.notes?.orderNumber || '',
      description: p.description || '',
      createdAt: p.created_at ? new Date(p.created_at * 1000).toISOString() : null,
    }));

    return { configured: true, items };
  } catch (err) {
    return { configured: true, error: err.message, items: [] };
  }
}
