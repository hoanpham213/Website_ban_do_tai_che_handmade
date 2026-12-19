import { el } from '../../lib/dom.js';
import { Icon } from '../ui/Icon.js';

/**
 * Thẻ tóm tắt tối màu ở đầu ngăn kéo: nhìn qua là biết đang làm việc với món nào.
 * Có ảnh thì hiện ảnh, không thì hiện icon.
 * @param {{ imageUrl?: string|null, icon?: string, title: string, subtitle?: string, badge?: Node|null, link?: { href: string, label: string }|null }} props
 */
export function SummaryHero({ imageUrl = null, icon, title, subtitle, badge = null, link = null }) {
  const thumb = imageUrl
    ? el('img', { className: 'size-full object-cover', attrs: { src: imageUrl, alt: title, width: 160, height: 160 } })
    : (icon ? Icon({ name: icon, className: 'text-2xl text-cream-200' }) : null);
  return el('div', { className: 'flex items-center gap-4 rounded-2xl bg-brand-700 p-4 text-cream-50 shadow-sm' }, [
    el('div', { className: 'flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-brand-800 ring-1 ring-white/20' }, [thumb]),
    el('div', { className: 'min-w-0 flex-1 space-y-1.5' }, [
      el('p', { className: 'line-clamp-2 text-lg font-semibold leading-6', text: title }),
      subtitle ? el('p', { className: 'text-sm text-cream-200', text: subtitle }) : null,
      el('div', { className: 'flex flex-wrap items-center gap-x-3 gap-y-1' }, [
        badge,
        link ? el('a', { className: 'text-sm text-cream-200 underline underline-offset-2 hover:text-white', text: link.label, attrs: { href: link.href } }) : null,
      ]),
    ]),
  ]);
}
