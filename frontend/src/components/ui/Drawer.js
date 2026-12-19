import { el } from '../../lib/dom.js';
import { Icon } from './Icon.js';

/**
 * Ngăn kéo trượt từ bên phải, dùng chung cho các form sửa / thêm trong trang quản trị.
 * Dựa trên thẻ <dialog> gốc (có sẵn bẫy focus, phím Esc). Bấm nền tối hoặc nút đóng để đóng.
 * @param {{ title: string, content: Node, footer?: Node|null, onClose?: Function }} props
 * @returns {{ dialog: HTMLDialogElement, close: Function, setTitle: (text: string) => void,
 *             setContent: (node: Node) => void, setFooter: (node: Node|null) => void }}
 */
export function openDrawer({ title, content, footer = null, onClose }) {
  const titleEl = el('h2', { className: 'min-w-0 flex-1 truncate text-xl font-semibold text-stone-900', text: title, attrs: { id: 'drawer-title' } });
  const closeButton = el('button', {
    className: 'flex size-10 shrink-0 items-center justify-center rounded-full text-stone-700 transition-colors hover:bg-cream-100',
    attrs: { type: 'button', 'aria-label': 'Đóng' },
  }, [Icon({ name: 'close', className: 'text-lg' })]);

  const body = el('div', { className: 'min-h-0 flex-1 overflow-y-auto px-5 py-5' });
  const footerBox = el('div', { className: 'border-t border-earth-300/40 bg-cream-100/70 px-5 py-3' });
  const setContent = (node) => body.replaceChildren(node);
  const setFooter = (node) => {
    footerBox.replaceChildren(...(node ? [node] : []));
    footerBox.hidden = !node;
  };
  setContent(content);
  setFooter(footer);

  const dialog = el('dialog', {
    className: 'drawer fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-xl overflow-hidden bg-cream-50 p-0 text-stone-800 shadow-2xl '
      + '[&_:is(input,select,textarea)]:bg-cream-50 [&_.bg-white:not(:has(:checked)):not(:hover)]:bg-transparent', // không để nền trắng trong ngăn kéo
    attrs: { 'aria-labelledby': 'drawer-title' },
  }, [
    el('div', { className: 'flex h-full flex-col' }, [
      el('header', { className: 'flex items-center gap-3 border-b border-earth-300/40 bg-cream-100/70 px-5 py-3' }, [titleEl, closeButton]),
      body,
      footerBox,
    ]),
  ]);

  let closing = false;
  function close() {
    if (closing) return;
    closing = true;
    dialog.classList.add('drawer-out'); // chạy hiệu ứng trượt ra rồi mới đóng thật
    setTimeout(() => dialog.close(), 200);
  }

  closeButton.addEventListener('click', close);
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); close(); }); // phím Esc
  dialog.addEventListener('click', (event) => { if (event.target === dialog) close(); }); // bấm nền tối
  dialog.addEventListener('close', () => {
    dialog.remove();
    document.body.classList.remove('overflow-hidden');
    onClose?.();
  });

  document.body.append(dialog);
  document.body.classList.add('overflow-hidden');
  dialog.showModal();
  return { dialog, close, setContent, setFooter, setTitle: (text) => { titleEl.textContent = text; } };
}

/**
 * Chân ngăn kéo của form: nút xóa (nếu có) bên trái, nút lưu bên phải.
 * Nút lưu nằm ngoài <form> nên bấm vào thì gửi form (form.requestSubmit) để dùng chung kiểm tra dữ liệu.
 */
export function FormFooter(form, submit, remove = null) {
  submit.addEventListener('click', (event) => { event.preventDefault(); form.requestSubmit(); });
  return el('div', { className: 'flex items-center justify-between gap-3' }, [remove ?? el('span'), submit]);
}
