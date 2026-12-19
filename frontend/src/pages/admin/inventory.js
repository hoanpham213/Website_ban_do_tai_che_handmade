import { initPage, PageHeading } from '../../app.js';
import { el, render } from '../../lib/dom.js';
import { foldText } from '../../lib/text.js';
import { listInventory } from '../../services/admin.js';
import { getImageUrl, getPrimaryImagePath } from '../../services/products.js';
import { PRODUCT_STATUS, PAGE_SIZE, LOW_STOCK_THRESHOLD } from '../../config/constants.js';
import { LoadingSkeleton, loadInto } from '../../components/common/States.js';
import { Badge, StatusBadge, Pagination } from '../../components/common/Display.js';
import { EmptyNote } from '../../components/admin/AdminList.js';
import { AdminTabs, AdminTabBreadcrumb } from '../../components/admin/AdminTabs.js';
import { SearchToolbar } from '../../components/admin/AdminToolbar.js';
import { ZoomButton } from '../../components/ui/ImageViewer.js';

// Trang này chỉ để xem: còn bao nhiêu, món nào hết. Nhập thêm hàng làm ở trang Sản phẩm.
// Hai cột: trái là hết hàng + sắp hết, phải là còn hàng.

// Hết hàng / sắp hết / còn hàng: mỗi mức một màu để nhìn lướt là biết
function level(p) {
  if (p.available === 0) return { label: 'Hết hàng', tone: 'danger', number: 'text-red-700' };
  if (p.available <= LOW_STOCK_THRESHOLD) return { label: 'Sắp hết', tone: 'warning', number: 'text-amber-700' };
  return { label: 'Còn hàng', tone: 'success', number: 'text-brand-700' };
}

// Ít hàng nhất lên đầu; bằng nhau thì xếp theo tên
const byLeastStock = (a, b) => a.available - b.available || a.onHand - b.onHand || a.name.localeCompare(b.name, 'vi');

const COLUMNS = [
  { key: 'low', title: 'Hết hàng & sắp hết', empty: 'Không có sản phẩm nào hết hoặc sắp hết.', match: (p) => p.available <= LOW_STOCK_THRESHOLD },
  { key: 'ok', title: 'Còn hàng', empty: 'Chưa có sản phẩm còn hàng.', match: (p) => p.available > LOW_STOCK_THRESHOLD },
];

function Row(p) {
  const path = getPrimaryImagePath(p);
  const url = path ? getImageUrl(path) : null;
  const state = level(p);
  const thumbClass = 'relative block size-16 shrink-0 overflow-hidden rounded-xl bg-cream-100';
  const thumb = url
    ? ZoomButton({ src: url, alt: p.name, className: thumbClass, children: [el('img', { className: 'absolute inset-0 h-full w-full object-cover', attrs: { src: url, alt: p.name, loading: 'lazy', width: 128, height: 128 } })] })
    : el('div', { className: thumbClass });

  return el('li', { className: 'flex items-center gap-3 rounded-2xl border border-earth-300/70 bg-cream-50/70 p-3 shadow-sm' }, [
    thumb,
    el('div', { className: 'min-w-0 flex-1 space-y-1' }, [
      el('a', {
        className: 'line-clamp-2 text-base font-medium leading-6 text-stone-900 hover:text-brand-700',
        text: p.name, attrs: { href: `/admin/products.html?id=${p.id}` },
      }),
      el('div', { className: 'flex flex-wrap items-center gap-1.5' }, [
        Badge({ text: state.label, tone: state.tone }),
        p.status === 'ACTIVE' ? null : StatusBadge({ status: p.status, statusMap: PRODUCT_STATUS }),
        p.sale_type === 'UNIQUE' ? el('span', { className: 'text-xs text-stone-500', text: 'Độc bản' }) : null,
      ]),
    ]),
    // Số còn bán là con số chính; tồn và số đang giữ chỉ ghi nhỏ bên dưới
    el('div', { className: 'shrink-0 text-right' }, [
      el('p', { className: `text-2xl font-semibold leading-8 ${state.number}`, text: String(p.available) }),
      el('p', { className: 'text-xs text-stone-600', text: 'còn bán' }),
      el('p', { className: 'text-xs text-stone-500', text: `Tồn ${p.onHand} · giữ ${p.reserved}` }),
    ]),
  ]);
}

initPage({
  title: 'Tồn kho',
  access: 'admin',
  render: async (main) => {
    let products = [];
    let keyword = '';
    const pages = { low: 1, ok: 1 }; // mỗi cột có số trang riêng
    const results = el('div', { className: 'grid grid-cols-1 items-start gap-6 lg:grid-cols-2' });

    const toolbar = SearchToolbar({
      placeholder: 'Tìm theo tên sản phẩm...',
      ariaLabel: 'Tìm sản phẩm',
      onSearch: (value) => { keyword = foldText(value); pages.low = 1; pages.ok = 1; draw(); },
    });

    render(main,
      AdminTabBreadcrumb('products', 'inventory'),
      PageHeading('Tồn kho'),
      AdminTabs('products', 'inventory'),
      el('div', { className: 'space-y-4' }, [toolbar, results]));

    function Column(column, list) {
      const pageCount = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
      pages[column.key] = Math.min(pages[column.key], pageCount);
      const page = pages[column.key];
      return el('section', { className: 'min-w-0 space-y-3', attrs: { 'aria-label': column.title } }, [
        el('h2', { className: 'flex items-baseline gap-2 text-lg font-semibold text-brand-800' }, [
          column.title,
          el('span', { className: 'text-sm font-normal text-stone-600', text: `(${list.length})` }),
        ]),
        list.length === 0
          ? EmptyNote(keyword ? 'Không có sản phẩm phù hợp.' : column.empty, 'py-8')
          : el('ul', { className: 'space-y-3' }, list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(Row)),
        list.length > PAGE_SIZE
          ? Pagination({ page, total: list.length, pageSize: PAGE_SIZE, onChange: (next) => { pages[column.key] = next; draw(); } })
          : null,
      ]);
    }

    function draw() {
      const visible = products
        .filter((p) => !keyword || foldText(p.name).includes(keyword))
        .sort(byLeastStock);
      render(results, ...COLUMNS.map((column) => Column(column, visible.filter(column.match))));
    }

    await loadInto(results, {
      load: listInventory,
      skeleton: () => LoadingSkeleton({ count: 4 }),
      draw: (rows) => { products = rows; draw(); },
    })();
  },
});
