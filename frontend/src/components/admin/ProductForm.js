import { el, render } from '../../lib/dom.js';
import { toUserMessage } from '../../lib/errors.js';
import { slugify, SLUG_PATTERN } from '../../lib/slug.js';
import { PRODUCT_LINES, SALE_TYPE } from '../../config/constants.js';
import {
  createProduct, updateProduct, getAdminProduct, getCategoryAttributes, saveAttributeValues, saveProductMaterials,
} from '../../services/admin.js';
import { FormField, checkFields, submitForm } from '../ui/FormField.js';
import { Button } from '../ui/Button.js';
import { showToast } from '../ui/Toast.js';
import { LoadingSkeleton, ErrorState } from '../common/States.js';
import { Field, SelectControl, CheckChip } from './fields.js';
import { ProductAttributeFields } from './ProductAttributeFields.js';
import { ProductMaterialsField } from './ProductMaterialsField.js';
import { Section } from '../ui/Section.js';

const MAX_PRICE = 999_999_999_999; // khớp numeric(12,0) của products.price

/**
 * Form thêm / sửa sản phẩm (đặt trong ngăn kéo, nút lưu nằm ở chân ngăn kéo: `submit`).
 * - Tạo mới (product = null): chỉ thông tin cơ bản, lưu thành bản nháp rồi chuyển sang trang sửa để thêm
 *   thuộc tính, vật liệu, ảnh (các phần này cần sản phẩm đã tồn tại).
 * - Sửa: thêm phần thuộc tính (theo danh mục) và vật liệu, lưu cùng lúc.
 * @param {{ product: object|null, categories: Array<object>, materials: Array<object>,
 *           onSaved?: () => Promise<void>, onCreated?: (id: number) => void }} props
 * @returns {{ element: HTMLElement, submit: HTMLButtonElement, update: (product: object) => void }}
 *   update: báo cho form biết dữ liệu mới nhất trong database (khóa đổi danh mục khi đang bán...).
 */
export function ProductForm({ product, categories, materials, onSaved, onCreated }) {
  const isNew = product === null;
  let current = product;
  let attributeFields = null;
  let slugTouched = !isNew;

  const formError = el('p', { className: 'text-sm text-red-700', attrs: { role: 'alert' } });
  const formId = isNew ? 'product-form-new' : 'product-form-edit';
  const submit = Button({ label: isNew ? 'Tạo sản phẩm (bản nháp)' : 'Lưu thay đổi', type: 'submit' });
  submit.setAttribute('form', formId); // nút nằm ở chân ngăn kéo, ngoài thẻ <form>

  // ----- Thông tin cơ bản -----
  const categorySelect = SelectControl({
    id: 'field-category', name: 'category', placeholder: '— Chọn danh mục —',
    options: categories.map((c) => ({ value: c.id, label: c.name })), value: current?.category_id ?? '',
  });
  const saleTypeSelect = SelectControl({
    id: 'field-saleType', name: 'saleType',
    options: Object.entries(SALE_TYPE).map(([value, meta]) => ({ value, label: meta.label })), value: current?.sale_type ?? 'STOCK',
  });
  const recycled = CheckChip({ label: PRODUCT_LINES.recycled.label, value: 'recycled', checked: current?.is_recycled ?? false, name: 'line' });
  const handmade = CheckChip({ label: PRODUCT_LINES.handmade.label, value: 'handmade', checked: current?.is_handmade ?? false, name: 'line' });

  const nameField = FormField({ name: 'productName', label: 'Tên sản phẩm', required: true, maxLength: 200, value: current?.name ?? '' });
  const slugField = FormField({
    name: 'slug', label: 'Đường dẫn (slug)', required: true, maxLength: 100, value: current?.slug ?? '',
    hint: isNew ? 'Tự tạo từ tên, có thể sửa. Chỉ gồm chữ thường không dấu, số và dấu gạch ngang.' : 'Là phần cuối địa chỉ trang sản phẩm. Đổi thì liên kết cũ không còn hoạt động.',
  });
  nameField.querySelector('input').addEventListener('input', (event) => {
    if (!slugTouched) slugField.querySelector('input').value = slugify(event.target.value);
  });
  slugField.querySelector('input').addEventListener('input', () => { slugTouched = true; });

  const descriptionField = FormField({ name: 'description', label: 'Mô tả', multiline: true, value: current?.description ?? '', hint: 'Hiện ngay dưới giá ở trang sản phẩm, giữ nguyên chỗ xuống dòng.' });
  descriptionField.querySelector('textarea').rows = 6;
  const originField = FormField({
    name: 'originStory', label: 'Câu chuyện nguồn gốc', multiline: true, value: current?.origin_story ?? '',
  });

  originField.querySelector('textarea').rows = 12; // câu chuyện dài nhiều đoạn: cho ô cao sẵn, kéo giãn thêm được

  const basicSection = Section('basic-title', 'Thông tin cơ bản', 'tag', [el('div', { className: 'grid grid-cols-1 gap-4 sm:grid-cols-2' }, [
      nameField,
      slugField,
      Field({ id: 'field-category', label: 'Danh mục', control: categorySelect, required: true }),
      FormField({ name: 'price', label: 'Giá (đồng)', type: 'number', required: true, value: current?.price ?? '' }),
      Field({ id: 'field-saleType', label: 'Hình thức bán', control: saleTypeSelect, hint: 'Độc bản: chỉ có 1 chiếc, khách thấy nhãn "Độc bản". Theo số lượng: khách thấy "Còn N sản phẩm".' }),
      el('fieldset', { className: 'space-y-1' }, [
        el('legend', { className: 'text-sm font-medium text-stone-700', text: 'Dòng sản phẩm *' }),
        el('div', { className: 'flex flex-wrap gap-2' }, [recycled, handmade]),
        el('p', { className: 'text-xs text-stone-500', text: 'Hiện thành nhãn cạnh danh mục. Chọn ít nhất một, có thể chọn cả hai.' }),
      ]),
    ]),
    descriptionField,
    isNew ? originField : null,
  ]);

  // ----- Thuộc tính và vật liệu (chỉ khi sửa) -----
  const attributeBox = el('div');
  const materialsField = isNew ? null : ProductMaterialsField({ materials, values: current.product_materials });
  const extraSections = isNew ? [] : [
    Section('attributes-title', 'Thuộc tính', 'filter', [el('p', { className: 'text-sm text-stone-600', text: 'Khách thấy các thuộc tính này ở trang sản phẩm. Dấu * là bắt buộc để đăng bán. Đổi danh mục sẽ đổi bộ thuộc tính.' }),
      attributeBox,
    ]),
    Section('story-title', 'Câu chuyện và vật liệu', 'book', [originField,
      el('div', { className: 'space-y-2' }, [
        el('p', { className: 'text-sm font-medium text-stone-700', text: 'Vật liệu tái sử dụng' }),
        el('p', { className: 'text-xs text-stone-500', text: 'Khách thấy tên vật liệu cùng ảnh minh họa ở mục "Câu chuyện của món đồ" (tên có Gỗ, Thủy tinh, Giấy hoặc Nhựa thì hiện ảnh nhóm đó).' }),
        materialsField.element,
      ]),
    ]),
  ];

  async function loadAttributes(categoryId) {
    attributeFields = null;
    render(attributeBox, LoadingSkeleton({ count: 2 }));
    try {
      const attributes = await getCategoryAttributes(categoryId);
      if (Number(categorySelect.value) !== categoryId) return; // đã đổi danh mục trong lúc tải
      attributeFields = ProductAttributeFields({ attributes, values: current.product_attribute_values });
      render(attributeBox, attributeFields.element);
    } catch (error) {
      render(attributeBox, ErrorState({ message: toUserMessage(error), onRetry: () => loadAttributes(categoryId) }));
    }
  }

  if (!isNew) {
    categorySelect.addEventListener('change', () => {
      const categoryId = Number(categorySelect.value);
      if (categoryId) loadAttributes(categoryId);
    });
    loadAttributes(current.category_id);
  }

  // ----- Đọc và kiểm tra dữ liệu -----
  const form = el('form', { className: 'space-y-6', attrs: { id: formId, novalidate: true } }, [
    basicSection,
    ...extraSections,
    formError,
  ]);

  function readBasic() {
    formError.textContent = '';
    const f = form.elements;
    const name = f.productName.value.trim();
    const slug = f.slug.value.trim().toLowerCase();
    const priceText = f.price.value.trim();
    const price = Number(priceText);
    const categoryId = Number(categorySelect.value);
    const isRecycled = recycled.querySelector('input').checked;
    const isHandmade = handmade.querySelector('input').checked;
    const valid = checkFields(form, [
      ['productName', !name, 'Vui lòng nhập tên sản phẩm.'],
      ['slug', !SLUG_PATTERN.test(slug), 'Chỉ gồm chữ thường không dấu, số và dấu gạch ngang.'],
      ['price', priceText === '' || !Number.isInteger(price) || price < 0 || price > MAX_PRICE, 'Giá là số nguyên từ 0 trở lên.'],
    ]);
    if (!categoryId) formError.textContent = 'Vui lòng chọn danh mục.';
    else if (!isRecycled && !isHandmade) formError.textContent = 'Chọn ít nhất một dòng sản phẩm: Tái chế hoặc Handmade.';
    if (!valid || formError.textContent) return null;

    return {
      categoryId, name, slug, price, saleType: saleTypeSelect.value, isRecycled, isHandmade,
      description: f.description.value.trim(), originStory: f.originStory.value.trim(),
    };
  }

  async function create(data) {
    const id = await createProduct(data);
    showToast('Đã tạo bản nháp. Bổ sung thuộc tính, vật liệu, ảnh rồi đăng bán.', 'success', 6000);
    onCreated?.(id);
  }

  async function save(data) {
    if (!attributeFields) throw new Error('ATTRIBUTES_NOT_LOADED');
    const materialResult = materialsField.read();
    if (materialResult.error) { formError.textContent = materialResult.error; return; }
    const entries = attributeFields.read();

    await updateProduct(current.id, data);
    // Đổi danh mục thì database tự xóa thuộc tính không thuộc danh mục mới -> đọc lại trước khi so sánh
    const fresh = await getAdminProduct(current.id);
    await saveAttributeValues(current.id, fresh.product_attribute_values, entries);
    await saveProductMaterials(current.id, materialResult.items);
    showToast('Đã lưu sản phẩm', 'success');
    await onSaved?.();
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = readBasic();
    if (!data) return;
    submitForm(submit, formError, () => (isNew ? create(data) : save(data)), { busy: 'Đang lưu...' });
  });

  return {
    element: form,
    submit,
    update(latest) {
      current = latest;
      // Đang bán thì không đổi được danh mục (database chặn); phải chuyển về bản nháp trước
      categorySelect.disabled = latest.status === 'ACTIVE';
    },
  };
}
