import { el } from '../../lib/dom.js';
import { saveKnowledgeEntry, deleteKnowledgeEntry } from '../../services/admin.js';
import { KNOWLEDGE_TYPE } from '../../config/constants.js';
import { FormField, FormError, checkFields, submitForm } from '../ui/FormField.js';
import { Button, runAction } from '../ui/Button.js';
import { openDrawer, FormFooter } from '../ui/Drawer.js';
import { CheckboxField, VISIBILITY } from './fields.js';
import { showToast } from '../ui/Toast.js';
import { confirmDialog } from '../common/ConfirmDialog.js';
import { StatusBadge } from '../common/Display.js';
import { Section, HiddenSubmit } from '../ui/Section.js';
import { SummaryHero } from '../ui/SummaryHero.js';

const TITLE_MAX_LENGTH = 255; // khớp CHECK của knowledge_entries.title
const CONTENT_MAX_LENGTH = 5000;
const TYPE_ICON = { FAQ: 'chat', POLICY: 'book' };


/**
 * Ngăn kéo thêm / sửa một mục FAQ hoặc chính sách. Lưu hoặc xóa xong thì đóng ngăn kéo và gọi onChanged.
 * @param {{ entry: object|null, type: 'FAQ'|'POLICY', nextSort: number, profileId?: string, onChanged?: () => void }} props
 *   entry: từ listKnowledgeEntries (null = thêm mới); nextSort: thứ tự gợi ý cho mục mới
 */
export function openKnowledgeDrawer({ entry, type, nextSort, profileId, onChanged }) {
  const isNew = !entry;
  const isFaq = type === 'FAQ';
  let isActive = entry?.is_active ?? true;

  const formError = FormError();
  const submit = Button({ label: isNew ? 'Thêm mục' : 'Lưu thay đổi', type: 'submit' });

  const form = el('form', { className: 'space-y-4', attrs: { novalidate: true } }, [
    SummaryHero({
      icon: TYPE_ICON[type],
      title: entry?.title ?? (isFaq ? 'Câu hỏi mới' : 'Chính sách mới'),
      subtitle: KNOWLEDGE_TYPE[type].label,
      badge: entry ? StatusBadge({ status: entry.is_active ? 'SHOW' : 'HIDE', statusMap: VISIBILITY }) : null,
    }),
    Section('knowledge-content-title', 'Nội dung', 'book', [
      FormField({ name: 'entryTitle', label: isFaq ? 'Câu hỏi' : 'Tên chính sách', required: true, maxLength: TITLE_MAX_LENGTH, value: entry?.title ?? '' }),
      FormField({ name: 'content', label: isFaq ? 'Câu trả lời' : 'Nội dung', required: true, multiline: true, maxLength: CONTENT_MAX_LENGTH, value: entry?.content ?? '',
        hint: `Tối đa ${CONTENT_MAX_LENGTH} ký tự. Chatbot trả lời khách dựa trên nội dung này, nên cần viết đúng sự thật.` }),
    ]),
    Section('knowledge-show-title', 'Hiển thị', 'eye', [
      FormField({ name: 'sortOrder', label: 'Thứ tự', type: 'number', value: String(entry?.sort_order ?? nextSort), hint: 'Số nhỏ hiện trước.' }),
      CheckboxField('Hiện cho khách và chatbot', isActive, (input) => { isActive = input.checked; }),
    ]),
    formError,
    HiddenSubmit(),
  ]);
  const f = form.elements;
  f.content.rows = 8;

  const drawer = openDrawer({
    title: isNew ? `Thêm ${KNOWLEDGE_TYPE[type].label.toLowerCase()}` : 'Sửa mục',
    content: form,
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const title = f.entryTitle.value.trim();
    const content = f.content.value.trim();
    const sortOrder = Number(f.sortOrder.value || 0);
    if (!checkFields(form, [
      ['entryTitle', !title, 'Vui lòng nhập tiêu đề.'],
      ['content', !content, 'Vui lòng nhập nội dung.'],
      ['sortOrder', !Number.isInteger(sortOrder), 'Thứ tự là số nguyên.'],
    ])) return;
    submitForm(submit, formError, async () => {
      await saveKnowledgeEntry(entry?.id ?? null, { type, title, content, isActive, sortOrder, updatedBy: profileId });
      drawer.close();
      showToast(isNew ? 'Đã thêm mục' : 'Đã lưu', 'success');
      onChanged?.();
    }, { busy: 'Đang lưu...' });
  });

  let remove = null;
  if (!isNew) {
    remove = Button({ label: 'Xóa mục', variant: 'ghost', className: 'text-red-700 hover:bg-red-50' });
    remove.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: `Xóa "${entry.title}"?`, message: 'Không hoàn tác được. Nếu chỉ muốn tạm ngừng, hãy bỏ chọn "Hiện cho khách và chatbot".', confirmLabel: 'Xóa', danger: true });
      if (!ok || !(await runAction(remove, () => deleteKnowledgeEntry(entry.id), { success: 'Đã xóa' }))) return;
      drawer.close();
      onChanged?.();
    });
  }
  drawer.setFooter(FormFooter(form, submit, remove));
  return drawer;
}
