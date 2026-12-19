import { initPage } from '../app.js';
import { el, render } from '../lib/dom.js';
import { toUserMessage } from '../lib/errors.js';
import { attachImagePaths, getCategories, getCategoryFilters, findMaterialIds, searchProducts } from '../services/products.js';
import { ProductGrid } from '../components/product/ProductCard.js';
import { LoadingSkeleton, EmptyState, ErrorState, loadInto } from '../components/common/States.js';
import { renderLeafPage } from '../components/common/LeafPage.js';
import { SearchInput } from '../components/ui/SearchInput.js';
import { Pagination } from '../components/common/Display.js';
import { Icon } from '../components/ui/Icon.js';
import { Dropdown } from '../components/ui/Dropdown.js';
import { formatPrice } from '../lib/format.js';
import { PAGE_SIZE, SORT_OPTIONS, PRODUCT_LINES, MATERIAL_GROUPS } from '../config/constants.js';

// Trạng thái lọc nằm trên URL để có thể chia sẻ link và bấm Back.
// Bộ lọc thuộc tính (màu sắc, kích thước...) lấy theo danh mục đang chọn (getCategoryFilters).
const toPrice = (value) => {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) && number >= 0 && value !== null && value !== '' ? number : null;
};

function readState() {
  const params = new URLSearchParams(window.location.search);
  const line = params.get('line');
  const material = params.get('material');
  const categoryId = Number(params.get('category')) || null;
  const optionIds = categoryId
    ? (params.get('options') ?? '').split(',').map(Number).filter((id) => Number.isInteger(id) && id > 0)
    : [];
  return {
    material: Object.hasOwn(MATERIAL_GROUPS, material) ? material : null,
    line: Object.hasOwn(PRODUCT_LINES, line) ? line : null,
    categoryId,
    optionIds,
    minPrice: toPrice(params.get('min')),
    maxPrice: toPrice(params.get('max')),
    keyword: params.get('q') ?? '',
    sort: SORT_OPTIONS.some((o) => o.value === params.get('sort')) ? params.get('sort') : 'newest',
    page: Math.max(1, Number(params.get('page')) || 1),
  };
}

function writeState(state) {
  const params = new URLSearchParams();
  if (state.line) params.set('line', state.line);
  if (state.material) params.set('material', state.material);
  if (state.categoryId) params.set('category', state.categoryId);
  if (state.keyword) params.set('q', state.keyword);
  if (state.minPrice !== null) params.set('min', state.minPrice);
  if (state.maxPrice !== null) params.set('max', state.maxPrice);
  if (state.optionIds.length > 0) params.set('options', state.optionIds.join(','));
  if (state.sort !== 'newest') params.set('sort', state.sort);
  if (state.page > 1) params.set('page', state.page);
  history.pushState(null, '', `?${params}`);
}

initPage({
  title: 'Sản phẩm',
  render: async (main) => {
    const categories = await getCategories();
    const results = el('div', { className: 'space-y-6' });

    // Dòng giữa thanh lọc và danh sách: số sản phẩm bên trái, tên mục đang xem (GIẤY, HANDMADE · GỖ...) ở giữa
    const introTitle = el('h2', { className: 'text-center text-3xl font-display font-normal text-stone-900 sm:text-4xl' });
    const introCount = el('p', { className: 'text-sm text-stone-600' });
    const intro = el('div', { className: 'mb-8 grid grid-cols-[1fr_auto_1fr] items-center gap-4' }, [introCount, introTitle, el('span')]);
    function renderIntro() {
      // Chỉ hiện tên vật liệu đang chọn (GIẤY, GỖ...); chưa chọn thì chữ chung
      introTitle.textContent = state.material ? (MATERIAL_GROUPS[state.material]?.label ?? '') : 'Tất cả sản phẩm';
    }
    let state = readState();

    const search = SearchInput({ name: 'q', value: state.keyword, placeholder: 'Tìm sản phẩm...', ariaLabel: 'Từ khóa' });
    const keywordInput = search.input;
    // Chú thích vị trí ở góc trái: GOM / Sản phẩm / Tái chế / Đèn trang trí ... (thêm mục khi chọn dòng, vật liệu hay danh mục).
    // Mục cuối là tên trang (h1, không phải liên kết); các mục trước là liên kết. GOM -> trang chủ, Sản phẩm -> danh sách chưa lọc.
    const crumbs = el('nav', { className: 'mb-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone-500', attrs: { 'aria-label': 'Vị trí trang' } });
    function renderCrumbs() {
      const category = categories.find((c) => c.id === state.categoryId);
      const trail = [{ label: 'GOM', href: '/' }, { label: 'Sản phẩm', href: '/products.html' }];
      if (state.material && MATERIAL_GROUPS[state.material]) trail.push({ label: MATERIAL_GROUPS[state.material].label, href: `/products.html?material=${state.material}` });
      if (state.line) trail.push({ label: PRODUCT_LINES[state.line].label, href: `/products.html?line=${state.line}` });
      if (category) trail.push({ label: category.name });
      const nodes = [];
      trail.forEach((item, index) => {
        const last = index === trail.length - 1;
        if (index > 0) nodes.push(el('span', { text: '/', attrs: { 'aria-hidden': 'true' } }));
        nodes.push(last
          ? el('h1', { className: 'font-medium text-stone-800', text: item.label, attrs: { 'aria-current': 'page' } })
          : el('a', { className: 'hover:text-brand-700 hover:underline', text: item.label, attrs: { href: item.href } }));
      });
      render(crumbs, ...nodes);
    }

    const categorySelect = Dropdown({
      ariaLabel: 'Danh mục',
      value: state.categoryId ?? '',
      options: [{ value: '', label: 'Tất cả danh mục' }, ...categories.map((c) => ({ value: c.id, label: c.name }))],
    });
    // Dòng sản phẩm (Tất cả / Tái chế / Handmade): là một bộ lọc như các bộ lọc khác, không tải lại trang
    const lineSelect = Dropdown({
      ariaLabel: 'Dòng sản phẩm',
      value: state.line ?? '',
      options: [{ value: '', label: 'Tất cả sản phẩm' }, ...Object.entries(PRODUCT_LINES).map(([key, line]) => ({ value: key, label: line.label }))],
      onChange: (value) => apply({ line: value || null, page: 1 }), // lọc tại chỗ, giữ nguyên các lựa chọn khác (vật liệu, giá...)
    });
    // Vật liệu (Giấy / Thủy tinh / Gỗ / Nhựa): giống các mục con của menu Sản phẩm trên header
    const materialSelect = Dropdown({
      ariaLabel: 'Vật liệu',
      value: state.material ?? '',
      options: [{ value: '', label: 'Tất cả vật liệu' }, ...Object.entries(MATERIAL_GROUPS).map(([key, group]) => ({ value: key, label: group.label }))],
    });
    const sortSelect = Dropdown({
      ariaLabel: 'Sắp xếp',
      value: state.sort,
      align: 'right',
      options: SORT_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
    });

    const apply = (changes) => {
      state = { ...state, ...changes };
      writeState(state);
      updateFilterSummary();
      load();
    };

    // ----- Bộ lọc giá + thuộc tính -----
    const NUMBER_INPUT_CLASS = 'min-h-10 w-28 rounded-full border-0 bg-white px-4 text-sm text-stone-800 ring-1 ring-cream-200 focus-visible:ring-2 focus-visible:ring-brand-600 sm:w-32';
    const minInput = el('input', { className: NUMBER_INPUT_CLASS, attrs: { type: 'number', inputmode: 'numeric', min: 0, step: 1000, name: 'min', placeholder: 'Từ (đ)', 'aria-label': 'Giá thấp nhất' } });
    const maxInput = el('input', { className: NUMBER_INPUT_CLASS, attrs: { type: 'number', inputmode: 'numeric', min: 0, step: 1000, name: 'max', placeholder: 'Đến (đ)', 'aria-label': 'Giá cao nhất' } });
    const attributeBox = el('div', { className: 'flex flex-wrap items-center gap-x-6 gap-y-2' });
    const filtersCache = new Map();
    const filterLabel = el('span', { text: 'Bộ lọc' });
    const filterToggle = el('button', {
      className: 'inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-medium text-stone-800 ring-1 ring-cream-200 hover:ring-brand-600 focus-visible:ring-2 focus-visible:ring-brand-600',
      attrs: { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'filter-panel' },
      on: { click: () => setPanel(filterPanel.classList.contains('hidden')) },
    }, [Icon({ name: 'filter', className: 'text-xs' }), filterLabel]);
    const chipsBox = el('div', { className: 'mt-3 hidden flex-wrap items-center gap-2' });

    function setPanel(open) {
      filterPanel.classList.toggle('hidden', !open);
      filterPanel.classList.toggle('flex', open);
      filterToggle.setAttribute('aria-expanded', String(open));
    }

    const activeFilterCount = () => (state.categoryId ? 1 : 0) + (state.minPrice !== null || state.maxPrice !== null ? 1 : 0) + state.optionIds.length;
    function updateFilterSummary() {
      renderCrumbs();
      renderIntro();
      const count = activeFilterCount();
      filterLabel.textContent = count > 0 ? `Bộ lọc (${count})` : 'Bộ lọc';
      renderChips();
    }

    // Các nhãn bộ lọc đang áp dụng: bấm vào một nhãn để bỏ riêng điều kiện đó.
    function renderChips() {
      const chips = [];
      if (state.keyword) chips.push({ label: `“${state.keyword}”`, remove: () => { keywordInput.value = ''; apply({ keyword: '', page: 1 }); } });
      if (state.minPrice !== null || state.maxPrice !== null) {
        const from = state.minPrice !== null ? formatPrice(state.minPrice) : null;
        const to = state.maxPrice !== null ? formatPrice(state.maxPrice) : null;
        const label = from && to ? `${from} – ${to}` : from ? `Từ ${from}` : `Đến ${to}`;
        chips.push({ label, remove: () => { minInput.value = ''; maxInput.value = ''; apply({ minPrice: null, maxPrice: null, page: 1 }); } });
      }
      const optionNames = new Map((filtersCache.get(state.categoryId) ?? []).flatMap((attribute) => (attribute.attribute_options ?? []).map((option) => [option.id, option.value])));
      state.optionIds.forEach((id) => chips.push({
        label: optionNames.get(id) ?? 'Thuộc tính',
        remove: () => { apply({ optionIds: state.optionIds.filter((value) => value !== id), page: 1 }); buildAttributeFilters(); },
      }));

      chipsBox.classList.toggle('hidden', chips.length === 0);
      chipsBox.classList.toggle('flex', chips.length > 0);
      const nodes = chips.map((chip) => el('button', {
        className: 'inline-flex min-h-9 items-center gap-2 rounded-full bg-cream-100 px-3 text-sm text-brand-800 transition hover:bg-cream-200 focus-visible:ring-2 focus-visible:ring-brand-600',
        attrs: { type: 'button', 'aria-label': `Bỏ lọc ${chip.label}` },
        on: { click: chip.remove },
      }, [el('span', { text: chip.label }), Icon({ name: 'close', className: 'text-[10px]' })]));
      if (chips.length > 1) {
        nodes.push(el('button', {
          className: 'min-h-9 rounded-full px-3 text-sm text-stone-600 underline underline-offset-4 hover:text-brand-700',
          text: 'Xóa tất cả',
          attrs: { type: 'button' },
          on: { click: clearAll },
        }));
      }
      render(chipsBox, ...nodes);
    }

    function clearAll() {
      keywordInput.value = '';
      categorySelect.value = '';
      minInput.value = '';
      maxInput.value = '';
      materialSelect.value = '';
      lineSelect.value = '';
      apply({ keyword: '', categoryId: null, material: null, line: null, minPrice: null, maxPrice: null, optionIds: [], page: 1 });
      buildAttributeFilters();
    }

    async function buildAttributeFilters() {
      const categoryId = state.categoryId;
      if (!categoryId) {
        render(attributeBox, el('p', { className: 'text-sm text-stone-500', text: 'Chọn một danh mục để lọc theo màu sắc, kích thước...' }));
        return;
      }
      render(attributeBox, LoadingSkeleton({ count: 2 }));
      try {
        if (!filtersCache.has(categoryId)) filtersCache.set(categoryId, await getCategoryFilters(categoryId));
        if (categoryId !== state.categoryId) return; // đã đổi danh mục trong lúc tải
        renderChips(); // đã có tên thuộc tính để hiện trên nhãn
        const groups = filtersCache.get(categoryId).filter((attribute) => attribute.attribute_options?.length > 0);
        if (groups.length === 0) {
          render(attributeBox, el('p', { className: 'text-sm text-stone-500', text: 'Danh mục này chưa có bộ lọc thuộc tính.' }));
          return;
        }
        render(attributeBox, ...groups.map((attribute) => el('fieldset', { className: 'flex flex-wrap items-center gap-2' }, [
          el('legend', { className: 'float-left mr-2 text-sm font-medium text-stone-700', text: attribute.name }),
          el('div', { className: 'flex flex-wrap gap-1.5' }, [...attribute.attribute_options]
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((option) => el('label', {
              className: 'inline-flex min-h-9 cursor-pointer items-center rounded-full border border-stone-300 bg-white px-3.5 text-sm text-stone-700 '
                + 'has-[:checked]:border-brand-700 has-[:checked]:bg-brand-700 has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-600',
            }, [
              el('input', {
                className: 'sr-only',
                attrs: { type: 'checkbox', value: option.id, checked: state.optionIds.includes(option.id) },
                on: { change: () => apply({ optionIds: [...attributeBox.querySelectorAll('input:checked')].map((box) => Number(box.value)), page: 1 }) },
              }),
              el('span', { text: option.value }),
            ]))),
        ])));
      } catch (error) {
        render(attributeBox, ErrorState({ message: toUserMessage(error), onRetry: buildAttributeFilters }));
      }
    }

    function applyPrice(event) {
      event.preventDefault();
      let minPrice = toPrice(minInput.value);
      let maxPrice = toPrice(maxInput.value);
      if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) [minPrice, maxPrice] = [maxPrice, minPrice];
      minInput.value = minPrice ?? '';
      maxInput.value = maxPrice ?? '';
      apply({ minPrice, maxPrice, page: 1 });
    }

    function clearFilters() {
      minInput.value = '';
      maxInput.value = '';
      apply({ minPrice: null, maxPrice: null, optionIds: [], page: 1 });
      buildAttributeFilters();
    }

    // Đưa các ô nhập về đúng với state (dùng khi bấm Back / Forward)
    function syncControls() {
      keywordInput.value = state.keyword;
      categorySelect.value = String(state.categoryId ?? '');
      materialSelect.value = state.material ?? '';
      lineSelect.value = state.line ?? '';
      sortSelect.value = state.sort;
      minInput.value = state.minPrice ?? '';
      maxInput.value = state.maxPrice ?? '';
      updateFilterSummary();
      buildAttributeFilters();
    }

    // Một hàng gọn: giá + thuộc tính nằm ngang, tự xuống dòng khi hẹp
    const filterPanel = el('div', {
      className: 'mt-3 hidden flex-wrap items-center gap-x-6 gap-y-3 border-t border-cream-200 pt-3',
      attrs: { id: 'filter-panel' },
    }, [
      el('div', { className: 'flex items-center gap-2' }, [
        el('span', { className: 'text-sm font-medium text-stone-700', text: 'Danh mục' }),
        categorySelect,
      ]),
      el('form', { className: 'flex flex-wrap items-center gap-2', on: { submit: applyPrice } }, [
        el('span', { className: 'text-sm font-medium text-stone-700', text: 'Giá' }),
        minInput,
        el('span', { className: 'text-stone-400', text: '–', attrs: { 'aria-hidden': 'true' } }),
        maxInput,
        el('button', {
          className: 'min-h-10 rounded-full bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800 focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2',
          text: 'Áp dụng',
          attrs: { type: 'submit' },
        }),
      ]),
      attributeBox,
      el('button', {
        className: 'ml-auto min-h-10 px-2 text-sm text-stone-600 underline underline-offset-4 hover:text-brand-700',
        text: 'Xóa bộ lọc',
        attrs: { type: 'button' },
        on: { click: clearFilters },
      }),
    ]);

    const filterForm = el('form', {
      className: 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto]',
      attrs: { role: 'search' },
      on: { submit: (e) => { e.preventDefault(); apply({ keyword: keywordInput.value.trim(), page: 1 }); } },
    }, [search.element, lineSelect, materialSelect, sortSelect, filterToggle]);
    const toolbar = el('div', { className: 'mb-8 rounded-3xl bg-white/95 p-3 shadow-sm ring-1 ring-cream-200 sm:p-4' }, [filterForm, chipsBox, filterPanel]);
    categorySelect.addEventListener('change', () => {
      // Đổi danh mục thì bộ lọc thuộc tính cũ không còn đúng -> bỏ
      apply({ categoryId: Number(categorySelect.value) || null, optionIds: [], page: 1 });
      buildAttributeFilters();
    });
    materialSelect.addEventListener('change', () => apply({ material: materialSelect.value || null, page: 1 }));
    sortSelect.addEventListener('change', () => apply({ sort: sortSelect.value, page: 1 }));
    window.addEventListener('popstate', () => { state = readState(); syncControls(); load(); });

    // Tab Tất cả / Tái chế / Handmade: là link thật (tải lại trang) để menu trên header
    // cũng đánh dấu đúng mục đang xem. Đổi tab thì bắt đầu lại bộ lọc.
    const current = state.line ? PRODUCT_LINES[state.line] : null;
    const pageTitle = (state.material && MATERIAL_GROUPS[state.material]?.label) || current?.label || 'Sản phẩm';
    document.title = `${pageTitle} – GOM`;
    renderLeafPage(main, { className: 'py-8' }, [crumbs, toolbar, intro, results]);
    if (activeFilterCount() > 0) setPanel(true);
    updateFilterSummary();
    buildAttributeFilters();

    // Nhóm vật liệu trên menu -> id vật liệu trong database (so khớp theo tên), nhớ lại để không hỏi lại mỗi lần lọc
    const materialIdsCache = new Map();
    const resolveMaterialIds = async (key) => {
      if (!materialIdsCache.has(key)) materialIdsCache.set(key, await findMaterialIds(MATERIAL_GROUPS[key].keyword));
      return materialIdsCache.get(key);
    };

    const load = loadInto(results, {
      skeleton: () => {
        introCount.textContent = '';
        return LoadingSkeleton({ variant: 'cards', count: 8 });
      },
      load: async () => {
        const materialIds = state.material ? await resolveMaterialIds(state.material) : undefined;
        // Không có vật liệu nào khớp: không được bỏ lọc (sẽ hiện nhầm toàn bộ sản phẩm)
        if (materialIds?.length === 0) return { items: [], total: 0, noMaterial: true };
        return searchProducts({ ...state, materialIds });
      },
      empty: ({ noMaterial }) => EmptyState(noMaterial
        ? { title: 'Chưa có sản phẩm', message: `Chưa có sản phẩm làm từ ${MATERIAL_GROUPS[state.material].label.toLowerCase()}.` }
        : { title: 'Không tìm thấy sản phẩm', message: activeFilterCount() > 0 ? 'Thử bỏ bớt bộ lọc hoặc dùng từ khóa khác.' : 'Thử từ khóa khác.' }),
      draw: async ({ items, total }) => {
        await attachImagePaths(items);
        introCount.textContent = `${total} sản phẩm`;
        return [
          ProductGrid({ products: items }),
          Pagination({ page: state.page, total, pageSize: PAGE_SIZE, onChange: (page) => { apply({ page }); window.scrollTo({ top: 0, behavior: 'smooth' }); } }),
        ];
      },
    });
    await load();
  },
});
