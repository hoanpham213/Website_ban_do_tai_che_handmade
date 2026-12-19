import { el } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { Icon } from './Icon.js';
import { runWithLoading } from './Button.js';

const INPUT_CLASS =
  'block w-full min-h-11 rounded-lg border border-stone-300 bg-white px-3 py-2 text-base ' +
  'placeholder:text-stone-400 focus:border-brand-600 aria-[invalid=true]:border-red-600';

/** Nhãn của một ô nhập, có dấu * đỏ khi bắt buộc. Dùng chung cho FormField và Field (admin/fields.js). */
export function FieldLabel({ id, label, required = false }) {
  return el('label', { className: 'block text-sm font-medium text-stone-700', text: label, attrs: { for: id } }, [
    required ? el('span', { className: 'text-red-700', text: ' *', attrs: { 'aria-hidden': 'true' } }) : null,
  ]);
}

/** Dòng chữ gợi ý nhỏ dưới ô nhập (null nếu không có). */
export const FieldHint = (hint) => (hint ? el('p', { className: 'text-xs text-stone-500', text: hint }) : null);

/** Chỗ hiện lỗi của ô `name` (setFieldError ghi vào đây). */
export const FieldError = (name) => el('p', { className: 'text-sm text-red-700', attrs: { id: `field-${name}-error`, 'aria-live': 'polite' } });

/**
 * Ô nhập có nhãn và chỗ hiện lỗi. Dùng cho input, textarea.
 * @param {{ name: string, label: string, type?: string, required?: boolean, value?: string,
 *           placeholder?: string, autocomplete?: string, multiline?: boolean, maxLength?: number, hint?: string,
 *           revealable?: boolean }} props   revealable: ô mật khẩu có nút con mắt hiện/ẩn
 */
export function FormField({
  name, label, type = 'text', required = false, value = '', placeholder,
  autocomplete, multiline = false, maxLength, hint, revealable = false,
}) {
  const id = `field-${name}`;
  const errorId = `${id}-error`;
  const attrs = {
    id, name, required, placeholder, autocomplete,
    maxlength: maxLength, 'aria-describedby': errorId,
  };

  const control = multiline
    ? el('textarea', { className: `${INPUT_CLASS} min-h-24`, text: value, attrs: { ...attrs, rows: 4 } })
    : el('input', { className: `${INPUT_CLASS}${revealable ? ' pr-12' : ''}`, attrs: { ...attrs, type, value } });

  return el('div', { className: 'space-y-1', attrs: { 'data-field': name } }, [
    FieldLabel({ id, label, required }),
    revealable && type === 'password' ? withRevealButton(control) : control,
    FieldHint(hint),
    FieldError(name),
  ]);
}

/** Bọc ô mật khẩu với nút con mắt: mắt = mật khẩu đang hiển thị, mắt gạch chéo = mật khẩu đang bị che. Bấm để đổi. */
function withRevealButton(input) {
  const button = el('button', {
    className: 'absolute inset-y-0 right-0 flex w-11 items-center justify-center text-stone-600 hover:text-brand-700',
    attrs: { type: 'button', 'aria-label': 'Hiện mật khẩu', 'aria-pressed': 'false' },
  }, [Icon({ name: 'eyeSlash' })]);
  button.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(show));
    button.setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
    button.replaceChildren(Icon({ name: show ? 'eye' : 'eyeSlash' }));
  });
  return el('div', { className: 'relative' }, [input, button]);
}

/** Hiện / xóa lỗi của một ô trong form. */
export function setFieldError(form, name, message = '') {
  const wrapper = form.querySelector(`[data-field="${name}"]`);
  if (!wrapper) return;
  const control = wrapper.querySelector('input, textarea, select, button[aria-haspopup]');
  const error = wrapper.querySelector(`#field-${name}-error`);
  control?.setAttribute('aria-invalid', message ? 'true' : 'false');
  if (error) error.textContent = message;
}

export function clearFormErrors(form) {
  form.querySelectorAll('[data-field]').forEach((wrapper) => setFieldError(form, wrapper.dataset.field, ''));
}

/**
 * Kiểm tra form trước khi gửi: xóa lỗi cũ, hiện lỗi cho từng ô sai và đưa con trỏ tới ô sai đầu tiên.
 * @param {HTMLFormElement} form
 * @param {Array<[name: string, invalid: boolean, message: string]>} rules  mỗi ô chỉ hiện lỗi đầu tiên của nó
 * @returns {boolean} true nếu mọi ô hợp lệ
 */
export function checkFields(form, rules) {
  clearFormErrors(form);
  const failed = new Set();
  for (const [name, invalid, message] of rules) {
    if (!invalid || failed.has(name)) continue;
    failed.add(name);
    setFieldError(form, name, message);
  }
  const first = [...failed][0];
  if (first) form.querySelector(`[data-field="${first}"]`)?.querySelector('input, textarea, button[aria-haspopup]')?.focus();
  return failed.size === 0;
}

/** Dòng báo lỗi chung của form. Gán textContent để hiện lỗi. collapse: ẩn hẳn khi trống (không chiếm khoảng trống). */
export const FormError = ({ collapse = true } = {}) => el('p', { className: `text-sm text-red-700 ${collapse ? 'empty:hidden' : ''}`.trim(), attrs: { role: 'alert' } });

/**
 * Gửi form: khóa nút gửi trong lúc chờ (chống bấm 2 lần); lỗi thì hiện ở dòng báo lỗi chung của form.
 * @param {HTMLButtonElement} button
 * @param {HTMLElement} formError  dòng báo lỗi (FormError())
 * @param {() => Promise<any>} task
 * @param {{ busy?: string, onError?: (error: any) => boolean }} [options]  onError trả true nếu đã tự xử lý lỗi (ví dụ lỗi riêng của một ô)
 */
export function submitForm(button, formError, task, { busy, onError } = {}) {
  formError.textContent = '';
  return runWithLoading(button, async () => {
    try {
      await task();
    } catch (error) {
      if (!onError?.(error)) formError.textContent = toUserMessage(error);
    }
  }, busy);
}
