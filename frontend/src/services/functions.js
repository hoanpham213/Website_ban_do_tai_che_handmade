// Gọi Edge Function. Function trả lỗi dạng { error: 'MA_LOI' } thì đổi thành Error('MA_LOI')
// để toUserMessage dịch ra tiếng Việt.
import { supabase } from '../lib/supabase.js';

export async function invokeFunction(name, body) {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (!error) return data;
  const code = await readErrorCode(error);
  throw code ? new Error(code) : error;
}

async function readErrorCode(error) {
  if (typeof error.context?.json !== 'function') return null;
  try {
    return (await error.context.json())?.error ?? null;
  } catch (parseError) {
    console.error(parseError);
    return null;
  }
}
