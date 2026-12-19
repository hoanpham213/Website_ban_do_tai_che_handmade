import { el } from '../../lib/dom.js';
import { SITE } from '../../config/site.js';
import { EVENTS, emit } from '../../lib/events.js';
import { Icon } from '../ui/Icon.js';
import { CommitmentStrip } from './CommitmentStrip.js';
import { SectionHeading } from '../common/SectionHeading.js';

/** Khu "Hỗ trợ" cuối trang chủ: cam kết (SITE.commitments) → hành trình mua hàng (SITE.policies). */
export function SupportSection() {
  return el('section', { className: 'mb-16', attrs: { 'aria-labelledby': 'support-title' } }, [
    SectionHeading({ id: 'support-title', title: 'Vì sao chọn GOM & hỗ trợ' }),
    CommitmentStrip(),
    el('div', { className: 'mt-16' }, [
      SectionHeading({ id: 'policy', title: 'Mua hàng tại GOM' }),
      PurchaseJourney(SITE.policies),
    ]),
  ]);
}

/**
 * Hành trình mua hàng: các bước nối nhau bằng đường nét đứt (nằm ngang từ lg, dọc trên điện thoại).
 * Các bước cùng một kiểu; bước có action: 'chat' bấm được để mở trợ lý GOM.
 */
function PurchaseJourney(steps) {
  const line = el('div', { className: 'pointer-events-none absolute left-[12.5%] right-[12.5%] top-10 hidden border-t-2 border-dashed border-earth-300 lg:block', attrs: { 'aria-hidden': 'true' } });
  return el('ol', { className: 'relative grid grid-cols-1 gap-8 lg:grid-cols-4 lg:gap-6' }, [line, ...steps.map((step, index) => JourneyStep(step, index, index === steps.length - 1))]);
}

function JourneyStep(step, index, isLast) {
  const isChat = step.action === 'chat';
  const circle = el('span', {
    className: `relative z-10 flex size-20 shrink-0 items-center justify-center rounded-full text-2xl shadow-md transition duration-300 group-hover:-translate-y-1 group-hover:shadow-lg bg-cream-50 text-brand-700 ring-4 ring-earth-300`,
  }, [
    Icon({ name: step.icon }),
    el('span', { className: `absolute -right-1 -top-1 flex size-7 items-center justify-center rounded-full text-xs font-bold bg-brand-700 text-white`, text: String(index + 1) }),
  ]);
  const body = el('div', { className: 'min-w-0 lg:mt-5' }, [
    el('h4', { className: 'text-lg font-semibold text-stone-900', text: step.title }),
    el('p', { className: 'mt-1 text-sm leading-relaxed text-stone-600 lg:px-2', text: step.text }),
  ]);
  const className = 'group relative flex items-start gap-5 text-left lg:flex-col lg:items-center lg:gap-0 lg:text-center';
  // Đường nối dọc trên điện thoại, nối vòng tròn này với vòng tròn kế tiếp
  const connector = isLast ? null : el('span', { className: 'absolute left-10 top-20 -bottom-8 w-px border-l-2 border-dashed border-earth-300 lg:hidden', attrs: { 'aria-hidden': 'true' } });
  const children = [connector, circle, body];
  const item = isChat
    ? el('button', { className: `${className} cursor-pointer`, attrs: { type: 'button' }, on: { click: () => emit(EVENTS.OPEN_CHAT) } }, children)
    : el('div', { className }, children);
  return el('li', {}, [item]);
}
