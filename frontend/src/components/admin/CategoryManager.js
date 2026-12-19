import { listAdminCategories } from '../../services/admin.js';
import { StatusBadge } from '../common/Display.js';
import { AdminCard } from './AdminCard.js';
import { CardSection } from './AdminList.js';
import { openCategoryDrawer } from './CategoryDrawer.js';
import { VISIBILITY } from './fields.js';

/** Khu "Danh mục": lưới thẻ; bấm "Sửa" mở ngăn kéo. setKeyword lọc theo tên / đường dẫn. */
export function CategoryManager() {
  return CardSection({
    id: 'categories-title',
    title: 'Danh mục',
    addLabel: '+ Thêm danh mục',
    onAdd: (reload) => openCategoryDrawer({ category: null, onChanged: reload }),
    fetch: listAdminCategories,
    searchText: (c) => `${c.name} ${c.slug}`,
    emptyText: 'Chưa có danh mục nào.',
    filteredEmptyText: 'Không có danh mục phù hợp.',
    renderCard: (c, reload) => AdminCard({
      icon: 'tag',
      title: c.name,
      meta: `/${c.slug}`,
      badge: StatusBadge({ status: c.is_active ? 'SHOW' : 'HIDE', statusMap: VISIBILITY }),
      note: `${c.productCount} sản phẩm · thứ tự ${c.sort_order}`,
      onEdit: () => openCategoryDrawer({ category: c, onChanged: reload }),
    }),
  });
}
