import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));

// Website nhiều trang (multi-page): mỗi trang là một file HTML.
// Thêm trang mới: tạo file .html và thêm tên vào danh sách này.
const pages = [
  // Trang người dùng
  'index', 'about', 'products', 'product', 'favorites', 'cart', 'checkout',
  'login', 'register', 'forgot-password', 'reset-password',
  'account', 'orders', 'order',
  // Trang quản trị
  'admin/index', 'admin/products', 'admin/categories', 'admin/inventory',
  'admin/orders', 'admin/users', 'admin/reviews', 'admin/knowledge',
  // Trang riêng theo vật liệu
  'materials/giay', 'materials/thuy-tinh', 'materials/go', 'materials/nhua',
];

export default defineConfig({
  plugins: [tailwindcss()],

  // ---- Chạy thử trên máy khác cùng mạng LAN (chỉ dùng khi cần test) ----
  // Bật: máy khác mở http://<IP máy này>:5173 (Vite in địa chỉ ở dòng "Network" khi chạy npm run dev).
  // Không cần nữa: comment 3 dòng server bên dưới lại, chỉ còn http://localhost:5173 như cũ.
  // Lưu ý: thêm http://<IP>:5173/** vào Supabase > Authentication > URL Configuration > Redirect URLs.
  server: {
    host: true,
  },

  build: {
    rollupOptions: {
      input: Object.fromEntries(pages.map((page) => [page.replace('/', '-'), resolve(root, `${page}.html`)])),
    },
  },
});
