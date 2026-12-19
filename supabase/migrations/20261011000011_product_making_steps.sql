-- Thêm "quy trình làm ra" cho sản phẩm: mỗi bước một dòng văn bản (trang chi tiết tự đánh số).
-- Cột chỉ thêm mới, không đụng dữ liệu hiện có. Quyền đọc/ghi dùng lại RLS của bảng products
-- (khách đọc sản phẩm đang bán, chỉ admin được sửa).

alter table public.products
  add column if not exists making_steps text;
