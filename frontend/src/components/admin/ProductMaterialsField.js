import { el, render } from '../../lib/dom.js';
import { Button } from '../ui/Button.js';
import { SelectControl, CONTROL_CLASS } from './fields.js';

/**
 * Danh sách vật liệu tái sử dụng của sản phẩm: mỗi dòng gồm vật liệu và khối lượng (gram).
 * @param {{ materials: Array<{id:number,name:string}>, values: Array<{material_id:number, weight_grams:number}> }} props
 * @returns {{ element: HTMLElement, read: () => { items: Array<{materialId:number, weightGrams:number}>, error: string|null } }}
 */
export function ProductMaterialsField({ materials, values }) {
  const list = el('div', { className: 'space-y-2' });
  const rows = [];
  const materialOptions = materials.map((m) => ({ value: m.id, label: m.name }));
  let counter = 0;

  function addRow(materialId = '', grams = '') {
    counter += 1;
    const select = SelectControl({ id: `material-${counter}`, name: `material-${counter}`, options: materialOptions, placeholder: 'Chọn vật liệu', value: materialId });
    select.setAttribute('aria-label', 'Vật liệu');
    const weight = el('input', {
      className: CONTROL_CLASS,
      attrs: { type: 'number', min: 1, step: 1, inputmode: 'numeric', placeholder: 'Khối lượng (g)', 'aria-label': 'Khối lượng (gram)', value: grams },
    });
    const row = { select, weight };
    row.element = el('div', { className: 'grid grid-cols-[1fr_8rem_auto] items-center gap-2' }, [
      select, weight,
      Button({
        label: 'Xóa', variant: 'ghost', ariaLabel: 'Xóa vật liệu này',
        onClick: () => { rows.splice(rows.indexOf(row), 1); row.element.remove(); },
      }),
    ]);
    rows.push(row);
    list.append(row.element);
  }

  values.forEach((v) => addRow(v.material_id, v.weight_grams));
  render(list, ...rows.map((row) => row.element));

  const element = el('div', { className: 'space-y-3' }, [
    list,
    Button({ label: '+ Thêm vật liệu', variant: 'secondary', onClick: () => addRow() }),
  ]);

  function read() {
    const items = [];
    const seen = new Set();
    for (const { select, weight } of rows) {
      const materialText = select.value;
      const weightText = weight.value.trim();
      if (!materialText && !weightText) continue; // dòng trống: bỏ qua
      const materialId = Number(materialText);
      const weightGrams = Number(weightText);
      if (!materialId) return { items: [], error: 'Có dòng vật liệu chưa chọn vật liệu.' };
      if (!Number.isInteger(weightGrams) || weightGrams <= 0) return { items: [], error: 'Khối lượng vật liệu phải là số nguyên gram lớn hơn 0.' };
      if (seen.has(materialId)) return { items: [], error: 'Mỗi vật liệu chỉ được khai báo một lần.' };
      seen.add(materialId);
      items.push({ materialId, weightGrams });
    }
    return { items, error: null };
  }

  return { element, read };
}
