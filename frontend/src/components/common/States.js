// Các trạng thái hiển thị dùng chung: đang tải, rỗng, lỗi; và loadInto() gói cả 3 trạng thái cho một khung nội dung.
import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { Button } from '../ui/Button.js';
import { PRODUCT_GRID_CLASS } from '../product/ProductCard.js';

/** Khung xương khi đang tải. variant: 'cards' | 'lines' */
export function LoadingSkeleton({ variant = 'lines', count = 3 } = {}) {
  const items = Array.from({ length: count }, () =>
    variant === 'cards'
      ? el('div', { className: 'aspect-square animate-pulse bg-cream-200' })
      : el('div', { className: 'h-4 w-full animate-pulse rounded bg-cream-200' }),
  );
  return el('div', {
    className: variant === 'cards' ? PRODUCT_GRID_CLASS : 'space-y-3',
    attrs: { 'aria-busy': 'true', 'aria-label': 'Đang tải' },
  }, items);
}

export function EmptyState({ title, message, action } = {}) {
  return el('div', { className: 'rounded-xl border border-dashed border-earth-300 bg-white px-6 py-10 text-center' }, [
    el('p', { className: 'font-medium text-stone-800', text: title ?? 'Chưa có dữ liệu' }),
    message ? el('p', { className: 'mt-1 text-sm text-stone-500', text: message }) : null,
    action ? el('div', { className: 'mt-4' }, [action]) : null,
  ]);
}

export function ErrorState({ message, onRetry } = {}) {
  return el('div', { className: 'rounded-xl border border-red-200 bg-red-50 px-6 py-8 text-center', attrs: { role: 'alert' } }, [
    el('p', { className: 'font-medium text-red-800', text: message ?? 'Không tải được dữ liệu.' }),
    onRetry ? el('div', { className: 'mt-4' }, [Button({ label: 'Thử lại', variant: 'secondary', onClick: onRetry })]) : null,
  ]);
}

const isEmptyData = (data) => (Array.isArray(data) ? data.length === 0 : Array.isArray(data?.items) ? data.items.length === 0 : !data);

/**
 * Tải dữ liệu rồi vẽ vào khung, lo sẵn 3 trạng thái: đang tải (khung xương) → rỗng → lỗi (có nút Thử lại).
 * Các danh sách trên site dùng hàm này thay vì tự viết try / catch.
 * @param {HTMLElement} container
 * @param {{ load: () => Promise<any>,
 *           draw: (data: any) => Node|Node[]|void|Promise<Node|Node[]|void>,
 *           empty?: { title?: string, message?: string, action?: Node } | ((data: any) => Node|null),
 *           skeleton?: (() => Node) | null, keep?: boolean }} options
 *   draw: trả về node thì vẽ vào khung; tự vẽ thì không cần trả gì.
 *   empty: dữ liệu rỗng (mảng rỗng, { items: [] } hoặc null) thì hiện EmptyState với nội dung này; bỏ trống thì vẫn gọi draw.
 *   keep: tải lại mà khung đang có nội dung thì giữ nguyên, không hiện khung xương (tránh nháy trang).
 * @returns {() => Promise<void>} hàm tải (gọi lại để tải lại)
 */
export function loadInto(container, { load, draw, empty, skeleton = () => LoadingSkeleton(), keep = false }) {
  async function reload() {
    if (skeleton && !(keep && container.hasChildNodes())) render(container, skeleton());
    try {
      const data = await load();
      if (empty && isEmptyData(data)) {
        render(container, typeof empty === 'function' ? empty(data) : EmptyState(empty));
        return;
      }
      const nodes = await draw(data);
      if (nodes) render(container, ...[].concat(nodes));
    } catch (error) {
      render(container, ErrorState({ message: toUserMessage(error), onRetry: reload }));
    }
  }
  return reload;
}
