import { initPage } from '../app.js';
import { el, render } from '../lib/dom.js';
import { getBestSellingProducts } from '../services/products.js';
import { HeroBanner } from '../components/home/HeroBanner.js';
import { FeaturedShowcase } from '../components/home/FeaturedShowcase.js';
import { SupportSection } from '../components/home/SupportSection.js';
import { StoreExplorer } from '../components/home/StoreExplorer.js';

// Thứ tự: Banner → Khám phá gian hàng (4 vật liệu + giới thiệu) → Bán chạy → Hỗ trợ.
initPage({
  title: 'Trang chủ',
  fullWidth: true,
  render: (main) => {
    // Bán chạy theo doanh số thật (hàm get_best_selling_products, migration 0008).
    // Khi chưa có đơn nào, thứ tự giống "mới nhất".
    const bestSellers = FeaturedShowcase({
      id: 'best-sellers-title',
      title: 'Sản phẩm bán chạy',
      emptyMessage: 'Cửa hàng đang chuẩn bị những món đồ đầu tiên.',
      loadItems: () => getBestSellingProducts(5),
    });

    render(main,
      HeroBanner(),
      el('div', { className: 'page-bg' }, [
        el('div', { className: 'page-container pb-2 pt-8' }, [StoreExplorer(), bestSellers, SupportSection()]),
      ]),
    );
  },
});
