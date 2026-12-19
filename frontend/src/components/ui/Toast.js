import { el } from '../../lib/dom.js';

const TONES = {
  success: 'bg-brand-700 text-white',
  error: 'bg-red-700 text-white',
  info: 'bg-stone-800 text-white',
};

function getContainer() {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = el('div', {
      // popover="manual": đưa khung thông báo lên "lớp trên cùng" của trình duyệt, nếu không các hộp thoại mở bằng showModal()
      // (ngăn kéo sửa sản phẩm, cửa sổ xác nhận...) sẽ che mất thông báo dù z-index cao. Các class m-0/border-0... xóa kiểu mặc định của popover.
      className: 'fixed inset-x-4 bottom-4 top-auto m-0 flex h-auto w-auto max-w-none flex-col items-center gap-2 overflow-visible border-0 bg-transparent p-0 sm:inset-x-auto sm:right-4 sm:items-end',
      attrs: { id: 'toast-container', role: 'status', 'aria-live': 'polite', popover: 'manual' },
    });
    document.body.append(container);
  }
  return container;
}

// Mở lại popover để nó nằm trên hộp thoại vừa mở sau nó (lớp trên cùng xếp theo thứ tự mở)
function bringToFront(container) {
  // Đang mở ngăn kéo thì nâng thông báo lên trên thanh nút ở chân ngăn kéo để không che nút Lưu
  container.style.bottom = document.querySelector('dialog.drawer[open]') ? '5rem' : '';
  try {
    if (container.matches(':popover-open')) container.hidePopover();
    container.showPopover();
  } catch {
    // trình duyệt cũ không có popover: giữ nguyên cách hiển thị cũ
  }
}

/** Thông báo ngắn tự ẩn sau vài giây. */
export function showToast(message, tone = 'info', durationMs = 4000) {
  const toast = el('div', {
    className: `w-full max-w-sm rounded-lg px-4 py-3 text-sm shadow-lg ${TONES[tone] ?? TONES.info}`,
    text: message,
  });
  const container = getContainer();
  container.append(toast);
  bringToFront(container);
  setTimeout(() => toast.remove(), durationMs);
}
