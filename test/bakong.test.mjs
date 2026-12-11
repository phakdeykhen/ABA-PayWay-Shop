import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import * as bakong from '../lib/bakong.ts';

const MD5 = 'ea948bc6f55cee5e90b09e2615dd958c';
const shop = { accountId: 'fong_coffee@devb', name: 'Fong Coffee', city: 'Phnom Penh', billNumber: 'B123', createdAt: 1765440000000, expiresAt: 1765440600000 };
beforeEach(() => {
  for (const name of Object.keys(process.env)) if (name.startsWith('BAKONG_')) delete process.env[name];
  Object.assign(process.env, { BAKONG_MODE: 'sandbox', BAKONG_ACCOUNT_ID: shop.accountId, BAKONG_MERCHANT_NAME: shop.name, BAKONG_TOKEN: 'test-token' });
});

test('the QR is the same as the official package bakong-khqr 1.0.20 makes', () => {
  assert.deepEqual(bakong.buildKhqr({ ...shop, amount: 9, currency: 'USD' }), {
    qr: '00020101021229200016fong_coffee@devb520459995303840540195802KH5911Fong Coffee6010Phnom Penh62080104B123993400131765440000000011317654406000006304F25B', md5: MD5 });
  assert.equal(bakong.buildKhqr({ ...shop, amount: 9, currency: 'USD', merchantId: 'M-001', bank: 'Dev Bank' }).md5, '4fc37de3679cb438ce9d1f9cb12e697e');
  assert.match(bakong.buildKhqr({ ...shop, amount: 10300, currency: 'KHR' }).qr, /5303116540510300/);
  assert.match(bakong.buildKhqr({ ...shop, amount: 0.5, currency: 'USD' }).qr, /54040\.50/);
});

test('bad values never become a QR', () => {
  for (const wrong of [{ amount: 0 }, { amount: NaN }, { name: 'ហាងកាហ្វេ' }, { name: 'x'.repeat(26) }, { accountId: 'no-bank' }, { expiresAt: 1 }]) {
    assert.throws(() => bakong.buildKhqr({ ...shop, amount: 9, currency: 'USD', ...wrong }), bakong.BakongError);
  }
});

test('only the right payment to our account counts', async () => {
  const answer = (value, status = 200) => { globalThis.fetch = async () => Response.json(value, { status }); };
  const paid = (data) => ({ responseCode: 0, data: { hash: 'abc123', toAccountId: shop.accountId, currency: 'USD', amount: 9, ...data } });
  const check = () => bakong.checkByMd5(MD5, { amount: 9, currency: 'USD' });
  answer(paid()); assert.deepEqual(await check(), { paid: true, hash: 'abc123' });
  for (const wrong of [{ amount: 0.01 }, { currency: 'KHR' }, { toAccountId: 'other@devb' }]) { answer(paid(wrong)); await assert.rejects(check(), /another account or amount/); }
  answer({ responseCode: 1, errorCode: 1, data: null }); assert.equal((await check()).paid, false);
  answer({ responseCode: 1, errorCode: 3, data: null }); assert.equal((await check()).paid, false);
  answer({ responseCode: 1, errorCode: 6 }, 401); await assert.rejects(check(), /expired/);
  answer({}, 403); await assert.rejects(check(), /Cambodia/);
  answer({ responseCode: 1, errorCode: 9 }); await assert.rejects(check(), /error 9/);
});

test('an order link cannot be changed, and always makes the same QR', async () => {
  const link = bakong.newBakongLink(9, 'USD');
  assert.ok(link.id.length <= 25);
  assert.equal(bakong.validBakongLink(link), true);
  assert.equal(bakong.orderQr(link).md5, bakong.orderQr({ ...link }).md5);
  for (const change of [{ a: '0.01' }, { c: 'KHR' }, { t: String(Number(link.t) + 1) }, { id: 'B2' }, { k: '' }]) assert.equal(bakong.validBakongLink({ ...link, ...change }), false);
  assert.equal(await bakong.bakongOrderState({ ...link, a: '0.01' }), null);
});

test('the pretend payment does not work outside demo mode', async () => {
  process.env.BAKONG_MODE = 'demo';
  const demo = bakong.newBakongLink(9, 'USD');
  assert.equal((await bakong.bakongOrderState(demo)).state, 'pending');
  assert.equal((await bakong.bakongOrderState({ ...demo, demo: bakong.demoPaidProof(demo) })).state, 'paid');
  process.env.BAKONG_MODE = 'sandbox';
  assert.equal(await bakong.bakongOrderState({ ...demo, demo: 'x' }), null);
  const real = bakong.newBakongLink(9, 'USD');
  globalThis.fetch = async () => Response.json({ responseCode: 1, errorCode: 1 });
  assert.equal((await bakong.bakongOrderState({ ...real, demo: bakong.demoPaidProof(real) })).state, 'pending');
});

test('missing settings stop the payment', () => {
  delete process.env.BAKONG_TOKEN;
  assert.throws(() => bakong.checkBakongSettings(), /BAKONG_TOKEN/);
  delete process.env.BAKONG_MODE;
  assert.equal(bakong.bakongMode(), 'off');
});
