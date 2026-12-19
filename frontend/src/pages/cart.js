import { initPage } from '../app.js';
import { el, render } from '../lib/dom.js';
import { toUserMessage } from '../lib/errors.js';
import { getCartItems, updateCartItem, removeCartItem, calcCartSubtotal, checkoutUrl } from '../services/cart.js';
import { loadInto, LoadingSkeleton } from '../components/common/States.js';
import { renderLeafPage } from '../components/common/LeafPage.js';
import { Button, ButtonLink } from '../components/ui/Button.js';
import { showToast } from '../components/ui/Toast.js';
import { confirmDialog } from '../components/common/ConfirmDialog.js';
import { CartItem, cartItemProblem } from '../components/cart/CartItem.js';
import { CartSummary } from '../components/cart/CartSummary.js';

initPage({
  title: 'Giỏ hàng',
  access: 'customer',
  render: async (main) => {
    const content = el('div');
    renderLeafPage(main, { id: 'cart-title', title: 'Giỏ hàng' }, [content]);

    // Các dòng được chọn để thanh toán (id dòng giỏ). Lần tải đầu: chọn hết các dòng hợp lệ.
    let selected = null;

    // Đổi số lượng / xóa dòng rồi tải lại giỏ; lỗi thì báo bằng thông báo nhỏ.
    const change = async (task) => {
      try {
        await task();
        await load();
      } catch (error) {
        showToast(toUserMessage(error), 'error');
      }
    };
    const handleRemove = async (item) => {
      const ok = await confirmDialog({
        title: 'Xóa khỏi giỏ hàng?',
        message: item.products ? `Bỏ "${item.products.name}" khỏi giỏ hàng.` : 'Bỏ sản phẩm này khỏi giỏ hàng.',
        confirmLabel: 'Xóa',
        danger: true,
      });
      if (ok) await change(() => removeCartItem(item.id));
    };

    function draw(items) {
      const selectable = items.filter((item) => !cartItemProblem(item));
      const validIds = new Set(selectable.map((item) => item.id));
      // Giữ lựa chọn cũ nếu dòng còn hợp lệ; lần đầu thì chọn hết.
      selected = selected ? new Set([...selected].filter((id) => validIds.has(id))) : new Set(validIds);

      const list = el('ul', { className: 'space-y-3' });
      const summary = el('div');
      const selectAll = el('input', {
        className: 'size-5 accent-brand-700',
        attrs: { type: 'checkbox', id: 'select-all', disabled: selectable.length === 0 },
      });
      const selectedLabel = el('span', { className: 'text-sm text-stone-500' });

      const drawList = () => render(list, ...items.map((item) => CartItem({
        item,
        selected: selected.has(item.id),
        onSelectChange: (changed, checked) => {
          if (checked) selected.add(changed.id); else selected.delete(changed.id);
          refresh();
        },
        onQuantityChange: (changed, quantity) => change(() => updateCartItem(changed.id, quantity)),
        onRemove: handleRemove,
      })));

      // Cập nhật phần tóm tắt và ô "Chọn tất cả" mà không vẽ lại danh sách (giữ nguyên vị trí con trỏ).
      function refresh() {
        const picked = items.filter((item) => selected.has(item.id));
        selectAll.checked = selectable.length > 0 && picked.length === selectable.length;
        selectAll.indeterminate = picked.length > 0 && picked.length < selectable.length;
        selectedLabel.textContent = `Đã chọn ${picked.length}/${items.length}`;
        render(summary, CartSummary({
          title: 'Đơn hàng của bạn',
          subtotal: calcCartSubtotal(picked),
          action: Button({
            label: picked.length > 0 ? `Thanh toán (${picked.length})` : 'Chọn sản phẩm để thanh toán',
            className: 'w-full',
            disabled: picked.length === 0,
            onClick: () => window.location.assign(checkoutUrl(picked.map((item) => item.id))),
          }),
          note: 'Chỉ các sản phẩm được chọn mới được thanh toán, phần còn lại ở yên trong giỏ. Giỏ hàng không giữ hàng, sản phẩm độc bản có thể được người khác đặt trước.',
        }));
      }

      selectAll.addEventListener('change', () => {
        selected = new Set(selectAll.checked ? validIds : []);
        drawList();
        refresh();
      });
      drawList();
      refresh();

      return el('div', { className: 'grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start' }, [
        el('div', { className: 'space-y-3' }, [
          el('div', { className: 'flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm ring-1 ring-cream-200' }, [
            el('label', { className: 'flex cursor-pointer items-center gap-3 text-sm font-medium text-stone-800', attrs: { for: 'select-all' } }, [
              selectAll,
              `Chọn tất cả (${selectable.length})`,
            ]),
            selectedLabel,
          ]),
          list,
        ]),
        el('div', { className: 'lg:sticky lg:top-20' }, [summary]),
      ]);
    }

    const load = loadInto(content, {
      load: getCartItems,
      draw,
      keep: true,
      skeleton: () => LoadingSkeleton({ count: 4 }),
      empty: {
        title: 'Giỏ hàng đang trống',
        message: 'Hãy chọn vài món đồ tái chế hoặc handmade bạn thích.',
        action: ButtonLink({ label: 'Xem sản phẩm', href: '/products.html' }),
      },
    });
    await load();
  },
});
