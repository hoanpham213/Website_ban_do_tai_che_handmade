// Đọc danh mục, sản phẩm. RLS chỉ trả sản phẩm ACTIVE cho khách.
import { supabase } from '../lib/supabase.js';
import { PAGE_SIZE, PRODUCT_IMAGE_BUCKET, MATERIAL_GROUPS } from '../config/constants.js';
import { one } from '../lib/format.js';

export async function getCategories() {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, slug')
    .order('sort_order');
  if (error) throw error;
  return data;
}

/** Bộ lọc thuộc tính của một danh mục (chỉ thuộc tính is_filterable). */
export async function getCategoryFilters(categoryId) {
  const { data, error } = await supabase
    .from('category_attributes')
    .select('sort_order, attributes ( id, code, name, data_type, unit, attribute_options ( id, value, sort_order ) )')
    .eq('category_id', categoryId)
    .eq('is_filterable', true)
    .order('sort_order');
  if (error) throw error;
  return data.map((row) => row.attributes);
}

export async function getMaterials() {
  const { data, error } = await supabase.from('materials').select('id, name').order('name');
  if (error) throw error;
  return data;
}

/** Id các vật liệu có tên chứa từ khóa của nhóm (MATERIAL_GROUPS). Rỗng nếu chưa có vật liệu nào khớp. */
export async function findMaterialIds(keyword) {
  const wanted = keyword.normalize('NFC').toLowerCase();
  return (await getMaterials())
    .filter((m) => m.name.normalize('NFC').toLowerCase().includes(wanted))
    .map((m) => m.id);
}

/**
 * Tìm kiếm có phân trang. Trả { items, total }.
 * @param {{ line?: 'recycled'|'handmade'|null, categoryId?: number, keyword?: string, minPrice?: number,
 *           maxPrice?: number, materialIds?: number[], optionIds?: number[], sort?: string, page?: number }} params
 */
export async function searchProducts(params = {}) {
  const page = Math.max(1, Number(params.page) || 1);
  const { data, error } = await supabase.rpc('search_products', {
    p_category_id: params.categoryId ?? null,
    p_keyword: params.keyword?.trim() || null,
    p_min_price: params.minPrice ?? null,
    p_max_price: params.maxPrice ?? null,
    p_material_ids: params.materialIds?.length ? params.materialIds : null,
    p_option_ids: params.optionIds?.length ? params.optionIds : null,
    p_sort: params.sort ?? 'newest',
    p_limit: params.limit ?? PAGE_SIZE,
    p_offset: (page - 1) * (params.limit ?? PAGE_SIZE),
    p_line: params.line ?? null,
  });
  if (error) throw error;
  return { items: data, total: data.length > 0 ? Number(data[0].total_count) : 0 };
}

/**
 * Sản phẩm bán chạy nhất (theo đơn đang giao / đã giao / hoàn thành). Dòng trả về cùng dạng với searchProducts,
 * thêm trường `description` (hàm SQL không trả mô tả nên đọc riêng từ bảng products; RLS chỉ cho khách đọc sản phẩm ACTIVE).
 * Nếu không đọc được mô tả thì vẫn trả sản phẩm, `description` = null (mô tả chỉ là phần phụ trên trang chủ).
 */
export async function getBestSellingProducts(limit = 4) {
  const { data, error } = await supabase.rpc('get_best_selling_products', { p_limit: limit });
  if (error) throw error;
  if (data.length === 0) return data;

  const { data: rows, error: descError } = await supabase
    .from('products')
    .select('id, description')
    .in('id', data.map((p) => p.id));
  const descriptions = new Map(descError ? [] : rows.map((r) => [r.id, r.description]));
  return data.map((p) => ({ ...p, description: descriptions.get(p.id) ?? null }));
}

/** Sản phẩm cùng danh mục (trừ chính nó), tối đa `limit` sản phẩm. Dòng trả về cùng dạng với searchProducts. */
export async function getRelatedProducts(product, limit = 4) {
  const categoryId = product.categories?.id ?? product.category_id;
  if (!categoryId) return [];
  const { items } = await searchProducts({ categoryId, limit: limit + 1 });
  return items.filter((item) => item.id !== product.id).slice(0, limit);
}

/** Nhóm vật liệu chính (nhiều khối lượng nhất) của sản phẩm theo MATERIAL_GROUPS, hoặc null nếu không thuộc nhóm nào. */
export function getMainMaterialGroup(product) {
  const weights = {};
  for (const item of product.product_materials ?? []) {
    const name = item.materials.name.normalize('NFC').toLowerCase();
    const key = Object.keys(MATERIAL_GROUPS).find((k) => name.includes(MATERIAL_GROUPS[k].keyword.normalize('NFC').toLowerCase()));
    if (key) weights[key] = (weights[key] ?? 0) + item.weight_grams;
  }
  return Object.keys(weights).sort((x, y) => weights[y] - weights[x])[0] ?? null;
}

async function getProductsByGroup(groupKey, limit) {
  const materialIds = await findMaterialIds(MATERIAL_GROUPS[groupKey].keyword);
  if (materialIds.length === 0) return [];
  return (await searchProducts({ materialIds, limit })).items;
}

/**
 * Sản phẩm gợi ý ở cuối trang chi tiết, chia 2 nhóm (mỗi nhóm tối đa 4, tổng tối đa 8):
 * - same: cùng nhóm vật liệu chính với sản phẩm đang xem (không có nhóm thì lấy cùng danh mục);
 * - others: các nhóm vật liệu khác, xen kẽ lần lượt từng nhóm, không trùng sản phẩm đã có.
 * Dòng trả về cùng dạng với searchProducts.
 */
export async function getRelatedSections(product, { sameCount = 4, otherCount = 4 } = {}) {
  const groupKey = getMainMaterialGroup(product);
  const seen = new Set([product.id]);

  const sameCandidates = groupKey ? await getProductsByGroup(groupKey, sameCount + 1) : await getRelatedProducts(product, sameCount + 1);
  const same = sameCandidates.filter((item) => item.id !== product.id).slice(0, sameCount);
  same.forEach((item) => seen.add(item.id));

  const otherKeys = Object.keys(MATERIAL_GROUPS).filter((key) => key !== groupKey);
  const lists = await Promise.all(otherKeys.map((key) => getProductsByGroup(key, sameCount + otherCount + 1)));
  const others = [];
  const cursors = lists.map(() => 0);
  let progressed = true;
  while (others.length < otherCount && progressed) {
    progressed = false;
    for (let i = 0; i < lists.length && others.length < otherCount; i += 1) {
      while (cursors[i] < lists[i].length && seen.has(lists[i][cursors[i]].id)) cursors[i] += 1;
      if (cursors[i] < lists[i].length) {
        const item = lists[i][cursors[i]];
        cursors[i] += 1;
        seen.add(item.id);
        others.push(item);
        progressed = true;
      }
    }
  }
  return { same, others };
}

export async function getProductBySlug(slug) {
  const { data, error } = await supabase
    .from('products')
    .select(`id, name, slug, price, sale_type, is_recycled, is_handmade, description, origin_story,
             categories ( id, name, slug ),
             product_images ( storage_path, alt_text, sort_order, is_primary ),
             product_materials ( weight_grams, materials ( id, name ) ),
             product_attribute_values ( value_number, value_text,
               attributes ( code, name, unit ), attribute_options ( value ) ),
             inventories ( on_hand, reserved )`)
    .eq('slug', slug)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getProductReviews(productId) {
  const { data, error } = await supabase.rpc('get_product_reviews', { p_product_id: productId });
  if (error) throw error;
  return data;
}

/**
 * Đường dẫn tất cả ảnh của các sản phẩm (ảnh chính đứng đầu, sau đó theo sort_order).
 * Trả Map: id sản phẩm -> mảng storage_path. Dùng cho thẻ sản phẩm có nhiều ảnh.
 */
export async function getImagePathsByProduct(productIds) {
  const result = new Map();
  if (productIds.length === 0) return result;
  const { data, error } = await supabase
    .from('product_images')
    .select('product_id, storage_path, sort_order, is_primary')
    .in('product_id', productIds);
  if (error) throw error;
  [...data]
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)
    .forEach((row) => {
      if (!result.has(row.product_id)) result.set(row.product_id, []);
      result.get(row.product_id).push(row.storage_path);
    });
  return result;
}

/** Gắn `image_paths` (mọi ảnh, ảnh chính đứng đầu) vào các dòng sản phẩm để thẻ lật được ảnh. Lỗi thì giữ nguyên, thẻ chỉ hiện ảnh chính. */
export async function attachImagePaths(items) {
  try {
    const imagePaths = await getImagePathsByProduct(items.map((item) => item.id));
    items.forEach((item) => { item.image_paths = imagePaths.get(item.id); });
  } catch (error) {
    console.warn('Không tải được ảnh phụ của sản phẩm', error);
  }
  return items;
}

/** Đường dẫn trang chi tiết sản phẩm. */
export const productUrl = (slug) => `/product.html?slug=${encodeURIComponent(slug)}`;

export function getImageUrl(storagePath) {
  if (!storagePath) return null;
  return supabase.storage.from(PRODUCT_IMAGE_BUCKET).getPublicUrl(storagePath).data.publicUrl;
}

/** Đường dẫn ảnh chính của sản phẩm (ảnh is_primary, sau đó theo sort_order). */
export function getPrimaryImagePath(product) {
  const images = [...(product?.product_images ?? [])]
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order);
  return images[0]?.storage_path ?? null;
}

/** Số lượng còn bán được = tồn thực tế - đang giữ. */
export function getAvailable(product) {
  const inv = one(product.inventories);
  return inv ? Math.max(0, inv.on_hand - inv.reserved) : 0;
}
