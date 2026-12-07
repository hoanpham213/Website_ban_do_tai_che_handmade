import { el } from '../../lib/dom.js';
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
      const chips = options.map((option) => CheckChip({
        label: option.value, value: option.id, checked: existing.some((v) => v.option_id === option.id), name: id,
      }));
      readers.push({
        attribute,
        read: () => chips.map((chip) => chip.querySelector('input')).filter((box) => box.checked)
          .map((box) => ({ attributeId: attribute.id, optionId: Number(box.value) })),
      });
      return el('fieldset', { className: 'space-y-2 sm:col-span-2' }, [
        el('legend', { className: 'text-sm font-medium text-stone-700', text: attribute.isRequired ? `${label} *` : label }),
        el('div', { className: 'flex flex-wrap gap-2' }, chips),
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
    ? el('div', { className: 'grid gap-4 sm:grid-cols-2' }, fields)
    : el('p', { className: 'text-sm text-stone-500', text: 'Danh mục này chưa có thuộc tính nào.' });

  return {
    element,
    read: () => readers.flatMap((reader) => reader.read()),
    missingRequired: () => readers.filter((r) => r.attribute.isRequired && r.read().length === 0).map((r) => r.attribute.name),
  };
}
