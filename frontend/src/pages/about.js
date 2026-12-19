import { initPage } from '../app.js';
import { el } from '../lib/dom.js';
import { SITE } from '../config/site.js';
import { MATERIAL_GROUPS } from '../config/constants.js';
import { Icon } from '../components/ui/Icon.js';
import { MATERIAL_COVERS } from '../config/material-photos.js';
import { SectionHeading } from '../components/common/SectionHeading.js';
import { renderLeafPage } from '../components/common/LeafPage.js';
import { SocialLink, activeSocials, telHref } from '../components/common/SocialLink.js';

// Nội dung lấy từ config/site.js để sửa một chỗ là đổi cả trang chủ lẫn trang này.
// Bố cục: Mở đầu → Câu chuyện → Chất liệu → Cam kết → Giao hàng & đổi trả → Liên hệ (chỉ khi có dữ liệu).

/** Chuỗi có **từ nhấn** -> các phần văn bản, từ nhấn được in đậm và đổi sang màu nâu đậm. */
function RichText(text) {
  return text.split('**').map((part, i) => (i % 2 === 1
    ? el('strong', { className: 'font-semibold text-brand-700', text: part })
    : document.createTextNode(part)));
}

const sectionTitle = (text, id) => el('h2', {
  className: 'mb-8 text-center text-3xl font-display font-normal leading-snug text-stone-900 sm:text-4xl',
  text,
  attrs: { id },
});

function MaterialCard([key, group]) {
  return el('a', {
    className: 'group block overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-cream-200 transition duration-300 hover:-translate-y-1 hover:shadow-lg',
    attrs: { href: group.page },
  }, [
    el('div', { className: 'aspect-4/3 overflow-hidden bg-cream-100' }, [
      el('img', {
        className: 'h-full w-full object-cover transition duration-500 group-hover:scale-105',
        attrs: { src: MATERIAL_COVERS[key], alt: '', loading: 'lazy', width: 600, height: 450 },
      }),
    ]),
    el('div', { className: 'p-4' }, [
      el('h3', { className: 'text-xl font-display font-normal text-brand-700', text: group.label }),
      el('p', { className: 'mt-1 text-sm leading-relaxed text-stone-600' }, RichText(SITE.about.materials[key] ?? '')),
    ]),
  ]);
}

function PolicyCard(group) {
  return el('div', { className: 'rounded-2xl bg-white p-6 shadow-sm ring-1 ring-cream-200' }, [
    el('h3', { className: 'flex items-center gap-3 text-xl font-display font-normal text-brand-700' }, [
      Icon({ name: group.icon, className: 'text-base' }),
      el('span', { text: group.title }),
    ]),
    el('ul', { className: 'mt-4 space-y-3 text-sm leading-relaxed text-stone-700' }, group.items.map((text) => el('li', { className: 'flex gap-3' }, [
      el('span', { className: 'mt-2 size-1.5 shrink-0 rounded-full bg-earth-300', attrs: { 'aria-hidden': 'true' } }),
      el('span', {}, RichText(text)),
    ]))),
  ]);
}

/** Một dòng liên hệ trong bảng tối: icon tròn + nhãn nhỏ + nội dung; có href thì cả dòng là liên kết (gọi điện, gửi email). */
function ContactRow({ icon, label, value, href }) {
  const content = [
    el('span', { className: 'flex size-12 shrink-0 items-center justify-center rounded-full bg-cream-50/10 text-earth-300 ring-1 ring-cream-50/15', attrs: { 'aria-hidden': 'true' } }, [
      Icon({ name: icon, className: 'text-base' }),
    ]),
    el('span', { className: 'min-w-0 flex-1' }, [
      el('span', { className: 'block text-xs uppercase tracking-[0.2em] text-cream-200/60', text: label }),
      el('span', { className: 'mt-0.5 block break-words text-lg font-medium text-cream-50', text: value }),
    ]),
    href ? el('span', { className: 'text-earth-300 transition group-hover:translate-x-1 group-hover:text-cream-50', text: '→', attrs: { 'aria-hidden': 'true' } }) : null,
  ];
  const className = 'group flex items-center gap-4 py-5';
  return el('li', {}, [href
    ? el('a', { className: `${className} rounded-lg focus-visible:outline-cream-50`, attrs: { href } }, content)
    : el('div', { className }, content)]);
}

/**
 * Khu liên hệ: một bảng nâu đậm hai cột (lời mời + mạng xã hội | danh sách liên hệ).
 * Chỉ đưa ra thông tin tối thiểu (điện thoại, email, khu vực ở mức quận/thành phố, mạng xã hội);
 * không hiện tên cá nhân hay địa chỉ nhà. Muốn thêm kênh: điền SITE.contact / SITE.social (rỗng = ẩn).
 */
function ContactSection() {
  const { email, phone, address } = SITE.contact;
  const rows = [
    phone ? { icon: 'phone', label: 'Điện thoại', value: phone, href: telHref(phone) } : null,
    email ? { icon: 'mail', label: 'Email', value: email, href: `mailto:${email}` } : null,
    address ? { icon: 'location', label: 'Khu vực', value: address } : null,
  ].filter(Boolean);
  const socials = activeSocials();
  if (rows.length === 0 && socials.length === 0) return null;

  const left = el('div', { className: 'text-center lg:text-left' }, [
    el('p', { className: 'text-xs uppercase tracking-[0.3em] text-earth-300', text: 'Kết nối cùng GOM' }),
    el('h2', { className: 'mt-3 text-4xl font-display font-normal leading-snug text-cream-50 sm:text-5xl', text: 'Liên hệ', attrs: { id: 'about-contact' } }),
    el('p', { className: 'mx-auto mt-4 max-w-sm leading-7 text-cream-200/80 lg:mx-0', text: 'Cần tư vấn về sản phẩm hoặc đơn hàng? Hãy liên hệ với GOM, chúng tôi luôn sẵn lòng lắng nghe.' }),
    socials.length > 0
      ? el('div', { className: 'mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start' }, socials.map((entry) => SocialLink(entry, {
          className: 'flex size-12 items-center justify-center rounded-full border border-cream-50/30 text-cream-50 transition hover:-translate-y-0.5 hover:border-cream-50 hover:bg-cream-50 hover:text-brand-700',
          iconClass: 'text-lg',
        })))
      : null,
  ]);

  return el('section', {
    className: 'relative overflow-hidden rounded-[2rem] bg-brand-700 px-6 py-10 shadow-xl sm:px-12 sm:py-14',
    attrs: { 'aria-labelledby': 'about-contact' },
  }, [
    // Quầng sáng mờ trang trí ở góc
    el('div', { className: 'pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-cream-50/5', attrs: { 'aria-hidden': 'true' } }),
    el('div', { className: 'relative grid items-center gap-10 lg:grid-cols-2 lg:gap-16' }, [
      left,
      rows.length > 0 ? el('ul', { className: 'divide-y divide-cream-50/15 border-y border-cream-50/15' }, rows.map(ContactRow)) : null,
    ]),
  ]);
}

function CommitmentCard(item) {
  return el('li', { className: 'flex gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-cream-200' }, [
    el('span', { className: 'flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700', attrs: { 'aria-hidden': 'true' } }, [
      Icon({ name: item.icon, className: 'text-lg' }),
    ]),
    el('div', {}, [
      el('h3', { className: 'font-semibold text-stone-900', text: item.title }),
      el('p', { className: 'mt-1 text-sm leading-relaxed text-stone-600', text: item.text }),
    ]),
  ]);
}

initPage({
  title: 'Giới thiệu',
  render: (main) => {
    const { mission, story } = SITE.about;
    const { footerHeadline: h } = SITE;

    renderLeafPage(main, { className: 'mx-auto max-w-5xl space-y-16 py-10 sm:space-y-20' }, [
      // 1) Mở đầu
      el('section', { className: 'text-center' }, [
        SectionHeading({ id: 'about-title', title: `Về ${SITE.name}` }),
        el('p', { className: 'text-sm uppercase tracking-[0.25em] text-earth-500', text: SITE.tagline }),
        el('p', { className: 'mx-auto mt-6 max-w-2xl text-lg leading-8 text-stone-700 sm:text-xl sm:leading-9' }, RichText(mission)),
      ]),

      // 2) Câu chuyện thương hiệu
      el('section', { className: 'mx-auto max-w-2xl', attrs: { 'aria-labelledby': 'about-story' } }, [
        sectionTitle('Câu chuyện của GOM', 'about-story'),
        el('div', { className: 'space-y-5 leading-8 text-stone-700' }, story.map((text) => el('p', {}, RichText(text)))),
        el('p', {
          className: 'mt-10 text-center text-2xl font-display font-normal leading-relaxed text-brand-700 sm:text-3xl',
          text: `${h.line1} ${h.line2} ${h.highlight}`,
        }),
      ]),

      // 3) Chất liệu
      el('section', { attrs: { 'aria-labelledby': 'about-materials' } }, [
        sectionTitle('Bốn chất liệu, muôn cách sống lại', 'about-materials'),
        el('div', { className: 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4' }, Object.entries(MATERIAL_GROUPS).map(MaterialCard)),
      ]),

      // 4) Cam kết
      el('section', { attrs: { 'aria-labelledby': 'about-commitments' } }, [
        sectionTitle('Cam kết của GOM', 'about-commitments'),
        el('ul', { className: 'grid grid-cols-1 gap-4 sm:grid-cols-2' }, SITE.commitments.map(CommitmentCard)),
      ]),

      // 5) Giao hàng & đổi trả
      el('section', { attrs: { 'aria-labelledby': 'about-policy' } }, [
        sectionTitle('Giao hàng & đổi trả', 'about-policy'),
        el('div', { className: 'grid grid-cols-1 gap-4 lg:grid-cols-2' }, SITE.shippingReturns.map(PolicyCard)),
      ]),

      // 6) Liên hệ: chỉ hiện khi SITE.contact / SITE.social có dữ liệu
      ContactSection(),
    ]);
  },
});
