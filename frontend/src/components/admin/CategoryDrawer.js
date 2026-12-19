import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { slugify, SLUG_PATTERN } from '../../lib/slug.js';
import {
  listAdminCategories, saveCategory, deleteCategory,
  listAttributes, listCategoryAttributeLinks, saveCategoryAttribute, removeCategoryAttribute,
} from '../../services/admin.js';
import { FormField, FormError, checkFields, submitForm } from '../ui/FormField.js';
import { Button, runAction } from '../ui/Button.js';
import { openDrawer, FormFooter } from '../ui/Drawer.js';
import { showToast } from '../ui/Toast.js';
import { confirmDialog } from '../common/ConfirmDialog.js';
import { LoadingSkeleton, ErrorState } from '../common/States.js';
import { StatusBadge } from '../common/Display.js';
import { Field, SelectControl, CheckboxField, VISIBILITY } from './fields.js';
import { Section, HiddenSubmit } from '../ui/Section.js';
import { SummaryHero } from '../ui/SummaryHero.js';



// ---------- Thuộc tính gắn với một danh mục ----------
function CategoryAttributes(category) {
  const body = el('div', { className: 'space-y-3' });

  async function load() {
    if (!body.hasChildNodes()) render(body, LoadingSkeleton({ count: 2 }));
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
        const remove = Button({ label: 'Gỡ', variant: 'ghost', className: 'min-h-10 text-sm' });
        remove.addEventListener('click', async () => {
          const ok = await confirmDialog({
            title: `Gỡ "${link.attributes.name}"?`,
            message: 'Giá trị thuộc tính này của mọi sản phẩm trong danh mục sẽ bị xóa theo. Gắn lại sau thì phải nhập lại.',
            confirmLabel: 'Gỡ', danger: true,
          });
          if (ok && await runAction(remove, () => removeCategoryAttribute(category.id, link.attribute_id), { success: 'Đã gỡ thuộc tính' })) await load();
        });
        // Tên + nút Gỡ ở hàng trên, hai ô chọn ở hàng dưới: xuống hàng gọn cả trên điện thoại
        return el('li', { className: 'py-1.5' }, [
          el('div', { className: 'flex items-center justify-between gap-2' }, [
            el('p', { className: 'min-w-0 flex-1 truncate font-medium text-stone-900', text: link.attributes.name }),
            remove,
          ]),
          el('div', { className: 'flex flex-wrap gap-x-5' }, [
            CheckboxField('Bắt buộc', link.is_required, (input) => update(link, { isRequired: input.checked }, input), 'Sản phẩm phải có thuộc tính này mới đăng bán được'),
            CheckboxField('Bộ lọc', link.is_filterable, (input) => update(link, { isFilterable: input.checked }, input), 'Khách lọc sản phẩm theo thuộc tính này'),
          ]),
        ]);
      });

      const select = SelectControl({ id: 'add-attribute', placeholder: '— Chọn thuộc tính —', ariaLabel: 'Thuộc tính cần gắn', options: available.map((a) => ({ value: a.id, label: a.name })) });
      let addRequired = false;
      const addButton = Button({ label: 'Gắn vào danh mục', variant: 'secondary' });
      addButton.addEventListener('click', () => {
        const attributeId = Number(select.value);
        if (!attributeId) { showToast('Vui lòng chọn thuộc tính.', 'error'); return; }
        runAction(addButton, async () => {
          await saveCategoryAttribute({ categoryId: category.id, attributeId, isRequired: addRequired, isFilterable: true, sortOrder: nextSort });
          await load();
        });
      });

      render(body,
        links.length === 0
          ? el('p', { className: 'text-sm text-stone-500', text: 'Danh mục chưa có thuộc tính nào.' })
          : el('ul', { className: 'divide-y divide-earth-300/40' }, rows),
        available.length === 0
          ? el('p', { className: 'border-t border-earth-300/40 pt-3 text-xs text-stone-500', text: 'Đã gắn hết thuộc tính hiện có.' })
          : el('div', { className: 'space-y-2 border-t border-earth-300/40 pt-3' }, [
            Field({ id: 'add-attribute', label: 'Gắn thêm thuộc tính', control: select }),
            el('div', { className: 'flex flex-wrap items-center justify-between gap-2' }, [
              CheckboxField('Bắt buộc', false, (input) => { addRequired = input.checked; }, 'Sản phẩm phải có thuộc tính này mới đăng bán được'),
              addButton,
            ]),
          ]));
    } catch (error) {
      render(body, ErrorState({ message: toUserMessage(error), onRetry: load }));
    }
  }
  load();
  return body;
}

/**
 * Ngăn kéo thêm / sửa danh mục. Sửa thì có thêm khu "Thuộc tính của danh mục".
 * @param {{ category: object|null, onChanged?: () => void }} props   category: từ listAdminCategories (kèm productCount)
 */
export function openCategoryDrawer({ category, onChanged }) {
  const drawer = openDrawer({ title: category ? 'Sửa danh mục' : 'Thêm danh mục', content: LoadingSkeleton({ count: 3 }) });

  function show(cat) {
    const isNew = !cat;
    let slugTouched = !isNew;
    let isActive = cat?.is_active ?? true;
    const formError = FormError();
    const submit = Button({ label: isNew ? 'Tạo danh mục' : 'Lưu thay đổi', type: 'submit' });

    const form = el('form', { className: 'space-y-3', attrs: { novalidate: true } }, [
      FormField({ name: 'categoryName', label: 'Tên danh mục', required: true, maxLength: 100, value: cat?.name ?? '' }),
      FormField({ name: 'slug', label: 'Đường dẫn (slug)', required: true, maxLength: 100, value: cat?.slug ?? '',
        hint: isNew ? 'Tự tạo từ tên, có thể sửa.' : 'Là phần cuối địa chỉ trang danh mục. Đổi thì liên kết cũ không còn hoạt động.' }),
      FormField({ name: 'description', label: 'Mô tả', multiline: true, value: cat?.description ?? '' }),
      FormField({ name: 'sortOrder', label: 'Thứ tự hiển thị', type: 'number', value: String(cat?.sort_order ?? 0), hint: 'Số nhỏ hiện trước.' }),
      CheckboxField('Hiện danh mục cho khách', isActive, (input) => { isActive = input.checked; }),
      formError,
      HiddenSubmit(),
    ]);
    const f = form.elements;
    f.description.rows = 3;
    f.categoryName.addEventListener('input', () => { if (!slugTouched) f.slug.value = slugify(f.categoryName.value); });
    f.slug.addEventListener('input', () => { slugTouched = true; });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const name = f.categoryName.value.trim();
      const slug = f.slug.value.trim().toLowerCase();
      const sortOrder = Number(f.sortOrder.value || 0);
      if (!checkFields(form, [
        ['categoryName', !name, 'Vui lòng nhập tên danh mục.'],
        ['slug', !SLUG_PATTERN.test(slug), 'Chỉ gồm chữ thường không dấu, số và dấu gạch ngang.'],
        ['sortOrder', !Number.isInteger(sortOrder), 'Thứ tự là số nguyên.'],
      ])) return;
      const values = { name, slug, description: f.description.value.trim(), isActive, sortOrder };
      submitForm(submit, formError, async () => {
        const id = await saveCategory(cat?.id ?? null, values);
        showToast(isNew ? 'Đã tạo danh mục' : 'Đã lưu danh mục', 'success');
        onChanged?.();
        if (isNew) {
          // Tạo xong chuyển luôn sang sửa để gắn thuộc tính
          const created = (await listAdminCategories()).find((c) => c.id === id);
          if (created) show(created); else drawer.close();
        } else {
          show({ ...cat, name, slug, description: values.description || null, is_active: isActive, sort_order: sortOrder });
        }
      }, { busy: 'Đang lưu...' });
    });

    // Xóa chỉ khi chưa có sản phẩm nào (database cũng chặn bằng khóa ngoại)
    let remove = null;
    if (!isNew && cat.productCount === 0) {
      remove = Button({ label: 'Xóa danh mục', variant: 'ghost', className: 'text-red-700 hover:bg-red-50' });
      remove.addEventListener('click', async () => {
        const ok = await confirmDialog({ title: `Xóa danh mục "${cat.name}"?`, message: 'Danh mục chưa có sản phẩm nào. Thao tác không hoàn tác được.', confirmLabel: 'Xóa', danger: true });
        if (!ok || !(await runAction(remove, () => deleteCategory(cat.id), { success: 'Đã xóa danh mục' }))) return;
        onChanged?.();
        drawer.close();
      });
    }

    drawer.setTitle(isNew ? 'Thêm danh mục' : 'Sửa danh mục');
    drawer.setContent(el('div', { className: 'space-y-4' }, [
      SummaryHero({
        icon: 'tag',
        title: cat?.name ?? 'Danh mục mới',
        subtitle: cat ? `/${cat.slug} · ${cat.productCount} sản phẩm` : 'Điền thông tin rồi bấm tạo',
        badge: cat ? StatusBadge({ status: cat.is_active ? 'SHOW' : 'HIDE', statusMap: VISIBILITY }) : null,
      }),
      Section('category-info-title', 'Thông tin', 'tag', [form]),
      isNew ? null : Section('category-attrs-title', 'Thuộc tính của danh mục', 'filter', [CategoryAttributes(cat)]),
    ]));
    drawer.setFooter(FormFooter(form, submit, remove));
  }

  show(category);
  return drawer;
}
