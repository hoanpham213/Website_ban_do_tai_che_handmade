import { el } from '../../lib/dom.js';
import { foldText } from '../../lib/text.js';
import { Icon } from './Icon.js';

let nextId = 0;

/**
 * Ô chọn có thanh tìm kiếm, dùng cho danh sách dài (ví dụ phường / xã). Giao diện cùng kiểu Dropdown dạng ô nhập.
 * Tìm không phân biệt hoa thường và dấu tiếng Việt ("ben nghe" khớp "Bến Nghé").
 *
 * - options: [{ value, label }]  (value so sánh dạng chuỗi)
 * - value: giá trị đang chọn ('' = chưa chọn, hiện placeholder)
 * - onChange(value): gọi khi người dùng chọn; phần tử trả về cũng phát sự kiện "change"
 * - id: gắn vào nút bấm để <label for="id"> trỏ tới được; ariaLabel: tên đọc cho trình đọc màn hình
 *
 * Phần tử trả về có: `value` (đọc/ghi, gán không phát "change"), `disabled` (đọc/ghi),
 * `setOptions(options, value = '')` đổi cả danh sách, `setPlaceholder(text)`.
 * Bàn phím: Enter/Space/↑/↓ mở; trong ô tìm: ↑ ↓ di chuyển, Enter chọn, Esc đóng, Tab đóng.
 */
export function SearchSelect({
  options = [], value = '', placeholder = 'Chọn...', searchPlaceholder = 'Tìm...', emptyText = 'Không tìm thấy',
  onChange, id: triggerId, ariaLabel, disabled: startDisabled = false,
}) {
  const id = `ss-${nextId++}`;
  let items = options;
  let shown = items; // danh sách sau khi lọc
  let current = String(value);
  let placeholderText = placeholder;
  let activeIndex = 0;
  let open = false;
  let disabled = false;

  const labelText = el('span', { className: 'truncate' });
  const chevron = Icon({ name: 'chevron', className: 'text-xs text-stone-500 transition-transform duration-200' });
  const trigger = el('button', {
    className: 'flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-lg border border-stone-300 bg-white px-3 text-left text-base text-stone-800 transition '
      + 'hover:border-brand-500 focus-visible:border-brand-600 focus-visible:ring-2 focus-visible:ring-brand-600/30 '
      + 'disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-500 disabled:hover:border-stone-300 aria-[invalid=true]:border-red-600',
    attrs: { id: triggerId, type: 'button', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-controls': `${id}-list`, 'aria-label': ariaLabel },
  }, [labelText, chevron]);

  const search = el('input', {
    className: 'block min-h-10 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm placeholder:text-stone-400 focus:border-brand-600',
    attrs: { type: 'text', autocomplete: 'off', placeholder: searchPlaceholder, 'aria-label': searchPlaceholder, role: 'combobox', 'aria-expanded': 'true', 'aria-controls': `${id}-list`, 'aria-autocomplete': 'list' },
  });
  const list = el('ul', { className: 'mt-1 max-h-60 overflow-auto outline-none', attrs: { id: `${id}-list`, role: 'listbox', 'aria-label': ariaLabel } });
  const panel = el('div', { className: 'absolute left-0 z-40 mt-2 hidden w-full min-w-56 rounded-2xl bg-cream-50 p-2 shadow-xl ring-1 ring-earth-300/60' }, [search, list]);
  const root = el('div', { className: 'relative' }, [trigger, panel]);

  const indexOfValue = (v) => items.findIndex((item) => String(item.value) === String(v));

  function paintTrigger() {
    const selected = items[indexOfValue(current)];
    labelText.textContent = selected ? selected.label : placeholderText;
    labelText.classList.toggle('text-stone-400', !selected);
  }

  function paintList() {
    list.replaceChildren(...(shown.length === 0
      ? [el('li', { className: 'px-3 py-2 text-sm text-stone-500', text: emptyText, attrs: { role: 'presentation' } })]
      : shown.map((item, i) => {
        const isSelected = String(item.value) === current;
        return el('li', {
          className: `flex cursor-pointer items-center justify-between gap-4 rounded-xl px-3 py-1.5 text-sm ${i === activeIndex ? 'bg-cream-100' : ''} `
            + (isSelected ? 'font-semibold text-brand-700' : 'text-stone-800'),
          attrs: { id: `${id}-opt-${i}`, role: 'option', 'aria-selected': isSelected ? 'true' : 'false' },
          on: {
            mousedown: (event) => event.preventDefault(), // giữ focus ở ô tìm
            click: () => choose(i),
            mousemove: () => { if (activeIndex !== i) setActive(i, false); },
          },
        }, [el('span', { text: item.label }), isSelected ? Icon({ name: 'check', className: 'text-xs' }) : null]);
      })));
    if (shown.length > 0) search.setAttribute('aria-activedescendant', `${id}-opt-${activeIndex}`);
    else search.removeAttribute('aria-activedescendant');
  }

  function setActive(i, scroll = true) {
    if (shown.length === 0) return;
    activeIndex = Math.max(0, Math.min(shown.length - 1, i));
    paintList();
    if (scroll) list.children[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }

  function applyFilter() {
    const query = foldText(search.value);
    shown = query ? items.filter((item) => foldText(item.label).includes(query)) : items;
    activeIndex = 0;
    paintList();
  }

  function onOutside(event) {
    if (!root.contains(event.target)) close(false);
  }

  function openPanel() {
    if (open || disabled || items.length === 0) return;
    open = true;
    search.value = '';
    shown = items;
    activeIndex = Math.max(0, indexOfValue(current));
    panel.classList.remove('hidden');
    trigger.setAttribute('aria-expanded', 'true');
    chevron.classList.add('rotate-180');
    paintList();
    search.focus({ preventScroll: true });
    list.children[activeIndex]?.scrollIntoView({ block: 'nearest' });
    document.addEventListener('pointerdown', onOutside);
  }

  function close(returnFocus) {
    if (!open) return;
    open = false;
    panel.classList.add('hidden');
    trigger.setAttribute('aria-expanded', 'false');
    chevron.classList.remove('rotate-180');
    document.removeEventListener('pointerdown', onOutside);
    if (returnFocus) trigger.focus();
  }

  function choose(i) {
    const item = shown[i];
    if (!item) return;
    const next = String(item.value);
    const changed = next !== current;
    current = next;
    paintTrigger();
    close(true);
    if (changed) {
      onChange?.(current);
      root.dispatchEvent(new Event('change'));
    }
  }

  trigger.addEventListener('mousedown', (event) => event.preventDefault());
  trigger.addEventListener('click', () => (open ? close(true) : openPanel()));
  trigger.addEventListener('keydown', (event) => {
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); openPanel(); }
  });
  search.addEventListener('input', applyFilter);
  search.addEventListener('keydown', (event) => {
    const keys = {
      ArrowDown: () => setActive(activeIndex + 1),
      ArrowUp: () => setActive(activeIndex - 1),
      Enter: () => choose(activeIndex),
      Escape: () => close(true),
      Tab: () => close(false),
    };
    const action = keys[event.key];
    if (!action) return;
    if (event.key !== 'Tab') event.preventDefault();
    action();
  });

  Object.defineProperty(root, 'disabled', {
    get: () => disabled,
    set: (v) => { disabled = Boolean(v); trigger.disabled = disabled; if (disabled) close(false); },
  });
  Object.defineProperty(root, 'value', {
    get: () => current,
    set: (v) => { current = String(v ?? ''); paintTrigger(); },
  });
  root.setOptions = (nextOptions, nextValue = '') => {
    items = nextOptions;
    shown = items;
    current = String(nextValue ?? '');
    paintTrigger();
  };
  root.setPlaceholder = (text) => { placeholderText = text; paintTrigger(); };

  root.disabled = startDisabled;
  paintTrigger();
  return root;
}
