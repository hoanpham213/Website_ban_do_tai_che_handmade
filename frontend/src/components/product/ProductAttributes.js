import { el } from '../../lib/dom.js';

/**
 * Gom giá trị thuộc tính của sản phẩm theo từng thuộc tính (thuộc tính nhiều giá trị như "Màu sắc" gộp lại).
 * values: product_attribute_values kèm attributes(code, name, unit) và attribute_options(value).
 * @returns {Array<{ name: string, values: string[] }>}
 */
export function groupAttributeValues(values) {
  const groups = new Map();
  for (const item of values ?? []) {
    const attribute = item.attributes;
    if (!attribute) continue;
    const hasNumber = item.value_number !== null && item.value_number !== undefined;
    const text = item.attribute_options?.value
      ?? (hasNumber ? `${Number(item.value_number).toLocaleString('vi-VN')}${attribute.unit ? ` ${attribute.unit}` : ''}` : item.value_text);
    if (!text) continue;
    const group = groups.get(attribute.code) ?? { name: attribute.name, values: [] };
    group.values.push(text);
    groups.set(attribute.code, group);
  }
  return [...groups.values()];
}

/**
 * Khối "Thông tin sản phẩm": mỗi thuộc tính một dòng, tên bên trái, giá trị bên phải, nối bằng nét chấm.
 * Số thuộc tính nhiều hay ít thì các dòng vẫn đều và thẳng hàng. Không có thuộc tính nào thì không hiển thị.
 */
export function ProductAttributes({ values }) {
  const groups = groupAttributeValues(values);
  if (groups.length === 0) return null;
  return el('section', { className: 'border-t border-earth-300/50 pt-6', attrs: { 'aria-labelledby': 'product-attributes-title' } }, [
    el('h2', { className: 'text-center text-sm font-semibold uppercase tracking-widest text-earth-700', text: 'Thông tin sản phẩm', attrs: { id: 'product-attributes-title' } }),
    el('dl', { className: 'mt-4 space-y-3' }, groups.map((group) =>
      el('div', { className: 'flex items-baseline gap-3' }, [
        el('dt', { className: 'shrink-0 text-stone-500', text: group.name }),
        el('span', { className: 'min-w-4 flex-1 border-b border-dotted border-earth-300', attrs: { 'aria-hidden': 'true' } }),
        el('dd', { className: 'shrink-0 text-right font-medium text-stone-800', text: group.values.join(', ') }),
      ]))),
  ]);
}
