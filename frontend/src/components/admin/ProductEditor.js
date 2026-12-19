import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { formatPrice } from '../../lib/format.js';
import { PRODUCT_STATUS } from '../../config/constants.js';
import { getAdminProduct, getCategoryAttributes } from '../../services/admin.js';
import { getCategories, getMaterials, getImageUrl } from '../../services/products.js';
import { ErrorState } from '../common/States.js';
import { StatusBadge } from '../common/Display.js';
import { ProductForm } from './ProductForm.js';
import { ProductImages } from './ProductImages.js';
import { ProductStatusPanel } from './ProductStatusPanel.js';
import { SECTION_CLASS, SectionTitle } from '../ui/Section.js';

/**
 * Nội dung ngăn kéo sửa một sản phẩm: trạng thái và kho, ảnh, form thông tin (sắp theo thứ tự khách thấy).
 * Đầu nội dung có thẻ tóm tắt (ảnh chính, tên, danh mục, giá, trạng thái).
 * Trả về null nếu không có sản phẩm này, ngược lại { element, footer }.
 * Ảnh, nút trạng thái và nhập kho lưu ngay; form thì lưu bằng nút "Lưu thay đổi" ở chân ngăn kéo.
 * @param {{ productId: number, onChange?: () => void }} props
 *   onChange: báo cho danh sách tải lại sau mỗi lần dữ liệu đổi.
 */
export async function ProductEditor({ productId, onChange }) {
  const [product, categories, materials] = await Promise.all([getAdminProduct(productId), getCategories(), getMaterials()]);
  if (!product) return null;

  let latest = product;
  const heroHost = el('div');
  const panelHost = el('div');

  // Thẻ tóm tắt tối màu ở đầu: nhìn qua là biết đang sửa món nào
  function Hero(item) {
    const cover = item.product_images.find((image) => image.is_primary) ?? item.product_images[0];
    const url = cover ? getImageUrl(cover.storage_path) : null;
    const categoryName = categories.find((category) => category.id === item.category_id)?.name ?? '—';
    return el('div', { className: 'flex items-center gap-4 rounded-2xl bg-brand-700 p-4 text-cream-50 shadow-sm' }, [
      el('div', { className: 'size-20 shrink-0 overflow-hidden rounded-xl bg-brand-800 ring-1 ring-white/20' }, [
        url ? el('img', { className: 'size-full object-cover', attrs: { src: url, alt: item.name, width: 160, height: 160 } }) : null,
      ]),
      el('div', { className: 'min-w-0 flex-1 space-y-1.5' }, [
        el('p', { className: 'line-clamp-2 text-lg font-semibold leading-6', text: item.name }),
        el('p', { className: 'text-sm text-cream-200', text: `${categoryName} · ${formatPrice(item.price)}` }),
        StatusBadge({ status: item.status, statusMap: PRODUCT_STATUS }),
      ]),
    ]);
  }

  // Đọc lại dữ liệu mới nhất rồi vẽ lại khung trạng thái (điều kiện đăng bán thay đổi sau mỗi lần lưu / tải ảnh)
  async function load() {
    try {
      latest = await getAdminProduct(productId);
      const attributes = await getCategoryAttributes(latest.category_id);
      form.update(latest);
      render(heroHost, Hero(latest));
      render(panelHost, ProductStatusPanel({ product: latest, attributes, onChanged: refresh }));
    } catch (error) {
      render(panelHost, ErrorState({ message: toUserMessage(error), onRetry: refresh }));
    }
  }
  async function refresh() {
    await load();
    onChange?.();
  }

  const form = ProductForm({ product, categories, materials, onSaved: refresh });
  const images = ProductImages({
    productId, productName: product.name, images: product.product_images,
    isActive: () => latest.status === 'ACTIVE', onChange: refresh,
  });
  form.update(product);
  await load();

  const element = el('div', { className: 'space-y-4' }, [
    heroHost,
    panelHost,
    el('section', { className: SECTION_CLASS, attrs: { 'aria-labelledby': 'images-title' } }, [
      el('div', { className: 'flex items-center justify-between gap-3' }, [
        SectionTitle('Ảnh sản phẩm', 'images-title', 'image'),
        images.action,
      ]),
      el('p', { className: 'text-sm text-stone-600', text: 'Ảnh chính là ảnh khách thấy đầu tiên. Ảnh lưu ngay khi tải lên hoặc xóa.' }),
      images.element,
    ]),
    form.element,
  ]);
  const footer = el('div', { className: 'flex items-center justify-between gap-3' }, [
    el('p', { className: 'hidden text-xs text-stone-500 sm:block', text: 'Các ô thông tin chỉ lưu khi bấm nút bên phải.' }),
    form.submit,
  ]);
  return { element, footer };
}
