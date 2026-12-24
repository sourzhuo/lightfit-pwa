/**
 * 轻衡 LightFit PWA 主应用逻辑
 */
import {
  THEMES, getCurrentBg, SPLIT_MODES, BODY_PARTS,
  EXERCISE_LIBRARY, EXERCISE_MAP, buildWorkoutItem,
  RECOMMENDED_MEALS, QUICK_FAVORITES, EXTRA_WORKOUTS,
  SWIM_STROKES, calcSwimKcal, estimateSportKcal
} from './data.js';
import {
  ROLES, getRole, setRole, getState, saveState,
  getTodaySummary, getTodayPlanIndex, getTodayDowLabel, getTodayDateStr,
  updateProfile, addFoodLog, removeFoodLog, addBurnCal, setMyNote,
  syncToCloud, fetchPartnerFromCloud, getCachedPartner, saveDeepSeekKeyLocal
} from './store.js';
import { compressImageFile, recognizeFoodPhoto, estimateFoodText, estimateSportWithAI } from './ai.js';
import { mascotSunBuddy, mascotWorkout, mascotDiet, mascotCouple, mascotSwim, mascotStar } from './mascots.js';

const ui = {
  tab: 'today',
  showRecDropdown: false,
  recTab: getDefaultRecTab(),
  selectedDay: getTodayPlanIndex(),
  quickLogTab: 'diet', // 'diet' | 'exercise'
  mealType: getDefaultMealType(),
  draftFood: null, // { name, cal, p, c, f, thumb, oilOffset, statusMsg }
  sportPreset: 'swim', // 'swim' | 'run' | 'badminton' | 'bike' | 'custom'
  customSportName: '',
  sportVal: 45, // 分钟或米
  draftSport: null, // { label, cal, tip }
  swimStroke: 'breast',
  swimMode: 'time', // 'time' | 'distance'
  workoutKey: null,
  demoIdx: 0,
  demoFrame: 0,
  restSec: 0,
  showExPicker: false,
  pickerPart: '全部',
  lastRemainCal: null
};

let demoTimer = null;
let restTimer = null;
let toastTimer = null;

function getGreeting() {
  const h = new Date().getHours();
  if (h < 11) return '早安';
  if (h < 14) return '午安';
  if (h < 18) return '下午好';
  return '晚上好';
}

function getDefaultRecTab() {
  const h = new Date().getHours();
  if (h < 10) return 'breakfast';
  if (h < 15) return 'lunch';
  if (h < 21) return 'dinner';
  return 'snack';
}

function getDefaultMealType() {
  const h = new Date().getHours();
  if (h < 10) return '早餐';
  if (h < 14) return '午餐';
  if (h < 17) return '加餐';
  return '晚餐';
}

const TAB_TO_MEAL = { breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack: '加餐' };

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

function updateBackground() {
  const s = getState();
  const theme = getCurrentBg(s.bgIndex);
  document.body.dataset.theme = theme.id;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.content = theme.id === 'night' ? '#111318' : theme.id === 'isho' ? '#F8F5EE' : '#F4F6FB';
  }
}

const TAB_ORDER = ['today', 'plan', 'growth', 'profile'];
const TAB_TO_SLOT = { today: 0, plan: 1, growth: 2, profile: 3 };
let lastSliderSlot = 0;

function moveGlassSlider(slot, animate = true) {
  const slider = document.getElementById('tabGlassSlider');
  if (!slider) return;
  slider.classList.remove('dragging');
  if (!animate) {
    slider.style.transition = 'none';
    slider.style.transform = `translateX(${slot * 100}%) scale(1)`;
    requestAnimationFrame(() => { slider.style.transition = ''; });
  } else {
    slider.style.transform = `translateX(${slot * 100}%) scale(1)`;
  }
  lastSliderSlot = slot;
}

function spawnBurst(x, y, symbols = ['☀️', '✨', '💛', '🎉']) {
  for (let i = 0; i < 8; i++) {
    const el = document.createElement('div');
    el.className = 'burst-particle';
    el.textContent = symbols[i % symbols.length];
    const angle = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.4;
    const dist = 48 + Math.random() * 44;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    el.style.setProperty('--dy', `${Math.sin(angle) * dist - 22}px`);
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 950);
  }
}

function updateTabBar(animate = false) {
  document.querySelectorAll('.tab-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === ui.tab);
  });
  const slot = TAB_TO_SLOT[ui.tab] ?? 0;
  moveGlassSlider(slot, animate);
}

function spawnDissolve(rect) {
  const colors = ['#FF9F43', '#FF6B9D', '#8B7BFF', '#60A5FA', '#D1D5DB'];
  for (let i = 0; i < 18; i++) {
    const dot = document.createElement('div');
    dot.className = 'dissolve-dot';
    dot.style.left = `${rect.left + Math.random() * rect.width}px`;
    dot.style.top = `${rect.top + Math.random() * rect.height}px`;
    dot.style.background = colors[i % colors.length];
    dot.style.setProperty('--dx', `${(Math.random() - 0.5) * 90}px`);
    dot.style.setProperty('--dy', `${(Math.random() - 0.7) * 70}px`);
    document.body.appendChild(dot);
    setTimeout(() => dot.remove(), 700);
  }
}

function launchConfetti() {
  const colors = ['#FFE066', '#FF9F43', '#FF6B9D', '#8B7BFF', '#4ECDC4', '#60A5FA'];
  for (let i = 0; i < 28; i++) {
    const el = document.createElement('div');
    el.className = 'confetti-piece';
    el.style.left = `${10 + Math.random() * 80}vw`;
    el.style.background = colors[i % colors.length];
    el.style.setProperty('--dur', `${1.2 + Math.random() * 0.9}s`);
    el.style.setProperty('--drift', `${(Math.random() - 0.5) * 140}px`);
    el.style.setProperty('--rot', `${(Math.random() - 0.5) * 720}deg`);
    el.style.animationDelay = `${Math.random() * 0.25}s`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2400);
  }
}

function animateRollNumber(el, fromVal, toVal, duration = 520) {
  if (!el || fromVal === toVal) return;
  const start = performance.now();
  function frame(now) {
    const p = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(fromVal + (toVal - fromVal) * eased);
    if (p < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function render() {
  updateBackground();
  updateTabBar();
  const root = document.getElementById('appRoot');
  if (ui.tab === 'today') {
    const prev = ui.lastRemainCal;
    root.innerHTML = renderToday();
    const cur = getTodaySummary().remainCal;
    if (prev !== null && prev !== cur) {
      animateRollNumber(document.getElementById('heroRemainNum'), prev, cur);
    }
    ui.lastRemainCal = cur;
    bindFoodSwipes();
  } else if (ui.tab === 'plan') {
    root.innerHTML = renderPlan();
  } else if (ui.tab === 'growth') {
    root.innerHTML = renderGrowth();
    bindWeightScrubber();
  } else if (ui.tab === 'profile') {
    root.innerHTML = renderProfile();
  }
}

/* ==================== 1. 今日页（Grow 彩虹环 + 萌宠 Bento + 少字多图） ==================== */
function renderToday() {
  const s = getState();
  const summary = getTodaySummary();
  const todayWorkout = s.todayWorkoutKey ? s.workoutTemplates[s.todayWorkoutKey] : null;
  const todayIdx = getTodayPlanIndex();
  const dow = getTodayDowLabel();

  const totalBudget = Math.max(1, summary.targetCal + summary.burnCal);
  const ratio = Math.min(1, Math.max(0.05, summary.eatenCal / totalBudget));
  // 280° 彩虹圆环（r=88, 周长 ≈ 552.9, 280° ≈ 430）
  const arcLen = 430;
  const dashOffset = (arcLen * (1 - ratio)).toFixed(1);
  const mood = summary.isOver ? 'over' : (summary.burnCal > 0 || s.workoutStatus === 'done') ? 'energetic' : 'happy';

  const partner = getCachedPartner();
  const roleCfg = ROLES[getRole()] || ROLES.husband;
  const partnerSub = partner
    ? (partner.note ? `「${partner.note}」` : partner.statusText)
    : '点此互看今日动态';

  const recList = RECOMMENDED_MEALS[ui.recTab] || [];
  const isRest = s.workoutStatus === 'rest' || s.workoutStatus === 'postponed' || !todayWorkout;
  const workoutShort = isRest ? '休息日' : todayWorkout.title.split(' · ')[0];

  return `
    <!-- 顶部极简标题 + 工作日/周末切换 -->
    <div class="top-bar">
      <div class="top-title">今天 · ${dow}</div>
      <div class="mode-pill">
        <button class="${s.dayMode === 'workday' ? 'active' : ''}" data-action="setDayMode" data-mode="workday">工作日</button>
        <button class="${s.dayMode === 'weekend' ? 'active' : ''}" data-action="setDayMode" data-mode="weekend">周末</button>
      </div>
    </div>

    <!-- Grow 标志性 7 日迷你打卡圆环条 -->
    <div class="week-mini-strip anim-in">
      ${s.weekPlan.map((d, idx) => `
        <div class="wm-day ${idx === todayIdx ? 'today' : ''}">
          <span>${d.dow}</span>
          <div class="wm-ring">
            ${idx === todayIdx ? `<div class="wm-ring-in">${d.type}</div>` : `<span>${d.type}</span>`}
          </div>
        </div>
      `).join('')}
    </div>

    <!-- 主角级：Grow 彩虹发光环 + 眨眼小太阳萌宠 -->
    <div class="card rainbow-hero anim-in anim-d1">
      <div class="rainbow-stage">
        <svg class="rainbow-svg" viewBox="0 0 214 214">
          <defs>
            <linearGradient id="growRainbow" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#FFE066"/>
              <stop offset="32%" stop-color="#FF9F43"/>
              <stop offset="65%" stop-color="#FF6B9D"/>
              <stop offset="100%" stop-color="#7C6BFF"/>
            </linearGradient>
          </defs>
          <!-- 轨道底环 -->
          <path d="M 51 174 A 88 88 0 1 1 163 174"
                fill="none" stroke="rgba(154,162,177,0.18)" stroke-width="18" stroke-linecap="round"/>
          <!-- 彩虹进度弧 -->
          <path d="M 51 174 A 88 88 0 1 1 163 174"
                fill="none" stroke="url(#growRainbow)" stroke-width="18" stroke-linecap="round"
                stroke-dasharray="${arcLen}" stroke-dashoffset="${dashOffset}"
                style="transition: stroke-dashoffset 0.6s cubic-bezier(.22,1,.36,1);"/>
        </svg>
        <div class="rainbow-center">
          <div id="heroRemainNum" class="rainbow-num ${summary.isOver ? 'over' : ''}">${summary.remainCal}</div>
          <div class="rainbow-label">${summary.isOver ? '已超出 kcal' : '还可吃 kcal'}</div>
        </div>
        <div id="mascotBubble" class="mascot-bubble"></div>
        <div id="heroMascotBtn" class="hero-mascot-badge" data-action="tapMascot">${mascotSunBuddy(mood)}</div>
      </div>

      <div class="macro-pills">
        <div class="mp-box">
          <div class="mp-top"><span class="mp-k">蛋白</span><span class="mp-v">${summary.protein}g</span></div>
          <div class="mp-track"><div class="mp-fill c-blue" style="width:${summary.proteinPct}%"></div></div>
        </div>
        <div class="mp-box">
          <div class="mp-top"><span class="mp-k">碳水</span><span class="mp-v">${summary.carb}g</span></div>
          <div class="mp-track"><div class="mp-fill c-sun" style="width:${summary.carbPct}%"></div></div>
        </div>
        <div class="mp-box">
          <div class="mp-top"><span class="mp-k">脂肪</span><span class="mp-v">${summary.fat}g</span></div>
          <div class="mp-track"><div class="mp-fill c-pink" style="width:${summary.fatPct}%"></div></div>
        </div>
      </div>
    </div>

    <!-- 2 列萌宠粉彩 Bento 卡（训练 + 消耗，少字多图） -->
    <div class="bento-2 anim-in anim-d2">
      <div class="bento-tile ${isRest ? 'tile-sky' : 'tile-sun'}" data-action="${isRest ? 'goPlan' : 'startWorkout'}" data-key="${s.todayWorkoutKey || ''}">
        <div class="bt-top">
          <div class="bt-mascot">${mascotWorkout(isRest ? 'rest' : 'push')}</div>
          <span class="bt-tag">${s.workoutStatus === 'done' ? '已练 ✓' : isRest ? '休' : `${todayWorkout.items.length}动作`}</span>
        </div>
        <div>
          <div class="bt-title">${esc(workoutShort)}</div>
          <div class="bt-num">${isRest ? '轻松恢复' : `约 ${todayWorkout.estMin} 分钟`}</div>
          <button class="bt-cta">${isRest ? '看计划' : s.workoutStatus === 'done' ? '看记录' : '去跟练'}</button>
        </div>
      </div>

      <div class="bento-tile tile-lilac" data-action="openQuickLog" data-tab="exercise">
        <div class="bt-top">
          <div class="bt-mascot">${mascotSwim()}</div>
          <span class="bt-tag">消耗</span>
        </div>
        <div>
          <div class="bt-title">+${summary.burnCal}</div>
          <div class="bt-num">kcal · 游泳/有氧</div>
          <button class="bt-cta">＋ 记运动</button>
        </div>
      </div>
    </div>

    <!-- 双人贴贴粉彩陪伴卡 -->
    <div class="couple-banner anim-in anim-d3">
      <div class="cb-left" data-action="openPartner">
        <div class="cb-art">${mascotCouple()}</div>
        <div style="min-width:0;">
          <div class="cb-name">
            <span>${esc(partner?.name || roleCfg.partnerLabel)}</span>
            ${partner?.isToday ? '<span class="cb-dot"></span>' : ''}
          </div>
          <div class="cb-sub">${esc(partnerSub)}</div>
        </div>
      </div>
      <button class="poke-pill" data-action="quickPoke">贴贴 ☀️</button>
    </div>

    <!-- 今日饮食（极简图标列表 + 32 套折叠参考） -->
    <div class="card anim-in anim-d4">
      <div class="card-header">
        <span class="card-title">今日饮食 · ${summary.eatenCal} kcal</span>
        <button class="btn btn-primary btn-xs" data-action="openQuickLog" data-tab="diet">📷 拍一餐</button>
      </div>

      ${(s.foodLogs || []).length === 0 ? `
        <div class="empty-cute" data-action="openQuickLog" data-tab="diet" style="cursor:pointer;">
          <div class="empty-cute-art">${mascotDiet()}</div>
          <span>拍张餐盘照，AI 自动算热量</span>
        </div>
      ` : `
        <div class="log-list">
          ${s.foodLogs.map((item) => `
            <div class="swipe-item" data-swipe-id="${item.id}">
              <div class="swipe-del-bg" data-action="delFood" data-id="${item.id}">删除</div>
              <div class="log-row">
                ${item.thumb ? `<img class="log-thumb" src="${item.thumb}" alt="" />` : `<div class="log-dot-badge">${esc(item.mealType)}</div>`}
                <div class="log-main">
                  <div class="log-top">
                    <span class="log-name">${esc(item.name)}</span>
                    <span class="log-cal">${item.cal}<small> kcal</small></span>
                  </div>
                  <div class="log-sub-row">
                    <span class="log-meta">${esc(item.time)} · 蛋白 ${item.p}g</span>
                    <button class="del-btn" data-action="delFood" data-id="${item.id}" aria-label="删除">✕</button>
                  </div>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      `}

      <div class="rec-toggle" data-action="toggleRec">
        <span class="rec-toggle-text">🥑 餐食灵感库</span>
        <span class="rec-arrow">${ui.showRecDropdown ? '收起 ▴' : '展开 ▾'}</span>
      </div>

      ${ui.showRecDropdown ? `
        <div class="rec-panel">
          <div class="rec-tabs">
            ${[['breakfast', '早餐'], ['lunch', '午餐'], ['dinner', '晚餐'], ['snack', '加餐']].map(([k, label]) => `
              <button class="rec-tab ${ui.recTab === k ? 'active' : ''}" data-action="setRecTab" data-tab="${k}">${label}</button>
            `).join('')}
          </div>
          <div class="rec-list">
            ${recList.map((m, idx) => `
              <div class="rec-item">
                <div class="rec-info">
                  <div class="rec-name">${esc(m.name)}</div>
                  <div class="rec-meta">${m.cal} kcal · 蛋白 ${m.p}g</div>
                </div>
                <button class="btn btn-primary btn-xs" data-action="addRecMeal" data-idx="${idx}">＋</button>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

/* ==================== 2. 计划页 ==================== */
function renderPlan() {
  const s = getState();
  const todayIdx = getTodayPlanIndex();
  const curDay = s.weekPlan[ui.selectedDay] || s.weekPlan[0];
  const tpl = curDay.key ? s.workoutTemplates[curDay.key] : null;

  return `
    <div class="greet-row">
      <div>
        <div class="greet-eyebrow">${esc(SPLIT_MODES[s.splitMode]?.name || '三分化 + 有氧')}</div>
        <div class="greet-title">训练计划</div>
      </div>
    </div>

    <div class="split-chips">
      ${Object.values(SPLIT_MODES).map((m) => `
        <button class="chip ${s.splitMode === m.id ? 'active' : ''}" data-action="setSplit" data-mode="${m.id}">${esc(m.name)}</button>
      `).join('')}
    </div>

    <div class="week-strip">
      ${s.weekPlan.map((d, idx) => `
        <button class="day-pill ${idx === todayIdx ? 'today' : ''} ${idx === ui.selectedDay ? 'active' : ''}" data-action="selectDay" data-idx="${idx}">
          <span class="dp-dow">周${d.dow}</span>
          <span class="dp-type">${d.type}</span>
        </button>
      `).join('')}
    </div>

    <div class="card">
      <div class="card-header">
        <span class="card-title">周${curDay.dow} · ${esc(curDay.full)}</span>
        ${tpl ? `<button class="btn btn-primary btn-xs" data-action="startWorkout" data-key="${curDay.key}">去跟练</button>` : ''}
      </div>

      ${!tpl ? `
        <div class="empty-tip" style="padding:24px 8px;">
          休息日让肌肉超量恢复，也可点底部 ＋ 记录游泳或轻松有氧
        </div>
      ` : `
        ${tpl.items.map((it, idx) => {
          const meta = EXERCISE_MAP[it.exId] || {};
          return `
            <div class="ex-row">
              <img class="ex-thumb" src="${meta.img0 || ''}" alt="" data-action="startWorkoutDemo" data-key="${curDay.key}" data-idx="${idx}" />
              <div class="ex-body" data-action="startWorkoutDemo" data-key="${curDay.key}" data-idx="${idx}">
                <div class="ex-name">${esc(meta.name || it.exId)}</div>
                <div class="ex-meta">${it.sets.length} 组 · ${esc(it.lastStr)} · ${esc(meta.stage || '')}</div>
              </div>
              <button class="btn btn-soft-gray btn-xs" data-action="swapEx" data-key="${curDay.key}" data-idx="${idx}">换动作</button>
            </div>
          `;
        }).join('')}
      `}
    </div>
  `;
}

/* ==================== 3. 成长页 ==================== */
function renderGrowth() {
  const s = getState();
  const summary = getTodaySummary();
  const weights = s.weightHistory || [{ date: getTodayDateStr(), weight: s.profile.weightKg }];
  const curW = s.profile.weightKg;
  const diffW = (curW - s.profile.targetWeightKg).toFixed(1);

  // 构建 7 日热量柱状图
  const hist = [...(s.dailyHistory || [])];
  const todayStr = getTodayDateStr();
  hist.push({ date: todayStr, eatenCal: summary.eatenCal, targetCal: summary.targetCal });
  const recent7 = hist.slice(-7);
  while (recent7.length < 7) {
    recent7.unshift({ date: '', eatenCal: 0, targetCal: summary.targetCal });
  }

  // 构建 SVG 体重曲线
  const pts = weights.length >= 2 ? weights : [weights[0], weights[0]];
  const vals = pts.map((p) => Number(p.weight));
  const minV = Math.min(...vals) - 0.5;
  const maxV = Math.max(...vals) + 0.5;
  const span = Math.max(0.5, maxV - minV);
  const svgPts = pts.map((p, i) => {
    const x = 18 + (i / Math.max(1, pts.length - 1)) * 284;
    const y = 122 - ((Number(p.weight) - minV) / span) * 92;
    return [x, y, p.weight];
  });
  const lineD = svgPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const areaD = `${lineD} L${svgPts[svgPts.length - 1][0].toFixed(1)},136 L${svgPts[0][0].toFixed(1)},136 Z`;

  return `
    <div class="greet-row">
      <div>
        <div class="greet-eyebrow">温和减脂 · 稳步前进</div>
        <div class="greet-title">成长趋势</div>
      </div>
    </div>

    <div class="kpi-grid anim-in">
      <div class="kpi-box tile-sun">
        <div style="width:36px;height:36px;margin:0 auto 4px;">${mascotStar()}</div>
        <div class="kpi-num">${s.streakDays || 1}天</div>
        <div class="kpi-label">连胜</div>
      </div>
      <div class="kpi-box tile-sky">
        <div class="kpi-num" style="margin-top:16px;">${curW}</div>
        <div class="kpi-label">当前 kg</div>
      </div>
      <div class="kpi-box tile-mint">
        <div class="kpi-num" style="margin-top:16px;">${diffW > 0 ? `-${diffW}` : '✓'}</div>
        <div class="kpi-label">距目标</div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <span class="card-title">体重变化</span>
        <button class="btn btn-sun btn-xs" data-action="logWeight">＋ 记体重</button>
      </div>
      <div id="weightChartWrap" class="chart-wrap" data-points='${esc(JSON.stringify(pts))}'>
        <div id="weightTooltip" class="chart-tooltip"></div>
        <svg class="chart-svg" viewBox="0 0 320 144">
          <defs>
            <linearGradient id="wGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#8B7BFF" stop-opacity="0.32" />
              <stop offset="100%" stop-color="#8B7BFF" stop-opacity="0.02" />
            </linearGradient>
          </defs>
          <path d="${areaD}" fill="url(#wGrad)" />
          <path d="${lineD}" fill="none" stroke="#6D5BFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
          <line id="weightScrubLine" x1="0" y1="14" x2="0" y2="136" stroke="#111318" stroke-width="1.5" stroke-dasharray="3 3" opacity="0" />
          ${svgPts.map(([x, y, w]) => `
            <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="#FFFFFF" stroke="#6D5BFF" stroke-width="2.5" />
            <text x="${x.toFixed(1)}" y="${(y - 9).toFixed(1)}" text-anchor="middle" font-size="10" fill="#78716C" font-weight="700">${w}</text>
          `).join('')}
        </svg>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <span class="card-title">近 7 日热量摄入</span>
        <span style="font-size:12px;color:var(--ink-3);">目标 ${summary.targetCal} kcal</span>
      </div>
      <div class="bar-row">
        ${recent7.map((d, i) => {
          const pct = Math.min(100, Math.round(((d.eatenCal || 0) / Math.max(1, d.targetCal || 1800)) * 100));
          const over = (d.eatenCal || 0) > (d.targetCal || 1800);
          const lbl = i === 6 ? '今天' : (d.date ? d.date.slice(5) : '-');
          return `
            <div class="bar-col">
              <div class="bar-track"><div class="bar-fill ${over ? 'over' : ''}" style="height:${Math.max(4, pct)}%"></div></div>
              <span class="bar-day">${lbl}</span>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

/* ==================== 4. 我的页 ==================== */
function renderProfile() {
  const s = getState();
  const p = s.profile;
  const roleId = getRole() || 'husband';

  return `
    <div class="greet-row">
      <div>
        <div class="greet-eyebrow">当前身份：${ROLES[roleId]?.label || '老公'} · 云端同步中</div>
        <div class="greet-title">我的</div>
      </div>
      <button class="btn btn-sun btn-xs" data-action="openRolePicker">切换身份</button>
    </div>

    <div class="card">
      <div class="profile-head">
        <label class="avatar-wrap">
          ${p.avatar ? `<img src="${p.avatar}" alt="" />` : esc((p.nickname || '轻').slice(0, 1))}
          <input type="file" accept="image/*" id="avatarInput" style="display:none" />
        </label>
        <div style="flex:1;">
          <input class="input" id="inpNickname" value="${esc(p.nickname)}" placeholder="你的昵称" style="font-weight:700;margin-bottom:6px;" />
          <div style="font-size:12px;color:var(--ink-3);">基础代谢 ${s.targets.bmr} · 每日建议 ${s.targets.trainingDayCal} kcal</div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header"><span class="card-title">身体数据与目标</span></div>
      <div class="form-grid">
        <div class="field">
          <label>性别</label>
          <select class="input" id="inpGender">
            <option value="male" ${p.gender === 'male' ? 'selected' : ''}>男</option>
            <option value="female" ${p.gender === 'female' ? 'selected' : ''}>女</option>
          </select>
        </div>
        <div class="field">
          <label>目标</label>
          <select class="input" id="inpGoal">
            <option value="cut" ${p.goal === 'cut' ? 'selected' : ''}>温和减脂</option>
            <option value="maintain" ${p.goal === 'maintain' ? 'selected' : ''}>维持塑形</option>
            <option value="bulk" ${p.goal === 'bulk' ? 'selected' : ''}>干净增肌</option>
          </select>
        </div>
        <div class="field"><label>身高 (cm)</label><input class="input" type="number" id="inpHeight" value="${p.heightCm}" /></div>
        <div class="field"><label>年龄</label><input class="input" type="number" id="inpAge" value="${p.age}" /></div>
        <div class="field"><label>当前体重 (kg)</label><input class="input" type="number" step="0.1" id="inpWeight" value="${p.weightKg}" /></div>
        <div class="field"><label>目标体重 (kg)</label><input class="input" type="number" step="0.1" id="inpTargetWeight" value="${p.targetWeightKg}" /></div>
      </div>
      <button class="btn btn-primary btn-full" style="margin-top:14px;" data-action="saveProfile">保存并重新计算目标</button>
    </div>

    <div class="card">
      <div class="card-header">
        <span class="card-title">氛围主题</span>
        <button class="btn ${s.bgIndex === -1 ? 'btn-primary' : 'btn-soft-gray'} btn-xs" data-action="setBg" data-idx="-1">随昼夜切换</button>
      </div>
      <div class="aura-grid">
        ${THEMES.map((t, idx) => `
          <div class="aura-tile ${s.bgIndex === idx ? 'active' : ''}" data-action="setBg" data-idx="${idx}">
            <span class="aura-swatch" style="background:${t.swatch}"></span>
            <span class="aura-name">${t.name}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

/* ==================== 弹层：极简去 AI 味「记录一笔」 ==================== */
const SPORT_PRESETS = [
  { id: 'swim', name: '游泳', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 17c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0"/><circle cx="15" cy="7" r="2"/><path d="M6 13l4-3 4 2 3-2"/></svg>' },
  { id: 'run', name: '跑步', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="15" cy="5" r="2"/><path d="M9 11l3-2 3 2 3-1M11 13l-3 6M14 13l3 6"/></svg>' },
  { id: 'badminton', name: '球类', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M7 7c2.5 2.5 2.5 7.5 0 10M17 7c-2.5 2.5-2.5 7.5 0 10"/></svg>' },
  { id: 'bike', name: '骑行', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="6.5" cy="16.5" r="3.5"/><circle cx="17.5" cy="16.5" r="3.5"/><path d="M6.5 16.5L11 9h4l2.5 7.5M11 9l-2 7.5"/></svg>' },
  { id: 'custom', name: '自定义', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>' }
];

function calcCurrentSportKcal(s) {
  const w = s.profile?.weightKg || 68;
  if (ui.sportPreset === 'swim') {
    return calcSwimKcal(ui.swimStroke, ui.swimMode, ui.sportVal, w);
  }
  const mapName = { run: '慢跑', badminton: '羽毛球', bike: '骑行', custom: ui.customSportName || '有氧运动' };
  return estimateSportKcal(mapName[ui.sportPreset] || '有氧', ui.sportVal, w);
}

function openQuickLogModal(tab = 'diet') {
  ui.quickLogTab = tab;
  ui.draftFood = null;
  ui.draftSport = null;
  document.getElementById('tabBar').classList.add('hidden');
  document.getElementById('appRoot').classList.add('sheet-open');
  renderQuickLogModal();
}

function renderQuickLogModal() {
  const s = getState();
  const d = ui.draftFood;
  const finalCal = d ? Math.max(0, (Number(d.cal) || 0) + (d.oilOffset || 0)) : 0;

  const isSwimDist = ui.sportPreset === 'swim' && ui.swimMode === 'distance';
  const minVal = isSwimDist ? 200 : 10;
  const maxVal = isSwimDist ? 3000 : 120;
  const stepVal = isSwimDist ? 100 : 5;
  const curKcal = ui.draftSport ? ui.draftSport.cal : calcCurrentSportKcal(s);
  const favIcons = [
    { bg: '#F3E8FF', em: '☕' },
    { bg: '#E0F2FE', em: '🥤' },
    { bg: '#DCFCE7', em: '🍗' },
    { bg: '#FEF3C7', em: '🥚' }
  ];

  document.getElementById('modalHost').innerHTML = `
    <div class="sheet-mask" data-action="closeModal">
      <div class="sheet" id="activeSheet" data-stop="1">
        <div class="sheet-handle"></div>
        <div class="sheet-head">
          <span class="sheet-title">${ui.quickLogTab === 'diet' ? '记饮食' : '记运动'}</span>
          <button class="close-btn" data-action="closeModal">×</button>
        </div>

        <div class="seg-wide">
          <div class="seg-wide-slider" style="transform:translateX(${ui.quickLogTab === 'exercise' ? '100%' : '0%'})"></div>
          <button class="${ui.quickLogTab === 'diet' ? 'active' : ''}" data-action="qlTab" data-tab="diet">饮食</button>
          <button class="${ui.quickLogTab === 'exercise' ? 'active' : ''}" data-action="qlTab" data-tab="exercise">运动</button>
        </div>

        ${ui.quickLogTab === 'diet' ? `
          <label class="shutter-card">
            <div class="shutter-left">
              <div class="shutter-lens">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                  <circle cx="12" cy="13" r="4"/>
                </svg>
              </div>
              <div>
                <div class="shutter-title">拍一餐</div>
                <div class="shutter-sub">AI 识别热量与蛋白</div>
              </div>
            </div>
            <div class="shutter-arrow">›</div>
            <input type="file" accept="image/*" id="foodPhotoInput" style="display:none" />
          </label>

          <div class="pill-search">
            <input id="foodTextInput" placeholder="输入食物，如牛肉面" />
            <button class="pill-go" data-action="estimateFoodText" aria-label="估算">↑</button>
          </div>

          <div class="rec-tabs" style="margin-bottom:14px;">
            ${['早餐', '午餐', '晚餐', '加餐'].map((m) => `
              <button class="rec-tab ${ui.mealType === m ? 'active' : ''}" data-action="setMealType" data-meal="${m}">${m}</button>
            `).join('')}
          </div>

          ${d ? `
            <div class="dial-card" style="text-align:left;">
              <div style="display:flex;gap:10px;align-items:center;margin-bottom:10px;">
                ${d.thumb ? `<img src="${d.thumb}" style="width:48px;height:48px;border-radius:14px;object-fit:cover;" />` : ''}
                <div style="font-size:12px;color:#D97706;font-weight:700;">${esc(d.statusMsg || '可自由微调')}</div>
              </div>
              <input class="input" id="draftName" value="${esc(d.name)}" style="margin-bottom:8px;" />
              <div class="form-grid">
                <div class="field"><label>热量 kcal</label><input class="input" type="number" id="draftCal" value="${d.cal}" /></div>
                <div class="field"><label>蛋白 g</label><input class="input" type="number" id="draftP" value="${d.p}" /></div>
              </div>
              <div class="oil-grid">
                <button class="oil-btn ${d.oilOffset === -60 ? 'active' : ''}" data-action="setOil" data-off="-60">少油<small>-60</small></button>
                <button class="oil-btn ${d.oilOffset === 0 ? 'active' : ''}" data-action="setOil" data-off="0">正常<small>基准</small></button>
                <button class="oil-btn ${d.oilOffset === 110 ? 'active' : ''}" data-action="setOil" data-off="110">偏油<small>+110</small></button>
              </div>
              <button class="btn btn-primary btn-full" data-action="confirmDraftFood">记入 · ${finalCal} kcal</button>
            </div>
          ` : `
            <div class="food-tiles">
              ${QUICK_FAVORITES.map((f, idx) => `
                <button class="food-tile" data-action="addQuickFav" data-idx="${idx}">
                  <span class="ft-ico" style="background:${favIcons[idx].bg}">${favIcons[idx].em}</span>
                  <span class="ft-name">${esc(f.name.slice(0, 4))}</span>
                  <span class="ft-cal">${f.cal}</span>
                </button>
              `).join('')}
            </div>
          `}
        ` : `
          <div class="sport-grid-5">
            ${SPORT_PRESETS.map((sp) => `
              <button class="sp-tile ${ui.sportPreset === sp.id ? 'active' : ''}" data-action="pickSportPreset" data-id="${sp.id}">
                ${sp.icon}
                <span>${sp.name}</span>
              </button>
            `).join('')}
          </div>

          ${ui.sportPreset === 'custom' ? `
            <input class="input" id="customSportName" value="${esc(ui.customSportName)}" placeholder="输入运动，如跳绳、爬坡快走、HIIT" style="margin-bottom:12px;" />
          ` : ''}

          ${ui.sportPreset === 'swim' ? `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;">
              <div style="display:flex;gap:5px;overflow-x:auto;">
                ${SWIM_STROKES.map((st) => `
                  <button class="rec-tab ${ui.swimStroke === st.id ? 'active' : ''}" style="padding:6px 10px;white-space:nowrap;" data-action="swimStroke" data-id="${st.id}">${st.name.slice(0, 2)}</button>
                `).join('')}
              </div>
              <div class="mode-pill" style="flex-shrink:0;">
                <button class="${ui.swimMode === 'time' ? 'active' : ''}" data-action="swimMode" data-mode="time">分</button>
                <button class="${ui.swimMode === 'distance' ? 'active' : ''}" data-action="swimMode" data-mode="distance">米</button>
              </div>
            </div>
          ` : ''}

          <div class="dial-card">
            <div class="dial-num-row">
              <span id="dialBigVal" class="dial-big">${ui.sportVal}</span>
              <span class="dial-unit">${isSwimDist ? '米' : '分钟'}</span>
            </div>
            <div id="dialKcalBadge" class="dial-kcal-badge">约消耗 +${curKcal} kcal${ui.draftSport ? ` · ${esc(ui.draftSport.tip)}` : ''}</div>
            <input id="sportRangeSlider" class="tactile-range" type="range" min="${minVal}" max="${maxVal}" step="${stepVal}" value="${ui.sportVal}" />
            <div class="ruler-ticks">
              <span>${minVal}</span><span>${Math.round((minVal + maxVal) / 2)}</span><span>${maxVal}${isSwimDist ? 'm' : 'm'}</span>
            </div>
            <div class="action-pair">
              <button class="btn btn-sun" data-action="aiEstimateCurrentSport">✨ AI精算</button>
              <button id="btnConfirmSport" class="btn btn-primary" data-action="confirmCurrentSport">记入 +${curKcal} kcal</button>
            </div>
          </div>
        `}
      </div>
    </div>
  `;
  bindSheetDragDismiss();
}

/* ==================== 弹层：双人实时同步抽屉 ==================== */
async function openPartnerModal() {
  document.getElementById('tabBar').classList.add('hidden');
  renderPartnerModal(true);
  await fetchPartnerFromCloud();
  renderPartnerModal(false);
}

function renderPartnerModal(loading = false) {
  const p = getCachedPartner();
  const roleCfg = ROLES[getRole()] || ROLES.husband;
  const s = getState();

  document.getElementById('modalHost').innerHTML = `
    <div class="sheet-mask" data-action="closeModal">
      <div class="sheet" data-stop="1">
        <div class="sheet-handle"></div>
        <div class="sheet-head">
          <div class="title-with-ico">
            <div class="pc-avatar lg">${esc(p?.name ? p.name.slice(0, 1) : '♡')}</div>
            <div>
              <div class="sheet-title">${esc(p?.name || roleCfg.partnerLabel)}</div>
              <div style="font-size:12px;color:var(--ink-3);">
                ${loading ? '正在刷新云端数据...' : p?.isToday ? `今日更新于 ${p.syncTime}` : '对方今日暂未记录'}
              </div>
            </div>
          </div>
          <button class="close-btn" data-action="closeModal">×</button>
        </div>

        <div class="p-stats">
          <div class="ps-box"><div class="ps-num orange">+${p?.burnCal || 0}</div><div class="ps-k">今日消耗</div></div>
          <div class="ps-box"><div class="ps-num">${p?.eatenCal || 0}</div><div class="ps-k">已摄入</div></div>
          <div class="ps-box"><div class="ps-num blue">${p?.protein || 0}g</div><div class="ps-k">蛋白质</div></div>
        </div>

        ${p?.note ? `<div class="p-note-box">TA 给你留话：「${esc(p.note)}」</div>` : ''}

        <div style="font-size:12px;color:var(--ink-3);margin-bottom:8px;">给 TA 捎句话（实时同步到对方首页）：</div>
        <div class="note-chips">
          ${['今天练得很棒！', '今晚奖励加鸡腿', '记得补点蛋白质'].map((msg) => `
            <button class="chip ${s.myNote === msg ? 'active' : ''}" style="font-size:12px;padding:7px 10px;" data-action="sendQuickNote" data-msg="${msg}">${msg}</button>
          `).join('')}
        </div>
        <div class="inline-row">
          <input class="input" id="customNoteInput" value="${esc(s.myNote || '')}" placeholder="或者随便写一句..." />
          <button class="btn btn-primary" data-action="sendCustomNote" style="flex-shrink:0;">发送</button>
        </div>
      </div>
    </div>
  `;
}

/* ==================== 弹层：全屏跟练页 ==================== */
function openWorkoutSession(key, startIdx = 0) {
  ui.workoutKey = key;
  ui.demoIdx = startIdx;
  ui.demoFrame = 0;
  ui.showExPicker = false;
  document.getElementById('tabBar').classList.add('hidden');
  startDemoAnim();
  renderWorkoutSession();
}

function startDemoAnim() {
  clearInterval(demoTimer);
  demoTimer = setInterval(() => {
    ui.demoFrame = ui.demoFrame === 0 ? 1 : 0;
    const img = document.getElementById('demoAnimImg');
    if (img) {
      const nextSrc = ui.demoFrame === 0 ? img.dataset.img0 : img.dataset.img1;
      if (nextSrc) img.src = nextSrc;
    }
  }, 1100);
}

function startRestTimer(sec = 60) {
  clearInterval(restTimer);
  ui.restSec = sec;
  renderWorkoutSession();
  restTimer = setInterval(() => {
    ui.restSec -= 1;
    if (ui.restSec <= 0) {
      clearInterval(restTimer);
      ui.restSec = 0;
      showToast('组间休息结束，继续下一组！');
    }
    const badge = document.getElementById('restBadge');
    if (badge) badge.textContent = ui.restSec > 0 ? `休息倒计时 ${ui.restSec}s` : '休息 60s';
  }, 1000);
}

function renderWorkoutSession() {
  const s = getState();
  const tpl = s.workoutTemplates[ui.workoutKey];
  if (!tpl) return closeModal();

  const curItem = tpl.items[ui.demoIdx] || tpl.items[0];
  const curMeta = curItem ? (EXERCISE_MAP[curItem.exId] || {}) : {};
  let totalVol = 0;
  let doneSets = 0;
  let totalSets = 0;
  tpl.items.forEach((it) => {
    it.sets.forEach((st) => {
      totalSets++;
      if (st.done) {
        doneSets++;
        totalVol += (Number(st.weight) || 0) * (Number(st.reps) || 0);
      }
    });
  });

  document.getElementById('modalHost').innerHTML = `
    <div class="workout-full">
      <div class="wf-inner">
        <div class="sheet-head">
          <button class="btn btn-soft-gray btn-xs" data-action="closeModal">‹ 返回</button>
          <span style="font-size:15px;font-weight:800;">${esc(tpl.title)}</span>
          <button id="restBadge" class="btn btn-sun btn-xs" data-action="startRest">${ui.restSec > 0 ? `休息 ${ui.restSec}s` : '休息 60s'}</button>
        </div>

        ${curMeta.name ? `
          <div class="card" style="padding:14px;">
            <div class="demo-stage">
              <img id="demoAnimImg" src="${curMeta.img0}" data-img0="${curMeta.img0}" data-img1="${curMeta.img1}" alt="" />
              <span class="demo-tag">${esc(curMeta.name)} · 真人双帧演示</span>
            </div>
            <div style="font-size:12px;color:var(--ink-2);line-height:1.55;">
              ${(curMeta.tips || []).map((t) => `• ${esc(t)}`).join('<br/>')}
            </div>
          </div>
        ` : ''}

        ${tpl.items.map((it, exIdx) => {
          const meta = EXERCISE_MAP[it.exId] || {};
          return `
            <div class="card" style="padding:14px;">
              <div class="card-header" style="margin-bottom:10px;">
                <span class="card-title" data-action="pickDemo" data-idx="${exIdx}" style="cursor:pointer;">
                  ${exIdx === ui.demoIdx ? '▶ ' : ''}${esc(meta.name || it.exId)}
                </span>
                <button class="btn btn-soft-gray btn-xs" data-action="addSet" data-ex="${exIdx}">＋ 加一组</button>
              </div>
              ${it.sets.map((st, sIdx) => `
                <div class="set-row ${st.done ? 'done' : ''}">
                  <span style="font-size:12px;color:var(--ink-3);font-weight:700;">#${sIdx + 1}</span>
                  <div class="stepper">
                    <button data-action="stepSet" data-ex="${exIdx}" data-s="${sIdx}" data-field="weight" data-delta="-2.5">-</button>
                    <span>${st.weight}kg</span>
                    <button data-action="stepSet" data-ex="${exIdx}" data-s="${sIdx}" data-field="weight" data-delta="2.5">+</button>
                  </div>
                  <div class="stepper">
                    <button data-action="stepSet" data-ex="${exIdx}" data-s="${sIdx}" data-field="reps" data-delta="-1">-</button>
                    <span>${st.reps}次</span>
                    <button data-action="stepSet" data-ex="${exIdx}" data-s="${sIdx}" data-field="reps" data-delta="1">+</button>
                  </div>
                  <button class="check-btn ${st.done ? 'done' : ''}" data-action="toggleSet" data-ex="${exIdx}" data-s="${sIdx}">✓</button>
                </div>
              `).join('')}
            </div>
          `;
        }).join('')}

        <button class="btn btn-sun btn-full" style="margin-bottom:16px;" data-action="toggleExPicker">＋ 从 32 个动作库添加动作</button>

        ${ui.showExPicker ? `
          <div class="card">
            <div class="split-chips">
              ${BODY_PARTS.map((bp) => `
                <button class="chip ${ui.pickerPart === bp ? 'active' : ''}" data-action="pickerPart" data-part="${bp}">${bp}</button>
              `).join('')}
            </div>
            ${EXERCISE_LIBRARY.filter((e) => ui.pickerPart === '全部' || e.part === ui.pickerPart).map((e) => `
              <div class="ex-row">
                <img class="ex-thumb" src="${e.img0}" alt="" />
                <div class="ex-body">
                  <div class="ex-name">${esc(e.name)}</div>
                  <div class="ex-meta">${e.part} · ${e.muscle}</div>
                </div>
                <button class="btn btn-sun btn-xs" data-action="appendEx" data-id="${e.id}">添加</button>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>

      <div class="wf-footer">
        <div class="wf-footer-inner">
          <div>
            <div style="font-size:12px;color:var(--ink-3);">已完成 ${doneSets}/${totalSets} 组</div>
            <div style="font-size:15px;font-weight:800;">总容量 ${Math.round(totalVol)} kg</div>
          </div>
          <button class="btn btn-primary" data-action="finishWorkout">完成训练 (+${tpl.estCal} kcal)</button>
        </div>
      </div>
    </div>
  `;
}

/* ==================== 弹层：首次身份选择 ==================== */
function openRolePickerModal(closable = false) {
  document.getElementById('tabBar').classList.add('hidden');
  document.getElementById('modalHost').innerHTML = `
    <div class="sheet-mask" ${closable ? 'data-action="closeModal"' : ''}>
      <div class="sheet" data-stop="1">
        <div class="sheet-handle"></div>
        <div class="sheet-head">
          <span class="sheet-title">选择你的身份</span>
          ${closable ? '<button class="close-btn" data-action="closeModal">×</button>' : ''}
        </div>
        <div style="font-size:13px;color:var(--ink-2);">选一次就永久记住，你们俩的饮食与运动会自动云端互看</div>
        <div class="role-grid">
          <button class="role-card" data-action="pickRole" data-role="husband">
            <div class="role-emoji">🏋️‍♂️</div>
            <div class="role-name">我是老公</div>
            <div class="role-desc">三分化训练 · 控卡记录</div>
          </button>
          <button class="role-card" data-action="pickRole" data-role="wife">
            <div class="role-emoji">🏊‍♀️</div>
            <div class="role-name">我是媳妇</div>
            <div class="role-desc">游泳塑形 · 轻盈饮食</div>
          </button>
        </div>
      </div>
    </div>
  `;
}

function closeModal() {
  clearInterval(demoTimer);
  clearInterval(restTimer);
  ui.restSec = 0;
  document.getElementById('modalHost').innerHTML = '';
  document.getElementById('tabBar').classList.remove('hidden');
  document.getElementById('appRoot').classList.remove('sheet-open');
  render();
}

/* ==================== 4 项质感手势绑定 ==================== */
// 弹窗跟手下拉关闭
function bindSheetDragDismiss() {
  const sheet = document.getElementById('activeSheet');
  if (!sheet) return;
  let startY = 0, dy = 0, tracking = false;
  sheet.addEventListener('touchstart', (e) => {
    if (sheet.scrollTop <= 2 && e.touches[0]) {
      startY = e.touches[0].clientY;
      dy = 0;
      tracking = true;
    }
  }, { passive: true });
  sheet.addEventListener('touchmove', (e) => {
    if (!tracking || !e.touches[0]) return;
    dy = e.touches[0].clientY - startY;
    if (dy > 8) {
      sheet.style.transition = 'none';
      sheet.style.transform = `translateY(${dy}px)`;
      e.preventDefault();
    }
  }, { passive: false });
  sheet.addEventListener('touchend', () => {
    if (!tracking) return;
    tracking = false;
    sheet.style.transition = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
    if (dy > 110) {
      sheet.style.transform = 'translateY(100%)';
      setTimeout(closeModal, 200);
    } else {
      sheet.style.transform = 'translateY(0)';
    }
  });
}

// 饮食记录左滑露出删除
function bindFoodSwipes() {
  document.querySelectorAll('.swipe-item').forEach((wrap) => {
    const row = wrap.querySelector('.log-row');
    if (!row) return;
    let sx = 0, dx = 0, moved = false;
    row.addEventListener('touchstart', (e) => {
      if (e.touches[0]) { sx = e.touches[0].clientX; dx = 0; moved = false; }
    }, { passive: true });
    row.addEventListener('touchmove', (e) => {
      if (!e.touches[0]) return;
      dx = e.touches[0].clientX - sx;
      if (dx < -10) {
        moved = true;
        row.style.transition = 'none';
        row.style.transform = `translateX(${Math.max(-76, dx)}px)`;
      }
    }, { passive: true });
    row.addEventListener('touchend', () => {
      if (!moved) return;
      row.style.transition = '';
      row.style.transform = dx < -38 ? 'translateX(-76px)' : 'translateX(0)';
    });
  });
}

// 体重曲线手指滑动逐日查数值
function bindWeightScrubber() {
  const wrap = document.getElementById('weightChartWrap');
  const tip = document.getElementById('weightTooltip');
  const line = document.getElementById('weightScrubLine');
  if (!wrap || !tip || !line) return;
  let pts = [];
  try { pts = JSON.parse(wrap.dataset.points || '[]'); } catch (e) {}
  if (!pts.length) return;

  function showAt(clientX) {
    const rect = wrap.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const idx = Math.round(ratio * (pts.length - 1));
    const pt = pts[idx];
    const xSvg = 18 + (idx / Math.max(1, pts.length - 1)) * 284;
    line.setAttribute('x1', xSvg.toFixed(1));
    line.setAttribute('x2', xSvg.toFixed(1));
    line.setAttribute('opacity', '0.55');
    tip.textContent = `${pt.date ? pt.date.slice(5) : '今天'} · ${pt.weight} kg`;
    tip.style.left = `${Math.max(16, Math.min(84, (xSvg / 320) * 100))}%`;
    tip.classList.add('show');
  }
  function hide() {
    line.setAttribute('opacity', '0');
    tip.classList.remove('show');
  }
  wrap.addEventListener('touchstart', (e) => e.touches[0] && showAt(e.touches[0].clientX), { passive: true });
  wrap.addEventListener('touchmove', (e) => e.touches[0] && showAt(e.touches[0].clientX), { passive: true });
  wrap.addEventListener('touchend', hide);
  wrap.addEventListener('mousemove', (e) => e.buttons === 1 && showAt(e.clientX));
  wrap.addEventListener('mouseleave', hide);
}

/* ==================== 事件委托 ==================== */
document.addEventListener('click', async (e) => {
  const target = e.target.closest('[data-action]');
  if (!target) return;
  if (e.target.closest('[data-stop]') && target.dataset.action === 'closeModal' && !e.target.classList.contains('close-btn')) return;

  const act = target.dataset.action;
  const s = getState();

  if (act === 'closeModal') return closeModal();

  if (act === 'pickRole') {
    setRole(target.dataset.role);
    closeModal();
    showToast(`欢迎回来，${ROLES[target.dataset.role].label}`);
    syncToCloud().catch(() => {});
    fetchPartnerFromCloud().then(() => render()).catch(() => {});
    return;
  }

  if (act === 'openRolePicker') return openRolePickerModal(true);

  if (act === 'setDayMode') {
    s.dayMode = target.dataset.mode;
    saveState(s);
    return render();
  }

  if (act === 'tapMascot') {
    const badge = document.getElementById('heroMascotBtn');
    const bubble = document.getElementById('mascotBubble');
    const sum = getTodaySummary();
    const lines = sum.isOver
      ? ['稍微超了一点，明天轻断碳水就好～', '去散步 20 分钟消消食吧 🌙']
      : sum.proteinPct < 50
      ? ['蛋白质还差一点，记得吃鸡胸或鸡蛋 🥚', '今天状态超稳，继续保持 ☀️']
      : ['完美轻衡状态！给你点个赞 ✨', '稳稳掉秤中，今晚早点睡哦 💛'];
    if (badge) {
      badge.classList.remove('jelly');
      void badge.offsetWidth;
      badge.classList.add('jelly');
      const r = badge.getBoundingClientRect();
      spawnBurst(r.left + r.width / 2, r.top + 10, ['☀️', '✨', '💛']);
    }
    if (bubble) {
      bubble.textContent = lines[Math.floor(Math.random() * lines.length)];
      bubble.classList.add('show');
      clearTimeout(bubble._t);
      bubble._t = setTimeout(() => bubble.classList.remove('show'), 2600);
    }
    return;
  }

  if (act === 'openPartner') return openPartnerModal();

  if (act === 'quickPoke') {
    const cheers = ['今天练得很棒 ☀️', '给你点个小太阳 ☀️', '记得好好补蛋白', '今晚奖励加鸡腿 🍗'];
    const msg = cheers[Math.floor(Math.random() * cheers.length)];
    const rect = target.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top, ['☀️', '💛', '✨', '❤️']);
    setMyNote(msg);
    showToast(`已送出：「${msg}」`);
    return render();
  }

  if (act === 'sendQuickNote') {
    setMyNote(target.dataset.msg);
    showToast('已同步给对方');
    return renderPartnerModal(false);
  }

  if (act === 'sendCustomNote') {
    const val = document.getElementById('customNoteInput')?.value?.trim() || '';
    setMyNote(val);
    showToast('已同步给对方');
    return renderPartnerModal(false);
  }

  if (act === 'postpone') {
    s.workoutStatus = 'postponed';
    saveState(s);
    showToast('已无痛顺延至明天');
    return render();
  }

  if (act === 'restoreWorkout') {
    s.workoutStatus = 'pending';
    saveState(s);
    return render();
  }

  if (act === 'stretch') {
    addBurnCal(45, '居家拉伸 15 分钟');
    showToast('拉伸保底 +45 kcal');
    return render();
  }

  if (act === 'goPlan') {
    ui.tab = 'plan';
    return render();
  }

  if (act === 'openQuickLog') return openQuickLogModal(target.dataset.tab || 'diet');

  if (act === 'qlTab') {
    ui.quickLogTab = target.dataset.tab;
    return renderQuickLogModal();
  }

  if (act === 'setMealType') {
    ui.mealType = target.dataset.meal;
    return renderQuickLogModal();
  }

  if (act === 'estimateFoodText') {
    const q = document.getElementById('foodTextInput')?.value?.trim();
    if (!q) return showToast('先输入吃了什么');
    showToast('正在估算热量...');
    const res = await estimateFoodText(q);
    ui.draftFood = { ...res, thumb: '', oilOffset: 0, statusMsg: 'AI 已估算，可微调' };
    return renderQuickLogModal();
  }

  if (act === 'setOil' && ui.draftFood) {
    ui.draftFood.name = document.getElementById('draftName')?.value || ui.draftFood.name;
    ui.draftFood.cal = Number(document.getElementById('draftCal')?.value) || ui.draftFood.cal;
    ui.draftFood.p = Number(document.getElementById('draftP')?.value) || ui.draftFood.p;
    ui.draftFood.oilOffset = Number(target.dataset.off) || 0;
    return renderQuickLogModal();
  }

  if (act === 'confirmDraftFood' && ui.draftFood) {
    const name = document.getElementById('draftName')?.value?.trim() || ui.draftFood.name;
    const baseCal = Number(document.getElementById('draftCal')?.value) || 0;
    const p = Number(document.getElementById('draftP')?.value) || 0;
    const finalCal = Math.max(0, baseCal + (ui.draftFood.oilOffset || 0));
    addFoodLog({
      mealType: ui.mealType,
      name,
      cal: finalCal,
      p,
      c: ui.draftFood.c || Math.round((finalCal * 0.45) / 4),
      f: ui.draftFood.f || Math.round((finalCal * 0.25) / 9),
      thumb: ui.draftFood.thumb || ''
    });
    showToast(`已记入 ${finalCal} kcal`);
    return closeModal();
  }

  if (act === 'addQuickFav') {
    const item = QUICK_FAVORITES[Number(target.dataset.idx)];
    if (item) {
      addFoodLog({ mealType: ui.mealType, ...item });
      showToast(`已记入 ${item.name}`);
      closeModal();
    }
    return;
  }

  if (act === 'pickSportPreset') {
    ui.sportPreset = target.dataset.id;
    ui.draftSport = null;
    ui.sportVal = (ui.sportPreset === 'swim' && ui.swimMode === 'distance') ? 1000 : 35;
    return renderQuickLogModal();
  }

  if (act === 'aiEstimateCurrentSport') {
    const stroke = SWIM_STROKES.find((x) => x.id === ui.swimStroke) || SWIM_STROKES[0];
    let desc = '';
    if (ui.sportPreset === 'swim') {
      desc = `游泳（${stroke.name} ${ui.sportVal}${ui.swimMode === 'time' ? '分钟' : '米'}）`;
    } else if (ui.sportPreset === 'custom') {
      const n = document.getElementById('customSportName')?.value?.trim() || ui.customSportName;
      if (!n) return showToast('先输入运动名称');
      ui.customSportName = n;
      desc = `${n} ${ui.sportVal}分钟`;
    } else {
      const labelMap = { run: '慢跑', badminton: '羽毛球', bike: '骑行' };
      desc = `${labelMap[ui.sportPreset] || '运动'} ${ui.sportVal}分钟`;
    }
    showToast('AI 结合身高体重精算中...');
    const res = await estimateSportWithAI(desc, s.profile);
    if (res.ok) {
      ui.draftSport = res;
    } else {
      ui.draftSport = { label: desc, cal: calcCurrentSportKcal(s), tip: '公式估算' };
    }
    return renderQuickLogModal();
  }

  if (act === 'confirmCurrentSport') {
    const stroke = SWIM_STROKES.find((x) => x.id === ui.swimStroke) || SWIM_STROKES[0];
    let label = ui.draftSport?.label;
    if (!label) {
      if (ui.sportPreset === 'swim') label = `${stroke.name} ${ui.sportVal}${ui.swimMode === 'time' ? '分钟' : '米'}`;
      else if (ui.sportPreset === 'custom') label = `${document.getElementById('customSportName')?.value?.trim() || ui.customSportName || '运动'} ${ui.sportVal}分钟`;
      else label = `${({ run: '慢跑', badminton: '羽毛球', bike: '骑行' })[ui.sportPreset] || '运动'} ${ui.sportVal}分钟`;
    }
    const cal = ui.draftSport ? ui.draftSport.cal : calcCurrentSportKcal(s);
    addBurnCal(cal, label);
    launchConfetti();
    showToast(`已记入 ${label} +${cal} kcal`);
    return closeModal();
  }

  if (act === 'swimMode') {
    ui.swimMode = target.dataset.mode;
    ui.draftSport = null;
    ui.sportVal = ui.swimMode === 'time' ? 45 : 1000;
    return renderQuickLogModal();
  }

  if (act === 'swimStroke') {
    ui.swimStroke = target.dataset.id;
    ui.draftSport = null;
    return renderQuickLogModal();
  }

  if (act === 'delFood') {
    const rowEl = target.closest('.swipe-item') || target.closest('.log-row');
    if (rowEl) spawnDissolve(rowEl.getBoundingClientRect());
    removeFoodLog(target.dataset.id);
    showToast('已删除');
    return render();
  }

  if (act === 'toggleRec') {
    ui.showRecDropdown = !ui.showRecDropdown;
    return render();
  }

  if (act === 'setRecTab') {
    ui.recTab = target.dataset.tab;
    return render();
  }

  if (act === 'addRecMeal') {
    const item = (RECOMMENDED_MEALS[ui.recTab] || [])[Number(target.dataset.idx)];
    if (item) {
      addFoodLog({ mealType: TAB_TO_MEAL[ui.recTab] || '加餐', ...item });
      showToast('已添加到今日饮食');
      render();
    }
    return;
  }

  if (act === 'setSplit') {
    s.splitMode = target.dataset.mode;
    saveState(s);
    return render();
  }

  if (act === 'selectDay') {
    ui.selectedDay = Number(target.dataset.idx);
    return render();
  }

  if (act === 'swapEx') {
    const key = target.dataset.key;
    const idx = Number(target.dataset.idx);
    const item = s.workoutTemplates[key]?.items[idx];
    const meta = EXERCISE_MAP[item?.exId];
    const alts = meta?.altIds || [];
    if (alts.length) {
      const used = s.workoutTemplates[key].items.map((x) => x.exId);
      const nextId = alts.find((id) => !used.includes(id)) || alts[0];
      s.workoutTemplates[key].items[idx] = buildWorkoutItem(nextId);
      saveState(s);
      showToast(`已换为：${EXERCISE_MAP[nextId].name}`);
      render();
    }
    return;
  }

  if (act === 'startWorkout') return openWorkoutSession(target.dataset.key, 0);
  if (act === 'startWorkoutDemo') return openWorkoutSession(target.dataset.key, Number(target.dataset.idx) || 0);

  if (act === 'pickDemo') {
    ui.demoIdx = Number(target.dataset.idx);
    return renderWorkoutSession();
  }

  if (act === 'startRest') return startRestTimer(60);

  if (act === 'addSet') {
    const ex = s.workoutTemplates[ui.workoutKey]?.items[Number(target.dataset.ex)];
    if (ex) {
      const last = ex.sets[ex.sets.length - 1] || { weight: 20, reps: 10 };
      ex.sets.push({ weight: last.weight, reps: last.reps, done: false });
      saveState(s, false);
      renderWorkoutSession();
    }
    return;
  }

  if (act === 'stepSet') {
    const ex = s.workoutTemplates[ui.workoutKey]?.items[Number(target.dataset.ex)];
    const st = ex?.sets[Number(target.dataset.s)];
    if (st) {
      const f = target.dataset.field;
      st[f] = Math.max(0, Number(st[f]) + Number(target.dataset.delta));
      saveState(s, false);
      renderWorkoutSession();
    }
    return;
  }

  if (act === 'toggleSet') {
    const ex = s.workoutTemplates[ui.workoutKey]?.items[Number(target.dataset.ex)];
    const st = ex?.sets[Number(target.dataset.s)];
    if (st) {
      st.done = !st.done;
      saveState(s, false);
      if (st.done) startRestTimer(60);
      else renderWorkoutSession();
    }
    return;
  }

  if (act === 'toggleExPicker') {
    ui.showExPicker = !ui.showExPicker;
    return renderWorkoutSession();
  }

  if (act === 'pickerPart') {
    ui.pickerPart = target.dataset.part;
    return renderWorkoutSession();
  }

  if (act === 'appendEx') {
    s.workoutTemplates[ui.workoutKey]?.items.push(buildWorkoutItem(target.dataset.id));
    saveState(s, false);
    ui.showExPicker = false;
    showToast('已加入本次训练');
    return renderWorkoutSession();
  }

  if (act === 'finishWorkout') {
    const tpl = s.workoutTemplates[ui.workoutKey];
    if (tpl) {
      s.workoutStatus = 'done';
      addBurnCal(tpl.estCal, tpl.title.split(' · ')[0]);
      launchConfetti();
      showToast(`训练完成！+${tpl.estCal} kcal`);
    }
    return closeModal();
  }

  if (act === 'logWeight') {
    const val = prompt('输入今日体重 (kg)：', String(s.profile.weightKg));
    const num = Number(val);
    if (num >= 30 && num <= 200) {
      updateProfile({ weightKg: num });
      showToast(`已记录体重 ${num} kg`);
      render();
    }
    return;
  }

  if (act === 'saveProfile') {
    updateProfile({
      nickname: document.getElementById('inpNickname')?.value?.trim() || s.profile.nickname,
      gender: document.getElementById('inpGender')?.value || s.profile.gender,
      goal: document.getElementById('inpGoal')?.value || s.profile.goal,
      heightCm: Number(document.getElementById('inpHeight')?.value) || s.profile.heightCm,
      age: Number(document.getElementById('inpAge')?.value) || s.profile.age,
      weightKg: Number(document.getElementById('inpWeight')?.value) || s.profile.weightKg,
      targetWeightKg: Number(document.getElementById('inpTargetWeight')?.value) || s.profile.targetWeightKg
    });
    showToast('已保存并更新每日目标');
    return render();
  }

  if (act === 'setBg') {
    s.bgIndex = Number(target.dataset.idx);
    saveState(s, false);
    return render();
  }
});

// 精密刻度滑尺与自定义运动实时刷新
document.addEventListener('input', (e) => {
  if (e.target.id === 'sportRangeSlider') {
    ui.sportVal = Number(e.target.value) || 0;
    ui.draftSport = null;
    const k = calcCurrentSportKcal(getState());
    const numEl = document.getElementById('dialBigVal');
    const badgeEl = document.getElementById('dialKcalBadge');
    const btnEl = document.getElementById('btnConfirmSport');
    if (numEl) numEl.textContent = ui.sportVal;
    if (badgeEl) badgeEl.textContent = `约消耗 +${k} kcal`;
    if (btnEl) btnEl.textContent = `记入 +${k} kcal`;
  } else if (e.target.id === 'customSportName') {
    ui.customSportName = e.target.value;
    ui.draftSport = null;
    const k = calcCurrentSportKcal(getState());
    const badgeEl = document.getElementById('dialKcalBadge');
    const btnEl = document.getElementById('btnConfirmSport');
    if (badgeEl) badgeEl.textContent = `约消耗 +${k} kcal`;
    if (btnEl) btnEl.textContent = `记入 +${k} kcal`;
  }
});

// 文件选择：拍照识餐盘 & 更换头像
document.addEventListener('change', async (e) => {
  if (e.target.id === 'foodPhotoInput' && e.target.files?.[0]) {
    const file = e.target.files[0];
    showToast('正在压缩并识别餐盘...');
    try {
      const dataUrl = await compressImageFile(file, 512, 0.55);
      ui.draftFood = {
        name: '识别中...',
        cal: 500,
        p: 28,
        c: 50,
        f: 15,
        thumb: dataUrl,
        oilOffset: 0,
        statusMsg: 'AI 正在识别餐盘，约 3~5 秒...'
      };
      renderQuickLogModal();
      const res = await recognizeFoodPhoto(dataUrl);
      if (res.ok) {
        ui.draftFood = { ...res, thumb: dataUrl, oilOffset: 0, statusMsg: 'AI 识别完成，可自由微调' };
      } else {
        ui.draftFood = {
          name: '拍照餐食（可改名）',
          cal: 520,
          p: 28,
          c: 52,
          f: 16,
          thumb: dataUrl,
          oilOffset: 0,
          statusMsg: res.reason
        };
      }
      renderQuickLogModal();
    } catch (err) {
      showToast('图片处理失败，请重试');
    }
  } else if (e.target.id === 'avatarInput' && e.target.files?.[0]) {
    try {
      const dataUrl = await compressImageFile(e.target.files[0], 220, 0.72);
      updateProfile({ avatar: dataUrl });
      showToast('头像已更新');
      render();
    } catch (err) {
      showToast('头像更新失败');
    }
  }
});

// 底部导航：iOS 26 Apple Music 同款「液态玻璃跟手拖拽滑动 + 点按弹性切换」
function switchToTab(tabName, animate = true) {
  if (ui.tab !== tabName) {
    ui.tab = tabName;
    const root = document.getElementById('appRoot');
    if (ui.tab === 'today') root.innerHTML = renderToday();
    else if (ui.tab === 'plan') root.innerHTML = renderPlan();
    else if (ui.tab === 'growth') root.innerHTML = renderGrowth();
    else if (ui.tab === 'profile') root.innerHTML = renderProfile();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  updateTabBar(animate);
}

(function initLiquidGlassScrubbing() {
  const track = document.getElementById('tabTrack');
  const slider = document.getElementById('tabGlassSlider');
  if (!track || !slider) return;

  let isDown = false;
  let hasDragged = false;
  let startX = 0;
  let activeSlot = 0;

  function calcSlotAndPx(clientX) {
    const rect = track.getBoundingClientRect();
    const pad = 5;
    const innerW = rect.width - pad * 2;
    const slotW = innerW / 4;
    // 滑块中心紧跟手指，两端带柔和橡皮筋阻尼
    let rawLeft = clientX - rect.left - pad - slotW / 2;
    const maxLeft = slotW * 3;
    if (rawLeft < 0) rawLeft = rawLeft * 0.25;
    if (rawLeft > maxLeft) rawLeft = maxLeft + (rawLeft - maxLeft) * 0.25;
    const slot = Math.max(0, Math.min(3, Math.floor((clientX - rect.left - pad) / slotW)));
    return { rawLeft, slot };
  }

  function highlightSlot(slot) {
    document.querySelectorAll('#tabTrack .tab-item').forEach((btn, idx) => {
      btn.classList.toggle('active', idx === slot);
    });
  }

  function onStart(clientX) {
    isDown = true;
    hasDragged = false;
    startX = clientX;
    activeSlot = TAB_TO_SLOT[ui.tab] ?? 0;
  }

  function onMove(clientX) {
    if (!isDown) return;
    if (!hasDragged && Math.abs(clientX - startX) > 6) {
      hasDragged = true;
      slider.classList.add('dragging');
    }
    if (!hasDragged) return;

    const { rawLeft, slot } = calcSlotAndPx(clientX);
    // 液态玻璃水滴放大 + 跟手实时位移
    slider.style.transform = `translate3d(${rawLeft}px, 0, 0) scale(1.13, 1.15)`;
    if (slot !== activeSlot) {
      activeSlot = slot;
      highlightSlot(slot);
      if (navigator.vibrate) navigator.vibrate(8);
      // 滑动经过即实时切换页面，体验媲美原生 Apple Music
      const nextTab = TAB_ORDER[slot];
      if (nextTab && nextTab !== ui.tab) {
        ui.tab = nextTab;
        const root = document.getElementById('appRoot');
        if (ui.tab === 'today') root.innerHTML = renderToday();
        else if (ui.tab === 'plan') root.innerHTML = renderPlan();
        else if (ui.tab === 'growth') root.innerHTML = renderGrowth();
        else if (ui.tab === 'profile') root.innerHTML = renderProfile();
      }
    }
  }

  function onEnd() {
    if (!isDown) return;
    isDown = false;
    if (hasDragged) {
      slider.classList.remove('dragging');
      moveGlassSlider(activeSlot, true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => { hasDragged = false; }, 50);
    }
  }

  // 同时支持 iPhone 触摸滑动 & 电脑鼠标拖拽
  track.addEventListener('touchstart', (e) => {
    if (e.touches[0]) onStart(e.touches[0].clientX);
  }, { passive: true });
  track.addEventListener('touchmove', (e) => {
    if (e.touches[0]) {
      onMove(e.touches[0].clientX);
      if (hasDragged) e.preventDefault();
    }
  }, { passive: false });
  track.addEventListener('touchend', onEnd);
  track.addEventListener('touchcancel', onEnd);

  track.addEventListener('mousedown', (e) => onStart(e.clientX));
  window.addEventListener('mousemove', (e) => onMove(e.clientX));
  window.addEventListener('mouseup', onEnd);

  // 点按切换依然顺滑
  track.addEventListener('click', (e) => {
    if (hasDragged) return;
    const tabBtn = e.target.closest('.tab-item');
    if (tabBtn) switchToTab(tabBtn.dataset.tab, true);
  });

  document.getElementById('btnOpenQuickLog')?.addEventListener('click', () => {
    openQuickLogModal('diet');
  });
})();

// 注册 Service Worker
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// 启动初始化
(async function boot() {
  // 支持通过 URL 一次注入本地密钥（可选）
  const params = new URLSearchParams(location.search);
  if (params.get('k')) {
    saveDeepSeekKeyLocal(params.get('k'));
    history.replaceState({}, '', location.pathname);
  }

  render();
  if (!getRole()) {
    openRolePickerModal(false);
  } else {
    fetchPartnerFromCloud().then(() => render()).catch(() => {});
    syncToCloud().catch(() => {});
  }

  // 每 30 秒静默刷新对方进度 & 切回前台自动检查跨天和对方更新
  setInterval(() => {
    if (getRole() && !document.hidden) {
      fetchPartnerFromCloud().then(() => {
        if (ui.tab === 'today' && !document.getElementById('modalHost').innerHTML) render();
      }).catch(() => {});
    }
  }, 30000);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && getRole()) {
      fetchPartnerFromCloud().then(() => {
        if (!document.getElementById('modalHost').innerHTML) render();
      }).catch(() => {});
    }
  });
})();
