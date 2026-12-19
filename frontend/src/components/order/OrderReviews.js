import { el, render } from '../../lib/dom.js';
import { listMyReviews, createReview } from '../../services/reviews.js';
import { Button } from '../ui/Button.js';
import { FormError, submitForm } from '../ui/FormField.js';
import { Card } from '../ui/Section.js';
import { showToast } from '../ui/Toast.js';
import { LoadingSkeleton, loadInto } from '../common/States.js';
import { StarRating } from '../product/ReviewSection.js';

const MAX_RATING = 5;
const COMMENT_MAX_LENGTH = 2000; // khớp CHECK của reviews.comment
const DUPLICATE_CODE = '23505';  // mỗi dòng hàng chỉ được đánh giá một lần

/** Form một đánh giá: chọn số sao (bắt buộc) + nhận xét (tùy chọn). */
function ReviewForm({ orderItemId, onSaved, onCancel }) {
  let rating = 0;
  const error = FormError({ collapse: false });

  const stars = Array.from({ length: MAX_RATING }, (_, index) => {
    const value = index + 1;
    return el('button', {
      className: 'h-11 w-9 text-2xl text-amber-500',
      text: '☆',
      attrs: { type: 'button', 'aria-label': `${value} sao`, 'aria-pressed': 'false' },
      on: { click: () => { rating = value; paint(); } },
    });
  });
  function paint() {
    stars.forEach((star, index) => {
      const on = index < rating;
      star.textContent = on ? '★' : '☆';
      star.setAttribute('aria-pressed', String(on && index + 1 === rating));
    });
  }

  const comment = el('textarea', {
    className: 'block min-h-20 w-full rounded-lg border border-stone-300 px-3 py-2 text-base',
    attrs: { maxlength: COMMENT_MAX_LENGTH, rows: 3, placeholder: 'Chia sẻ cảm nhận của bạn (không bắt buộc)', 'aria-label': 'Nhận xét' },
  });
  const submit = Button({ label: 'Gửi đánh giá' });
  const cancel = Button({ label: 'Hủy', variant: 'ghost', onClick: onCancel });

  submit.addEventListener('click', () => {
    if (rating < 1) { error.textContent = 'Vui lòng chọn số sao.'; return; }
    submitForm(submit, error, async () => {
      await createReview({ orderItemId, rating, comment: comment.value });
      showToast('Cảm ơn bạn đã đánh giá!', 'success');
      await onSaved();
    }, {
      busy: 'Đang gửi...',
      onError: (e) => {
        if (e?.code !== DUPLICATE_CODE) return false;
        showToast('Bạn đã đánh giá sản phẩm này rồi.', 'info');
        onSaved();
        return true;
      },
    });
  });

  return el('div', { className: 'mt-2 space-y-2 rounded-lg bg-cream-50 p-3' }, [
    el('div', { className: 'flex', attrs: { role: 'group', 'aria-label': 'Chọn số sao' } }, stars),
    comment,
    error,
    el('div', { className: 'flex gap-2' }, [submit, cancel]),
  ]);
}

/**
 * Khu "Đánh giá sản phẩm" trong trang đơn hàng. Chỉ dùng khi đơn đã giao / hoàn tất
 * (database cũng chặn nếu đơn chưa giao).
 * @param {{ items: Array<{ id: number, product_name: string }> }} props  order.order_items
 */
export function OrderReviews({ items }) {
  const body = el('div');
  const load = loadInto(body, {
    load: () => listMyReviews(items.map((item) => item.id)),
    keep: true,
    skeleton: () => LoadingSkeleton({ count: 1 }),
    draw: (reviews) => {
      const byItem = new Map(reviews.map((review) => [review.order_item_id, review]));
      return el('ul', { className: 'divide-y divide-cream-200' }, items.map((item) => {
        const review = byItem.get(item.id);
        const slot = el('div');
        const showForm = () => render(slot, ReviewForm({ orderItemId: item.id, onSaved: load, onCancel: () => render(slot, openButton) }));
        const openButton = Button({ label: 'Viết đánh giá', variant: 'secondary', className: 'text-sm', onClick: showForm });
        if (!review) render(slot, openButton);
        return el('li', { className: 'py-3' }, [
          el('p', { className: 'text-sm font-medium text-stone-800', text: item.product_name }),
          review
            ? el('div', { className: 'mt-1' }, [
                StarRating({ rating: review.rating }),
                review.comment ? el('p', { className: 'mt-1 whitespace-pre-line text-sm text-stone-700', text: review.comment }) : null,
                review.is_visible ? null : el('p', { className: 'text-xs text-stone-500', text: 'Đánh giá này đang được cửa hàng ẩn.' }),
              ])
            : el('div', { className: 'mt-1' }, [slot]),
        ]);
      }));
    },
  });
  load();
  return Card('Đánh giá sản phẩm', [body]);
}
