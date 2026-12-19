import { initPage, PageHeading } from '../../app.js';
import { AdminTabs, AdminTabBreadcrumb } from '../../components/admin/AdminTabs.js';
import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { formatDate } from '../../lib/format.js';
import { listUsers, setUserStatus } from '../../services/admin.js';
import { USER_ROLE, USER_STATUS } from '../../config/constants.js';
import { StatusBadge } from '../../components/common/Display.js';
import { showToast } from '../../components/ui/Toast.js';
import { confirmDialog } from '../../components/common/ConfirmDialog.js';
import { AdminCard } from '../../components/admin/AdminCard.js';
import { AdminList } from '../../components/admin/AdminList.js';
import { SearchToolbar } from '../../components/admin/AdminToolbar.js';

const toOptions = (map, allLabel) => [{ value: '', label: allLabel }, ...Object.entries(map).map(([value, meta]) => ({ value, label: meta.label }))];

initPage({
  title: 'Người dùng',
  access: 'admin',
  render: async (main, { profile }) => {
    const list = AdminList({
      state: { page: 1, role: '', status: '', keyword: '' },
      fetch: listUsers,
      renderItem: (user) => UserCard(user),
      unit: 'tài khoản',
      emptyText: 'Chưa có tài khoản nào.',
      filteredEmptyText: 'Không có tài khoản phù hợp. Thử bỏ bớt bộ lọc.',
      isFiltered: (state) => Boolean(state.role || state.status || state.keyword),
    });
    const { apply } = list;

    const toolbar = SearchToolbar({
      placeholder: 'Tìm theo email hoặc họ tên...',
      ariaLabel: 'Tìm người dùng',
      debounce: 300,
      onSearch: (keyword) => apply({ keyword }),
      filters: [
        { ariaLabel: 'Vai trò', value: '', options: toOptions(USER_ROLE, 'Mọi vai trò'), onChange: (role) => apply({ role }) },
        { ariaLabel: 'Trạng thái', value: '', options: toOptions(USER_STATUS, 'Mọi trạng thái'), onChange: (status) => apply({ status }) },
      ],
    });

    let busy = false; // đang khóa / mở khóa: bỏ qua bấm thêm
    async function toggleLock(user) {
      if (busy) return;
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
      busy = true;
      try {
        await setUserStatus(user.id, locking ? 'LOCKED' : 'ACTIVE');
        showToast(locking ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản', 'success');
        await list.load();
      } catch (error) {
        showToast(toUserMessage(error), 'error');
      } finally {
        busy = false;
      }
    }

    function UserCard(user) {
      const isSelf = user.id === profile?.id;
      const name = user.full_name || '';
      return AdminCard({
        initial: (name || user.email).trim().charAt(0),
        title: name || '(chưa đặt tên)',
        meta: user.email,
        extra: el('div', { className: 'flex flex-wrap items-center gap-1.5' }, [
          StatusBadge({ status: user.role, statusMap: USER_ROLE }),
          StatusBadge({ status: user.status, statusMap: USER_STATUS }),
          isSelf ? el('span', { className: 'text-xs text-stone-500', text: 'Tài khoản của bạn' }) : null,
        ]),
        note: `${user.orderCount} đơn · tham gia ${formatDate(user.created_at)}`,
        actionLabel: user.status === 'ACTIVE' ? 'Khóa' : 'Mở khóa',
        onEdit: isSelf ? null : () => toggleLock(user),
      });
    }

    render(main,
      AdminTabBreadcrumb('customers', 'users'),
      PageHeading('Người dùng'),
      AdminTabs('customers', 'users'),
      el('div', { className: 'space-y-3' }, [toolbar, list.element]));
    await list.load();
  },
});
