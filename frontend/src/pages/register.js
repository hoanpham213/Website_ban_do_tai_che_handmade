import { initPage } from '../app.js';
import { render } from '../lib/dom.js';
import { RegisterForm } from '../components/auth/RegisterForm.js';
import { AuthCard } from '../components/auth/AuthCard.js';

initPage({
  title: 'Đăng ký',
  access: 'guest-only',
  render: (main) => render(main, AuthCard('Tạo tài khoản', [RegisterForm({ onSuccess: () => window.location.assign('/') })])),
});
