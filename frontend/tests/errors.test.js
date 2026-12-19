import test from 'node:test';
import assert from 'node:assert/strict';
import { toUserMessage } from '../src/lib/errors.js';

// toUserMessage gọi console.error; tắt để kết quả test gọn.
test.beforeEach(() => { console.error = () => {}; });

test('mã lỗi nghiệp vụ -> thông báo tiếng Việt', () => {
  assert.equal(toUserMessage({ message: 'OUT_OF_STOCK' }), 'Có sản phẩm vừa hết hàng. Vui lòng điều chỉnh giỏ hàng.');
  assert.equal(toUserMessage({ message: 'PRICE_CHANGED' }), 'Giá hoặc phí giao hàng vừa thay đổi. Vui lòng kiểm tra lại tổng tiền.');
  assert.equal(toUserMessage({ message: 'ACCOUNT_LOCKED' }).startsWith('Tài khoản của bạn đang bị khóa'), true);
});

test('mã lỗi PostgreSQL (error.code) được ưu tiên', () => {
  assert.match(toUserMessage({ code: '23505', message: 'duplicate key' }), /đã tồn tại/);
  assert.match(toUserMessage({ code: '42501', message: 'rls' }), /Không thể thực hiện/);
});

test('mã lỗi Supabase Auth', () => {
  assert.equal(toUserMessage({ code: 'invalid_credentials' }), 'Email hoặc mật khẩu không đúng.');
  assert.equal(toUserMessage({ code: 'user_already_exists' }), 'Email này đã được đăng ký.');
});

test('lỗi lạ hoặc rỗng -> thông báo mặc định, không lộ nội dung kỹ thuật', () => {
  const def = 'Đã có lỗi xảy ra. Vui lòng thử lại.';
  assert.equal(toUserMessage(null), def);
  assert.equal(toUserMessage({ message: 'relation "x" does not exist' }), def);
});
