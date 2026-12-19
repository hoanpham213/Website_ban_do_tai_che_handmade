// Edge Function: tạo link thanh toán VNPay cho một đơn trực tuyến
// POST { orderCode: string }  (cần đăng nhập)
// Trả về { paymentUrl: string }
//
// Secrets (Supabase Dashboard > Edge Functions > Secrets):
//   PAYMENT_PROVIDER=vnpay, PAYMENT_MERCHANT_ID (vnp_TmnCode), PAYMENT_SECRET (vnp_HashSecret),
//   PAYMENT_RETURN_URL (trang đơn hàng của website), PAYMENT_GATEWAY_URL (không bắt buộc, mặc định là sandbox)

import { corsHeaders, json, errorResponse, readJson, requireEnv } from '../_shared/http.js';
import { createUserClient, createAdminClient } from '../_shared/supabase.js';
import { VNPAY_SANDBOX_URL, buildPaymentUrl, vnpayDate } from '../_shared/vnpay.js';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return errorResponse('METHOD_NOT_ALLOWED', 405);

  const body = await readJson(req);
  const orderCode = typeof body?.orderCode === 'string' ? body.orderCode.trim() : '';
  if (!orderCode) return errorResponse('INVALID_ORDER_CODE');

  // 1. Xác minh người gọi và quyền sở hữu đơn bằng client của chính họ (RLS)
  const userClient = createUserClient(req);
  const { data: userData } = await userClient.auth.getUser();
  if (!userData?.user) return errorResponse('NOT_AUTHENTICATED', 401);

  const { data: order, error: orderError } = await userClient
    .from('orders')
    .select('id, order_code, payment_deadline')
    .eq('order_code', orderCode)
    .maybeSingle();
  if (orderError) return errorResponse('INTERNAL_ERROR', 500);
  if (!order) return errorResponse('ORDER_NOT_FOUND', 404);

  if (!requireEnv(['PAYMENT_PROVIDER', 'PAYMENT_MERCHANT_ID', 'PAYMENT_SECRET', 'PAYMENT_RETURN_URL'])
      || Deno.env.get('PAYMENT_PROVIDER') !== 'vnpay') {
    return errorResponse('PAYMENT_NOT_CONFIGURED', 503);
  }

  // 2. Gán mã giao dịch mới bằng quyền server (hàm tự kiểm tra trạng thái, hạn thanh toán).
  //    VNPay chỉ nhận chữ và số, không được trùng trong ngày -> mã đơn + 8 ký tự ngẫu nhiên.
  const transactionRef = `${order.order_code}${crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()}`;
  const admin = createAdminClient();
  const { data: amount, error: prepareError } = await admin.rpc('prepare_online_payment', {
    p_order_id: order.id,
    p_transaction_ref: transactionRef,
  });
  if (prepareError) return errorResponse(prepareError.message, 409);
  await admin.from('payments').update({ provider: 'vnpay' }).eq('transaction_ref', transactionRef);

  // 3. Tạo URL thanh toán. Số tiền lấy từ database (`amount`), KHÔNG lấy từ client.
  const now = new Date();
  const expireAt = order.payment_deadline ? new Date(order.payment_deadline) : new Date(now.getTime() + 15 * 60 * 1000);
  const paymentUrl = await buildPaymentUrl(
    Deno.env.get('PAYMENT_GATEWAY_URL') || VNPAY_SANDBOX_URL,
    Deno.env.get('PAYMENT_SECRET'),
    {
      vnp_Version: '2.1.0',
      vnp_Command: 'pay',
      vnp_TmnCode: Deno.env.get('PAYMENT_MERCHANT_ID'),
      vnp_Amount: String(Math.round(Number(amount) * 100)), // VNPay yêu cầu nhân 100
      vnp_CurrCode: 'VND',
      vnp_TxnRef: transactionRef,
      vnp_OrderInfo: `Thanh toan don hang ${order.order_code}`,
      vnp_OrderType: 'other',
      vnp_Locale: 'vn',
      // Khách được đưa về function payment-callback/return để kiểm tra chữ ký trước khi về website
      vnp_ReturnUrl: `${Deno.env.get('SUPABASE_URL')}/functions/v1/payment-callback/return`,
      vnp_IpAddr: getClientIp(req),
      vnp_CreateDate: vnpayDate(now),
      vnp_ExpireDate: vnpayDate(expireAt),
    },
  );
  return json({ paymentUrl });
});

function getClientIp(req) {
  return req.headers.get('cf-connecting-ip')
    ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim()
    ?? '127.0.0.1';
}
