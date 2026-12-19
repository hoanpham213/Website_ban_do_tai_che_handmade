-- Tên đăng nhập hiển thị trên hồ sơ (tùy chọn). Đăng nhập vẫn bằng email.
-- Quy tắc: 3–30 ký tự, chỉ gồm chữ thường không dấu a-z, số, dấu gạch dưới (_) và dấu chấm (.).
-- Duy nhất toàn hệ thống (cột chỉ chứa chữ thường nên không cần phân biệt hoa thường).
-- Người dùng cũ để trống (NULL) cho đến khi tự đặt.

alter table public.profiles
  add column username text
  check (username is null or username ~ '^[a-z0-9_.]{3,30}$');

create unique index profiles_username_key on public.profiles (username);

-- Người dùng được tự sửa tên đăng nhập của mình (RLS "profiles: update own" vẫn giới hạn đúng dòng của họ)
grant update (username) on public.profiles to authenticated;
