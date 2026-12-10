# GOM – Website mua bán sản phẩm tái chế và handmade trực tuyến

Đồ án tốt nghiệp. Repo chứa tài liệu phân tích thiết kế và mã nguồn.

**Công nghệ:** HTML5, CSS3, JavaScript (không framework), Tailwind CSS v4, Vite (dev server và build), Supabase (PostgreSQL, Auth, Storage, Edge Functions).

## Cấu trúc thư mục

```
gom/
├── docs/
│   ├── de-cuong/               # Đề cương ĐATN
│   ├── diagrams/               # Use Case, tuần tự, hoạt động, ERD (.puml + ảnh)
│   └── supabase-design.md      # Kiến trúc, quyền, luồng dữ liệu trên Supabase
├── frontend/
│   ├── *.html, admin/*.html    # Mỗi trang 1 file HTML
│   ├── .env.example            # Biến môi trường CÔNG KHAI
│   └── src/
│       ├── app.js              # Khởi tạo chung mọi trang: layout, kiểm tra đăng nhập, xử lý lỗi
│       ├── config/             # env.js, site.js (thương hiệu), constants.js (trạng thái, phân trang)
│       ├── lib/                # supabase.js (client duy nhất), dom.js, format.js, errors.js, events.js
│       ├── services/           # MỌI lệnh gọi Supabase; không đụng tới DOM
│       ├── components/         # ui/, common/, layout/, product/, chat/, auth/, home/ – hàm trả về phần tử DOM
│       ├── pages/              # Logic riêng của từng trang
│       └── styles/main.css     # Tailwind + design tokens (bảng màu nâu – be, đặt tên brand / cream / earth / stone)
└── supabase/
    ├── migrations/             # Schema, trigger, RLS, hàm RPC, storage (chạy theo thứ tự)
    ├── seed.sql                # Danh mục, thuộc tính, vật liệu, FAQ mẫu (không có admin mặc định)
    ├── cron.sql                # Lịch chạy định kỳ (cần bật pg_cron)
    ├── config.functions.toml   # Đoạn cấu hình cần thêm vào config.toml
    └── functions/              # Edge Functions: chatbot, payment-create, payment-callback
```

### Quy ước code

- `services/`, `lib/`, `config/` **không dùng DOM**. Khi chuyển sang React, các thư mục này dùng lại nguyên vẹn; chỉ `components/` và `pages/` phải viết lại.
- Nội dung động luôn hiển thị qua `el()` trong `lib/dom.js` (dùng `textContent`). Không dùng `innerHTML` với dữ liệu người dùng.
- Class Tailwind viết đầy đủ, không ghép chuỗi (ví dụ `bg-brand-700`, không viết `bg-${color}-700`), vì Tailwind chỉ nhận diện được class viết nguyên.
- Mọi thao tác bất đồng bộ có đủ 4 trạng thái: đang tải, thành công, rỗng, lỗi. Nút gửi dùng `runWithLoading` để chặn bấm nhiều lần.

## Trạng thái

- [x] Đề cương, thiết kế CSDL, biểu đồ UML
- [x] Thiết kế Supabase: schema, RLS, hàm nghiệp vụ, storage
- [x] Khung frontend: layout, component dùng chung, trang chủ, danh sách và chi tiết sản phẩm, đăng nhập, đăng ký
- [x] Trang người dùng: Giới thiệu, tab Tái chế / Handmade, Yêu thích, quên / đặt lại mật khẩu
- [x] Giỏ hàng, thanh toán (COD), đơn hàng của tôi, chi tiết đơn, tài khoản (hồ sơ, sổ địa chỉ, đổi mật khẩu)
- [ ] Đánh giá sản phẩm sau khi nhận hàng, trái tim yêu thích trên thẻ sản phẩm
- [ ] Trang quản trị (khung trang đã có)
- [ ] Chatbot: chọn nhà cung cấp LLM, cài đặt `supabase/functions/_shared/llm.js`
- [ ] Thanh toán trực tuyến: chọn cổng, cài đặt `payment-create`, `payment-callback`

## Nhật ký thay đổi

Quy ước: **mỗi lần Claude sửa code hoặc tài liệu, ghi thêm một mục ở ĐẦU danh sách dưới đây** (mới nhất trên cùng): thời gian thực (giờ Việt Nam, UTC+7), việc đã làm, các file đã tạo / sửa. Đọc mục này trước khi bắt đầu sửa tiếp để biết hiện trạng.

- **2026-12-11 01:02** – Thêm trang **Quản trị → Đánh giá** (`/admin/reviews.html`, mục mới trong menu admin): danh sách mọi đánh giá (số sao, nhận xét, sản phẩm, khách, mã đơn, thời gian), lọc theo hiện / ẩn và số sao, tìm theo tên sản phẩm, phân trang; nút Ẩn / Hiện lại (chỉ đổi cột `is_visible`, không sửa hay xóa nội dung của khách). Đánh giá ẩn không hiện ở trang sản phẩm và không tính vào điểm trung bình. Không đổi database. **Chưa kiểm thử trên trình duyệt thật.** File mới: `admin/reviews.html`, `src/pages/admin/reviews.js`. File sửa: `vite.config.js` (+`admin/reviews`), `src/config/site.js` (+mục menu), `src/services/admin.js` (+`listAdminReviews`, `setReviewVisible`), `README.md`.
- **2026-12-09 05:35** – Làm trang **Quản trị → FAQ & chính sách** (`/admin/knowledge.html`): hai tab Câu hỏi thường gặp / Chính sách; thêm, sửa (tiêu đề, nội dung tối đa 5000 ký tự, thứ tự, hiện / ẩn), ẩn / hiện nhanh, xóa; đánh dấu "Chưa viết xong" cho mục còn nội dung giữ chỗ `[Cần cập nhật]`; ghi `updated_by` là admin đang sửa. Trang chủ hiện 5 FAQ đang bật đầu tiên; chatbot tìm trong cả FAQ và chính sách đang bật. Không đổi database. **Chưa kiểm thử trên trình duyệt thật.** File sửa: `pages/admin/knowledge.js`, `services/admin.js` (+4 hàm knowledge), `config/constants.js` (+`KNOWLEDGE_TYPE`, `KNOWLEDGE_PLACEHOLDER`), `README.md`.
- **2026-12-09 05:11** – Làm trang **Quản trị → Người dùng** (`/admin/users.html`): danh sách tài khoản (họ tên, email, số điện thoại, ngày tham gia, số đơn đã đặt, vai trò, trạng thái), tìm theo email hoặc họ tên, lọc theo vai trò và trạng thái, phân trang; Khóa / Mở khóa qua hàm `admin_set_user_status` (không tự khóa được chính mình). Tài khoản bị khóa vẫn đăng nhập được nhưng không đặt hàng được; admin bị khóa mất quyền quản trị. Đổi vai trò không làm trên giao diện (cột `role` không cho ghi từ trình duyệt), phải chạy SQL trong Supabase. Không đổi database. **Chưa kiểm thử trên trình duyệt thật.** File sửa: `pages/admin/users.js`, `services/admin.js` (`listUsers` nhận bộ lọc, kèm số đơn), `config/constants.js` (+`USER_ROLE`, `USER_STATUS`), `lib/errors.js`, `README.md`.
- **2026-12-09 05:05** – Làm trang **Quản trị → Tồn kho** (`/admin/inventory.html`): danh sách tồn / đang giữ / còn bán của mọi sản phẩm (trừ lưu trữ), lọc Tất cả / Sắp hết / Hết hàng, tìm theo tên (không cần dấu), phân trang; Nhập kho, Điều chỉnh (số âm hoặc dương, bắt buộc ghi lý do), xem trước tồn sau khi lưu; xem 50 thay đổi kho gần nhất (nhập, điều chỉnh, giữ / bỏ giữ cho đơn, xuất kho, kèm mã đơn và người làm). Ghi kho qua hàm `admin_adjust_stock` (database kiểm tra lại và ghi nhật ký). Mức "sắp hết" đặt ở `LOW_STOCK_THRESHOLD` = 2. Không đổi database. **Chưa kiểm thử trên trình duyệt thật.** File mới: `components/admin/InventoryDialogs.js`. File sửa: `pages/admin/inventory.js`, `services/admin.js` (+`listInventory`, `listInventoryTransactions`), `config/constants.js`, `lib/errors.js`, `README.md`.
- **2026-12-09 03:18** – Làm trang **Quản trị → Danh mục & thuộc tính** (`/admin/categories.html`). Danh mục: thêm / sửa (tên, slug tự tạo, mô tả, thứ tự, ẩn / hiện), xóa danh mục chưa có sản phẩm, gắn / gỡ thuộc tính cho từng danh mục và bật tắt "Bắt buộc", "Bộ lọc". Thuộc tính: thêm (mã, tên, kiểu Chọn / Số / Chữ, đơn vị, chọn nhiều), sửa tên và đơn vị (mã, kiểu không đổi sau khi tạo), xóa, thêm / xóa lựa chọn. Gỡ thuộc tính khỏi danh mục sẽ xóa giá trị thuộc tính đó của các sản phẩm trong danh mục (có hỏi xác nhận). Ẩn danh mục chỉ bỏ nó khỏi danh sách danh mục, sản phẩm bên trong vẫn bán. Không đổi database. **Chưa kiểm thử trên trình duyệt thật.** File mới: `components/admin/CategoryManager.js`, `components/admin/AttributeManager.js`. File sửa: `pages/admin/categories.js`, `services/admin.js`, `lib/errors.js` (+ mã 23503), `README.md`.
- **2026-12-09 02:44** – Làm trang **Quản trị → Tổng quan** (`/admin/index.html`): chọn kỳ (7 ngày qua, 30 ngày qua, tháng này, tháng trước); thẻ Doanh thu (tiền hàng đơn hoàn thành, chưa gồm phí giao), Đơn hoàn thành, Đơn đặt trong kỳ, Vật liệu được tái sử dụng; bảng đơn theo trạng thái; 5 sản phẩm bán chạy (bấm để mở trang sửa). Số liệu lấy từ hàm `admin_dashboard_stats`, không đổi database. **Chưa kiểm thử trên trình duyệt thật.** File sửa: `pages/admin/dashboard.js`, `README.md`.
- **2026-12-09 02:20** – Thêm **form đánh giá sản phẩm** vào trang đơn hàng (`/order.html`): khi đơn ở trạng thái Đã giao / Hoàn tất, mỗi dòng hàng có nút "Viết đánh giá" (chọn 1–5 sao, nhận xét tùy chọn, tối đa 2000 ký tự); dòng đã đánh giá hiện lại số sao và nhận xét. Mỗi dòng hàng chỉ đánh giá được một lần (database chặn trùng, giao diện báo "đã đánh giá rồi"). Đánh giá hiện ở trang sản phẩm qua `get_product_reviews`. **Chưa kiểm thử trên trình duyệt thật.** File mới: `components/order/OrderReviews.js`. File sửa: `pages/order.js`, `services/reviews.js` (+`listMyReviews`), `README.md`.
- **2026-12-08 03:30** – Làm **Quản trị → Sản phẩm** (`/admin/products.html`): danh sách có tìm theo tên, lọc theo trạng thái, phân trang; thêm sản phẩm (lưu thành bản nháp rồi chuyển sang trang sửa); sửa thông tin, thuộc tính theo danh mục, vật liệu (gram); tải / xóa / chọn ảnh chính (Storage `product-images`); khung Trạng thái và kho (điều kiện đăng bán, đăng bán / ẩn / bản nháp / lưu trữ, nhập kho nhanh). Quy tắc nghiệp vụ vẫn do database kiểm tra (trigger), giao diện chỉ gợi ý. Lưu ý: nút "Lưu thay đổi" ghi theo nhiều bước (thông tin → thuộc tính → vật liệu) nên nếu mất mạng giữa chừng có thể lưu dở, bấm lưu lại là đồng bộ lại. **Chưa kiểm thử trên trình duyệt thật** (chỉ `node --check` và kiểm tra giả lập). File mới: `lib/slug.js`, `components/admin/` (`fields.js`, `ProductForm.js`, `ProductEditor.js`, `ProductStatusPanel.js`, `ProductAttributeFields.js`, `ProductMaterialsField.js`, `ProductImages.js`). File sửa: `pages/admin/products.js`, `services/admin.js`, `config/constants.js` (+`PRODUCT_STATUS`), `lib/errors.js`, `README.md`.
- **2026-12-07 04:17** – Sửa **lỗi banner khi phóng to / thu nhỏ**: ảnh nền được phóng theo chiều cao màn hình và neo trái, nên khi cửa sổ hẹp hơn tỉ lệ ảnh thì phần kệ trải sang nửa phải và chữ giới thiệu đè lên kệ. Nay từ lg (≥1024 px) banner có đúng tỉ lệ ảnh (tối đa bằng chiều cao màn hình) và chữ nằm ở 48% bên phải trên phần tường trống; dưới lg dùng bố cục xếp chồng (chữ trên nền kem mờ, đã dùng cho điện thoại), bong bóng chú thích chỉ hiện từ lg (trước đây từ md). Phóng to trình duyệt làm chiều rộng quy đổi nhỏ đi nên cũng chuyển sang bố cục xếp chồng. Chưa kiểm thử trên trình duyệt. File sửa: `components/home/HeroBanner.js`, `components/home/CalloutBubble.js`, `README.md`.
- **2026-12-07 03:54** – Đăng ký báo "Đã có lỗi xảy ra": nhật ký Auth cho thấy Supabase từ chối email (`400: Email address ... is invalid`, mã `email_address_invalid`), không phải lỗi code đăng ký. Thêm bản dịch tiếng Việt cho `email_address_invalid`, `email_address_not_authorized`, `signup_disabled`, `email_provider_disabled`. File sửa: `frontend/src/lib/errors.js`, `README.md`.
- **2026-12-07 03:42** – Sửa lỗi `ATTRIBUTE_NOT_IN_CATEGORY` khi chạy `sample-data-2.sql`: sản phẩm "Bàn trà nhỏ gỗ pallet" (danh mục Đồ dùng gia đình) gán thuộc tính Phong cách, mà danh mục này không có thuộc tính đó. Đã bỏ giá trị Phong cách; đã kiểm lại cả 20 sản phẩm (không chỉ thuộc tính bắt buộc mà cả thuộc tính được phép của danh mục). Lần chạy lỗi đã tự hoàn tác toàn bộ nên không cần dọn dữ liệu. File sửa: `supabase/sample-data-2.sql`, `README.md`.
- **2026-12-07 03:36** – Thêm **dữ liệu mẫu đợt 2**: 20 sản phẩm, mỗi vật liệu (Giấy, Thủy tinh, Gỗ, Nhựa) thêm 5 sản phẩm, trải đều 3 danh mục để thử bộ lọc; mô tả bắt đầu bằng "[Mẫu]", đủ thuộc tính bắt buộc của từng danh mục, làm đúng luồng DRAFT → ACTIVE, chạy lại không trùng. Ảnh giữ chỗ đi kèm (`GOM_anh_mau_2.zip`) tải lên bucket `product-images`, thư mục `sample/` (cùng thư mục đợt 1). Chưa chạy thử trên database. File mới: `supabase/sample-data-2.sql`. File sửa: `README.md`.
- **2026-12-07 03:29** – Đổi **bố cục khu sản phẩm** theo mẫu Hip gửi: tiêu đề căn giữa có đường kẻ và 3 chấm trang trí, nút "Xem tất cả" căn giữa dưới lưới; thẻ sản phẩm ảnh vuông không bo góc, tên một dòng (cắt bằng "..."), giá căn giữa, nút viền tròn "Xem chi tiết" (cả thẻ là một liên kết); lưới tối đa 4 cột, khoảng cách rộng hơn. Thẻ dùng chung nên trang Sản phẩm, trang vật liệu và "Sản phẩm cùng danh mục" cũng đổi theo. Nhãn Tái chế / Handmade không còn hiện trên thẻ (vẫn hiện ở trang chi tiết). Chưa có nút "Mua hàng" ngay trên thẻ và chưa có giá gạch ngang (database chưa có giá gốc). Chưa kiểm thử trên trình duyệt. File sửa: `components/product/ProductCard.js`, `components/home/ProductShowcase.js`, `components/common/States.js`, `README.md`.
- **2026-11-26 03:11** – Trang **danh sách sản phẩm** thêm bộ lọc: khoảng giá (từ – đến, tự đổi chỗ nếu nhập ngược) và bộ lọc thuộc tính theo danh mục đang chọn (màu sắc, kích thước, tình trạng... lấy từ `getCategoryFilters`; chọn nhiều giá trị của cùng thuộc tính là "hoặc", khác thuộc tính là "và"). Bộ lọc nằm trên URL (`min`, `max`, `options`) nên chia sẻ link và nút Back đều đúng; đổi danh mục thì bỏ lọc thuộc tính cũ; có nút Xóa bộ lọc. Không đổi database. Chưa kiểm thử trên trình duyệt. File sửa: `pages/products.js`, `README.md`.
- **2026-11-26 02:55** – Làm lại **trang chi tiết sản phẩm**: thư viện ảnh (ảnh lớn + dải ảnh nhỏ, ảnh lỗi hiện khung "Chưa có ảnh"), đường dẫn Trang chủ › Sản phẩm › danh mục, bảng "Thông tin sản phẩm" (thuộc tính màu sắc, kích thước, tình trạng...), khu đánh giá của khách (điểm trung bình, danh sách; chỉ đánh giá khách đã nhận hàng, theo hàm `get_product_reviews`) và "Sản phẩm cùng danh mục". Không đổi database. Chưa kiểm thử trên trình duyệt; cần có dữ liệu mẫu và ảnh để xem đủ các khu. File mới: `components/common/Breadcrumb.js`, `components/product/ImageGallery.js`, `components/product/ProductAttributes.js`, `components/product/ReviewSection.js`. File sửa: `pages/product.js`, `services/products.js` (thêm `getRelatedProducts`), `lib/format.js` (thêm `formatDate`), `README.md`.
- **2026-11-26 02:23** – Thêm **dữ liệu mẫu** để xem giao diện: `supabase/sample-data.sql` (14 sản phẩm cho Giấy, Thủy tinh, Gỗ, Nhựa, Vải; có thuộc tính, vật liệu, tồn kho, ảnh; mô tả đều bắt đầu bằng "[Mẫu]"; làm đúng luồng DRAFT → ACTIVE; chạy lại không trùng; có câu xóa ở cuối file). Ảnh giữ chỗ đi kèm (`GOM_anh_mau.zip`) phải tải lên bucket `product-images`, thư mục `sample/`. Chưa chạy thử trên database. File mới: `supabase/sample-data.sql`. File sửa: `README.md`.
- **2026-11-19 23:12** – Xử lý 4 lưu ý rà soát. (1) **Chặn lạm dụng chatbot**: function `chatbot` (vẫn cho khách ẩn danh) giờ gọi `consume_chat_quota` trước khi gọi LLM; giới hạn theo người gọi mỗi phút / mỗi ngày và tổng cả hệ thống mỗi ngày (mặc định 8 / 60 / 1500, chỉnh bằng secret `CHAT_LIMIT_*`); vượt hạn mức trả 429 và khung chat hiện thông báo tiếng Việt; lỗi đếm thì không gọi LLM. (2) **Tài liệu**: sửa số migration (README và `supabase-design.md` ghi 5, thực tế có 6, nay 8), bỏ dòng `database-design.md` không tồn tại khỏi README, bổ sung bảng/hàm mới vào `supabase-design.md`. (3) **`.env`**: `.gitignore` đã loại `.env`, và `frontend/.env` không nằm trong index git (đã kiểm tra); không sửa gì. (4) **Bán chạy thật**: thêm hàm `get_best_selling_products` (đơn SHIPPING/DELIVERED/COMPLETED, cùng định nghĩa với thống kê admin), trang chủ dùng hàm này thay cho "4 sản phẩm mới nhất"; khi chưa có đơn nào thứ tự vẫn giống "mới nhất". **Cần chạy tay trên Supabase:** migration `20261011000007_chat_rate_limit.sql` và `20261011000008_best_selling_products.sql` (và 0006 nếu chưa chạy), thêm dòng cron dọn bộ đếm trong `cron.sql`. Chưa chạy thử. File mới: `supabase/migrations/…0007…`, `…0008…`. File sửa: `supabase/functions/chatbot/index.js`, `supabase/functions/.env.example`, `supabase/config.functions.toml`, `supabase/cron.sql`, `frontend/src/services/chatbot.js`, `frontend/src/services/products.js`, `frontend/src/lib/errors.js`, `frontend/src/pages/home.js`, `docs/supabase-design.md`, `README.md`.
- **2026-11-17 06:10** – Thêm trang riêng cho mục **Nhựa** (`/materials/nhua.html`), cùng khuôn với Giấy, Thủy tinh, Gỗ; hoàn tất 4 trang vật liệu. Menu Sản phẩm → Nhựa và nút "Xem tất cả" ở trang chủ đã trỏ về trang mới; cả 4 nhóm trong `MATERIAL_GROUPS` đều có trường `page`. Chưa có khu thông tin bổ sung (chờ Hip chốt nội dung). Chưa kiểm thử trên trình duyệt. File mới: `materials/nhua.html`, `pages/materials/nhua.js`. File sửa: `config/constants.js`, `config/site.js`, `vite.config.js`, `README.md`.
- **2026-11-17 06:00** – Thêm trang riêng cho mục **Gỗ** (`/materials/go.html`), cùng khuôn với trang Giấy và Thủy tinh (tiêu đề → sản phẩm tiêu biểu → tất cả sản phẩm giá thấp đến cao, phân trang → footer; chưa có khu thông tin bổ sung). Menu Sản phẩm → Gỗ và nút "Xem tất cả" ở trang chủ đã trỏ về trang mới. Nhựa chưa làm. Chưa kiểm thử trên trình duyệt. File mới: `materials/go.html`, `pages/materials/go.js`. File sửa: `config/constants.js`, `config/site.js`, `vite.config.js`, `README.md`.
- **2026-11-17 05:42** – Thêm trang riêng cho mục **Thủy tinh** (`/materials/thuy-tinh.html`), cùng khuôn với trang Giấy (tiêu đề → sản phẩm tiêu biểu → tất cả sản phẩm giá thấp đến cao, phân trang → footer; chưa có khu thông tin bổ sung). Menu Sản phẩm → Thủy tinh và nút "Xem tất cả" ở trang chủ đã trỏ về trang mới. Gỗ, Nhựa chưa làm. Chưa kiểm thử trên trình duyệt. File mới: `materials/thuy-tinh.html`, `pages/materials/thuy-tinh.js`. File sửa: `config/constants.js`, `config/site.js`, `vite.config.js`, `README.md`.
- **2026-11-16 03:07** – Thêm trang riêng cho mục **Giấy** (`/materials/giay.html`; Thủy tinh, Gỗ, Nhựa sẽ làm lần lượt): tiêu đề → "Sản phẩm tiêu biểu" (tạm: 4 sản phẩm mới nhất) → "Tất cả sản phẩm giấy" xếp giá thấp đến cao, phân trang (`?page=`) → footer; còn chỗ trống để thêm khu thông tin khi Hip chốt nội dung. Nội dung dùng chung cho mọi vật liệu qua `MaterialSections(key)`. Menu Sản phẩm → Giấy và nút "Xem tất cả" ở trang chủ đã trỏ về trang mới (nhóm có trường `page` trong `MATERIAL_GROUPS`; nhóm chưa có thì vẫn dùng `/products.html?material=...`). Chưa kiểm thử trên trình duyệt. File mới: `materials/giay.html`, `pages/materials/giay.js`, `components/material/MaterialSections.js`. File sửa: `services/products.js` (thêm `findMaterialIds`), `config/constants.js`, `config/site.js`, `pages/home.js`, `vite.config.js`, `README.md`.
- **2026-11-16 02:36** – Làm trang quản trị **Quản lý đơn hàng** (`/admin/orders.html`): lọc theo 7 trạng thái và mục "Cần hoàn tiền" (đơn đã hủy nhưng khách đã trả), phân trang; bấm một đơn mở hộp thoại chi tiết (sản phẩm, địa chỉ, thanh toán, lịch sử) với các nút theo trạng thái: chuyển bước kế tiếp (xác nhận → chuẩn bị → giao/xuất kho → đã giao → hoàn thành), hủy đơn có hỏi lý do, đánh dấu đã hoàn tiền. Mọi thao tác đi qua hàm `admin_*` trong database; đơn trực tuyến chưa thanh toán bị khóa nút xác nhận. Chưa kiểm thử trên trình duyệt. File sửa: `pages/admin/orders.js`, `services/admin.js` (thêm `getOrderForAdmin`, tham số `needsRefund` cho `listOrders`), `README.md`.
- **2026-11-03 05:10** – Làm lại trang chủ sau banner: "Sản phẩm bán chạy" (tạm dùng 4 sản phẩm mới nhất) → khu sản phẩm tiêu biểu theo vật liệu Giấy / Thủy tinh / Gỗ / Nhựa (4 sản phẩm, "Xem tất cả" tới `/products.html?material=...`, ẩn khu nếu chưa có sản phẩm) → khu "Vì sao chọn GOM & hỗ trợ" gồm dải 4 cam kết (`SITE.commitments`), câu hỏi thường gặp lấy từ bảng `knowledge_entries` (loại FAQ, bỏ mục còn "[Cần cập nhật]") và thẻ liên hệ có nút "Hỏi trợ lý GOM" mở khung chat. Bỏ khu "Sản phẩm mới" và hai thẻ Tái chế / Handmade. **Còn nợ:** "bán chạy" thật cần RPC công khai đếm theo đơn hàng (làm khi tới phần cơ sở dữ liệu). File mới: `components/home/ProductShowcase.js`, `components/home/SupportSection.js`, `services/knowledge.js`. File sửa: `pages/home.js`, `components/chat/ChatWidget.js`, `lib/events.js`, `components/ui/Icon.js`, `config/site.js`.
- **2026-10-29 05:01** – Trong hộp thoại đăng nhập, bấm "Đăng ký" sẽ đổi sang form đăng ký (Họ tên, Email, Mật khẩu có nút con mắt) ngay trong hộp thoại; thêm nút mũi tên quay lại (góc trái) để về form đăng nhập; trang `/register.html` dùng chung form mới. File mới: `components/auth/RegisterForm.js`. File sửa: `components/auth/LoginDialog.js`, `components/auth/LoginForm.js`, `components/ui/Icon.js`, `pages/register.js`.
- **2026-10-27 02:18** – Thêm mục "Nhật ký thay đổi" này vào README; sửa vài chỗ mô tả đã cũ (tên class màu `leaf-` → `brand-`, thêm thư mục `components/auth/`, `components/home/`). File: `README.md`.
- **2026-10-27 02:10** – Đổi biểu tượng nút xem mật khẩu: con mắt = đang hiện mật khẩu, con mắt gạch chéo = đang che. File: `frontend/src/components/ui/FormField.js`.
- **2026-10-27 02:05** – Bấm icon người dùng khi chưa đăng nhập thì mở thẳng form đăng nhập dạng hộp thoại (đóng bằng bấm ra ngoài, Esc hoặc nút X); form dùng chung với trang `/login.html`; thêm nút con mắt ở ô mật khẩu; đăng nhập Google/Facebook đã viết sẵn nhưng ẩn (bật bằng `socialProviders` trong `config/site.js` sau khi cấu hình Supabase). File mới: `components/auth/LoginForm.js`, `components/auth/LoginDialog.js`. File sửa: `components/layout/Header.js`, `pages/login.js`, `components/ui/FormField.js`, `components/ui/Icon.js`, `services/auth.js`, `config/site.js`.
- **2026-10-26 23:20** – (Hip tự sửa) làm sáng nền header ở đầu trang. File: `components/layout/Header.js`.

*Các mục dưới đây được ghi bổ sung từ lịch sử làm việc; thời gian lấy theo giờ lưu file nên chỉ chính xác tới phút.*

- **2026-10-11 05:52** – Thêm bong bóng chú thích ghim vào các vật trên kệ ở banner, hiện cùng lúc chữ bắt đầu gõ (nội dung chú thích tùy chỉnh trong `CALLOUTS`). File: `components/home/CalloutBubble.js` (mới), `components/home/HeroBanner.js`.
- **2026-10-11 05:48** – Nền header ở đầu trang hơi đục để thấy rõ icon và logo. File: `components/layout/Header.js`.
- **2026-10-11 05:47** – Hiệu ứng banner: logo hiện dần, hai đoạn thông điệp được gõ từng chữ (tắt khi người dùng bật "giảm chuyển động"). File: `components/home/HeroBanner.js`.
- **2026-10-11 05:42** – Thay logo (header dùng phần chữ GOM, banner dùng logo đầy đủ kèm slogan) và slogan thành "Đồ tái chế • Handmade • Giá trị mới". File: `assets/logo.png`, `assets/logo-full.png`, `config/site.js`, `components/home/HeroBanner.js`.
- **2026-10-11 05:12** – Banner trang chủ tràn màn hình dùng ảnh nền dựng sẵn (tường + kệ), thông điệp thương hiệu nằm ở `SITE.message`; bỏ 2 nút "Xem sản phẩm" / "Về GOM". File: `components/home/HeroBanner.js`, `assets/hero-banner.webp`, `pages/home.js`, `app.js` (tùy chọn `fullWidth`), `config/site.js`.
- **2026-10-11 05:04** – Header: nút menu popup (Sản phẩm xổ xuống Giấy / Thủy tinh / Gỗ / Nhựa, Giới thiệu, Giỏ hàng, Yêu thích), kính lúp bấm mới hiện ô tìm kiếm, popup user (Tài khoản, Đăng xuất). File: `components/layout/Header.js`, `config/site.js`, `config/constants.js`, `pages/products.js`.
- **2026-10-11 04:45** – Đổi bảng màu toàn site sang tông nâu – be (Deep Espresso, Rich Earth, Soft Mushroom, Warm Putty, Bone White) qua design tokens; đổi tên class `leaf-` thành `brand-`. File: `styles/main.css` và các file dùng class màu.

## Cài đặt lần đầu

Cần: Node.js (bản LTS), tài khoản Supabase. Các lệnh dưới đây bạn tự chạy; mỗi lệnh có ghi mục đích.

**1. Cài thư viện frontend** (tạo thư mục `frontend/node_modules`)

```bash
cd frontend
npm install
```

**2. Tạo project trên Supabase Dashboard**, lấy *Project URL* và *Publishable key*, rồi:

```bash
cp .env.example .env      # Windows: copy .env.example .env
```

Mở `frontend/.env` và điền 2 giá trị. Không đặt service role / secret key vào file này.

**3. Đưa schema lên Supabase.** Cách đơn giản nhất: mở **SQL Editor** trên Dashboard, lần lượt chạy nội dung 8 file trong `supabase/migrations/` theo thứ tự tên, rồi chạy `supabase/seed.sql`.
Hoặc dùng Supabase CLI (`npx supabase init`, `npx supabase link`, `npx supabase db push`). Nếu dùng CLI, chép đoạn trong `supabase/config.functions.toml` vào `supabase/config.toml`.

**4. Chạy website ở máy**

```bash
npm run dev               # mở http://localhost:5173
```

**4b. Cho phép link "Quên mật khẩu":** Supabase Dashboard → Authentication → URL Configuration → *Redirect URLs*, thêm `http://localhost:5173/reset-password.html` (và địa chỉ thật khi triển khai).

**5. Tạo tài khoản quản trị:** đăng ký trên website, sau đó chạy trong SQL Editor:

```sql
update public.profiles set role = 'ADMIN' where email = 'email-cua-ban@example.com';
```

**6. (Khi cần) Bật pg_cron** trên Dashboard rồi chạy `supabase/cron.sql`, để đơn thanh toán trực tuyến quá hạn tự hủy.

## Bảo mật – bắt buộc

- Không commit `.env`, `supabase/functions/.env`, API key của LLM, khóa cổng thanh toán, service role key.
- Lỡ đẩy secret lên GitHub: thu hồi và tạo khóa mới ngay. Xóa file thôi không đủ vì secret vẫn còn trong lịch sử commit.
- Quyền thật nằm ở RLS và hàm trong database. Ẩn nút trên giao diện không phải là bảo mật.

## Quy ước Git

- `main`: luôn chạy được. `dev`: gộp chức năng. Mỗi chức năng một nhánh `feature/...` tách từ `dev`.
- Commit nhỏ, mô tả rõ: `feat(cart): ...`, `fix(order): ...`, `docs: ...`.
