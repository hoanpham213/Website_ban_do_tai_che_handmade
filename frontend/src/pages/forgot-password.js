import { initPage } from '../app.js';
import { el, render } from '../lib/dom.js';
import { requestPasswordReset } from '../services/auth.js';
import { EMAIL_PATTERN } from '../config/constants.js';
import { FormField, FormError, checkFields, submitForm } from '../components/ui/FormField.js';
import { Button } from '../components/ui/Button.js';
import { EmptyState } from '../components/common/States.js';
import { AuthCard } from '../components/auth/AuthCard.js';

initPage({
  title: 'Quên mật khẩu',
  access: 'guest-only',
  render: (main) => {
    const formError = FormError({ collapse: false });
    const submit = Button({ label: 'Gửi liên kết đặt lại', type: 'submit', className: 'w-full' });
    const form = el('form', { className: 'space-y-4', attrs: { novalidate: true } }, [
      el('p', { className: 'text-sm text-stone-600', text: 'Nhập email đã đăng ký, chúng tôi sẽ gửi liên kết để bạn đặt mật khẩu mới.' }),
      FormField({ name: 'email', label: 'Email', type: 'email', required: true, autocomplete: 'email' }),
      formError,
      submit,
    ]);
    const card = AuthCard('Quên mật khẩu', [
      form,
      el('p', { className: 'mt-4 text-center text-sm' }, [
        el('a', { className: 'font-medium text-brand-700 hover:underline', text: 'Quay lại đăng nhập', attrs: { href: '/login.html' } }),
      ]),
    ]);

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const email = form.email.value.trim();
      if (!checkFields(form, [['email', !EMAIL_PATTERN.test(email), 'Email không hợp lệ.']])) return;
      submitForm(submit, formError, async () => {
        await requestPasswordReset(email, `${window.location.origin}/reset-password.html`);
        // Thông báo giống nhau dù email có tồn tại hay không
        render(card, EmptyState({
          title: 'Kiểm tra email của bạn',
          message: `Nếu ${email} đã đăng ký, bạn sẽ nhận được liên kết đặt lại mật khẩu trong vài phút. Hãy kiểm tra cả thư mục Spam.`,
        }));
      }, { busy: 'Đang gửi...' });
    });

    render(main, card);
  },
});
