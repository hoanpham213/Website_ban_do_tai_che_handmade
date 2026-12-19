import { el } from '../../lib/dom.js';
import { PRODUCT_STATUS } from '../../config/constants.js';
import { setProductStatus, adjustStock } from '../../services/admin.js';
import { Button, runAction } from '../ui/Button.js';
import { showToast } from '../ui/Toast.js';
import { confirmDialog } from '../common/ConfirmDialog.js';
import { CONTROL_CLASS } from './fields.js';
import { Section } from '../ui/Section.js';
import { one } from '../../lib/format.js';

// Chỉ để quyết định hiện nút nào. Database (trigger validate_product) mới là nơi kiểm tra thật.
const TRANSITIONS = {
  DRAFT: [
    { to: 'ACTIVE', label: 'Đăng bán', needsReady: true },
    { to: 'ARCHIVED', label: 'Lưu trữ', confirm: 'Sản phẩm sẽ được cất vào mục lưu trữ và không hiển thị cho khách.' },
  ],
  ACTIVE: [
    { to: 'HIDDEN', label: 'Ngừng bán (ẩn)', confirm: 'Khách sẽ không còn thấy và không mua được sản phẩm này. Đơn đã đặt không bị ảnh hưởng.', variant: 'secondary' },
    { to: 'DRAFT', label: 'Chuyển về bản nháp', confirm: 'Sản phẩm sẽ ngừng bán. Bạn cần đăng bán lại sau khi sửa xong.', variant: 'ghost' },
  ],
  HIDDEN: [
    { to: 'ACTIVE', label: 'Bán lại', needsReady: true },
    { to: 'DRAFT', label: 'Chuyển về bản nháp', variant: 'ghost' },
    { to: 'ARCHIVED', label: 'Lưu trữ', confirm: 'Sản phẩm sẽ được cất vào mục lưu trữ.', variant: 'ghost' },
  ],
  ARCHIVED: [{ to: 'DRAFT', label: 'Chuyển về bản nháp', variant: 'secondary' }],
};


/**
 * Khung "Trạng thái và kho": trạng thái hiện tại, điều kiện đăng bán, nút chuyển trạng thái, nhập kho.
 * @param {{ product: object, attributes: Array<object>, onChanged: () => Promise<void> }} props
 *   product: từ getAdminProduct (đã lưu trong database); attributes: thuộc tính của danh mục hiện tại.
 */
export function ProductStatusPanel({ product, attributes, onChanged }) {
  const missing = attributes
    .filter((a) => a.isRequired && !product.product_attribute_values.some((v) => v.attribute_id === a.id))
    .map((a) => a.name);
  const imageCount = product.product_images.length;
  const ready = missing.length === 0 && imageCount > 0;
  const stock = one(product.inventories) ?? { on_hand: 0, reserved: 0 };

  const checkItem = (ok, text) => el('li', {
    className: `inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs ${ok ? 'bg-brand-100 text-brand-800' : 'bg-red-50 text-red-700'}`,
  }, [
    el('span', { className: 'font-bold', text: ok ? '✓' : '✗', attrs: { 'aria-hidden': 'true' } }),
    el('span', { text: `${ok ? '' : 'Chưa: '}${text}` }),
  ]);
  const stat = (value, label, strong = false) => el('div', { className: 'px-2 text-center' }, [
    el('p', { className: `text-xl font-semibold leading-7 ${strong ? 'text-brand-700' : 'text-stone-900'}`, text: String(value) }),
    el('p', { className: 'text-xs text-stone-600', text: label }),
  ]);

  async function change(button, transition) {
    if (transition.confirm) {
      const ok = await confirmDialog({ title: `${transition.label}?`, message: transition.confirm, confirmLabel: transition.label });
      if (!ok) return;
    }
    if (await runAction(button, () => setProductStatus(product.id, transition.to), { success: `Đã chuyển sang "${PRODUCT_STATUS[transition.to].label}"` })) await onChanged();
  }

  const actions = TRANSITIONS[product.status].map((transition) => {
    const blocked = transition.needsReady && !ready;
    const button = Button({ label: transition.label, variant: transition.variant ?? 'primary', disabled: blocked });
    button.addEventListener('click', () => change(button, transition));
    return button;
  });

  // Nhập kho nhanh (điều chỉnh đầy đủ nằm ở mục Tồn kho)
  const canImport = !(product.sale_type === 'UNIQUE' && stock.on_hand >= 1);
  const quantityInput = el('input', {
    className: CONTROL_CLASS,
    attrs: { type: 'number', min: 1, step: 1, placeholder: 'Số lượng', 'aria-label': 'Số lượng nhập thêm' },
  });
  const importButton = Button({ label: 'Nhập kho', variant: 'secondary' });
  importButton.addEventListener('click', () => {
    const quantity = Number(quantityInput.value);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      showToast('Số lượng nhập phải là số nguyên lớn hơn 0.', 'error');
      return;
    }
    runAction(importButton, () => adjustStock(product.id, 'IMPORT', quantity, 'Nhập kho từ trang quản lý sản phẩm'), { success: `Đã nhập thêm ${quantity} sản phẩm` })
      .then((ok) => ok && onChanged());
  });

  return Section('status-title', 'Trạng thái và kho', 'box', [el('div', { className: 'space-y-3' }, [
      el('div', { className: 'flex flex-wrap items-center gap-x-2 gap-y-1.5' }, [
        el('span', { className: 'text-sm text-stone-600', text: 'Điều kiện đăng bán:' }),
        el('ul', { className: 'flex flex-wrap gap-1.5', attrs: { 'aria-label': 'Điều kiện đăng bán' } }, [
          checkItem(missing.length === 0, missing.length === 0 ? 'Đủ thuộc tính bắt buộc' : `Thuộc tính bắt buộc còn thiếu: ${missing.join(', ')}`),
          checkItem(imageCount > 0, imageCount > 0 ? `Có ${imageCount} ảnh` : 'Có ít nhất 1 ảnh'),
        ]),
      ]),
      !ready && ['DRAFT', 'HIDDEN'].includes(product.status)
        ? el('p', { className: 'text-xs text-stone-500', text: 'Bổ sung rồi bấm "Lưu thay đổi" hoặc tải ảnh; nút đăng bán sẽ sáng lên.' })
        : null,
      el('div', { className: 'flex flex-wrap gap-2' }, actions),
      el('div', { className: 'grid grid-cols-3 divide-x divide-earth-300/50 rounded-xl bg-cream-100 py-2' }, [
        stat(stock.on_hand, 'Tồn kho'),
        stat(stock.reserved, 'Đang giữ cho đơn'),
        stat(Math.max(0, stock.on_hand - stock.reserved), 'Còn bán', true),
      ]),
      canImport ? el('div', { className: 'flex flex-wrap items-center gap-2' }, [
        el('span', { className: 'text-sm text-stone-600', text: 'Nhập thêm:' }),
        el('div', { className: 'w-28' }, [quantityInput]), // CONTROL_CLASS có w-full nên bọc khung để ô nhỏ lại
        importButton,
        product.sale_type === 'UNIQUE' ? el('span', { className: 'text-xs text-stone-500', text: 'Độc bản chỉ có tối đa 1 chiếc.' }) : null,
      ]) : null,
    ]),
  ]);
}
