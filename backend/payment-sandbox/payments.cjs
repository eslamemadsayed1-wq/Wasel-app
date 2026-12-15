'use strict';
const crypto = require('node:crypto');

// Provider-neutral payment state module. Browser redirects never mark payments paid;
// only a verified provider webhook may do that.
const ALLOWED = new Set(['pending', 'paid', 'failed', 'cancelled']);

function safeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !/^[a-f0-9]+$/i.test(a) || !/^[a-f0-9]+$/i.test(b)) return false;
  const aa = Buffer.from(a, 'hex');
  const bb = Buffer.from(b, 'hex');
  return aa.length === bb.length && crypto.timingSafeEqual(aa, bb);
}

function verifyPaymobHmac(params, receivedHmac, secret) {
  const keys = ['amount_cents','created_at','currency','error_occured','has_parent_transaction',
    'id','integration_id','is_3d_secure',' is_auth','is_capture','is_refund','is_standalone_payment',
    'is_voided','order','owner','pending'];
  const normalized = { ...params };
  const source = keys.map(k => String(normalized[k.trim()] ?? '')).join('');
  const expected = crypto.createHmac('sha512', secret).update(source).digest('hex');
  return safeEqualHex(expected, receivedHmac);
}

function createPaymentRecord({ orderId, amountCents, currency = 'EGP', provider = 'paymob' }) {
  if (!orderId || !Number.isSafeInteger(amountCents) || amountCents <= 0) throw new Error('Invalid order or amount');
  return { orderId: String(orderId), amountCents, currency, provider, status: 'pending', providerTransactionId: null, createdAt: new Date().toISOString() };
}

function applyVerifiedWebhook(payment, event) {
  if (!payment || !event || !event.verified) throw new Error('Verified webhook required');
  if (String(event.orderId) !== payment.orderId) throw new Error('Order mismatch');
  if (Number(event.amountCents) !== payment.amountCents || event.currency !== payment.currency) throw new Error('Amount/currency mismatch');
  if (payment.status === 'paid') return payment;
  const next = event.success ? 'paid' : 'failed';
  if (!ALLOWED.has(next)) throw new Error('Invalid payment state');
  return { ...payment, status: next, providerTransactionId: event.transactionId ? String(event.transactionId) : null, updatedAt: new Date().toISOString() };
}

module.exports = { verifyPaymobHmac, createPaymentRecord, applyVerifiedWebhook };