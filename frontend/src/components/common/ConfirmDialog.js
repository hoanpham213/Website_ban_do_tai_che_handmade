import { el } from '../../lib/dom.js';
import { openModal } from '../ui/Modal.js';
import { Button } from '../ui/Button.js';
import { FormField } from '../ui/FormField.js';

/**
 * Hỏi xác nhận trước thao tác quan trọng. Trả về Promise<boolean>.
 * Đang mở ngăn kéo thì hộp hỏi nằm gọn bên trong ngăn kéo; ngược lại là hộp thoại giữa màn hình.
 * @param {{ title: string, message: string, confirmLabel?: string, danger?: boolean }} props
 */
export function confirmDialog({ title, message, confirmLabel = 'Xác nhận', danger = false }) {
  return ask({ title, message, confirmLabel, danger });
}

/**
 * Hỏi một đoạn chữ (ví dụ lý do hủy đơn). Trả về Promise<string|null>:
 * chuỗi đã cắt khoảng trắng (có thể rỗng) khi bấm nút xác nhận, null khi hủy.
 * @param {{ title: string, message: string, label: string, confirmLabel?: string, maxLength?: number, danger?: boolean }} props
 */
export function askText({ title, message, label, confirmLabel = 'Xác nhận', maxLength = 255, danger = false }) {
  return ask({ title, message, confirmLabel, danger, field: { label, maxLength } });
}

function ask(options) {
  const drawer = document.querySelector('dialog.drawer[open]');
  return drawer ? askInside(drawer, options) : askModal(options);
}

// Ô nhập chữ (nếu có) và hàm đọc kết quả: không có ô nhập thì kết quả là true / false
function buildAnswer(field) {
  if (!field) return { input: null, read: (ok) => ok };
  const input = FormField({ name: 'ask-text', label: field.label, multiline: true, maxLength: field.maxLength });
  const textarea = input.querySelector('textarea');
  textarea.rows = 3;
  textarea.classList.replace('min-h-24', 'min-h-16');
  return { input, read: (ok) => (ok ? textarea.value.trim() : null), focus: () => textarea.focus() };
}

function askModal({ title, message, confirmLabel, danger, field }) {
  return new Promise((resolve) => {
    const answerBox = buildAnswer(field);
    let answered = false;
    const answer = (ok) => {
      answered = true;
      resolve(answerBox.read(ok));
      modal.close();
    };
    const modal = openModal({
      title,
      content: el('div', { className: 'space-y-3' }, [el('p', { className: 'text-sm text-stone-600', text: message }), answerBox.input]),
      actions: [
        Button({ label: 'Hủy', variant: 'ghost', onClick: () => answer(false) }),
        Button({ label: confirmLabel, variant: danger ? 'danger' : 'primary', onClick: () => answer(true) }),
      ],
      onClose: () => { if (!answered) resolve(answerBox.read(false)); },
    });
  });
}

/** Lớp phủ nằm trong khung ngăn kéo (không dùng thêm <dialog> vì nó luôn bung ra toàn màn hình). */
function askInside(drawer, { title, message, confirmLabel, danger, field }) {
  return new Promise((resolve) => {
    const answerBox = buildAnswer(field);
    const answer = (ok) => {
      overlay.remove();
      resolve(answerBox.read(ok));
    };
    const cancelButton = Button({ label: 'Hủy', variant: 'ghost', onClick: () => answer(false) });
    const overlay = el('div', {
      className: 'absolute inset-0 z-10 flex items-center justify-center bg-black/40 p-5',
      attrs: { role: 'alertdialog', 'aria-modal': 'true', 'aria-label': title },
    }, [
      el('div', { className: 'w-full max-w-sm space-y-4 rounded-xl bg-cream-50 p-5 shadow-xl' }, [
        el('h2', { className: 'text-lg font-semibold text-stone-900', text: title }),
        el('p', { className: 'text-sm text-stone-600', text: message }),
        answerBox.input,
        el('div', { className: 'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end' }, [
          cancelButton,
          Button({ label: confirmLabel, variant: danger ? 'danger' : 'primary', onClick: () => answer(true) }),
        ]),
      ]),
    ]);
    // Esc chỉ đóng hộp hỏi, không đóng cả ngăn kéo
    overlay.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      answer(false);
    });
    drawer.append(overlay);
    (answerBox.focus ?? (() => cancelButton.focus()))();
  });
}
