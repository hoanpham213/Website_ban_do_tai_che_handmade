import { el } from '../../lib/dom.js';
import { formatDateTime, formatPrice, one } from '../../lib/format.js';
import { getOrderForAdmin, updateOrderStatus, markRefunded } from '../../services/admin.js';
import { ORDER_STATUS, PAYMENT_STATUS, PAYMENT_METHOD } from '../../config/constants.js';
import { Button, runAction } from '../ui/Button.js';
import { openDrawer } from '../ui/Drawer.js';
import { confirmDialog, askText } from '../common/ConfirmDialog.js';
import { LoadingSkeleton, ErrorState, loadInto } from '../common/States.js';
import { StatusBadge } from '../common/Display.js';
import { Section } from '../ui/Section.js';
import { SummaryHero } from '../ui/SummaryHero.js';

// Chỉ để quyết định hiện nút nào. Database (admin_update_order_status) mới là nơi kiểm tra thật.
const NEXT_STEP = {
  PENDING: { to: 'CONFIRMED', label: 'Xác nhận đơn' },
  CONFIRMED: { to: 'PROCESSING', label: 'Bắt đầu chuẩn bị hàng' },
  PROCESSING: { to: 'SHIPPING', label: 'Giao cho vận chuyển (xuất kho)' },
  SHIPPING: { to: 'DELIVERED', label: 'Đã giao thành công' },
  DELIVERED: { to: 'COMPLETED', label: 'Hoàn thành đơn' },
};
const ADMIN_CANCELLABLE = ['PENDING', 'CONFIRMED', 'PROCESSING'];

const notice = (text, tone) => el('p', { className: `rounded-xl p-3 text-sm ${tone}`, text });
const totalRow = (label, value, strong = false) => el('div', { className: `flex justify-between gap-3 ${strong ? 'font-semibold text-earth-700' : 'text-stone-600'}` }, [
  el('span', { text: label }),
  el('span', { text: value }),
]);

/**
 * Ngăn kéo chi tiết một đơn hàng: sản phẩm, nơi giao, thanh toán, lịch sử và các nút xử lý.
 * Xử lý xong (đổi trạng thái, hủy, hoàn tiền) thì đóng ngăn kéo và gọi onChanged.
 * @param {{ orderId: number|string, onChanged?: () => void }} props
 */
export function openOrderDrawer({ orderId, onChanged }) {
  const body = el('div');
  const drawer = openDrawer({ title: 'Chi tiết đơn hàng', content: body });
  const load = loadInto(body, {
    load: () => getOrderForAdmin(orderId),
    skeleton: () => { drawer.setFooter(null); return LoadingSkeleton({ count: 4 }); },
    empty: () => ErrorState({ message: 'Không tìm thấy đơn hàng.' }),
    draw: show,
  });

  function show(order) {
    const payment = one(order.payments);
    const history = [...(order.order_status_histories ?? [])].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    const step = NEXT_STEP[order.status];
    const canCancel = ADMIN_CANCELLABLE.includes(order.status);
    const needsRefund = order.status === 'CANCELLED' && payment?.status === 'PAID';
    const onlineUnpaid = step?.to === 'CONFIRMED' && payment?.method === 'ONLINE' && payment?.status !== 'PAID';

    // Xử lý xong thì đóng ngăn kéo và tải lại danh sách
    const act = async (button, task, success, busy) => {
      if (!(await runAction(button, task, { busy, success }))) return;
      drawer.close();
      onChanged?.();
    };

    // ---------- Nút xử lý: hủy bên trái, bước tiếp theo bên phải ----------
    let primary = null;
    if (step) {
      primary = Button({ label: step.label, disabled: onlineUnpaid });
      primary.addEventListener('click', () => act(primary, () => updateOrderStatus(order.id, step.to), 'Đã cập nhật trạng thái đơn', 'Đang cập nhật...'));
    } else if (needsRefund) {
      primary = Button({ label: 'Đã hoàn tiền cho khách' });
      primary.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: 'Xác nhận đã hoàn tiền?',
          message: 'Hệ thống chỉ ghi nhận, không tự chuyển tiền. Hãy hoàn tiền cho khách trước khi xác nhận.',
        });
        if (ok) act(primary, () => markRefunded(order.id), 'Đã ghi nhận hoàn tiền', 'Đang xử lý...');
      });
    }
    let cancel = null;
    if (canCancel) {
      cancel = Button({ label: 'Hủy đơn', variant: 'ghost', className: 'text-red-700 hover:bg-red-50' });
      cancel.addEventListener('click', async () => {
        const reason = await askText({
          title: `Hủy đơn ${order.order_code}?`,
          message: 'Số lượng đang giữ chỗ sẽ được trả lại kho. Thao tác này không thể hoàn tác.',
          label: 'Lý do hủy (không bắt buộc)',
          confirmLabel: 'Hủy đơn',
          danger: true,
        });
        if (reason === null) return;
        act(cancel, () => updateOrderStatus(order.id, 'CANCELLED', reason), 'Đã hủy đơn', 'Đang hủy...');
      });
    }

    // ---------- Nội dung ----------
    const items = el('ul', { className: 'divide-y divide-earth-300/40 text-sm' }, order.order_items.map((item) => el('li', { className: 'flex justify-between gap-3 py-2' }, [
      el('span', { className: 'min-w-0 break-words text-stone-900', text: `${item.product_name} × ${item.quantity}` }),
      el('span', { className: 'shrink-0 font-medium text-stone-900', text: formatPrice(item.unit_price * item.quantity) }),
    ])));
    const totals = el('div', { className: 'space-y-1 rounded-xl bg-cream-100 p-3 text-sm' }, [
      totalRow('Tạm tính', formatPrice(order.subtotal)),
      totalRow('Phí vận chuyển', formatPrice(order.shipping_fee)),
      totalRow('Tổng cộng', formatPrice(order.total_amount), true),
    ]);

    const delivery = el('div', { className: 'space-y-1 text-sm' }, [
      el('p', { className: 'font-medium text-stone-900', text: `${order.recipient_name} · ${order.recipient_phone}` }),
      el('p', { className: 'text-stone-700', text: `${order.ship_street_address}, ${order.ship_ward}, ${order.ship_province}` }),
      order.customer_note ? el('p', { className: 'rounded-xl bg-cream-100 p-3 text-stone-700', text: `Khách ghi chú: ${order.customer_note}` }) : null,
    ]);

    const paymentInfo = payment ? el('div', { className: 'space-y-2 text-sm' }, [
      el('p', { className: 'text-stone-900', text: PAYMENT_METHOD[payment.method]?.label ?? payment.method }),
      el('div', { className: 'flex flex-wrap items-center gap-2' }, [
        StatusBadge({ status: payment.status, statusMap: PAYMENT_STATUS }),
        payment.paid_at ? el('span', { className: 'text-xs text-stone-500', text: `Thanh toán lúc ${formatDateTime(payment.paid_at)}` }) : null,
        payment.refunded_at ? el('span', { className: 'text-xs text-stone-500', text: `Hoàn tiền lúc ${formatDateTime(payment.refunded_at)}` }) : null,
      ]),
    ]) : null;

    const timeline = history.length > 0
      ? el('ol', { className: 'space-y-3 border-l-2 border-brand-100 pl-4 text-sm' }, history.map((h) => el('li', { className: 'relative' }, [
        el('span', { className: 'absolute -left-[1.4rem] top-1.5 size-2 rounded-full bg-brand-600' }),
        el('p', { className: 'font-medium text-stone-900', text: ORDER_STATUS[h.to_status]?.label ?? h.to_status }),
        el('p', { className: 'text-xs text-stone-500', text: formatDateTime(h.created_at) }),
        h.note ? el('p', { className: 'text-stone-600', text: h.note }) : null,
      ])))
      : null;

    drawer.setFooter(primary || cancel
      ? el('div', { className: 'flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between' }, [cancel ?? el('span'), primary ?? el('span')])
      : null);
    return el('div', { className: 'space-y-4' }, [
      SummaryHero({
        icon: 'box',
        title: `Đơn ${order.order_code}`,
        subtitle: `Đặt lúc ${formatDateTime(order.created_at)}`,
        badge: StatusBadge({ status: order.status, statusMap: ORDER_STATUS }),
      }),
      order.cancel_reason ? notice(`Lý do hủy: ${order.cancel_reason}`, 'bg-red-50 text-red-800') : null,
      onlineUnpaid ? notice('Đơn thanh toán trực tuyến, cần thanh toán xong mới xác nhận được.', 'bg-amber-50 text-amber-800') : null,
      needsRefund ? notice('Đơn đã hủy nhưng khách đã thanh toán: cần hoàn tiền thủ công.', 'bg-amber-50 text-amber-800') : null,
      Section('order-items-title', 'Sản phẩm', 'box', [items, totals]),
      Section('order-ship-title', 'Giao tới', 'truck', [delivery]),
      paymentInfo ? Section('order-pay-title', 'Thanh toán', 'coins', [paymentInfo]) : null,
      timeline ? Section('order-history-title', 'Lịch sử', 'clock', [timeline]) : null,
    ]);
  }

  load();
  return drawer;
}
