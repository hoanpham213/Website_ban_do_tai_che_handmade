import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { getImageUrl } from '../../services/products.js';
import { addProductImage, deleteProductImage, setPrimaryImage } from '../../services/admin.js';
import { Button } from '../ui/Button.js';
import { Icon } from '../ui/Icon.js';
import { openImageViewer } from '../ui/ImageViewer.js';
import { showToast } from '../ui/Toast.js';
import { confirmDialog } from '../common/ConfirmDialog.js';

const byOrder = (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order || a.id - b.id;

/**
 * Quản lý ảnh của một sản phẩm: tải lên và xóa (nút X ở góc phải mỗi ảnh). Mỗi thao tác lưu ngay (không chờ nút Lưu của form).
 * Ảnh chính là ảnh đầu tiên; xóa ảnh chính thì ảnh kế tiếp thành ảnh chính.
 * @param {{ productId: number, productName: string, images: Array<object>, isActive: () => boolean, onChange?: () => void }} props
 *   isActive: sản phẩm đang bán thì không được xóa ảnh cuối cùng.
 * @returns {{ element: HTMLElement, action: HTMLElement }} action: nút "+ Tải ảnh lên" (để người gọi đặt ở góc phải tiêu đề mục)
 */
export function ProductImages({ productId, productName, images, isActive, onChange }) {
  let items = [...images].sort(byOrder);
  const body = el('div');
  const status = el('p', { className: 'text-sm text-stone-600', attrs: { role: 'status' } });
  const fileInput = el('input', {
    className: 'sr-only',
    attrs: { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true, tabindex: '-1', 'aria-hidden': 'true' },
  });
  const uploadButton = Button({ label: '+ Tải ảnh lên', variant: 'secondary', onClick: () => fileInput.click() });
  const action = el('div', {}, [uploadButton, fileInput]);

  const fail = (error) => showToast(toUserMessage(error), 'error');

  async function remove(image, button) {
    if (isActive() && items.length === 1) {
      showToast('Sản phẩm đang bán cần ít nhất 1 ảnh. Hãy tải ảnh khác lên trước khi xóa.', 'error');
      return;
    }
    const ok = await confirmDialog({ title: 'Xóa ảnh này?', message: 'Ảnh sẽ bị xóa khỏi sản phẩm và không khôi phục được.', confirmLabel: 'Xóa ảnh', danger: true });
    if (!ok) return;
    button.disabled = true; // nút X chỉ có biểu tượng nên không dùng runWithLoading (nó đổi chữ trong nút)
    try {
      await deleteProductImage(image);
      items = items.filter((item) => item.id !== image.id);
      if (image.is_primary && items.length > 0) {
        await setPrimaryImage(productId, items[0].id); // ảnh đầu tiên còn lại thành ảnh chính
        items = items.map((item, index) => ({ ...item, is_primary: index === 0 }));
      }
      draw();
      onChange?.();
    } catch (error) {
      fail(error);
    } finally {
      button.disabled = false;
    }
  }

  function Card(image) {
    const url = getImageUrl(image.storage_path);
    const alt = image.alt_text || productName;
    const removeButton = el('button', {
      className: 'absolute right-2 top-2 flex size-8 cursor-pointer items-center justify-center rounded-full bg-stone-900/60 text-sm text-white transition-colors hover:bg-stone-900/85 disabled:opacity-60',
      attrs: { type: 'button', 'aria-label': 'Xóa ảnh này' },
    }, [Icon({ name: 'close' })]);
    removeButton.addEventListener('click', () => remove(image, removeButton));
    // Chỉ có ảnh + nút X ở góc phải (bấm vào ảnh để xem lớn); ảnh chính có nhãn nhỏ ở góc dưới trái
    return el('li', { className: 'relative aspect-square overflow-hidden rounded-xl bg-cream-100 ring-1 ring-earth-300/50' }, [
      url
        ? el('button', {
          className: 'absolute inset-0 block size-full cursor-zoom-in',
          attrs: { type: 'button', 'aria-label': `Xem ảnh lớn: ${alt}` },
          on: { click: () => openImageViewer({ src: url, alt }) },
        }, [el('img', { className: 'size-full object-cover', attrs: { src: url, alt, loading: 'lazy', width: 300, height: 300 } })])
        : null,
      removeButton,
      image.is_primary ? el('span', { className: 'absolute bottom-2 left-2 rounded-full bg-cream-50/90 px-2 py-0.5 text-xs font-medium text-brand-800', text: 'Ảnh chính' }) : null,
    ]);
  }

  function draw() {
    render(body, items.length === 0
      ? el('p', { className: 'rounded-lg border border-dashed border-earth-300 px-4 py-6 text-center text-sm text-stone-600', text: 'Chưa có ảnh. Cần ít nhất 1 ảnh (JPEG, PNG hoặc WebP, tối đa 5 MB) để đăng bán.' })
      : el('ul', { className: 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4' }, items.map(Card)));
  }

  fileInput.addEventListener('change', async () => {
    const files = [...fileInput.files];
    fileInput.value = '';
    if (files.length === 0) return;
    uploadButton.disabled = true;
    let done = 0;
    for (const file of files) {
      status.textContent = `Đang tải ảnh ${done + 1}/${files.length}...`;
      try {
        const nextSort = items.reduce((max, item) => Math.max(max, item.sort_order), -1) + 1;
        const image = await addProductImage(productId, file, { altText: productName, sortOrder: nextSort, isPrimary: items.length === 0 });
        items = [...items, image].sort(byOrder);
        done += 1;
        draw();
      } catch (error) {
        showToast(`${file.name}: ${toUserMessage(error)}`, 'error');
      }
    }
    status.textContent = done > 0 ? `Đã tải lên ${done}/${files.length} ảnh.` : '';
    uploadButton.disabled = false;
    if (done > 0) onChange?.();
  });

  draw();
  return { element: el('div', { className: 'space-y-3' }, [status, body]), action };
}
