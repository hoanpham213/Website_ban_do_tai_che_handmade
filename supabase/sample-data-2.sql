-- =====================================================================
-- GOM – DỮ LIỆU MẪU BỔ SUNG: thêm 5 sản phẩm cho mỗi vật liệu (Giấy, Thủy tinh, Gỗ, Nhựa) = 20 sản phẩm
-- Chạy SAU sample-data.sql (cùng điều kiện: đã có seed.sql). Chạy trong SQL Editor, quyền chủ dự án.
-- Chạy lại nhiều lần vẫn an toàn (bỏ qua slug đã có).
--
-- * Mọi mô tả bắt đầu bằng "[Mẫu]". Tên, giá, câu chuyện chỉ là ví dụ.
-- * Ảnh: mỗi sản phẩm trỏ tới  sample/<slug>.png  trong bucket product-images.
--   Tải ảnh lên (GOM_anh_mau_2.zip): Storage → product-images → thư mục "sample" (cùng thư mục với đợt trước).
-- * Làm đúng luồng của hệ thống: tạo DRAFT → thuộc tính, vật liệu, ảnh, tồn kho → chuyển ACTIVE.
-- =====================================================================

do $$
declare
  p    record;
  v_id bigint;
begin
  for p in
    select * from (values
      -- slug, tên, danh mục, giá, loại bán, tái chế, handmade,
      -- vật liệu, gram, tồn, màu, phong cách, kích thước, tình trạng, mô tả, câu chuyện
      ('hop-qua-giay-kraft-gap-tay', 'Hộp quà giấy kraft gấp tay', 'do-dung-gia-dinh', 45000, 'STOCK', true, true,
        'Giấy tái chế', 90, 40, 'Nâu', null, 'Nhỏ', 'Mới làm',
        'Hộp quà gấp tay từ giấy kraft đã qua sử dụng, đóng mở bằng khóa cài, không dùng keo.',
        'Giấy kraft lấy từ bao bì đóng hàng, được ủi phẳng, cắt khuôn rồi gấp từng hộp.'),
      ('bo-5-thiep-chuc-mung-giay', 'Bộ 5 thiệp chúc mừng giấy tái chế', 'do-trang-tri', 55000, 'STOCK', true, true,
        'Giấy tái chế', 60, 35, 'Kem', 'Tối giản', 'Nhỏ', 'Mới làm',
        'Năm thiệp chúc mừng làm từ giấy tái chế, kèm phong bì cùng chất liệu.',
        'Giấy được nghiền lại từ giấy in một mặt, ép thủ công rồi cắt thành từng tấm thiệp.'),
      ('tui-giay-kraft-quai-ben', 'Túi đựng quà giấy kraft quai bện', 'tui-tai-che', 38000, 'STOCK', true, true,
        'Giấy tái chế', 70, 50, 'Nâu', null, 'Vừa', null,
        'Túi giấy kraft quai bện từ dây giấy, chịu được khoảng 2 kg.',
        'Quai túi được bện từ chính phần giấy thừa khi cắt thân túi.'),
      ('chao-den-giay-cuon-treo-tran', 'Chao đèn giấy cuộn treo trần', 'do-trang-tri', 280000, 'UNIQUE', true, true,
        'Giấy tái chế', 300, 1, 'Kem', 'Hiện đại', 'Lớn', 'Mới làm',
        'Chao đèn kỹ thuật giấy cuộn, tỏa ánh sáng dịu. Chỉ có một chiếc.',
        'Hàng trăm dải giấy báo được cuộn tay và dán lớp theo vòng tròn để tạo hình chao.'),
      ('khay-chia-ngan-giay-ep', 'Khay chia ngăn bàn làm việc giấy ép', 'do-dung-gia-dinh', 95000, 'STOCK', true, true,
        'Giấy tái chế', 400, 14, 'Xanh dương', null, 'Vừa', 'Mới làm',
        'Khay ba ngăn đựng bút, ghim và danh thiếp, bề mặt phủ lớp chống ẩm.',
        'Giấy vụn được ép thành tấm cứng, cắt và ghép thành khay.'),

      ('bo-3-lo-thuy-tinh-gia-vi', 'Bộ 3 lọ thủy tinh đựng gia vị', 'do-dung-gia-dinh', 135000, 'STOCK', true, false,
        'Thủy tinh', 750, 18, null, null, 'Nhỏ', 'Tái sử dụng – còn tốt',
        'Ba lọ thủy tinh đã khử trùng, nắp kín, dùng đựng gia vị hoặc trà khô.',
        'Lọ được thu gom từ các hộ gia đình, rửa sạch, khử trùng và gỡ nhãn cũ.'),
      ('chan-nen-thuy-tinh-mau', 'Chân nến từ đáy chai thủy tinh màu', 'do-trang-tri', 95000, 'STOCK', true, true,
        'Thủy tinh', 300, 22, 'Xanh dương', 'Vintage', 'Nhỏ', 'Tái sử dụng – còn tốt',
        'Chân nến làm từ đáy chai màu, mài nhẵn cạnh, dùng nến tealight.',
        'Đáy chai được cắt tròn đều và mài nhẵn để cầm không bị sắc.'),
      ('tieu-canh-terrarium-thuy-tinh', 'Tiểu cảnh terrarium trong bình thủy tinh', 'do-trang-tri', 210000, 'STOCK', true, true,
        'Thủy tinh', 800, 9, 'Xanh lá', 'Tối giản', 'Vừa', 'Mới làm',
        'Bình thủy tinh trồng rêu và cây nhỏ, tự giữ ẩm, ít cần chăm sóc.',
        'Bình là chai thủy tinh miệng rộng được tái sử dụng, trồng cây theo từng lớp đất và sỏi.'),
      ('den-ngu-chai-ruou-thuy-tinh', 'Đèn ngủ làm từ chai rượu thủy tinh', 'do-trang-tri', 260000, 'UNIQUE', true, true,
        'Thủy tinh', 900, 1, 'Xanh lá', 'Vintage', 'Vừa', 'Tái sử dụng – còn tốt',
        'Đèn ngủ ánh vàng ấm từ chai rượu cũ, có công tắc trên dây. Chỉ có một chiếc.',
        'Chai được khoan lỗ luồn dây điện, giữ nguyên nhãn in nổi của nhà sản xuất.'),
      ('hu-dung-tra-thuy-tinh-nap-kin', 'Hũ đựng trà thủy tinh nắp kín', 'do-dung-gia-dinh', 110000, 'STOCK', true, false,
        'Thủy tinh', 400, 16, 'Kem', null, 'Vừa', 'Tái sử dụng – còn tốt',
        'Hũ thủy tinh dày, nắp kín giữ hương trà, dung tích khoảng 700 ml.',
        'Hũ được chọn từ các loại hũ thực phẩm còn nguyên nắp, làm sạch kỹ trước khi bán.'),

      ('thot-go-pallet-tron', 'Thớt gỗ pallet tròn', 'do-dung-gia-dinh', 130000, 'STOCK', true, true,
        'Gỗ pallet', 900, 12, 'Nâu', null, 'Vừa', 'Mới làm',
        'Thớt tròn có lỗ treo, phủ dầu ăn được, dùng để cắt và bày món.',
        'Gỗ pallet được tách đinh, bào nhẵn và ghép thanh trước khi cắt tròn.'),
      ('hop-khan-giay-go-pallet', 'Hộp đựng khăn giấy bằng gỗ', 'do-dung-gia-dinh', 120000, 'STOCK', true, true,
        'Gỗ pallet', 700, 15, 'Nâu', null, 'Vừa', 'Mới làm',
        'Hộp khăn giấy có nắp trượt, mặt hộp chạm khắc nhẹ, hợp bàn ăn và phòng khách.',
        'Các thanh gỗ pallet được chọn cùng tông màu rồi ghép mộng, không dùng đinh.'),
      ('ban-tra-nho-go-pallet', 'Bàn trà nhỏ gỗ pallet', 'do-dung-gia-dinh', 650000, 'STOCK', true, true,
        'Gỗ pallet', 6000, 3, 'Nâu', null, 'Lớn', 'Mới làm',
        'Bàn trà thấp có ngăn dưới, mặt bàn phủ dầu bóng chống nước.',
        'Mặt bàn ghép từ nhiều thanh gỗ pallet, giữ nguyên vết vân và dấu đóng đinh cũ.'),
      ('khung-anh-go-tai-che', 'Khung ảnh gỗ tái chế', 'do-trang-tri', 85000, 'STOCK', true, true,
        'Gỗ pallet', 250, 28, 'Nâu', 'Mộc mạc', 'Nhỏ', 'Mới làm',
        'Khung ảnh khổ 13x18 cm, đặt bàn hoặc treo tường.',
        'Khung làm từ gỗ thừa khi cắt pallet, mỗi khung có vân gỗ riêng.'),
      ('moc-treo-chia-khoa-go', 'Móc treo chìa khóa bằng gỗ', 'do-trang-tri', 70000, 'STOCK', true, true,
        'Gỗ pallet', 200, 24, 'Nâu', 'Tối giản', 'Nhỏ', 'Mới làm',
        'Thanh gỗ có 5 móc kim loại, gắn tường bằng hai vít đi kèm.',
        'Thanh gỗ được bào nhẵn, chà nhám và phủ dầu để giữ màu tự nhiên.'),

      ('bo-4-de-lot-ly-nap-chai', 'Bộ 4 đế lót ly từ nắp chai nhựa', 'do-dung-gia-dinh', 60000, 'STOCK', true, true,
        'Nhựa PET', 120, 30, 'Nhiều màu', null, 'Nhỏ', 'Mới làm',
        'Bốn đế lót ly ép nhiệt từ nắp chai nhiều màu, chống trượt và dễ lau.',
        'Nắp chai được rửa sạch, nghiền nhỏ, rồi ép nhiệt trong khuôn tròn.'),
      ('gio-dung-do-day-dai-nhua', 'Giỏ đựng đồ đan từ dây đai nhựa', 'do-dung-gia-dinh', 175000, 'STOCK', true, true,
        'Nhựa PET', 500, 10, 'Xanh dương', null, 'Vừa', 'Mới làm',
        'Giỏ có hai quai xách, đan chặt tay, đựng đồ dùng hoặc quần áo nhỏ.',
        'Dây đai đóng kiện nhựa được thu gom từ kho hàng và đan thủ công thành giỏ.'),
      ('tui-xach-bao-bi-nhua', 'Túi xách từ bao bì nhựa tái chế', 'tui-tai-che', 210000, 'STOCK', true, true,
        'Nhựa PET', 260, 8, 'Nhiều màu', null, 'Vừa', null,
        'Túi xách dệt từ dải bao bì nhựa, lót trong chắc chắn, có khóa kéo.',
        'Bao bì được cắt dải, dệt tay thành tấm rồi may thành túi.'),
      ('ong-dung-but-chai-nhua-cat', 'Ống đựng bút từ chai nhựa cắt', 'do-trang-tri', 40000, 'STOCK', true, true,
        'Nhựa PET', 70, 36, 'Xanh lá', 'Hiện đại', 'Nhỏ', 'Mới làm',
        'Ống đựng bút từ thân chai nhựa, sơn bền màu, đáy dán đế chống trượt.',
        'Chai được cắt tròn đều, mài cạnh và sơn lại để dùng trên bàn làm việc.'),
      ('den-chum-day-chai-nhua', 'Đèn chùm trang trí từ đáy chai nhựa', 'do-trang-tri', 340000, 'UNIQUE', true, true,
        'Nhựa PET', 400, 1, 'Kem', 'Hiện đại', 'Lớn', 'Mới làm',
        'Đèn chùm hình hoa từ hàng chục đáy chai, ánh sáng lan tỏa. Chỉ có một chiếc.',
        'Mỗi đáy chai được cắt cánh hoa, hơ nhẹ cho cong rồi ghép thành chùm.')
    ) as t(slug, name, cat, price, sale, rec, hand, mat, g, stock, color, style, size, cond, descr, story)
  loop
    insert into public.products (category_id, name, slug, description, origin_story, price, sale_type, is_recycled, is_handmade)
    select c.id, p.name, p.slug, '[Mẫu] ' || p.descr, p.story, p.price, p.sale, p.rec, p.hand
    from public.categories c where c.slug = p.cat
    on conflict (slug) do nothing
    returning id into v_id;

    if v_id is null then continue; end if;   -- đã có từ lần chạy trước

    insert into public.product_attribute_values (product_id, attribute_id, option_id)
    select v_id, ao.attribute_id, ao.id
    from public.attribute_options ao
    join public.attributes a on a.id = ao.attribute_id
    where (a.code, ao.value) in (('color', p.color), ('style', p.style), ('size', p.size), ('condition', p.cond));

    insert into public.product_materials (product_id, material_id, weight_grams)
    select v_id, m.id, p.g from public.materials m where m.name = p.mat;

    insert into public.product_images (product_id, storage_path, alt_text, sort_order, is_primary)
    values (v_id, 'sample/' || p.slug || '.png', p.name, 0, true);

    update public.inventories set on_hand = p.stock where product_id = v_id;
    insert into public.inventory_transactions (product_id, type, quantity, note)
    values (v_id, 'IMPORT', p.stock, 'Dữ liệu mẫu');

    update public.products set status = 'ACTIVE' where id = v_id;
  end loop;
end;
$$;

-- Kiểm tra nhanh: mỗi vật liệu phải có thêm 5 sản phẩm ACTIVE
-- select m.name as vat_lieu, count(*) as so_san_pham
-- from public.products p
-- join public.product_materials pm on pm.product_id = p.id
-- join public.materials m on m.id = pm.material_id
-- where p.description like '[Mẫu]%' and p.status = 'ACTIVE'
-- group by m.name order by m.name;

-- Muốn xóa riêng đợt này (CHỈ khi chưa có đơn hàng nào chứa chúng): xóa theo slug trong danh sách trên, ví dụ
-- delete from public.products where slug in ('hop-qua-giay-kraft-gap-tay', ...);
