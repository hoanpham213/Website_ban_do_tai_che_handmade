import { initPage, PageHeading } from '../../app.js';
import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { formatDate } from '../../lib/format.js';
import { listUsers, setUserStatus } from '../../services/admin.js';
import { USER_ROLE, USER_STATUS, PAGE_SIZE } from '../../config/constants.js';
import { LoadingSkeleton, EmptyState, ErrorState } from '../../components/common/States.js';
import { StatusBadge, Pagination } from '../../components/common/Display.js';
import { Button, runWithLoading } from '../../components/ui/Button.js';
import { showToast } from '../../components/ui/Toast.js';
import { confirmDialog } from '../../components/common/ConfirmDialog.js';
import { SelectControl, CONTROL_CLASS } from '../../components/admin/fields.js';

const toOptions = (map) => Object.entries(map).map(([value, meta]) => ({ value, label: meta.label }));

initPage({
  title: 'Người dùng',
  access: 'admin',
  render: async (main, { profile }) => {
    const state = { page: 1, role: '', status: '', keyword: '' };
    const results = el('div', { className: 'space-y-4' });

    const keywordInput = el('input', {
      className: CONTROL_CLASS,
      attrs: { type: 'search', name: 'q', placeholder: 'Tìm theo email hoặc họ tên...', 'aria-label': 'Từ khóa', maxlength: 100 },
    });
    const roleSelect = SelectControl({ id: 'filter-role', name: 'role', placeholder: 'Mọi vai trò', options: toOptions(USER_ROLE) });
    const statusSelect = SelectControl({ id: 'filter-status', name: 'status', placeholder: 'Mọi trạng thái', options: toOptions(USER_STATUS) });
    roleSelect.setAttribute('aria-label', 'Vai trò');
    statusSelect.setAttribute('aria-label', 'Trạng thái');

    const apply = (changes) => { Object.assign(state, changes); load(); };
    roleSelect.addEventListener('change', () => apply({ role: roleSelect.value, page: 1 }));
    statusSelect.addEventListener('change', () => apply({ status: statusSelect.value, page: 1 }));
    const filterForm = el('form', {
      className: 'grid gap-3 sm:grid-cols-[1fr_12rem_12rem]', attrs: { role: 'search' },
      on: { submit: (event) => { event.preventDefault(); apply({ keyword: keywordInput.value.trim(), page: 1 }); } },
    }, [keywordInput, roleSelect, statusSelect]);

    async function toggleLock(user, button) {
      const locking = user.status === 'ACTIVE';
      const name = user.full_name || user.email;
      const ok = await confirmDialog({
        title: locking ? `Khóa tài khoản "${name}"?` : `Mở khóa tài khoản "${name}"?`,
        message: locking
          ? `Người này vẫn đăng nhập được nhưng không đặt hàng được nữa${user.role === 'ADMIN' ? ' và mất quyền quản trị' : ''}. Đơn đã đặt không bị ảnh hưởng. Có thể mở khóa lại bất cứ lúc nào.`
          : 'Người này sẽ dùng lại được đầy đủ chức năng.',
        confirmLabel: locking ? 'Khóa' : 'Mở khóa',
        danger: locking,
      });
      if (!ok) return;
      runWithLoading(button, async () => {
        try {
          await setUserStatus(user.id, locking ? 'LOCKED' : 'ACTIVE');
          showToast(locking ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản', 'success');
          await load();
        } catch (error) {
          showToast(toUserMessage(error), 'error');
        }
      });
    }

    function UserRow(user) {
      const isSelf = user.id === profile?.id;
      let action = el('span', { className: 'text-xs text-stone-500', text: 'Tài khoản của bạn' });
      if (!isSelf) {
        action = Button({ label: user.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa', variant: user.status === 'ACTIVE' ? 'ghost' : 'secondary', className: 'text-sm' });
        action.addEventListener('click', () => toggleLock(user, action));
      }
      return el('li', { className: 'flex flex-wrap items-center gap-3 rounded-xl bg-white p-3 shadow-sm ring-1 ring-cream-200 sm:flex-nowrap' }, [
        el('div', { className: 'min-w-0 flex-1' }, [
          el('p', { className: 'truncate font-medium text-stone-900', text: user.full_name || '(chưa đặt tên)' }),
          el('p', { className: 'truncate text-sm text-stone-600', text: user.email }),
          el('p', { className: 'text-xs text-stone-500', text: [user.phone, `tham gia ${formatDate(user.created_at)}`, `${user.orderCount} đơn hàng`].filter(Boolean).join(' · ') }),
        ]),
        el('div', { className: 'flex flex-wrap gap-2' }, [
          StatusBadge({ status: user.role, statusMap: USER_ROLE }),
          StatusBadge({ status: user.status, statusMap: USER_STATUS }),
        ]),
        action,
      ]);
    }

    let requestId = 0; // bỏ kết quả cũ khi đổi bộ lọc liên tục
    async function load() {
      const current = ++requestId;
      render(results, LoadingSkeleton({ count: 4 }));
      try {
        const { items, total } = await listUsers(state);
        if (current !== requestId) return;
        const filtered = state.role || state.status || state.keyword;
        render(results, items.length === 0
          ? EmptyState({ title: filtered ? 'Không có tài khoản phù hợp' : 'Chưa có tài khoản nào', message: filtered ? 'Thử bỏ bớt bộ lọc.' : undefined })
          : el('div', { className: 'space-y-4' }, [
              el('p', { className: 'text-sm text-stone-600', text: `${total} tài khoản` }),
              el('ul', { className: 'space-y-3' }, items.map(UserRow)),
              Pagination({ page: state.page, total, pageSize: PAGE_SIZE, onChange: (page) => apply({ page }) }),
            ]));
      } catch (error) {
        if (current !== requestId) return;
        render(results, ErrorState({ message: toUserMessage(error), onRetry: load }));
      }
    }

    render(main,
      PageHeading('Người dùng', 'Khóa tài khoản để chặn đặt hàng. Đổi vai trò (khách hàng / quản trị) không làm ở đây được vì lý do an toàn: chạy lệnh SQL trong Supabase.'),
      el('div', { className: 'space-y-4' }, [filterForm, results]));
    await load();
  },
});
