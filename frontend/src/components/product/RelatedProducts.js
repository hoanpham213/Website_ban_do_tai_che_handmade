import { el, render } from '../../lib/dom.js';
import { getRelatedSections, attachImagePaths } from '../../services/products.js';
import { ProductCard } from './ProductCard.js';
import { Icon } from '../ui/Icon.js';
import { LoadingSkeleton, loadInto } from '../common/States.js';
import { SectionHeading } from '../common/SectionHeading.js';

const ARROW_CLASS = 'absolute top-1/3 z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white text-stone-700 '
  + 'shadow-md ring-1 ring-cream-200 transition-colors hover:bg-brand-700 hover:text-white';

/** Số thẻ hiện cùng lúc, khớp số cột của lưới sản phẩm (2 / 3 / 4 cột). */
function visibleCount() {
  if (window.innerWidth >= 1024) return 4;
  if (window.innerWidth >= 640) return 3;
  return 2;
}

/**
 * Khu "Sản phẩm cùng danh mục" ở trang chi tiết: thanh trượt từng thẻ một.
 * Các thẻ đầu là sản phẩm cùng nhóm vật liệu (tối đa 4), tiếp theo là sản phẩm nhóm vật liệu khác (tối đa 4).
 * Bấm ">" trượt sang một thẻ; khi đã hiện thẻ cuối, ">" thành liên kết tới trang "Tất cả sản phẩm".
 * Không có sản phẩm nào thì ẩn cả khu.
 */
export function RelatedProducts({ product }) {
  const body = el('div');
  const section = el('section', { className: 'mb-16', attrs: { 'aria-labelledby': 'related-products-title' } }, [
    SectionHeading({ id: 'related-products-title', title: 'Sản phẩm cùng danh mục' }),
    body,
  ]);

  function show(products) {
    let offset = 0;
    let visible = visibleCount();

    const track = el('div', { className: 'flex transition-transform duration-300 ease-out motion-reduce:transition-none' },
      products.map((item, index) => el('div', { className: 'shrink-0 basis-1/2 px-2 pb-10 sm:basis-1/3 lg:basis-1/4' }, [ProductCard({ product: item, index })])));
    const prev = el('button', {
      className: `${ARROW_CLASS} -left-2 sm:-left-5`,
      attrs: { type: 'button', 'aria-label': 'Xem sản phẩm trước' },
      on: { click: () => go(offset - 1) },
    }, [Icon({ name: 'prev' })]);
    const nextButton = el('button', {
      className: `${ARROW_CLASS} -right-2 sm:-right-5`,
      attrs: { type: 'button', 'aria-label': 'Xem sản phẩm tiếp theo' },
      on: { click: () => go(offset + 1) },
    }, [Icon({ name: 'next' })]);
    const nextLink = el('a', {
      className: `${ARROW_CLASS} -right-2 sm:-right-5`,
      attrs: { href: '/products.html', 'aria-label': 'Xem tất cả sản phẩm', title: 'Tất cả sản phẩm' },
    }, [Icon({ name: 'next' })]);

    function go(next) {
      const maxOffset = Math.max(0, products.length - visible);
      offset = Math.min(Math.max(next, 0), maxOffset);
      track.style.transform = `translateX(-${(offset * 100) / visible}%)`;
      [...track.children].forEach((slot, i) => { slot.inert = i < offset || i >= offset + visible; });
      prev.hidden = offset === 0;
      const atEnd = offset >= maxOffset;
      nextButton.hidden = atEnd;
      nextLink.hidden = !atEnd;
    }

    window.addEventListener('resize', () => {
      if (!section.isConnected) return;
      const now = visibleCount();
      if (now !== visible) { visible = now; go(offset); }
    });

    render(body, el('div', { className: 'relative' }, [
      el('div', { className: 'overflow-hidden px-1 pt-6' }, [track]),
      prev, nextButton, nextLink,
    ]));
    go(0);
  }

  loadInto(body, {
    skeleton: () => LoadingSkeleton({ variant: 'cards', count: 4 }),
    load: async () => {
      const { same, others } = await getRelatedSections(product);
      return [...same, ...others];
    },
    empty: () => { section.hidden = true; return null; }, // không có sản phẩm nào thì ẩn cả khu
    draw: async (products) => show(await attachImagePaths(products)),
  })();
  return section;
}
