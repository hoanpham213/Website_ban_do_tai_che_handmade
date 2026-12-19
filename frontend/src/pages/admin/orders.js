import { initPage, PageHeading } from '../../app.js';
import { Breadcrumb } from '../../components/common/Breadcrumb.js';
import { el, render } from '../../lib/dom.js';
import { formatDateTime, formatPrice, one } from '../../lib/format.js';
import { listOrders } from '../../services/admin.js';
import { ORDER_STATUS, PAYMENT_STATUS } from '../../config/constants.js';
import { StatusBadge } from '../../components/common/Display.js';
import { AdminCard } from '../../components/admin/AdminCard.js';
import { AdminList } from '../../components/admin/AdminList.js';
import { SearchToolbar } from '../../components/admin/AdminToolbar.js';
import { openOrderDrawer } from '../../components/admin/OrderDrawer.js';

const REFUND_FILTER = 'REFUND';
const FILTER_OPTIONS = [
  { value: '', label: 'Tất cả đơn' },
  ...Object.entries(ORDER_STATUS).map(([value, meta]) => ({ value, label: meta.label })),
  { value: REFUND_FILTER, label: 'Cần hoàn tiền' },
];
const METHOD_SHORT = { COD: 'Khi nhận hàng', ONLINE: 'Trực tuyến' };

// Thẻ đơn hàng: mã đơn, người nhận, trạng thái; hàng dưới là tổng tiền và nút Xem (mở ngăn kéo chi tiết)
function OrderCard(order, onOpen) {
  const payment = one(order.payments);
  return AdminCard({
    icon: 'box',
    title: order.order_code,
    meta: order.recipient_name,
    badge: StatusBadge({ status: order.status, statusMap: ORDER_STATUS }),
    extra: el('div', { className: 'flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500' }, [
      payment ? StatusBadge({ status: payment.status, statusMap: PAYMENT_STATUS }) : null,
      el('span', { text: [METHOD_SHORT[payment?.method], formatDateTime(order.created_at)].filter(Boolean).join(' · ') }),
    ]),
    note: el('p', { className: 'text-base font-semibold text-earth-700', text: formatPrice(order.total_amount) }),
    actionLabel: 'Xem',
    onEdit: () => onOpen(order.id),
  });
}

initPage({
  title: 'Quản lý đơn hàng',
  access: 'admin',
  render: async (main) => {
    const list = AdminList({
      state: { status: '', keyword: '', page: 1 },
      fetch: (state) => listOrders({
        status: state.status && state.status !== REFUND_FILTER ? state.status : undefined,
        needsRefund: state.status === REFUND_FILTER,
        keyword: state.keyword,
        page: state.page,
      }),
      renderItem: (order) => OrderCard(order, (orderId) => openOrderDrawer({ orderId, onChanged: list.load })),
      unit: 'đơn hàng',
      emptyText: 'Chưa có đơn hàng nào.',
      filteredEmptyText: 'Không có đơn hàng phù hợp. Thử bỏ bớt bộ lọc.',
      isFiltered: (state) => Boolean(state.status || state.keyword),
    });
    const toolbar = SearchToolbar({
      placeholder: 'Tìm theo mã đơn hoặc tên người nhận...',
      ariaLabel: 'Tìm đơn hàng',
      debounce: 300,
      onSearch: (keyword) => list.apply({ keyword }),
      filter: { ariaLabel: 'Lọc theo trạng thái', value: '', options: FILTER_OPTIONS, onChange: (status) => list.apply({ status }) },
    });

    render(main,
      Breadcrumb({ items: [{ label: 'Đơn hàng' }] }),
      PageHeading('Quản lý đơn hàng'),
      el('div', { className: 'space-y-3' }, [toolbar, list.element]));
    await list.load();
  },
});
