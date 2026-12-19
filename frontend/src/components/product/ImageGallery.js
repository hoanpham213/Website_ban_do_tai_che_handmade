import { el, render } from '../../lib/dom.js';
import { getImageUrl } from '../../services/products.js';
import { Icon } from '../ui/Icon.js';

const placeholder = () => el('div', {
  className: 'flex h-full w-full items-center justify-center text-sm text-stone-500',
  text: 'Chưa có ảnh',
});

/**
 * Thư viện ảnh sản phẩm: ảnh lớn + dải ảnh nhỏ + nút ‹ › hai bên ảnh lớn (chỉ hiện khi có từ 2 ảnh trở lên; bấm ở ảnh cuối thì quay về ảnh đầu).
 * @param {{ images: Array<{ storage_path: string, alt_text?: string|null }>, alt: string }} props
 *   images: đã sắp xếp (ảnh chính đứng đầu). alt: mô tả dự phòng khi ảnh không có alt_text.
 */
export function ImageGallery({ images, alt }) {
  const photos = images
    .map((image) => ({ url: getImageUrl(image.storage_path), alt: image.alt_text || alt }))
    .filter((photo) => photo.url);

  const frame = el('div', { className: 'aspect-square overflow-hidden rounded-3xl bg-cream-100 shadow-sm ring-1 ring-cream-200' });
  if (photos.length === 0) {
    render(frame, placeholder());
    return el('div', {}, [frame]);
  }

  // Các ảnh xếp thành một dải ngang; đổi ảnh = trượt dải sang trái/phải (mượt nhờ transition)
  const slides = photos.map((photo, index) => {
    const img = el('img', {
      className: 'h-full w-full shrink-0 object-cover',
      attrs: { src: photo.url, alt: photo.alt, width: 800, height: 800, ...(index > 0 ? { loading: 'lazy' } : {}) },
    });
    // Ảnh lỗi (đường dẫn sai, đã bị xóa): ẩn đi, nền kem lộ ra thay vì ảnh vỡ
    img.addEventListener('error', () => img.classList.add('invisible'));
    return img;
  });
  const track = el('div', { className: 'flex h-full w-full transition-transform duration-500 ease-out motion-reduce:transition-none' }, slides);
  render(frame, track);

  let current = 0;
  const arrowButton = (name, label, side, step) => el('button', {
    // Chỉ có mũi tên, mờ mờ; rê chuột vào ảnh thì hiện rõ
    className: `absolute top-1/2 ${side} z-10 flex h-16 w-10 -translate-y-1/2 items-center justify-center text-white opacity-60 drop-shadow-md `
      + 'transition hover:opacity-100 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-brand-600',
    attrs: { type: 'button', 'aria-label': label },
    on: { click: () => show((current + step + photos.length) % photos.length) },
  }, [Icon({ name, className: 'text-xl' })]);
  const arrows = photos.length > 1
    ? [arrowButton('prev', 'Ảnh trước', 'left-3', -1), arrowButton('next', 'Ảnh sau', 'right-3', 1)]
    : [];

  const thumbs = photos.map((photo, index) => el('button', {
    className: 'h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-cream-100 ring-2 ring-transparent '
      + 'aria-[current=true]:ring-brand-700',
    attrs: { type: 'button', 'aria-label': `Xem ảnh ${index + 1}`, 'aria-current': 'false' },
    on: { click: () => show(index) },
  }, [el('img', { className: 'h-full w-full object-cover', attrs: { src: photo.url, alt: '', loading: 'lazy', width: 64, height: 64 } })]));

  function show(index) {
    current = index;
    track.style.transform = `translateX(-${index * 100}%)`;
    thumbs.forEach((thumb, i) => thumb.setAttribute('aria-current', String(i === index)));
  }
  show(0);

  return el('div', { className: 'space-y-3' }, [
    // nút ‹ › đặt chồng lên khung ảnh
    el('div', { className: 'group relative' }, [frame, ...arrows]),
    photos.length > 1 ? el('div', { className: 'flex gap-2 overflow-x-auto pb-1' }, thumbs) : null,
  ]);
}
