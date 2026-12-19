import test from 'node:test';
import assert from 'node:assert/strict';
import { formatPrice, formatDate, formatDateTime, one } from '../src/lib/format.js';

// Intl dùng khoảng trắng không ngắt (U+00A0) giữa số và "₫": chuẩn hóa trước khi so sánh.
const norm = (s) => s.replace(/\s/g, ' ');

test('formatPrice: định dạng VND, không có số lẻ', () => {
  assert.equal(norm(formatPrice(150000)), '150.000 ₫');
  assert.equal(norm(formatPrice(0)), '0 ₫');
  assert.equal(norm(formatPrice('45000')), '45.000 ₫');
});

test('formatPrice: giá trị không hợp lệ trả về "—"', () => {
  assert.equal(formatPrice(undefined), '—');
  assert.equal(formatPrice('abc'), '—');
  assert.equal(formatPrice(NaN), '—');
});

test('formatPrice: null được coi là 0 (hành vi hiện tại)', () => {
  // Number(null) === 0. Nếu muốn null hiện "—" thì phải sửa formatPrice, rồi sửa test này.
  assert.equal(norm(formatPrice(null)), '0 ₫');
});

test('formatDate / formatDateTime: giá trị rỗng hoặc sai trả về "—"', () => {
  for (const bad of [null, undefined, '', 'không phải ngày']) {
    assert.equal(formatDate(bad), '—');
    assert.equal(formatDateTime(bad), '—');
  }
});

test('formatDate: ngày hợp lệ có dạng dd/mm/yy', () => {
  assert.match(formatDate('2026-12-20T05:00:00Z'), /^\d{1,2}\/\d{1,2}\/\d{2,4}$/);
});

test('one: lấy phần tử đầu của mảng, giữ nguyên object', () => {
  assert.deepEqual(one([{ a: 1 }, { a: 2 }]), { a: 1 });
  assert.deepEqual(one({ a: 1 }), { a: 1 });
  assert.equal(one([]), undefined);
  assert.equal(one(null), null);
});
