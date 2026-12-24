/**
 * LightFit v2.0 统一视觉插画体系：
 * - 3D 哑光几何雕塑（对标 Daily challenge 紫卡破框视觉）
 * - 极简炭黑细线 + 错位马卡龙色块（对标 0101 视频 & 兜兜有米健康屏）
 * - 双人击掌庆祝插画（对标 Great Job! 激励屏）
 */

// 1. 紫色 Hero 大卡右侧：3D 哑光圆环雕塑（多巴胺橙/炭黑/奶油黄/冰蓝叠层）
export function artHeroRings() {
  return `
    <svg class="hero-3d-svg" viewBox="0 0 150 150" aria-hidden="true">
      <defs>
        <linearGradient id="cOrange" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FFB443"/>
          <stop offset="100%" stop-color="#F26B2E"/>
        </linearGradient>
        <linearGradient id="cDark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#3F3F46"/>
          <stop offset="100%" stop-color="#141418"/>
        </linearGradient>
        <linearGradient id="cCream" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FEF3C7"/>
          <stop offset="100%" stop-color="#E5C07B"/>
        </linearGradient>
        <linearGradient id="cBlue" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#BAE6FD"/>
          <stop offset="100%" stop-color="#60A5FA"/>
        </linearGradient>
        <filter id="clayDrop" x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="#312066" flood-opacity="0.28"/>
        </filter>
      </defs>
      <g filter="url(#clayDrop)">
        <!-- 底层冰蓝圆环 -->
        <circle cx="62" cy="84" r="24" fill="none" stroke="url(#cBlue)" stroke-width="18"/>
        <!-- 右侧炭黑圆环 -->
        <circle cx="104" cy="72" r="26" fill="none" stroke="url(#cDark)" stroke-width="20"/>
        <!-- 顶部暖橙圆环 -->
        <circle cx="88" cy="38" r="22" fill="none" stroke="url(#cOrange)" stroke-width="17"/>
        <!-- 底部奶油圆环 -->
        <circle cx="88" cy="112" r="21" fill="none" stroke="url(#cCream)" stroke-width="16"/>
      </g>
    </svg>
  `;
}

// 2. 细线 + 错位色块插画：训练哑铃
export function artFineWorkout(isRest = false) {
  if (isRest) {
    return `
      <svg class="fine-art" viewBox="0 0 110 90" aria-hidden="true">
        <circle cx="64" cy="48" r="26" fill="#FFFFFF" opacity="0.55"/>
        <circle cx="44" cy="54" r="18" fill="#FEF08A" opacity="0.72"/>
        <path d="M 28 62 H 82 C 90 62 95 57 95 50 C 95 44 90 39 83 38 C 81 28 72 22 61 22 C 50 22 41 29 39 39 C 31 40 26 45 26 52 C 26 58 28 62 28 62 Z" fill="none" stroke="#18181B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M 48 45 Q 52 49 56 45 M 64 45 Q 68 49 72 45" fill="none" stroke="#18181B" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M 86 24 L 94 24 L 86 32 L 94 32" fill="none" stroke="#18181B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `;
  }
  return `
    <svg class="fine-art" viewBox="0 0 110 90" aria-hidden="true">
      <!-- 错位高光色块 -->
      <rect x="24" y="34" width="66" height="30" rx="15" fill="#FFFFFF" opacity="0.52" transform="rotate(-12 57 49)"/>
      <circle cx="80" cy="30" r="14" fill="#FDE047" opacity="0.75"/>
      <!-- 极简黑线哑铃 -->
      <g transform="rotate(-16 55 48)" stroke="#18181B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <line x1="28" y1="48" x2="82" y2="48"/>
        <rect x="18" y="32" width="10" height="32" rx="4" fill="#FFFFFF"/>
        <rect x="10" y="38" width="8" height="20" rx="3"/>
        <rect x="82" y="32" width="10" height="32" rx="4" fill="#FFFFFF"/>
        <rect x="92" y="38" width="8" height="20" rx="3"/>
      </g>
      <!-- 动感星芒 -->
      <path d="M 24 22 L 24 14 M 18 24 L 12 19 M 31 24 L 36 19" stroke="#18181B" stroke-width="2" stroke-linecap="round"/>
    </svg>
  `;
}

// 3. 细线 + 错位色块插画：轻食能量碗
export function artFineDiet() {
  return `
    <svg class="fine-art" viewBox="0 0 100 84" aria-hidden="true">
      <circle cx="62" cy="36" r="20" fill="#FFFFFF" opacity="0.62"/>
      <circle cx="42" cy="40" r="14" fill="#BAE6FD" opacity="0.9"/>
      <!-- 极简细线餐碗 -->
      <path d="M 20 44 H 80 C 78 63 65 72 50 72 C 35 72 22 63 20 44 Z" fill="#FFFFFF" fill-opacity="0.7" stroke="#18181B" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M 38 72 L 36 77 H 64 L 62 72" fill="none" stroke="#18181B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- 碗中牛油果/食材线稿 -->
      <path d="M 32 44 C 32 32 44 26 52 34" fill="none" stroke="#18181B" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M 52 44 C 54 31 66 28 70 44" fill="none" stroke="#18181B" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="54" cy="22" r="4" fill="#FDE047" stroke="#18181B" stroke-width="2"/>
    </svg>
  `;
}

// 4. 计划页巨型卡片右侧细线+色块插画（推/拉/腿/有氧）
export function artPlanCard(key) {
  const palette = {
    push: { c1: '#FBC676', c2: '#FDE68A' },
    pull: { c1: '#B3DCF9', c2: '#DDD6FE' },
    legs: { c1: '#B7F0C8', c2: '#A7F3D0' },
    cardio: { c1: '#F9A8D4', c2: '#FBCFE8' }
  }[key] || { c1: '#E4E4E7', c2: '#F4F4F5' };

  return `
    <svg class="plan-big-art" viewBox="0 0 120 110" aria-hidden="true">
      <rect x="28" y="24" width="68" height="62" rx="20" fill="${palette.c1}" opacity="0.82" transform="rotate(8 62 55)"/>
      <circle cx="40" cy="34" r="18" fill="${palette.c2}" opacity="0.88"/>
      <g stroke="#18181B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none">
        ${key === 'cardio' ? `
          <path d="M 24 62 Q 40 42 56 62 T 92 62"/>
          <circle cx="58" cy="38" r="12" fill="#FFFFFF"/>
          <path d="M 54 38 L 57 41 L 63 35"/>
        ` : key === 'legs' ? `
          <circle cx="62" cy="30" r="8" fill="#FFFFFF"/>
          <path d="M 42 48 H 82 M 62 38 V 62 L 46 84 M 62 62 L 78 84"/>
        ` : `
          <line x1="30" y1="58" x2="90" y2="46"/>
          <rect x="22" y="44" width="10" height="28" rx="4" fill="#FFFFFF" transform="rotate(-11 27 58)"/>
          <rect x="88" y="32" width="10" height="28" rx="4" fill="#FFFFFF" transform="rotate(-11 93 46)"/>
          <path d="M 54 30 L 60 22 L 66 30"/>
        `}
      </g>
    </svg>
  `;
}

// 5. 全屏庆祝页：双人击掌插画（直接致敬 0101 视频 Great Job! 屏）
export function artHighFive() {
  return `
    <svg class="celebrate-svg" viewBox="0 0 260 210" aria-hidden="true">
      <!-- 辐射星芒与装饰花瓣 -->
      <path d="M 42 36 L 48 52 L 64 54 L 51 64 L 55 80 L 42 71 L 29 80 L 33 64 L 20 54 L 36 52 Z" fill="#B9A7F8"/>
      <path d="M 218 28 L 226 48 L 246 50 L 230 62 L 235 82 L 218 71 L 201 82 L 206 62 L 190 50 L 210 48 Z" fill="#4ADE80"/>
      <circle cx="130" cy="40" r="8" fill="#FBC676"/>
      <circle cx="66" cy="166" r="10" fill="#F9A8D4"/>

      <!-- 击掌闪光线 -->
      <path d="M 130 62 V 76 M 114 68 L 122 78 M 146 68 L 138 78" stroke="#18181B" stroke-width="3" stroke-linecap="round"/>

      <!-- 左边人物（老公） -->
      <g>
        <rect x="64" y="132" width="44" height="46" rx="18" fill="#3B82F6"/>
        <circle cx="86" cy="106" r="22" fill="#FED7AA"/>
        <path d="M 66 98 C 68 80 104 80 106 98 Z" fill="#18181B"/>
        <circle cx="79" cy="106" r="2.6" fill="#18181B"/>
        <circle cx="93" cy="106" r="2.6" fill="#18181B"/>
        <path d="M 82 114 Q 86 118 90 114" fill="none" stroke="#18181B" stroke-width="2.4" stroke-linecap="round"/>
        <!-- 抬手击掌 -->
        <path d="M 104 142 Q 122 122 126 96" fill="none" stroke="#3B82F6" stroke-width="14" stroke-linecap="round"/>
        <circle cx="127" cy="92" r="8" fill="#FED7AA"/>
      </g>

      <!-- 右边人物（媳妇） -->
      <g>
        <circle cx="152" cy="96" r="13" fill="#18181B"/>
        <circle cx="196" cy="96" r="13" fill="#18181B"/>
        <rect x="152" y="132" width="44" height="46" rx="18" fill="#B9A7F8"/>
        <circle cx="174" cy="106" r="22" fill="#FDE6D2"/>
        <path d="M 154 98 C 158 82 190 82 194 98 Z" fill="#18181B"/>
        <circle cx="167" cy="106" r="2.6" fill="#18181B"/>
        <circle cx="181" cy="106" r="2.6" fill="#18181B"/>
        <path d="M 170 114 Q 174 118 178 114" fill="none" stroke="#18181B" stroke-width="2.4" stroke-linecap="round"/>
        <!-- 抬手击掌 -->
        <path d="M 156 142 Q 138 122 134 96" fill="none" stroke="#B9A7F8" stroke-width="14" stroke-linecap="round"/>
        <circle cx="133" cy="92" r="8" fill="#FDE6D2"/>
      </g>
    </svg>
  `;
}
