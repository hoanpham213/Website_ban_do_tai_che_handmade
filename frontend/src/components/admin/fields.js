// Thành phần nhập liệu dùng chung cho các form quản trị (FormField chỉ lo ô chữ).
import { el } from '../../lib/dom.js';

export const CONTROL_CLASS =
  'block w-full min-h-11 rounded-lg border border-stone-300 bg-white px-3 py-2 text-base '
  + 'focus:border-brand-600 disabled:bg-stone-100 disabled:text-stone-500';
export const CARD_CLASS = 'space-y-4 rounded-xl bg-white p-4 shadow-sm ring-1 ring-cream-200 sm:p-6';

export const SectionTitle = (text, id) => el('h2', { className: 'text-lg font-semibold text-stone-900', text, attrs: { id } });

/** Ô có nhãn cho select, checkbox... */
export function Field({ id, label, control, hint, required = false }) {
  return el('div', { className: 'space-y-1' }, [
    el('label', { className: 'block text-sm font-medium text-stone-700', text: label, attrs: { for: id } }, [
      required ? el('span', { className: 'text-red-700', text: ' *', attrs: { 'aria-hidden': 'true' } }) : null,
    ]),
    control,
    hint ? el('p', { className: 'text-xs text-stone-500', text: hint }) : null,
  ]);
}

/** options: [{ value, label }]. placeholder: dòng đầu có value rỗng (nếu có). */
export function SelectControl({ id, name, options, value = '', placeholder, disabled = false }) {
  const all = placeholder ? [{ value: '', label: placeholder }, ...options] : options;
  return el('select', { className: CONTROL_CLASS, attrs: { id, name, disabled } },
    all.map((option) => el('option', {
      text: option.label,
      attrs: { value: option.value, selected: String(option.value) === String(value) },
    })));
}

/** Nút chọn dạng viên thuốc, thật ra là checkbox (đọc được bằng trình đọc màn hình). */
export function CheckChip({ label, value, checked = false, name }) {
  return el('label', {
    className: 'inline-flex min-h-11 cursor-pointer items-center rounded-full border border-stone-300 bg-white px-4 text-sm text-stone-700 '
      + 'has-[:checked]:border-brand-700 has-[:checked]:bg-brand-700 has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-600',
  }, [
    el('input', { className: 'sr-only', attrs: { type: 'checkbox', value, checked, name } }),
    el('span', { text: label }),
  ]);
}
