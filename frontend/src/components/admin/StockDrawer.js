import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { formatDateTime } from '../../lib/format.js';
import { adjustStock, listInventoryTransactions } from '../../services/admin.js';
import { getImageUrl, getPrimaryImagePath } from '../../services/products.js';
import { PRODUCT_STATUS, LOW_STOCK_THRESHOLD } from '../../config/constants.js';
import { FormField, setFieldError, clearFormErrors } from '../ui/FormField.js';
import { Button, runWithLoading } from '../ui/Button.js';
import { openDrawer } from '../ui/Drawer.js';
import { showToast } from '../ui/Toast.js';
import { LoadingSkeleton, ErrorState } from '../common/States.js';
import { StatusBadge } from '../common/Display.js';
import { SECTION_CLASS, SectionTitle } from './fields.js';
import { SummaryHero } from './SummaryHero.js';

const NOTE_MAX_LENGTH = 255;

// Thông báo của mã lỗi này trong errors.js viết cho khách; ở trang quản trị cần nói khác
const stockError = (error) => (error?.message === 'UNIQUE_MAX_ONE'
  ? 'Sản phẩm độc bản chỉ có tối đa 1 chiếc trong kho.'
  : toUserMessage(error));

const MODES = {
  IMPORT: { tab: 'Nhập thêm', label: 'Số lượng nhập thêm', hint: 'Số nguyên lớn hơn 0.', submit: 'Nhập kho', noteLabel: 'Ghi chú' },
  ADJUST: { tab: 'Điều chỉnh', label: 'Số lượng thay đổi', hint: 'Số âm để giảm (hỏng, mất), số dương để tăng.', submit: 'Lưu điều chỉnh', noteLabel: 'Lý do' },
};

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
  return el('li', { className: 'flex gap-3 py-2.5 text-sm' }, [
    el('span', { className: 'w-12 shrink-0 text-right font-semibold text-stone-900', text: amount }),
    el('div', { className: 'min-w-0 flex-1' }, [
      el('p', { className: 'text-stone-800', text: meta.label }),
      el('p', { className: 'text-xs text-stone-500', text: [formatDateTime(tx.created_at), detail].filter(Boolean).join(' · ') }),
      tx.note ? el('p', { className: 'whitespace-pre-line text-xs text-stone-600', text: tx.note }) : null,
    ]),
  ]);
}

const stat = (value, label, tone = 'text-stone-900') => el('div', { className: 'px-2 text-center' }, [
  el('p', { className: `text-xl font-semibold leading-7 ${tone}`, text: String(value) }),
  el('p', { className: 'text-xs text-stone-600', text: label }),
]);

/**
 * Ngăn kéo quản lý kho của một sản phẩm: số lượng hiện tại, nhập thêm / điều chỉnh, lịch sử thay đổi.
 * Database (admin_adjust_stock) kiểm tra lại mọi điều kiện và ghi nhật ký.
 * @param {{ product: { id, name, sale_type, status, onHand, reserved, product_images? }, onChanged?: () => void, onClose?: () => void }} props
 */
export function openStockDrawer({ product, onChanged, onClose }) {
  let current = { ...product };
  const canImport = () => !(current.sale_type === 'UNIQUE' && current.onHand >= 1);
  let mode = canImport() ? 'IMPORT' : 'ADJUST';

  const heroHost = el('div');
  const statsHost = el('div');
  const formHost = el('div');
  const historyHost = el('div');

  function drawHero() {
    const path = getPrimaryImagePath(current);
    render(heroHost, SummaryHero({
      imageUrl: path ? getImageUrl(path) : null,
      icon: 'box',
      title: current.name,
      subtitle: current.sale_type === 'UNIQUE' ? 'Độc bản · tối đa 1 chiếc' : 'Bán nhiều chiếc',
      badge: StatusBadge({ status: current.status, statusMap: PRODUCT_STATUS }),
      link: { href: `/admin/products.html?id=${current.id}`, label: 'Sửa sản phẩm' },
    }));
  }

  function drawStats() {
    const available = Math.max(0, current.onHand - current.reserved);
    const tone = available === 0 ? 'text-red-700' : available <= LOW_STOCK_THRESHOLD ? 'text-amber-700' : 'text-brand-700';
    render(statsHost, el('div', { className: 'grid grid-cols-3 divide-x divide-earth-300/50 rounded-xl bg-cream-100 py-2' }, [
      stat(current.onHand, 'Tồn kho'),
      stat(current.reserved, 'Đang giữ cho đơn'),
      stat(available, 'Còn bán', tone),
    ]));
  }

  function modeSwitch() {
    return el('div', { className: 'inline-flex rounded-full bg-cream-100 p-1', attrs: { role: 'group', 'aria-label': 'Loại thay đổi' } },
      Object.entries(MODES).map(([key, item]) => el('button', {
        className: `min-h-9 rounded-full px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${key === mode ? 'bg-brand-700 text-white' : 'text-stone-700 hover:bg-cream-200'}`,
        text: item.tab,
        attrs: { type: 'button', 'aria-pressed': String(key === mode), disabled: key === 'IMPORT' && !canImport() },
        on: { click: () => { if (key !== mode) { mode = key; drawForm(); } } },
      })));
  }

  function drawForm() {
    const config = MODES[mode];
    const preview = el('p', { className: 'text-sm text-stone-700 empty:hidden', attrs: { 'aria-live': 'polite' } });
    const formError = el('p', { className: 'text-sm text-red-700', attrs: { role: 'alert' } });
    const submit = Button({ label: config.submit, type: 'submit' });
    const form = el('form', { className: 'space-y-3', attrs: { novalidate: true } }, [
      modeSwitch(),
      FormField({ name: 'quantity', label: config.label, type: 'number', required: true, hint: config.hint }),
      preview,
      FormField({ name: 'note', label: config.noteLabel, required: mode === 'ADJUST', maxLength: NOTE_MAX_LENGTH, multiline: true }),
      formError,
      el('div', { className: 'flex flex-wrap items-center justify-between gap-2' }, [
        el('p', { className: 'text-xs text-stone-500', text: current.sale_type === 'UNIQUE' ? 'Độc bản chỉ có tối đa 1 chiếc.' : '' }),
        submit,
      ]),
    ]);
    const f = form.elements;
    f.quantity.step = '1';
    f.note.rows = 2;
    f.note.classList.replace('min-h-24', 'min-h-16');
    if (mode === 'IMPORT') f.quantity.min = '1';

    // Kiểm tra trên trình duyệt để báo sớm; database vẫn là nơi quyết định
    function check() {
      const quantity = Number(f.quantity.value);
      if (f.quantity.value.trim() === '' || !Number.isInteger(quantity) || quantity === 0 || (mode === 'IMPORT' && quantity < 0)) {
        return { error: mode === 'IMPORT' ? 'Số lượng nhập phải là số nguyên lớn hơn 0.' : 'Nhập số nguyên khác 0.' };
      }
      const next = current.onHand + quantity;
      if (next < current.reserved) return { error: `Tồn sau điều chỉnh (${next}) thấp hơn số đang giữ cho đơn (${current.reserved}).` };
      if (current.sale_type === 'UNIQUE' && next > 1) return { error: 'Sản phẩm độc bản chỉ có tối đa 1 chiếc trong kho.' };
      return { quantity, next };
    }
    f.quantity.addEventListener('input', () => {
      const result = check();
      preview.textContent = result.error ? '' : `Tồn sau khi lưu: ${result.next} · còn bán: ${result.next - current.reserved}`;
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
          const newOnHand = await adjustStock(current.id, mode, result.quantity, note);
          current = { ...current, onHand: newOnHand };
          showToast(`Đã cập nhật kho: còn ${newOnHand}`, 'success');
          if (!canImport()) mode = 'ADJUST';
          drawStats();
          drawForm();
          loadHistory();
          onChanged?.();
        } catch (error) {
          formError.textContent = stockError(error);
        }
      }, 'Đang lưu...');
    });

    render(formHost, form);
  }

  async function loadHistory() {
    if (!historyHost.hasChildNodes()) render(historyHost, LoadingSkeleton({ count: 3 }));
    try {
      const rows = await listInventoryTransactions(current.id);
      render(historyHost, rows.length === 0
        ? el('p', { className: 'text-sm text-stone-500', text: 'Chưa có thay đổi kho nào.' })
        : el('ul', { className: 'divide-y divide-earth-300/40' }, rows.map(TransactionRow)));
    } catch (error) {
      render(historyHost, ErrorState({ message: toUserMessage(error), onRetry: loadHistory }));
    }
  }

  drawHero();
  drawStats();
  drawForm();
  loadHistory();

  const section = (id, title, icon, children) => el('section', { className: SECTION_CLASS, attrs: { 'aria-labelledby': id } }, [SectionTitle(title, id, icon), ...children]);
  return openDrawer({
    title: 'Quản lý kho',
    content: el('div', { className: 'space-y-4' }, [
      heroHost,
      section('stock-count-title', 'Số lượng', 'box', [statsHost]),
      section('stock-change-title', 'Thay đổi tồn kho', 'filter', [formHost]),
      section('stock-history-title', 'Lịch sử gần đây', 'clock', [historyHost]),
    ]),
    onClose,
  });
}
