import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPaymentUrl, verifyCallback, vnpayDate } from '../../supabase/functions/_shared/vnpay.js';

const SECRET = 'TEST_SECRET_KHONG_PHAI_KHOA_THAT';
const GATEWAY = 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html';
const params = {
  vnp_Version: '2.1.0', vnp_Command: 'pay', vnp_TmnCode: 'TESTCODE', vnp_Amount: '15000000',
  vnp_TxnRef: 'GOM26122000001ABCD1234', vnp_OrderInfo: 'Thanh toan don hang GOM26122000001',
};

test('vnpayDate: đổi sang giờ Việt Nam (UTC+7), định dạng yyyyMMddHHmmss', () => {
  assert.equal(vnpayDate(new Date('2026-12-20T00:00:00Z')), '20261220070000');
  assert.equal(vnpayDate(new Date('2026-12-20T17:30:05Z')), '20261221003005');
});

test('buildPaymentUrl: tham số xếp theo tên, có vnp_SecureHash (128 ký tự hex)', async () => {
  const url = new URL(await buildPaymentUrl(GATEWAY, SECRET, params));
  assert.equal(url.origin + url.pathname, GATEWAY);
  assert.match(url.searchParams.get('vnp_SecureHash'), /^[0-9a-f]{128}$/);
  const keys = [...url.searchParams.keys()].filter((k) => k !== 'vnp_SecureHash');
  assert.deepEqual(keys, [...keys].sort());
});

test('buildPaymentUrl: khoảng trắng mã hóa thành "+"', async () => {
  const url = await buildPaymentUrl(GATEWAY, SECRET, params);
  assert.ok(url.includes('vnp_OrderInfo=Thanh+toan+don+hang+GOM26122000001'));
});

test('verifyCallback: chữ ký đúng -> valid, params không chứa vnp_SecureHash', async () => {
  const url = new URL(await buildPaymentUrl(GATEWAY, SECRET, params));
  const { valid, params: got } = await verifyCallback(url.searchParams, SECRET);
  assert.equal(valid, true);
  assert.equal(got.vnp_TxnRef, params.vnp_TxnRef);
  assert.equal('vnp_SecureHash' in got, false);
});

test('verifyCallback: sai khóa bí mật -> không hợp lệ', async () => {
  const url = new URL(await buildPaymentUrl(GATEWAY, SECRET, params));
  assert.equal((await verifyCallback(url.searchParams, 'KHOA_KHAC')).valid, false);
});

test('verifyCallback: sửa số tiền sau khi ký -> không hợp lệ', async () => {
  const url = new URL(await buildPaymentUrl(GATEWAY, SECRET, params));
  url.searchParams.set('vnp_Amount', '100');
  assert.equal((await verifyCallback(url.searchParams, SECRET)).valid, false);
});

test('verifyCallback: thiếu chữ ký hoặc chữ ký rỗng -> không hợp lệ', async () => {
  assert.equal((await verifyCallback(new URLSearchParams(params), SECRET)).valid, false);
  assert.equal((await verifyCallback(new URLSearchParams({ ...params, vnp_SecureHash: '' }), SECRET)).valid, false);
});

test('verifyCallback: chữ ký viết HOA vẫn được chấp nhận', async () => {
  const url = new URL(await buildPaymentUrl(GATEWAY, SECRET, params));
  url.searchParams.set('vnp_SecureHash', url.searchParams.get('vnp_SecureHash').toUpperCase());
  assert.equal((await verifyCallback(url.searchParams, SECRET)).valid, true);
});
