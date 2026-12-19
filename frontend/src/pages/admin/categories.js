import { initPage, PageHeading } from '../../app.js';
import { el, render } from '../../lib/dom.js';
import { CategoryManager } from '../../components/admin/CategoryManager.js';
import { AttributeManager } from '../../components/admin/AttributeManager.js';
import { AdminTabs, AdminTabBreadcrumb } from '../../components/admin/AdminTabs.js';
import { SearchToolbar } from '../../components/admin/AdminToolbar.js';

initPage({
  title: 'Danh mục & thuộc tính',
  access: 'admin',
  render: (main) => {
    const categories = CategoryManager();
    const attributes = AttributeManager();
    const toolbar = SearchToolbar({
      placeholder: 'Tìm danh mục hoặc thuộc tính...',
      ariaLabel: 'Tìm danh mục hoặc thuộc tính',
      onSearch: (keyword) => { categories.setKeyword(keyword); attributes.setKeyword(keyword); },
    });
    render(main,
      AdminTabBreadcrumb('products', 'categories'),
      PageHeading('Danh mục & thuộc tính'),
      AdminTabs('products', 'categories'),
      el('div', { className: 'space-y-8' }, [toolbar, categories.element, attributes.element]));
  },
});
