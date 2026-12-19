// Edge Function: nhận kết quả thanh toán từ VNPay. Có 2 đường vào, cùng một cách xử lý:
//   GET .../payment-callback         IPN: VNPay gọi thẳng máy chủ (đăng ký ở trang quản trị merchant). Trả JSON {RspCode, Message}.
//   GET .../payment-callback/return  Khách được VNPay đưa về sau khi thanh toán. Xử lý xong thì chuyển về trang đơn hàng.
// VNPay không có JWT của Supabase nên function này tắt verify_jwt (xem supabase/config.jsonc)
// và TỰ xác thực bằng chữ ký. Gọi lặp lại vẫn an toàn: record_payment_result chỉ ghi một lần.

import { json, errorResponse, requireEnv } from '../_shared/http.js';
import { createAdminClient } from '../_shared/supabase.js';
import { verifyCallback } from '../_shared/vnpay.js';

Deno.serve(async (req) => {
  if (req.method !== 'GET') return errorResponse('METHOD_NOT_ALLOWED', 405);
  const isReturn = new URL(req.url).pathname.endsWith('/return');

  if (!requireEnv(['PAYMENT_PROVIDER', 'PAYMENT_MERCHANT_ID', 'PAYMENT_SECRET', 'PAYMENT_RETURN_URL'])) {
    return isReturn ? redirectToSite(null) : json({ RspCode: '99', Message: 'Not configured' });
  }

  const result = await settle(new URL(req.url).searchParams);
  return isReturn ? redirectToSite(result.orderCode) : json({ RspCode: result.code, Message: result.message });
});

// Trả { code, message, orderCode } theo bảng mã IPN của VNPay (00 thành công, 01 không thấy đơn, 02 đã xử lý, 04 sai số tiền, 97 sai chữ ký, 99 lỗi khác)
async function settle(searchParams) {
  const { valid, params } = await verifyCallback(searchParams, Deno.env.get('PAYMENT_SECRET'));
  if (!valid || params.vnp_TmnCode !== Deno.env.get('PAYMENT_MERCHANT_ID')) {
    return { code: '97', message: 'Invalid signature', orderCode: null };
  }

  const admin = createAdminClient();
  const { data: payment, error } = await admin
    .from('payments')
    .select('amount, status, orders ( order_code )')
    .eq('transaction_ref', params.vnp_TxnRef ?? '')
    .maybeSingle();
  if (error) {
    console.error('read payment failed:', error.message);
    return { code: '99', message: 'Unknown error', orderCode: null };
  }
  if (!payment) return { code: '01', message: 'Order not found', orderCode: null };

  const orderCode = (Array.isArray(payment.orders) ? payment.orders[0] : payment.orders)?.order_code ?? null;
  // Số tiền VNPay báo về phải khớp số tiền trong database (VNPay nhân 100)
  if (Number(params.vnp_Amount) !== Number(payment.amount) * 100) return { code: '04', message: 'Invalid amount', orderCode };
  if (payment.status !== 'UNPAID') return { code: '02', message: 'Order already confirmed', orderCode };

  const success = params.vnp_ResponseCode === '00' && params.vnp_TransactionStatus === '00';
  const { error: recordError } = await admin.rpc('record_payment_result', {
    p_transaction_ref: params.vnp_TxnRef,
    p_success: success,
    p_response: params,
  });
  if (recordError) {
    console.error('record_payment_result failed:', recordError.message);
    return { code: '99', message: 'Unknown error', orderCode };
  }

  // Mã 24 = khách bấm "Hủy" trên VNPay: hủy luôn đơn (trả hàng về kho) thay vì để treo tới hết hạn.
  // Lỗi ở bước này chỉ ghi log: kết quả thanh toán đã được ghi, đơn vẫn tự hủy khi quá hạn.
  if (!success && params.vnp_ResponseCode === '24') {
    const { error: cancelError } = await admin.rpc('cancel_aborted_online_payment', { p_transaction_ref: params.vnp_TxnRef });
    if (cancelError) console.error('cancel_aborted_online_payment failed:', cancelError.message);
  }
  return { code: '00', message: 'Confirm Success', orderCode };
}

// Đưa khách về website. Kết quả thật (đã thanh toán hay chưa) trang đơn hàng tự đọc từ database, không tin tham số trên URL.
function redirectToSite(orderCode) {
  const returnUrl = new URL(Deno.env.get('PAYMENT_RETURN_URL'));
  const target = orderCode
    ? `${returnUrl.origin}${returnUrl.pathname}?code=${encodeURIComponent(orderCode)}&from=pay`
    : `${returnUrl.origin}/orders.html`;
  return new Response(null, { status: 302, headers: { Location: target } });
}
