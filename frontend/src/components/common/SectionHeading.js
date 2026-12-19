import { el } from '../../lib/dom.js';

/** Tiêu đề khu căn giữa + đường kẻ và 3 chấm trang trí. Dùng chung cho trang chủ và các trang nền lá. */
export function SectionHeading({ id, title }) {
  const line = () => el('span', { className: 'h-px w-16 bg-earth-300 sm:w-28 lg:w-36' });
  const dot = () => el('span', { className: 'size-1.5 rounded-full bg-earth-300' });
  return el('div', { className: 'mb-8 text-center' }, [
    el('h2', { className: 'text-3xl font-display font-normal leading-snug text-stone-900 sm:text-4xl lg:text-5xl', text: title, attrs: { id } }),
    el('div', { className: 'mt-4 flex items-center justify-center gap-3', attrs: { 'aria-hidden': 'true' } }, [line(), dot(), dot(), dot(), line()]),
  ]);
}
