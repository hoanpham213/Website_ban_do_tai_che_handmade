// Danh sách tỉnh / thành phố và phường / xã (đơn vị hành chính 2 cấp từ 07/2025).
// Nguồn: Vietnam Provinces Open API (dữ liệu công khai, không cần khóa). Chỉ đọc, không gửi dữ liệu người dùng đi.
// Lỗi mạng -> ném lỗi để form địa chỉ chuyển sang ô nhập tay, không chặn việc đặt hàng.
import { LOCATION_API_URL } from '../config/constants.js';
import { foldText } from '../lib/text.js';

const TIMEOUT_MS = 8000;
const cache = new Map(); // chỉ lưu kết quả thành công, trong bộ nhớ của trang

async function getJson(path) {
  if (cache.has(path)) return cache.get(path);
  const response = await fetch(`${LOCATION_API_URL}${path}`, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error('LOCATION_API_FAILED');
  const data = await response.json();
  cache.set(path, data);
  return data;
}

// Bỏ tiền tố loại đơn vị để so khớp địa chỉ cũ gõ tay ("Hà Nội" khớp "Thành phố Hà Nội")
const PREFIX = /^(thanh pho|tinh|phuong|xa|dac khu|thi tran|tp\.?)\s+/;
const stripPrefix = (folded) => folded.replace(PREFIX, '');

function toUnits(list) {
  if (!Array.isArray(list)) throw new Error('LOCATION_API_FAILED');
  const units = list
    .map((item) => ({ code: Number(item?.code), name: typeof item?.name === 'string' ? item.name.trim() : '' }))
    .filter((unit) => Number.isInteger(unit.code) && unit.name);
  if (units.length === 0) throw new Error('LOCATION_API_FAILED'); // dữ liệu rỗng / sai dạng: coi như lỗi để form dùng ô nhập tay
  return units.sort((a, b) => stripPrefix(foldText(a.name)).localeCompare(stripPrefix(foldText(b.name)), 'vi', { numeric: true }));
}

/** @returns {Promise<{ code: number, name: string }[]>} */
export async function listProvinces() {
  return toUnits(await getJson('/p/'));
}

/** @returns {Promise<{ code: number, name: string }[]>} phường / xã của một tỉnh */
export async function listWards(provinceCode) {
  const code = Number(provinceCode);
  if (!Number.isInteger(code)) throw new Error('LOCATION_API_FAILED');
  const data = await getJson(`/p/${code}?depth=2`);
  return toUnits(data?.wards);
}

/**
 * Tìm đơn vị khớp với chữ đã lưu (địa chỉ cũ nhập tay). Khớp đúng tên trước,
 * rồi khớp sau khi bỏ tiền tố nếu chỉ có đúng một đơn vị phù hợp; không chắc thì trả null.
 */
export function findUnit(units, text) {
  const wanted = foldText(text);
  if (!wanted) return null;
  const exact = units.find((unit) => foldText(unit.name) === wanted);
  if (exact) return exact;
  const loose = units.filter((unit) => stripPrefix(foldText(unit.name)) === stripPrefix(wanted));
  return loose.length === 1 ? loose[0] : null;
}
