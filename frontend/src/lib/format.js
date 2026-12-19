const priceFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});

const dateTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeStyle: 'short',
});

export function formatPrice(value) {
  const number = Number(value);
  return Number.isFinite(number) ? priceFormatter.format(number) : '—';
}

const dateFormatter = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short' });

export function formatDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? dateFormatter.format(date) : '—';
}

export function formatDateTime(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? dateTimeFormatter.format(date) : '—';
}

/** Bảng liên kết 1-1 (thanh toán của đơn, tồn kho của sản phẩm) Supabase trả về khi là mảng, khi là object: lấy một dòng. */
export const one = (value) => (Array.isArray(value) ? value[0] : value);
