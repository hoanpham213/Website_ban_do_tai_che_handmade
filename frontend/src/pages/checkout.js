import { initPage } from '../app.js';
import { el, render } from '../lib/dom.js';
import { toUserMessage } from '../lib/errors.js';
import { formatPrice } from '../lib/format.js';
import { getCartItems, calcCartSubtotal, readCheckoutItemIds } from '../services/cart.js';
import { listAddresses, createAddress } from '../services/addresses.js';
import { getShippingFee, placeOrder, startOnlinePayment } from '../services/orders.js';
import { PAYMENT_METHOD } from '../config/constants.js';
import { LoadingSkeleton, EmptyState, ErrorState } from '../components/common/States.js';
import { Button, ButtonLink, runWithLoading } from '../components/ui/Button.js';
import { showToast } from '../components/ui/Toast.js';
import { Icon } from '../components/ui/Icon.js';
import { cartItemProblem } from '../components/cart/CartItem.js';
import { AddressForm, AddressText } from '../components/account/AddressForm.js';
import { renderLeafPage } from '../components/common/LeafPage.js';

// Phương thức thanh toán đang bật. ONLINE cần Edge Function payment-create và Secrets VNPay (xem README).
const ENABLED_PAYMENT_METHODS = ['COD', 'ONLINE'];
const NOTE_MAX_LENGTH = 500; // khớp CHECK của orders.customer_note

const sectionTitle = (text) => el('h2', { className: 'text-sm font-semibold text-stone-900', text });
// Ô chọn dạng thẻ (địa chỉ, phương thức thanh toán): viền nâu + nền nhạt khi được chọn
const OPTION_CLASS = 'flex gap-3 rounded-lg border border-stone-200 px-3 py-2.5 has-[:checked]:border-brand-700 has-[:checked]:bg-brand-100';
const radio = (name, value, checked, onChange, disabled = false) => el('input', {
  className: 'mt-1 h-4 w-4 accent-brand-700',
  attrs: { type: 'radio', name, value, checked, disabled },
  on: { change: onChange },
});
const radioGroup = (label, options, className = 'space-y-2') => el('div', { className, attrs: { role: 'radiogroup', 'aria-label': label } }, options);

/** Chọn địa chỉ giao hàng hoặc thêm địa chỉ mới. Trả về phần tử + hàm đọc id đang chọn. */
function AddressPicker({ addresses, selectedId, onAdded }) {
  const container = el('section', { className: 'space-y-3' });
  let currentId = selectedId;

  const showForm = (allowCancel) => {
    render(container, sectionTitle('Thêm địa chỉ giao hàng'), AddressForm({
      submitLabel: 'Lưu và dùng địa chỉ này',
      onSubmit: async (address) => {
        const created = await createAddress(address);
        onAdded(created.id);
      },
      onCancel: allowCancel ? () => showList() : undefined,
    }));
  };

  const showList = () => {
    const options = addresses.map((address) => el('label', { className: `${OPTION_CLASS} cursor-pointer` }, [
      radio('addressId', address.id, address.id === currentId, () => { currentId = address.id; }),
      el('div', {}, [
        AddressText({ address }),
        address.is_default ? el('span', { className: 'mt-1 inline-block text-xs font-medium text-brand-700', text: 'Mặc định' }) : null,
      ]),
    ]));
    render(container,
      sectionTitle('Địa chỉ giao hàng'),
      radioGroup('Địa chỉ giao hàng', options),
      el('button', { className: 'text-sm font-medium text-brand-700 hover:underline', text: '+ Thêm địa chỉ mới', attrs: { type: 'button' }, on: { click: () => showForm(true) } }));
  };

  if (addresses.length === 0) showForm(false); else showList();
  return { element: container, getSelectedId: () => currentId };
}

function PaymentPicker() {
  let method = ENABLED_PAYMENT_METHODS[0];
  const options = Object.entries(PAYMENT_METHOD).map(([key, meta]) => {
    const enabled = ENABLED_PAYMENT_METHODS.includes(key);
    return el('label', { className: `${OPTION_CLASS} ${enabled ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}` }, [
      radio('paymentMethod', key, key === method, () => { method = key; }, !enabled),
      el('div', {}, [
        el('p', { className: 'text-sm font-medium text-stone-900', text: meta.label }),
        enabled ? (meta.hint ? el('p', { className: 'text-xs text-stone-500', text: meta.hint }) : null) : el('p', { className: 'text-xs text-stone-500', text: 'Đang phát triển' }),
      ]),
    ]);
  });
  return {
    element: el('section', { className: 'space-y-3' }, [sectionTitle('Phương thức thanh toán'), radioGroup('Phương thức thanh toán', options, 'grid gap-2 sm:grid-cols-2')]),
    getMethod: () => method,
  };
}

initPage({
  title: 'Thanh toán',
  access: 'customer',
  render: async (main) => {
    const content = el('div');
    renderLeafPage(main, { id: 'checkout-title', title: 'Thanh toán' }, [content]);
    // Chỉ thanh toán các dòng được chọn ở giỏ hàng (?items=...); không có tham số thì thanh toán cả giỏ.
    const selectedIds = readCheckoutItemIds();

    async function load(preferredAddressId) {
      render(content, LoadingSkeleton({ count: 6 }));
      try {
        const [cartItems, addresses, shippingFee] = await Promise.all([getCartItems(), listAddresses(), getShippingFee()]);
        const items = selectedIds ? cartItems.filter((item) => selectedIds.includes(item.id)) : cartItems;

        if (items.length === 0) {
          render(content, EmptyState({
            title: selectedIds ? 'Chưa có sản phẩm nào được chọn' : 'Giỏ hàng đang trống',
            message: selectedIds ? 'Hãy quay lại giỏ hàng và chọn sản phẩm bạn muốn thanh toán.' : undefined,
            action: selectedIds
              ? ButtonLink({ label: 'Về giỏ hàng', href: '/cart.html' })
              : ButtonLink({ label: 'Xem sản phẩm', href: '/products.html' }),
          }));
          return;
        }
        if (items.some((item) => cartItemProblem(item))) {
          render(content, EmptyState({
            title: 'Giỏ hàng có sản phẩm cần xử lý',
            message: 'Một số sản phẩm đã hết hàng hoặc ngừng bán.',
            action: ButtonLink({ label: 'Về giỏ hàng', href: '/cart.html' }),
          }));
          return;
        }

        const defaultId = preferredAddressId ?? (addresses.find((a) => a.is_default) ?? addresses[0])?.id ?? null;
        const addressPicker = AddressPicker({ addresses, selectedId: defaultId, onAdded: (id) => load(id) });
        const paymentPicker = PaymentPicker();
        const noteInput = el('textarea', {
          className: 'block w-full rounded-lg border border-stone-300 px-3 py-2 text-base',
          attrs: { id: 'customer-note', maxlength: NOTE_MAX_LENGTH, rows: 2, placeholder: 'Ví dụ: giao giờ hành chính' },
        });

        const subtotal = calcCartSubtotal(items);
        const total = subtotal + shippingFee;
        const formError = el('p', { className: 'text-sm text-red-700', attrs: { role: 'alert' } });
        const placeButton = Button({ label: 'Đặt hàng', className: 'w-full' });

        placeButton.addEventListener('click', () => {
          formError.textContent = '';
          const addressId = addressPicker.getSelectedId();
          if (!addressId) {
            formError.textContent = 'Vui lòng chọn hoặc thêm địa chỉ giao hàng.';
            return;
          }
          runWithLoading(placeButton, async () => {
            try {
              const order = await placeOrder({
                addressId,
                paymentMethod: paymentPicker.getMethod(),
                expectedTotal: total,
                customerNote: noteInput.value.trim(),
                cartItemIds: items.map((item) => item.id),
              });
              if (paymentPicker.getMethod() === 'ONLINE') {
                // Chuyển thẳng tới VNPay. Nếu tạo link lỗi thì vào trang đơn hàng, ở đó có nút "Thanh toán ngay" để thử lại.
                const paymentUrl = await startOnlinePayment(order.order_code).catch((paymentError) => { console.error(paymentError); return null; });
                if (paymentUrl) {
                  window.location.assign(paymentUrl);
                  return;
                }
              }
              window.location.assign(`/order.html?code=${encodeURIComponent(order.order_code)}&new=1`);
            } catch (error) {
              const code = error?.message;
              if (code === 'PRICE_CHANGED' || code === 'OUT_OF_STOCK' || code === 'PRODUCT_UNAVAILABLE') {
                showToast(toUserMessage(error), 'error', 6000);
                await load(addressId); // tải lại giá và tồn kho mới nhất
                return;
              }
              formError.textContent = toUserMessage(error);
            }
          }, 'Đang đặt hàng...');
        });

        const summaryRow = (label, value, strong = false) => el('div', {
          className: `flex items-baseline justify-between gap-4 ${strong ? 'border-t border-cream-200 pt-3 text-stone-900' : 'text-sm text-stone-600'}`,
        }, [
          el('dt', { className: strong ? 'font-semibold' : '', text: label }),
          el('dd', { className: strong ? 'text-lg font-semibold text-earth-700' : '', text: value }),
        ]);

        // Một khối duy nhất, hai cột: trái = thông tin cần chọn, phải = đơn hàng + nút đặt
        render(content, el('div', { className: 'mx-auto max-w-5xl space-y-3' }, [
          el('a', { className: 'inline-flex items-center gap-2 text-sm text-stone-600 hover:text-brand-700', attrs: { href: '/cart.html' } }, [Icon({ name: 'back' }), 'Quay lại giỏ hàng']),
          el('div', { className: 'grid grid-cols-1 divide-y divide-cream-200 rounded-2xl bg-white shadow-sm ring-1 ring-cream-200 lg:grid-cols-[minmax(0,1fr)_22rem] lg:divide-x lg:divide-y-0' }, [
            el('div', { className: 'space-y-6 p-5 sm:p-6' }, [
              addressPicker.element,
              paymentPicker.element,
              el('section', { className: 'space-y-3' }, [
                el('label', { className: 'block text-sm font-semibold text-stone-900', text: 'Ghi chú cho cửa hàng', attrs: { for: 'customer-note' } }),
                noteInput,
              ]),
            ]),
            el('div', { className: 'space-y-4 p-5 sm:p-6 lg:self-start' }, [
              sectionTitle(`Đơn hàng của bạn (${items.length} sản phẩm)`),
              el('ul', { className: 'divide-y divide-cream-200' }, items.map((item) => el('li', { className: 'flex justify-between gap-3 py-2 text-sm' }, [
                el('span', { className: 'min-w-0 text-stone-800', text: `${item.products?.name ?? ''} × ${item.quantity}` }),
                el('span', { className: 'shrink-0 font-medium text-stone-900', text: formatPrice(Number(item.products?.price ?? 0) * item.quantity) }),
              ]))),
              el('dl', { className: 'space-y-2' }, [
                summaryRow('Tạm tính', formatPrice(subtotal)),
                summaryRow('Phí giao hàng', formatPrice(shippingFee)),
                summaryRow('Tổng cộng', formatPrice(total), true),
              ]),
              el('p', { className: 'text-xs leading-5 text-stone-500', text: 'Giá và tồn kho được kiểm tra lại khi đặt hàng.' }),
              el('div', { className: 'space-y-2' }, [formError, placeButton]),
            ]),
          ]),
        ]));
      } catch (error) {
        render(content, ErrorState({ message: toUserMessage(error), onRetry: () => load(preferredAddressId) }));
      }
    }
    await load();
  },
});
