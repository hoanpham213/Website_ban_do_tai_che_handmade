import { el } from '../../lib/dom.js';
import { FormField, FormError, checkFields, submitForm } from '../ui/FormField.js';
import { Button } from '../ui/Button.js';
import { LocationFields } from './LocationFields.js';

// Phải khớp CHECK của bảng addresses (supabase/migrations/..._schema.sql)
export const PHONE_PATTERN = /^[0-9+ ]{8,15}$/;

/**
 * Form thêm / sửa địa chỉ giao hàng. Dùng ở trang Tài khoản và trang Thanh toán.
 * Địa chỉ theo 2 cấp hành chính: Tỉnh/Thành phố và Phường/Xã (chọn từ danh sách, xem LocationFields).
 * @param {{ initial?: object, submitLabel?: string,
 *           onSubmit: (address: { recipientName, recipientPhone, province, ward, streetAddress }) => Promise<void>,
 *           onCancel?: Function }} props
 */
export function AddressForm({ initial = {}, submitLabel = 'Lưu địa chỉ', onSubmit, onCancel }) {
  const formError = FormError({ collapse: false });
  const submit = Button({ label: submitLabel, type: 'submit' });
  const location = LocationFields({ initial });

  const form = el('form', { className: 'space-y-3', attrs: { novalidate: true } }, [
    el('div', { className: 'grid grid-cols-1 gap-3 sm:grid-cols-2' }, [
      FormField({ name: 'recipientName', label: 'Người nhận', required: true, autocomplete: 'name', maxLength: 100, value: initial.recipient_name ?? '' }),
      FormField({ name: 'recipientPhone', label: 'Số điện thoại', type: 'tel', required: true, autocomplete: 'tel', maxLength: 15, value: initial.recipient_phone ?? '' }),
      location.element,
    ]),
    FormField({ name: 'streetAddress', label: 'Số nhà, tên đường', required: true, autocomplete: 'street-address', maxLength: 255, value: initial.street_address ?? '' }),
    formError,
    el('div', { className: 'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end' }, [
      onCancel ? Button({ label: 'Hủy', variant: 'ghost', onClick: onCancel }) : null,
      submit,
    ]),
  ]);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const address = {
      recipientName: form.recipientName.value.trim(),
      recipientPhone: form.recipientPhone.value.trim(),
      ...location.read(),
      streetAddress: form.streetAddress.value.trim(),
    };
    const verb = location.isSelectMode() ? 'chọn' : 'nhập';
    if (!checkFields(form, [
      ['recipientName', !address.recipientName, 'Vui lòng nhập tên người nhận.'],
      ['recipientPhone', !PHONE_PATTERN.test(address.recipientPhone), 'Số điện thoại gồm 8–15 chữ số.'],
      ['province', !address.province, `Vui lòng ${verb} tỉnh / thành phố.`],
      ['ward', !address.ward, `Vui lòng ${verb} phường / xã.`],
      ['streetAddress', !address.streetAddress, 'Vui lòng nhập địa chỉ.'],
    ])) return;

    submitForm(submit, formError, () => onSubmit(address), { busy: 'Đang lưu...' });
  });

  return form;
}

/** Hiển thị một địa chỉ dạng văn bản. */
export function AddressText({ address }) {
  return el('div', { className: 'text-sm text-stone-700' }, [
    el('p', { className: 'font-medium text-stone-900' }, [
      address.recipient_name,
      el('span', { className: 'font-normal text-stone-500', text: ` · ${address.recipient_phone}` }),
    ]),
    el('p', { text: `${address.street_address}, ${address.ward}, ${address.province}` }),
  ]);
}
