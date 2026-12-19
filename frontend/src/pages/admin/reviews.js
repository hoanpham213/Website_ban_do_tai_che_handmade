import { initPage, PageHeading } from '../../app.js';
import { AdminTabs, AdminTabBreadcrumb } from '../../components/admin/AdminTabs.js';
import { el, render } from '../../lib/dom.js';
import { formatDateTime } from '../../lib/format.js';
import { listAdminReviews, setReviewVisible } from '../../services/admin.js';
import { Badge } from '../../components/common/Display.js';
import { AdminList } from '../../components/admin/AdminList.js';
import { runAction, PillButton } from '../../components/ui/Button.js';
import { StarRating } from '../../components/product/ReviewSection.js';
import { SearchToolbar } from '../../components/admin/AdminToolbar.js';

const VISIBILITY_OPTIONS = [
  { value: '', label: 'Hiện và ẩn' },
  { value: 'visible', label: 'Đang hiện' },
  { value: 'hidden', label: 'Đang ẩn' },
];
const RATING_OPTIONS = [{ value: '', label: 'Mọi số sao' }, ...[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} sao` }))];
const LONG_COMMENT = 180; // dài hơn mức này thì thu gọn, có nút xem đầy đủ

const badge = (visible) => Badge({ text: visible ? 'Đang hiện' : 'Đang ẩn', tone: visible ? 'success' : 'neutral' });

// Nhận xét dài được thu gọn 4 dòng để các thẻ không cao thấp lệch nhau; bấm "Xem đầy đủ" để đọc hết
function Comment(text) {
  if (!text) return el('p', { className: 'text-sm italic text-stone-500', text: 'Không có nhận xét.' });
  const paragraph = el('p', { className: `whitespace-pre-line break-words text-sm text-stone-700 ${text.length > LONG_COMMENT ? 'line-clamp-4' : ''}`, text });
  if (text.length <= LONG_COMMENT) return paragraph;
  const toggle = el('button', {
    className: 'cursor-pointer text-sm font-medium text-brand-700 hover:underline',
    text: 'Xem đầy đủ', attrs: { type: 'button', 'aria-expanded': 'false' },
    on: {
      click: () => {
        const expanded = paragraph.classList.toggle('line-clamp-4') === false;
        toggle.textContent = expanded ? 'Thu gọn' : 'Xem đầy đủ';
        toggle.setAttribute('aria-expanded', String(expanded));
      },
    },
  });
  return el('div', { className: 'space-y-1' }, [paragraph, toggle]);
}

initPage({
  title: 'Đánh giá',
  access: 'admin',
  render: async (main) => {
    const list = AdminList({
      state: { page: 1, visibility: '', rating: null, keyword: '' },
      fetch: listAdminReviews,
      renderItem: (review) => ReviewCard(review),
      unit: 'đánh giá',
      emptyText: 'Chưa có đánh giá nào.',
      filteredEmptyText: 'Không có đánh giá phù hợp. Thử bỏ bớt bộ lọc.',
      isFiltered: (state) => Boolean(state.visibility || state.rating || state.keyword),
      gridClass: 'grid grid-cols-1 gap-4 lg:grid-cols-2',
      skeletonCount: 3,
    });
    const { apply } = list;

    const toolbar = SearchToolbar({
      placeholder: 'Tìm theo tên sản phẩm...',
      ariaLabel: 'Tìm theo tên sản phẩm',
      debounce: 300,
      onSearch: (keyword) => apply({ keyword }),
      filters: [
        { ariaLabel: 'Hiển thị', value: '', options: VISIBILITY_OPTIONS, onChange: (visibility) => apply({ visibility }) },
        { ariaLabel: 'Số sao', value: '', options: RATING_OPTIONS, onChange: (value) => apply({ rating: Number(value) || null }) },
      ],
    });

    function ReviewCard(review) {
      const item = review.order_items;
      const order = item?.orders;
      const customer = order?.profiles;
      const toggle = PillButton({
        label: review.is_visible ? 'Ẩn' : 'Hiện lại',
        ariaLabel: `${review.is_visible ? 'Ẩn' : 'Hiện lại'} đánh giá của ${customer?.full_name || customer?.email || 'khách'}`,
        onClick: async () => {
          if (await runAction(toggle, () => setReviewVisible(review.id, !review.is_visible), { success: review.is_visible ? 'Đã ẩn đánh giá' : 'Đã hiện lại đánh giá' })) list.load();
        },
      });

      return el('li', { className: 'flex flex-col gap-3 rounded-2xl border border-earth-300/70 bg-cream-50/70 p-4 shadow-sm transition hover:shadow-md' }, [
        el('div', { className: 'flex items-center justify-between gap-2' }, [
          StarRating({ rating: review.rating, className: 'text-lg' }),
          badge(review.is_visible),
        ]),
        el('a', {
          className: 'line-clamp-1 text-base font-medium text-stone-900 hover:text-brand-700',
          text: item?.product_name ?? '—',
          attrs: { href: item ? `/admin/products.html?id=${item.product_id}` : '#' },
        }),
        Comment(review.comment),
        el('div', { className: 'mt-auto flex items-center justify-between gap-2' }, [
          el('p', {
            className: 'min-w-0 text-xs text-stone-500',
            text: [customer?.full_name || customer?.email, order?.order_code ? `đơn ${order.order_code}` : null, formatDateTime(review.created_at)].filter(Boolean).join(' · '),
          }),
          toggle,
        ]),
      ]);
    }

    render(main,
      AdminTabBreadcrumb('customers', 'reviews'),
      PageHeading('Đánh giá'),
      AdminTabs('customers', 'reviews'),
      el('div', { className: 'space-y-3' }, [toolbar, list.element]));
    await list.load();
  },
});
