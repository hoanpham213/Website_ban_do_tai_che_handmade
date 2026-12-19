-- Khách bấm "Hủy thanh toán" trên cổng VNPay: hủy luôn đơn trực tuyến đang chờ và trả hàng về kho.
-- Chỉ Edge Function payment-callback (service_role) gọi, sau khi đã xác thực chữ ký và ghi kết quả FAILED.
create or replace function public.cancel_aborted_online_payment(p_transaction_ref text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id bigint;
begin
  select o.id into v_order_id
    from public.payments pay
    join public.orders o on o.id = pay.order_id
   where pay.transaction_ref = p_transaction_ref
     and pay.method = 'ONLINE' and pay.status = 'FAILED'
     and o.status = 'PENDING'
   for update of o;
  if not found then return false; end if;

  perform private.cancel_order(v_order_id, 'Khách hủy thanh toán trên VNPay', null);
  return true;
end;
$$;
revoke execute on function public.cancel_aborted_online_payment(text) from public, anon, authenticated;
grant execute on function public.cancel_aborted_online_payment(text) to service_role;
