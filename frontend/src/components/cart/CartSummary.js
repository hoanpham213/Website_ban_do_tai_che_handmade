import { el } from '../../lib/dom.js';
import { formatPrice } from '../../lib/format.js';

/**
 * Bảng tóm tắt tiền: tạm tính, phí giao hàng, tổng cộng. Dùng ở Giỏ hàng, Thanh toán, Chi tiết đơn.
 * Số tiền ở đây chỉ để hiển thị; database tự tính lại khi đặt hàng.
 * @param {{ subtotal: number, shippingFee?: number|null, action?: Node, note?: string, title?: string }} props
 * shippingFee = null: chưa tính phí giao hàng (hiện "Tính ở bước thanh toán", dòng tiền lớn là Tạm tính).
 */
export function CartSummary({ subtotal, shippingFee = null, action, note, title }) {
  const total = subtotal + (shippingFee ?? 0);
  const row = (label, value, strong = false) => el('div', {
    className: `flex items-baseline justify-between gap-4 ${strong ? 'border-t border-cream-200 pt-3 text-stone-900' : 'text-sm text-stone-600'}`,
  }, [
    el('dt', { className: strong ? 'font-semibold' : '', text: label }),
    el('dd', { className: strong ? 'text-base font-semibold text-earth-700' : '', text: value }),
  ]);

  const rows = shippingFee === null
    ? [row('Phí giao hàng', 'Tính ở bước thanh toán'), row('Tạm tính', formatPrice(subtotal), true)]
    : [row('Tạm tính', formatPrice(subtotal)), row('Phí giao hàng', formatPrice(shippingFee)), row('Tổng cộng', formatPrice(total), true)];

  return el('section', { className: 'space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-cream-200', attrs: { 'aria-label': 'Tóm tắt đơn hàng' } }, [
    title ? el('h2', { className: 'text-base font-semibold text-stone-900', text: title }) : null,
    el('dl', { className: 'space-y-3' }, rows),
    note ? el('p', { className: 'text-xs leading-5 text-stone-500', text: note }) : null,
    action ?? null,
  ]);
}
