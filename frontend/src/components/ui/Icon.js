// Biểu tượng Font Awesome Free (gói @fortawesome/fontawesome-free, nạp CSS ở styles/main.css).
// Dùng qua tên ngắn để các nơi gọi không phụ thuộc tên class của thư viện;
// muốn thêm icon: thêm một dòng vào ICONS (tra tên tại fontawesome.com/icons, bản Free).

const ICONS = {
  menu: 'fa-bars',
  user: 'fa-user',
  heart: 'fa-heart',
  cart: 'fa-cart-shopping',
  search: 'fa-magnifying-glass',
  close: 'fa-xmark',
  back: 'fa-arrow-left',
  chevron: 'fa-chevron-down',
  prev: 'fa-chevron-left',
  next: 'fa-chevron-right',
  check: 'fa-check',
  eye: 'fa-eye',
  eyeSlash: 'fa-eye-slash',
  google: 'fa-google',
  facebook: 'fa-facebook-f',
  recycle: 'fa-recycle',
  handmade: 'fa-hand-holding-heart',
  truck: 'fa-truck-fast',
  payment: 'fa-credit-card',
  cancel: 'fa-xmark',
  chat: 'fa-comment-dots',
  filter: 'fa-sliders',
  mail: 'fa-envelope',
  phone: 'fa-phone',
  instagram: 'fa-instagram',
  tiktok: 'fa-tiktok',
  youtube: 'fa-youtube',
  website: 'fa-globe',
  location: 'fa-location-dot',
  trash: 'fa-trash-can',
  coins: 'fa-coins',
  box: 'fa-box',
  orderDone: 'fa-circle-check',
  clock: 'fa-clock',
  image: 'fa-image',
  tag: 'fa-tag',
  book: 'fa-book-open',
  lock: 'fa-lock',
  info: 'fa-circle-info',
  logout: 'fa-right-from-bracket',
  store: 'fa-store',
  gear: 'fa-gear',
  dashboard: 'fa-chart-line',
  orders: 'fa-receipt',
  users: 'fa-users',
};

const BRAND_ICONS = new Set(['google', 'facebook', 'instagram', 'tiktok', 'youtube']);

/**
 * @param {{ name: keyof ICONS, className?: string, filled?: boolean }} props
 *   filled: dùng bản đặc (fa-solid); mặc định icon có bản viền (fa-regular) như trái tim sẽ là nét viền,
 *   các icon chỉ có bản đặc (bars, user, cart...) luôn dùng fa-solid.
 * className: thêm class Tailwind, ví dụ kích thước chữ 'text-xl'.
 * Icon chỉ để trang trí (aria-hidden); nút/link chứa icon phải có aria-label hoặc chữ đi kèm.
 */
export function Icon({ name, className = '', filled = false }) {
  const hasOutline = name === 'heart';
  const style = BRAND_ICONS.has(name) ? 'fa-brands' : hasOutline && !filled ? 'fa-regular' : 'fa-solid';
  const icon = document.createElement('i');
  icon.className = `${style} ${ICONS[name] ?? ''} ${className}`.trim();
  icon.setAttribute('aria-hidden', 'true');
  return icon;
}
