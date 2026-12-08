// Đánh giá: gắn với dòng hàng đã mua (order_item), database kiểm tra đã nhận hàng.
import { supabase } from '../lib/supabase.js';

export async function createReview({ orderItemId, rating, comment }) {
  const { error } = await supabase.from('reviews').insert({
    order_item_id: orderItemId,
    rating,
    comment: comment?.trim() || null,
  });
  if (error) throw error;
}

/** Đánh giá của chính khách cho các dòng hàng của một đơn (RLS chỉ trả đánh giá của họ). */
export async function listMyReviews(orderItemIds) {
  if (orderItemIds.length === 0) return [];
  const { data, error } = await supabase
    .from('reviews')
    .select('order_item_id, rating, comment, is_visible')
    .in('order_item_id', orderItemIds);
  if (error) throw error;
  return data;
}
