// Hằng số nghiệp vụ dùng chung. Phải khớp với CHECK trong supabase/migrations.

export const PAGE_SIZE = 12;

/** Trang Tồn kho: "sắp hết" khi số còn bán từ 1 đến mức này. */
export const LOW_STOCK_THRESHOLD = 2;
export const CHAT_MAX_LENGTH = 500;
/** Độ dài mật khẩu tối thiểu (khớp cài đặt Supabase Auth). */
export const MIN_PASSWORD_LENGTH = 8;
/** Kiểm tra nhanh định dạng email trước khi gửi (Supabase kiểm tra kỹ lại). */
export const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;
export const PRODUCT_IMAGE_BUCKET = 'product-images';

// tone: success | warning | danger | info | neutral (xem components/common/StatusBadge.js)
/** Loại mục trong bảng knowledge_entries (trang FAQ & chính sách). */
export const KNOWLEDGE_TYPE = Object.freeze({
  FAQ: { label: 'Câu hỏi thường gặp' },
  POLICY: { label: 'Chính sách' },
});

/** Nội dung bắt đầu bằng chữ này được coi là chưa viết xong: trang chủ không hiện. */
export const KNOWLEDGE_PLACEHOLDER = '[Cần cập nhật]';

export const USER_ROLE = Object.freeze({
  CUSTOMER: { label: 'Khách hàng', tone: 'neutral' },
  ADMIN: { label: 'Quản trị', tone: 'info' },
});

export const USER_STATUS = Object.freeze({
  ACTIVE: { label: 'Hoạt động', tone: 'success' },
  LOCKED: { label: 'Đã khóa', tone: 'danger' },
});

export const ORDER_STATUS = Object.freeze({
  PENDING: { label: 'Chờ xác nhận', tone: 'warning' },
  CONFIRMED: { label: 'Đã xác nhận', tone: 'info' },
  PROCESSING: { label: 'Đang chuẩn bị', tone: 'info' },
  SHIPPING: { label: 'Đang giao', tone: 'info' },
  DELIVERED: { label: 'Đã giao', tone: 'success' },
  COMPLETED: { label: 'Hoàn thành', tone: 'success' },
  CANCELLED: { label: 'Đã hủy', tone: 'danger' },
});

export const PAYMENT_STATUS = Object.freeze({
  UNPAID: { label: 'Chưa thanh toán', tone: 'warning' },
  PAID: { label: 'Đã thanh toán', tone: 'success' },
  FAILED: { label: 'Thanh toán lỗi', tone: 'danger' },
  REFUNDED: { label: 'Đã hoàn tiền', tone: 'neutral' },
});

export const PAYMENT_METHOD = Object.freeze({
  COD: { label: 'Thanh toán khi nhận hàng' },
  ONLINE: { label: 'Thanh toán trực tuyến (VNPay)', hint: 'Thẻ ATM / QR qua cổng VNPay (môi trường thử nghiệm).' },
});

export const PRODUCT_STATUS = Object.freeze({
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
  ACTIVE: { label: 'Đang bán', tone: 'success' },
  HIDDEN: { label: 'Đang ẩn', tone: 'warning' },
  ARCHIVED: { label: 'Lưu trữ', tone: 'neutral' },
});

export const SALE_TYPE = Object.freeze({
  STOCK: { label: 'Theo số lượng' },
  UNIQUE: { label: 'Độc bản' },
});

// Dòng sản phẩm (khóa = giá trị tham số p_line của search_products và ?line= trên URL).
// Một sản phẩm có thể thuộc cả hai.
export const PRODUCT_LINES = Object.freeze({
  recycled: { label: 'Tái chế', description: 'Làm từ vật liệu được tái sử dụng' },
  handmade: { label: 'Handmade', description: 'Làm thủ công bởi người thợ' },
});

// Nhóm vật liệu ở menu Sản phẩm (khóa = giá trị ?material= trên URL).
// keyword: so khớp (không phân biệt hoa thường) với tên vật liệu trong bảng `materials`,
// ví dụ 'giấy' khớp "Giấy tái chế". page (tùy chọn): trang riêng của nhóm; chưa có thì dùng /products.html?material=... Thêm nhóm mới: thêm một dòng ở đây và vật liệu tương ứng trong database.
export const MATERIAL_GROUPS = Object.freeze({
  giay: { label: 'Giấy', keyword: 'giấy', page: '/materials/giay.html' },
  'thuy-tinh': { label: 'Thủy tinh', keyword: 'thủy tinh', page: '/materials/thuy-tinh.html' },
  go: { label: 'Gỗ', keyword: 'gỗ', page: '/materials/go.html' },
  nhua: { label: 'Nhựa', keyword: 'nhựa', page: '/materials/nhua.html' },
});

// API danh sách tỉnh / thành phố và phường / xã (2 cấp) cho form địa chỉ. Dữ liệu công khai, không cần khóa.
// Đổi sang dịch vụ khác: sửa URL này và services/locations.js.
export const LOCATION_API_URL = 'https://provinces.open-api.vn/api/v2';

export const SORT_OPTIONS = Object.freeze([
  { value: 'newest', label: 'Mới nhất' },
  { value: 'price_asc', label: 'Giá tăng dần' },
  { value: 'price_desc', label: 'Giá giảm dần' },
]);
