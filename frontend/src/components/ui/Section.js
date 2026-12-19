// Khung nội dung dùng chung cho trang khách và trang quản trị.
import { el } from '../../lib/dom.js';
import { Icon } from './Icon.js';

/** Khối nền kem sáng có viền mảnh (trang Tài khoản, các mục trong ngăn kéo quản trị). */
export const SECTION_CLASS = 'space-y-4 rounded-2xl bg-white/70 p-4 shadow-sm ring-1 ring-earth-300/50 sm:p-5';

/** Thẻ trắng nhỏ (các mục ở trang Thanh toán, Chi tiết đơn hàng). */
export const CARD_CLASS = 'space-y-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-cream-200';

/** Tiêu đề mục; icon (tên trong ui/Icon.js) là tuỳ chọn, hiện trong ô tròn nhỏ bên trái. */
export const SectionTitle = (text, id, icon) => el('h2', { className: 'flex items-center gap-2.5 text-lg font-semibold text-stone-900', attrs: { id } }, [
  icon ? el('span', { className: 'flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm text-brand-700' }, [Icon({ name: icon })]) : null,
  el('span', { text }),
]);

/**
 * Thẻ trắng có tiêu đề nhỏ. Trả về <section>.
 * @param {string|null} title
 * @param {Array<Node|string|null>} children
 */
export function Card(title, children = []) {
  return el('section', { className: CARD_CLASS }, [
    title ? el('h2', { className: 'font-semibold text-stone-900', text: title }) : null,
    ...children,
  ]);
}

/** Nhãn "Mặc định" (địa chỉ mặc định). */
export const DefaultBadge = () => el('span', { className: 'inline-flex shrink-0 rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-medium text-brand-800', text: 'Mặc định' });

/** Khối SECTION_CLASS có tiêu đề. @param {string} id  id của tiêu đề (aria-labelledby) */
export const Section = (id, title, icon, children = [], className = '') => el('section', {
  className: `${SECTION_CLASS} ${className}`.trim(), attrs: { 'aria-labelledby': id },
}, [SectionTitle(title, id, icon), ...children]);

/** Nút gửi ẩn: để bấm Enter trong ô nhập cũng gửi được form khi nút Lưu nằm ngoài form (chân ngăn kéo). */
export const HiddenSubmit = () => el('button', { className: 'sr-only', attrs: { type: 'submit', tabindex: '-1', 'aria-hidden': 'true' } });
