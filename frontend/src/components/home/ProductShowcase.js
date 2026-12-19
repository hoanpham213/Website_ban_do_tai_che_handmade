import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { ProductGrid } from '../product/ProductCard.js';
import { attachImagePaths } from '../../services/products.js';
import { LoadingSkeleton, EmptyState, ErrorState } from '../common/States.js';

const SHOWCASE_COUNT = 4;

/** Tiêu đề khu trên trang chủ: chữ căn giữa + đường kẻ và 3 chấm trang trí. Dùng chung cho mọi khu. */
export function SectionHeading({ id, title }) {
  const line = () => el('span', { className: 'h-px w-16 bg-earth-300 sm:w-28 lg:w-36' });
  const dot = () => el('span', { className: 'size-1.5 rounded-full bg-earth-300' });
  return el('div', { className: 'mb-8 text-center' }, [
    el('h2', { className: 'text-3xl font-display font-normal leading-snug text-stone-900 sm:text-4xl lg:text-5xl', text: title, attrs: { id } }),
    el('div', { className: 'mt-4 flex items-center justify-center gap-3', attrs: { 'aria-hidden': 'true' } }, [line(), dot(), dot(), dot(), line()]),
  ]);
}

/**
 * Một khu sản phẩm trên trang chủ: tiêu đề căn giữa có đường kẻ trang trí, lưới sản phẩm, nút "Xem tất cả".
 * loadItems: async () => mảng sản phẩm (dòng từ search_products).
 * hideWhenEmpty: true -> không có sản phẩm thì ẩn cả khu (dùng cho các khu theo vật liệu).
 */
export function ProductShowcase({ id, title, href, loadItems, hideWhenEmpty = false, emptyMessage }) {
  const body = el('div');
  const section = el('section', { className: 'mb-16', attrs: { 'aria-labelledby': id } }, [
    SectionHeading({ id, title }),
    body,
    el('div', { className: 'mt-8 text-center' }, [
      el('a', {
        className: 'inline-flex min-h-11 items-center rounded-full border border-stone-300 px-6 text-sm font-medium text-stone-700 hover:border-brand-700 hover:text-brand-700',
        text: 'Xem tất cả',
        attrs: { href, 'aria-label': `Xem tất cả: ${title}` },
      }),
    ]),
  ]);

  async function load() {
    render(body, LoadingSkeleton({ variant: 'cards', count: SHOWCASE_COUNT }));
    try {
      const items = await loadItems();
      if (items.length === 0) {
        if (hideWhenEmpty) section.hidden = true;
        else render(body, EmptyState({ title: 'Chưa có sản phẩm', message: emptyMessage }));
        return;
      }
      section.hidden = false;
      const shown = await attachImagePaths(items.slice(0, SHOWCASE_COUNT));
      render(body, ProductGrid({ products: shown }));
    } catch (error) {
      section.hidden = false;
      render(body, ErrorState({ message: toUserMessage(error), onRetry: load }));
    }
  }

  load();
  return section;
}
