-- Bỏ cột making_steps (quy trình làm ra) vì trang chi tiết sản phẩm không còn hiển thị.
-- Chạy sau khi frontend đã bỏ `making_steps` khỏi các câu select. Không hoàn tác được dữ liệu trong cột.

alter table public.products
  drop column if exists making_steps;
