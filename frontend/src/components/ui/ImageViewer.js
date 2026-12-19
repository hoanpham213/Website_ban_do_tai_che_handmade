import { el } from '../../lib/dom.js';
import { Icon } from './Icon.js';

/**
 * Xem ảnh lớn trong hộp thoại: chỉ để nhìn, không sửa gì.
 * Đóng bằng nút X, phím Esc hoặc bấm ra ngoài ảnh.
 * @param {{ src: string, alt: string }} options
 */
export function openImageViewer({ src, alt }) {
  const dialog = el('dialog', {
    className: 'fixed inset-0 m-auto max-h-none max-w-none overflow-visible bg-transparent p-0 backdrop:bg-stone-900/70',
    attrs: { 'aria-label': alt },
  }, [
    el('img', { className: 'block max-h-[85vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl', attrs: { src, alt } }),
    el('button', {
      className: 'absolute -right-3 -top-3 flex size-10 cursor-pointer items-center justify-center rounded-full bg-cream-50 text-stone-800 shadow-md hover:bg-white',
      attrs: { type: 'button', 'aria-label': 'Đóng ảnh' },
      on: { click: () => dialog.close() },
    }, [Icon({ name: 'close' })]),
  ]);
  // Bấm vào vùng tối quanh ảnh (chính là <dialog>) thì đóng
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    document.body.classList.remove('overflow-hidden');
    dialog.remove();
  });
  document.body.append(dialog);
  document.body.classList.add('overflow-hidden');
  dialog.showModal();
}

/** Khung ảnh bấm vào để xem ảnh lớn (thẻ sản phẩm, dòng tồn kho trong trang quản trị). */
export function ZoomButton({ src, alt, className, children }) {
  return el('button', {
    className: `${className} cursor-zoom-in`,
    attrs: { type: 'button', 'aria-label': `Xem ảnh lớn: ${alt}` },
    on: { click: () => openImageViewer({ src, alt }) },
  }, children);
}
