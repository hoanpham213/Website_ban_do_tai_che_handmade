// Trang riêng của một nhóm vật liệu (Giấy, Thủy tinh, Gỗ, Nhựa), dùng chung cho mọi nhóm.
// Gồm tiêu đề ở giữa (tên vật liệu, có đường kẻ + 3 chấm) và toàn bộ sản phẩm của vật liệu đó dưới dạng thẻ "tranh treo"
// giống trang Sản phẩm, có phân trang (?page= trên URL để chia sẻ link và bấm Back).
import { el } from '../../lib/dom.js';
import { initPage } from '../../app.js';
import { attachImagePaths, findMaterialIds, searchProducts } from '../../services/products.js';
import { MATERIAL_GROUPS, PAGE_SIZE } from '../../config/constants.js';
import { ProductGrid } from '../product/ProductCard.js';
import { LoadingSkeleton, loadInto } from '../common/States.js';
import { Pagination } from '../common/Display.js';
import { renderLeafPage } from '../common/LeafPage.js';

/** Danh sách sản phẩm của một nhóm vật liệu, có phân trang. @param {keyof typeof MATERIAL_GROUPS} materialKey */
function MaterialProducts(materialKey) {
  const group = MATERIAL_GROUPS[materialKey];

  // Tìm id vật liệu một lần; lỗi thì lần sau tìm lại.
  let idsPromise = null;
  const loadMaterialIds = () => {
    idsPromise ??= findMaterialIds(group.keyword).catch((error) => { idsPromise = null; throw error; });
    return idsPromise;
  };

  const readPage = () => Math.max(1, Number(new URLSearchParams(window.location.search).get('page')) || 1);
  let page = readPage();
  const listBody = el('div', { className: 'space-y-6' });

  const load = loadInto(listBody, {
    skeleton: () => LoadingSkeleton({ variant: 'cards', count: 8 }),
    load: async () => {
      const materialIds = await loadMaterialIds();
      // Không có vật liệu khớp: không được bỏ lọc (sẽ hiện nhầm toàn bộ sản phẩm)
      return materialIds.length > 0 ? searchProducts({ materialIds, sort: 'newest', page }) : { items: [], total: 0 };
    },
    empty: { title: 'Chưa có sản phẩm', message: `Chưa có sản phẩm làm từ ${group.label.toLowerCase()}.` },
    draw: async ({ items, total }) => [
      ProductGrid({ products: await attachImagePaths(items) }),
      Pagination({
        page, total, pageSize: PAGE_SIZE,
        onChange: (next) => {
          page = next;
          history.pushState(null, '', next > 1 ? `?page=${next}` : window.location.pathname);
          load();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
      }),
    ],
  });
  window.addEventListener('popstate', () => {
    page = readPage();
    load();
  });
  load();
  return listBody;
}

/** Khởi tạo cả trang vật liệu: mỗi file pages/materials/*.js chỉ cần gọi hàm này với khóa nhóm. */
export function initMaterialPage(materialKey) {
  const group = MATERIAL_GROUPS[materialKey];
  initPage({
    title: group.label,
    render: (main) => renderLeafPage(main, { id: `material-${materialKey}-title`, title: group.label, className: 'py-8' }, [MaterialProducts(materialKey)]),
  });
}
