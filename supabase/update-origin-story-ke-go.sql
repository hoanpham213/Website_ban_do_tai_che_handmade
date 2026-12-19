-- Câu chuyện nguồn gốc (dài, giàu hình ảnh hơn) cho sản phẩm "Kệ gỗ tái chế".
-- Chạy thủ công trong Supabase SQL Editor. Chỉ sửa cột origin_story của sản phẩm có tên khớp.
-- Muốn sửa câu chữ: sửa trực tiếp trong trang quản trị (Sản phẩm > ô "Câu chuyện nguồn gốc").

update public.products
set origin_story = $story$Có những tấm ván đã đi qua rất nhiều mùa mưa nắng. Chúng từng là mặt bàn, từng là cánh cửa, từng chở nặng một thời bụi bặm của những ngôi nhà cũ. Và có một thân cây đã ngã xuống sau một cơn gió lớn, lặng lẽ nằm lại bên đường, tưởng chừng chỉ còn để làm củi.

Chúng mình nhặt chúng về, không phải để xóa đi dấu vết, mà để lắng nghe. Từng vết nứt, từng thớ vân, từng mảng sẫm màu do năm tháng để lại đều được giữ nguyên. Gỗ được chà nhám cho dịu bề mặt, xử lý chống mối mọt thật kỹ, rồi lắp ghép thủ công từng tầng một, để thân cây cũ làm trụ và những tấm ván làm kệ.

Nên khi bạn đặt một cuốn sách, một bình gốm hay một chậu cây nhỏ lên kệ, bạn không chỉ đặt lên một món đồ nội thất. Bạn đang trao cho chút gỗ ấy một cuộc đời thứ hai, chậm rãi và ấm áp.$story$
where name = 'Kệ gỗ tái chế';
