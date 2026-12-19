import { initPage } from '../app.js';
import { el } from '../lib/dom.js';
import { getFavorites, removeFavorite } from '../services/favorites.js';
import { addToCart } from '../services/cart.js';
import { getAvailable, getPrimaryImagePath, attachImagePaths } from '../services/products.js';
import { LoadingSkeleton, loadInto } from '../components/common/States.js';
import { renderLeafPage } from '../components/common/LeafPage.js';
import { ButtonLink, runAction } from '../components/ui/Button.js';
import { Icon } from '../components/ui/Icon.js';
import { ProductCard } from '../components/product/ProductCard.js';

// Luôn 2 sản phẩm một hàng (cả trên điện thoại)
const FAVORITES_GRID_CLASS = 'grid grid-cols-2 gap-x-5 gap-y-10 px-1 pb-10 sm:gap-x-12 sm:gap-y-14';

const ACTION_BASE = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-full text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60';

/** Nút "Bỏ yêu thích" dạng trái tim đặc. */
function RemoveButton({ productId, label, onRemoved }) {
  const button = el('button', {
    className: `${ACTION_BASE} size-10 shrink-0 border border-earth-300 bg-white text-earth-700 hover:bg-cream-100`,
    attrs: { type: 'button', 'aria-label': label, title: 'Bỏ yêu thích' },
  }, [Icon({ name: 'heart', filled: true })]);
  button.addEventListener('click', async () => {
    if (await runAction(button, () => removeFavorite(productId), { busy: '...' })) onRemoved();
  });
  return button;
}

/** Một ô yêu thích: thẻ sản phẩm dùng chung + hàng nút bên dưới. favorite.products = null khi sản phẩm đã ngừng bán (RLS ẩn). */
function FavoriteTile({ favorite, product, index, onRemoved }) {
  const stagger = 'sm:nth-[2n]:mt-10'; // cột phải hạ thấp xuống như tranh treo so le

  if (!product) {
    return el('li', { className: `flex flex-col gap-3 ${stagger}` }, [
      el('div', { className: 'flex aspect-4/3 items-center justify-center rounded-sm bg-white p-4 text-center text-sm text-stone-500 shadow-md ring-1 ring-cream-200' }, [
        'Sản phẩm không còn được bán',
      ]),
      el('div', { className: 'flex justify-center' }, [
        RemoveButton({ productId: favorite.product_id, label: 'Xóa khỏi danh sách yêu thích', onRemoved }),
      ]),
    ]);
  }

  const soldOut = product.available <= 0;
  const cartButton = el('button', {
    className: `${ACTION_BASE} flex-1 bg-brand-700 px-4 text-white hover:bg-brand-800`,
    text: soldOut ? 'Hết hàng' : 'Thêm vào giỏ',
    attrs: { type: 'button', disabled: soldOut },
  });
  cartButton.addEventListener('click', () => runAction(cartButton, () => addToCart(product.id, 1), { busy: 'Đang thêm...', success: 'Đã thêm vào giỏ hàng' }));

  return el('li', { className: `flex flex-col gap-3 ${stagger}` }, [
    ProductCard({ product, index, landscape: true }),
    el('div', { className: 'flex items-center gap-2 px-1' }, [
      cartButton,
      RemoveButton({ productId: product.id, label: `Bỏ "${product.name}" khỏi yêu thích`, onRemoved }),
    ]),
  ]);
}

initPage({
  title: 'Yêu thích',
  access: 'customer',
  render: async (main) => {
    const list = el('div');
    renderLeafPage(main, { id: 'favorites-title', title: 'Yêu thích', className: 'mx-auto max-w-4xl py-10' }, [list]);

    const load = loadInto(list, {
      load: getFavorites,
      keep: true,
      skeleton: () => LoadingSkeleton({ count: 4 }),
      empty: {
        title: 'Chưa có sản phẩm yêu thích',
        message: 'Bấm trái tim ở trang sản phẩm để lưu lại món bạn thích.',
        action: ButtonLink({ label: 'Xem sản phẩm', href: '/products.html' }),
      },
      draw: async (favorites) => {
        // Đưa dữ liệu về dạng thẻ sản phẩm dùng chung (giống kết quả search_products)
        const products = favorites.map(({ products: p }) => (p ? { ...p, image_path: getPrimaryImagePath(p), available: getAvailable(p) } : null));
        await attachImagePaths(products.filter(Boolean));
        return [
          el('p', { className: 'mb-8 -mt-4 text-center text-sm text-stone-500', text: `${favorites.length} sản phẩm bạn đã lưu` }),
          el('ul', { className: FAVORITES_GRID_CLASS }, favorites.map((favorite, index) => FavoriteTile({
            favorite, product: products[index], index, onRemoved: load,
          }))),
        ];
      },
    });
    await load();
  },
});
