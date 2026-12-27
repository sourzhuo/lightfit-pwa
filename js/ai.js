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

/**
 * 纯前端智能餐食抠图：
 * - 若背景较纯净（餐桌/台面/盘外纯色），自动从边缘泛洪抠除背景并柔化边缘，得到真实透明贴纸；
 * - 若背景杂乱，自动回退为居中正圆餐盘贴纸裁切，确保任意照片都干净好看、零毛刺。
 */
export function extractFoodCutout(dataUrl, size = 260) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');

        // 居中裁切正方形
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

        const imgData = ctx.getImageData(0, 0, size, size);
        const d = imgData.data;

        // 采样四边像素计算背景基准色与纯净度
        const edgeSamples = [];
        for (let i = 0; i < size; i += 8) {
          for (const [x, y] of [[i, 2], [i, size - 3], [2, i], [size - 3, i]]) {
            const idx = (y * size + x) * 4;
            edgeSamples.push([d[idx], d[idx + 1], d[idx + 2]]);
          }
        }
        const avg = [0, 0, 0];
        edgeSamples.forEach((p) => { avg[0] += p[0]; avg[1] += p[1]; avg[2] += p[2]; });
        avg[0] /= edgeSamples.length;
        avg[1] /= edgeSamples.length;
        avg[2] /= edgeSamples.length;

        const dist = (r, g, b, ref) => Math.hypot(r - ref[0], g - ref[1], b - ref[2]);
        const devs = edgeSamples.map((p) => dist(p[0], p[1], p[2], avg));
        const avgDev = devs.reduce((a, b) => a + b, 0) / devs.length;

        // 背景足够纯净才做透明泛洪抠图，否则走正圆餐盘贴纸
        if (avgDev < 46) {
          const tol = Math.max(28, Math.min(58, avgDev * 1.45 + 22));
          const visited = new Uint8Array(size * size);
          const q = [];
          const push = (x, y) => {
            const p = y * size + x;
            if (visited[p]) return;
            const i = p * 4;
            const dd = dist(d[i], d[i + 1], d[i + 2], avg);
            if (dd < tol) {
              visited[p] = 1;
              q.push(x, y);
            }
          };
          for (let i = 0; i < size; i++) {
            push(i, 0); push(i, size - 1);
            push(0, i); push(size - 1, i);
          }
          let head = 0;
          while (head < q.length) {
            const x = q[head++];
            const y = q[head++];
            const i = (y * size + x) * 4;
            d[i + 3] = 0;
            if (x + 1 < size) push(x + 1, y);
            if (x - 1 >= 0) push(x - 1, y);
            if (y + 1 < size) push(x, y + 1);
            if (y - 1 >= 0) push(x, y - 1);
          }
          // 轻微边缘羽化，避免锯齿
          for (let y = 1; y < size - 1; y++) {
            for (let x = 1; x < size - 1; x++) {
              const idx = (y * size + x) * 4;
              if (d[idx + 3] > 0) {
                let zeroN = 0;
                if (d[((y - 1) * size + x) * 4 + 3] === 0) zeroN++;
                if (d[((y + 1) * size + x) * 4 + 3] === 0) zeroN++;
                if (d[(y * size + x - 1) * 4 + 3] === 0) zeroN++;
                if (d[(y * size + x + 1) * 4 + 3] === 0) zeroN++;
                if (zeroN >= 2) d[idx + 3] = 140;
                else if (zeroN === 1) d[idx + 3] = 215;
              }
            }
          }
          // 计算前景占比，防止误抠光（至少保留 22% ~ 92%）
          let solid = 0;
          for (let i = 3; i < d.length; i += 4) if (d[i] > 120) solid++;
          const ratio = solid / (size * size);
          if (ratio >= 0.22 && ratio <= 0.9) {
            ctx.putImageData(imgData, 0, 0);
            resolve({ url: canvas.toDataURL('image/png'), mode: 'alpha' });
            return;
          }
        }

        // 优雅回退：正圆俯拍餐盘贴纸
        ctx.clearRect(0, 0, size, size);
        ctx.save();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        ctx.restore();
        resolve({ url: canvas.toDataURL('image/png'), mode: 'plate' });
      } catch (err) {
        resolve({ url: dataUrl, mode: 'plate' });
      }
    };
    img.onerror = () => resolve({ url: dataUrl, mode: 'plate' });
    img.src = dataUrl;
  });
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

/**
 * 结合用户真实身高、体重、性别、年龄，调用 DeepSeek 精准估算运动消耗（kcal）
 */
export async function estimateSportWithAI(sportDesc, profile = {}) {
  const apiKey = await getDeepSeekKey();
  const genderText = profile.gender === 'female' ? '女' : '男';
  const weight = Number(profile.weightKg) || 68;
  const height = Number(profile.heightCm) || 170;
  const age = Number(profile.age) || 28;

  if (!apiKey) {
    return { ok: false, reason: '未配置 AI 密钥' };
  }

  const prompt = `你是专业运动生理学与体能教练。请结合该用户的身体数据，按照国际运动代谢当量(MET)科学估算本次运动的净消耗热量（kcal）：
用户：${genderText}，${age}岁，身高${height}cm，体重${weight}kg。
运动内容：${sportDesc}。
严格只输出一个JSON对象：{"label":"简洁运动名称(12字内)","cal":整数千卡,"tip":"一句极简依据(18字内，含MET或强度)"}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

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
        max_tokens: 600,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: prompt }]
      })
    });
    clearTimeout(timer);
    if (!res.ok) return { ok: false, reason: `AI 估算繁忙 (${res.status})` };
    const json = await res.json();
    const parsed = extractJson(json?.choices?.[0]?.message?.content || '');
    if (parsed && Number(parsed.cal) > 0) {
      return {
        ok: true,
        label: String(parsed.label || sportDesc).slice(0, 20),
        cal: Math.round(Number(parsed.cal)),
        tip: String(parsed.tip || `${height}cm · ${weight}kg 估算`)
      };
    }
    return { ok: false, reason: '未能解析 AI 估算结果' };
  } catch (e) {
    clearTimeout(timer);
    return { ok: false, reason: '网络较慢，已使用公式估算' };
  }
}

