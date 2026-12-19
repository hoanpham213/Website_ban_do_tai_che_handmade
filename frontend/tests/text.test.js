import test from 'node:test';
import assert from 'node:assert/strict';
import { foldText } from '../src/lib/text.js';

test('foldText: bỏ dấu, hạ chữ thường, cắt khoảng trắng', () => {
  assert.equal(foldText('Phường Bến Nghé'), 'phuong ben nghe');
  assert.equal(foldText('  Đà Nẵng '), 'da nang');
});

test('foldText: null / undefined -> chuỗi rỗng', () => {
  assert.equal(foldText(null), '');
  assert.equal(foldText(undefined), '');
});
