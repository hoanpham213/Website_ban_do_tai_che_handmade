-- =====================================================================
-- GOM – 0009: Thứ tự sắp xếp ổn định (sửa lỗi sản phẩm bị lặp / sót khi sang trang)
-- Nguyên nhân: nhiều sản phẩm được tạo cùng một lúc (vd. chạy file dữ liệu mẫu) có CÙNG created_at,
-- mà danh sách chỉ sắp xếp theo created_at nên Postgres có thể trả các dòng bằng nhau theo thứ tự khác nhau
-- giữa hai lần truy vấn -> trang 2 lặp lại sản phẩm của trang 1 và bỏ sót sản phẩm khác.
-- Cách sửa: thêm id làm tiêu chí sắp xếp phụ. Không đổi tham số, kết quả trả về hay quyền; chạy lại an toàn.
-- Chỉ tạo lại 2 hàm; KHÔNG xóa hay sửa dữ liệu.
-- =====================================================================

create or replace function public.search_products(
  p_category_id   bigint   default null,
  p_keyword       text     default null,
  p_min_price     numeric  default null,
  p_max_price     numeric  default null,
  p_material_ids  bigint[] default null,
  p_option_ids    bigint[] default null,
  p_sort          text     default 'newest',
  p_limit         integer  default 12,
  p_offset        integer  default 0,
  p_line          text     default null
) returns table (
  id bigint, name text, slug text, price numeric, sale_type text,
  category_id bigint, is_recycled boolean, is_handmade boolean,
  image_path text, available integer, total_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with selected as (
    select ao.attribute_id, ao.id as option_id
    from public.attribute_options ao
    where p_option_ids is not null and ao.id = any (p_option_ids)
  ),
  filtered as (
    select p.*
    from public.products p
    where p.status = 'ACTIVE'
      and (p_line is null
           or (p_line = 'recycled' and p.is_recycled)
           or (p_line = 'handmade' and p.is_handmade))
      and (p_category_id is null or p.category_id = p_category_id)
      and (p_keyword is null or p_keyword = '' or p.name ilike '%' || p_keyword || '%')
      and (p_min_price is null or p.price >= p_min_price)
      and (p_max_price is null or p.price <= p_max_price)
      and (p_material_ids is null or exists (
            select 1 from public.product_materials pm
            where pm.product_id = p.id and pm.material_id = any (p_material_ids)))
      and not exists (
            select 1 from (select distinct s.attribute_id from selected s) a
            where not exists (
              select 1 from public.product_attribute_values v
              join selected s2 on s2.option_id = v.option_id
              where v.product_id = p.id and v.attribute_id = a.attribute_id))
  )
  select f.id, f.name, f.slug, f.price, f.sale_type, f.category_id, f.is_recycled, f.is_handmade,
         (select i.storage_path from public.product_images i
           where i.product_id = f.id order by i.is_primary desc, i.sort_order limit 1),
         coalesce((select inv.on_hand - inv.reserved from public.inventories inv where inv.product_id = f.id), 0),
         count(*) over ()
  from filtered f
  order by
    case when p_sort = 'price_asc'  then f.price end asc,
    case when p_sort = 'price_desc' then f.price end desc,
    f.created_at desc,
    f.id desc
  limit least(greatest(coalesce(p_limit, 12), 1), 48)
  offset greatest(coalesce(p_offset, 0), 0);
$$;
grant execute on function public.search_products(bigint, text, numeric, numeric, bigint[], bigint[], text, integer, integer, text) to anon, authenticated;

create or replace function public.get_best_selling_products(p_limit integer default 4)
returns table (
  id bigint, name text, slug text, price numeric, sale_type text,
  category_id bigint, is_recycled boolean, is_handmade boolean,
  image_path text, available integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with sold as (
    select oi.product_id, sum(oi.quantity) as units
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    where o.status in ('SHIPPING', 'DELIVERED', 'COMPLETED')
    group by oi.product_id
  )
  select p.id, p.name, p.slug, p.price, p.sale_type, p.category_id, p.is_recycled, p.is_handmade,
         (select i.storage_path from public.product_images i
           where i.product_id = p.id order by i.is_primary desc, i.sort_order limit 1),
         coalesce((select inv.on_hand - inv.reserved from public.inventories inv where inv.product_id = p.id), 0)
  from public.products p
  left join sold s on s.product_id = p.id
  where p.status = 'ACTIVE'
  order by coalesce(s.units, 0) desc, p.created_at desc, p.id desc
  limit least(greatest(coalesce(p_limit, 4), 1), 12);
$$;

revoke execute on function public.get_best_selling_products(integer) from public;
grant execute on function public.get_best_selling_products(integer) to anon, authenticated;
