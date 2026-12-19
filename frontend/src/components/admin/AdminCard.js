import { el } from '../../lib/dom.js';
import { Icon } from '../ui/Icon.js';
import { PillButton } from '../ui/Button.js';

/** Lưới thẻ dùng cho danh mục / thuộc tính / đơn hàng / người dùng. */
export const CARD_GRID_CLASS = 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3';

/**
 * Thẻ thông tin ngắn có nút ở góc dưới phải.
 * @param {{ icon?: string, initial?: string, title: string, lines?: 1|2, meta?: string, badge?: Node|null, extra?: Node|null,
 *           note?: string|Node, actionLabel?: string, onEdit?: (() => void)|null }} props
 *   initial: chữ cái hiện trong ô tròn thay cho icon (dùng cho người dùng)
 *   lines: số dòng tối đa của tiêu đề (mặc định 1)
 *   note: chữ (hoặc nội dung) nằm cùng hàng với nút
 *   onEdit: không truyền thì không hiện nút
 */
export function AdminCard({ icon, initial, title, lines = 1, meta, badge = null, extra = null, note = '', actionLabel = 'Sửa', onEdit = null }) {
  const lead = initial
    ? el('span', { className: 'flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-base font-semibold uppercase text-brand-700', text: initial })
    : el('span', { className: 'flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700' }, [Icon({ name: icon })]);
  const noteNode = typeof note === 'string' ? (note ? el('p', { className: 'min-w-0 text-sm text-stone-600', text: note }) : el('span')) : note;
  return el('li', { className: 'flex flex-col gap-3 rounded-2xl border border-earth-300/70 bg-cream-50/70 p-4 shadow-sm transition hover:shadow-md' }, [
    el('div', { className: 'flex items-start gap-3' }, [
      lead,
      el('div', { className: 'min-w-0 flex-1' }, [
        el('p', { className: `${lines === 2 ? 'line-clamp-2' : 'line-clamp-1'} break-words text-base font-medium leading-6 text-stone-900`, text: title }),
        meta ? el('p', { className: 'truncate text-sm text-stone-600', text: meta }) : null,
      ]),
      badge ? el('div', { className: 'shrink-0' }, [badge]) : null,
    ]),
    extra,
    el('div', { className: 'mt-auto flex items-center justify-between gap-2' }, [
      noteNode,
      onEdit ? PillButton({ label: actionLabel, ariaLabel: `${actionLabel} ${title}`, onClick: onEdit }) : null,
    ]),
  ]);
}

/** Tiêu đề một khu (Danh mục, Thuộc tính) kèm số lượng và nút thêm. */
export function SectionHeader({ title, id, count, action }) {
  return el('div', { className: 'flex flex-wrap items-center justify-between gap-3' }, [
    el('h2', { className: 'flex items-baseline gap-2 text-xl font-semibold text-stone-900', attrs: { id } }, [
      el('span', { text: title }),
      count === undefined ? null : el('span', { className: 'text-sm font-normal text-stone-500', text: String(count) }),
    ]),
    action,
  ]);
}
