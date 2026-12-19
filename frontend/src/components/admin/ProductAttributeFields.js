import { el } from '../../lib/dom.js';
import { addAttributeOption } from '../../services/admin.js';
import { Button, runAction } from '../ui/Button.js';
import { showToast } from '../ui/Toast.js';
import { Field, SelectControl, CheckChip, CONTROL_CLASS } from './fields.js';

/**
 * Các ô nhập thuộc tính của sản phẩm theo danh mục (SELECT một / nhiều giá trị, NUMBER, TEXT).
 * @param {{ attributes: Array<object>, values: Array<object> }} props
 *   attributes: từ getCategoryAttributes (có isRequired, attribute_options)
 *   values: product_attribute_values hiện có của sản phẩm (dùng để điền sẵn)
 * @returns {{ element: HTMLElement, read: () => Array<object>, missingRequired: () => string[] }}
 */
export function ProductAttributeFields({ attributes, values }) {
  const valuesOf = (attributeId) => values.filter((v) => v.attribute_id === attributeId);
  const readers = [];

  function build(attribute) {
    const id = `attr-${attribute.id}`;
    const label = attribute.unit ? `${attribute.name} (${attribute.unit})` : attribute.name;
    const existing = valuesOf(attribute.id);
    const options = [...(attribute.attribute_options ?? [])].sort((a, b) => a.sort_order - b.sort_order);

    if (attribute.data_type === 'SELECT' && attribute.is_multi_value) {
      const makeChip = (option, checked) => CheckChip({ label: option.value, value: option.id, checked, name: id });
      const chips = options.map((option) => makeChip(option, existing.some((v) => v.option_id === option.id)));
      const chipBox = el('div', { className: 'flex flex-wrap gap-2' }, chips);
      readers.push({
        attribute,
        read: () => chips.map((chip) => chip.querySelector('input')).filter((box) => box.checked)
          .map((box) => ({ attributeId: attribute.id, optionId: Number(box.value) })),
      });

      // Thêm lựa chọn mới (ví dụ một màu chưa có): lưu thẳng vào database rồi tự chọn luôn
      const noun = attribute.name.toLocaleLowerCase('vi').replace(/^màu sắc$/, 'màu'); // "Thêm màu khác" tự nhiên hơn "Thêm màu sắc khác"
      const known = [...options];
      let nextSort = options.reduce((max, option) => Math.max(max, option.sort_order), 0) + 1;
      const newInput = el('input', {
        className: CONTROL_CLASS,
        attrs: { type: 'text', maxlength: 100, placeholder: `Nhập tên ${noun} mới, ví dụ: Đỏ đô`, 'aria-label': `Tên ${noun} mới` },
      });
      const addButton = Button({ label: 'Thêm', variant: 'secondary' });
      const cancelButton = Button({ label: 'Hủy', variant: 'ghost' });
      const addRow = el('div', { className: 'hidden items-center gap-2' }, [el('div', { className: 'min-w-0 flex-1' }, [newInput]), addButton, cancelButton]);
      const openButton = el('button', {
        className: 'inline-flex min-h-11 cursor-pointer items-center rounded-full border border-dashed border-earth-300 px-4 text-sm text-brand-700 transition-colors hover:bg-cream-100',
        text: `+ Thêm ${noun} khác`, attrs: { type: 'button' },
      });

      function showRow(visible) {
        addRow.classList.toggle('hidden', !visible);
        addRow.classList.toggle('flex', visible);
        openButton.hidden = visible;
        if (visible) newInput.focus(); else { newInput.value = ''; openButton.focus(); }
      }
      function tick(optionId) {
        const box = chips.map((chip) => chip.querySelector('input')).find((item) => Number(item.value) === optionId);
        if (box) box.checked = true;
      }
      async function addNew() {
        const text = newInput.value.replace(/\s+/g, ' ').trim();
        if (text === '') { showToast(`Nhập tên ${noun} muốn thêm.`, 'error'); newInput.focus(); return; }
        const same = known.find((option) => option.value.toLocaleLowerCase('vi') === text.toLocaleLowerCase('vi'));
        if (same) { // đã có: chỉ cần chọn lên, không tạo trùng
          tick(same.id);
          showToast(`"${same.value}" đã có sẵn, đã chọn giúp bạn.`, 'info');
          showRow(false);
          return;
        }
        await runAction(addButton, async () => {
          const created = await addAttributeOption(attribute.id, text, nextSort);
          nextSort += 1;
          known.push(created);
          const chip = makeChip(created, true);
          chips.push(chip);
          chipBox.append(chip);
          showToast(`Đã thêm "${created.value}"`, 'success');
          showRow(false);
        }, { busy: '...' });
      }
      openButton.addEventListener('click', () => showRow(true));
      cancelButton.addEventListener('click', () => showRow(false));
      addButton.addEventListener('click', addNew);
      newInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') { event.preventDefault(); addNew(); } // Enter không được gửi cả form sản phẩm
        if (event.key === 'Escape') { event.stopPropagation(); showRow(false); }
      });

      return el('fieldset', { className: 'space-y-2 sm:col-span-2' }, [
        el('legend', { className: 'text-sm font-medium text-stone-700', text: attribute.isRequired ? `${label} *` : label }),
        chipBox,
        el('div', { className: 'space-y-2' }, [openButton, addRow]),
      ]);
    }

    if (attribute.data_type === 'SELECT') {
      const select = SelectControl({
        id, name: id, placeholder: '— Chưa chọn —',
        options: options.map((option) => ({ value: option.id, label: option.value })),
        value: existing[0]?.option_id ?? '',
      });
      readers.push({ attribute, read: () => (select.value ? [{ attributeId: attribute.id, optionId: Number(select.value) }] : []) });
      return Field({ id, label, control: select, required: attribute.isRequired });
    }

    const isNumber = attribute.data_type === 'NUMBER';
    const input = el('input', {
      className: CONTROL_CLASS,
      attrs: isNumber
        ? { id, name: id, type: 'number', step: 'any', value: existing[0]?.value_number ?? '' }
        : { id, name: id, type: 'text', maxlength: 255, value: existing[0]?.value_text ?? '' },
    });
    readers.push({
      attribute,
      read: () => {
        const text = input.value.trim();
        if (text === '') return [];
        if (isNumber) return Number.isFinite(Number(text)) ? [{ attributeId: attribute.id, valueNumber: Number(text) }] : [];
        return [{ attributeId: attribute.id, valueText: text }];
      },
    });
    return Field({ id, label, control: input, required: attribute.isRequired });
  }

  const fields = attributes.map(build);
  const element = fields.length > 0
    ? el('div', { className: 'grid grid-cols-1 gap-4 sm:grid-cols-2' }, fields)
    : el('p', { className: 'text-sm text-stone-500', text: 'Danh mục này chưa có thuộc tính nào.' });

  return {
    element,
    read: () => readers.flatMap((reader) => reader.read()),
    missingRequired: () => readers.filter((r) => r.attribute.isRequired && r.read().length === 0).map((r) => r.attribute.name),
  };
}
