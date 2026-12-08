import { initPage, PageHeading } from '../../app.js';
import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { formatDateTime } from '../../lib/format.js';
import { listKnowledgeEntries, saveKnowledgeEntry, setKnowledgeEntryActive, deleteKnowledgeEntry } from '../../services/admin.js';
import { KNOWLEDGE_TYPE, KNOWLEDGE_PLACEHOLDER } from '../../config/constants.js';
import { LoadingSkeleton, EmptyState, ErrorState } from '../../components/common/States.js';
import { Button, runWithLoading } from '../../components/ui/Button.js';
import { FormField, setFieldError, clearFormErrors } from '../../components/ui/FormField.js';
import { openModal } from '../../components/ui/Modal.js';
import { showToast } from '../../components/ui/Toast.js';
import { confirmDialog } from '../../components/common/ConfirmDialog.js';

const TITLE_MAX_LENGTH = 255; // khớp CHECK của knowledge_entries.title
const CONTENT_MAX_LENGTH = 5000;
const PREVIEW_LENGTH = 160;

const TYPE_HINTS = {
  FAQ: 'Hiện ở trang chủ (5 mục đầu theo thứ tự) và để chatbot trả lời khách.',
  POLICY: 'Chatbot dùng để trả lời khách về giao hàng, thanh toán, hủy đơn...',
};

const isPlaceholder = (entry) => entry.content.trim().startsWith(KNOWLEDGE_PLACEHOLDER);
const preview = (text) => (text.length > PREVIEW_LENGTH ? `${text.slice(0, PREVIEW_LENGTH)}…` : text);

const badge = (text, className) => el('span', { className: `inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`, text });

initPage({
  title: 'FAQ & chính sách',
  access: 'admin',
  render: async (main, { profile }) => {
    let type = 'FAQ';
    let entries = [];
    const tabs = el('div', { className: 'flex flex-wrap gap-2', attrs: { role: 'group', 'aria-label': 'Loại nội dung' } });
    const hint = el('p', { className: 'text-sm text-stone-600' });
    const body = el('div', { className: 'space-y-3' });
    const addButton = Button({ label: '+ Thêm mục', onClick: () => openForm(null) });

    function drawTabs() {
      render(tabs, ...Object.entries(KNOWLEDGE_TYPE).map(([key, meta]) => el('button', {
        className: `min-h-11 rounded-full px-4 text-sm font-medium ${key === type ? 'bg-brand-700 text-white' : 'bg-white text-stone-700 ring-1 ring-cream-200 hover:ring-brand-500'}`,
        text: meta.label,
        attrs: { type: 'button', 'aria-pressed': String(key === type) },
        on: { click: () => { if (key === type) return; type = key; drawTabs(); load(); } },
      })));
      hint.textContent = `${TYPE_HINTS[type]} Mục đang ẩn không hiện cho khách và chatbot. Nội dung bắt đầu bằng "${KNOWLEDGE_PLACEHOLDER}" không hiện ở trang chủ.`;
    }

    // ---------- Thêm / sửa ----------
    function openForm(entry) {
      const isNew = !entry;
      let isActive = entry?.is_active ?? true;
      const nextSort = entries.reduce((max, e) => Math.max(max, e.sort_order), 0) + 1;
      const formError = el('p', { className: 'text-sm text-red-700', attrs: { role: 'alert' } });
      const submit = Button({ label: isNew ? 'Thêm' : 'Lưu', type: 'submit' });
      const form = el('form', { className: 'space-y-4', attrs: { novalidate: true } }, [
        FormField({ name: 'entryTitle', label: type === 'FAQ' ? 'Câu hỏi' : 'Tên chính sách', required: true, maxLength: TITLE_MAX_LENGTH, value: entry?.title ?? '' }),
        FormField({ name: 'content', label: type === 'FAQ' ? 'Câu trả lời' : 'Nội dung', required: true, multiline: true, maxLength: CONTENT_MAX_LENGTH, value: entry?.content ?? '',
          hint: `Tối đa ${CONTENT_MAX_LENGTH} ký tự. Viết rõ ràng, đúng sự thật: chatbot sẽ trả lời khách dựa trên nội dung này.` }),
        FormField({ name: 'sortOrder', label: 'Thứ tự', type: 'number', value: String(entry?.sort_order ?? nextSort), hint: 'Số nhỏ hiện trước.' }),
        el('label', { className: 'inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm text-stone-700' }, [
          el('input', { className: 'h-4 w-4 accent-brand-700', attrs: { type: 'checkbox', checked: isActive }, on: { change: (e) => { isActive = e.target.checked; } } }),
          el('span', { text: 'Hiện cho khách và chatbot' }),
        ]),
        formError,
        el('div', { className: 'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end' }, [
          Button({ label: 'Hủy', variant: 'ghost', onClick: () => modal.close() }),
          submit,
        ]),
      ]);
      const f = form.elements;
      f.content.rows = 8;

      form.addEventListener('submit', (event) => {
        event.preventDefault();
        clearFormErrors(form);
        formError.textContent = '';
        const title = f.entryTitle.value.trim();
        const content = f.content.value.trim();
        const sortOrder = Number(f.sortOrder.value || 0);
        let valid = true;
        if (!title) { setFieldError(form, 'entryTitle', 'Vui lòng nhập tiêu đề.'); valid = false; }
        if (!content) { setFieldError(form, 'content', 'Vui lòng nhập nội dung.'); valid = false; }
        if (!Number.isInteger(sortOrder)) { setFieldError(form, 'sortOrder', 'Thứ tự là số nguyên.'); valid = false; }
        if (!valid) return;
        runWithLoading(submit, async () => {
          try {
            await saveKnowledgeEntry(entry?.id ?? null, { type, title, content, isActive, sortOrder, updatedBy: profile?.id });
            modal.close();
            showToast(isNew ? 'Đã thêm mục' : 'Đã lưu', 'success');
            await load();
          } catch (error) {
            formError.textContent = toUserMessage(error);
          }
        }, 'Đang lưu...');
      });

      const modal = openModal({ title: isNew ? `Thêm ${KNOWLEDGE_TYPE[type].label.toLowerCase()}` : 'Sửa mục', content: form });
    }

    // ---------- Một dòng ----------
    function EntryRow(entry) {
      const toggle = Button({ label: entry.is_active ? 'Ẩn' : 'Hiện', variant: 'secondary', className: 'text-sm' });
      toggle.addEventListener('click', () => runWithLoading(toggle, async () => {
        try {
          await setKnowledgeEntryActive(entry.id, !entry.is_active, profile?.id);
          await load();
        } catch (error) {
          showToast(toUserMessage(error), 'error');
        }
      }));
      const remove = Button({ label: 'Xóa', variant: 'ghost', className: 'text-sm' });
      remove.addEventListener('click', async () => {
        const ok = await confirmDialog({ title: `Xóa "${entry.title}"?`, message: 'Không hoàn tác được. Nếu chỉ muốn tạm ngừng, hãy bấm "Ẩn".', confirmLabel: 'Xóa', danger: true });
        if (!ok) return;
        runWithLoading(remove, async () => {
          try {
            await deleteKnowledgeEntry(entry.id);
            showToast('Đã xóa', 'success');
            await load();
          } catch (error) {
            showToast(toUserMessage(error), 'error');
          }
        });
      });

      return el('li', { className: 'space-y-2 rounded-xl bg-white p-4 shadow-sm ring-1 ring-cream-200' }, [
        el('div', { className: 'flex flex-wrap items-center gap-2' }, [
          el('p', { className: 'min-w-0 flex-1 font-medium text-stone-900', text: entry.title }),
          entry.is_active ? badge('Đang hiện', 'bg-brand-100 text-brand-800') : badge('Đang ẩn', 'bg-stone-100 text-stone-700'),
          isPlaceholder(entry) ? badge('Chưa viết xong', 'bg-amber-100 text-amber-800') : null,
        ]),
        el('p', { className: 'whitespace-pre-line text-sm text-stone-600', text: preview(entry.content) }),
        el('div', { className: 'flex flex-wrap items-center justify-between gap-2' }, [
          el('p', { className: 'text-xs text-stone-500', text: `Thứ tự ${entry.sort_order} · sửa lần cuối ${formatDateTime(entry.updated_at)}` }),
          el('div', { className: 'flex flex-wrap gap-2' }, [
            Button({ label: 'Sửa', variant: 'secondary', className: 'text-sm', onClick: () => openForm(entry) }),
            toggle,
            remove,
          ]),
        ]),
      ]);
    }

    let requestId = 0; // bỏ kết quả cũ khi đổi tab liên tục
    async function load() {
      const current = ++requestId;
      render(body, LoadingSkeleton({ count: 3 }));
      try {
        const rows = await listKnowledgeEntries(type);
        if (current !== requestId) return;
        entries = rows;
        render(body, rows.length === 0
          ? EmptyState({ title: 'Chưa có mục nào', message: 'Bấm "Thêm mục" để tạo.' })
          : el('ul', { className: 'space-y-3' }, rows.map(EntryRow)));
      } catch (error) {
        if (current !== requestId) return;
        render(body, ErrorState({ message: toUserMessage(error), onRetry: load }));
      }
    }

    render(main,
      PageHeading('FAQ & chính sách'),
      el('div', { className: 'mb-4 space-y-3' }, [
        el('div', { className: 'flex flex-wrap items-center justify-between gap-2' }, [tabs, addButton]),
        hint,
      ]),
      body);
    drawTabs();
    await load();
  },
});
