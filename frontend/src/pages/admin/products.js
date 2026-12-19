import { initPage, PageHeading } from '../../app.js';
import { el, render, getQueryParam } from '../../lib/dom.js';
import { formatPrice, one } from '../../lib/format.js';
import { listAdminProducts } from '../../services/admin.js';
import { getImageUrl, getPrimaryImagePath } from '../../services/products.js';
import { PRODUCT_STATUS } from '../../config/constants.js';
import { StatusBadge } from '../../components/common/Display.js';
import { Button, PillButton } from '../../components/ui/Button.js';
import { SearchInput } from '../../components/ui/SearchInput.js';
import { AdminList } from '../../components/admin/AdminList.js';
import { Dropdown } from '../../components/ui/Dropdown.js';
import { AdminTabs, AdminTabBreadcrumb } from '../../components/admin/AdminTabs.js';
import { openProductDrawer } from '../../components/admin/ProductDrawer.js';
import { ZoomButton } from '../../components/ui/ImageViewer.js';

const LIST_URL = '/admin/products.html';

// ---------- Trạng thái danh sách (bộ lọc, trang) nằm trên URL ----------
function readListState() {
  const params = new URLSearchParams(window.location.search);
  const status = params.get('status');
  return {
    status: Object.hasOwn(PRODUCT_STATUS, status) ? status : '',
    keyword: params.get('q') ?? '',
    page: Math.max(1, Number(params.get('page')) || 1),
  };
}

function listQuery(state) {
  const params = new URLSearchParams();
  if (state.status) params.set('status', state.status);
  if (state.keyword) params.set('q', state.keyword);
  if (state.page > 1) params.set('page', state.page);
  const query = params.toString();
  return query ? `?${query}` : LIST_URL;
}

// ---------- Thẻ sản phẩm: bấm ảnh chỉ để xem ảnh lớn; muốn sửa phải bấm nút "Sửa" ----------
function ProductCard(product, onEdit) {
  const imagePath = getPrimaryImagePath(product);
  const url = imagePath ? getImageUrl(imagePath) : null;
  const stock = one(product.inventories);
  // overflow-hidden + ảnh absolute: ảnh cao hay thấp đến đâu khung vẫn cố định 4:3, mọi thẻ bằng nhau
  const frameClass = 'relative block aspect-4/3 w-full shrink-0 overflow-hidden bg-cream-100';
  const picture = url
    ? el('img', { className: 'absolute inset-0 h-full w-full object-cover', attrs: { src: url, alt: product.name, loading: 'lazy', width: 300, height: 300 } })
    : null;
  const badge = el('span', { className: 'absolute left-2 top-2' }, [StatusBadge({ status: product.status, statusMap: PRODUCT_STATUS })]);
  const frame = url
    ? ZoomButton({ src: url, alt: product.name, className: frameClass, children: [picture, badge] })
    : el('div', { className: frameClass }, [badge]);

  return el('li', {
    className: 'flex flex-col overflow-hidden rounded-2xl border border-earth-300/70 bg-cream-50/70 shadow-sm transition hover:shadow-md',
  }, [
    frame,
    el('div', { className: 'flex flex-1 flex-col gap-1 p-3' }, [
      el('p', { className: 'line-clamp-2 min-h-12 text-base font-medium leading-6 text-stone-900', text: product.name }),
      el('p', { className: 'text-sm text-stone-600', text: product.categories?.name ?? '—' }),
      // Giá bên trái, nút "Sửa" nhỏ gọn bên phải: không chiếm riêng một dòng
      el('div', { className: 'mt-1 flex items-center justify-between gap-2' }, [
        el('p', { className: 'text-base font-semibold text-earth-700', text: formatPrice(product.price) }),
        PillButton({ label: 'Sửa', ariaLabel: `Sửa ${product.name}`, onClick: () => onEdit(product.id) }),
      ]),
      el('p', { className: 'text-xs text-stone-500', text: stock ? `Tồn ${stock.on_hand} · còn bán ${Math.max(0, stock.on_hand - stock.reserved)}` : 'Chưa có dữ liệu kho' }),
    ]),
  ]);
}

function renderList(main) {
  const list = AdminList({
    state: readListState(),
    fetch: listAdminProducts,
    renderItem: (item) => ProductCard(item, openDrawerFor),
    unit: 'sản phẩm',
    emptyText: 'Chưa có sản phẩm nào. Bấm "Thêm sản phẩm" để tạo sản phẩm đầu tiên.',
    filteredEmptyText: 'Không có sản phẩm phù hợp. Thử bỏ bớt bộ lọc.',
    isFiltered: (state) => Boolean(state.status || state.keyword),
    gridClass: 'grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5',
    onApply: (state) => history.pushState(null, '', listQuery(state)),
  });
  const { load } = list;

  // Thanh tìm kiếm + lọc giống hệt trang cửa hàng (khung bo tròn, ô tìm kiếm có kính lúp, Dropdown dùng chung)
  const search = SearchInput({ name: 'q', value: list.state.keyword, placeholder: 'Tìm theo tên sản phẩm...', ariaLabel: 'Từ khóa' });
  const statusSelect = Dropdown({
    ariaLabel: 'Trạng thái',
    value: list.state.status,
    align: 'right',
    options: [{ value: '', label: 'Tất cả trạng thái' }, ...Object.entries(PRODUCT_STATUS).map(([value, meta]) => ({ value, label: meta.label }))],
  });
  const filterForm = el('form', {
    className: 'grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]',
    attrs: { role: 'search' },
    on: { submit: (event) => { event.preventDefault(); list.apply({ keyword: search.input.value.trim() }); } },
  }, [search.element, statusSelect]);
  const toolbar = el('div', { className: 'rounded-3xl bg-white/95 p-3 shadow-sm ring-1 ring-cream-200 sm:p-4' }, [filterForm]);
  statusSelect.addEventListener('change', () => list.apply({ status: statusSelect.value }));
  window.addEventListener('popstate', () => {
    Object.assign(list.state, readListState());
    search.input.value = list.state.keyword;
    statusSelect.value = list.state.status;
    load();
  });

  // Mở ngăn kéo; địa chỉ trang có ?id=... (để gửi link / mở lại), đóng xong trả về địa chỉ danh sách
  function openDrawerFor(productId) {
    history.replaceState(null, '', `${LIST_URL}?id=${productId}`);
    openProductDrawer({
      productId,
      onChanged: load,
      onClose: () => history.replaceState(null, '', listQuery(list.state)),
    });
  }

  render(main,
    AdminTabBreadcrumb('products', 'list'),
    el('div', { className: 'mb-4 flex flex-wrap items-start justify-between gap-3' }, [
      PageHeading('Quản lý sản phẩm'),
      Button({ label: '+ Thêm sản phẩm', onClick: () => openDrawerFor('new') }),
    ]),
    AdminTabs('products', 'list'),
    el('div', { className: 'space-y-3' }, [toolbar, list.element]));

  // Liên kết cũ dạng /admin/products.html?id=12 (từ Tổng quan, Tồn kho, Đánh giá) mở thẳng ngăn kéo
  const id = getQueryParam('id');
  const productId = id === 'new' ? 'new' : Number(id);
  if (id !== null && (productId === 'new' || (Number.isInteger(productId) && productId > 0))) {
    openDrawerFor(productId);
  }
  return load();
}

initPage({
  title: 'Quản lý sản phẩm',
  access: 'admin',
  render: async (main) => renderList(main),
});
