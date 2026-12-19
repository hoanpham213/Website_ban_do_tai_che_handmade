import { initPage } from '../app.js';
import { el, render, getQueryParam } from '../lib/dom.js';
import { formatDateTime, formatPrice, one } from '../lib/format.js';
import { getMyOrder, cancelMyOrder, confirmOrderReceived, startOnlinePayment } from '../services/orders.js';
import { ORDER_STATUS, PAYMENT_METHOD } from '../config/constants.js';
import { LoadingSkeleton, loadInto } from '../components/common/States.js';
import { Icon } from '../components/ui/Icon.js';
import { StatusBadge } from '../components/common/Display.js';
import { Button, ButtonLink, runAction } from '../components/ui/Button.js';
import { confirmDialog } from '../components/common/ConfirmDialog.js';
import { OrderReviews } from '../components/order/OrderReviews.js';

// Chỉ để quyết định có hiện nút hay không. Database (store_settings) mới là nơi quyết định thật.
const CANCELLABLE = ['PENDING', 'CONFIRMED'];
const REVIEWABLE = ['DELIVERED', 'COMPLETED']; // khớp policy "reviews: insert if purchased"

// Đơn trực tuyến còn thanh toán được: chưa trả tiền, đơn còn chờ và chưa quá hạn.
// Chỉ để quyết định có hiện nút hay không; database (prepare_online_payment) mới là nơi quyết định thật.
function canPayOnline(order, payment) {
  return payment?.method === 'ONLINE' && ['UNPAID', 'FAILED'].includes(payment.status)
    && order.status === 'PENDING' && order.payment_deadline && new Date(order.payment_deadline) > new Date();
}

function PayButton(order) {
  const pay = Button({ label: 'Thanh toán ngay', className: 'w-full sm:w-auto' });
  pay.addEventListener('click', () => runAction(pay, async () => {
    window.location.assign(await startOnlinePayment(order.order_code));
  }, { busy: 'Đang chuyển tới VNPay...' }));
  return pay;
}

// Các nút ở cuối trang: một nút chính (nếu có) rồi tới Hủy đơn
function OrderActions(order, payment, reload) {
  const actions = [];
  if (canPayOnline(order, payment)) actions.push(PayButton(order));
  if (order.status === 'DELIVERED') {
    const confirm = Button({ label: 'Đã nhận được hàng', className: 'w-full sm:w-auto' });
    confirm.addEventListener('click', async () => {
      if (await runAction(confirm, () => confirmOrderReceived(order.order_code), { busy: 'Đang xác nhận...', success: 'Cảm ơn bạn đã xác nhận!' })) await reload();
    });
    actions.push(confirm);
  }
  if (CANCELLABLE.includes(order.status)) {
    const cancel = Button({ label: 'Hủy đơn', variant: 'secondary', className: 'w-full sm:w-auto' });
    cancel.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: 'Hủy đơn hàng?', message: `Đơn ${order.order_code} sẽ bị hủy và không thể khôi phục.`, confirmLabel: 'Hủy đơn', danger: true });
      if (ok && await runAction(cancel, () => cancelMyOrder(order.order_code, 'Khách hủy'), { busy: 'Đang hủy...', success: 'Đã hủy đơn hàng' })) await reload();
    });
    actions.push(cancel);
  }
  return actions.length > 0 ? el('div', { className: 'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end' }, actions) : null;
}

// Class đầy đủ (không ghép chuỗi) để Tailwind nhận diện được.
const HEADER_TONES = {
  success: { circle: 'bg-brand-700 text-white', icon: 'check' },
  warning: { circle: 'bg-amber-500 text-white', icon: 'clock' },
  danger: { circle: 'bg-red-700 text-white', icon: 'close' },
  neutral: { circle: 'bg-brand-700 text-white', icon: 'box' },
};

// Phần đầu: biểu tượng, tình trạng, một dòng phụ, mã đơn bên phải. Kết quả thanh toán đọc từ database, không từ URL.
function OrderHeader(order, payment, { isNew, fromPay }) {
  const canPay = canPayOnline(order, payment);
  let tone = 'neutral';
  let title = ORDER_STATUS[order.status]?.label ?? order.status;
  let note = `Đặt lúc ${formatDateTime(order.created_at)}`;

  if (order.status === 'CANCELLED') {
    tone = 'danger'; title = 'Đơn hàng đã hủy';
  } else if (fromPay && payment?.method === 'ONLINE' && payment.status === 'PAID') {
    tone = 'success'; title = 'Thanh toán thành công!';
  } else if (fromPay && payment?.method === 'ONLINE') {
    tone = 'warning'; title = 'Thanh toán chưa thành công';
    note = canPay ? `Bạn chưa bị trừ tiền. Hãy thử lại trước ${formatDateTime(order.payment_deadline)}.` : 'Đơn này không còn thanh toán được.';
  } else if (canPay) {
    tone = 'warning'; title = isNew ? 'Đã tạo đơn, chờ thanh toán' : 'Chờ thanh toán';
    note = `Thanh toán trước ${formatDateTime(order.payment_deadline)}, quá hạn đơn sẽ tự hủy.`;
  } else if (isNew) {
    tone = 'success'; title = 'Đặt hàng thành công!';
  }

  const t = HEADER_TONES[tone];
  return el('div', { className: 'flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6', attrs: { role: 'status' } }, [
    el('div', { className: 'flex min-w-0 items-center gap-4' }, [
      el('span', { className: `flex size-12 shrink-0 items-center justify-center rounded-full text-xl ${t.circle}` }, [Icon({ name: t.icon })]),
      el('div', { className: 'min-w-0' }, [
        el('p', { className: 'text-lg font-semibold text-stone-900', text: title }),
        el('p', { className: 'text-sm text-stone-500', text: note }),
      ]),
    ]),
    el('div', { className: 'shrink-0 sm:text-right' }, [
      el('p', { className: 'text-xs text-stone-500', text: 'Mã đơn hàng' }),
      el('p', { className: 'text-xl font-semibold text-earth-700', text: order.order_code }),
    ]),
  ]);
}

// Một dòng "nhãn bên trái, giá trị bên phải"
const Row = (label, value, { strong = false } = {}) => el('div', { className: `flex items-start justify-between gap-6 py-3 text-sm ${strong ? 'font-semibold text-stone-900' : ''}` }, [
  el('dt', { className: strong ? '' : 'shrink-0 text-stone-500', text: label }),
  el('dd', { className: `min-w-0 break-words text-right ${strong ? 'text-base text-earth-700' : 'font-medium text-stone-900'}` }, [value]),
]);

function OrderView(order, { isNew, fromPay, reload }) {
  const payment = one(order.payments);
  const history = [...(order.order_status_histories ?? [])].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  const subtotal = Number(order.subtotal);
  const shippingFee = Number(order.shipping_fee);
  const total = subtotal + shippingFee;

  const rows = [
    Row('Trạng thái', StatusBadge({ status: order.status, statusMap: ORDER_STATUS })),
    order.cancel_reason ? Row('Lý do hủy', order.cancel_reason) : null,
    payment ? Row('Thanh toán', PAYMENT_METHOD[payment.method]?.label ?? payment.method) : null,
    payment?.status === 'PAID' && payment.paid_at ? Row('Thanh toán lúc', formatDateTime(payment.paid_at)) : null,
    Row('Người nhận', `${order.recipient_name} · ${order.recipient_phone}`),
    Row('Địa chỉ', `${order.ship_street_address}, ${order.ship_ward}, ${order.ship_province}`),
    order.customer_note ? Row('Ghi chú', order.customer_note) : null,
  ];
  const itemRows = [
    ...order.order_items.map((item) => Row(`${item.product_name} × ${item.quantity}`, formatPrice(item.unit_price * item.quantity))),
    Row('Tạm tính', formatPrice(subtotal)),
    Row('Phí giao hàng', formatPrice(shippingFee)),
    Row('Tổng cộng', formatPrice(total), { strong: true }),
  ];
  const actions = OrderActions(order, payment, reload);
  const sectionTitle = (text) => el('h2', { className: 'text-sm font-semibold text-stone-900', text });

  return el('div', { className: 'mx-auto max-w-5xl space-y-6' }, [
    // Một khối duy nhất: đầu (tình trạng + tổng tiền), thân hai cột (sản phẩm | thông tin đơn), chân (lịch sử + nút)
    el('div', { className: 'divide-y divide-cream-200 rounded-2xl bg-white shadow-sm ring-1 ring-cream-200' }, [
      OrderHeader(order, payment, { isNew, fromPay }),
      el('div', { className: 'grid grid-cols-1 divide-y divide-cream-200 lg:grid-cols-2 lg:divide-x lg:divide-y-0' }, [
        el('div', { className: 'p-5 sm:p-6' }, [sectionTitle('Sản phẩm'), el('dl', { className: 'divide-y divide-cream-200' }, itemRows)]),
        el('div', { className: 'p-5 sm:p-6' }, [sectionTitle('Thông tin đơn hàng'), el('dl', { className: 'divide-y divide-cream-200' }, rows)]),
      ]),
      history.length > 0
        ? el('details', { className: 'px-5 py-3 text-sm sm:px-6' }, [
            el('summary', { className: 'cursor-pointer font-medium text-stone-900', text: 'Lịch sử đơn hàng' }),
            el('ol', { className: 'mt-3 space-y-2 border-l-2 border-brand-100 pl-4' }, history.map((h) => el('li', {}, [
              el('p', { className: 'font-medium text-stone-800', text: ORDER_STATUS[h.to_status]?.label ?? h.to_status }),
              el('p', { className: 'text-xs text-stone-500', text: formatDateTime(h.created_at) }),
              h.note ? el('p', { className: 'text-stone-600', text: h.note }) : null,
            ]))),
          ])
        : null,
      actions ? el('div', { className: 'p-5 sm:p-6' }, [actions]) : null,
    ]),
    REVIEWABLE.includes(order.status) ? OrderReviews({ items: order.order_items }) : null,
  ]);
}

initPage({
  title: 'Chi tiết đơn hàng',
  access: 'customer',
  render: async (main) => {
    const code = getQueryParam('code');
    const isNew = getQueryParam('new') === '1';
    const fromPay = getQueryParam('from') === 'pay'; // vừa từ cổng thanh toán quay về
    const content = el('div');
    render(main, content);

    const load = loadInto(content, {
      load: () => (code ? getMyOrder(code) : null),
      keep: true,
      skeleton: () => LoadingSkeleton({ count: 6 }),
      empty: {
        title: 'Không tìm thấy đơn hàng',
        action: ButtonLink({ label: 'Xem đơn hàng của tôi', href: '/orders.html', variant: 'secondary' }),
      },
      draw: (order) => OrderView(order, { isNew, fromPay, reload: load }),
    });
    await load();
  },
});
