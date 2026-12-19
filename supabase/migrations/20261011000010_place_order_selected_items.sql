-- Cho phép thanh toán riêng các sản phẩm được chọn trong giỏ.
-- Thay hàm place_order cũ (4 tham số) bằng bản có thêm p_cart_item_ids.
-- Gọi không truyền p_cart_item_ids thì vẫn đặt cả giỏ như trước.

drop function if exists public.place_order(bigint, text, numeric, text);

-- Đặt hàng các dòng giỏ được chọn (p_cart_item_ids; NULL = cả giỏ). Giữ hàng ngay trong transaction này.
-- Chỉ các dòng được chọn bị trừ kho và xóa khỏi giỏ; dòng còn lại giữ nguyên.
-- p_expected_total: tổng tiền khách đang thấy; khác tổng tính lại -> PRICE_CHANGED.
create or replace function public.place_order(
  p_address_id     bigint,
  p_payment_method text,
  p_expected_total numeric,
  p_customer_note  text default null,
  p_cart_item_ids  bigint[] default null
) returns table (order_id bigint, order_code text, total_amount numeric, payment_deadline timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid       uuid := auth.uid();
  v_status    text;
  v_cart_id   bigint;
  v_addr      public.addresses%rowtype;
  v_settings  public.store_settings%rowtype;
  v_count     integer;
  v_inactive  integer;
  v_subtotal  numeric(12,0);
  v_total     numeric(12,0);
  v_deadline  timestamptz;
  v_order_id  bigint;
  v_code      text;
  v_item      record;
  v_rows      integer;
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;

  select status into v_status from public.profiles where id = v_uid;
  if v_status is distinct from 'ACTIVE' then raise exception 'ACCOUNT_LOCKED'; end if;

  if p_payment_method not in ('COD','ONLINE') then raise exception 'INVALID_PAYMENT_METHOD'; end if;

  select * into v_addr from public.addresses where id = p_address_id and user_id = v_uid;
  if not found then raise exception 'ADDRESS_INVALID'; end if;

  select id into v_cart_id from public.carts where user_id = v_uid;
  select * into v_settings from public.store_settings where id = 1;
  if not found then raise exception 'STORE_SETTINGS_MISSING'; end if;

  -- Khóa (chia sẻ) các sản phẩm trong giỏ để giá không đổi giữa chừng
  perform 1 from public.products p
    join public.cart_items ci on ci.product_id = p.id
   where ci.cart_id = v_cart_id and (p_cart_item_ids is null or ci.id = any(p_cart_item_ids))
   for share of p;

  select count(*),
         count(*) filter (where p.status <> 'ACTIVE'),
         coalesce(sum(p.price * ci.quantity), 0)
    into v_count, v_inactive, v_subtotal
    from public.cart_items ci join public.products p on p.id = ci.product_id
   where ci.cart_id = v_cart_id and (p_cart_item_ids is null or ci.id = any(p_cart_item_ids));

  if v_count = 0 then raise exception 'CART_EMPTY'; end if;
  if v_inactive > 0 then raise exception 'PRODUCT_UNAVAILABLE'; end if;

  v_total := v_subtotal + v_settings.shipping_fee;
  if p_expected_total is distinct from v_total then
    raise exception 'PRICE_CHANGED' using detail = v_total::text;
  end if;

  -- Giữ hàng: cập nhật có điều kiện, theo product_id tăng dần để tránh deadlock
  for v_item in
    select ci.product_id, ci.quantity from public.cart_items ci
    where ci.cart_id = v_cart_id and (p_cart_item_ids is null or ci.id = any(p_cart_item_ids)) order by ci.product_id
  loop
    update public.inventories
       set reserved = reserved + v_item.quantity
     where product_id = v_item.product_id
       and on_hand - reserved >= v_item.quantity;
    get diagnostics v_rows = row_count;
    if v_rows = 0 then
      raise exception 'OUT_OF_STOCK' using detail = v_item.product_id::text;
    end if;
  end loop;

  if p_payment_method = 'ONLINE' then
    v_deadline := now() + make_interval(mins => v_settings.payment_timeout_minutes);
  end if;

  v_code := 'GOM' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMMDD')
            || lpad(nextval('public.order_code_seq')::text, 5, '0');

  insert into public.orders (
    order_code, user_id, recipient_name, recipient_phone, ship_province, ship_ward,
    ship_street_address, customer_note, subtotal, shipping_fee, total_amount, payment_deadline
  ) values (
    v_code, v_uid, v_addr.recipient_name, v_addr.recipient_phone, v_addr.province, v_addr.ward,
    v_addr.street_address, nullif(left(trim(p_customer_note), 500), ''), v_subtotal,
    v_settings.shipping_fee, v_total, v_deadline
  ) returning id into v_order_id;

  insert into public.order_items (order_id, product_id, product_name, unit_price, quantity, reused_weight_grams)
  select v_order_id, p.id, p.name, p.price, ci.quantity,
         coalesce((select sum(pm.weight_grams) from public.product_materials pm where pm.product_id = p.id), 0)
    from public.cart_items ci join public.products p on p.id = ci.product_id
   where ci.cart_id = v_cart_id and (p_cart_item_ids is null or ci.id = any(p_cart_item_ids));

  insert into public.payments (order_id, method, amount) values (v_order_id, p_payment_method, v_total);

  insert into public.inventory_transactions (product_id, type, quantity, order_id, created_by, note)
  select ci.product_id, 'RESERVE', ci.quantity, v_order_id, v_uid, 'Đặt hàng'
    from public.cart_items ci where ci.cart_id = v_cart_id and (p_cart_item_ids is null or ci.id = any(p_cart_item_ids));

  perform private.log_order_status(v_order_id, null, 'PENDING', v_uid, null);

  delete from public.cart_items ci where ci.cart_id = v_cart_id and (p_cart_item_ids is null or ci.id = any(p_cart_item_ids));

  return query select v_order_id, v_code, v_total, v_deadline;
end;
$$;
revoke execute on function public.place_order(bigint, text, numeric, text, bigint[]) from public, anon;
grant execute on function public.place_order(bigint, text, numeric, text, bigint[]) to authenticated;
