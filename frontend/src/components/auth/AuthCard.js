import { el } from '../../lib/dom.js';
import { PageHeading } from '../../app.js';

/** Khung thẻ trắng ở giữa trang cho các trang tài khoản (đăng nhập, đăng ký, quên / đặt lại mật khẩu). */
export function AuthCard(title, children = []) {
  return el('div', { className: 'mx-auto max-w-md rounded-xl bg-white p-6 shadow-sm ring-1 ring-cream-200' }, [
    title ? PageHeading(title) : null,
    ...children,
  ]);
}
