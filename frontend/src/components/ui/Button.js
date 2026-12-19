import { el } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { showToast } from './Toast.js';

// Class đầy đủ (không ghép chuỗi) để Tailwind nhận diện được.
const VARIANTS = {
  primary: 'bg-brand-700 text-white hover:bg-brand-800',
  secondary: 'bg-white text-brand-700 border border-brand-700 hover:bg-brand-100',
  ghost: 'bg-transparent text-stone-700 hover:bg-cream-100',
  danger: 'bg-red-700 text-white hover:bg-red-800',
};

const BASE =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ' +
  'transition-colors disabled:cursor-not-allowed disabled:opacity-60';

const buttonClass = (variant, className) => `${BASE} ${VARIANTS[variant] ?? VARIANTS.primary} ${className}`;

/**
 * @param {{ label: string, variant?: keyof VARIANTS, type?: string, onClick?: Function,
 *           disabled?: boolean, className?: string, ariaLabel?: string }} props
 */
export function Button({ label, variant = 'primary', type = 'button', onClick, disabled = false, className = '', ariaLabel }) {
  return el('button', {
    className: buttonClass(variant, className),
    text: label,
    attrs: { type, disabled, 'aria-label': ariaLabel },
    on: onClick ? { click: onClick } : undefined,
  });
}

/** Link trông như nút. */
export function ButtonLink({ label, href, variant = 'primary', className = '' }) {
  return el('a', { className: buttonClass(variant, className), text: label, attrs: { href } });
}

/** Nút nhỏ gọn dạng viên thuốc (Sửa, Xem, Khóa...), dùng ở thẻ danh sách và thẻ địa chỉ. */
export function PillButton({ label, onClick, ariaLabel }) {
  return el('button', {
    className: 'min-h-10 shrink-0 cursor-pointer rounded-full border border-earth-300 px-5 text-sm font-medium text-brand-800 transition-colors hover:bg-cream-100 disabled:cursor-not-allowed disabled:opacity-60',
    text: label, attrs: { type: 'button', 'aria-label': ariaLabel ?? label }, on: { click: onClick },
  });
}

/**
 * Chạy tác vụ bất đồng bộ, khóa nút trong lúc chờ để tránh gửi trùng request.
 * @param {HTMLButtonElement} button
 * @param {() => Promise<any>} task
 * @param {string} [busyLabel]
 */
export async function runWithLoading(button, task, busyLabel = 'Đang xử lý...') {
  if (button.disabled) return undefined;
  const original = [...button.childNodes]; // giữ cả icon trong nút, không chỉ chữ
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  button.textContent = busyLabel;
  try {
    return await task();
  } finally {
    button.disabled = false;
    button.removeAttribute('aria-busy');
    button.replaceChildren(...original);
  }
}

/**
 * Bấm nút thực hiện một thao tác: khóa nút trong lúc chờ, xong thì báo thành công, lỗi thì báo lỗi (thông báo nhỏ góc màn hình).
 * Trả về true nếu thao tác thành công.
 * @param {HTMLButtonElement} button
 * @param {() => Promise<any>} task
 * @param {{ busy?: string, success?: string }} [messages]
 */
export function runAction(button, task, { busy, success } = {}) {
  return runWithLoading(button, async () => {
    try {
      await task();
      if (success) showToast(success, 'success');
      return true;
    } catch (error) {
      showToast(toUserMessage(error), 'error');
      return false;
    }
  }, busy);
}
