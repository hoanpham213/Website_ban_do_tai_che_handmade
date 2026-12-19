import { el } from '../../lib/dom.js';
import { formatPrice } from '../../lib/format.js';
import { getImageUrl, productUrl } from '../../services/products.js';
import { ProductLineTags } from '../product/ProductCard.js';
import { loadInto } from '../common/States.js';
import { SectionHeading } from '../common/SectionHeading.js';

/** Một hàng nổi bật: ảnh (nguyên tỉ lệ, cao tối đa 18rem) một bên, tên + mô tả + giá một bên. Hàng chẵn đảo vị trí (so le) từ màn hình md. */
function FeaturedRow({ product, index }) {
  const imageUrl = getImageUrl(product.image_path);
  const href = productUrl(product.slug);
  const flip = index % 2 === 1;
  const soldOut = product.available <= 0;

  let image = null;
  if (imageUrl) {
    // Hiện nguyên ảnh theo tỉ lệ gốc (không cắt), chỉ giới hạn chiều cao tối đa
    image = el('img', {
      className: 'block h-auto max-h-72 w-auto max-w-full transition duration-500 group-hover:scale-105',
      attrs: { src: imageUrl, alt: product.name, loading: 'lazy' },
    });
    image.addEventListener('error', () => image.remove(), { once: true });
  }

  const photoLink = el('a', {
    className: 'group relative inline-block min-h-32 min-w-32 max-w-full overflow-hidden rounded-2xl bg-cream-100 shadow-sm '
      + 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600',
    attrs: { href, 'aria-label': product.name },
  }, [
    image,
    product.sale_type === 'UNIQUE'
      ? el('span', { className: 'absolute left-3 top-3 rounded-full bg-earth-500 px-3 py-1 text-xs font-medium text-white', text: 'Độc bản' })
      : null,
  ]);
  // Ảnh nằm giữa ô của nó; hàng chẵn đảo ô ảnh sang phải
  const photo = el('div', { className: `flex justify-center ${flip ? 'md:order-2' : ''}` }, [photoLink]);

  const details = el('div', { className: `min-w-0 ${flip ? 'md:text-right' : ''}` }, [
    el('span', {
      className: 'block text-4xl font-bold leading-none text-earth-300',
      text: String(index + 1).padStart(2, '0'),
      attrs: { 'aria-hidden': 'true' },
    }),
    el('h3', { className: 'mt-2 break-words text-xl font-bold text-stone-900 sm:text-2xl', text: product.name }),
    el('div', { className: `mt-2 flex ${flip ? 'md:justify-end' : ''}` }, [ProductLineTags({ product })]),
    product.description
      ? el('p', { className: 'mt-3 line-clamp-3 text-base leading-relaxed text-stone-600', text: product.description })
      : null,
    el('p', { className: 'mt-3 text-xl font-bold text-brand-700', text: formatPrice(product.price) }),
    soldOut ? el('p', { className: 'mt-1 text-sm text-stone-500', text: 'Hết hàng' }) : null,
    el('a', {
      className: 'mt-4 inline-flex min-h-11 items-center rounded-full bg-brand-700 px-6 text-sm font-medium text-white hover:bg-brand-800',
      text: 'Xem chi tiết',
      attrs: { href, 'aria-label': `Xem chi tiết: ${product.name}` },
    }),
  ]);

  // Hàng hẹp ở giữa trang: ảnh và chữ nằm sát nhau (cột ảnh theo cỡ ảnh, cột chữ chiếm phần còn lại)
  const columns = flip ? 'md:grid-cols-[minmax(0,1fr)_auto]' : 'md:grid-cols-[auto_minmax(0,1fr)]';
  return el('article', { className: `mx-auto grid w-full max-w-4xl items-center gap-5 md:gap-10 ${columns}` }, [photo, details]);
}

function RowsSkeleton() {
  const row = () => el('div', { className: 'mx-auto h-60 max-w-4xl animate-pulse rounded-2xl bg-cream-200' });
  return el('div', { className: 'space-y-10', attrs: { 'aria-busy': 'true', 'aria-label': 'Đang tải' } }, [row(), row()]);
}

/**
 * Khu sản phẩm nổi bật dạng hàng so le (dùng cho "Sản phẩm bán chạy" ở trang chủ).
 * loadItems: async () => mảng sản phẩm (dòng từ get_best_selling_products, có `description`).
 */
export function FeaturedShowcase({ id, title, loadItems, emptyMessage }) {
  const body = el('div');
  const section = el('section', { className: 'branch-deco relative mb-16', attrs: { 'aria-labelledby': id } }, [
    SectionHeading({ id, title }),
    body,
  ]);

  loadInto(body, {
    skeleton: RowsSkeleton,
    load: loadItems,
    empty: { title: 'Chưa có sản phẩm', message: emptyMessage },
    draw: (items) => el('div', { className: 'space-y-8 md:space-y-10' }, items.map((product, index) => FeaturedRow({ product, index }))),
  })();
  return section;
}
