import { initPage, PageHeading } from '../../app.js';
import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { listInventory } from '../../services/admin.js';
import { PRODUCT_STATUS, PAGE_SIZE, LOW_STOCK_THRESHOLD } from '../../config/constants.js';
import { LoadingSkeleton, EmptyState, ErrorState } from '../../components/common/States.js';
import { StatusBadge, Pagination } from '../../components/common/Display.js';
import { Button } from '../../components/ui/Button.js';
import { CONTROL_CLASS } from '../../components/admin/fields.js';
import { openStockDialog, openHistoryDialog } from '../../components/admin/InventoryDialogs.js';

const FILTERS = [
  { key: 'all', label: 'Tất cả', match: () => true },
  { key: 'low', label: `Sắp hết (còn ≤ ${LOW_STOCK_THRESHOLD})`, match: (p) => p.available > 0 && p.available <= LOW_STOCK_THRESHOLD },
  { key: 'out', label: 'Hết hàng', match: (p) => p.available === 0 },
];

const normalize = (text) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();

function stockTone(p) {
  if (p.available === 0) return 'text-red-700';
  if (p.available <= LOW_STOCK_THRESHOLD) return 'text-amber-700';
  return 'text-stone-900';
}

initPage({
  title: 'Tồn kho',
  access: 'admin',
  render: async (main) => {
    let products = [];
    let filter = FILTERS[0];
    let keyword = '';
    let page = 1;

    const filterBar = el('div', { className: 'flex flex-wrap gap-2', attrs: { role: 'group', 'aria-label': 'Lọc theo tồn kho' } });
    const search = el('input', {
      className: `${CONTROL_CLASS} sm:max-w-xs`,
      attrs: { type: 'search', placeholder: 'Tìm theo tên sản phẩm...', 'aria-label': 'Tìm sản phẩm', maxlength: 100 },
      on: { input: (e) => { keyword = normalize(e.target.value.trim()); page = 1; draw(); } },
    });
    const results = el('div', { className: 'space-y-4' });

    render(main,
      PageHeading('Tồn kho', 'Nhập kho và điều chỉnh đều được ghi vào nhật ký. Sản phẩm đã lưu trữ không hiện ở đây.'),
      el('div', { className: 'mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between' }, [filterBar, search]),
      results);

    function drawFilters() {
      render(filterBar, ...FILTERS.map((item) => {
        const count = products.filter(item.match).length;
        return el('button', {
          className: `min-h-11 rounded-full px-4 text-sm font-medium ${item === filter ? 'bg-brand-700 text-white' : 'bg-white text-stone-700 ring-1 ring-cream-200 hover:ring-brand-500'}`,
          text: `${item.label} · ${count}`,
          attrs: { type: 'button', 'aria-pressed': String(item === filter) },
          on: { click: () => { filter = item; page = 1; drawFilters(); draw(); } },
        });
      }));
    }

    function Row(p) {
      return el('li', { className: 'flex flex-wrap items-center gap-3 rounded-xl bg-white p-3 shadow-sm ring-1 ring-cream-200 sm:flex-nowrap' }, [
        el('div', { className: 'min-w-0 flex-1' }, [
          el('a', { className: 'block truncate font-medium text-stone-900 hover:text-brand-700', text: p.name, attrs: { href: `/admin/products.html?id=${p.id}` } }),
          el('div', { className: 'mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-500' }, [
            StatusBadge({ status: p.status, statusMap: PRODUCT_STATUS }),
            p.sale_type === 'UNIQUE' ? el('span', { text: 'Độc bản' }) : null,
          ]),
        ]),
        el('dl', { className: 'grid grid-cols-3 gap-3 text-center text-sm' }, [
          ['Tồn', p.onHand, 'text-stone-900'], ['Đang giữ', p.reserved, 'text-stone-900'], ['Còn bán', p.available, stockTone(p)],
        ].map(([label, value, tone]) => el('div', { className: 'min-w-14' }, [
          el('dt', { className: 'text-xs text-stone-500', text: label }),
          el('dd', { className: `font-semibold ${tone}`, text: value }),
        ]))),
        el('div', { className: 'flex flex-wrap gap-2' }, [
          Button({ label: 'Nhập', variant: 'secondary', className: 'text-sm', disabled: p.sale_type === 'UNIQUE' && p.onHand >= 1, onClick: () => openStockDialog({ product: p, mode: 'IMPORT', onDone: load }) }),
          Button({ label: 'Điều chỉnh', variant: 'secondary', className: 'text-sm', onClick: () => openStockDialog({ product: p, mode: 'ADJUST', onDone: load }) }),
          Button({ label: 'Lịch sử', variant: 'ghost', className: 'text-sm', onClick: () => openHistoryDialog(p) }),
        ]),
      ]);
    }

    function draw() {
      const list = products.filter((p) => filter.match(p) && (!keyword || normalize(p.name).includes(keyword)));
      if (list.length === 0) {
        render(results, EmptyState({ title: products.length === 0 ? 'Chưa có sản phẩm nào' : 'Không có sản phẩm phù hợp' }));
        return;
      }
      const pages = Math.ceil(list.length / PAGE_SIZE);
      page = Math.min(page, pages);
      render(results,
        el('ul', { className: 'space-y-3' }, list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(Row)),
        Pagination({ page, total: list.length, pageSize: PAGE_SIZE, onChange: (next) => { page = next; draw(); main.scrollIntoView({ behavior: 'smooth' }); } }));
    }

    async function load() {
      if (products.length === 0) render(results, LoadingSkeleton({ count: 4 }));
      try {
        products = await listInventory();
        drawFilters();
        draw();
      } catch (error) {
        render(results, ErrorState({ message: toUserMessage(error), onRetry: load }));
      }
    }

    drawFilters();
    await load();
  },
});
