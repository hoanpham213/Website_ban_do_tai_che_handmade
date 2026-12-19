import { el, render } from '../../lib/dom.js';
import { SectionHeading } from './SectionHeading.js';

/**
 * Bố cục "trang nền lá" dùng chung (Giỏ hàng, Yêu thích, Thanh toán, Tài khoản, Giới thiệu...):
 * main rộng hết màn hình để nền kem và dải lá trang trí (.leaf-page trong main.css) chạy hết hai bên,
 * nội dung nằm giữa trong .page-container, có tiêu đề căn giữa (SectionHeading) nếu truyền title.
 * @param {HTMLElement} main  phần <main> mà initPage truyền vào render()
 * @param {{ id?: string, title?: string, className?: string }} options
 *   className: bề rộng / khoảng cách của khung nội dung, mặc định 'mx-auto max-w-5xl py-10'
 * @param {Array<Node|null>} children
 */
export function renderLeafPage(main, { id, title, className = 'mx-auto max-w-5xl py-10' } = {}, children = []) {
  main.className = 'leaf-page flex-1';
  render(main, el('div', { className: `page-container ${className}` }, [
    title ? SectionHeading({ id, title }) : null,
    ...children,
  ]));
}
