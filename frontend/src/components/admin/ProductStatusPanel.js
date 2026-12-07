import { el } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { formatPrice } from '../../lib/format.js';
import { PRODUCT_STATUS } from '../../config/constants.js';
import { setProductStatus, adjustStock } from '../../services/admin.js';
import { StatusBadge } from '../common/Display.js';
import { Button, runWithLoading } from '../ui/Button.js';
import { FormField } from '../ui/FormField.js';
import { showToast } from '../ui/Toast.js';
import { confirmDialog } from '../common/ConfirmDialog.js';
import { CARD_CLASS, SectionTitle } from './fields.js';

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

const one = (value) => (Array.isArray(value) ? value[0] : value);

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

  const checkItem = (ok, text) => el('li', { className: 'flex gap-2 text-sm' }, [
    el('span', { className: ok ? 'font-bold text-brand-700' : 'font-bold text-red-700', text: ok ? '✓' : '✗', attrs: { 'aria-hidden': 'true' } }),
    el('span', { className: 'text-stone-700', text: `${ok ? '' : 'Chưa: '}${text}` }),
  ]);

  async function change(button, transition) {
    if (transition.confirm) {
      const ok = await confirmDialog({ title: `${transition.label}?`, message: transition.confirm, confirmLabel: transition.label });
      if (!ok) return;
    }
    runWithLoading(button, async () => {
      try {
        await setProductStatus(product.id, transition.to);
        showToast(`Đã chuyển sang "${PRODUCT_STATUS[transition.to].label}"`, 'success');
        await onChanged();
      } catch (error) {
        showToast(toUserMessage(error), 'error');
      }
    });
  }

  const actions = TRANSITIONS[product.status].map((transition) => {
    const blocked = transition.needsReady && !ready;
    const button = Button({ label: transition.label, variant: transition.variant ?? 'primary', disabled: blocked });
    button.addEventListener('click', () => change(button, transition));
    return button;
  });

  // Nhập kho nhanh (điều chỉnh đầy đủ nằm ở mục Tồn kho)
  const canImport = !(product.sale_type === 'UNIQUE' && stock.on_hand >= 1);
  const quantityField = FormField({ name: 'importQuantity', label: 'Nhập thêm số lượng', type: 'number', hint: product.sale_type === 'UNIQUE' ? 'Sản phẩm độc bản chỉ có tối đa 1 chiếc.' : undefined });
  const quantityInput = quantityField.querySelector('input');
  quantityInput.min = '1';
  quantityInput.step = '1';
  const importButton = Button({ label: 'Nhập kho', variant: 'secondary' });
  importButton.addEventListener('click', () => {
    const quantity = Number(quantityInput.value);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      showToast('Số lượng nhập phải là số nguyên lớn hơn 0.', 'error');
      return;
    }
    runWithLoading(importButton, async () => {
      try {
        await adjustStock(product.id, 'IMPORT', quantity, 'Nhập kho từ trang quản lý sản phẩm');
        showToast(`Đã nhập thêm ${quantity} sản phẩm`, 'success');
        await onChanged();
      } catch (error) {
        showToast(toUserMessage(error), 'error');
      }
    });
  });

  return el('section', { className: CARD_CLASS, attrs: { 'aria-labelledby': 'status-title' } }, [
    el('div', { className: 'flex flex-wrap items-center justify-between gap-2' }, [
      SectionTitle('Trạng thái và kho', 'status-title'),
      StatusBadge({ status: product.status, statusMap: PRODUCT_STATUS }),
    ]),
    el('p', { className: 'text-sm text-stone-600', text: `${product.name} · ${formatPrice(product.price)}` }),
    el('div', { className: 'space-y-1' }, [
      el('p', { className: 'text-sm font-medium text-stone-700', text: 'Điều kiện để đăng bán' }),
      el('ul', { className: 'space-y-1' }, [
        checkItem(missing.length === 0, missing.length === 0 ? 'Đủ thuộc tính bắt buộc' : `Thuộc tính bắt buộc còn thiếu: ${missing.join(', ')}`),
        checkItem(imageCount > 0, imageCount > 0 ? `Có ${imageCount} ảnh` : 'Có ít nhất 1 ảnh'),
      ]),
      !ready && ['DRAFT', 'HIDDEN'].includes(product.status)
        ? el('p', { className: 'text-xs text-stone-500', text: 'Bổ sung rồi bấm "Lưu thay đổi" / tải ảnh; nút đăng bán sẽ sáng lên.' })
        : null,
    ]),
    el('div', { className: 'flex flex-wrap gap-2' }, actions),
    el('div', { className: 'space-y-2 border-t border-cream-200 pt-4' }, [
      el('p', { className: 'text-sm text-stone-700', text: `Tồn kho: ${stock.on_hand} · đang giữ cho đơn: ${stock.reserved} · còn bán: ${Math.max(0, stock.on_hand - stock.reserved)}` }),
      canImport ? el('div', { className: 'flex flex-wrap items-end gap-2' }, [quantityField, importButton]) : null,
    ]),
  ]);
}
