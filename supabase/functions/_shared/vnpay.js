// Dùng chung cho payment-create và payment-callback: ký và kiểm tra chữ ký VNPay (HMAC-SHA512, phiên bản 2.1.0).
// Tài liệu: https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html

export const VNPAY_SANDBOX_URL = 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html';

// Giống urlencode của PHP: khoảng trắng thành "+", các ký tự !'()* cũng được mã hóa
const encode = (value) => encodeURIComponent(value)
  .replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
  .replace(/%20/g, '+');

// Sắp xếp tham số theo tên, mã hóa rồi nối thành "khóa=giá trị&..." (chuỗi này vừa để ký vừa là query string)
const toSignedQuery = (params) => Object.keys(params).sort()
  .map((key) => `${encode(key)}=${encode(params[key])}`)
  .join('&');

async function hmacSha512Hex(secret, data) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return Array.from(new Uint8Array(signature), (b) => b.toString(16).padStart(2, '0')).join('');
}

// So sánh không lộ thời gian (chống dò chữ ký từng ký tự)
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Giờ Việt Nam (GMT+7) dạng yyyyMMddHHmmss, đúng yêu cầu của VNPay dù máy chủ ở múi giờ nào. */
export function vnpayDate(date) {
  return new Date(date.getTime() + 7 * 3600 * 1000).toISOString().replace(/[-:T]/g, '').slice(0, 14);
}

/** Tạo URL thanh toán đã ký. `params` là các tham số vnp_* (chưa gồm vnp_SecureHash). */
export async function buildPaymentUrl(gatewayUrl, secret, params) {
  const query = toSignedQuery(params);
  return `${gatewayUrl}?${query}&vnp_SecureHash=${await hmacSha512Hex(secret, query)}`;
}

/** Kiểm tra chữ ký của yêu cầu VNPay gửi về (IPN hoặc return). Trả { valid, params } với params là các tham số vnp_*. */
export async function verifyCallback(searchParams, secret) {
  const params = {};
  for (const [key, value] of searchParams) {
    if (key.startsWith('vnp_')) params[key] = value;
  }
  const received = (params.vnp_SecureHash ?? '').toLowerCase();
  delete params.vnp_SecureHash;
  delete params.vnp_SecureHashType;
  const expected = await hmacSha512Hex(secret, toSignedQuery(params));
  return { valid: received !== '' && safeEqual(received, expected), params };
}
