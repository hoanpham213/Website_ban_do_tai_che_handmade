import { el } from '../../lib/dom.js';
import { foldText } from '../../lib/text.js';
import { Icon } from './Icon.js';

let nextId = 0;

// Kiểu nút bấm (class viết đủ để Tailwind nhận ra)
const TRIGGER_CLASS = {
  pill: 'min-h-12 rounded-full bg-white px-5 text-sm ring-1 ring-cream-200 hover:ring-brand-500 focus-visible:ring-2 focus-visible:ring-brand-600 disabled:cursor-not-allowed disabled:opacity-60',
  field: 'min-h-11 rounded-lg border border-stone-300 bg-white px-3 text-base hover:border-brand-500 focus-visible:border-brand-600 focus-visible:ring-2 focus-visible:ring-brand-600/30 disabled:cursor-not-allowed disabled:opacity-60',
  search: 'min-h-11 rounded-lg border border-stone-300 bg-white px-3 text-base hover:border-brand-500 focus-visible:border-brand-600 focus-visible:ring-2 focus-visible:ring-brand-600/30 '
    + 'disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-500 disabled:hover:border-stone-300 aria-[invalid=true]:border-red-600',
};

/**
 * Ô chọn dùng chung (thay cho <select> mặc định của trình duyệt, để danh sách đồng bộ với giao diện).
 *
 * - options: [{ value, label }]  (value so sánh dạng chuỗi)
 * - value: giá trị đang chọn
 * - onChange(value): gọi khi người dùng chọn; phần tử trả về cũng phát sự kiện "change" như <select>
 * - ariaLabel: tên đọc cho trình đọc màn hình; id: gắn vào nút bấm để <label for="id"> trỏ tới được
 * - align: 'left' | 'right' – cạnh mà danh sách bám vào (dùng 'right' khi dropdown nằm sát mép phải)
 * - className: class thêm cho khung ngoài (ví dụ độ rộng)
 * - variant: 'pill' (mặc định, viên thuốc như thanh lọc trang cửa hàng) | 'field' (ô nhập bo góc dùng trong form)
 * - placeholder: chữ xám hiện khi chưa chọn gì (không truyền thì hiện lựa chọn đầu tiên)
 * - searchable: có ô tìm kiếm phía trên danh sách (danh sách dài như phường / xã); tìm không phân biệt hoa thường và dấu
 *
 * Phần tử trả về dùng như <select>: `value` (đọc/ghi, gán không phát "change"), `disabled` (đọc/ghi),
 * thêm `setOptions(options, value = '')` để đổi cả danh sách và `setPlaceholder(text)`.
 * Bàn phím: Enter/Space/↑/↓ mở; ↑ ↓ di chuyển, Enter chọn, Esc đóng, Tab đóng (không có ô tìm: thêm Home End, Space chọn).
 */
export function Dropdown({
  options = [], value = '', onChange, ariaLabel, align = 'left', className = '', id: triggerId, disabled: startDisabled = false,
  variant = 'pill', placeholder, searchable = false, searchPlaceholder = 'Tìm...', emptyText = 'Không tìm thấy',
}) {
  const id = `dd-${nextId++}`;
  let items = options;
  let shown = items; // danh sách đang hiện (sau khi lọc bằng ô tìm)
  let current = String(value);
  let placeholderText = placeholder;
  let activeIndex = -1;
  let open = false;
  let disabled = false;
  const panelTone = variant === 'pill' ? 'bg-white ring-cream-200' : 'bg-cream-50 ring-earth-300/60';

  const labelText = el('span', { className: 'truncate' });
  const chevron = Icon({ name: 'chevron', className: 'text-xs text-stone-500 transition-transform duration-200' });
  const trigger = el('button', {
    className: `flex w-full cursor-pointer items-center justify-between gap-3 text-left text-stone-800 transition ${TRIGGER_CLASS[searchable ? 'search' : variant]}`,
    attrs: { id: triggerId, type: 'button', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-controls': `${id}-list`, 'aria-label': ariaLabel },
  }, [labelText, chevron]);

  const list = el('ul', {
    className: searchable
      ? 'mt-1 max-h-60 overflow-auto outline-none'
      : `absolute z-40 mt-2 hidden outline-none max-h-72 w-max min-w-full max-w-[85vw] overflow-auto rounded-2xl p-1 shadow-xl ring-1 ${panelTone} ${align === 'right' ? 'right-0' : 'left-0'}`,
    attrs: { id: `${id}-list`, role: 'listbox', tabindex: searchable ? null : '-1', 'aria-label': ariaLabel },
  });
  const search = searchable ? el('input', {
    className: 'block min-h-10 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm placeholder:text-stone-400 focus:border-brand-600',
    attrs: { type: 'text', autocomplete: 'off', placeholder: searchPlaceholder, 'aria-label': searchPlaceholder, role: 'combobox', 'aria-expanded': 'true', 'aria-controls': `${id}-list`, 'aria-autocomplete': 'list' },
  }) : null;
  // Có ô tìm: khung nổi chứa ô tìm + danh sách; không có: chính danh sách là khung nổi
  const panel = searchable
    ? el('div', { className: 'absolute left-0 z-40 mt-2 hidden w-full min-w-56 rounded-2xl bg-cream-50 p-2 shadow-xl ring-1 ring-earth-300/60' }, [search, list])
    : list;
  const focusTarget = search ?? list; // nơi giữ focus và nhận phím khi đang mở
  const root = el('div', { className: `relative ${className}` }, [trigger, panel]);

  const indexOfValue = (v) => items.findIndex((item) => String(item.value) === String(v));

  function paintTrigger() {
    const selected = items[indexOfValue(current)];
    const text = selected?.label ?? placeholderText ?? items[0]?.label ?? '';
    labelText.textContent = text;
    labelText.classList.toggle('text-stone-400', !selected && placeholderText !== undefined);
  }

  function paintList() {
    list.replaceChildren(...(shown.length === 0
      ? [el('li', { className: 'px-3 py-2 text-sm text-stone-500', text: emptyText, attrs: { role: 'presentation' } })]
      : shown.map((item, i) => {
        const isSelected = String(item.value) === current;
        return el('li', {
          className: `flex cursor-pointer items-center justify-between ${searchable ? 'gap-4' : 'gap-6'} rounded-xl px-3 py-1.5 text-sm ${i === activeIndex ? 'bg-cream-100' : ''} `
            + (isSelected ? 'font-semibold text-brand-700' : 'text-stone-800'),
          attrs: { id: `${id}-opt-${i}`, role: 'option', 'aria-selected': isSelected ? 'true' : 'false' },
          on: {
            mousedown: (event) => event.preventDefault(), // giữ focus ở danh sách / ô tìm, chọn ngay khi nhả chuột
            click: () => choose(i),
            mousemove: () => { if (activeIndex !== i) setActive(i, false); },
          },
        }, [el('span', { text: item.label }), isSelected ? Icon({ name: 'check', className: 'text-xs' }) : null]);
      })));
    if (activeIndex >= 0 && shown.length > 0) focusTarget.setAttribute('aria-activedescendant', `${id}-opt-${activeIndex}`);
    else focusTarget.removeAttribute('aria-activedescendant');
  }

  function setActive(i, scroll = true) {
    if (shown.length === 0) return;
    activeIndex = Math.max(0, Math.min(shown.length - 1, i));
    paintList();
    if (scroll) list.children[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }

  function onOutside(event) {
    if (!root.contains(event.target)) close(false);
  }

  function openPanel() {
    if (open || disabled || items.length === 0) return;
    open = true;
    if (search) search.value = '';
    shown = items;
    activeIndex = Math.max(0, indexOfValue(current));
    panel.classList.remove('hidden');
    trigger.setAttribute('aria-expanded', 'true');
    chevron.classList.add('rotate-180');
    paintList();
    focusTarget.focus({ preventScroll: true });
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

  // Không để nút giành focus khi bấm: tránh danh sách mất focus (blur) rồi bị mở lại ngay
  trigger.addEventListener('mousedown', (event) => event.preventDefault());
  trigger.addEventListener('click', () => (open ? close(true) : openPanel()));
  trigger.addEventListener('keydown', (event) => {
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); openPanel(); }
  });
  focusTarget.addEventListener('keydown', (event) => {
    const keys = {
      ArrowDown: () => setActive(activeIndex + 1),
      ArrowUp: () => setActive(activeIndex - 1),
      Enter: () => choose(activeIndex),
      Escape: () => close(true),
      Tab: () => close(false),
      // Không có ô tìm thì phím Space, Home, End dùng cho danh sách (có ô tìm thì để gõ chữ)
      ...(searchable ? {} : { ' ': () => choose(activeIndex), Home: () => setActive(0), End: () => setActive(shown.length - 1) }),
    };
    const action = keys[event.key];
    if (!action) return;
    if (event.key !== 'Tab') event.preventDefault();
    action();
  });
  if (search) {
    search.addEventListener('input', () => {
      const query = foldText(search.value);
      shown = query ? items.filter((item) => foldText(item.label).includes(query)) : items;
      activeIndex = 0;
      paintList();
    });
  } else {
    list.addEventListener('blur', () => { if (open) close(false); });
  }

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
