import { initPage, PageHeading } from '../../app.js';
import { el, render } from '../../lib/dom.js';
import { formatPrice, formatDate } from '../../lib/format.js';
import { getDashboardStats } from '../../services/admin.js';
import { ORDER_STATUS, PRODUCT_STATUS } from '../../config/constants.js';
import { loadInto } from '../../components/common/States.js';
import { StatusBadge } from '../../components/common/Display.js';
import { ButtonLink } from '../../components/ui/Button.js';
import { Icon } from '../../components/ui/Icon.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

// Các khoảng thời gian tính theo giờ của máy admin. `to` là mốc KHÔNG bao gồm (khớp hàm admin_dashboard_stats).
// n ngày gần nhất, tính cả hôm nay
const lastDays = (n) => () => {
  const to = new Date(startOfDay(new Date()).getTime() + DAY_MS);
  return { from: new Date(to.getTime() - n * DAY_MS), to };
};
// Tháng lệch `offset` so với tháng này (0 = tháng này, -1 = tháng trước)
const month = (offset) => () => {
  const now = new Date();
  return { from: new Date(now.getFullYear(), now.getMonth() + offset, 1), to: new Date(now.getFullYear(), now.getMonth() + offset + 1, 1) };
};

const PERIODS = [
  { key: '7d', label: '7 ngày qua', range: lastDays(7) },
  { key: '30d', label: '30 ngày qua', range: lastDays(30) },
  { key: 'month', label: 'Tháng này', range: month(0) },
  { key: 'last-month', label: 'Tháng trước', range: month(-1) },
];

const PANEL_CLASS = 'rounded-2xl bg-white p-5 shadow-sm ring-1 ring-cream-200 sm:p-6';
const formatCount = (value) => Number(value ?? 0).toLocaleString('vi-VN');

// Màu thanh theo tone của trạng thái (khớp bảng màu nhãn ở components/common/Display.js)
const BAR_TONE = {
  warning: 'bg-amber-400',
  info: 'bg-sky-400',
  success: 'bg-brand-500',
  danger: 'bg-red-400',
  neutral: 'bg-stone-400',
};

// ---------- Thẻ số liệu ----------
const CARD_STYLES = {
  dark: { box: 'bg-brand-700 text-white', icon: 'bg-white/15 text-white', label: 'text-white', hint: 'text-white/85' },
  plain: { box: 'bg-white ring-1 ring-cream-200', icon: 'bg-cream-100 text-brand-700', label: 'text-stone-800', hint: 'text-stone-600' },
};

function StatCard({ icon, label, value, style = 'plain' }) {
  const s = CARD_STYLES[style];
  return el('div', { className: `flex flex-col gap-3 rounded-2xl p-5 shadow-sm ${s.box}` }, [
    el('div', { className: 'flex items-center gap-3' }, [
      el('span', { className: `flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg ${s.icon}` }, [Icon({ name: icon })]),
      el('p', { className: `text-lg font-semibold ${s.label}`, text: label }),
    ]),
    el('p', { className: 'break-words text-3xl font-bold leading-tight sm:text-4xl', text: value }),
  ]);
}

// ---------- Thanh tỉ lệ ----------
function Track({ percent, barClass }) {
  return el('div', { className: 'h-2 w-full overflow-hidden rounded-full bg-cream-100' }, [
    el('div', { className: `h-full rounded-full ${barClass}`, attrs: { style: `width: ${Math.max(0, Math.min(100, percent))}%` } }),
  ]);
}

// ---------- Đơn hàng theo trạng thái ----------
function StatusPanel(byStatus, totalOrders) {
  const statuses = Object.keys(ORDER_STATUS);
  const percentOf = (count) => (totalOrders > 0 ? (count / totalOrders) * 100 : 0);

  return el('section', { className: `${PANEL_CLASS} space-y-5`, attrs: { 'aria-labelledby': 'by-status-title' } }, [
    el('div', { className: 'flex items-center justify-between gap-2' }, [
      el('h2', { className: 'text-xl font-semibold text-stone-900', text: 'Đơn hàng theo trạng thái', attrs: { id: 'by-status-title' } }),
      ButtonLink({ label: 'Xem đơn hàng', href: '/admin/orders.html', variant: 'ghost', className: 'text-sm' }),
    ]),
    totalOrders === 0
      ? el('p', { className: 'rounded-xl bg-cream-50 px-4 py-6 text-center text-sm text-stone-500', text: 'Chưa có đơn hàng nào trong kỳ này.' })
      : el('div', { className: 'flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-cream-100', attrs: { role: 'img', 'aria-label': 'Tỉ lệ đơn hàng theo trạng thái' } },
        statuses
          .filter((status) => Number(byStatus[status] ?? 0) > 0)
          .map((status) => el('div', {
            className: BAR_TONE[ORDER_STATUS[status].tone] ?? BAR_TONE.neutral,
            attrs: { style: `width: ${percentOf(Number(byStatus[status]))}%`, title: `${ORDER_STATUS[status].label}: ${formatCount(byStatus[status])}` },
          }))),
    el('ul', { className: 'space-y-3' }, statuses.map((status) => {
      const count = Number(byStatus[status] ?? 0);
      const percent = percentOf(count);
      const tone = BAR_TONE[ORDER_STATUS[status].tone] ?? BAR_TONE.neutral;
      return el('li', { className: `grid grid-cols-[7.5rem_1fr_auto] items-center gap-3 sm:grid-cols-[8.5rem_1fr_auto] ${count === 0 ? 'opacity-60' : ''}` }, [
        el('span', {}, [StatusBadge({ status, statusMap: ORDER_STATUS })]),
        Track({ percent, barClass: tone }),
        el('span', { className: 'min-w-16 text-right text-sm text-stone-600' }, [
          el('strong', { className: 'text-base font-semibold text-stone-900', text: formatCount(count) }),
          el('span', { className: 'ml-1 text-xs text-stone-600', text: totalOrders > 0 ? `${Math.round(percent)}%` : '' }),
        ]),
      ]);
    })),
  ]);
}

// ---------- Sản phẩm bán chạy ----------
function TopProductsPanel(top) {
  const max = Math.max(1, ...top.map((item) => Number(item.quantity)));
  return el('section', { className: `${PANEL_CLASS} space-y-4`, attrs: { 'aria-labelledby': 'top-title' } }, [
    el('div', { className: 'space-y-1' }, [
      el('h2', { className: 'text-xl font-semibold text-stone-900', text: 'Sản phẩm bán chạy', attrs: { id: 'top-title' } }),
    ]),
    top.length === 0
      ? el('p', { className: 'rounded-xl bg-cream-50 px-4 py-6 text-center text-sm text-stone-500', text: 'Chưa có sản phẩm nào được giao đi trong kỳ này.' })
      : el('ol', { className: 'space-y-4' }, top.map((item, index) => el('li', { className: 'flex items-start gap-3' }, [
        el('span', {
          className: `mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${index === 0 ? 'bg-brand-700 text-white' : 'bg-cream-100 text-stone-700'}`,
          text: index + 1,
        }),
        el('div', { className: 'min-w-0 flex-1 space-y-1.5' }, [
          el('div', { className: 'flex items-center gap-2' }, [
            el('a', { className: 'min-w-0 flex-1 truncate text-base font-medium text-stone-900 hover:text-brand-700', text: item.name, attrs: { href: `/admin/products.html?id=${item.product_id}` } }),
            // Sản phẩm không còn bán (ẩn, lưu trữ...) vẫn nằm trong thống kê vì đã bán trong kỳ, nên gắn nhãn để dễ hiểu
            item.status && item.status !== 'ACTIVE' ? StatusBadge({ status: item.status, statusMap: PRODUCT_STATUS }) : null,
            el('span', { className: 'shrink-0 text-base font-semibold text-stone-900', text: `${formatCount(item.quantity)} sp` }),
          ]),
          Track({ percent: (Number(item.quantity) / max) * 100, barClass: index === 0 ? 'bg-brand-700' : 'bg-earth-300' }),
        ]),
      ]))),
  ]);
}

// ---------- Toàn bộ số liệu ----------
function StatsView(stats) {
  const byStatus = stats.orders_by_status ?? {};
  const totalOrders = Object.values(byStatus).reduce((sum, count) => sum + Number(count), 0);
  const revenue = Number(stats.revenue ?? 0);
  // Đơn shop cần làm tiếp: chờ xác nhận + đã xác nhận + đang chuẩn bị
  const toProcess = ['PENDING', 'CONFIRMED', 'PROCESSING'].reduce((sum, key) => sum + Number(byStatus[key] ?? 0), 0);
  const cancelled = Number(byStatus.CANCELLED ?? 0);

  return el('div', { className: 'space-y-6' }, [
    el('div', { className: 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4' }, [
      StatCard({ style: 'dark', icon: 'coins', label: 'Doanh thu', value: formatPrice(revenue) }),
      StatCard({ icon: 'box', label: 'Đơn mới', value: formatCount(totalOrders) }),
      StatCard({ icon: 'clock', label: 'Đơn cần xử lý', value: formatCount(toProcess) }),
      StatCard({ icon: 'cancel', label: 'Đơn đã hủy', value: formatCount(cancelled) }),
    ]),
    el('div', { className: 'grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start' }, [
      StatusPanel(byStatus, totalOrders),
      TopProductsPanel(stats.top_products ?? []),
    ]),
  ]);
}

// Khung chờ cùng hình dáng với trang thật, đỡ giật bố cục khi dữ liệu về
function DashboardSkeleton() {
  const block = (className) => el('div', { className: `animate-pulse rounded-2xl bg-cream-200/70 ${className}` });
  return el('div', { className: 'space-y-6', attrs: { 'aria-busy': 'true', 'aria-label': 'Đang tải' } }, [
    el('div', { className: 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4' }, [block('h-32'), block('h-32'), block('h-32'), block('h-32')]),
    el('div', { className: 'grid grid-cols-1 gap-4 lg:grid-cols-2' }, [block('h-72'), block('h-72')]),
  ]);
}

initPage({
  title: 'Tổng quan',
  access: 'admin',
  render: async (main) => {
    let period = PERIODS[1];
    const periodBar = el('div', {
      className: 'grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 shadow-sm ring-1 ring-cream-200 sm:inline-flex sm:flex-wrap sm:rounded-full',
      attrs: { role: 'group', 'aria-label': 'Khoảng thời gian' },
    });
    const rangeText = el('p', { className: 'text-sm font-medium text-stone-700' });
    const content = el('div');
    render(main,
      PageHeading('Tổng quan'),
      el('div', { className: 'mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2' }, [periodBar, rangeText]),
      content);

    let requestId = 0; // bỏ kết quả cũ nếu admin đổi kỳ khi đang tải
    function drawPeriods() {
      render(periodBar, ...PERIODS.map((p) => el('button', {
        className: `min-h-11 rounded-full px-4 text-sm font-medium transition-colors ${p === period ? 'bg-brand-700 text-white shadow-sm' : 'text-stone-700 hover:bg-cream-100'}`,
        text: p.label,
        attrs: { type: 'button', 'aria-pressed': String(p === period) },
        on: { click: () => { if (p === period) return; period = p; drawPeriods(); load(); } },
      })));
    }

    async function load() {
      const current = ++requestId;
      const { from, to } = period.range();
      rangeText.textContent = `Từ ${formatDate(from)} đến ${formatDate(new Date(to.getTime() - 1))}`;
      await loadInto(content, {
        skeleton: DashboardSkeleton,
        load: () => getDashboardStats(from, to),
        draw: (stats) => (current === requestId ? StatsView(stats ?? {}) : null),
      })();
    }

    drawPeriods();
    await load();
  },
});
