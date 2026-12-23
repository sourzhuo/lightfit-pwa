/**
 * DeepSeek 拍照识餐盘 & 文字热量估算（客户端自动压缩 + 容错）
 */
import { DEEPSEEK_URL, DEEPSEEK_MODEL } from './config.js';
import { getDeepSeekKey } from './store.js';

export function compressImageFile(file, maxWidth = 512, quality = 0.55) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, maxWidth / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function extractJson(text) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch (e) {
    const m = text.match(/\{[\s\S]*\}/);
    if (m) {
      try { return JSON.parse(m[0]); } catch (_) {}
    }
  }
  return null;
}

export async function recognizeFoodPhoto(dataUrl) {
  const apiKey = await getDeepSeekKey();
  if (!apiKey) {
    return { ok: false, reason: '未配置 AI 密钥，请先在「我的」中填入或同步' };
  }

  const prompt = '你是专业中国饮食营养师。请识别这张餐食照片里的食物并估算总热量和三大营养素，严格只输出一个JSON对象：{"name":"简洁菜名(12字以内)","cal":数字,"p":蛋白质克数,"c":碳水克数,"f":脂肪克数}';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 55000);

  try {
    const res = await fetch(DEEPSEEK_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: DEEPSEEK_MODEL,
        max_tokens: 2000,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image_url', image_url: { url: dataUrl } },
              { type: 'text', text: prompt }
            ]
          }
        ]
      })
    });
    clearTimeout(timer);
    if (!res.ok) return { ok: false, reason: `识别服务繁忙 (${res.status})` };
    const json = await res.json();
    const content = json?.choices?.[0]?.message?.content || '';
    const parsed = extractJson(content);
    if (parsed && parsed.name && Number(parsed.cal) > 0) {
      return {
        ok: true,
        name: String(parsed.name).slice(0, 24),
        cal: Math.round(Number(parsed.cal)),
        p: Math.round(Number(parsed.p) || 20),
        c: Math.round(Number(parsed.c) || 45),
        f: Math.round(Number(parsed.f) || 14)
      };
    }
    return { ok: false, reason: '未能识别菜品，请手动微调' };
  } catch (e) {
    clearTimeout(timer);
    return { ok: false, reason: '网络超时，可手动微调' };
  }
}

export async function estimateFoodText(query) {
  const apiKey = await getDeepSeekKey();
  if (!apiKey) return fallbackFoodEstimate(query);

  try {
    const res = await fetch(DEEPSEEK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: DEEPSEEK_MODEL,
        max_tokens: 800,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'user',
            content: `估算这份中国常见餐食「${query}」的热量与三大营养素，只输出JSON：{"name":"${query}","cal":数字,"p":数字,"c":数字,"f":数字}`
          }
        ]
      })
    });
    if (res.ok) {
      const json = await res.json();
      const parsed = extractJson(json?.choices?.[0]?.message?.content || '');
      if (parsed && Number(parsed.cal) > 0) {
        return {
          ok: true,
          name: parsed.name || query,
          cal: Math.round(Number(parsed.cal)),
          p: Math.round(Number(parsed.p) || 20),
          c: Math.round(Number(parsed.c) || 50),
          f: Math.round(Number(parsed.f) || 14)
        };
      }
    }
  } catch (e) {}
  return fallbackFoodEstimate(query);
}

function fallbackFoodEstimate(text) {
  const t = String(text || '');
  const rules = [
    ['牛肉面', 580, 28, 76, 16], ['麻辣烫', 540, 32, 52, 20], ['鸡胸', 165, 31, 2, 3],
    ['米饭', 230, 4, 52, 1], ['拿铁', 130, 7, 11, 6], ['美式', 15, 0, 2, 0],
    ['奶茶', 380, 5, 58, 14], ['鸡蛋', 78, 7, 1, 5], ['汉堡', 520, 26, 46, 24],
    ['火锅', 680, 42, 36, 38], ['沙拉', 280, 20, 22, 12], ['包子', 220, 8, 34, 6],
    ['酸奶', 120, 8, 14, 3], ['香蕉', 105, 1, 27, 0], ['煎饼', 460, 16, 62, 16]
  ];
  for (const [kw, cal, p, c, f] of rules) {
    if (t.includes(kw)) return { ok: true, name: t, cal, p, c, f };
  }
  return { ok: true, name: t || '自定义餐食', cal: 420, p: 22, c: 48, f: 14 };
}
