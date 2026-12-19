import { initPage } from '../app.js';
import { render, getQueryParam, safeInternalPath } from '../lib/dom.js';
import { LoginForm } from '../components/auth/LoginForm.js';
import { AuthCard } from '../components/auth/AuthCard.js';

initPage({
  title: 'Đăng nhập',
  access: 'guest-only',
  render: (main) => render(main, AuthCard('Đăng nhập', [
    LoginForm({ onSuccess: () => window.location.assign(safeInternalPath(getQueryParam('next'))) }),
  ])),
});
