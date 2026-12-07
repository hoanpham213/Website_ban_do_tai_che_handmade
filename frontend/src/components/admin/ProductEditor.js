import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { getAdminProduct, getCategoryAttributes } from '../../services/admin.js';
import { getCategories, getMaterials } from '../../services/products.js';
import { ErrorState } from '../common/States.js';
import { CARD_CLASS, SectionTitle } from './fields.js';
import { ProductForm } from './ProductForm.js';
import { ProductImages } from './ProductImages.js';
import { ProductStatusPanel } from './ProductStatusPanel.js';

/**
 * Trang sửa một sản phẩm: khung trạng thái, form thông tin, ảnh.
 * Trả về null nếu không có sản phẩm này, ngược lại { element, name }. Ảnh và nút trạng thái lưu ngay; form thì lưu bằng nút "Lưu thay đổi".
 */
export async function ProductEditor({ productId }) {
  const [product, categories, materials] = await Promise.all([getAdminProduct(productId), getCategories(), getMaterials()]);
  if (!product) return null;

  let latest = product;
  const panelHost = el('div');

  // Đọc lại dữ liệu mới nhất rồi vẽ lại khung trạng thái (điều kiện đăng bán thay đổi sau mỗi lần lưu / tải ảnh)
  async function refresh() {
    try {
      latest = await getAdminProduct(productId);
      const attributes = await getCategoryAttributes(latest.category_id);
      form.update(latest);
      render(panelHost, ProductStatusPanel({ product: latest, attributes, onChanged: refresh }));
    } catch (error) {
      render(panelHost, ErrorState({ message: toUserMessage(error), onRetry: refresh }));
    }
  }

  const form = ProductForm({ product, categories, materials, onSaved: refresh });
  const images = ProductImages({
    productId, productName: product.name, images: product.product_images,
    isActive: () => latest.status === 'ACTIVE', onChange: refresh,
  });
  form.update(product);
  await refresh();

  const element = el('div', { className: 'space-y-6' }, [
    panelHost,
    form.element,
    el('section', { className: CARD_CLASS, attrs: { 'aria-labelledby': 'images-title' } }, [
      SectionTitle('Ảnh sản phẩm', 'images-title'),
      el('p', { className: 'text-sm text-stone-600', text: 'Ảnh được lưu ngay khi tải lên hoặc xóa, không cần bấm "Lưu thay đổi".' }),
      images,
    ]),
  ]);
  return { element, name: product.name };
}
