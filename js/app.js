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
  customSportName: '',
  customSportMin: 30,
  draftSport: null, // { label, cal, tip }
  swimStroke: 'breast',
  swimMode: 'time', // 'time' | 'distance'
  swimVal: 45,
  workoutKey: null,
  demoIdx: 0,
  demoFrame: 0,
  restSec: 0,
  showExPicker: false,
  pickerPart: '全部'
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

function render() {
  updateBackground();
  updateTabBar();
  const root = document.getElementById('appRoot');
  if (ui.tab === 'today') root.innerHTML = renderToday();
  else if (ui.tab === 'plan') root.innerHTML = renderPlan();
  else if (ui.tab === 'growth') root.innerHTML = renderGrowth();
  else if (ui.tab === 'profile') root.innerHTML = renderProfile();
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
          <div class="rainbow-num ${summary.isOver ? 'over' : ''}">${summary.remainCal}</div>
          <div class="rainbow-label">${summary.isOver ? '已超出 kcal' : '还可吃 kcal'}</div>
        </div>
        <div class="hero-mascot-badge">${mascotSunBuddy(mood)}</div>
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
      <svg class="chart-svg" viewBox="0 0 320 144">
        <defs>
          <linearGradient id="wGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#F59E0B" stop-opacity="0.32" />
            <stop offset="100%" stop-color="#F59E0B" stop-opacity="0.02" />
          </linearGradient>
        </defs>
        <path d="${areaD}" fill="url(#wGrad)" />
        <path d="${lineD}" fill="none" stroke="#D97706" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
        ${svgPts.map(([x, y, w]) => `
          <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="#FFFDF9" stroke="#D97706" stroke-width="2.5" />
          <text x="${x.toFixed(1)}" y="${(y - 9).toFixed(1)}" text-anchor="middle" font-size="10" fill="#78716C" font-weight="700">${w}</text>
        `).join('')}
      </svg>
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

/* ==================== 弹层：记一笔（饮食 + 运动） ==================== */
function openQuickLogModal(tab = 'diet') {
  ui.quickLogTab = tab;
  ui.draftFood = null;
  ui.draftSport = null;
  document.getElementById('tabBar').classList.add('hidden');
  renderQuickLogModal();
}

function renderQuickLogModal() {
  const s = getState();
  const w = s.profile?.weightKg || 68;
  const customKcal = ui.customSportName.trim()
    ? estimateSportKcal(ui.customSportName, ui.customSportMin, w)
    : 0;
  const swimKcal = calcSwimKcal(ui.swimStroke, ui.swimMode, ui.swimVal, w);

  const d = ui.draftFood;
  const finalCal = d ? Math.max(0, (Number(d.cal) || 0) + (d.oilOffset || 0)) : 0;

  document.getElementById('modalHost').innerHTML = `
    <div class="sheet-mask" data-action="closeModal">
      <div class="sheet" data-stop="1">
        <div class="sheet-handle"></div>
        <div class="sheet-head">
          <span class="sheet-title">记录一笔</span>
          <button class="close-btn" data-action="closeModal">×</button>
        </div>

        <div class="seg-wide">
          <button class="${ui.quickLogTab === 'diet' ? 'active' : ''}" data-action="qlTab" data-tab="diet">记饮食</button>
          <button class="${ui.quickLogTab === 'exercise' ? 'active' : ''}" data-action="qlTab" data-tab="exercise">记运动</button>
        </div>

        ${ui.quickLogTab === 'diet' ? `
          <div class="rec-tabs" style="margin-bottom:12px;">
            ${['早餐', '午餐', '晚餐', '加餐'].map((m) => `
              <button class="rec-tab ${ui.mealType === m ? 'active' : ''}" data-action="setMealType" data-meal="${m}">${m}</button>
            `).join('')}
          </div>

          <label class="photo-box">
            <span>📷 拍照 / 选图识餐盘</span>
            <span>AI 自动算热量 ›</span>
            <input type="file" accept="image/*" id="foodPhotoInput" style="display:none" />
          </label>

          <div class="inline-row">
            <input class="input" id="foodTextInput" placeholder="输入吃了什么，如牛肉面" />
            <button class="btn btn-primary" data-action="estimateFoodText" style="flex-shrink:0;">估算</button>
          </div>

          ${d ? `
            <div class="sport-box" style="margin-bottom:14px;">
              <div style="display:flex;gap:10px;align-items:center;margin-bottom:10px;">
                ${d.thumb ? `<img src="${d.thumb}" style="width:52px;height:52px;border-radius:12px;object-fit:cover;" />` : ''}
                <div style="font-size:12px;color:var(--accent);font-weight:600;">${esc(d.statusMsg || '可自由微调菜名与热量')}</div>
              </div>
              <div class="field" style="margin-bottom:8px;">
                <label>餐食名称</label>
                <input class="input" id="draftName" value="${esc(d.name)}" />
              </div>
              <div class="form-grid">
                <div class="field"><label>热量 (kcal)</label><input class="input" type="number" id="draftCal" value="${d.cal}" /></div>
                <div class="field"><label>蛋白质 (g)</label><input class="input" type="number" id="draftP" value="${d.p}" /></div>
              </div>
              <div class="oil-grid">
                <button class="oil-btn ${d.oilOffset === -60 ? 'active' : ''}" data-action="setOil" data-off="-60">清淡少油<small>-60 kcal</small></button>
                <button class="oil-btn ${d.oilOffset === 0 ? 'active' : ''}" data-action="setOil" data-off="0">普通食堂<small>基准值</small></button>
                <button class="oil-btn ${d.oilOffset === 110 ? 'active' : ''}" data-action="setOil" data-off="110">偏油外卖<small>+110 kcal</small></button>
              </div>
              <button class="btn btn-primary btn-full" data-action="confirmDraftFood">确认记入（${finalCal} kcal）</button>
            </div>
          ` : ''}

          <div style="font-size:12px;color:var(--ink-3);margin:8px 0;">常用快捷</div>
          <div class="quick-grid">
            ${QUICK_FAVORITES.map((f, idx) => `
              <button class="quick-card" data-action="addQuickFav" data-idx="${idx}">
                <strong>${esc(f.name)}</strong>
                <span>${f.cal} kcal · 蛋白 ${f.p}g</span>
              </button>
            `).join('')}
          </div>
        ` : `
          <!-- 自定义运动放在最上面（支持 AI 结合身高体重精准估算） -->
          <div class="sport-box">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <span style="font-size:14px;font-weight:800;">自定义运动消耗</span>
              <span style="font-size:11px;color:var(--ink-3);font-weight:700;">按 ${s.profile?.heightCm || 175}cm · ${w}kg</span>
            </div>
            <div class="inline-row" style="margin-bottom:10px;">
              <input class="input" id="customSportName" value="${esc(ui.customSportName)}" placeholder="如 羽毛球、跳绳、坡度10快走" />
              <input class="input" id="customSportMin" type="number" value="${ui.customSportMin}" style="width:78px;text-align:center;" />
              <span style="font-size:13px;color:var(--ink-2);flex-shrink:0;">分</span>
            </div>
            <button class="btn btn-primary btn-full" data-action="aiEstimateSport">
              ✨ AI 结合身高体重算消耗${customKcal > 0 ? `（约 +${customKcal}）` : ''}
            </button>

            ${ui.draftSport ? `
              <div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--hairline);">
                <div style="font-size:12px;color:#D97706;font-weight:700;margin-bottom:8px;">✨ ${esc(ui.draftSport.tip)}</div>
                <div class="inline-row" style="margin-bottom:8px;">
                  <input class="input" id="draftSportLabel" value="${esc(ui.draftSport.label)}" />
                  <input class="input" id="draftSportCal" type="number" value="${ui.draftSport.cal}" style="width:94px;text-align:center;font-weight:800;" />
                  <span style="font-size:12px;color:var(--ink-3);flex-shrink:0;">kcal</span>
                </div>
                <button class="btn btn-primary btn-full" data-action="confirmDraftSport">确认记入运动消耗</button>
              </div>
            ` : ''}
          </div>

          <!-- 游泳专属计算器 -->
          <div class="sport-box swim">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:14px;font-weight:800;">🏊‍♀️ 游泳消耗</span>
              <div class="segmented">
                <button class="seg-item ${ui.swimMode === 'time' ? 'active' : ''}" data-action="swimMode" data-mode="time">按时间</button>
                <button class="seg-item ${ui.swimMode === 'distance' ? 'active' : ''}" data-action="swimMode" data-mode="distance">按距离</button>
              </div>
            </div>
            <div class="stroke-row">
              ${SWIM_STROKES.map((st) => `
                <button class="chip ${ui.swimStroke === st.id ? 'active' : ''}" style="padding:6px 12px;font-size:12px;" data-action="swimStroke" data-id="${st.id}">${st.name}</button>
              `).join('')}
            </div>
            <div class="inline-row" style="margin-bottom:0;">
              <input class="input" id="swimValInput" type="number" value="${ui.swimVal}" />
              <span style="font-size:13px;color:var(--ink-2);flex-shrink:0;">${ui.swimMode === 'time' ? '分钟' : '米'}</span>
              <button class="btn btn-sun" data-action="aiEstimateSwim" style="flex-shrink:0;">AI算</button>
              <button class="btn btn-primary" data-action="addSwim" style="flex-shrink:0;">+${swimKcal}</button>
            </div>
          </div>

          <div style="font-size:12px;color:var(--ink-3);margin:8px 0;">其他快捷运动</div>
          <div class="quick-grid">
            ${EXTRA_WORKOUTS.map((ex, idx) => `
              <button class="quick-card" data-action="addExtraWorkout" data-idx="${idx}">
                <strong>${esc(ex.name)}</strong>
                <span>+${ex.cal} kcal</span>
              </button>
            `).join('')}
          </div>
        `}
      </div>
    </div>
  `;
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
  render();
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

  if (act === 'aiEstimateSport') {
    const name = document.getElementById('customSportName')?.value?.trim();
    const mins = Number(document.getElementById('customSportMin')?.value) || 0;
    if (!name || mins <= 0) return showToast('先输入运动名称和时长');
    ui.customSportName = name;
    ui.customSportMin = mins;
    showToast('AI 结合你的身高体重计算中...');
    const res = await estimateSportWithAI(`${name} ${mins}分钟`, s.profile);
    if (res.ok) {
      ui.draftSport = res;
    } else {
      const kcal = estimateSportKcal(name, mins, s.profile?.weightKg || 68);
      ui.draftSport = { label: `${name} ${mins}分钟`, cal: kcal, tip: `${res.reason}（可手动微调）` };
    }
    return renderQuickLogModal();
  }

  if (act === 'aiEstimateSwim') {
    const val = Number(document.getElementById('swimValInput')?.value) || ui.swimVal;
    const stroke = SWIM_STROKES.find((x) => x.id === ui.swimStroke) || SWIM_STROKES[0];
    const unit = ui.swimMode === 'time' ? `${val}分钟` : `${val}米`;
    showToast('AI 结合身高体重精算游泳消耗...');
    const res = await estimateSportWithAI(`游泳（${stroke.name} ${unit}）`, s.profile);
    if (res.ok) {
      ui.draftSport = res;
    } else {
      const kcal = calcSwimKcal(ui.swimStroke, ui.swimMode, val, s.profile?.weightKg || 65);
      ui.draftSport = { label: `${stroke.name} ${unit}`, cal: kcal, tip: `${res.reason}（可微调）` };
    }
    return renderQuickLogModal();
  }

  if (act === 'confirmDraftSport') {
    const label = document.getElementById('draftSportLabel')?.value?.trim() || ui.draftSport?.label || '运动';
    const cal = Math.max(1, Math.round(Number(document.getElementById('draftSportCal')?.value) || ui.draftSport?.cal || 0));
    addBurnCal(cal, label);
    showToast(`已记入 ${label} +${cal} kcal`);
    return closeModal();
  }

  if (act === 'swimMode') {
    ui.swimMode = target.dataset.mode;
    ui.swimVal = ui.swimMode === 'time' ? 45 : 1000;
    return renderQuickLogModal();
  }

  if (act === 'swimStroke') {
    ui.swimStroke = target.dataset.id;
    return renderQuickLogModal();
  }

  if (act === 'addSwim') {
    const val = Number(document.getElementById('swimValInput')?.value) || ui.swimVal;
    const stroke = SWIM_STROKES.find((x) => x.id === ui.swimStroke) || SWIM_STROKES[0];
    const kcal = calcSwimKcal(ui.swimStroke, ui.swimMode, val, s.profile?.weightKg || 65);
    const unit = ui.swimMode === 'time' ? `${val}分钟` : `${val}米`;
    addBurnCal(kcal, `${stroke.name} ${unit}`);
    showToast(`已记入游泳 +${kcal} kcal`);
    return closeModal();
  }

  if (act === 'addExtraWorkout') {
    const ex = EXTRA_WORKOUTS[Number(target.dataset.idx)];
    if (ex) {
      addBurnCal(ex.cal, ex.name);
      showToast(`已记入 ${ex.name}`);
      closeModal();
    }
    return;
  }

  if (act === 'delFood') {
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

// 输入框实时计算自定义运动与游泳消耗
document.addEventListener('input', (e) => {
  if (e.target.id === 'customSportName') {
    ui.customSportName = e.target.value;
    const btn = document.querySelector('[data-action="aiEstimateSport"]');
    if (btn) {
      const k = ui.customSportName.trim() ? estimateSportKcal(ui.customSportName, ui.customSportMin, getState().profile?.weightKg || 68) : 0;
      btn.textContent = `✨ AI 结合身高体重算消耗${k > 0 ? `（约 +${k}）` : ''}`;
    }
  } else if (e.target.id === 'customSportMin') {
    ui.customSportMin = Number(e.target.value) || 0;
    const btn = document.querySelector('[data-action="aiEstimateSport"]');
    if (btn) {
      const k = ui.customSportName.trim() ? estimateSportKcal(ui.customSportName, ui.customSportMin, getState().profile?.weightKg || 68) : 0;
      btn.textContent = `✨ AI 结合身高体重算消耗${k > 0 ? `（约 +${k}）` : ''}`;
    }
  } else if (e.target.id === 'swimValInput') {
    ui.swimVal = Number(e.target.value) || 0;
    const btn = document.querySelector('[data-action="addSwim"]');
    if (btn) {
      const k = calcSwimKcal(ui.swimStroke, ui.swimMode, ui.swimVal, getState().profile?.weightKg || 65);
      btn.textContent = `+${k}`;
    }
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
