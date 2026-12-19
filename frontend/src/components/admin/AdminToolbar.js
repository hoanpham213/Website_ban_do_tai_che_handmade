import { el } from '../../lib/dom.js';
import { SearchInput } from '../ui/SearchInput.js';
import { Dropdown } from '../ui/Dropdown.js';

/**
 * Khung tìm kiếm (+ lọc) dùng chung cho các trang quản trị: giống thanh lọc trang cửa hàng
 * (khung bo tròn, ô tìm kiếm có kính lúp, Dropdown dùng chung). Lọc ngay trong lúc gõ, không cần bấm Enter.
 * @param {{ placeholder: string, ariaLabel?: string, onSearch: (keyword: string) => void, debounce?: number,
 *           filter?: FilterOption, filters?: FilterOption[] }} props
 *   FilterOption: { ariaLabel: string, value: string, options: Array<{value: string, label: string}>, onChange: (value: string) => void }
 *   filters: tối đa 2 ô lọc. debounce (ms): chờ người dùng ngừng gõ rồi mới gọi onSearch (dùng khi mỗi lần tìm là một request).
 */
export function SearchToolbar({ placeholder, ariaLabel = 'Tìm kiếm', onSearch, debounce = 0, filter, filters }) {
  const list = filters ?? (filter ? [filter] : []);
  let timer = null;
  const search = SearchInput({
    placeholder,
    ariaLabel,
    onInput: () => {
      clearTimeout(timer);
      const run = () => onSearch(search.input.value.trim());
      if (debounce > 0) timer = setTimeout(run, debounce); else run();
    },
  });
  if (list.length === 2) search.element.classList.add('sm:col-span-2', 'lg:col-span-1');
  const dropdowns = list.map((item) => {
    const dropdown = Dropdown({ ariaLabel: item.ariaLabel, value: item.value, options: item.options, align: 'right' });
    dropdown.addEventListener('change', () => item.onChange(dropdown.value));
    return dropdown;
  });

  // Class viết đủ (không ghép chuỗi) để Tailwind nhận diện được
  const columns = ['', 'sm:grid-cols-[minmax(0,1fr)_14rem]', 'sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_12rem_12rem]'][list.length];
  return el('div', { className: 'rounded-3xl bg-white/95 p-3 shadow-sm ring-1 ring-cream-200 sm:p-4' }, [
    el('form', {
      className: `grid grid-cols-1 gap-3 ${columns}`,
      attrs: { role: 'search' },
      on: { submit: (event) => event.preventDefault() },
    }, [search.element, ...dropdowns]),
  ]);
}
