import { el } from '../../lib/dom.js';
import { ADMIN_TABS } from '../../config/admin-nav.js';
import { Breadcrumb } from '../common/Breadcrumb.js';

/**
 * Đường dẫn của một tab: "Khách hàng › Đánh giá". Tab đầu trùng tên nhóm (Sản phẩm) thì chỉ hiện "Sản phẩm".
 * @param {keyof typeof ADMIN_TABS} group
 * @param {string} tabKey
 */
export function AdminTabBreadcrumb(group, tabKey) {
  const { label, tabs } = ADMIN_TABS[group];
  const tab = tabs.find((item) => item.key === tabKey);
  const items = tab.label === label
    ? [{ label }]
    : [{ label, href: tabs[0].href }, { label: tab.label }];
  return Breadcrumb({ items });
}

/** Thanh tab của một nhóm; tab đang mở được tô đậm. Mỗi tab là một trang riêng (liên kết thường). */
export function AdminTabs(group, currentKey) {
  return el('nav', { className: 'mb-3 flex flex-wrap gap-1.5', attrs: { 'aria-label': ADMIN_TABS[group].label } },
    ADMIN_TABS[group].tabs.map((tab) => el('a', {
      className: `inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-medium ${tab.key === currentKey ? 'bg-cream-200 font-semibold text-brand-800 ring-1 ring-earth-300' : 'text-stone-700 ring-1 ring-cream-200 hover:bg-cream-100'}`,
      text: tab.label,
      attrs: { href: tab.href, 'aria-current': tab.key === currentKey ? 'page' : null },
    })));
}

/** Tab dạng nút (đổi nội dung ngay trên trang, không chuyển trang); cùng kiểu với AdminTabs. Gọi lại hàm này để vẽ lại khi đổi tab. */
export function TabButtons({ label, tabs, current, onChange }) {
  return el('div', { className: 'mb-3 flex flex-wrap gap-1.5', attrs: { role: 'group', 'aria-label': label } },
    tabs.map((tab) => el('button', {
      className: `inline-flex min-h-9 cursor-pointer items-center rounded-full px-3.5 text-sm font-medium ${tab.key === current ? 'bg-cream-200 font-semibold text-brand-800 ring-1 ring-earth-300' : 'text-stone-700 ring-1 ring-cream-200 hover:bg-cream-100'}`,
      text: tab.label,
      attrs: { type: 'button', 'aria-pressed': String(tab.key === current) },
      on: { click: () => onChange(tab.key) },
    })));
}
