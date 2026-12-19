// Thông tin thương hiệu và điều hướng. Thông tin liên hệ: CẦN CẬP NHẬT.
// Chuỗi rỗng = không hiển thị.

import { ADMIN_TABS } from './admin-nav.js';

export const SITE = Object.freeze({
  name: 'GOM',
  tagline: 'Đồ tái chế • Handmade • Giá trị mới',
  // Thông điệp thương hiệu hiển thị ở banner trang chủ (mỗi phần tử là một đoạn).
  message: [
    'GOM có ý nghĩa gom góp những giá trị cũ, biến vật liệu cũ thành sản phẩm hữu ích và độc đáo.',
    'GOM nhằm hướng người mua tới các sản phẩm xanh - khuyến khích giảm thiểu rác thải và lan tỏa lối sống xanh.',
  ],
  // Câu nhấn lớn ở chân trang: dòng 1, dòng 2, và cụm được gạch chân lượn sóng ở cuối dòng 2.
  footerHeadline: { line1: 'Gom cái cũ,', line2: 'làm nên', highlight: 'điều mới.' },
  // Giới thiệu ngắn hiển thị dưới 4 ô vật liệu ở "Khám phá gian hàng" (2-3 câu). CẦN CẬP NHẬT cho đúng thực tế cửa hàng.
  storeIntro: 'Mỗi sản phẩm tại GOM đều được làm thủ công từ giấy, thủy tinh, gỗ và nhựa đã qua sử dụng. Chúng tôi giữ lại nét riêng của vật liệu cũ để mỗi món đồ là duy nhất. Chọn một món handmade là góp thêm một bước nhỏ cho lối sống xanh.',
  // Đăng nhập bằng mạng xã hội. Chỉ thêm 'google' / 'facebook' vào danh sách SAU KHI đã bật và cấu hình
  // nhà cung cấp đó trong Supabase → Authentication → Providers. Rỗng = không hiện nút.
  socialProviders: [],
  contact: {
    email: '', // CẦN BỔ SUNG email đầy đủ
    phone: '0398 655 629',
    address: 'Thanh Xuân, Hà Nội',
  },
  // Giao hàng & đổi trả (trang Giới thiệu). ĐỀ XUẤT, CẦN CHỐT: số ngày, phí, thời hạn đổi trả dưới đây chưa có trong hệ thống,
  // hãy sửa cho đúng thực tế rồi mới công bố. Riêng mục "Hủy đơn" đã đúng với chức năng hiện có.
  shippingReturns: [
    {
      icon: 'truck', title: 'Giao hàng',
      items: [
        'Giao hàng toàn quốc qua đơn vị vận chuyển; thời gian dự kiến **2–5 ngày làm việc** sau khi đơn được xác nhận.',
        'Phí giao hàng tính theo địa chỉ nhận và được thông báo khi xác nhận đơn.',
        'Sản phẩm thủy tinh và đồ dễ vỡ được đóng gói cẩn thận, chống va đập.',
        'Bạn có thể **kiểm tra bên ngoài** kiện hàng khi nhận.',
      ],
    },
    {
      icon: 'back', title: 'Đổi trả & hủy đơn',
      items: [
        'Hủy đơn không cần lý do khi đơn **chưa được đóng gói**: vào mục đơn hàng trong tài khoản của bạn.',
        'Đổi hoặc trả **trong 7 ngày** kể từ khi nhận nếu sản phẩm bị lỗi, hư hỏng khi vận chuyển hoặc không đúng mô tả.',
        'Màu sắc và vân chất liệu có thể hơi khác ảnh vì mỗi món làm thủ công từ vật liệu cũ; đây không tính là lỗi.',
        'Sản phẩm độc bản chỉ có một chiếc nên sẽ được **hoàn tiền** thay vì đổi sang món khác.',
        'Để được hỗ trợ, hãy gửi mã đơn kèm ảnh sản phẩm qua trợ lý GOM hoặc thông tin liên hệ bên dưới.',
      ],
    },
  ],
  // Liên kết mạng xã hội hiển thị ở chân trang. CẦN CẬP NHẬT bằng đường dẫn thật. Chuỗi rỗng = không hiển thị.
  social: {
    // TẠM: '#' = chỗ giữ chỗ, bấm vào không làm gì (bản thử nghiệm). Thay bằng đường dẫn thật khi có.
    facebook: '#',
    instagram: '#',
    tiktok: '',
    youtube: '',
    website: '#',
  },
  // Cam kết hiển thị ở khu "Hỗ trợ" trang chủ (icon: tên trong components/ui/Icon.js).
  // Chỉ ghi điều có thật trong hệ thống; thêm số liệu (phí ship, số ngày đổi trả...) khi chính sách đã chốt.
  commitments: [
    { icon: 'recycle', title: 'Từ vật liệu tái chế', text: 'Mỗi sản phẩm ghi rõ vật liệu được tái sử dụng.',
      detail: 'Vật liệu và khối lượng tái sử dụng được ghi ngay trên trang sản phẩm, để bạn biết món đồ mình mua đã được tiết kiệm bao nhiêu rác thải.' },
    { icon: 'handmade', title: 'Làm thủ công', text: 'Nhiều món là độc bản – chỉ có một chiếc.',
      detail: 'Mỗi món được làm bằng tay từ vật liệu cũ, giữ lại dấu vết riêng của chất liệu. Câu chuyện của từng món đồ được kể lại ngay trên trang sản phẩm.' },
    { icon: 'payment', title: 'Thanh toán linh hoạt', text: 'Trả khi nhận hàng hoặc thanh toán trực tuyến.',
      detail: 'Bạn chọn cách thanh toán thuận tiện nhất ngay khi đặt hàng, không bị ép buộc theo một hình thức duy nhất.' },
    { icon: 'cancel', title: 'Hủy đơn dễ dàng', text: 'Bạn có thể hủy khi đơn chưa được đóng gói.',
      detail: 'Đổi ý là chuyện bình thường: khi đơn chưa được đóng gói, bạn có thể tự hủy ở trang đơn hàng mà không cần giải thích.' },
  ],
  // Dải "Mua hàng tại GOM" ở trang chủ (thanh toán và hủy đơn đã nằm ở commitments nên không lặp lại) (icon: tên trong components/ui/Icon.js). Chỉ ghi điều đã có thật trong hệ thống.
  // action: 'chat' = bấm để mở trợ lý GOM. CẦN CẬP NHẬT khi chốt phí giao hàng, thời gian giao, đổi trả.
  policies: [
    { icon: 'search', title: 'Chọn món ưng ý', text: 'Duyệt theo vật liệu, tìm kiếm, lọc và lưu món yêu thích.' },
    { icon: 'cart', title: 'Giỏ hàng & đặt hàng', text: 'Đăng nhập để thêm vào giỏ và đặt hàng chỉ vài bước.' },
    { icon: 'truck', title: 'Theo dõi đơn hàng', text: 'Xem trạng thái đơn và lịch sử mua hàng ngay trong tài khoản.' },
    { icon: 'chat', title: 'Hỏi trợ lý GOM', text: 'Cần hỏi về sản phẩm, đơn hàng hay chính sách? Bấm để trò chuyện.', action: 'chat' },
  ],
  // Câu hỏi gợi ý ở khu "Câu hỏi thường gặp" trang chủ. Hiện sau các câu FAQ đang bật trong admin (trùng tiêu đề thì bỏ).
  // Chỉ ghi điều đã có thật trong hệ thống; CẦN CẬP NHẬT khi chốt chính sách giao hàng, đổi trả.
  faqDefaults: [
    { title: 'Sản phẩm độc bản là gì?', content: 'Là sản phẩm chỉ có duy nhất một chiếc. Khi đã có người đặt, sản phẩm sẽ không còn mua được.' },
    { title: 'Sản phẩm của GOM làm từ vật liệu gì?', content: 'Từ giấy, thủy tinh, gỗ và nhựa đã qua sử dụng. Vật liệu tái chế của từng món được ghi rõ ở trang sản phẩm.' },
    { title: 'Tôi có thể thanh toán bằng cách nào?', content: 'Bạn có thể trả khi nhận hàng hoặc thanh toán trực tuyến, chọn ngay lúc đặt hàng.' },
    { title: 'Tôi có thể hủy đơn không?', content: 'Được, khi đơn chưa được đóng gói. Bạn vào trang đơn hàng của mình để hủy, không cần giải thích lý do.' },
    { title: 'Làm sao theo dõi đơn hàng của tôi?', content: 'Đăng nhập rồi vào mục đơn hàng trong tài khoản để xem trạng thái và lịch sử mua hàng.' },
    { title: 'Mỗi món có giống hệt hình không?', content: 'Mỗi món làm thủ công từ vật liệu cũ nên có thể hơi khác về màu sắc và vân chất liệu. Đó chính là nét riêng của GOM.' },
  ],
  // Nội dung trang Giới thiệu. Bọc từ cần nhấn trong **hai dấu sao** để in đậm, đổi màu (xem RichText ở pages/about.js).
  //  CẦN CẬP NHẬT theo câu chuyện thật của cửa hàng (hiện chỉ viết điều đã có thật trên website).
  about: {
    // Đoạn dẫn đầu trang.
    mission: 'GOM gom nhặt những vật liệu tưởng như bỏ đi – vải jean cũ, chai nhựa, gỗ pallet – '
      + 'và trao cho chúng **một cuộc đời mới** qua **bàn tay** của những người thợ thủ công.',
    // Câu chuyện thương hiệu: mỗi phần tử là một đoạn.
    story: [
      'Cái tên GOM bắt đầu từ một động từ giản dị: **gom**. Gom những chiếc chai, tờ giấy, mảnh gỗ tưởng đã hết công dụng; '
        + 'gom bằng sự kiên nhẫn của đôi tay; và gom thêm những người cùng tin rằng **đồ cũ** **vẫn có thể đẹp**.',
      'Với GOM, tái chế **không chỉ là giảm rác**. Đó là cách nhìn lại giá trị của một vật: vân gỗ, sắc thủy tinh, nếp giấy – '
        + 'mỗi dấu vết của thời gian trở thành một phần câu chuyện. Vì vậy mỗi món đồ đều có **nét riêng**, và nhiều món chỉ có **đúng một chiếc**.',
      'Mỗi lần chọn mua, bạn đang chọn một cách tiêu dùng **nhẹ nhàng hơn với môi trường**, và một món đồ **đủ đẹp để giữ lâu**.',
    ],
    // Mô tả ngắn từng chất liệu (khóa trùng với MATERIAL_GROUPS).
    materials: {
      giay: 'Giấy kraft, giấy báo, giấy cũ – nhẹ, ấm và còn nguyên **dấu vết thời gian**.',
      'thuy-tinh': 'Chai, lọ thủy tinh được cắt, mài thành **cốc, chân nến** và đồ trang trí.',
      go: 'Gỗ pallet và gỗ dư, giữ nguyên **vân gỗ** và nét mộc của chất liệu.',
      nhua: 'Chai, nắp nhựa được làm sạch và tạo hình thành **những món đồ dùng mới**.',
    },
  },
  // Menu popup (nút ☰). children = mục con hiển thị thụt vào dưới mục cha.
  // key: 'cart' -> hiện thêm số lượng trong giỏ. Giỏ hàng, Yêu thích yêu cầu đăng nhập (trang tự chuyển hướng).
  menu: [
    {
      label: 'Sản phẩm',
      href: '/products.html',
      icon: 'box',
      children: [
        { label: 'Giấy', href: '/materials/giay.html' },
        { label: 'Thủy tinh', href: '/materials/thuy-tinh.html' },
        { label: 'Gỗ', href: '/materials/go.html' },
        { label: 'Nhựa', href: '/materials/nhua.html' },
      ],
    },
    { label: 'Giới thiệu', href: '/about.html', icon: 'info' },
    { label: 'Giỏ hàng', href: '/cart.html', key: 'cart', icon: 'cart' },
    { label: 'Yêu thích', href: '/favorites.html', icon: 'heart' },
  ],
  // Popup tài khoản (nút người dùng), khi đã đăng nhập. Mục "Đăng xuất" luôn nằm cuối.
  accountNav: [
    { label: 'Tài khoản', href: '/account.html', icon: 'user' },
  ],
  adminNav: [
    { label: 'Tổng quan', href: '/admin/', icon: 'dashboard' },
    { label: ADMIN_TABS.products.label, href: ADMIN_TABS.products.tabs[0].href, paths: ADMIN_TABS.products.tabs.map((t) => t.href), icon: 'box' },
    { label: 'Đơn hàng', href: '/admin/orders.html', icon: 'orders' },
    { label: ADMIN_TABS.customers.label, href: ADMIN_TABS.customers.tabs[0].href, paths: ADMIN_TABS.customers.tabs.map((t) => t.href), icon: 'users' },
    { label: 'FAQ & chính sách', href: '/admin/knowledge.html', icon: 'book' },
  ],
});
