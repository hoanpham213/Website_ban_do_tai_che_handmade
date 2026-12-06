import { el } from '../../lib/dom.js';
import { getImageUrl } from '../../services/products.js';
import { PriceDisplay } from '../common/Display.js';
import { PRODUCT_LINES } from '../../config/constants.js';

/** Lưới sản phẩm dùng chung: 2 cột trên điện thoại, tối đa 4 cột trên màn hình lớn. */
export const PRODUCT_GRID_CLASS = 'grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-8 lg:gap-y-10';

/**
 * Thẻ sản phẩm: ảnh vuông, tên một dòng, giá, nút "Xem chi tiết" (cả thẻ là một liên kết).
 * product: một dòng từ search_products ({ name, slug, price, sale_type, image_path, available }).
 */
export function ProductCard({ product }) {
  const imageUrl = getImageUrl(product.image_path);
  const soldOut = product.available <= 0;

  return el('a', {
    className: 'group block text-center',
    attrs: { href: `/product.html?slug=${encodeURIComponent(product.slug)}` },
  }, [
    el('div', { className: 'relative aspect-square overflow-hidden bg-cream-100' }, [
      imageUrl
        ? el('img', {
            className: 'h-full w-full object-cover transition duration-300 group-hover:scale-105',
            attrs: { src: imageUrl, alt: product.name, loading: 'lazy', width: 400, height: 400 },
          })
        : null,
      product.sale_type === 'UNIQUE'
        ? el('span', { className: 'absolute left-2 top-2 rounded-full bg-earth-500 px-2 py-0.5 text-xs font-medium text-white', text: 'Độc bản' })
        : null,
      soldOut
        ? el('span', { className: 'absolute right-2 top-2 rounded-full bg-stone-800/80 px-2 py-0.5 text-xs text-white', text: 'Hết hàng' })
        : null,
    ]),
    el('h3', {
      className: 'mt-4 truncate px-1 text-base font-semibold text-stone-900 group-hover:text-brand-700',
      text: product.name,
      attrs: { title: product.name },
    }),
    el('p', { className: 'mt-1' }, [PriceDisplay({ amount: product.price, className: 'text-base' })]),
    el('span', {
      className: 'mt-4 inline-flex min-h-11 items-center rounded-full border border-brand-700 px-6 text-sm font-semibold uppercase tracking-wide '
        + 'text-brand-700 transition group-hover:bg-brand-700 group-hover:text-white',
      text: 'Xem chi tiết',
    }),
  ]);
}

/** Nhãn "Tái chế" / "Handmade". Sản phẩm có thể có cả hai. */
export function ProductLineTags({ product }) {
  const tags = Object.entries(PRODUCT_LINES)
    .filter(([key]) => (key === 'recycled' ? product.is_recycled : product.is_handmade))
    .map(([, line]) => el('span', {
      className: 'rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-800',
      text: line.label,
    }));
  return tags.length > 0 ? el('div', { className: 'flex flex-wrap gap-1' }, tags) : null;
}

export function ProductGrid({ products }) {
  return el('div', { className: PRODUCT_GRID_CLASS }, products.map((product) => ProductCard({ product })));
}
