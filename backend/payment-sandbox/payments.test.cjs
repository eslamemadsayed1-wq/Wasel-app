'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createPaymentRecord, applyVerifiedWebhook } = require('./payments.cjs');

test('creates pending EGP payment record', () => {
  const p = createPaymentRecord({ orderId: 42, amountCents: 12500 });
  assert.equal(p.status, 'pending');
  assert.equal(p.currency, 'EGP');
  assert.equal(p.amountCents, 12500);
});

test('rejects invalid amounts', () => {
  assert.throws(() => createPaymentRecord({ orderId: 1, amountCents: 0 }));
});

test('only verified matching webhook can mark paid', () => {
  const p = createPaymentRecord({ orderId: 'A-1', amountCents: 5000 });
  assert.throws(() => applyVerifiedWebhook(p, { verified: false, orderId: 'A-1', amountCents: 5000, currency: 'EGP', success: true }));
  assert.throws(() => applyVerifiedWebhook(p, { verified: true, orderId: 'A-1', amountCents: 4000, currency: 'EGP', success: true }));
  const paid = applyVerifiedWebhook(p, { verified: true, orderId: 'A-1', amountCents: 5000, currency: 'EGP', success: true, transactionId: 777 });
  assert.equal(paid.status, 'paid');
  assert.equal(paid.providerTransactionId, '777');
  assert.equal(applyVerifiedWebhook(paid, { verified: true, orderId: 'A-1', amountCents: 5000, currency: 'EGP', success: false }).status, 'paid');
});