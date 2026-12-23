/**
 * 轻衡 LightFit PWA 公开配置（不含任何私钥，安全托管）
 */
export const SUPABASE_URL = 'https://aoselhgvkzjnwhlzwfqm.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_FhHv2nd_FTIzdfcZktBLYg_XoOu8XwC';

export const DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions';
export const DEEPSEEK_MODEL = 'deepseek-flash';

export const ROOM_CODE = 'lightfit_home';

export function supabaseHeaders(extra = {}) {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    'Content-Type': 'application/json',
    ...extra
  };
}
