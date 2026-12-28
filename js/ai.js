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

function toNonNegInt(val, fallback = 0) {
  if (val === null || val === undefined || val === '') return fallback;
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.round(n));
}

function sanitizeFoodNutrition(parsed, fallbackName = '日常餐食') {
  const name = String(parsed?.name || fallbackName).trim().slice(0, 24);
  let cal = toNonNegInt(parsed?.cal, 0);
  let p = toNonNegInt(parsed?.p, 0);
  let c = toNonNegInt(parsed?.c, 0);
  let f = toNonNegInt(parsed?.f, 0);

  // 针对纯饮品（美式/黑咖啡/无糖茶/零度等）做物理常识兜底
  const isZeroDrink = /美式|黑咖啡|冰美|冷萃|手冲|无糖茶|乌龙茶|绿茶|红茶|普洱|零度|无糖可乐|气泡水|苏打水|白开水|矿泉水/.test(name)
    && !/拿铁|摩卡|卡布奇诺|玛奇朵|奶盖|生椰|厚乳|糖|蜜|蛋糕|面包|三明治|饭|面|肉/.test(name);
  if (isZeroDrink) {
    cal = Math.min(cal, 20);
    p = 0;
    c = Math.min(c, 4);
    f = 0;
  }

  // 能量守恒合理性校验：若总热量与 4p+4c+9f 严重冲突且热量很小，按热量等比缩放防止离谱值
  const macroCal = p * 4 + c * 4 + f * 9;
  if (cal <= 5) {
    if (macroCal > 24) { p = 0; c = 0; f = 0; }
  } else if (macroCal > cal * 1.65 + 30) {
    const ratio = cal / macroCal;
    p = Math.max(0, Math.round(p * ratio));
    c = Math.max(0, Math.round(c * ratio));
    f = Math.max(0, Math.round(f * ratio));
  }

  return { name, cal, p, c, f };
}

export async function recognizeFoodPhoto(dataUrl) {
  const apiKey = await getDeepSeekKey();
  if (!apiKey) {
    return { ok: false, reason: '未配置 AI 密钥，请先在「我的」中填入或同步' };
  }

  const prompt = `你是严谨的中国饮食营养师。请识别这张餐食照片里的食物并按常见一份估算总热量和三大营养素。
注意：
1. 若是纯美式/黑咖啡/无糖茶/气泡水等几乎无蛋白无脂肪饮品，p 和 f 必须写 0，cal 通常为 0~15。
2. 必须满足能量基本守恒：4*p + 4*c + 9*f ≈ cal。
3. 没有的营养素必须如实写 0，不要编造。
严格只输出一个JSON对象：{"name":"简洁菜名(12字以内)","cal":非负整数,"p":蛋白质克数(非负整数),"c":碳水克数(非负整数),"f":脂肪克数(非负整数)}`;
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
    if (parsed && parsed.name && parsed.cal !== undefined && parsed.cal !== null && Number.isFinite(Number(parsed.cal))) {
      return { ok: true, ...sanitizeFoodNutrition(parsed, '拍照餐食') };
    }
    return { ok: false, reason: '未能识别菜品，请手动微调' };
  } catch (e) {
    clearTimeout(timer);
    return { ok: false, reason: '网络超时，可手动微调' };
  }
}

export async function estimateFoodText(query) {
  const cleanQ = String(query || '').trim();
  const apiKey = await getDeepSeekKey();
  if (!apiKey) return fallbackFoodEstimate(cleanQ);

  const prompt = `你是严谨的中国饮食营养师。请估算这份食物「${cleanQ}」的热量与三大营养素。
注意：
1. 若是美式咖啡/黑咖啡/无糖茶/零度可乐/苏打水等，cal 为 0~15，p=0，f=0。
2. 没有的营养素必须如实写 0，绝不可填默认正数。
3. 必须满足能量基本守恒：4*p + 4*c + 9*f ≈ cal。
严格只输出JSON：{"name":"${cleanQ}","cal":非负整数,"p":非负整数,"c":非负整数,"f":非负整数}`;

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
        messages: [{ role: 'user', content: prompt }]
      })
    });
    if (res.ok) {
      const json = await res.json();
      const parsed = extractJson(json?.choices?.[0]?.message?.content || '');
      if (parsed && parsed.cal !== undefined && parsed.cal !== null && Number.isFinite(Number(parsed.cal))) {
        return { ok: true, ...sanitizeFoodNutrition({ ...parsed, name: parsed.name || cleanQ }, cleanQ) };
      }
    }
  } catch (e) {}
  return fallbackFoodEstimate(cleanQ);
}

function fallbackFoodEstimate(text) {
  const t = String(text || '');
  const rules = [
    ['冰美式', 10, 0, 2, 0], ['美式', 10, 0, 2, 0], ['黑咖啡', 10, 0, 2, 0],
    ['冷萃', 10, 0, 2, 0], ['手冲', 8, 0, 1, 0],
    ['零度', 0, 0, 0, 0], ['无糖可乐', 0, 0, 0, 0], ['无糖茶', 0, 0, 0, 0],
    ['乌龙茶', 0, 0, 0, 0], ['绿茶', 0, 0, 0, 0], ['气泡水', 0, 0, 0, 0],
    ['牛肉面', 580, 28, 76, 16], ['麻辣烫', 540, 32, 52, 20], ['鸡胸', 165, 31, 2, 3],
    ['米饭', 230, 4, 52, 1], ['拿铁', 130, 7, 11, 6], ['生椰', 220, 4, 24, 12],
    ['豆浆', 75, 7, 5, 3], ['纯牛奶', 160, 8, 12, 9], ['蛋白粉', 120, 24, 3, 1],
    ['奶茶', 380, 5, 58, 14], ['鸡蛋', 78, 7, 1, 5], ['水煮蛋', 78, 7, 1, 5],
    ['茶叶蛋', 80, 7, 1, 5], ['汉堡', 520, 26, 46, 24], ['火锅', 680, 42, 36, 38],
    ['沙拉', 280, 20, 22, 12], ['包子', 220, 8, 34, 6], ['酸奶', 120, 8, 14, 3],
    ['香蕉', 105, 1, 27, 0], ['苹果', 85, 0, 22, 0], ['黄瓜', 30, 1, 6, 0],
    ['番茄', 35, 1, 7, 0], ['玉米', 140, 4, 30, 1], ['红薯', 150, 2, 35, 0],
    ['紫薯', 145, 3, 33, 0], ['煎饼', 460, 16, 62, 16]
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

