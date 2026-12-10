import { initPage, PageHeading } from '../../app.js';
import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { formatDateTime } from '../../lib/format.js';
import { listAdminReviews, setReviewVisible } from '../../services/admin.js';
import { PAGE_SIZE } from '../../config/constants.js';
import { LoadingSkeleton, EmptyState, ErrorState } from '../../components/common/States.js';
import { Pagination } from '../../components/common/Display.js';
import { Button, runWithLoading } from '../../components/ui/Button.js';
import { showToast } from '../../components/ui/Toast.js';
import { StarRating } from '../../components/product/ReviewSection.js';
import { SelectControl, CONTROL_CLASS } from '../../components/admin/fields.js';

const VISIBILITY_OPTIONS = [
  { value: 'visible', label: 'Đang hiện' },
  { value: 'hidden', label: 'Đang ẩn' },
];
const RATING_OPTIONS = [5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} sao` }));

const badge = (visible) => el('span', {
  className: `inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${visible ? 'bg-brand-100 text-brand-800' : 'bg-stone-100 text-stone-700'}`,
  text: visible ? 'Đang hiện' : 'Đang ẩn',
});

initPage({
  title: 'Đánh giá',
  access: 'admin',
  render: async (main) => {
    const state = { page: 1, visibility: '', rating: null, keyword: '' };
    const results = el('div', { className: 'space-y-4' });

    const keywordInput = el('input', {
      className: CONTROL_CLASS,
      attrs: { type: 'search', name: 'q', placeholder: 'Tìm theo tên sản phẩm...', 'aria-label': 'Tên sản phẩm', maxlength: 100 },
    });
    const visibilitySelect = SelectControl({ id: 'filter-visibility', name: 'visibility', placeholder: 'Hiện và ẩn', options: VISIBILITY_OPTIONS });
    const ratingSelect = SelectControl({ id: 'filter-rating', name: 'rating', placeholder: 'Mọi số sao', options: RATING_OPTIONS });
    visibilitySelect.setAttribute('aria-label', 'Hiển thị');
    ratingSelect.setAttribute('aria-label', 'Số sao');

    const apply = (changes) => { Object.assign(state, changes); load(); };
    visibilitySelect.addEventListener('change', () => apply({ visibility: visibilitySelect.value, page: 1 }));
    ratingSelect.addEventListener('change', () => apply({ rating: Number(ratingSelect.value) || null, page: 1 }));
    const filterForm = el('form', {
      className: 'grid gap-3 sm:grid-cols-[1fr_11rem_11rem]', attrs: { role: 'search' },
      on: { submit: (event) => { event.preventDefault(); apply({ keyword: keywordInput.value.trim(), page: 1 }); } },
    }, [keywordInput, visibilitySelect, ratingSelect]);

    function ReviewRow(review) {
      const item = review.order_items;
      const order = item?.orders;
      const customer = order?.profiles;
      const toggle = Button({ label: review.is_visible ? 'Ẩn' : 'Hiện lại', variant: review.is_visible ? 'ghost' : 'secondary', className: 'text-sm' });
      toggle.addEventListener('click', () => runWithLoading(toggle, async () => {
        try {
          await setReviewVisible(review.id, !review.is_visible);
          showToast(review.is_visible ? 'Đã ẩn đánh giá' : 'Đã hiện lại đánh giá', 'success');
          await load();
        } catch (error) {
          showToast(toUserMessage(error), 'error');
        }
      }));

      return el('li', { className: 'space-y-2 rounded-xl bg-white p-4 shadow-sm ring-1 ring-cream-200' }, [
        el('div', { className: 'flex flex-wrap items-center gap-2' }, [
          StarRating({ rating: review.rating }),
          badge(review.is_visible),
          el('a', {
            className: 'min-w-0 flex-1 truncate text-sm font-medium text-stone-900 hover:text-brand-700',
            text: item?.product_name ?? '—',
            attrs: { href: item ? `/admin/products.html?id=${item.product_id}` : '#' },
          }),
        ]),
        review.comment
          ? el('p', { className: 'whitespace-pre-line text-sm text-stone-700', text: review.comment })
          : el('p', { className: 'text-sm italic text-stone-500', text: 'Không có nhận xét.' }),
        el('div', { className: 'flex flex-wrap items-center justify-between gap-2' }, [
          el('p', {
            className: 'text-xs text-stone-500',
            text: [customer?.full_name || customer?.email, order?.order_code ? `đơn ${order.order_code}` : null, formatDateTime(review.created_at)].filter(Boolean).join(' · '),
          }),
          toggle,
        ]),
      ]);
    }

    let requestId = 0; // bỏ kết quả cũ khi đổi bộ lọc liên tục
    async function load() {
      const current = ++requestId;
      render(results, LoadingSkeleton({ count: 3 }));
      try {
        const { items, total } = await listAdminReviews(state);
        if (current !== requestId) return;
        const filtered = state.visibility || state.rating || state.keyword;
        render(results, items.length === 0
          ? EmptyState({ title: filtered ? 'Không có đánh giá phù hợp' : 'Chưa có đánh giá nào', message: filtered ? 'Thử bỏ bớt bộ lọc.' : undefined })
          : el('div', { className: 'space-y-4' }, [
              el('p', { className: 'text-sm text-stone-600', text: `${total} đánh giá` }),
              el('ul', { className: 'space-y-3' }, items.map(ReviewRow)),
              Pagination({ page: state.page, total, pageSize: PAGE_SIZE, onChange: (page) => apply({ page }) }),
            ]));
      } catch (error) {
        if (current !== requestId) return;
        render(results, ErrorState({ message: toUserMessage(error), onRetry: load }));
      }
    }

    render(main,
      PageHeading('Đánh giá', 'Đánh giá bị ẩn không hiện ở trang sản phẩm và không tính vào điểm trung bình; người viết vẫn thấy kèm ghi chú "đang được cửa hàng ẩn". Không sửa hay xóa được nội dung đánh giá của khách.'),
      el('div', { className: 'space-y-4' }, [filterForm, results]));
    await load();
  },
});
