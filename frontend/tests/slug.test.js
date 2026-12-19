import test from 'node:test';
import assert from 'node:assert/strict';
import { slugify, SLUG_PATTERN } from '../src/lib/slug.js';

test('slugify: bỏ dấu tiếng Việt, đổi đ -> d', () => {
  assert.equal(slugify('Túi đựng quà giấy kraft'), 'tui-dung-qua-giay-kraft');
  assert.equal(slugify('Đèn chùm thủy tinh cũ'), 'den-chum-thuy-tinh-cu');
});

test('slugify: gộp ký tự đặc biệt, bỏ gạch đầu/cuối', () => {
  assert.equal(slugify('  Kệ gỗ -- tái chế!!  '), 'ke-go-tai-che');
  assert.equal(slugify('---abc---'), 'abc');
});

test('slugify: rỗng / null / chỉ ký tự đặc biệt -> chuỗi rỗng', () => {
  assert.equal(slugify(''), '');
  assert.equal(slugify(null), '');
  assert.equal(slugify(undefined), '');
  assert.equal(slugify('!!!'), '');
});

test('slugify: cắt tối đa 100 ký tự và không kết thúc bằng "-"', () => {
  const out = slugify('a '.repeat(80));
  assert.ok(out.length <= 100);
  assert.ok(!out.endsWith('-'));
});

test('slugify: kết quả luôn khớp SLUG_PATTERN (khớp CHECK của products.slug)', () => {
  for (const s of ['Chuông gió con sứa nhựa vải', 'Đèn ngủ gỗ ống hút', 'A  B   C', 'Sản phẩm 2026']) {
    assert.match(slugify(s), SLUG_PATTERN);
  }
});

test('SLUG_PATTERN: từ chối chữ hoa, gạch kép, gạch đầu/cuối, dấu cách', () => {
  for (const bad of ['Abc', 'a--b', '-a', 'a-', 'a b', '']) {
    assert.doesNotMatch(bad, SLUG_PATTERN);
  }
  assert.match('a-b-1', SLUG_PATTERN);
});
