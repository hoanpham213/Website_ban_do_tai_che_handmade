import { initPage } from '../app.js';
import { el, render, getQueryParam, goToLogin } from '../lib/dom.js';
import { getProductBySlug, getAvailable } from '../services/products.js';
import { addToCart } from '../services/cart.js';
import { EmptyState } from '../components/common/States.js';
import { Breadcrumb } from '../components/common/Breadcrumb.js';
import { PriceDisplay } from '../components/common/Display.js';
import { ButtonLink, runAction } from '../components/ui/Button.js';
import { renderLeafPage } from '../components/common/LeafPage.js';
import { FavoriteButton } from '../components/product/FavoriteButton.js';
import { ProductLineTags } from '../components/product/ProductCard.js';
import { ImageGallery } from '../components/product/ImageGallery.js';
import { ProductAttributes } from '../components/product/ProductAttributes.js';
import { ReviewSection } from '../components/product/ReviewSection.js';
import { RelatedProducts } from '../components/product/RelatedProducts.js';
import { MATERIAL_GROUPS } from '../config/constants.js';
import { MATERIAL_PHOTOS } from '../config/material-photos.js';
import { SectionHeading } from '../components/common/SectionHeading.js';

/** Nhãn tình trạng hàng cạnh giá. */
function stockBadge(product, available) {
  if (available <= 0) {
    return { className: 'bg-stone-100 text-stone-600', text: product.sale_type === 'UNIQUE' ? 'Độc bản – đã có người đặt' : 'Hết hàng' };
  }
  return product.sale_type === 'UNIQUE'
    ? { className: 'bg-cream-100 text-earth-700', text: 'Độc bản – chỉ có 1 chiếc' }
    : { className: 'bg-brand-100 text-brand-800', text: `Còn ${available} sản phẩm` };
}

/** Gom vật liệu của sản phẩm theo nhóm (Gỗ, Thủy tinh, Giấy, Nhựa) bằng cách so tên với MATERIAL_GROUPS. */
function groupMaterials(productMaterials) {
  const groups = new Map();
  const others = [];
  for (const item of productMaterials) {
    const name = item.materials.name;
    const key = Object.keys(MATERIAL_GROUPS).find((k) => [MATERIAL_GROUPS[k].keyword, ...(MATERIAL_PHOTOS[k]?.aliases ?? [])]
      .some((word) => name.toLowerCase().includes(word)));
    if (!key || !MATERIAL_PHOTOS[key]) { others.push(item); continue; }
    const group = groups.get(key) ?? { key, weight: 0, names: [] };
    group.weight += item.weight_grams;
    group.names.push(name);
    groups.set(key, group);
  }
  return { groups: [...groups.values()].sort((x, y) => y.weight - x.weight), others };
}

/** Một ảnh vật liệu (gỗ, kính, nhựa, giấy) kèm chú thích nhỏ. Mỗi sản phẩm chọn một ảnh cố định trong nhóm. */
function MaterialPhoto({ group, productId }) {
  const meta = MATERIAL_PHOTOS[group.key];
  const photo = meta.photos[productId % meta.photos.length];
  return el('figure', {}, [
    el('div', { className: 'aspect-4/3 overflow-hidden rounded-2xl bg-cream-100 shadow-sm' }, [
      el('img', { className: 'h-full w-full object-cover', attrs: { src: photo, alt: `${MATERIAL_GROUPS[group.key].label} tái chế`, loading: 'lazy', width: 800, height: 600 } }),
    ]),
    el('figcaption', { className: 'mt-2 text-center text-sm text-stone-600', text: `${MATERIAL_GROUPS[group.key].label} – ${group.names.join(', ')}` }),
  ]);
}

/**
 * Khu "Câu chuyện của món đồ": ảnh vật liệu bên trái, lời kể (origin_story) bên phải; đoạn đầu là câu mở đầu.
 * Phần nào không có dữ liệu thì ẩn; không có phần nào thì ẩn cả khu.
 */
function StorySection({ product }) {
  const { groups, others } = groupMaterials(product.product_materials);
  const paragraphs = (product.origin_story ?? '').split('\n').map((p) => p.trim()).filter(Boolean);
  if (paragraphs.length === 0 && groups.length === 0 && others.length === 0) return null;

  const photos = groups.length > 0 || others.length > 0
    ? el('div', { className: 'space-y-3' }, [
        groups.length > 0
          ? el('div', { className: groups.length > 1 ? 'grid grid-cols-2 gap-3' : '' },
              groups.map((group) => MaterialPhoto({ group, productId: product.id })))
          : null,
        others.length > 0
          ? el('p', { className: 'text-center text-sm text-stone-600', text: `${groups.length > 0 ? 'Ngoài ra: ' : 'Làm từ '}${others.map((m) => m.materials.name).join(', ')}.` })
          : null,
      ])
    : null;

  const story = paragraphs.length > 0
    ? el('div', { className: 'space-y-4 text-base leading-8 text-stone-700 sm:text-lg sm:leading-9' }, [
        ...paragraphs.map((p, i) => el('p', { className: i === 0 ? 'font-display text-2xl leading-10 text-stone-900 sm:text-3xl sm:leading-[3rem]' : '', text: p })),
      ])
    : null;

  return el('section', { className: 'mt-16', attrs: { 'aria-labelledby': 'story-title' } }, [
    SectionHeading({ id: 'story-title', title: 'Câu chuyện của món đồ' }),
    el('div', { className: `mx-auto grid max-w-5xl items-center gap-8 ${photos && story ? 'md:grid-cols-2 md:gap-12' : 'max-w-3xl'}` }, [photos, story]),
  ]);
}

function buildBreadcrumb(product) {
  const category = product.categories;
  return Breadcrumb({
    items: [
      { label: 'Trang chủ', href: '/' },
      { label: 'Sản phẩm', href: '/products.html' },
      ...(category ? [{ label: category.name, href: `/products.html?category=${category.id}` }] : []),
      { label: product.name },
    ],
  });
}

initPage({
  title: 'Chi tiết sản phẩm',
  render: async (main, { profile }) => {
    const slug = getQueryParam('slug');
    const product = slug ? await getProductBySlug(slug) : null;
    if (!product) {
      render(main, EmptyState({
        title: 'Không tìm thấy sản phẩm',
        action: ButtonLink({ label: 'Về trang sản phẩm', href: '/products.html', variant: 'secondary' }),
      }));
      return;
    }
    document.title = `${product.name} – GOM`;

    const images = [...product.product_images].sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order);
    const available = getAvailable(product);

    const addButton = el('button', {
      className: 'inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-brand-700 px-6 text-base font-medium text-white '
        + 'transition-colors hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-60',
      text: available > 0 ? 'Thêm vào giỏ' : 'Hết hàng',
      attrs: { type: 'button', disabled: available <= 0 },
    });
    addButton.addEventListener('click', () => (profile
      ? runAction(addButton, () => addToCart(product.id, 1), { success: 'Đã thêm vào giỏ hàng' })
      : goToLogin()));

    const category = product.categories;
    const stock = stockBadge(product, available);

    renderLeafPage(main, { className: 'mx-auto max-w-6xl py-6 sm:py-8' }, [
      buildBreadcrumb(product),
      el('article', { className: 'mt-4 grid grid-cols-1 gap-6 md:grid-cols-2 md:items-start lg:gap-10' }, [
        ImageGallery({ images, alt: product.name }),
        el('div', { className: 'space-y-5 md:py-2' }, [
          el('div', { className: 'flex flex-wrap items-center gap-x-3 gap-y-2' }, [
            category
              ? el('a', {
                className: 'text-sm font-medium uppercase tracking-wide text-earth-700 hover:text-brand-700',
                text: category.name,
                attrs: { href: `/products.html?category=${category.id}` },
              })
              : null,
            ProductLineTags({ product }),
          ]),
          el('h1', { className: 'break-words text-3xl font-display font-normal leading-snug text-stone-900 sm:text-4xl', text: product.name }),
          el('div', { className: 'flex flex-wrap items-center gap-3' }, [
            PriceDisplay({ amount: product.price, className: 'text-3xl' }),
            el('span', { className: `rounded-full px-3 py-1 text-sm font-medium ${stock.className}`, text: stock.text }),
          ]),
          product.description ? el('p', { className: 'whitespace-pre-line leading-7 text-stone-700', text: product.description }) : null,
          el('div', { className: 'flex flex-col gap-3 sm:flex-row' }, [
            addButton,
            FavoriteButton({ productId: product.id, profile }),
          ]),
          ProductAttributes({ values: product.product_attribute_values }),
        ]),
      ]),
      StorySection({ product }),
      el('div', { className: 'mt-16' }, [ReviewSection({ productId: product.id })]),
      el('div', { className: 'mt-16' }, [RelatedProducts({ product })]),
    ]);
  },
});
