-- =====================================================================
-- GOM – DỮ LIỆU MẪU ĐỢT 3: 5 sản phẩm bán chạy cho trang chủ
-- Chạy SAU seed.sql (và sample-data.sql nếu có). Chạy trong SQL Editor, quyền chủ dự án.
-- Chạy lại nhiều lần vẫn an toàn (bỏ qua slug đã có).
--
-- * Mô tả bắt đầu bằng "[Mẫu]". Tên, giá, tồn kho, câu chuyện là ví dụ, CẦN SỬA cho đúng thực tế
--   (admin → Sản phẩm). Chất liệu theo mô tả của Hip, khối lượng (gram) là ước lượng; "Kim loại" là vật liệu mới được thêm ở đây.
-- * Ảnh: mỗi sản phẩm trỏ tới  sample/<slug>.jpg  trong bucket product-images.
--   Tải 5 ảnh trong thư mục supabase/sample-images-3/ lên Storage → product-images → thư mục "sample".
-- * "Bán chạy" trên trang chủ xếp theo số lượng đã bán thật (đơn SHIPPING/DELIVERED/COMPLETED).
--   Khi chưa có đơn nào thì xếp theo mới nhất, nên 5 sản phẩm này đứng đầu; có đơn thật thì thứ tự tự đổi.
-- =====================================================================

insert into public.materials (name) values ('Kim loại') on conflict (name) do nothing;

do $$
declare
  p    record;
  m    text;
  v_id bigint;
begin
  for p in
    select * from (values
      -- slug, tên, danh mục, giá, loại bán, vật liệu 'tên:gram' (ngăn cách bằng |), tồn,
      -- màu, phong cách, kích thước, tình trạng, mô tả, câu chuyện
      ('ke-go-tai-che', 'Kệ gỗ tái chế', 'do-dung-gia-dinh', 980000, 'STOCK', 'Gỗ pallet:8000', 3,
        'Nâu', null, 'Lớn', 'Mới làm',
        'Kệ bốn tầng làm từ gỗ tái chế, giữ nguyên vân và nét thô của thân gỗ cũ.',
        'Gỗ được chọn từ những phần còn tốt của vật liệu cũ, xử lý sạch và ghép thành kệ.'),
      ('den-tran-giay-kim-loai', 'Đèn trần giấy và kim loại', 'do-trang-tri', 420000, 'STOCK', 'Giấy tái chế:300|Kim loại:80', 6,
        'Kem', 'Tối giản', 'Lớn', 'Mới làm',
        'Đèn thả trần chao giấy tái chế, ánh sáng vàng dịu, phần treo bằng kim loại.',
        'Chao được tạo hình từ giấy tái chế nhiều lớp, mỗi chiếc có vân giấy riêng.'),
      ('chuong-gio-con-sua-nhua-vai', 'Chuông gió con sứa từ nhựa và vải cũ', 'do-trang-tri', 180000, 'STOCK', 'Nhựa PET:150|Vải vụn:100', 12,
        'Kem', 'Hiện đại', 'Vừa', 'Mới làm',
        'Chuông treo hình con sứa, thân trong suốt và dải vải mềm bay nhẹ theo gió.',
        'Phần thân làm từ nhựa tái chế, các dải vải được cắt từ vải cũ và kết hạt tay.'),
      ('den-ngu-go-ong-hut', 'Đèn ngủ gỗ và ống hút cũ', 'do-trang-tri', 230000, 'STOCK', 'Gỗ pallet:400|Nhựa PET:60', 9,
        'Nâu', 'Mộc mạc', 'Nhỏ', 'Mới làm',
        'Đèn ngủ hình trụ, thân ghép từ những ống hút cũ cho ánh sáng vàng ấm lọt qua khe.',
        'Ống hút đã qua sử dụng được làm sạch, xếp dọc theo thân và cố định bằng vành gỗ.'),
      ('den-chum-thuy-tinh-cu', 'Đèn chùm thủy tinh cũ', 'do-trang-tri', 320000, 'STOCK', 'Thủy tinh:500', 7,
        'Nhiều màu', 'Vintage', 'Vừa', 'Tái sử dụng – còn tốt',
        'Chùm đèn trang trí từ những mảnh thủy tinh cũ, bắt sáng và tạo vệt màu trên tường.',
        'Thủy tinh cũ được chọn lọc, làm sạch và xâu thành từng dây treo.')
    ) as t(slug, name, cat, price, sale, mats, stock, color, style, size, cond, descr, story)
  loop
    v_id := null;
    insert into public.products (category_id, name, slug, description, origin_story, price, sale_type, is_recycled, is_handmade)
    select c.id, p.name, p.slug, '[Mẫu] ' || p.descr, p.story, p.price, p.sale, true, true
    from public.categories c where c.slug = p.cat
    on conflict (slug) do nothing
    returning id into v_id;

    if v_id is null then continue; end if;   -- đã có từ lần chạy trước

    insert into public.product_attribute_values (product_id, attribute_id, option_id)
    select v_id, ao.attribute_id, ao.id
    from public.attribute_options ao
    join public.attributes a on a.id = ao.attribute_id
    where (a.code, ao.value) in (('color', p.color), ('style', p.style), ('size', p.size), ('condition', p.cond));

    foreach m in array string_to_array(p.mats, '|') loop
      insert into public.product_materials (product_id, material_id, weight_grams)
      select v_id, mt.id, split_part(m, ':', 2)::integer
      from public.materials mt where mt.name = split_part(m, ':', 1);
    end loop;

    insert into public.product_images (product_id, storage_path, alt_text, sort_order, is_primary)
    values (v_id, 'sample/' || p.slug || '.jpg', p.name, 0, true);

    update public.inventories set on_hand = p.stock where product_id = v_id;
    insert into public.inventory_transactions (product_id, type, quantity, note)
    values (v_id, 'IMPORT', p.stock, 'Dữ liệu mẫu');

    update public.products set status = 'ACTIVE' where id = v_id;
  end loop;
end;
$$;

-- Kiểm tra nhanh: phải ra 5 dòng ACTIVE
-- select p.name, p.status, i.on_hand, (select count(*) from public.product_images x where x.product_id = p.id) as so_anh
-- from public.products p join public.inventories i on i.product_id = p.id
-- where p.slug in ('ke-go-tai-che','den-tran-giay-kim-loai','chuong-gio-con-sua-nhua-vai','den-ngu-go-ong-hut','den-chum-thuy-tinh-cu');
-- =====================================================================
