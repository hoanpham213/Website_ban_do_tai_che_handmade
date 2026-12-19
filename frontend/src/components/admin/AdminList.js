// Danh sách có tìm / lọc / phân trang dùng chung cho các trang quản trị (Đơn hàng, Người dùng, Đánh giá, Sản phẩm).
import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { PAGE_SIZE } from '../../config/constants.js';
import { LoadingSkeleton, ErrorState } from '../common/States.js';
import { Pagination } from '../common/Display.js';
import { foldText } from '../../lib/text.js';
import { Button } from '../ui/Button.js';
import { CARD_GRID_CLASS, SectionHeader } from './AdminCard.js';

/** Ô viền nét đứt báo danh sách trống. */
export const EmptyNote = (text, className = 'py-10') => el('p', { className: `rounded-2xl border border-dashed border-earth-300 ${className} text-center text-stone-600`, text });

/**
 * @param {{ state: { page: number }, fetch: (state) => Promise<{ items: any[], total: number }>,
 *           renderItem: (item) => Node, unit: string, emptyText: string, filteredEmptyText: string,
 *           isFiltered: (state) => boolean, gridClass?: string, skeletonCount?: number, onApply?: (state) => void }} options
 *   state: bộ lọc hiện tại (phải có page); apply() gộp thay đổi vào đây rồi tải lại.
 *   onApply: gọi sau mỗi lần đổi bộ lọc (ví dụ ghi bộ lọc lên URL).
 * @returns {{ element: HTMLElement, load: () => Promise<void>, apply: (changes: object) => void }}
 */
export function AdminList({ state, fetch, renderItem, unit, emptyText, filteredEmptyText, isFiltered, gridClass = CARD_GRID_CLASS, skeletonCount = 4, onApply }) {
  const element = el('div', { className: 'space-y-4' });
  let requestId = 0; // bỏ kết quả cũ khi đổi bộ lọc liên tục

  async function load() {
    const current = ++requestId;
    render(element, LoadingSkeleton({ count: skeletonCount }));
    try {
      const { items, total } = await fetch(state);
      if (current !== requestId) return;
      if (items.length === 0) {
        render(element, EmptyNote(isFiltered(state) ? filteredEmptyText : emptyText));
        return;
      }
      render(element,
        el('p', { className: 'text-sm text-stone-600', text: `${total} ${unit}` }),
        el('ul', { className: gridClass }, items.map(renderItem)),
        Pagination({ page: state.page, total, pageSize: PAGE_SIZE, onChange: (page) => apply({ page }) }));
    } catch (error) {
      if (current !== requestId) return;
      render(element, ErrorState({ message: toUserMessage(error), onRetry: load }));
    }
  }

  /** Đổi bộ lọc rồi tải lại; không truyền page thì về trang 1. */
  function apply(changes) {
    Object.assign(state, changes, { page: changes.page ?? 1 });
    onApply?.(state);
    load();
  }

  return { element, load, apply, state };
}

/**
 * Khu thẻ có tiêu đề + số lượng + nút thêm, tải một lần rồi lọc ngay trên trình duyệt (Danh mục, Thuộc tính).
 * @param {{ id: string, title: string, addLabel: string, onAdd: (reload) => void, fetch: () => Promise<any[]>,
 *           searchText: (row) => string, renderCard: (row, reload) => Node, emptyText: string, filteredEmptyText: string }} options
 * @returns {{ element: HTMLElement, setKeyword: (value: string) => void }}
 */
export function CardSection({ id, title, addLabel, onAdd, fetch, searchText, renderCard, emptyText, filteredEmptyText }) {
  let rows = [];
  let keyword = '';
  const header = el('div');
  const body = el('div');

  function draw() {
    const list = rows.filter((row) => !keyword || foldText(searchText(row)).includes(keyword));
    render(header, SectionHeader({ title, id, count: list.length, action: Button({ label: addLabel, onClick: () => onAdd(load) }) }));
    render(body, list.length === 0
      ? EmptyNote(rows.length === 0 ? emptyText : filteredEmptyText, 'py-8')
      : el('ul', { className: CARD_GRID_CLASS }, list.map((row) => renderCard(row, load))));
  }

  async function load() {
    if (rows.length === 0) render(body, LoadingSkeleton({ count: 3 }));
    try {
      rows = await fetch();
      draw();
    } catch (error) {
      render(body, ErrorState({ message: toUserMessage(error), onRetry: load }));
    }
  }

  load();
  return {
    element: el('section', { className: 'space-y-4', attrs: { 'aria-labelledby': id } }, [header, body]),
    setKeyword(value) { keyword = foldText(value); draw(); },
  };
}
