// Thành phần nhập liệu dùng chung cho các form quản trị (FormField chỉ lo ô chữ).
import { el } from '../../lib/dom.js';
import { Dropdown } from '../ui/Dropdown.js';
import { FieldLabel, FieldHint } from '../ui/FormField.js';

export const CONTROL_CLASS =
  'block w-full min-h-11 rounded-lg border border-stone-300 bg-white px-3 py-2 text-base '
  + 'focus:border-brand-600 disabled:bg-stone-100 disabled:text-stone-500';

/** Ô có nhãn cho select, checkbox... */
export function Field({ id, label, control, hint, required = false }) {
  return el('div', { className: 'space-y-1' }, [FieldLabel({ id, label, required }), control, FieldHint(hint)]);
}

/**
 * Ô chọn trong form quản trị: dùng Dropdown dùng chung của site (không dùng <select> mặc định của trình duyệt).
 * Dùng như <select>: đọc/ghi `.value`, `.disabled`, nghe sự kiện "change".
 * options: [{ value, label }]. placeholder: dòng đầu có value rỗng (nếu có).
 * id: để <label for> trỏ tới; ariaLabel: tên đọc khi ô không có nhãn nhìn thấy (ô lọc).
 */
export function SelectControl({ id, options, value = '', placeholder, disabled = false, ariaLabel }) {
  const all = placeholder ? [{ value: '', label: placeholder }, ...options] : options;
  return Dropdown({ id, options: all, value, disabled, ariaLabel, variant: 'field' });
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

/** Ô tick có chữ bên cạnh (Bắt buộc, Hiện cho khách...). onChange nhận chính ô input. */
export const CheckboxField = (label, checked, onChange, title) => el('label', {
  className: 'inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm text-stone-700',
  attrs: { title },
}, [
  el('input', { className: 'h-4 w-4 accent-brand-700', attrs: { type: 'checkbox', checked }, on: { change: (e) => onChange(e.target) } }),
  el('span', { text: label }),
]);

/** Trạng thái hiện / ẩn (danh mục, mục FAQ) cho StatusBadge. */
export const VISIBILITY = { SHOW: { label: 'Đang hiện', tone: 'success' }, HIDE: { label: 'Đang ẩn', tone: 'neutral' } };
