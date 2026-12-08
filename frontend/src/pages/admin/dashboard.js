import { initPage, PageHeading } from '../../app.js';
import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { formatPrice, formatWeight, formatDate } from '../../lib/format.js';
import { getDashboardStats } from '../../services/admin.js';
import { ORDER_STATUS } from '../../config/constants.js';
import { LoadingSkeleton, ErrorState } from '../../components/common/States.js';
import { StatusBadge } from '../../components/common/Display.js';
import { ButtonLink } from '../../components/ui/Button.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

// Các khoảng thời gian tính theo giờ của máy admin. `to` là mốc KHÔNG bao gồm (khớp hàm admin_dashboard_stats).
const PERIODS = [
  { key: '7d', label: '7 ngày qua', range: () => { const to = new Date(startOfDay(new Date()).getTime() + DAY_MS); return { from: new Date(to.getTime() - 7 * DAY_MS), to }; } },
  { key: '30d', label: '30 ngày qua', range: () => { const to = new Date(startOfDay(new Date()).getTime() + DAY_MS); return { from: new Date(to.getTime() - 30 * DAY_MS), to }; } },
  { key: 'month', label: 'Tháng này', range: () => { const now = new Date(); return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: new Date(now.getFullYear(), now.getMonth() + 1, 1) }; } },
  { key: 'last-month', label: 'Tháng trước', range: () => { const now = new Date(); return { from: new Date(now.getFullYear(), now.getMonth() - 1, 1), to: new Date(now.getFullYear(), now.getMonth(), 1) }; } },
];

const cardClass = 'rounded-xl bg-white p-4 shadow-sm ring-1 ring-cream-200';

function StatCard({ label, value, hint }) {
  return el('div', { className: cardClass }, [
    el('p', { className: 'text-sm text-stone-600', text: label }),
    el('p', { className: 'mt-1 text-2xl font-bold text-stone-900', text: value }),
    hint ? el('p', { className: 'mt-1 text-xs text-stone-500', text: hint }) : null,
  ]);
}

function StatsView(stats) {
  const byStatus = stats.orders_by_status ?? {};
  const totalOrders = Object.values(byStatus).reduce((sum, count) => sum + Number(count), 0);
  const top = stats.top_products ?? [];

  return el('div', { className: 'space-y-6' }, [
    el('div', { className: 'grid gap-4 sm:grid-cols-2 lg:grid-cols-4' }, [
      StatCard({ label: 'Doanh thu', value: formatPrice(stats.revenue), hint: 'Tiền hàng của đơn hoàn thành trong kỳ, chưa gồm phí giao hàng.' }),
      StatCard({ label: 'Đơn hoàn thành', value: Number(stats.completed_orders).toLocaleString('vi-VN') }),
      StatCard({ label: 'Đơn đặt trong kỳ', value: totalOrders.toLocaleString('vi-VN'), hint: 'Tính mọi trạng thái, kể cả đã hủy.' }),
      StatCard({ label: 'Vật liệu được tái sử dụng', value: formatWeight(stats.reused_weight_grams) === '—' ? '0 g' : formatWeight(stats.reused_weight_grams), hint: 'Từ các đơn đã xuất kho (đang giao trở đi).' }),
    ]),
    el('div', { className: 'grid gap-4 lg:grid-cols-2 lg:items-start' }, [
      el('section', { className: `${cardClass} space-y-3`, attrs: { 'aria-labelledby': 'by-status-title' } }, [
        el('div', { className: 'flex items-center justify-between gap-2' }, [
          el('h2', { className: 'font-semibold text-stone-900', text: 'Đơn hàng theo trạng thái', attrs: { id: 'by-status-title' } }),
          ButtonLink({ label: 'Xem đơn hàng', href: '/admin/orders.html', variant: 'ghost', className: 'text-sm' }),
        ]),
        el('ul', { className: 'divide-y divide-cream-200' }, Object.keys(ORDER_STATUS).map((status) => el('li', { className: 'flex items-center justify-between py-2' }, [
          StatusBadge({ status, statusMap: ORDER_STATUS }),
          el('span', { className: 'font-medium text-stone-900', text: Number(byStatus[status] ?? 0).toLocaleString('vi-VN') }),
        ]))),
      ]),
      el('section', { className: `${cardClass} space-y-3`, attrs: { 'aria-labelledby': 'top-title' } }, [
        el('h2', { className: 'font-semibold text-stone-900', text: 'Sản phẩm bán chạy', attrs: { id: 'top-title' } }),
        top.length === 0
          ? el('p', { className: 'text-sm text-stone-500', text: 'Chưa có sản phẩm nào được xuất kho trong kỳ này.' })
          : el('ol', { className: 'space-y-2' }, top.map((item, index) => el('li', { className: 'flex items-center gap-3 text-sm' }, [
              el('span', { className: 'flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cream-100 font-semibold text-stone-700', text: index + 1 }),
              el('a', { className: 'min-w-0 flex-1 truncate text-stone-800 hover:text-brand-700', text: item.name, attrs: { href: `/admin/products.html?id=${item.product_id}` } }),
              el('span', { className: 'shrink-0 font-medium text-stone-900', text: `${Number(item.quantity).toLocaleString('vi-VN')} sp` }),
            ]))),
      ]),
    ]),
  ]);
}

initPage({
  title: 'Tổng quan',
  access: 'admin',
  render: async (main) => {
    let period = PERIODS[1];
    const periodBar = el('div', { className: 'flex flex-wrap gap-2', attrs: { role: 'group', 'aria-label': 'Khoảng thời gian' } });
    const rangeText = el('p', { className: 'text-sm text-stone-500' });
    const content = el('div');
    render(main, PageHeading('Tổng quan'), el('div', { className: 'mb-4 space-y-2' }, [periodBar, rangeText]), content);

    let requestId = 0; // bỏ kết quả cũ nếu admin đổi kỳ khi đang tải
    function drawPeriods() {
      render(periodBar, ...PERIODS.map((p) => el('button', {
        className: `min-h-11 rounded-full px-4 text-sm font-medium ${p === period ? 'bg-brand-700 text-white' : 'bg-white text-stone-700 ring-1 ring-cream-200 hover:ring-brand-500'}`,
        text: p.label,
        attrs: { type: 'button', 'aria-pressed': String(p === period) },
        on: { click: () => { if (p === period) return; period = p; drawPeriods(); load(); } },
      })));
    }

    async function load() {
      const current = ++requestId;
      const { from, to } = period.range();
      rangeText.textContent = `Từ ${formatDate(from)} đến ${formatDate(new Date(to.getTime() - 1))}`;
      render(content, LoadingSkeleton({ count: 6 }));
      try {
        const stats = await getDashboardStats(from, to);
        if (current !== requestId) return;
        render(content, StatsView(stats ?? {}));
      } catch (error) {
        if (current !== requestId) return;
        render(content, ErrorState({ message: toUserMessage(error), onRetry: load }));
      }
    }

    drawPeriods();
    await load();
  },
});
