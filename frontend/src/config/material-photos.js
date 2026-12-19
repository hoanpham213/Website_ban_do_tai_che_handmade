// Ảnh minh họa các nhóm nguyên vật liệu, dùng ở khu "Câu chuyện của món đồ" trên trang chi tiết sản phẩm.
// aliases (tùy chọn): từ khóa phụ để nhận ra vật liệu thuộc nhóm (ngoài keyword của MATERIAL_GROUPS), ví dụ "kính" cho nhóm thủy tinh.
// Khóa trùng với MATERIAL_GROUPS (config/constants.js). Mỗi nhóm có nhiều ảnh; mỗi sản phẩm chọn một ảnh cố định
// theo id để các sản phẩm khác nhau không giống hệt nhau. Thêm ảnh: bỏ file .webp vào assets/materials/ rồi thêm vào mảng.
import go1 from '../assets/materials/go-1.webp';
import go2 from '../assets/materials/go-2.webp';
import go3 from '../assets/materials/go-3.webp';
import go4 from '../assets/materials/go-4.webp';
import go5 from '../assets/materials/go-5.webp';
import glass1 from '../assets/materials/thuy-tinh-1.webp';
import plastic1 from '../assets/materials/nhua-1.webp';
import plastic2 from '../assets/materials/nhua-2.webp';
import plastic3 from '../assets/materials/nhua-3.webp';
import paper1 from '../assets/materials/giay-1.webp';
import paper2 from '../assets/materials/giay-2.webp';
import paper3 from '../assets/materials/giay-3.webp';

export const MATERIAL_PHOTOS = Object.freeze({
  go: { caption: 'Ván cũ, pallet và gỗ vụn được nhặt lại', photos: [go3, go4, go1, go2, go5] },
  'thuy-tinh': { aliases: ['kính'], caption: 'Những mảnh kính vỡ nhiều màu', photos: [glass1] },
  nhua: { caption: 'Nắp chai, chai lọ và nhựa được nghiền nhỏ', photos: [plastic2, plastic1, plastic3] },
  giay: { caption: 'Giấy báo, bìa carton và giấy cũ', photos: [paper3, paper1, paper2] },
});

// Ảnh đại diện của từng nhóm vật liệu (ô "Khám phá gian hàng" ở trang chủ, thẻ chất liệu ở trang Giới thiệu)
import coverGiay from '../assets/material-giay.webp';
import coverThuyTinh from '../assets/material-thuy-tinh.webp';
import coverGo from '../assets/material-go.webp';
import coverNhua from '../assets/material-nhua.webp';

export const MATERIAL_COVERS = Object.freeze({ giay: coverGiay, 'thuy-tinh': coverThuyTinh, go: coverGo, nhua: coverNhua });
