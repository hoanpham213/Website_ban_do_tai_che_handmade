import { el } from '../../lib/dom.js';
import { SITE } from '../../config/site.js';
import { MATERIAL_GROUPS } from '../../config/constants.js';
import { Icon } from '../ui/Icon.js';
import { SocialLink, activeSocials, telHref } from '../common/SocialLink.js';
import footerImage from '../../assets/footer-bg.webp';

const textLinkClass = 'text-xs text-stone-700 transition hover:text-brand-700 hover:underline';
const pillClass = 'rounded-full px-3 py-1 text-xs font-medium transition hover:-translate-y-0.5 hover:shadow-md';

/**
 * Chân trang đối xứng, cân đối trái - phải và trên - dưới:
 *   ảnh gian hàng (sát mép trái, mờ ở mép phải)  |  khối chữ ở GIỮA  |  cành cây lật gương (sát mép phải, mờ ở mép trái)
 * Khối giữa: khẩu hiệu nhỏ → câu nhấn lớn một dòng → các viên vật liệu + nút tất cả sản phẩm → liên kết nhanh.
 * Dòng cuối: bản quyền + cam kết. Màu: nền kem chuyển dần từ nền trang chủ, chữ nâu, nút nâu đậm.
 */
export function Footer() {
  const { email, phone, address } = SITE.contact;
  const { line1, line2, highlight } = SITE.footerHeadline;

  const photo = el('div', { className: 'mx-auto w-28 lg:absolute lg:inset-y-0 lg:left-0 lg:mx-0 lg:w-40' }, [
    el('img', {
      className: 'footer-photo block aspect-square w-full object-contain',
      attrs: { src: footerImage, alt: 'Gian hàng GOM: đồ tái chế, handmade, giá trị mới', loading: 'lazy', width: 1600, height: 1600 },
    }),
  ]);

  // Cụm lá cân bằng với ảnh bên trái (chỉ màn hình rộng, trang trí)
  const branch = el('div', { className: 'footer-branch hidden lg:absolute lg:inset-y-0 lg:right-0 lg:block lg:w-40', attrs: { 'aria-hidden': 'true' } });

  const headline = el('div', { className: 'text-center' }, [
    el('p', { className: 'flex items-center justify-center gap-2 text-[10px] font-medium uppercase tracking-[0.18em] text-earth-500' }, [
      Icon({ name: 'recycle', className: 'text-sm text-brand-500 motion-safe:animate-spin motion-safe:[animation-duration:12s]' }),
      el('span', { text: SITE.tagline }),
    ]),
    el('p', { className: 'mt-1 text-xl font-bold leading-tight text-brand-700 sm:text-2xl lg:text-3xl' }, [
      `${line1} ${line2} `,
      el('span', { className: 'underline decoration-earth-300 decoration-wavy decoration-2 underline-offset-4', text: highlight }),
    ]),
  ]);

  // Các viên vật liệu + viên đậm "Tất cả sản phẩm"
  const pills = el('div', { className: 'flex flex-wrap items-center justify-center gap-2' }, [
    ...Object.values(MATERIAL_GROUPS).map((group) => el('a', {
      className: `${pillClass} bg-white text-brand-700 ring-1 ring-cream-200 hover:bg-brand-100`,
      text: group.label,
      attrs: { href: group.page },
    })),
    el('a', {
      className: `${pillClass} inline-flex items-center gap-1.5 bg-brand-700 text-white hover:bg-brand-800`,
      attrs: { href: '/products.html' },
    }, [el('span', { text: 'Tất cả sản phẩm' }), el('span', { text: '→', attrs: { 'aria-hidden': 'true' } })]),
  ]);

  // Liên kết nhanh: một hàng chữ nhỏ ngăn bằng dấu chấm
  const quickItems = [...SITE.menu, { label: 'Chính sách mua hàng', href: '/#policy' }];
  const quick = el('nav', { className: 'flex flex-wrap items-center justify-center gap-x-2 gap-y-1', attrs: { 'aria-label': 'Liên kết nhanh' } },
    quickItems.flatMap((item, index) => [
      index > 0 ? el('span', { className: 'text-earth-300', text: '•', attrs: { 'aria-hidden': 'true' } }) : null,
      el('a', { className: textLinkClass, text: item.label, attrs: { href: item.href } }),
    ]).filter(Boolean));

  const contactItems = [
    email ? el('a', { className: textLinkClass, text: email, attrs: { href: `mailto:${email}` } }) : null,
    phone ? el('a', { className: textLinkClass, text: phone, attrs: { href: telHref(phone) } }) : null,
    address ? el('span', { className: 'text-xs text-stone-700', text: address }) : null,
  ].filter(Boolean);

  const socialLinks = activeSocials().map((entry) => SocialLink(entry, {
    className: 'flex size-7 items-center justify-center rounded-full bg-brand-100 text-brand-700 transition hover:bg-brand-700 hover:text-white',
    iconClass: 'text-sm',
  }));

  // Hàng liên hệ chỉ hiện khi có dữ liệu (SITE.contact / SITE.social còn rỗng thì ẩn)
  const contact = contactItems.length > 0 || socialLinks.length > 0
    ? el('div', { className: 'flex flex-wrap items-center justify-center gap-x-4 gap-y-2' }, [...contactItems, ...socialLinks])
    : null;

  const center = el('div', { className: 'mx-auto flex max-w-3xl flex-col items-center gap-2.5 px-4 py-4 lg:min-h-40 lg:justify-center lg:px-0' }, [headline, pills, quick, contact]);

  // Dòng cuối: bản quyền + các cam kết (lấy từ SITE.commitments), căn giữa
  const copyright = el('div', { className: 'border-t border-earth-300/50' }, [
    el('div', { className: 'flex flex-col items-center justify-center gap-x-6 gap-y-1 px-4 py-2 text-xs text-stone-600 lg:flex-row' }, [
      el('p', { text: `© ${new Date().getFullYear()} ${SITE.name}. Giữ toàn quyền.` }),
      el('p', { className: 'text-center text-earth-500', text: SITE.commitments.map((item) => item.title).join('  •  ') }),
    ]),
  ]);

  return el('footer', {
    className: 'relative mt-16 overflow-hidden bg-cream-100',
    attrs: { style: 'background-image: linear-gradient(to bottom, #fef3de, transparent 8rem);' },
  }, [
    el('div', { className: 'relative' }, [photo, branch, el('div', { className: 'lg:px-44' }, [center])]),
    copyright,
  ]);
}
