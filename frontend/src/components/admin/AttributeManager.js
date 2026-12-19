import { el } from '../../lib/dom.js';
import { listAttributes } from '../../services/admin.js';
import { AdminCard } from './AdminCard.js';
import { CardSection } from './AdminList.js';
import { openAttributeDrawer, DATA_TYPES } from './AttributeDrawer.js';

const MAX_CHIPS = 6;

const chip = (text) => el('li', { className: 'rounded-full bg-cream-100 px-2.5 py-0.5 text-xs text-stone-700 ring-1 ring-earth-300/50', text });

/** Vài lựa chọn đầu của thuộc tính kiểu "Chọn từ danh sách" (dạng viên nhỏ). */
function Options(attribute) {
  if (attribute.data_type !== 'SELECT') return null;
  const options = attribute.attribute_options;
  if (options.length === 0) return el('p', { className: 'text-sm text-amber-800', text: 'Chưa có lựa chọn nào' });
  const shown = options.slice(0, MAX_CHIPS).map((o) => chip(o.value));
  if (options.length > MAX_CHIPS) shown.push(chip(`+${options.length - MAX_CHIPS}`));
  return el('ul', { className: 'flex flex-wrap gap-1.5', attrs: { 'aria-label': `Lựa chọn của ${attribute.name}` } }, shown);
}

/** Khu "Thuộc tính": lưới thẻ; bấm "Sửa" mở ngăn kéo. setKeyword lọc theo tên / mã. */
export function AttributeManager() {
  return CardSection({
    id: 'attributes-title',
    title: 'Thuộc tính',
    addLabel: '+ Thêm thuộc tính',
    onAdd: (reload) => openAttributeDrawer({ attribute: null, onChanged: reload }),
    fetch: listAttributes,
    searchText: (a) => `${a.name} ${a.code}`,
    emptyText: 'Chưa có thuộc tính nào.',
    filteredEmptyText: 'Không có thuộc tính phù hợp.',
    renderCard: (a, reload) => AdminCard({
      icon: 'filter',
      title: a.name,
      meta: [DATA_TYPES[a.data_type] ?? a.data_type, a.unit ? `đơn vị ${a.unit}` : null, a.is_multi_value ? 'chọn nhiều' : null].filter(Boolean).join(' · '),
      extra: Options(a),
      onEdit: () => openAttributeDrawer({ attribute: a, onChanged: reload }),
    }),
  });
}
