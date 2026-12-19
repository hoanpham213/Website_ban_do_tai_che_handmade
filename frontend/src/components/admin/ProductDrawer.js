import { el } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { getCategories } from '../../services/products.js';
import { openDrawer } from '../ui/Drawer.js';
import { LoadingSkeleton, ErrorState } from '../common/States.js';
import { ProductForm } from './ProductForm.js';
import { ProductEditor } from './ProductEditor.js';

/**
 * Mở ngăn kéo thêm hoặc sửa sản phẩm.
 * @param {{ productId: number|'new', onChanged?: () => void, onClose?: () => void }} props
 *   productId 'new': thêm mới (lưu xong chuyển luôn sang sửa để thêm thuộc tính, vật liệu, ảnh).
 */
export function openProductDrawer({ productId, onChanged, onClose }) {
  const drawer = openDrawer({
    title: productId === 'new' ? 'Thêm sản phẩm' : 'Sửa sản phẩm',
    content: LoadingSkeleton({ count: 4 }),
    onClose,
  });

  async function showNew() {
    try {
      const categories = await getCategories();
      const form = ProductForm({
        product: null, categories, materials: [],
        onCreated: (id) => { onChanged?.(); showEdit(id); },
      });
      drawer.setTitle('Thêm sản phẩm');
      drawer.setContent(form.element);
      drawer.setFooter(el('div', { className: 'flex justify-end' }, [form.submit]));
    } catch (error) {
      drawer.setContent(ErrorState({ message: toUserMessage(error), onRetry: showNew }));
    }
  }

  async function showEdit(id) {
    drawer.setContent(LoadingSkeleton({ count: 4 }));
    drawer.setFooter(null);
    try {
      const editor = await ProductEditor({ productId: id, onChange: onChanged });
      if (!editor) {
        drawer.setContent(el('p', { className: 'text-stone-600', text: 'Không tìm thấy sản phẩm này.' }));
        return;
      }
      drawer.setTitle('Sửa sản phẩm');
      drawer.setContent(editor.element);
      drawer.setFooter(editor.footer);
    } catch (error) {
      drawer.setContent(ErrorState({ message: toUserMessage(error), onRetry: () => showEdit(id) }));
    }
  }

  if (productId === 'new') showNew(); else showEdit(productId);
  return drawer;
}
