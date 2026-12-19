import { el, render } from '../../lib/dom.js';
import { Button } from '../ui/Button.js';
import { SelectControl } from './fields.js';

// Cột weight_grams trong database bắt buộc > 0 nên dòng vật liệu mới (không còn ô nhập) lấy giá trị này; dòng đã có giữ nguyên số cũ.
const DEFAULT_GRAMS = 1;

/**
 * Danh sách vật liệu tái sử dụng của sản phẩm: mỗi dòng chọn một vật liệu. Khối lượng không còn ô nhập:
 * dòng đã lưu giữ nguyên khối lượng cũ, dòng mới dùng DEFAULT_GRAMS.
 * @param {{ materials: Array<{id:number,name:string}>, values: Array<{material_id:number, weight_grams:number}> }} props
 * @returns {{ element: HTMLElement, read: () => { items: Array<{materialId:number, weightGrams:number}>, error: string|null } }}
 */
export function ProductMaterialsField({ materials, values }) {
  const list = el('div', { className: 'space-y-2' });
  const rows = [];
  const materialOptions = materials.map((m) => ({ value: m.id, label: m.name }));
  let counter = 0;

  function addRow(materialId = '', grams = DEFAULT_GRAMS) {
    counter += 1;
    const select = SelectControl({ id: `material-${counter}`, name: `material-${counter}`, options: materialOptions, placeholder: 'Chọn vật liệu', value: materialId, ariaLabel: 'Vật liệu' });
    const row = { select, grams: Number(grams) > 0 ? Number(grams) : DEFAULT_GRAMS };
    row.element = el('div', { className: 'grid grid-cols-[1fr_auto] items-center gap-2' }, [
      select,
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
    for (const { select, grams } of rows) {
      const materialId = Number(select.value);
      if (!materialId) continue; // dòng chưa chọn vật liệu: bỏ qua
      if (seen.has(materialId)) return { items: [], error: 'Mỗi vật liệu chỉ được khai báo một lần.' };
      seen.add(materialId);
      items.push({ materialId, weightGrams: grams });
    }
    return { items, error: null };
  }

  return { element, read };
}
