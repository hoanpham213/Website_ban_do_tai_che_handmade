import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { slugify } from '../../lib/slug.js';
import { listAttributes, saveAttribute, deleteAttribute, addAttributeOption, deleteAttributeOption } from '../../services/admin.js';
import { FormField, setFieldError, clearFormErrors } from '../ui/FormField.js';
import { Button, runWithLoading } from '../ui/Button.js';
import { openModal } from '../ui/Modal.js';
import { showToast } from '../ui/Toast.js';
import { confirmDialog } from '../common/ConfirmDialog.js';
import { LoadingSkeleton, EmptyState, ErrorState } from '../common/States.js';
import { CARD_CLASS, CONTROL_CLASS, SectionTitle, Field, SelectControl } from './fields.js';

// Khớp CHECK của bảng attributes / attribute_options
const CODE_PATTERN = /^[a-z][a-z0-9_]*$/;
const OPTION_MAX_LENGTH = 100;
const DATA_TYPES = {
  SELECT: 'Chọn từ danh sách',
  NUMBER: 'Số',
  TEXT: 'Chữ tự do',
};
const toCode = (text) => slugify(text).replace(/-/g, '_').replace(/^[^a-z]+/, '');

// ---------- Thêm / sửa thuộc tính ----------
function openAttributeForm(attribute, onSaved) {
  const isNew = !attribute;
  let codeTouched = !isNew;
  let isMulti = attribute?.is_multi_value ?? false;
  const formError = el('p', { className: 'text-sm text-red-700', attrs: { role: 'alert' } });
  const submit = Button({ label: isNew ? 'Tạo thuộc tính' : 'Lưu', type: 'submit' });

  const typeSelect = SelectControl({
    id: 'field-dataType', name: 'dataType', value: attribute?.data_type ?? 'SELECT', disabled: !isNew,
    options: Object.entries(DATA_TYPES).map(([value, label]) => ({ value, label })),
  });
  const multiInput = el('input', { className: 'h-4 w-4 accent-brand-700', attrs: { type: 'checkbox', checked: isMulti, disabled: !isNew }, on: { change: (e) => { isMulti = e.target.checked; } } });
  const multiBox = el('label', { className: 'inline-flex min-h-11 items-center gap-2 text-sm text-stone-700' }, [multiInput, el('span', { text: 'Cho chọn nhiều giá trị (ví dụ nhiều màu)' })]);
  const syncMulti = () => {
    const allowed = isNew && typeSelect.value === 'SELECT';
    multiInput.disabled = !allowed;
    if (typeSelect.value !== 'SELECT') { multiInput.checked = false; isMulti = false; }
  };
  typeSelect.addEventListener('change', syncMulti);

  const form = el('form', { className: 'space-y-4', attrs: { novalidate: true } }, [
    FormField({ name: 'attributeName', label: 'Tên thuộc tính', required: true, maxLength: 100, value: attribute?.name ?? '' }),
    FormField({ name: 'code', label: 'Mã', required: true, maxLength: 50, value: attribute?.code ?? '',
      hint: isNew ? 'Chữ thường không dấu, số, dấu gạch dưới; bắt đầu bằng chữ. Không đổi được sau khi tạo.' : 'Không đổi được sau khi tạo.' }),
    Field({ id: 'field-dataType', label: 'Kiểu dữ liệu', control: typeSelect, hint: isNew ? undefined : 'Không đổi được sau khi tạo vì dữ liệu sản phẩm cũ sẽ sai.' }),
    FormField({ name: 'unit', label: 'Đơn vị (nếu có)', maxLength: 20, value: attribute?.unit ?? '', hint: 'Ví dụ: cm, ml. Thường dùng với kiểu Số.' }),
    multiBox,
    formError,
    el('div', { className: 'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end' }, [
      Button({ label: 'Hủy', variant: 'ghost', onClick: () => modal.close() }),
      submit,
    ]),
  ]);
  const f = form.elements;
  if (!isNew) f.code.disabled = true;
  f.attributeName.addEventListener('input', () => { if (!codeTouched) f.code.value = toCode(f.attributeName.value); });
  f.code.addEventListener('input', () => { codeTouched = true; });
  syncMulti();

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clearFormErrors(form);
    formError.textContent = '';
    const name = f.attributeName.value.trim();
    const code = f.code.value.trim();
    let valid = true;
    if (!name) { setFieldError(form, 'attributeName', 'Vui lòng nhập tên thuộc tính.'); valid = false; }
    if (isNew && !CODE_PATTERN.test(code)) { setFieldError(form, 'code', 'Mã không hợp lệ.'); valid = false; }
    if (!valid) return;
    runWithLoading(submit, async () => {
      try {
        await saveAttribute(attribute?.id ?? null, { code, name, dataType: typeSelect.value, unit: f.unit.value.trim(), isMultiValue: isMulti });
        modal.close();
        showToast(isNew ? 'Đã tạo thuộc tính' : 'Đã lưu thuộc tính', 'success');
        await onSaved();
      } catch (error) {
        formError.textContent = toUserMessage(error);
      }
    }, 'Đang lưu...');
  });

  const modal = openModal({ title: isNew ? 'Thêm thuộc tính' : `Sửa thuộc tính "${attribute.name}"`, content: form });
}

// ---------- Danh sách thuộc tính ----------
export function AttributeManager() {
  const body = el('div');

  function OptionChip(option, attribute) {
    const remove = el('button', {
      className: 'ml-1 inline-flex h-6 w-6 items-center justify-center rounded-full text-stone-500 hover:bg-cream-200 hover:text-red-700',
      text: '×',
      attrs: { type: 'button', 'aria-label': `Xóa lựa chọn ${option.value}` },
    });
    remove.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: `Xóa lựa chọn "${option.value}"?`, message: `Khỏi thuộc tính "${attribute.name}". Không xóa được nếu đang có sản phẩm chọn giá trị này.`, confirmLabel: 'Xóa', danger: true });
      if (!ok) return;
      remove.disabled = true;
      try {
        await deleteAttributeOption(option.id);
        await load();
      } catch (error) {
        remove.disabled = false;
        showToast(toUserMessage(error), 'error');
      }
    });
    return el('li', { className: 'inline-flex items-center rounded-full bg-cream-100 py-1 pl-3 pr-1 text-sm text-stone-800' }, [el('span', { text: option.value }), remove]);
  }

  function OptionAdder(attribute) {
    const input = el('input', { className: CONTROL_CLASS, attrs: { type: 'text', maxlength: OPTION_MAX_LENGTH, placeholder: 'Lựa chọn mới', 'aria-label': `Thêm lựa chọn cho ${attribute.name}` } });
    const button = Button({ label: 'Thêm', variant: 'secondary', type: 'submit', className: 'text-sm' });
    const nextSort = attribute.attribute_options.reduce((max, o) => Math.max(max, o.sort_order), 0) + 1;
    return el('form', {
      className: 'flex gap-2',
      on: {
        submit: (event) => {
          event.preventDefault();
          const value = input.value.trim();
          if (!value) return;
          runWithLoading(button, async () => {
            try {
              await addAttributeOption(attribute.id, value, nextSort);
              await load();
            } catch (error) {
              showToast(toUserMessage(error), 'error');
            }
          });
        },
      },
    }, [input, button]);
  }

  function AttributeRow(attribute) {
    const remove = Button({ label: 'Xóa', variant: 'ghost', className: 'text-sm' });
    remove.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: `Xóa thuộc tính "${attribute.name}"?`, message: 'Chỉ xóa được khi thuộc tính chưa gắn với danh mục nào và chưa sản phẩm nào dùng. Các lựa chọn của nó bị xóa theo.', confirmLabel: 'Xóa', danger: true });
      if (!ok) return;
      runWithLoading(remove, async () => {
        try {
          await deleteAttribute(attribute.id);
          showToast('Đã xóa thuộc tính', 'success');
          await load();
        } catch (error) {
          showToast(toUserMessage(error), 'error');
        }
      });
    });
    const meta = [DATA_TYPES[attribute.data_type] ?? attribute.data_type, attribute.unit ? `đơn vị ${attribute.unit}` : null, attribute.is_multi_value ? 'chọn nhiều' : null].filter(Boolean).join(' · ');

    return el('li', { className: 'space-y-2 py-3' }, [
      el('div', { className: 'flex flex-wrap items-center gap-3' }, [
        el('div', { className: 'min-w-0 flex-1' }, [
          el('p', { className: 'font-medium text-stone-900', text: attribute.name }),
          el('p', { className: 'text-sm text-stone-500', text: `${attribute.code} · ${meta}` }),
        ]),
        el('div', { className: 'flex gap-2' }, [
          Button({ label: 'Sửa', variant: 'secondary', className: 'text-sm', onClick: () => openAttributeForm(attribute, load) }),
          remove,
        ]),
      ]),
      attribute.data_type === 'SELECT'
        ? el('div', { className: 'space-y-2' }, [
            attribute.attribute_options.length === 0
              ? el('p', { className: 'text-sm text-amber-800', text: 'Chưa có lựa chọn nào: sản phẩm chưa chọn được giá trị.' })
              : el('ul', { className: 'flex flex-wrap gap-2', attrs: { 'aria-label': `Lựa chọn của ${attribute.name}` } }, attribute.attribute_options.map((o) => OptionChip(o, attribute))),
            OptionAdder(attribute),
          ])
        : null,
    ]);
  }

  async function load() {
    if (!body.hasChildNodes()) render(body, LoadingSkeleton({ count: 3 }));
    try {
      const attributes = await listAttributes();
      render(body, attributes.length === 0
        ? EmptyState({ title: 'Chưa có thuộc tính nào' })
        : el('ul', { className: 'divide-y divide-cream-200' }, attributes.map(AttributeRow)));
    } catch (error) {
      render(body, ErrorState({ message: toUserMessage(error), onRetry: load }));
    }
  }

  load();
  return el('section', { className: CARD_CLASS, attrs: { 'aria-labelledby': 'attributes-title' } }, [
    el('div', { className: 'flex flex-wrap items-center justify-between gap-2' }, [
      SectionTitle('Thuộc tính', 'attributes-title'),
      Button({ label: '+ Thêm thuộc tính', onClick: () => openAttributeForm(null, load) }),
    ]),
    el('p', { className: 'text-sm text-stone-600', text: 'Thuộc tính dùng chung cho mọi danh mục. Tạo ở đây rồi gắn vào danh mục bằng nút "Thuộc tính" ở khu Danh mục.' }),
    body,
  ]);
}
