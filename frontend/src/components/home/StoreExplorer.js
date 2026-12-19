import { el } from '../../lib/dom.js';
import { MATERIAL_GROUPS } from '../../config/constants.js';
import { SITE } from '../../config/site.js';
import { MATERIAL_COVERS } from '../../config/material-photos.js';
import { SectionHeading } from '../common/SectionHeading.js';

function GroupTile([key, group]) {
  const image = MATERIAL_COVERS[key];
  return el('a', {
    className: 'group relative block aspect-[3/4] overflow-hidden rounded-xl bg-cream-100 '
      + 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600',
    attrs: { href: group.page ?? `/products.html?material=${key}` },
  }, [
    image
      ? el('img', {
          className: 'absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105',
          attrs: { src: image, alt: '', loading: 'lazy', width: 600, height: 800 },
        })
      : null,
    el('div', {
      className: 'pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-black/70 via-black/25 to-transparent',
      attrs: { 'aria-hidden': 'true' },
    }),
    el('div', { className: 'absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4 text-white sm:p-5' }, [
      el('h3', { className: 'text-xl font-bold drop-shadow-sm sm:text-2xl', text: group.label }),
      el('span', {
        className: 'hidden size-9 shrink-0 sm:inline-flex items-center justify-center rounded-full border border-white/70 text-lg '
          + 'transition group-hover:bg-white group-hover:text-stone-900',
        text: '→',
        attrs: { 'aria-hidden': 'true' },
      }),
    ]),
  ]);
}

/** Khu "Khám phá gian hàng": 4 ô vật liệu (Giấy, Thủy tinh, Gỗ, Nhựa) và đoạn giới thiệu ngắn. */
export function StoreExplorer() {
  const id = 'explore-title';
  return el('section', { className: 'mb-16', attrs: { 'aria-labelledby': id } }, [
    SectionHeading({ id, title: 'Khám phá gian hàng' }),
    el('div', { className: 'grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-8' }, Object.entries(MATERIAL_GROUPS).map(GroupTile)),
    SITE.storeIntro
      ? el('p', {
          className: 'mx-auto mt-8 max-w-3xl text-center text-base leading-relaxed text-stone-700 sm:text-lg',
          text: SITE.storeIntro,
        })
      : null,
  ]);
}
