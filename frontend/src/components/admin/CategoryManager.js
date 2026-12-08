import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { slugify, SLUG_PATTERN } from '../../lib/slug.js';
import {
  listAdminCategories, saveCategory, deleteCategory,
  listAttributes, listCategoryAttributeLinks, saveCategoryAttribute, removeCategoryAttribute,
} from '../../services/admin.js';
import { FormField, setFieldError, clearFormErrors } from '../ui/FormField.js';
import { Button, runWithLoading } from '../ui/Button.js';
import { openModal } from '../ui/Modal.js';
import { showToast } from '../ui/Toast.js';
import { confirmDialog } from '../common/ConfirmDialog.js';
import { LoadingSkeleton, EmptyState, ErrorState } from '../common/States.js';
import { CARD_CLASS, SectionTitle, Field, SelectControl } from './fields.js';

const badge = (text, on) => el('span', {
  className: `inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${on ? 'bg-brand-100 text-brand-800' : 'bg-stone-100 text-stone-700'}`,
  text,
});

const checkbox = (label, checked, onChange) => el('label', { className: 'inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm text-stone-700' }, [
  el('input', { className: 'h-4 w-4 accent-brand-700', attrs: { type: 'checkbox', checked }, on: { change: (e) => onChange(e.target) } }),
  el('span', { text: label }),
]);

// ---------- Thêm / sửa danh mục ----------
function openCategoryForm(category, onSaved) {
  const isNew = !category;
  let slugTouched = !isNew;
  let isActive = category?.is_active ?? true;
  const formError = el('p', { className: 'text-sm text-red-700', attrs: { role: 'alert' } });
  const submit = Button({ label: isNew ? 'Tạo danh mục' : 'Lưu', type: 'submit' });

  const form = el('form', { className: 'space-y-4', attrs: { novalidate: true } }, [
    FormField({ name: 'categoryName', label: 'Tên danh mục', required: true, maxLength: 100, value: category?.name ?? '' }),
    FormField({ name: 'slug', label: 'Đường dẫn (slug)', required: true, maxLength: 100, value: category?.slug ?? '',
      hint: isNew ? 'Tự tạo từ tên, có thể sửa.' : 'Đổi đường dẫn có thể làm hỏng liên kết cũ.' }),
    FormField({ name: 'description', label: 'Mô tả', multiline: true, value: category?.description ?? '' }),
    FormField({ name: 'sortOrder', label: 'Thứ tự hiển thị', type: 'number', value: String(category?.sort_order ?? 0), hint: 'Số nhỏ hiện trước.' }),
    checkbox('Hiện danh mục cho khách', isActive, (input) => { isActive = input.checked; }),
    formError,
    el('div', { className: 'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end' }, [
      Button({ label: 'Hủy', variant: 'ghost', onClick: () => modal.close() }),
      submit,
    ]),
  ]);
  const f = form.elements;
  f.categoryName.addEventListener('input', () => { if (!slugTouched) f.slug.value = slugify(f.categoryName.value); });
  f.slug.addEventListener('input', () => { slugTouched = true; });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clearFormErrors(form);
    formError.textContent = '';
    const name = f.categoryName.value.trim();
    const slug = f.slug.value.trim().toLowerCase();
    const sortOrder = Number(f.sortOrder.value || 0);
    let valid = true;
    if (!name) { setFieldError(form, 'categoryName', 'Vui lòng nhập tên danh mục.'); valid = false; }
    if (!SLUG_PATTERN.test(slug)) { setFieldError(form, 'slug', 'Chỉ gồm chữ thường không dấu, số và dấu gạch ngang.'); valid = false; }
    if (!Number.isInteger(sortOrder)) { setFieldError(form, 'sortOrder', 'Thứ tự là số nguyên.'); valid = false; }
    if (!valid) return;
    runWithLoading(submit, async () => {
      try {
        await saveCategory(category?.id ?? null, { name, slug, description: f.description.value.trim(), isActive, sortOrder });
        modal.close();
        showToast(isNew ? 'Đã tạo danh mục' : 'Đã lưu danh mục', 'success');
        await onSaved();
      } catch (error) {
        formError.textContent = toUserMessage(error);
      }
    }, 'Đang lưu...');
  });

  const modal = openModal({ title: isNew ? 'Thêm danh mục' : `Sửa danh mục "${category.name}"`, content: form });
}

// ---------- Thuộc tính của một danh mục ----------
function openCategoryAttributes(category) {
  const body = el('div', { className: 'space-y-4' });
  const modal = openModal({
    title: `Thuộc tính của "${category.name}"`,
    content: el('div', { className: 'space-y-4' }, [
      el('p', { className: 'text-sm text-stone-600', text: 'Bắt buộc: sản phẩm phải có thuộc tính này mới đăng bán được (chỉ kiểm tra lúc đăng bán; sản phẩm đang bán không bị gỡ). Bộ lọc: hiện ở trang danh sách sản phẩm cho khách lọc.' }),
      body,
    ]),
    actions: [Button({ label: 'Đóng', variant: 'secondary', onClick: () => modal.close() })],
  });

  async function load() {
    if (!body.hasChildNodes()) render(body, LoadingSkeleton({ count: 3 }));
    try {
      const [links, attributes] = await Promise.all([listCategoryAttributeLinks(category.id), listAttributes()]);
      const linked = new Set(links.map((l) => l.attribute_id));
      const available = attributes.filter((a) => !linked.has(a.id));
      const nextSort = links.reduce((max, l) => Math.max(max, l.sort_order), 0) + 1;

      const update = (link, changes, input) => {
        input.disabled = true;
        saveCategoryAttribute({
          categoryId: category.id, attributeId: link.attribute_id, sortOrder: link.sort_order,
          isRequired: link.is_required, isFilterable: link.is_filterable, ...changes,
        }).then(load).catch((error) => {
          input.checked = !input.checked;
          input.disabled = false;
          showToast(toUserMessage(error), 'error');
        });
      };

      const rows = links.map((link) => {
        const remove = Button({ label: 'Gỡ', variant: 'ghost', className: 'text-sm' });
        remove.addEventListener('click', async () => {
          const ok = await confirmDialog({
            title: `Gỡ "${link.attributes.name}"?`,
            message: 'Giá trị thuộc tính này của mọi sản phẩm trong danh mục sẽ bị xóa theo. Gắn lại sau thì phải nhập lại.',
            confirmLabel: 'Gỡ', danger: true,
          });
          if (!ok) return;
          runWithLoading(remove, async () => {
            try {
              await removeCategoryAttribute(category.id, link.attribute_id);
              showToast('Đã gỡ thuộc tính', 'success');
              await load();
            } catch (error) {
              showToast(toUserMessage(error), 'error');
            }
          });
        });
        return el('li', { className: 'flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2' }, [
          el('p', { className: 'min-w-0 flex-1 font-medium text-stone-900', text: link.attributes.name }),
          checkbox('Bắt buộc', link.is_required, (input) => update(link, { isRequired: input.checked }, input)),
          checkbox('Bộ lọc', link.is_filterable, (input) => update(link, { isFilterable: input.checked }, input)),
          remove,
        ]);
      });

      const select = SelectControl({ id: 'add-attribute', name: 'attribute', placeholder: '— Chọn thuộc tính —', options: available.map((a) => ({ value: a.id, label: a.name })) });
      let addRequired = false;
      const addButton = Button({ label: 'Gắn vào danh mục', variant: 'secondary' });
      addButton.addEventListener('click', () => {
        const attributeId = Number(select.value);
        if (!attributeId) { showToast('Vui lòng chọn thuộc tính.', 'error'); return; }
        runWithLoading(addButton, async () => {
          try {
            await saveCategoryAttribute({ categoryId: category.id, attributeId, isRequired: addRequired, isFilterable: true, sortOrder: nextSort });
            await load();
          } catch (error) {
            showToast(toUserMessage(error), 'error');
          }
        });
      });

      render(body,
        links.length === 0
          ? el('p', { className: 'text-sm text-stone-500', text: 'Danh mục chưa có thuộc tính nào.' })
          : el('ul', { className: 'divide-y divide-cream-200' }, rows),
        available.length === 0
          ? el('p', { className: 'text-xs text-stone-500', text: 'Đã gắn hết thuộc tính. Tạo thuộc tính mới ở khu "Thuộc tính".' })
          : el('div', { className: 'space-y-2 border-t border-cream-200 pt-3' }, [
              Field({ id: 'add-attribute', label: 'Gắn thêm thuộc tính', control: select }),
              el('div', { className: 'flex flex-wrap items-center justify-between gap-2' }, [
                checkbox('Bắt buộc', false, (input) => { addRequired = input.checked; }),
                addButton,
              ]),
            ]));
    } catch (error) {
      render(body, ErrorState({ message: toUserMessage(error), onRetry: load }));
    }
  }
  load();
}

// ---------- Danh sách danh mục ----------
export function CategoryManager() {
  const body = el('div');

  function CategoryRow(category) {
    const actions = [
      Button({ label: 'Sửa', variant: 'secondary', className: 'text-sm', onClick: () => openCategoryForm(category, load) }),
      Button({ label: 'Thuộc tính', variant: 'secondary', className: 'text-sm', onClick: () => openCategoryAttributes(category) }),
    ];
    if (category.productCount === 0) {
      const remove = Button({ label: 'Xóa', variant: 'ghost', className: 'text-sm' });
      remove.addEventListener('click', async () => {
        const ok = await confirmDialog({ title: `Xóa danh mục "${category.name}"?`, message: 'Danh mục chưa có sản phẩm nào. Thao tác không hoàn tác được.', confirmLabel: 'Xóa', danger: true });
        if (!ok) return;
        runWithLoading(remove, async () => {
          try {
            await deleteCategory(category.id);
            showToast('Đã xóa danh mục', 'success');
            await load();
          } catch (error) {
            showToast(toUserMessage(error), 'error');
          }
        });
      });
      actions.push(remove);
    }
    return el('li', { className: 'flex flex-wrap items-center gap-3 py-3' }, [
      el('div', { className: 'min-w-0 flex-1' }, [
        el('div', { className: 'flex flex-wrap items-center gap-2' }, [
          el('p', { className: 'font-medium text-stone-900', text: category.name }),
          badge(category.is_active ? 'Đang hiện' : 'Đang ẩn', category.is_active),
        ]),
        el('p', { className: 'text-sm text-stone-500', text: `/${category.slug} · ${category.productCount} sản phẩm · thứ tự ${category.sort_order}` }),
      ]),
      el('div', { className: 'flex flex-wrap gap-2' }, actions),
    ]);
  }

  async function load() {
    if (!body.hasChildNodes()) render(body, LoadingSkeleton({ count: 3 }));
    try {
      const categories = await listAdminCategories();
      render(body, categories.length === 0
        ? EmptyState({ title: 'Chưa có danh mục nào' })
        : el('ul', { className: 'divide-y divide-cream-200' }, categories.map(CategoryRow)));
    } catch (error) {
      render(body, ErrorState({ message: toUserMessage(error), onRetry: load }));
    }
  }

  load();
  return el('section', { className: CARD_CLASS, attrs: { 'aria-labelledby': 'categories-title' } }, [
    el('div', { className: 'flex flex-wrap items-center justify-between gap-2' }, [
      SectionTitle('Danh mục', 'categories-title'),
      Button({ label: '+ Thêm danh mục', onClick: () => openCategoryForm(null, load) }),
    ]),
    el('p', { className: 'text-sm text-stone-600', text: 'Ẩn danh mục chỉ bỏ nó khỏi danh sách danh mục mà khách thấy; sản phẩm bên trong vẫn được bán (muốn ngừng bán thì ẩn từng sản phẩm). Chỉ xóa được danh mục chưa có sản phẩm.' }),
    body,
  ]);
}
