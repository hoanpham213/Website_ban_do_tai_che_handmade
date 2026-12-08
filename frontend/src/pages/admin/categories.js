import { initPage, PageHeading } from '../../app.js';
import { el, render } from '../../lib/dom.js';
import { CategoryManager } from '../../components/admin/CategoryManager.js';
import { AttributeManager } from '../../components/admin/AttributeManager.js';

initPage({
  title: 'Danh mục & thuộc tính',
  access: 'admin',
  render: (main) => {
    render(main,
      PageHeading('Danh mục & thuộc tính'),
      el('div', { className: 'grid gap-6 xl:grid-cols-2 xl:items-start' }, [CategoryManager(), AttributeManager()]));
  },
});
