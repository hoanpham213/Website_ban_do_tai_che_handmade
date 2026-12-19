import { el } from '../../lib/dom.js';
import { listProvinces, listWards, findUnit } from '../../services/locations.js';
import { FormField, FieldLabel, FieldError } from '../ui/FormField.js';
import { Dropdown } from '../ui/Dropdown.js';

const NAME_MAX_LENGTH = 100; // khớp CHECK của addresses.province / addresses.ward

/** Ô chọn có nhãn, gợi ý và chỗ hiện lỗi (cùng cấu trúc với FormField để setFieldError dùng được). */
function SelectField({ name, label, control, hint }) {
  return el('div', { className: 'space-y-1', attrs: { 'data-field': name } }, [
    FieldLabel({ id: `field-${name}`, label, required: true }), control, hint, FieldError(name),
  ]);
}

/** Ô chọn có thanh tìm kiếm (danh sách tỉnh / phường dài). */
const SearchSelect = (props) => Dropdown({ ...props, variant: 'field', searchable: true });

/**
 * Hai ô Tỉnh / Thành phố và Phường / Xã của form địa chỉ.
 * Chọn từ danh sách (phường / xã hiện sau khi chọn tỉnh, có ô tìm kiếm). Địa chỉ cũ gõ tay được ghép với danh sách nếu khớp,
 * không khớp thì hỏi chọn lại. Không tải được danh sách thì chuyển sang ô nhập tay để vẫn đặt hàng được.
 * Phần tử trả về dùng `display: contents` nên hai ô nằm thẳng trong lưới của form.
 * @param {{ initial?: { province?: string, ward?: string } }} props
 * @returns {{ element: HTMLElement, read: () => { province: string, ward: string }, isSelectMode: () => boolean }}
 */
export function LocationFields({ initial = {} }) {
  const savedProvince = initial.province ?? '';
  const savedWard = initial.ward ?? '';
  const element = el('div', { className: 'contents' });

  let selectMode = true;
  let provinces = [];
  let wards = [];
  let loadToken = 0; // bỏ kết quả của lần tải cũ khi người dùng đổi tỉnh nhanh

  const provinceSelect = SearchSelect({ id: 'field-province', ariaLabel: 'Tỉnh / Thành phố', placeholder: 'Đang tải...', searchPlaceholder: 'Tìm tỉnh / thành phố...', disabled: true });
  const wardSelect = SearchSelect({ id: 'field-ward', ariaLabel: 'Phường / Xã', placeholder: 'Chọn tỉnh trước', searchPlaceholder: 'Tìm phường / xã...', disabled: true });
  const provinceHint = el('p', { className: 'text-xs text-stone-500 empty:hidden' });
  const wardHint = el('p', { className: 'text-xs text-stone-500 empty:hidden' });

  element.replaceChildren(
    SelectField({ name: 'province', label: 'Tỉnh / Thành phố', control: provinceSelect, hint: provinceHint }),
    SelectField({ name: 'ward', label: 'Phường / Xã', control: wardSelect, hint: wardHint }),
  );

  const toOptions = (units) => units.map((unit) => ({ value: String(unit.code), label: unit.name }));
  const nameOf = (units, code) => units.find((unit) => String(unit.code) === String(code))?.name ?? '';

  // Chuyển sang ô nhập tay (không tải được danh sách): giữ lại điều đã chọn / đã lưu
  function useTextFields(province, ward) {
    selectMode = false;
    element.replaceChildren(
      FormField({ name: 'province', label: 'Tỉnh / Thành phố', required: true, autocomplete: 'address-level1', maxLength: NAME_MAX_LENGTH, value: province, hint: 'Không tải được danh sách, bạn nhập tay nhé.' }),
      FormField({ name: 'ward', label: 'Phường / Xã', required: true, autocomplete: 'address-level2', maxLength: NAME_MAX_LENGTH, value: ward }),
    );
  }

  async function loadWards(provinceCode, wantedWard) {
    const token = ++loadToken;
    wardHint.textContent = '';
    wardSelect.setOptions([], '');
    wardSelect.setPlaceholder('Đang tải...');
    wardSelect.disabled = true;
    try {
      const list = await listWards(provinceCode);
      if (token !== loadToken) return;
      wards = list;
      const match = wantedWard ? findUnit(wards, wantedWard) : null;
      wardSelect.setOptions(toOptions(wards), match ? match.code : '');
      wardSelect.setPlaceholder('Chọn phường / xã');
      wardSelect.disabled = false;
      if (wantedWard && !match) wardHint.textContent = `Địa chỉ đã lưu: "${wantedWard}". Vui lòng chọn lại.`;
    } catch (error) {
      if (token !== loadToken) return;
      console.error(error);
      useTextFields(nameOf(provinces, provinceSelect.value), wantedWard ?? '');
    }
  }

  provinceSelect.addEventListener('change', () => loadWards(provinceSelect.value, ''));

  (async () => {
    try {
      provinces = await listProvinces();
    } catch (error) {
      console.error(error);
      useTextFields(savedProvince, savedWard);
      return;
    }
    const match = savedProvince ? findUnit(provinces, savedProvince) : null;
    provinceSelect.setOptions(toOptions(provinces), match ? match.code : '');
    provinceSelect.setPlaceholder('Chọn tỉnh / thành phố');
    provinceSelect.disabled = false;
    if (match) {
      await loadWards(match.code, savedWard);
    } else if (savedProvince) {
      provinceHint.textContent = `Địa chỉ đã lưu: "${savedProvince}". Vui lòng chọn lại.`;
    }
  })();

  return {
    element,
    isSelectMode: () => selectMode,
    read: () => {
      if (!selectMode) {
        return {
          province: element.querySelector('#field-province')?.value.trim() ?? '',
          ward: element.querySelector('#field-ward')?.value.trim() ?? '',
        };
      }
      return { province: nameOf(provinces, provinceSelect.value), ward: nameOf(wards, wardSelect.value) };
    },
  };
}
