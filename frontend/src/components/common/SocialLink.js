import { el } from '../../lib/dom.js';
import { SITE } from '../../config/site.js';
import { Icon } from '../ui/Icon.js';

const SOCIAL_LABELS = { facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', website: 'Website' };

/** Các mạng xã hội đã điền link trong SITE.social (link rỗng = ẩn): [[key, url], ...] */
export const activeSocials = () => Object.entries(SITE.social ?? {}).filter(([, url]) => url);

/** Liên kết gọi điện từ số điện thoại hiển thị (bỏ dấu cách, dấu chấm...). */
export const telHref = (phone) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/**
 * Nút tròn mạng xã hội, mở tab mới. Link '#' là link giữ chỗ: bấm không làm gì.
 * @param {[string, string]} entry  [key, url]
 * @param {{ className: string, iconClass: string }} style
 */
export function SocialLink([key, url], { className, iconClass }) {
  const placeholder = url === '#';
  return el('a', {
    className,
    attrs: { href: url, target: placeholder ? null : '_blank', rel: placeholder ? null : 'noopener noreferrer', 'aria-label': SOCIAL_LABELS[key] ?? key },
    on: placeholder ? { click: (event) => event.preventDefault() } : {},
  }, [Icon({ name: key, className: iconClass })]);
}
