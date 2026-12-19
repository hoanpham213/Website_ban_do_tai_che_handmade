import { el } from '../../lib/dom.js';
import { getImageUrl, productUrl } from '../../services/products.js';
import { formatPrice } from '../../lib/format.js';
import { PRODUCT_LINES } from '../../config/constants.js';
import { Icon } from '../ui/Icon.js';

/** Tên các dòng sản phẩm ("Tái chế", "Handmade") của một sản phẩm; có thể có cả hai. */
const lineLabelsOf = (product) => Object.entries(PRODUCT_LINES)
  .filter(([key]) => (key === 'recycled' ? product.is_recycled : product.is_handmade))
  .map(([, line]) => line.label);

/** Nhãn "Tái chế" / "Handmade" dạng viên thuốc. */
export function ProductLineTags({ product }) {
  const tags = lineLabelsOf(product).map((label) => el('span', {
      className: 'rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-800',
      text: label,
    }));
  return tags.length > 0 ? el('div', { className: 'flex flex-wrap gap-1' }, tags) : null;
}

// ---- Thẻ sản phẩm dùng chung cho mọi trang (kiểu "tranh treo") ----

/** Độ nghiêng xen kẽ của các thẻ treo (đặt sẵn class để Tailwind nhận ra). */
const TILTS = ['-rotate-1', 'rotate-1', '-rotate-2', 'rotate-2'];

/** Lưới sản phẩm dùng chung: khoảng cách rộng, cột 2 và 4 hạ thấp xuống từ màn lg để các thẻ so le như tranh treo tường. */
export const PRODUCT_GRID_CLASS = 'grid grid-cols-2 gap-x-4 gap-y-10 px-1 pb-10 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-9 lg:gap-y-12';

/**
 * Thẻ "tranh treo": khung trắng như ảnh in, nghiêng nhẹ, ghim ở trên; giá nằm trên nhãn giấy kraft
 * ghim ở mép ảnh; "Độc bản" là con dấu. landscape: ảnh ngang 4:3 thay vì dọc 4:5. Rê chuột thì thẻ thẳng lại và nhấc lên.
 */
export function ProductCard({ product, index = 0, landscape = false }) {
  // Có nhiều ảnh thì hiện nút ‹ › để lật ngay trên thẻ (product.image_paths do trang nạp thêm; không có thì chỉ ảnh chính)
  const urls = (product.image_paths?.length ? product.image_paths : [product.image_path])
    .map(getImageUrl)
    .filter(Boolean);
  const soldOut = product.available <= 0;
  const lineLabels = lineLabelsOf(product);

  // Các ảnh xếp thành một dải ngang; lật ảnh = trượt dải sang trái/phải (mượt nhờ transition).
  // Chỉ ảnh đầu tải ngay (lazy); các ảnh còn lại tải khi rê chuột / chạm / focus vào thẻ.
  const imgs = urls.map((url, i) => {
    const img = el('img', {
      className: 'h-full w-full shrink-0 object-cover',
      attrs: { ...(i === 0 ? { src: url, loading: 'lazy' } : {}), alt: '', width: 400, height: 500 },
    });
    // Ảnh lỗi: ẩn đi (nền kem lộ ra), tránh hiện biểu tượng ảnh hỏng
    img.addEventListener('error', () => img.classList.add('invisible'));
    return img;
  });
  const loadAll = () => imgs.forEach((img, i) => { if (!img.getAttribute('src')) img.src = urls[i]; });
  const track = imgs.length > 0
    ? el('div', {
      className: `absolute inset-0 flex transition duration-500 ease-out group-hover:scale-105 ${soldOut ? 'grayscale opacity-60' : ''}`,
    }, imgs)
    : null;

  let current = 0;
  const flip = (step) => (event) => {
    // Nút nằm trong thẻ liên kết: chỉ lật ảnh, không chuyển sang trang chi tiết
    event.preventDefault();
    event.stopPropagation();
    loadAll();
    current = (current + step + urls.length) % urls.length;
    track.style.transform = `translateX(-${current * 100}%)`;
  };
  const arrow = (name, label, side, step) => el('button', {
    // Chỉ có mũi tên, mờ mờ; rê chuột vào thẻ thì hiện rõ
    className: `absolute top-1/2 ${side} z-10 flex h-14 w-8 -translate-y-1/2 items-center justify-center text-white opacity-60 drop-shadow-md `
      + 'transition hover:opacity-100 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-brand-600',
    attrs: { type: 'button', 'aria-label': label },
    on: { click: flip(step) },
  }, [Icon({ name, className: 'text-lg' })]);
  const arrows = urls.length > 1
    ? [arrow('prev', 'Ảnh trước', 'left-1.5', -1), arrow('next', 'Ảnh sau', 'right-1.5', 1)]
    : [];

  return el('a', {
    className: `group relative block font-display font-normal ${TILTS[index % TILTS.length]} transition duration-300 ease-out hover:-translate-y-2 hover:rotate-0 `
      + 'lg:nth-[4n+2]:mt-10 lg:nth-[4n+4]:mt-10 '
      + 'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600',
    attrs: { href: productUrl(product.slug) },
    on: { pointerenter: loadAll, focusin: loadAll },
  }, [
    // Chiếc ghim
    el('span', { className: 'absolute -top-2 left-1/2 z-20 size-4 -translate-x-1/2 rounded-full bg-brand-700 shadow-md ring-2 ring-cream-50', attrs: { 'aria-hidden': 'true' } }),
    el('div', { className: 'overflow-hidden rounded-sm bg-white p-2 pb-0 shadow-md ring-1 ring-cream-200 transition duration-300 group-hover:shadow-xl sm:p-2.5 sm:pb-0' }, [
      el('div', { className: `relative ${landscape ? 'aspect-4/3' : 'aspect-4/5'} overflow-hidden bg-cream-100` }, [
        track,
        ...arrows,
        product.sale_type === 'UNIQUE'
          ? el('span', { className: '-rotate-6 absolute left-2 top-2 rounded-md border-2 border-white/90 bg-earth-500 px-2 py-0.5 text-xs text-white shadow', text: 'Độc bản' })
          : null,
        soldOut
          ? el('span', { className: 'absolute inset-x-0 top-1/2 -translate-y-1/2 -rotate-6 bg-stone-900/80 py-1.5 text-center text-sm text-white', text: 'Hết hàng' })
          : null,
        // Nhãn giá kraft có lỗ xỏ dây
        el('span', {
          className: 'absolute bottom-2 right-2 z-10 inline-flex items-center gap-1.5 rounded-md bg-[#dcc08f] py-1 pl-2 pr-2.5 text-sm text-brand-800 shadow-md sm:text-base',
        }, [
          el('span', { className: 'size-1.5 rounded-full bg-white/90 ring-1 ring-brand-700/40', attrs: { 'aria-hidden': 'true' } }),
          el('span', { text: formatPrice(product.price) }),
        ]),
      ]),
      el('div', { className: 'px-1 pb-4 pt-3 text-left' }, [
        el('h3', {
          className: 'line-clamp-2 min-h-12 text-sm leading-6 text-stone-900 sm:text-base sm:leading-6',
          text: product.name,
          attrs: { title: product.name },
        }),
        lineLabels.length > 0
          ? el('p', { className: 'mt-1 text-xs text-stone-500 sm:text-sm', text: lineLabels.join(' · ') })
          : null,
      ]),
    ]),
  ]);
}

export function ProductGrid({ products }) {
  return el('div', { className: PRODUCT_GRID_CLASS }, products.map((product, index) => ProductCard({ product, index })));
}
