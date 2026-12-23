/**
 * 原创治愈系拟人萌宠与轻插画 SVG 库（Grow 风格陪伴感，支持眨眼与轻盈呼吸动效）
 */

// 1. 中心能量小太阳宝宝（随今日进度切换表情：happy / energetic / over）
export function mascotSunBuddy(mood = 'happy') {
  const cheek = '#FF8FA3';
  const mouth =
    mood === 'over'
      ? '<path d="M 43 57 Q 50 53 57 57" fill="none" stroke="#5A3310" stroke-width="3.2" stroke-linecap="round"/>'
      : mood === 'energetic'
      ? '<path d="M 41 53 Q 50 64 59 53 Z" fill="#FF6B6B" stroke="#5A3310" stroke-width="2.5" stroke-linejoin="round"/>'
      : '<path d="M 42 54 Q 50 62 58 54" fill="none" stroke="#5A3310" stroke-width="3.2" stroke-linecap="round"/>';

  return `
    <svg class="mascot-svg mascot-bob" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <radialGradient id="mbSun" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#FFF4A3"/>
          <stop offset="55%" stop-color="#FFD046"/>
          <stop offset="100%" stop-color="#FF9F1C"/>
        </radialGradient>
      </defs>
      <!-- 头顶嫩芽 -->
      <path d="M 50 18 Q 52 7 63 9 Q 61 19 50 20" fill="#4ADE80" stroke="#16A34A" stroke-width="2"/>
      <path d="M 50 18 Q 45 9 37 12 Q 40 20 50 20" fill="#86EFAC" stroke="#16A34A" stroke-width="2"/>
      <!-- 圆润小太阳身体 -->
      <circle cx="50" cy="54" r="34" fill="url(#mbSun)"/>
      <!-- 顶部高光 -->
      <ellipse cx="38" cy="36" rx="11" ry="6" transform="rotate(-24 38 36)" fill="#FFFFFF" opacity="0.55"/>
      <!-- 腮红 -->
      <ellipse cx="31" cy="55" rx="6" ry="3.8" fill="${cheek}" opacity="0.72"/>
      <ellipse cx="69" cy="55" rx="6" ry="3.8" fill="${cheek}" opacity="0.72"/>
      <!-- 眨眼动画 -->
      <g class="mascot-eyes">
        <circle cx="38" cy="47" r="4.2" fill="#3D2310"/>
        <circle cx="39.5" cy="45.5" r="1.5" fill="#FFF"/>
        <circle cx="62" cy="47" r="4.2" fill="#3D2310"/>
        <circle cx="63.5" cy="45.5" r="1.5" fill="#FFF"/>
      </g>
      ${mouth}
    </svg>
  `;
}

// 2. 训练萌宠：举铁小橘熊 / 游泳小水獭 / 伸懒腰云朵
export function mascotWorkout(type = 'push') {
  if (type === 'rest') {
    return `
      <svg class="mascot-svg mascot-bob" viewBox="0 0 96 96" aria-hidden="true">
        <defs>
          <linearGradient id="mwCloud" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="100%" stop-color="#DCEEFF"/>
          </linearGradient>
        </defs>
        <path d="M 24 66 H 72 C 81 66 86 60 86 52 C 86 45 81 40 74 39 C 72 28 62 21 50 21 C 37 21 27 29 25 40 C 17 41 12 47 12 54 C 12 61 17 66 24 66 Z" fill="url(#mwCloud)" stroke="#93C5FD" stroke-width="2.5"/>
        <path d="M 38 48 Q 42 44 46 48" fill="none" stroke="#3B5B8A" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M 54 48 Q 58 44 62 48" fill="none" stroke="#3B5B8A" stroke-width="2.8" stroke-linecap="round"/>
        <ellipse cx="34" cy="54" rx="4.5" ry="2.8" fill="#FDA4AF" opacity="0.7"/>
        <ellipse cx="66" cy="54" rx="4.5" ry="2.8" fill="#FDA4AF" opacity="0.7"/>
        <path d="M 46 55 Q 50 59 54 55" fill="none" stroke="#3B5B8A" stroke-width="2.6" stroke-linecap="round"/>
        <text x="72" y="28" font-size="13" font-weight="800" fill="#60A5FA">z</text>
        <text x="80" y="20" font-size="10" font-weight="800" fill="#93C5FD">z</text>
      </svg>
    `;
  }
  return `
    <svg class="mascot-svg mascot-bob" viewBox="0 0 96 96" aria-hidden="true">
      <!-- 小哑铃 -->
      <rect x="16" y="22" width="64" height="6" rx="3" fill="#475569"/>
      <rect x="12" y="15" width="11" height="20" rx="4" fill="#1E293B"/>
      <rect x="73" y="15" width="11" height="20" rx="4" fill="#1E293B"/>
      <!-- 小橘熊耳朵 -->
      <circle cx="30" cy="40" r="9" fill="#FB923C"/>
      <circle cx="66" cy="40" r="9" fill="#FB923C"/>
      <circle cx="30" cy="40" r="4.5" fill="#FED7AA"/>
      <circle cx="66" cy="40" r="4.5" fill="#FED7AA"/>
      <!-- 小橘熊脸 -->
      <circle cx="48" cy="56" r="24" fill="#FDBA74"/>
      <ellipse cx="48" cy="63" rx="11" ry="8" fill="#FFF7ED"/>
      <!-- 运动发带 -->
      <path d="M 26 48 Q 48 42 70 48" fill="none" stroke="#EF4444" stroke-width="6" stroke-linecap="round"/>
      <g class="mascot-eyes">
        <circle cx="39" cy="56" r="3.4" fill="#291509"/>
        <circle cx="57" cy="56" r="3.4" fill="#291509"/>
      </g>
      <circle cx="48" cy="60" r="2.8" fill="#431407"/>
      <path d="M 44 65 Q 48 69 52 65" fill="none" stroke="#431407" stroke-width="2.4" stroke-linecap="round"/>
      <ellipse cx="32" cy="61" rx="4.5" ry="2.8" fill="#FB7185" opacity="0.65"/>
      <ellipse cx="64" cy="61" rx="4.5" ry="2.8" fill="#FB7185" opacity="0.65"/>
    </svg>
  `;
}

// 3. 饮食小团子：元气牛油果/饭团
export function mascotDiet() {
  return `
    <svg class="mascot-svg mascot-bob" viewBox="0 0 96 96" aria-hidden="true">
      <!-- 牛油果外层 -->
      <path d="M 48 14 C 66 14 78 36 78 58 C 78 75 65 86 48 86 C 31 86 18 75 18 58 C 18 36 30 14 48 14 Z" fill="#4ADE80"/>
      <path d="M 48 21 C 62 21 71 39 71 57 C 71 71 61 79 48 79 C 35 79 25 71 25 57 C 25 39 34 21 48 21 Z" fill="#DCFCE7"/>
      <!-- 暖棕果核肚肚 -->
      <circle cx="48" cy="60" r="14" fill="#D97706"/>
      <ellipse cx="44" cy="55" rx="4.5" ry="2.8" transform="rotate(-25 44 55)" fill="#FDE68A" opacity="0.65"/>
      <!-- 可爱小脸 -->
      <g class="mascot-eyes">
        <circle cx="40" cy="40" r="3.2" fill="#14532D"/>
        <circle cx="56" cy="40" r="3.2" fill="#14532D"/>
      </g>
      <ellipse cx="34" cy="44" rx="4" ry="2.5" fill="#FB7185" opacity="0.7"/>
      <ellipse cx="62" cy="44" rx="4" ry="2.5" fill="#FB7185" opacity="0.7"/>
      <path d="M 44 43 Q 48 47 52 43" fill="none" stroke="#14532D" stroke-width="2.4" stroke-linecap="round"/>
    </svg>
  `;
}

// 4. 双人贴贴小团子（老公 + 媳妇）
export function mascotCouple() {
  return `
    <svg class="mascot-svg" viewBox="0 0 112 68" aria-hidden="true">
      <!-- 左边小蓝团 -->
      <circle cx="34" cy="40" r="21" fill="#93C5FD"/>
      <circle cx="28" cy="37" r="2.8" fill="#1E3A8A"/>
      <circle cx="40" cy="37" r="2.8" fill="#1E3A8A"/>
      <path d="M 31 44 Q 34 47 37 44" fill="none" stroke="#1E3A8A" stroke-width="2.2" stroke-linecap="round"/>
      <ellipse cx="24" cy="42" rx="3.8" ry="2.3" fill="#FDA4AF" opacity="0.75"/>
      <!-- 右边小粉团 -->
      <circle cx="78" cy="40" r="21" fill="#FBCFE8"/>
      <circle cx="72" cy="37" r="2.8" fill="#831843"/>
      <circle cx="84" cy="37" r="2.8" fill="#831843"/>
      <path d="M 75 44 Q 78 47 81 44" fill="none" stroke="#831843" stroke-width="2.2" stroke-linecap="round"/>
      <ellipse cx="88" cy="42" rx="3.8" ry="2.3" fill="#FB7185" opacity="0.6"/>
      <!-- 中间跳动小爱心 -->
      <path class="heart-pulse" d="M 56 26 C 56 21 49 18 47 23 C 45 28 56 35 56 35 C 56 35 67 28 65 23 C 63 18 56 21 56 26 Z" fill="#FF6B8B"/>
    </svg>
  `;
}

// 5. 游泳小水滴徽章
export function mascotSwim() {
  return `
    <svg class="mascot-svg mascot-bob" viewBox="0 0 80 80" aria-hidden="true">
      <path d="M 40 10 C 56 30 66 42 66 54 C 66 68 54 76 40 76 C 26 76 14 68 14 54 C 14 42 24 30 40 10 Z" fill="#38BDF8"/>
      <ellipse cx="30" cy="46" rx="5" ry="9" transform="rotate(18 30 46)" fill="#E0F2FE" opacity="0.55"/>
      <circle cx="33" cy="54" r="3.2" fill="#0C4A6E"/>
      <circle cx="47" cy="54" r="3.2" fill="#0C4A6E"/>
      <path d="M 36 61 Q 40 65 44 61" fill="none" stroke="#0C4A6E" stroke-width="2.5" stroke-linecap="round"/>
    </svg>
  `;
}

// 6. 成长小星星奖杯
export function mascotStar() {
  return `
    <svg class="mascot-svg mascot-bob" viewBox="0 0 88 88" aria-hidden="true">
      <path d="M 44 10 L 53 31 L 76 33 L 58 48 L 64 71 L 44 59 L 24 71 L 30 48 L 12 33 L 35 31 Z" fill="#FCD34D" stroke="#F59E0B" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="38" cy="43" r="3" fill="#78350F"/>
      <circle cx="50" cy="43" r="3" fill="#78350F"/>
      <path d="M 40 49 Q 44 53 48 49" fill="none" stroke="#78350F" stroke-width="2.4" stroke-linecap="round"/>
    </svg>
  `;
}
