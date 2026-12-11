import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { beforeEach, test } from 'node:test';
import * as payway from '../lib/payway.ts';

const KEY = 'test-key';
const hash = (text) => crypto.createHmac('sha512', KEY).update(text).digest('base64');
beforeEach(() => Object.assign(process.env, { PAYWAY_MODE: 'sandbox', PAYWAY_MERCHANT_ID: 'ec000002', PAYWAY_API_KEY: KEY }));

test('the purchase form is signed in the documented order', () => {
  const { action, fields: f } = payway.purchaseForm({
    tranId: 'W1', amount: '12.50', currency: 'USD', option: 'abapay_khqr', firstname: 'សុខា', phone: '012345678', items: [{ name: 'Cup', quantity: 1, price: 12.5 }],
    customFields: { Order: '1 x Cup' }, successUrl: 'https://shop.test/order/W1?a=12.50', cancelUrl: 'https://shop.test/checkout', callbackUrl: 'https://shop.test/cb', returnParams: '{"a":1}',
  });
  assert.equal(action, 'https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/purchase');
  const order = ['req_time', 'merchant_id', 'tran_id', 'amount', 'items', 'shipping', 'firstname', 'lastname', 'email', 'phone', 'type', 'payment_option', 'return_url', 'cancel_url',
    'continue_success_url', 'return_deeplink', 'currency', 'custom_fields', 'return_params', 'payout', 'lifetime', 'additional_params', 'google_pay_token', 'skip_success_page', 'credit_narration', 'debit_narration'];
  assert.equal(f.hash, hash(order.map((name) => f[name] ?? '').join('')));
  assert.equal(Buffer.from(f.return_url, 'base64').toString(), 'https://shop.test/cb');
  assert.ok(!JSON.stringify(f).includes(KEY), 'the API key never reaches the browser');
});

test('transaction ids fit and do not repeat', () => {
  const ids = new Set(Array.from({ length: 5000 }, payway.newTranId));
  assert.equal(ids.size, 5000);
  for (const id of ids) assert.match(id, /^[A-Z0-9]{10,20}$/);
});

test('an order link cannot be changed', () => {
  const k = payway.signOrder('W1', '12.50', 'USD');
  assert.equal(payway.validOrder('W1', '12.50', 'USD', k), true);
  for (const [id, a, c] of [['W2', '12.50', 'USD'], ['W1', '0.01', 'USD'], ['W1', '12.50', 'KHR']]) assert.equal(payway.validOrder(id, a, c, k), false);
  assert.equal(payway.validOrder('W1', '12.50', 'USD', k, 'demo-paid'), false);
});

test('only a callback signed by ABA is accepted', () => {
  const body = { tran_id: 'W1', status: '0', apv: '544415', original_amount: 0.01, email: '' };
  const signature = hash('544415' + '' + '0.01' + '0' + 'W1'); // apv, email, original_amount, status, tran_id
  assert.equal(payway.verifyCallback(body, signature), true);
  assert.equal(payway.verifyCallback({ ...body, original_amount: 99 }, signature), false);
  assert.equal(payway.verifyCallback(body, null), false);
});

test('PayWay answers are read correctly', async () => {
  const answer = (value) => { globalThis.fetch = async () => Response.json(value); };
  const tran = (payment_status) => ({ data: { payment_status, payment_status_code: 0, original_amount: 12.5, apv: '753786' }, status: { code: '00' } });
  answer(tran('APPROVED')); assert.deepEqual(await payway.checkTransaction('W1'), { state: 'paid', amount: 12.5, apv: '753786' });
  answer(tran('PRE-AUTH')); assert.equal((await payway.checkTransaction('W1')).state, 'pending', 'a hold is not a payment');
  answer(tran('DECLINED')); assert.equal((await payway.checkTransaction('W1')).state, 'declined');
  answer({ status: { code: 6, message: 'tran_id not found' } }); assert.equal((await payway.checkTransaction('W1')).state, 'pending');
  answer({ status: { code: 6, message: 'wrong domain' } }); await assert.rejects(payway.checkTransaction('W1'), /whitelisted/);
  answer({ status: { code: 5, message: 'wrong hash' } }); await assert.rejects(payway.checkTransaction('W1'), /PAYWAY_API_KEY/);
});

test('missing keys stop payments instead of pretending', () => {
  process.env.PAYWAY_API_KEY = '';
  assert.throws(() => payway.purchaseForm({}), /not set/);
  process.env.PAYWAY_MODE = 'live';
  assert.throws(() => payway.paywayMode(), /demo, sandbox or production/);
});
