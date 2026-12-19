import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { slugify } from '../../lib/slug.js';
import { listAttributes, saveAttribute, deleteAttribute, addAttributeOption, deleteAttributeOption } from '../../services/admin.js';
import { FormField, FormError, checkFields, submitForm } from '../ui/FormField.js';
import { Button, runAction } from '../ui/Button.js';
import { Icon } from '../ui/Icon.js';
import { openDrawer, FormFooter } from '../ui/Drawer.js';
import { showToast } from '../ui/Toast.js';
import { confirmDialog } from '../common/ConfirmDialog.js';
import { Field, SelectControl, CONTROL_CLASS } from './fields.js';
import { Section, HiddenSubmit } from '../ui/Section.js';
import { SummaryHero } from '../ui/SummaryHero.js';

// Khớp CHECK của bảng attributes / attribute_options
const CODE_PATTERN = /^[a-z][a-z0-9_]*$/;
const OPTION_MAX_LENGTH = 100;
export const DATA_TYPES = {
  SELECT: 'Chọn từ danh sách',
  NUMBER: 'Số',
  TEXT: 'Chữ tự do',
};
const toCode = (text) => slugify(text).replace(/-/g, '_').replace(/^[^a-z]+/, '');

// ---------- Các lựa chọn của thuộc tính kiểu "Chọn từ danh sách" ----------
function OptionsEditor(initial, onChanged) {
  let attribute = initial;
  const host = el('div', { className: 'space-y-3' });

  async function reload() {
    const fresh = (await listAttributes()).find((a) => a.id === attribute.id);
    if (fresh) attribute = fresh;
    draw();
    onChanged?.();
  }

  function Chip(option) {
    const remove = el('button', {
      className: 'ml-1 inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-stone-500 hover:bg-cream-200 hover:text-red-700',
      attrs: { type: 'button', 'aria-label': `Xóa lựa chọn ${option.value}` },
    }, [Icon({ name: 'close', className: 'text-xs' })]);
    remove.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: `Xóa lựa chọn "${option.value}"?`, message: 'Không xóa được nếu đang có sản phẩm chọn giá trị này.', confirmLabel: 'Xóa', danger: true });
      if (!ok) return;
      remove.disabled = true;
      try {
        await deleteAttributeOption(option.id);
        await reload();
      } catch (error) {
        remove.disabled = false;
        showToast(toUserMessage(error), 'error');
      }
    });
    return el('li', { className: 'inline-flex items-center rounded-full bg-cream-100 py-0.5 pl-3 pr-0.5 text-sm text-stone-800 ring-1 ring-earth-300/50' }, [el('span', { text: option.value }), remove]);
  }

  function Adder() {
    const input = el('input', { className: CONTROL_CLASS, attrs: { type: 'text', maxlength: OPTION_MAX_LENGTH, placeholder: 'Lựa chọn mới', 'aria-label': 'Lựa chọn mới' } });
    const button = Button({ label: 'Thêm', variant: 'secondary', type: 'submit' });
    const nextSort = attribute.attribute_options.reduce((max, o) => Math.max(max, o.sort_order), 0) + 1;
    return el('form', {
      className: 'flex gap-2',
      on: {
        submit: (event) => {
          event.preventDefault();
          const value = input.value.trim();
          if (!value) return;
          runAction(button, async () => {
            await addAttributeOption(attribute.id, value, nextSort);
            await reload();
          });
        },
      },
    }, [el('div', { className: 'min-w-0 flex-1' }, [input]), button]);
  }

  function draw() {
    render(host,
      attribute.attribute_options.length === 0
        ? el('p', { className: 'text-sm text-amber-800', text: 'Chưa có lựa chọn nào: sản phẩm chưa chọn được giá trị.' })
        : el('ul', { className: 'flex flex-wrap gap-2', attrs: { 'aria-label': 'Các lựa chọn' } }, attribute.attribute_options.map(Chip)),
      Adder());
  }
  draw();
  return host;
}

/**
 * Ngăn kéo thêm / sửa thuộc tính. Sửa thuộc tính kiểu "Chọn từ danh sách" thì có thêm khu "Lựa chọn".
 * @param {{ attribute: object|null, onChanged?: () => void }} props   attribute: từ listAttributes (kèm attribute_options)
 */
export function openAttributeDrawer({ attribute, onChanged }) {
  const drawer = openDrawer({ title: attribute ? 'Sửa thuộc tính' : 'Thêm thuộc tính', content: el('div') });

  function show(attr) {
    const isNew = !attr;
    let codeTouched = !isNew;
    let isMulti = attr?.is_multi_value ?? false;
    const formError = FormError();
    const submit = Button({ label: isNew ? 'Tạo thuộc tính' : 'Lưu thay đổi', type: 'submit' });

    const typeSelect = SelectControl({
      id: 'field-dataType', ariaLabel: 'Kiểu dữ liệu', value: attr?.data_type ?? 'SELECT', disabled: !isNew,
      options: Object.entries(DATA_TYPES).map(([value, label]) => ({ value, label })),
    });
    const multiInput = el('input', { className: 'h-4 w-4 accent-brand-700', attrs: { type: 'checkbox', checked: isMulti, disabled: !isNew }, on: { change: (e) => { isMulti = e.target.checked; } } });
    const multiBox = el('label', { className: 'inline-flex min-h-10 items-center gap-2 text-sm text-stone-700' }, [multiInput, el('span', { text: 'Cho chọn nhiều giá trị (ví dụ nhiều màu)' })]);
    const syncMulti = () => {
      multiInput.disabled = !(isNew && typeSelect.value === 'SELECT');
      if (typeSelect.value !== 'SELECT') { multiInput.checked = false; isMulti = false; }
    };
    typeSelect.addEventListener('change', syncMulti);

    const form = el('form', { className: 'space-y-3', attrs: { novalidate: true } }, [
      FormField({ name: 'attributeName', label: 'Tên thuộc tính', required: true, maxLength: 100, value: attr?.name ?? '' }),
      FormField({ name: 'code', label: 'Mã', required: true, maxLength: 50, value: attr?.code ?? '',
        hint: isNew ? 'Chữ thường không dấu, số, dấu gạch dưới; bắt đầu bằng chữ. Không đổi được sau khi tạo.' : 'Không đổi được sau khi tạo.' }),
      Field({ id: 'field-dataType', label: 'Kiểu dữ liệu', control: typeSelect, hint: isNew ? undefined : 'Không đổi được sau khi tạo.' }),
      FormField({ name: 'unit', label: 'Đơn vị (nếu có)', maxLength: 20, value: attr?.unit ?? '', hint: 'Ví dụ: cm, ml. Thường dùng với kiểu Số.' }),
      multiBox,
      formError,
      HiddenSubmit(),
    ]);
    const f = form.elements;
    if (!isNew) f.code.disabled = true;
    f.attributeName.addEventListener('input', () => { if (!codeTouched) f.code.value = toCode(f.attributeName.value); });
    f.code.addEventListener('input', () => { codeTouched = true; });
    syncMulti();

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const name = f.attributeName.value.trim();
      const code = f.code.value.trim();
      if (!checkFields(form, [
        ['attributeName', !name, 'Vui lòng nhập tên thuộc tính.'],
        ['code', isNew && !CODE_PATTERN.test(code), 'Mã không hợp lệ.'],
      ])) return;
      submitForm(submit, formError, async () => {
        const id = await saveAttribute(attr?.id ?? null, { code, name, dataType: typeSelect.value, unit: f.unit.value.trim(), isMultiValue: isMulti });
        showToast(isNew ? 'Đã tạo thuộc tính' : 'Đã lưu thuộc tính', 'success');
        onChanged?.();
        const fresh = (await listAttributes()).find((a) => a.id === id);
        if (fresh) show(fresh); else drawer.close();
      }, { busy: 'Đang lưu...' });
    });

    let remove = null;
    if (!isNew) {
      remove = Button({ label: 'Xóa thuộc tính', variant: 'ghost', className: 'text-red-700 hover:bg-red-50' });
      remove.addEventListener('click', async () => {
        const ok = await confirmDialog({ title: `Xóa thuộc tính "${attr.name}"?`, message: 'Chỉ xóa được khi thuộc tính chưa gắn với danh mục nào và chưa sản phẩm nào dùng. Các lựa chọn của nó bị xóa theo.', confirmLabel: 'Xóa', danger: true });
        if (!ok || !(await runAction(remove, () => deleteAttribute(attr.id), { success: 'Đã xóa thuộc tính' }))) return;
        onChanged?.();
        drawer.close();
      });
    }

    const meta = attr
      ? [DATA_TYPES[attr.data_type] ?? attr.data_type, attr.unit ? `đơn vị ${attr.unit}` : null, attr.is_multi_value ? 'chọn nhiều' : null].filter(Boolean).join(' · ')
      : 'Điền thông tin rồi bấm tạo';
    drawer.setTitle(isNew ? 'Thêm thuộc tính' : 'Sửa thuộc tính');
    drawer.setContent(el('div', { className: 'space-y-4' }, [
      SummaryHero({ icon: 'filter', title: attr?.name ?? 'Thuộc tính mới', subtitle: meta }),
      Section('attribute-info-title', 'Thông tin', 'filter', [form]),
      !isNew && attr.data_type === 'SELECT' ? Section('attribute-options-title', 'Lựa chọn', 'tag', [OptionsEditor(attr, onChanged)]) : null,
    ]));
    drawer.setFooter(FormFooter(form, submit, remove));
  }

  show(attribute);
  return drawer;
}
