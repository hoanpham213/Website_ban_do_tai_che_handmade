-- =====================================================================
-- GOM – Dữ liệu mẫu: phân biệt Tái chế / Handmade để thử bộ lọc "Dòng sản phẩm"
--
-- Vì sao cần: cột đã có sẵn (products.is_recycled, products.is_handmade, migration 0006)
-- và bộ lọc ở trang Sản phẩm đã dùng chúng, nhưng dữ liệu mẫu đặt gần như mọi sản phẩm
-- là true/true nên lọc Tái chế hay Handmade đều ra gần giống nhau.
--
-- File này chỉ cập nhật các sản phẩm mẫu (mô tả bắt đầu bằng '[Mẫu]'), chạy lại nhiều lần vẫn an toàn.
-- Ràng buộc products_line_check: mỗi sản phẩm phải bật ít nhất 1 cờ -> file này không bao giờ tắt cả hai.
-- Phân loại dưới đây là giả định cho dữ liệu mẫu; sửa danh sách slug nếu muốn khác.
--   Chỉ tái chế : tận dụng vật liệu cũ gần như nguyên dạng (chậu từ chai, cốc từ chai cắt, đồ gỗ pallet...)
--   Chỉ handmade: làm tay công phu từ vật liệu mới/cuộn, gấp, ghép (tranh giấy cuộn, thiệp, hộp quà gấp tay...)
--   Cả hai      : còn lại (giữ nguyên true/true)
-- Chạy: dán vào Supabase SQL Editor.
-- =====================================================================

-- 1. Chỉ tái chế (tắt handmade)
update public.products
set is_recycled = true, is_handmade = false
where description like '[[]Mẫu]%'
  and slug in (
    'khay-go-pallet-da-nang', 'gia-de-dien-thoai-go', 'chau-cay-chai-nhua-pet',
    'ong-dung-but-chai-nhua-cat', 'bo-4-de-lot-ly-nap-chai', 'bo-2-coc-chai-cat',
    'khung-anh-go-tai-che', 'hop-khan-giay-go-pallet', 'binh-hoa-chai-thuy-tinh',
    'bo-3-lo-thuy-tinh-gia-vi', 'hu-dung-tra-thuy-tinh-nap-kin'
  );

-- 2. Chỉ handmade (tắt tái chế)
update public.products
set is_recycled = false, is_handmade = true
where description like '[[]Mẫu]%'
  and slug in (
    'tranh-giay-cuon-la-xanh', 'chao-den-giay-cuon-treo-tran', 'bo-5-thiep-chuc-mung-giay',
    'hop-qua-giay-kraft-gap-tay', 'tieu-canh-terrarium-thuy-tinh', 'moc-treo-chia-khoa-go',
    'tui-giay-kraft-quai-ben'
  );

-- Kiểm tra nhanh: đếm theo loại (ra 3 dòng: chỉ tái chế / chỉ handmade / cả hai)
-- select case when is_recycled and is_handmade then 'Cả hai'
--             when is_recycled then 'Chỉ tái chế' else 'Chỉ handmade' end as loai,
--        count(*)
-- from public.products where description like '[[]Mẫu]%' group by 1;
