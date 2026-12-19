// Các nhóm có nhiều tab trong khu quản trị. Menu (config/site.js), thanh tab và đường dẫn (breadcrumb)
// đều đọc từ đây để thêm / đổi tên tab chỉ cần sửa một chỗ.
export const ADMIN_TABS = {
  products: {
    label: 'Sản phẩm',
    tabs: [
      { key: 'list', label: 'Sản phẩm', href: '/admin/products.html' },
      { key: 'inventory', label: 'Tồn kho', href: '/admin/inventory.html' },
      { key: 'categories', label: 'Danh mục & thuộc tính', href: '/admin/categories.html' },
    ],
  },
  customers: {
    label: 'Khách hàng',
    tabs: [
      { key: 'users', label: 'Người dùng', href: '/admin/users.html' },
      { key: 'reviews', label: 'Đánh giá', href: '/admin/reviews.html' },
    ],
  },
};
