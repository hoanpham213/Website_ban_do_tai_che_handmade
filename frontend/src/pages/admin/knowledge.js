import { initPage, PageHeading } from '../../app.js';
import { Breadcrumb } from '../../components/common/Breadcrumb.js';
import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { formatDate } from '../../lib/format.js';
import { listKnowledgeEntries } from '../../services/admin.js';
import { KNOWLEDGE_TYPE, KNOWLEDGE_PLACEHOLDER } from '../../config/constants.js';
import { LoadingSkeleton, ErrorState } from '../../components/common/States.js';
import { Button } from '../../components/ui/Button.js';
import { Badge } from '../../components/common/Display.js';
import { EmptyNote } from '../../components/admin/AdminList.js';
import { foldText } from '../../lib/text.js';
import { TabButtons } from '../../components/admin/AdminTabs.js';
import { AdminCard } from '../../components/admin/AdminCard.js';
import { SearchToolbar } from '../../components/admin/AdminToolbar.js';
import { openKnowledgeDrawer } from '../../components/admin/KnowledgeDrawer.js';

const TYPE_HINTS = {
  FAQ: 'Hiện ở trang chủ (5 mục đầu theo thứ tự) và chatbot dùng để trả lời khách.',
  POLICY: 'Chatbot dùng để trả lời khách về giao hàng, thanh toán, hủy đơn...',
};
const TYPE_ICON = { FAQ: 'chat', POLICY: 'book' };
const TABS = Object.entries(KNOWLEDGE_TYPE).map(([key, meta]) => ({ key, label: meta.label }));

const isPlaceholder = (entry) => entry.content.trim().startsWith(KNOWLEDGE_PLACEHOLDER);

initPage({
  title: 'FAQ & chính sách',
  access: 'admin',
  render: async (main, { profile }) => {
    let type = 'FAQ';
    let keyword = '';
    let entries = [];
    const tabsHost = el('div');
    const hint = el('p', { className: 'mb-3 text-sm text-stone-600' });
    const body = el('div', { className: 'space-y-4' });

    const openForm = (entry) => openKnowledgeDrawer({
      entry, type, profileId: profile?.id, onChanged: load,
      nextSort: entries.reduce((max, e) => Math.max(max, e.sort_order), 0) + 1,
    });

    const toolbar = SearchToolbar({
      placeholder: 'Tìm theo tiêu đề hoặc nội dung...',
      ariaLabel: 'Tìm mục',
      onSearch: (value) => { keyword = foldText(value); draw(); },
    });

    function drawTabs() {
      render(tabsHost, TabButtons({
        label: 'Loại nội dung', tabs: TABS, current: type,
        onChange: (key) => { if (key === type) return; type = key; drawTabs(); load(); },
      }));
      hint.textContent = TYPE_HINTS[type];
    }

    // Thẻ một mục: câu hỏi / tên chính sách, trạng thái, phần đầu nội dung; bấm "Sửa" để mở ngăn kéo
    function EntryCard(entry) {
      return AdminCard({
        icon: TYPE_ICON[type],
        title: entry.title,
        lines: 2,
        extra: el('div', { className: 'space-y-2' }, [
          el('div', { className: 'flex flex-wrap items-center gap-1.5' }, [
            entry.is_active ? Badge({ text: 'Đang hiện', tone: 'success' }) : Badge({ text: 'Đang ẩn' }),
            isPlaceholder(entry) ? Badge({ text: 'Chưa viết xong', tone: 'warning' }) : null,
          ]),
          el('p', { className: 'line-clamp-3 whitespace-pre-line break-words text-sm text-stone-600', text: entry.content }),
        ]),
        note: `Thứ tự ${entry.sort_order} · sửa ${formatDate(entry.updated_at)}`,
        onEdit: () => openForm(entry),
      });
    }

    function draw() {
      const rows = keyword ? entries.filter((e) => foldText(`${e.title} ${e.content}`).includes(keyword)) : entries;
      if (rows.length === 0) {
        render(body, EmptyNote(keyword ? 'Không có mục phù hợp.' : 'Chưa có mục nào. Bấm "+ Thêm mục" để tạo.'));
        return;
      }
      render(body,
        el('p', { className: 'text-sm text-stone-600', text: `${rows.length} mục` }),
        el('ul', { className: 'grid grid-cols-1 gap-4 lg:grid-cols-2' }, rows.map(EntryCard)));
    }

    let requestId = 0; // bỏ kết quả cũ khi đổi tab liên tục
    async function load() {
      const current = ++requestId;
      render(body, LoadingSkeleton({ count: 3 }));
      try {
        const rows = await listKnowledgeEntries(type);
        if (current !== requestId) return;
        entries = rows;
        draw();
      } catch (error) {
        if (current !== requestId) return;
        render(body, ErrorState({ message: toUserMessage(error), onRetry: load }));
      }
    }

    render(main,
      Breadcrumb({ items: [{ label: 'FAQ & chính sách' }] }),
      el('div', { className: 'mb-4 flex flex-wrap items-start justify-between gap-3' }, [
        PageHeading('FAQ & chính sách'),
        Button({ label: '+ Thêm mục', onClick: () => openForm(null) }),
      ]),
      tabsHost,
      hint,
      el('div', { className: 'space-y-3' }, [toolbar, body]));
    drawTabs();
    await load();
  },
});
