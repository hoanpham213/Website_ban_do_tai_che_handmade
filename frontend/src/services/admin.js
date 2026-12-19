// Chức năng quản trị. Ẩn menu admin chỉ là giao diện; quyền thật do RLS và
// các hàm admin_* trong database kiểm tra (is_admin()).
import { supabase } from '../lib/supabase.js';
import { PAGE_SIZE, PRODUCT_IMAGE_BUCKET } from '../config/constants.js';
import { one } from '../lib/format.js';

// ---------- Đơn hàng ----------
/**
 * @param {{ status?: string, needsRefund?: boolean, keyword?: string, page?: number }} [options]
 *   keyword: tìm theo mã đơn hoặc tên người nhận.
 *   needsRefund: chỉ lấy đơn đã hủy nhưng khách đã thanh toán (cần hoàn tiền).
 */
export async function listOrders({ status, needsRefund = false, keyword = '', page = 1 } = {}) {
  const from = (page - 1) * PAGE_SIZE;
  // !inner: lọc theo thanh toán thì chỉ giữ đơn có thanh toán khớp điều kiện
  const payments = needsRefund ? 'payments!inner ( method, status )' : 'payments ( method, status )';
  let query = supabase
    .from('orders')
    .select(`id, order_code, status, total_amount, recipient_name, created_at, ${payments}`, { count: 'exact' })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false }) // phụ: nhiều dòng cùng created_at thì thứ tự vẫn cố định, tránh lặp/sót khi sang trang
    .range(from, from + PAGE_SIZE - 1);
  if (needsRefund) {
    query = query.eq('status', 'CANCELLED').eq('payments.status', 'PAID');
  } else if (status) {
    query = query.eq('status', status);
  }
  // Bỏ ký tự có nghĩa đặc biệt trong bộ lọc or() và LIKE để không làm hỏng câu truy vấn
  const term = keyword.replace(/[,()%_\\*]/g, ' ').trim();
  if (term) query = query.or(`order_code.ilike.%${term}%,recipient_name.ilike.%${term}%`);
  const { data, error, count } = await query;
  if (error) throw error;
  return { items: data, total: count ?? 0 };
}

/** Chi tiết một đơn cho quản trị viên (RLS cho phép admin đọc mọi đơn). */
export async function getOrderForAdmin(orderId) {
  const { data, error } = await supabase
    .from('orders')
    .select(`id, order_code, status, recipient_name, recipient_phone, ship_province, ship_ward,
             ship_street_address, customer_note, subtotal, shipping_fee, total_amount,
             payment_deadline, cancel_reason, created_at,
             order_items ( id, product_name, unit_price, quantity ),
             payments ( method, status, paid_at, refunded_at ),
             order_status_histories ( to_status, note, created_at )`)
    .eq('id', orderId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateOrderStatus(orderId, toStatus, note) {
  const { error } = await supabase.rpc('admin_update_order_status', {
    p_order_id: orderId, p_to_status: toStatus, p_note: note || null,
  });
  if (error) throw error;
}

export async function markRefunded(orderId) {
  const { error } = await supabase.rpc('admin_mark_refunded', { p_order_id: orderId });
  if (error) throw error;
}

// ---------- Kho ----------
/**
 * Tồn kho của mọi sản phẩm (trừ lưu trữ) để trang Tồn kho lọc / tìm ngay trên trình duyệt.
 * Cửa hàng nhỏ nên lấy một lần; giới hạn 1000 dòng (mức tối đa mặc định của Supabase).
 */
export async function listInventory() {
  const { data, error } = await supabase
    .from('products')
    .select('id, name, sale_type, status, inventories ( on_hand, reserved, updated_at ), product_images ( storage_path, is_primary, sort_order )')
    .neq('status', 'ARCHIVED')
    .order('name')
    .limit(1000);
  if (error) throw error;
  return data.map((p) => {
    const inv = one(p.inventories) ?? { on_hand: 0, reserved: 0 };
    return { ...p, onHand: inv.on_hand, reserved: inv.reserved, available: Math.max(0, inv.on_hand - inv.reserved) };
  });
}

/** Nhật ký kho của một sản phẩm, mới nhất trước. */
export async function listInventoryTransactions(productId, limit = 50) {
  const { data, error } = await supabase
    .from('inventory_transactions')
    .select('id, type, quantity, note, created_at, orders ( order_code ), profiles ( full_name )')
    .eq('product_id', productId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false }) // phụ: nhiều dòng cùng created_at thì thứ tự vẫn cố định, tránh lặp/sót khi sang trang
    .limit(limit);
  if (error) throw error;
  return data;
}

export async function adjustStock(productId, type, quantity, note) {
  const { data, error } = await supabase.rpc('admin_adjust_stock', {
    p_product_id: productId, p_type: type, p_quantity: quantity, p_note: note || null,
  });
  if (error) throw error;
  return data; // tồn mới
}

// ---------- Người dùng ----------
/**
 * Danh sách tài khoản (admin đọc được mọi profiles theo RLS), kèm số đơn đã đặt.
 * keyword: tìm trong email hoặc họ tên.
 */
export async function listUsers({ page = 1, role, status, keyword } = {}) {
  const from = (page - 1) * PAGE_SIZE;
  let query = supabase
    .from('profiles')
    .select('id, email, full_name, phone, role, status, created_at, orders ( count )', { count: 'exact' })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false }) // phụ: nhiều dòng cùng created_at thì thứ tự vẫn cố định, tránh lặp/sót khi sang trang
    .range(from, from + PAGE_SIZE - 1);
  if (role) query = query.eq('role', role);
  if (status) query = query.eq('status', status);
  // Bỏ ký tự có nghĩa đặc biệt trong bộ lọc or() và LIKE để không làm hỏng câu truy vấn
  const term = keyword?.replace(/[,()%_\\*]/g, ' ').trim();
  if (term) query = query.or(`email.ilike.%${term}%,full_name.ilike.%${term}%`);
  const { data, error, count } = await query;
  if (error) throw error;
  return { items: data.map((u) => ({ ...u, orderCount: u.orders?.[0]?.count ?? 0 })), total: count ?? 0 };
}

export async function setUserStatus(userId, status) {
  const { error } = await supabase.rpc('admin_set_user_status', { p_user_id: userId, p_status: status });
  if (error) throw error;
}

// ---------- Thống kê ----------
/**
 * Thống kê tổng quan. Hàm SQL lấy tên sản phẩm từ đơn hàng (tên tại lúc đặt), nên nếu sau đó sản phẩm được
 * đổi tên thì bảng "bán chạy" sẽ hiện tên cũ. Ở đây đổi sang tên HIỆN TẠI và gắn trạng thái sản phẩm
 * (ẩn / lưu trữ...) để khớp với trang bán hàng. Không đọc được thì giữ nguyên tên cũ (chỉ là phần hiển thị).
 */
export async function getDashboardStats(from, to) {
  const { data, error } = await supabase.rpc('admin_dashboard_stats', {
    p_from: from.toISOString(), p_to: to.toISOString(),
  });
  if (error) throw error;

  const top = data?.top_products ?? [];
  if (top.length === 0) return data;
  const { data: rows, error: productError } = await supabase
    .from('products')
    .select('id, name, status')
    .in('id', top.map((item) => item.product_id));
  if (productError) return data;
  const current = new Map(rows.map((row) => [row.id, row]));
  return {
    ...data,
    top_products: top.map((item) => {
      const product = current.get(item.product_id);
      return product ? { ...item, name: product.name, status: product.status } : item;
    }),
  };
}

// ---------- Sản phẩm ----------
const PRODUCT_COLUMNS = 'id, name, slug, price, sale_type, status, is_recycled, is_handmade, description, origin_story, category_id';
const escapeLike = (text) => text.replace(/[\\%_]/g, (char) => `\\${char}`);

/** Danh sách sản phẩm cho quản trị (kể cả bản nháp, đang ẩn, lưu trữ). */
export async function listAdminProducts({ status, keyword, page = 1 } = {}) {
  const from = (page - 1) * PAGE_SIZE;
  let query = supabase
    .from('products')
    .select(`id, name, slug, price, sale_type, status, created_at, categories ( name ),
             product_images ( storage_path, sort_order, is_primary ), inventories ( on_hand, reserved )`, { count: 'exact' })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false }) // phụ: nhiều dòng cùng created_at thì thứ tự vẫn cố định, tránh lặp/sót khi sang trang
    .range(from, from + PAGE_SIZE - 1);
  if (status) query = query.eq('status', status);
  const term = keyword?.trim();
  if (term) query = query.ilike('name', `%${escapeLike(term)}%`);
  const { data, error, count } = await query;
  if (error) throw error;
  return { items: data, total: count ?? 0 };
}

/** Một sản phẩm đầy đủ để sửa: thuộc tính, vật liệu, ảnh, tồn kho. */
export async function getAdminProduct(id) {
  const { data, error } = await supabase
    .from('products')
    .select(`${PRODUCT_COLUMNS},
             product_attribute_values ( id, attribute_id, option_id, value_number, value_text ),
             product_materials ( material_id, weight_grams ),
             product_images ( id, storage_path, alt_text, sort_order, is_primary ),
             inventories ( on_hand, reserved )`)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Thuộc tính của một danh mục (kèm các lựa chọn); isRequired = bắt buộc khi đăng bán. */
export async function getCategoryAttributes(categoryId) {
  const { data, error } = await supabase
    .from('category_attributes')
    .select('is_required, sort_order, attributes ( id, code, name, data_type, unit, is_multi_value, attribute_options ( id, value, sort_order ) )')
    .eq('category_id', categoryId)
    .order('sort_order');
  if (error) throw error;
  return data.map((row) => ({ ...row.attributes, isRequired: row.is_required }));
}

/** Tạo sản phẩm mới. Luôn ở trạng thái DRAFT (database bắt buộc). Trả về id. */
export async function createProduct(fields) {
  const { data, error } = await supabase.from('products').insert(toProductRow(fields)).select('id').single();
  if (error) throw error;
  return data.id;
}

export async function updateProduct(id, fields) {
  const { error } = await supabase.from('products').update(toProductRow(fields)).eq('id', id);
  if (error) throw error;
}

function toProductRow(fields) {
  return {
    category_id: fields.categoryId,
    name: fields.name,
    slug: fields.slug,
    price: fields.price,
    sale_type: fields.saleType,
    is_recycled: fields.isRecycled,
    is_handmade: fields.isHandmade,
    description: fields.description || null,
    origin_story: fields.originStory || null,
  };
}

/** Chuyển trạng thái. Database kiểm tra điều kiện đăng bán (đủ thuộc tính bắt buộc, có ảnh). */
export async function setProductStatus(id, status) {
  const { error } = await supabase.from('products').update({ status }).eq('id', id);
  if (error) throw error;
}

const valueKey = (v) => (v.optionId != null ? `${v.attributeId}:o${v.optionId}` : `${v.attributeId}:s`);

/**
 * Đồng bộ giá trị thuộc tính của sản phẩm với danh sách mong muốn.
 * current: product_attribute_values hiện có (từ getAdminProduct).
 * desired: [{ attributeId, optionId } | { attributeId, valueNumber } | { attributeId, valueText }]
 * Xóa giá trị không còn → sửa giá trị NUMBER/TEXT → thêm giá trị mới (thứ tự này để thuộc tính một giá trị không bị trùng).
 */
export async function saveAttributeValues(productId, current, desired) {
  const rows = current.map((r) => ({ id: r.id, attributeId: r.attribute_id, optionId: r.option_id }));
  const desiredKeys = new Set(desired.map(valueKey));
  const currentByKey = new Map(rows.map((r) => [valueKey(r), r]));

  const removeIds = rows.filter((r) => !desiredKeys.has(valueKey(r))).map((r) => r.id);
  if (removeIds.length > 0) {
    const { error } = await supabase.from('product_attribute_values').delete().in('id', removeIds);
    if (error) throw error;
  }
  for (const v of desired.filter((d) => d.optionId == null && currentByKey.has(valueKey(d)))) {
    const { error } = await supabase.from('product_attribute_values')
      .update({ value_number: v.valueNumber ?? null, value_text: v.valueText ?? null })
      .eq('id', currentByKey.get(valueKey(v)).id);
    if (error) throw error;
  }
  const inserts = desired.filter((d) => !currentByKey.has(valueKey(d))).map((d) => ({
    product_id: productId,
    attribute_id: d.attributeId,
    option_id: d.optionId ?? null,
    value_number: d.valueNumber ?? null,
    value_text: d.valueText ?? null,
  }));
  if (inserts.length > 0) {
    const { error } = await supabase.from('product_attribute_values').insert(inserts);
    if (error) throw error;
  }
}

/** Đồng bộ vật liệu của sản phẩm. materials: [{ materialId, weightGrams }] */
export async function saveProductMaterials(productId, materials) {
  const ids = materials.map((m) => m.materialId);
  if (!ids.every(Number.isInteger)) throw new Error('INVALID_MATERIAL');
  let removal = supabase.from('product_materials').delete().eq('product_id', productId);
  if (ids.length > 0) removal = removal.not('material_id', 'in', `(${ids.join(',')})`);
  const { error: removeError } = await removal;
  if (removeError) throw removeError;
  if (ids.length === 0) return;
  const { error } = await supabase.from('product_materials').upsert(
    materials.map((m) => ({ product_id: productId, material_id: m.materialId, weight_grams: m.weightGrams })),
    { onConflict: 'product_id,material_id' },
  );
  if (error) throw error;
}

// ---------- Ảnh sản phẩm ----------
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // khớp giới hạn của bucket

/** Tên file ngẫu nhiên. crypto.randomUUID chỉ có trên HTTPS/localhost, còn getRandomValues dùng được cả khi mở bằng địa chỉ IP trong mạng LAN. */
function randomFileId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function uploadProductImage(productId, file) {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) throw new Error('INVALID_IMAGE_TYPE');
  if (file.size > MAX_IMAGE_BYTES) throw new Error('IMAGE_TOO_LARGE');

  const extension = file.type.split('/')[1];
  const path = `${productId}/${randomFileId()}.${extension}`;
  const { error } = await supabase.storage.from(PRODUCT_IMAGE_BUCKET).upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw error;
  return path;
}

/** Tải ảnh lên Storage rồi ghi vào product_images. Ghi lỗi thì xóa file vừa tải để không để lại file mồ côi. */
export async function addProductImage(productId, file, { altText, sortOrder, isPrimary }) {
  const path = await uploadProductImage(productId, file);
  const { data, error } = await supabase
    .from('product_images')
    .insert({ product_id: productId, storage_path: path, alt_text: altText || null, sort_order: sortOrder, is_primary: isPrimary })
    .select('id, storage_path, alt_text, sort_order, is_primary')
    .single();
  if (error) {
    await supabase.storage.from(PRODUCT_IMAGE_BUCKET).remove([path]);
    throw error;
  }
  return data;
}

/** Xóa dòng ảnh rồi xóa file. Xóa file lỗi thì chỉ ghi log (file mồ côi không ảnh hưởng người dùng). */
export async function deleteProductImage(image) {
  const { error } = await supabase.from('product_images').delete().eq('id', image.id);
  if (error) throw error;
  const { error: storageError } = await supabase.storage.from(PRODUCT_IMAGE_BUCKET).remove([image.storage_path]);
  if (storageError) console.error(storageError);
}

/** Đổi ảnh chính (mỗi sản phẩm chỉ có một ảnh chính nên phải bỏ cờ cũ trước). */
export async function setPrimaryImage(productId, imageId) {
  const { error: clearError } = await supabase.from('product_images').update({ is_primary: false }).eq('product_id', productId).eq('is_primary', true);
  if (clearError) throw clearError;
  const { error } = await supabase.from('product_images').update({ is_primary: true }).eq('id', imageId).eq('product_id', productId);
  if (error) throw error;
}

// ---------- Danh mục và thuộc tính ----------
// Admin đọc được cả danh mục đang ẩn (RLS). products(count): số sản phẩm mọi trạng thái.

export async function listAdminCategories() {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, slug, description, is_active, sort_order, products ( count )')
    .order('sort_order')
    .order('name');
  if (error) throw error;
  return data.map((c) => ({ ...c, productCount: c.products?.[0]?.count ?? 0 }));
}

/** Tạo (id = null) hoặc sửa danh mục; trả về id của danh mục. */
export async function saveCategory(id, { name, slug, description, isActive, sortOrder }) {
  const row = { name, slug, description: description || null, is_active: isActive, sort_order: sortOrder };
  if (id) {
    const { error } = await supabase.from('categories').update(row).eq('id', id);
    if (error) throw error;
    return id;
  }
  const { data, error } = await supabase.from('categories').insert(row).select('id').single();
  if (error) throw error;
  return data.id;
}

/** Chỉ xóa được danh mục chưa có sản phẩm (database chặn bằng khóa ngoại -> lỗi 23503). */
export async function deleteCategory(id) {
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) throw error;
}

export async function listAttributes() {
  const { data, error } = await supabase
    .from('attributes')
    .select('id, code, name, data_type, unit, is_multi_value, attribute_options ( id, value, sort_order )')
    .order('name');
  if (error) throw error;
  return data.map((a) => ({ ...a, attribute_options: [...a.attribute_options].sort((x, y) => x.sort_order - y.sort_order || x.id - y.id) }));
}

/** Tạo thuộc tính, hoặc sửa tên / đơn vị; trả về id. Mã, kiểu dữ liệu, chọn nhiều không đổi sau khi tạo (dữ liệu cũ sẽ sai). */
export async function saveAttribute(id, { code, name, dataType, unit, isMultiValue }) {
  if (id) {
    const { error } = await supabase.from('attributes').update({ name, unit: unit || null }).eq('id', id);
    if (error) throw error;
    return id;
  }
  const { data, error } = await supabase.from('attributes')
    .insert({ code, name, data_type: dataType, unit: unit || null, is_multi_value: isMultiValue })
    .select('id')
    .single();
  if (error) throw error;
  return data.id;
}

export async function deleteAttribute(id) {
  const { error } = await supabase.from('attributes').delete().eq('id', id);
  if (error) throw error;
}

/** Thêm một lựa chọn (ví dụ một màu mới) cho thuộc tính; trả về dòng vừa tạo { id, value, sort_order }. */
export async function addAttributeOption(attributeId, value, sortOrder) {
  const { data, error } = await supabase.from('attribute_options')
    .insert({ attribute_id: attributeId, value, sort_order: sortOrder })
    .select('id, value, sort_order')
    .single();
  if (error) throw error;
  return data;
}

/** Xóa được khi chưa sản phẩm nào chọn lựa chọn này (khóa ngoại -> 23503). */
export async function deleteAttributeOption(id) {
  const { error } = await supabase.from('attribute_options').delete().eq('id', id);
  if (error) throw error;
}

export async function listCategoryAttributeLinks(categoryId) {
  const { data, error } = await supabase
    .from('category_attributes')
    .select('attribute_id, is_required, is_filterable, sort_order, attributes ( name, code )')
    .eq('category_id', categoryId)
    .order('sort_order');
  if (error) throw error;
  return data;
}

/** Gắn thuộc tính vào danh mục, hoặc đổi bắt buộc / dùng làm bộ lọc. */
export async function saveCategoryAttribute({ categoryId, attributeId, isRequired, isFilterable, sortOrder }) {
  const { error } = await supabase.from('category_attributes').upsert(
    { category_id: categoryId, attribute_id: attributeId, is_required: isRequired, is_filterable: isFilterable, sort_order: sortOrder },
    { onConflict: 'category_id,attribute_id' },
  );
  if (error) throw error;
}

/**
 * Gỡ thuộc tính khỏi danh mục: xóa giá trị thuộc tính đó của các sản phẩm trong danh mục, rồi xóa liên kết.
 * (Không xóa thì giá trị cũ vẫn hiện ở trang sản phẩm dù danh mục không còn thuộc tính này.)
 */
export async function removeCategoryAttribute(categoryId, attributeId) {
  const { data: products, error: readError } = await supabase.from('products').select('id').eq('category_id', categoryId);
  if (readError) throw readError;
  const ids = products.map((p) => p.id);
  if (ids.length > 0) {
    const { error } = await supabase.from('product_attribute_values').delete().eq('attribute_id', attributeId).in('product_id', ids);
    if (error) throw error;
  }
  const { error } = await supabase.from('category_attributes').delete().eq('category_id', categoryId).eq('attribute_id', attributeId);
  if (error) throw error;
}

// ---------- FAQ và chính sách (knowledge_entries) ----------
// Trang chủ hiện FAQ đang bật; chatbot tìm trong cả FAQ và chính sách đang bật (RLS ẩn mục đã tắt với khách).

export async function listKnowledgeEntries(type) {
  const { data, error } = await supabase
    .from('knowledge_entries')
    .select('id, type, title, content, is_active, sort_order, updated_at')
    .eq('type', type)
    .order('sort_order')
    .order('id');
  if (error) throw error;
  return data;
}

/** Tạo (id = null) hoặc sửa một mục. updatedBy: id admin đang sửa (để biết ai sửa lần cuối). */
export async function saveKnowledgeEntry(id, { type, title, content, isActive, sortOrder, updatedBy }) {
  const row = { type, title, content, is_active: isActive, sort_order: sortOrder, updated_by: updatedBy ?? null };
  const { error } = id
    ? await supabase.from('knowledge_entries').update(row).eq('id', id)
    : await supabase.from('knowledge_entries').insert(row);
  if (error) throw error;
}

export async function deleteKnowledgeEntry(id) {
  const { error } = await supabase.from('knowledge_entries').delete().eq('id', id);
  if (error) throw error;
}

// ---------- Đánh giá ----------
// Admin đọc mọi đánh giá (RLS) và chỉ được đổi cột is_visible (quyền cột trong database).

/**
 * @param {{ page?: number, visibility?: ''|'visible'|'hidden', rating?: number|null, keyword?: string }} filters
 *   keyword: tìm theo tên sản phẩm (tên lưu trong đơn hàng).
 */
export async function listAdminReviews({ page = 1, visibility = '', rating = null, keyword = '' } = {}) {
  const from = (page - 1) * PAGE_SIZE;
  let query = supabase
    .from('reviews')
    .select(`id, rating, comment, is_visible, created_at,
             order_items!inner ( product_id, product_name, orders ( order_code, profiles ( full_name, email ) ) )`, { count: 'exact' })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false }) // phụ: nhiều dòng cùng created_at thì thứ tự vẫn cố định, tránh lặp/sót khi sang trang
    .range(from, from + PAGE_SIZE - 1);
  if (visibility) query = query.eq('is_visible', visibility === 'visible');
  if (rating) query = query.eq('rating', rating);
  const term = keyword.trim();
  if (term) query = query.ilike('order_items.product_name', `%${escapeLike(term)}%`);
  const { data, error, count } = await query;
  if (error) throw error;
  return { items: data, total: count ?? 0 };
}

export async function setReviewVisible(id, isVisible) {
  const { error } = await supabase.from('reviews').update({ is_visible: isVisible }).eq('id', id);
  if (error) throw error;
}
