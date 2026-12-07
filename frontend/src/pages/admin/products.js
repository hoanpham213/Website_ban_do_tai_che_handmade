import { initPage, PageHeading } from '../../app.js';
import { el, render, getQueryParam } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { formatPrice } from '../../lib/format.js';
import { listAdminProducts } from '../../services/admin.js';
import { getCategories, getImageUrl, getPrimaryImagePath } from '../../services/products.js';
import { PRODUCT_STATUS, PAGE_SIZE } from '../../config/constants.js';
import { LoadingSkeleton, EmptyState, ErrorState } from '../../components/common/States.js';
import { StatusBadge, Pagination } from '../../components/common/Display.js';
import { Breadcrumb } from '../../components/common/Breadcrumb.js';
import { ButtonLink } from '../../components/ui/Button.js';
import { showToast } from '../../components/ui/Toast.js';
import { SelectControl, CONTROL_CLASS } from '../../components/admin/fields.js';
import { ProductForm } from '../../components/admin/ProductForm.js';
import { ProductEditor } from '../../components/admin/ProductEditor.js';

const LIST_URL = '/admin/products.html';
const one = (value) => (Array.isArray(value) ? value[0] : value);

// ---------- Danh sách ----------
function readListState() {
  const params = new URLSearchParams(window.location.search);
  const status = params.get('status');
  return {
    status: Object.hasOwn(PRODUCT_STATUS, status) ? status : '',
    keyword: params.get('q') ?? '',
    page: Math.max(1, Number(params.get('page')) || 1),
  };
}

function writeListState(state) {
  const params = new URLSearchParams();
  if (state.status) params.set('status', state.status);
  if (state.keyword) params.set('q', state.keyword);
  if (state.page > 1) params.set('page', state.page);
  const query = params.toString();
  history.pushState(null, '', query ? `?${query}` : LIST_URL);
}

function ProductRow(product) {
  const imagePath = getPrimaryImagePath(product);
  const url = imagePath ? getImageUrl(imagePath) : null;
  const stock = one(product.inventories);
  return el('li', { className: 'flex flex-wrap items-center gap-3 rounded-xl bg-white p-3 shadow-sm ring-1 ring-cream-200 sm:flex-nowrap' }, [
    el('div', { className: 'h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-cream-100' }, [
      url ? el('img', { className: 'h-full w-full object-cover', attrs: { src: url, alt: '', loading: 'lazy', width: 64, height: 64 } }) : null,
    ]),
    el('div', { className: 'min-w-0 flex-1' }, [
      el('a', {
        className: 'block truncate font-medium text-stone-900 hover:text-brand-700', text: product.name,
        attrs: { href: `${LIST_URL}?id=${product.id}` },
      }),
      el('p', { className: 'text-sm text-stone-600', text: `${product.categories?.name ?? '—'} · ${formatPrice(product.price)}` }),
      el('p', { className: 'text-xs text-stone-500', text: stock ? `Tồn ${stock.on_hand} · còn bán ${Math.max(0, stock.on_hand - stock.reserved)}` : 'Chưa có dữ liệu kho' }),
    ]),
    StatusBadge({ status: product.status, statusMap: PRODUCT_STATUS }),
    ButtonLink({ label: 'Sửa', href: `${LIST_URL}?id=${product.id}`, variant: 'secondary' }),
  ]);
}

function renderList(main) {
  let state = readListState();
  const results = el('div', { className: 'space-y-4' });

  const keywordInput = el('input', {
    className: CONTROL_CLASS,
    attrs: { type: 'search', name: 'q', value: state.keyword, placeholder: 'Tìm theo tên sản phẩm...', 'aria-label': 'Từ khóa', maxlength: 100 },
  });
  const statusSelect = SelectControl({
    id: 'filter-status', name: 'status', value: state.status, placeholder: 'Tất cả trạng thái',
    options: Object.entries(PRODUCT_STATUS).map(([value, meta]) => ({ value, label: meta.label })),
  });
  statusSelect.setAttribute('aria-label', 'Trạng thái');

  const apply = (changes) => {
    state = { ...state, ...changes };
    writeListState(state);
    load();
  };
  const filterForm = el('form', {
    className: 'grid gap-3 sm:grid-cols-[1fr_14rem]', attrs: { role: 'search' },
    on: { submit: (event) => { event.preventDefault(); apply({ keyword: keywordInput.value.trim(), page: 1 }); } },
  }, [keywordInput, statusSelect]);
  statusSelect.addEventListener('change', () => apply({ status: statusSelect.value, page: 1 }));
  window.addEventListener('popstate', () => {
    state = readListState();
    keywordInput.value = state.keyword;
    statusSelect.value = state.status;
    load();
  });

  async function load() {
    render(results, LoadingSkeleton({ count: 4 }));
    try {
      const { items, total } = await listAdminProducts(state);
      if (items.length === 0) {
        render(results, EmptyState({
          title: state.status || state.keyword ? 'Không có sản phẩm phù hợp' : 'Chưa có sản phẩm nào',
          message: state.status || state.keyword ? 'Thử bỏ bớt bộ lọc.' : 'Bấm "Thêm sản phẩm" để tạo sản phẩm đầu tiên.',
        }));
        return;
      }
      render(results,
        el('p', { className: 'text-sm text-stone-600', text: `${total} sản phẩm` }),
        el('ul', { className: 'space-y-3' }, items.map(ProductRow)),
        Pagination({ page: state.page, total, pageSize: PAGE_SIZE, onChange: (page) => apply({ page }) }));
    } catch (error) {
      render(results, ErrorState({ message: toUserMessage(error), onRetry: load }));
    }
  }

  render(main,
    el('div', { className: 'mb-4 flex flex-wrap items-start justify-between gap-3' }, [
      PageHeading('Quản lý sản phẩm'),
      ButtonLink({ label: '+ Thêm sản phẩm', href: `${LIST_URL}?id=new` }),
    ]),
    el('div', { className: 'space-y-4' }, [filterForm, results]));
  return load();
}

// ---------- Thêm mới ----------
async function renderCreate(main) {
  const categories = await getCategories();
  const form = ProductForm({ product: null, categories, materials: [] });
  render(main,
    Breadcrumb({ items: [{ label: 'Sản phẩm', href: LIST_URL }, { label: 'Thêm sản phẩm' }] }),
    PageHeading('Thêm sản phẩm', 'Lưu xong sẽ chuyển sang trang sửa để bổ sung thuộc tính, vật liệu và ảnh.'),
    form.element);
}

// ---------- Sửa ----------
async function renderEdit(main, productId) {
  const editor = await ProductEditor({ productId });
  if (!editor) {
    render(main, EmptyState({
      title: 'Không tìm thấy sản phẩm',
      action: ButtonLink({ label: 'Về danh sách', href: LIST_URL, variant: 'secondary' }),
    }));
    return;
  }
  render(main,
    Breadcrumb({ items: [{ label: 'Sản phẩm', href: LIST_URL }, { label: editor.name }] }),
    PageHeading('Sửa sản phẩm'),
    editor.element);
  if (getQueryParam('created') === '1') {
    showToast('Đã tạo bản nháp. Bổ sung thuộc tính, vật liệu, ảnh rồi đăng bán.', 'success', 6000);
  }
}

initPage({
  title: 'Quản lý sản phẩm',
  access: 'admin',
  render: async (main) => {
    const id = getQueryParam('id');
    if (id === null) return renderList(main);
    if (id === 'new') return renderCreate(main);
    const productId = Number(id);
    if (!Number.isInteger(productId) || productId <= 0) {
      render(main, EmptyState({ title: 'Không tìm thấy sản phẩm', action: ButtonLink({ label: 'Về danh sách', href: LIST_URL, variant: 'secondary' }) }));
      return undefined;
    }
    return renderEdit(main, productId);
  },
});
