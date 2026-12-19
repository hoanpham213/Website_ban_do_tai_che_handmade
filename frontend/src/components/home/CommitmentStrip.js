import { el } from '../../lib/dom.js';
import { SITE } from '../../config/site.js';
import { Icon } from '../ui/Icon.js';
import recycleImage from '../../assets/commit-recycle.webp';
import handmadeImage from '../../assets/commit-handmade.webp';
import paymentImage from '../../assets/commit-payment.webp';
import undoImage from '../../assets/commit-undo.webp';

// Ảnh không gian GOM cho từng cam kết (khóa trùng với `icon` trong SITE.commitments).
// Muốn đổi ảnh: thay file trong src/assets (giữ nguyên tên) hoặc đổi import ở đây.
const COMMITMENT_IMAGES = {
  recycle: recycleImage,
  handmade: handmadeImage,
  payment: paymentImage,
  cancel: undoImage,
};

const AUTOPLAY_MS = 6500;

const IMAGE_ACTIVE = 'absolute inset-0 h-full w-full scale-105 object-cover opacity-100 transition-all duration-[1600ms] ease-out';
const IMAGE_IDLE = 'absolute inset-0 h-full w-full scale-100 object-cover opacity-0 transition-all duration-[1600ms] ease-out';
const ROW_BASE = 'group flex w-full items-start gap-4 border-l-2 py-4 pl-5 pr-4 text-left transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-earth-300 ';
const ROW_ACTIVE = `${ROW_BASE}border-earth-300 bg-white/5`;
const ROW_IDLE = `${ROW_BASE}border-transparent hover:bg-white/5`;

/**
 * Khu cam kết dạng "tạp chí": bên trái là ảnh không gian GOM (đổi ảnh mượt, phóng nhẹ), bên phải là bảng nâu đậm
 * liệt kê 4 cam kết đánh số 01-04. Mỗi cam kết có câu ngắn (item.text) luôn hiện và đoạn giải thích dài hơn
 * (item.detail) mở ra khi được chọn. Rê chuột / chạm / bàn phím vào một cam kết thì ảnh đổi theo; tự chạy lần lượt
 * mỗi vài giây (dừng khi rê chuột vào khu, và không chạy nếu người dùng bật giảm chuyển động).
 */
export function CommitmentStrip() {
  const items = SITE.commitments;
  let active = 0;
  let timer = null;

  const images = items.map((item) => {
    const src = COMMITMENT_IMAGES[item.icon];
    return src ? el('img', { className: IMAGE_IDLE, attrs: { src, alt: '', loading: 'lazy', width: 800, height: 600 } }) : null;
  });

  const caption = el('div', { className: 'absolute bottom-5 left-5 right-5 flex items-center gap-3 text-white' }, []);

  const rows = items.map((item, index) => {
    const description = el('div', { className: 'grid grid-rows-[0fr] transition-[grid-template-rows] duration-500' }, [
      el('p', { className: 'overflow-hidden text-sm leading-relaxed text-cream-200/80', text: item.detail ?? '' }),
    ]);
    const number = el('span', { className: 'w-11 shrink-0 text-3xl font-light leading-none text-earth-300/60 transition-colors', text: String(index + 1).padStart(2, '0') });
    const row = el('button', {
      className: ROW_IDLE,
      attrs: { type: 'button', 'aria-pressed': 'false' },
      on: { click: () => select(index), mouseenter: () => select(index), focus: () => select(index) },
    }, [
      number,
      el('div', { className: 'min-w-0 flex-1' }, [
        el('h3', { className: 'text-lg font-semibold leading-tight text-cream-100', text: item.title }),
        el('p', { className: 'mt-1 text-sm text-cream-200', text: item.text }),
        el('div', { className: 'pt-2' }, [description]),
      ]),
      el('span', { className: 'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full border border-white/20 text-earth-300' }, [Icon({ name: item.icon, className: 'text-sm' })]),
    ]);
    return { row, number, description };
  });

  function select(index) {
    active = index;
    images.forEach((img, i) => { if (img) img.className = i === index ? IMAGE_ACTIVE : IMAGE_IDLE; });
    rows.forEach(({ row, number, description }, i) => {
      const on = i === index;
      row.className = on ? ROW_ACTIVE : ROW_IDLE;
      row.setAttribute('aria-pressed', String(on));
      number.className = `w-11 shrink-0 text-3xl font-light leading-none transition-colors ${on ? 'text-earth-300' : 'text-earth-300/60'}`;
      description.className = `grid transition-[grid-template-rows] duration-500 ${on ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`;
    });
    const item = items[index];
    caption.replaceChildren(
      el('span', { className: 'flex size-10 shrink-0 items-center justify-center rounded-full bg-white/90 text-brand-700 shadow-md' }, [Icon({ name: item.icon })]),
      el('div', { className: 'min-w-0' }, [
        el('p', { className: 'text-base font-semibold drop-shadow', text: item.title }),
        el('p', { className: 'text-xs text-white/85 drop-shadow', text: item.text }),
      ]),
    );
  }

  const photo = el('div', { className: 'relative aspect-[16/10] overflow-hidden bg-stone-900 lg:aspect-auto lg:min-h-[30rem]' }, [
    ...images,
    el('div', { className: 'pointer-events-none absolute inset-0 bg-linear-to-t from-black/65 via-transparent to-transparent', attrs: { 'aria-hidden': 'true' } }),
    el('div', { className: 'pointer-events-none absolute inset-3 rounded-xl ring-1 ring-white/25', attrs: { 'aria-hidden': 'true' } }),
    caption,
  ]);

  const panel = el('div', { className: 'flex flex-col justify-center bg-linear-to-br from-brand-800 to-stone-950 px-2 py-6 sm:px-6 lg:px-8 lg:py-10' }, [
    el('p', { className: 'px-5 text-xs font-semibold uppercase tracking-[0.3em] text-earth-300', text: 'Cam kết của GOM' }),
    el('p', { className: 'mb-5 mt-3 px-5 text-sm leading-relaxed text-cream-200/80', text: SITE.tagline ?? '' }),
    el('div', { className: 'divide-y divide-white/10 border-y border-white/10' }, rows.map(({ row }) => row)),
  ]);

  const section = el('div', {
    className: 'grid overflow-hidden rounded-3xl shadow-xl ring-1 ring-black/5 lg:grid-cols-[1.1fr_1fr]',
    on: {
      mouseenter: () => { clearInterval(timer); timer = null; },
      mouseleave: () => startAutoplay(),
    },
  }, [photo, panel]);

  function startAutoplay() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || items.length < 2) return;
    clearInterval(timer);
    timer = setInterval(() => {
      if (!section.isConnected) { clearInterval(timer); return; }
      select((active + 1) % items.length);
    }, AUTOPLAY_MS);
  }

  select(0);
  startAutoplay();
  return section;
}
