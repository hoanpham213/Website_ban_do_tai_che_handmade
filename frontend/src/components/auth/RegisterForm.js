import { el, render } from '../../lib/dom.js';
import { EMAIL_PATTERN, MIN_PASSWORD_LENGTH } from '../../config/constants.js';
import { signUp } from '../../services/auth.js';
import { FormField, FormError, checkFields, submitForm } from '../ui/FormField.js';
import { Button } from '../ui/Button.js';
import { EmptyState } from '../common/States.js';

/**
 * Form đăng ký (Họ tên, Email, Mật khẩu) dùng chung cho trang /register.html và hộp thoại ở header.
 * @param {{ onSuccess: () => void, onSwitchToLogin?: () => void }} props
 *   onSuccess: gọi khi đăng ký xong và đã có phiên đăng nhập (không cần xác nhận email)
 *   onSwitchToLogin: nếu có (trong hộp thoại) thì "Đăng nhập" / "Quay lại đăng nhập" đổi về form đăng nhập; nếu không thì là link tới /login.html
 */
export function RegisterForm({ onSuccess, onSwitchToLogin }) {
  const formError = FormError({ collapse: false });
  const submit = Button({ label: 'Tạo tài khoản', type: 'submit', className: 'w-full rounded-full' });
  const form = el('form', { className: 'space-y-4', attrs: { novalidate: true } }, [
    FormField({ name: 'fullName', label: 'Họ và tên', required: true, autocomplete: 'name', maxLength: 100 }),
    FormField({ name: 'email', label: 'Email', type: 'email', required: true, autocomplete: 'email' }),
    FormField({
      name: 'password', label: 'Mật khẩu', type: 'password', required: true, revealable: true,
      autocomplete: 'new-password', hint: `Ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`,
    }),
    formError,
    submit,
  ]);

  const loginLink = el('a', {
    className: 'font-semibold text-brand-600 underline hover:text-brand-800',
    text: 'Đăng nhập',
    attrs: { href: '/login.html' },
    on: onSwitchToLogin ? { click: (event) => { event.preventDefault(); onSwitchToLogin(); } } : undefined,
  });
  const container = el('div', { className: 'space-y-5' }, [
    form,
    el('p', { className: 'text-sm text-stone-700' }, ['Bạn đã có tài khoản? ', loginLink]),
  ]);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const fullName = form.fullName.value.trim();
    const email = form.email.value.trim();
    const password = form.password.value;
    if (!checkFields(form, [
      ['fullName', !fullName, 'Vui lòng nhập họ tên.'],
      ['email', !EMAIL_PATTERN.test(email), 'Email không hợp lệ.'],
      ['password', password.length < MIN_PASSWORD_LENGTH, `Mật khẩu cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`],
    ])) return;
    submitForm(submit, formError, async () => {
      const { needsEmailConfirmation } = await signUp({ email, password, fullName });
      if (!needsEmailConfirmation) {
        onSuccess();
        return;
      }
      render(container, EmptyState({
        title: 'Kiểm tra email của bạn',
        message: `Chúng tôi đã gửi liên kết xác nhận tới ${email}. Xác nhận xong bạn có thể đăng nhập.`,
        action: onSwitchToLogin ? Button({ label: 'Quay lại đăng nhập', variant: 'secondary', onClick: onSwitchToLogin }) : null,
      }));
    }, { busy: 'Đang tạo tài khoản...' });
  });

  return container;
}
