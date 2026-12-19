import { el } from '../../lib/dom.js';
import { Icon } from './Icon.js';

/**
 * Ô tìm kiếm bo tròn có kính lúp bên trái (thanh lọc trang Sản phẩm và các trang quản trị).
 * @param {{ placeholder: string, ariaLabel: string, value?: string, name?: string, onInput?: Function }} props
 * @returns {{ element: HTMLElement, input: HTMLInputElement }}
 */
export function SearchInput({ placeholder, ariaLabel, value = '', name, onInput }) {
  const input = el('input', {
    className: 'min-h-12 w-full rounded-full border-0 bg-white pl-11 pr-4 text-base text-stone-800 ring-1 ring-cream-200 focus-visible:ring-2 focus-visible:ring-brand-600',
    attrs: { type: 'search', name, value, placeholder, 'aria-label': ariaLabel, maxlength: 100 },
    on: onInput ? { input: onInput } : undefined,
  });
  const element = el('div', { className: 'relative' }, [
    Icon({ name: 'search', className: 'pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-stone-500' }),
    input,
  ]);
  return { element, input };
}
