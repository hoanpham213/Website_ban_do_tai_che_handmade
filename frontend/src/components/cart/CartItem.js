import { el } from '../../lib/dom.js';
import { formatPrice } from '../../lib/format.js';
import { getImageUrl, getAvailable, getPrimaryImagePath, productUrl } from '../../services/products.js';
import { PriceDisplay } from '../common/Display.js';
import { Icon } from '../ui/Icon.js';

const MAX_QUANTITY = 99; // khớp CHECK của cart_items

/** Số lượng tối đa được chọn cho một dòng giỏ hàng. */
export function maxQuantityOf(product) {
  if (!product) return 0;
  return product.sale_type === 'UNIQUE' ? 1 : Math.min(MAX_QUANTITY, getAvailable(product));
}

/** Dòng giỏ hàng có vấn đề (ngừng bán / không đủ hàng) thì không cho chọn thanh toán. */
export function cartItemProblem(item) {
  const product = item.products;
  if (!product) return 'Sản phẩm không còn được bán. Vui lòng xóa khỏi giỏ.';
  const available = getAvailable(product);
  if (available <= 0) return 'Sản phẩm đã hết hàng.';
  if (item.quantity > available) return `Chỉ còn ${available} sản phẩm. Vui lòng giảm số lượng.`;
  return null;
}

const RING_ON = 'ring-brand-500';
const RING_OFF = 'ring-cream-200';

/**
 * Một dòng trong giỏ hàng (hoặc danh sách sản phẩm ở trang thanh toán khi readOnly).
 * item: dòng từ cart.getCartItems(); item.products = null khi sản phẩm đã ngừng bán (RLS ẩn).
 * Ô chọn chỉ hiện khi không readOnly; dòng có vấn đề không chọn được.
 * @param {{ item: object, selected?: boolean, onSelectChange?: (item, checked: boolean) => void,
 *           onQuantityChange?: (item, qty: number) => Promise<void>, onRemove?: (item) => Promise<void>,
 *           readOnly?: boolean }} props
 */
export function CartItem({ item, selected = false, onSelectChange, onQuantityChange, onRemove, readOnly = false }) {
  const product = item.products;
  const problem = cartItemProblem(item);
  const selectable = !readOnly && !problem;
  const max = maxQuantityOf(product);
  let busy = false;

  // Khóa cả dòng trong lúc gửi request để tránh bấm liên tục
  const guard = async (task) => {
    if (busy) return;
    busy = true;
    row.setAttribute('aria-busy', 'true');
    row.classList.add('opacity-60');
    try { await task(); } finally {
      busy = false;
      row.removeAttribute('aria-busy');
      row.classList.remove('opacity-60');
    }
  };

  const setRing = (checked) => {
    row.classList.toggle(RING_ON, checked);
    row.classList.toggle(RING_OFF, !checked);
  };

  const checkbox = readOnly ? null : el('label', {
    className: `flex shrink-0 items-center self-center p-1 ${selectable ? 'cursor-pointer' : 'cursor-not-allowed'}`,
  }, [
    el('input', {
      className: 'size-5 accent-brand-700 disabled:opacity-40',
      attrs: {
        type: 'checkbox',
        checked: selectable && selected,
        disabled: !selectable,
        'aria-label': product ? `Chọn "${product.name}" để thanh toán` : 'Chọn sản phẩm để thanh toán',
      },
      on: {
        change: (event) => {
          setRing(event.target.checked);
          onSelectChange?.(item, event.target.checked);
        },
      },
    }),
  ]);

  const stepButton = (label, ariaLabel, nextQty, disabled) => el('button', {
    className: 'inline-flex size-10 items-center justify-center rounded-full text-lg text-stone-700 hover:bg-cream-100 disabled:opacity-40',
    text: label,
    attrs: { type: 'button', 'aria-label': ariaLabel, disabled },
    on: { click: () => guard(() => onQuantityChange(item, nextQty)) },
  });

  const quantityControl = readOnly || !product
    ? el('span', { className: 'text-sm text-stone-600', text: `Số lượng: ${item.quantity}` })
    : el('div', { className: 'inline-flex items-center rounded-full border border-earth-300 bg-white' }, [
        stepButton('−', 'Giảm số lượng', item.quantity - 1, item.quantity <= 1),
        el('span', { className: 'min-w-8 text-center text-sm font-medium', text: item.quantity, attrs: { 'aria-live': 'polite' } }),
        stepButton('+', 'Tăng số lượng', item.quantity + 1, item.quantity >= max),
      ]);

  const removeButton = readOnly ? null : el('button', {
    className: 'inline-flex size-10 items-center justify-center rounded-full text-stone-500 hover:bg-cream-100 hover:text-red-700',
    attrs: { type: 'button', 'aria-label': product ? `Xóa "${product.name}" khỏi giỏ hàng` : 'Xóa khỏi giỏ hàng' },
    on: { click: () => guard(() => onRemove(item)) },
  }, [Icon({ name: 'trash' })]);

  const productHref = product ? productUrl(product.slug) : null;
  const imageUrl = product ? getImageUrl(getPrimaryImagePath(product)) : null;
  const image = el('div', { className: 'size-20 shrink-0 overflow-hidden rounded-xl bg-cream-100 sm:size-28' }, [
    imageUrl ? el('img', { className: 'h-full w-full object-cover', attrs: { src: imageUrl, alt: product.name, loading: 'lazy' } }) : null,
  ]);

  const row = el('li', {
    className: `flex items-stretch gap-2 rounded-2xl bg-white p-3 shadow-sm ring-1 transition-shadow sm:gap-4 sm:p-4 ${selectable && selected ? RING_ON : RING_OFF}`,
  }, [
    checkbox,
    productHref ? el('a', { className: 'shrink-0', attrs: { href: productHref, tabindex: '-1', 'aria-hidden': 'true' } }, [image]) : image,
    el('div', { className: 'flex min-w-0 flex-1 flex-col gap-1' }, [
      product
        ? el('a', { className: 'line-clamp-2 font-medium text-stone-800 hover:text-brand-700', text: product.name, attrs: { href: productHref } })
        : el('p', { className: 'font-medium text-stone-500', text: 'Sản phẩm không còn được bán' }),
      product ? PriceDisplay({ amount: product.price, className: 'text-sm' }) : null,
      product?.sale_type === 'UNIQUE' ? el('p', { className: 'text-xs text-earth-700', text: 'Độc bản – chỉ mua được 1 chiếc' }) : null,
      problem ? el('p', { className: 'text-sm text-red-700', text: problem, attrs: { role: 'alert' } }) : null,
      el('div', { className: 'mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-2' }, [
        quantityControl,
        el('div', { className: 'flex items-center gap-1' }, [
          product ? el('span', { className: 'font-semibold text-earth-700', text: formatPrice(Number(product.price) * item.quantity) }) : null,
          removeButton,
        ]),
      ]),
    ]),
  ]);
  return row;
}
