import { initPage, PageHeading } from '../app.js';
import { el, render } from '../lib/dom.js';
import { hasSession, updatePassword } from '../services/auth.js';
import { MIN_PASSWORD_LENGTH } from '../config/constants.js';
import { FormField, FormError, checkFields, submitForm } from '../components/ui/FormField.js';
import { Button, ButtonLink } from '../components/ui/Button.js';
import { EmptyState } from '../components/common/States.js';
import { AuthCard } from '../components/auth/AuthCard.js';

// Liên kết trong email đưa người dùng về đây kèm mã tạm; thư viện Supabase tự đọc mã
// trên URL và tạo phiên đăng nhập tạm. Không có phiên = liên kết sai hoặc đã hết hạn.

initPage({
  title: 'Đặt lại mật khẩu',
  render: async (main) => {
    const card = AuthCard(null);
    render(main, card);

    if (!(await hasSession())) {
      render(card, EmptyState({
        title: 'Liên kết không hợp lệ hoặc đã hết hạn',
        message: 'Vui lòng yêu cầu gửi lại email đặt lại mật khẩu.',
        action: ButtonLink({ label: 'Gửi lại email', href: '/forgot-password.html', variant: 'secondary' }),
      }));
      return;
    }

    const formError = FormError({ collapse: false });
    const submit = Button({ label: 'Lưu mật khẩu mới', type: 'submit', className: 'w-full' });
    const form = el('form', { className: 'space-y-4', attrs: { novalidate: true } }, [
      FormField({
        name: 'password', label: 'Mật khẩu mới', type: 'password', required: true,
        autocomplete: 'new-password', hint: `Ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`,
      }),
      FormField({ name: 'confirm', label: 'Nhập lại mật khẩu mới', type: 'password', required: true, autocomplete: 'new-password' }),
      formError,
      submit,
    ]);

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const password = form.password.value;
      if (!checkFields(form, [
        ['password', password.length < MIN_PASSWORD_LENGTH, `Mật khẩu cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`],
        ['confirm', form.confirm.value !== password, 'Mật khẩu nhập lại không khớp.'],
      ])) return;
      submitForm(submit, formError, async () => {
        await updatePassword(password);
        render(card, EmptyState({
          title: 'Đã đổi mật khẩu',
          message: 'Bạn đang đăng nhập với mật khẩu mới.',
          action: ButtonLink({ label: 'Về trang chủ', href: '/' }),
        }));
      }, { busy: 'Đang lưu...' });
    });

    render(card, PageHeading('Đặt mật khẩu mới'), form);
  },
});
