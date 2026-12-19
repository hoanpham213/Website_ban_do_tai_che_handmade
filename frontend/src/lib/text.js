// Chuẩn hóa chữ để tìm kiếm / so khớp không phân biệt hoa thường và dấu tiếng Việt.

/** "Phường Bến Nghé" -> "phuong ben nghe" */
export function foldText(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim();
}
