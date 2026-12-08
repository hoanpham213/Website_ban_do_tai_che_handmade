import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { formatDateTime } from '../../lib/format.js';
import { adjustStock, listInventoryTransactions } from '../../services/admin.js';
import { FormField, setFieldError, clearFormErrors } from '../ui/FormField.js';
import { Button, runWithLoading } from '../ui/Button.js';
import { openModal } from '../ui/Modal.js';
import { showToast } from '../ui/Toast.js';
import { LoadingSkeleton, ErrorState } from '../common/States.js';

const NOTE_MAX_LENGTH = 255;

// Thông báo của mã lỗi này trong errors.js viết cho khách; ở trang quản trị cần nói khác
const stockError = (error) => (error?.message === 'UNIQUE_MAX_ONE'
  ? 'Sản phẩm độc bản chỉ có tối đa 1 chiếc trong kho.'
  : toUserMessage(error));

const MODES = {
  IMPORT: { title: 'Nhập kho', label: 'Số lượng nhập thêm', hint: 'Số nguyên lớn hơn 0.' },
  ADJUST: { title: 'Điều chỉnh kho', label: 'Số lượng thay đổi', hint: 'Số âm để giảm (hỏng, mất, kiểm kê thiếu), số dương để tăng (kiểm kê thừa).' },
};

/**
 * Hộp nhập kho / điều chỉnh kho. Database (admin_adjust_stock) kiểm tra lại mọi điều kiện và ghi nhật ký.
 * @param {{ product: { id, name, sale_type, onHand, reserved }, mode: 'IMPORT'|'ADJUST', onDone: () => Promise<void> }} props
 */
export function openStockDialog({ product, mode, onDone }) {
  const config = MODES[mode];
  const preview = el('p', { className: 'text-sm text-stone-700', attrs: { 'aria-live': 'polite' } });
  const formError = el('p', { className: 'text-sm text-red-700', attrs: { role: 'alert' } });
  const submit = Button({ label: config.title, type: 'submit' });

  const form = el('form', { className: 'space-y-4', attrs: { novalidate: true } }, [
    el('p', { className: 'text-sm text-stone-600', text: `Hiện có ${product.onHand} · đang giữ cho đơn ${product.reserved}${product.sale_type === 'UNIQUE' ? ' · độc bản (tối đa 1 chiếc)' : ''}` }),
    FormField({ name: 'quantity', label: config.label, type: 'number', required: true, hint: config.hint }),
    preview,
    FormField({ name: 'note', label: mode === 'ADJUST' ? 'Lý do' : 'Ghi chú', required: mode === 'ADJUST', maxLength: NOTE_MAX_LENGTH, multiline: true,
      hint: mode === 'ADJUST' ? 'Bắt buộc, để sau này tra lại nhật ký kho.' : undefined }),
    formError,
    el('div', { className: 'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end' }, [
      Button({ label: 'Hủy', variant: 'ghost', onClick: () => modal.close() }),
      submit,
    ]),
  ]);
  const f = form.elements;
  f.quantity.step = '1';
  if (mode === 'IMPORT') f.quantity.min = '1';

  // Kiểm tra trên trình duyệt để báo sớm; database vẫn là nơi quyết định
  function check() {
    const quantity = Number(f.quantity.value);
    if (f.quantity.value.trim() === '' || !Number.isInteger(quantity) || quantity === 0 || (mode === 'IMPORT' && quantity < 0)) {
      return { error: mode === 'IMPORT' ? 'Số lượng nhập phải là số nguyên lớn hơn 0.' : 'Nhập số nguyên khác 0.' };
    }
    const next = product.onHand + quantity;
    if (next < product.reserved) return { error: `Tồn sau điều chỉnh (${next}) thấp hơn số đang giữ cho đơn (${product.reserved}).` };
    if (product.sale_type === 'UNIQUE' && next > 1) return { error: 'Sản phẩm độc bản chỉ có tối đa 1 chiếc trong kho.' };
    return { quantity, next };
  }
  f.quantity.addEventListener('input', () => {
    const result = check();
    preview.textContent = result.error ? '' : `Tồn sau khi lưu: ${result.next} · còn bán: ${result.next - product.reserved}`;
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clearFormErrors(form);
    formError.textContent = '';
    const result = check();
    const note = f.note.value.trim();
    let valid = true;
    if (result.error) { setFieldError(form, 'quantity', result.error); valid = false; }
    if (mode === 'ADJUST' && !note) { setFieldError(form, 'note', 'Vui lòng nhập lý do điều chỉnh.'); valid = false; }
    if (!valid) return;
    runWithLoading(submit, async () => {
      try {
        const newOnHand = await adjustStock(product.id, mode, result.quantity, note);
        modal.close();
        showToast(`Đã cập nhật kho: còn ${newOnHand}`, 'success');
        await onDone();
      } catch (error) {
        formError.textContent = stockError(error);
      }
    }, 'Đang lưu...');
  });

  const modal = openModal({ title: `${config.title}: ${product.name}`, content: form });
}

// Ý nghĩa từng loại giao dịch (quantity trong database luôn dương, trừ ADJUST)
const TX_TYPES = {
  IMPORT: { label: 'Nhập kho', sign: '+' },
  ADJUST: { label: 'Điều chỉnh', sign: '' },
  RESERVE: { label: 'Giữ cho đơn', sign: '' },
  RELEASE: { label: 'Bỏ giữ (đơn hủy)', sign: '' },
  SHIP: { label: 'Xuất kho giao hàng', sign: '−' },
};

function TransactionRow(tx) {
  const meta = TX_TYPES[tx.type] ?? { label: tx.type, sign: '' };
  const amount = tx.type === 'ADJUST' && tx.quantity > 0 ? `+${tx.quantity}` : `${meta.sign}${tx.quantity}`;
  const detail = [
    tx.orders?.order_code ? `Đơn ${tx.orders.order_code}` : null,
    tx.profiles?.full_name ? `bởi ${tx.profiles.full_name}` : null,
  ].filter(Boolean).join(' · ');
  return el('li', { className: 'flex gap-3 py-2 text-sm' }, [
    el('span', { className: 'w-14 shrink-0 text-right font-semibold text-stone-900', text: amount }),
    el('div', { className: 'min-w-0 flex-1' }, [
      el('p', { className: 'text-stone-800', text: meta.label }),
      el('p', { className: 'text-xs text-stone-500', text: [formatDateTime(tx.created_at), detail].filter(Boolean).join(' · ') }),
      tx.note ? el('p', { className: 'whitespace-pre-line text-xs text-stone-600', text: tx.note }) : null,
    ]),
  ]);
}

/** Hộp xem 50 thay đổi kho gần nhất của một sản phẩm. */
export function openHistoryDialog(product) {
  const body = el('div', { className: 'max-h-[60vh] overflow-y-auto' });
  const modal = openModal({
    title: `Lịch sử kho: ${product.name}`,
    content: el('div', { className: 'space-y-2' }, [
      el('p', { className: 'text-xs text-stone-500', text: '"Giữ cho đơn" và "Bỏ giữ" chỉ đổi số đang giữ, không đổi tồn. "Xuất kho" trừ cả tồn và số đang giữ.' }),
      body,
    ]),
    actions: [Button({ label: 'Đóng', variant: 'secondary', onClick: () => modal.close() })],
  });

  async function load() {
    render(body, LoadingSkeleton({ count: 3 }));
    try {
      const rows = await listInventoryTransactions(product.id);
      render(body, rows.length === 0
        ? el('p', { className: 'text-sm text-stone-500', text: 'Chưa có thay đổi kho nào.' })
        : el('ul', { className: 'divide-y divide-cream-200' }, rows.map(TransactionRow)));
    } catch (error) {
      render(body, ErrorState({ message: toUserMessage(error), onRetry: load }));
    }
  }
  load();
}
