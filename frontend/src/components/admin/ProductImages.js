import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { getImageUrl } from '../../services/products.js';
import { addProductImage, deleteProductImage, setPrimaryImage } from '../../services/admin.js';
import { Button, runWithLoading } from '../ui/Button.js';
import { showToast } from '../ui/Toast.js';
import { confirmDialog } from '../common/ConfirmDialog.js';
import { EmptyState } from '../common/States.js';

const byOrder = (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order || a.id - b.id;

/**
 * Quản lý ảnh của một sản phẩm: tải lên, đặt ảnh chính, xóa. Mỗi thao tác lưu ngay (không chờ nút Lưu của form).
 * @param {{ productId: number, productName: string, images: Array<object>, isActive: () => boolean, onChange?: () => void }} props
 *   isActive: sản phẩm đang bán thì không được xóa ảnh cuối cùng.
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

  const fail = (error) => showToast(toUserMessage(error), 'error');

  function setPrimary(image, button) {
    runWithLoading(button, async () => {
      try {
        await setPrimaryImage(productId, image.id);
        items = items.map((item) => ({ ...item, is_primary: item.id === image.id })).sort(byOrder);
        draw();
        onChange?.();
      } catch (error) { fail(error); }
    });
  }

  async function remove(image, button) {
    if (isActive() && items.length === 1) {
      showToast('Sản phẩm đang bán cần ít nhất 1 ảnh. Hãy tải ảnh khác lên trước khi xóa.', 'error');
      return;
    }
    const ok = await confirmDialog({ title: 'Xóa ảnh này?', message: 'Ảnh sẽ bị xóa khỏi sản phẩm và không khôi phục được.', confirmLabel: 'Xóa ảnh', danger: true });
    if (!ok) return;
    runWithLoading(button, async () => {
      try {
        await deleteProductImage(image);
        items = items.filter((item) => item.id !== image.id);
        if (image.is_primary && items.length > 0) {
          await setPrimaryImage(productId, items[0].id); // ảnh đầu tiên còn lại thành ảnh chính
          items = items.map((item, index) => ({ ...item, is_primary: index === 0 }));
        }
        draw();
        onChange?.();
      } catch (error) { fail(error); }
    });
  }

  function Card(image) {
    const url = getImageUrl(image.storage_path);
    const primaryButton = image.is_primary ? null : Button({ label: 'Đặt làm ảnh chính', variant: 'ghost', className: 'text-sm' });
    primaryButton?.addEventListener('click', () => setPrimary(image, primaryButton));
    const removeButton = Button({ label: 'Xóa', variant: 'ghost', className: 'text-sm text-red-700' });
    removeButton.addEventListener('click', () => remove(image, removeButton));
    return el('li', { className: 'overflow-hidden rounded-lg ring-1 ring-cream-200' }, [
      el('div', { className: 'aspect-square bg-cream-100' }, [
        url ? el('img', { className: 'h-full w-full object-cover', attrs: { src: url, alt: image.alt_text || productName, loading: 'lazy', width: 300, height: 300 } }) : null,
      ]),
      el('div', { className: 'flex flex-wrap items-center gap-1 p-2' }, [
        image.is_primary ? el('span', { className: 'rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-800', text: 'Ảnh chính' }) : primaryButton,
        removeButton,
      ]),
    ]);
  }

  function draw() {
    render(body, items.length === 0
      ? EmptyState({ title: 'Chưa có ảnh', message: 'Cần ít nhất 1 ảnh (JPEG, PNG hoặc WebP, tối đa 5 MB) để đăng bán.' })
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
  return el('div', { className: 'space-y-3' }, [
    el('div', { className: 'flex flex-wrap items-center gap-3' }, [uploadButton, fileInput, status]),
    body,
  ]);
}
