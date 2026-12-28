/**
 * LightFit v2.0 · Dopamine Large-Card Bento Architecture
 */
import {
  SPLIT_MODES, BODY_PARTS, EXERCISE_LIBRARY, EXERCISE_MAP, buildWorkoutItem,
  RECOMMENDED_MEALS, QUICK_FAVORITES, SWIM_STROKES, calcSwimKcal, estimateSportKcal
} from './data.js';
import {
  ROLES, getRole, setRole, getState, saveState,
  getTodaySummary, getTodayPlanIndex, getTodayDowLabel, getTodayDateStr,
  updateProfile, addFoodLog, removeFoodLog, addBurnCal, removeBurnLog, setMyNote, getFrequentFoods,
  syncToCloud, fetchPartnerFromCloud, getCachedPartner, saveDeepSeekKeyLocal
} from './store.js';
import { compressImageFile, extractFoodCutout, recognizeFoodPhoto, estimateFoodText, estimateSportWithAI } from './ai.js';
import { artHeroRings, artFineWorkout, artFineDiet, artPlanCard, artHighFive } from './illustrations.js';
import { CARTOON_AVATARS, renderAvatarContent } from './avatars.js';

const ui = {
  tab: 'today',
  selectedDay: getTodayPlanIndex(),
  recTab: getDefaultRecTab(),
  quickLogTab: 'diet',
  mealType: getDefaultMealType(),
  draftFood: null,
  sportPreset: 'swim',
  customSportName: '',
  sportVal: 45,
  draftSport: null,
  swimStroke: 'breast',
  swimMode: 'time',
  workoutKey: null,
  demoIdx: 0,
  demoFrame: 0,
  restSec: 0,
  showExPicker: false,
  pickerPart: '全部',
  lastRemainCal: null,
  deckOrder: ['workout', 'partner', 'diet'],
  fanType: null,
  fanFilter: 'all',
  fanMacro: 'protein',
  fanIdx: 0,
  photoScanning: false,
  scanThumb: '',
  justLanded: false
};

let demoTimer = null;
let restTimer = null;
let toastTimer = null;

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
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

const THEME_LIST = [
  { id: 'berry', name: '莓果微醺', meta: '#DF6886' },
  { id: 'mint', name: '海盐薄荷', meta: '#48927C' },
  { id: 'peach', name: '蜜桃日落', meta: '#EE8C5B' },
  { id: 'lavender', name: '香芋电光', meta: '#7A7FF2' }
];

function updateTheme() {
  const s = getState();
  const idx = (typeof s.bgIndex === 'number' && s.bgIndex >= 0 && s.bgIndex < THEME_LIST.length) ? s.bgIndex : 0;
  const th = THEME_LIST[idx];
  document.body.dataset.theme = th.id;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = th.meta;
}

const TAB_ORDER = ['today', 'plan', 'growth', 'profile'];
const TAB_TO_SLOT = { today: 0, plan: 1, growth: 3, profile: 4 };
const SLOT_TO_TAB = { 0: 'today', 1: 'plan', 3: 'growth', 4: 'profile' };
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

function updateTabBar(animate = false) {
  document.querySelectorAll('#tabTrack .tab-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === ui.tab);
  });
  moveGlassSlider(TAB_TO_SLOT[ui.tab] ?? 0, animate);
}

function spawnBurst(x, y, symbols = ['☀️', '✨', '💛']) {
  for (let i = 0; i < 8; i++) {
    const el = document.createElement('div');
    el.className = 'burst-particle';
    el.textContent = symbols[i % symbols.length];
    const angle = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.4;
    const dist = 48 + Math.random() * 40;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    el.style.setProperty('--dy', `${Math.sin(angle) * dist - 22}px`);
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }
}

function spawnDissolve(rect) {
  const colors = ['#BFB0FF', '#FBC676', '#B6DEFA', '#EC9AF8', '#BCEFD0'];
  for (let i = 0; i < 16; i++) {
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
  const colors = ['#BFB0FF', '#FBC676', '#B6DEFA', '#EC9AF8', '#BCEFD0', '#111114'];
  for (let i = 0; i < 28; i++) {
    const el = document.createElement('div');
    el.className = 'confetti-piece';
    el.style.left = `${10 + Math.random() * 80}vw`;
    el.style.background = colors[i % colors.length];
    el.style.setProperty('--dur', `${1.2 + Math.random() * 0.9}s`);
    el.style.setProperty('--drift', `${(Math.random() - 0.5) * 140}px`);
    el.style.setProperty('--rot', `${(Math.random() - 0.5) * 720}deg`);
    el.style.animationDelay = `${Math.random() * 0.2}s`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2400);
  }
}

function animateRollNumber(el, fromVal, toVal, duration = 500) {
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

function getWeekDates() {
  const now = new Date();
  const todayIdx = getTodayPlanIndex(); // 0=周一
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(now.getDate() + (i - todayIdx));
    return d.getDate();
  });
}

function render() {
  updateTheme();
  updateTabBar();
  const root = document.getElementById('appRoot');
  root.classList.toggle('is-home', ui.tab === 'today');
  if (ui.tab === 'today') {
    const prev = ui.lastRemainCal;
    root.innerHTML = renderToday();
    const cur = getTodaySummary().deficit;
    if (prev !== null && prev !== cur) {
      const el = document.getElementById('heroDeficitNum');
      if (el) {
        const start = performance.now();
        const frame = (now) => {
          const p = Math.min(1, (now - start) / 480);
          const v = Math.round(prev + (cur - prev) * (1 - Math.pow(1 - p, 3)));
          el.textContent = v >= 0 ? `-${v}` : `+${Math.abs(v)}`;
          if (p < 1) requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }
    }
    ui.lastRemainCal = cur;
  } else if (ui.tab === 'plan') {
    root.innerHTML = renderPlan();
  } else if (ui.tab === 'growth') {
    root.innerHTML = renderGrowth();
    bindWeightScrubber();
  } else if (ui.tab === 'profile') {
    root.innerHTML = renderProfile();
  }
}

/* ==================== 1. 今日页（1:1 方案 H2 · 莓果波浪 + 3D 悬浮圆环 + 撞色双卡） ==================== */
function getGreetingPrefix() {
  const h = new Date().getHours();
  if (h < 11) return '早安';
  if (h < 14) return '午安';
  if (h < 19) return '下午好';
  return '晚安';
}

function renderFloatMacroCard(cls, macroKey, iconPath, remainVal, pct, label, ringColor, trackColor) {
  const r = 29;
  const circ = 2 * Math.PI * r;
  // 圆环展示剩余额度比例（随摄入减少，视觉直觉清晰）
  const remainRatio = Math.max(0.06, Math.min(1, 1 - pct / 100));
  const offset = circ * (1 - remainRatio);
  return `
    <div class="mf-card ${cls}" data-action="openMacroRecMenu" data-macro="${macroKey}">
      <img class="mf-3d-icon" src="${iconPath}" alt="${label}" />
      <div class="mf-ring-box">
        <svg viewBox="0 0 74 74">
          <circle cx="37" cy="37" r="${r}" fill="none" stroke="${trackColor}" stroke-width="7.5" />
          <circle cx="37" cy="37" r="${r}" fill="none" stroke="${ringColor}" stroke-width="7.5" stroke-linecap="round"
            stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" />
        </svg>
        <div class="mf-ring-val">${remainVal}g</div>
      </div>
      <div class="mf-name">${label}</div>
      <div class="mf-sub-tag">${remainVal > 0 ? '还能再吃' : '今日达标 ✓'}</div>
    </div>
  `;
}

function renderWifeMiniRing(pct) {
  const r = 6.5;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.max(0.1, Math.min(1, pct / 100)));
  return `
    <svg class="hd-mini-ring" viewBox="0 0 18 18">
      <circle cx="9" cy="9" r="${r}" fill="none" stroke="rgba(255,255,255,0.34)" stroke-width="2.6" />
      <circle cx="9" cy="9" r="${r}" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"
        stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" />
    </svg>
  `;
}

function renderToday() {
  const s = getState();
  const summary = getTodaySummary();
  const todayIdx = getTodayPlanIndex();
  const now = new Date();
  const dateHeader = `${now.getMonth() + 1}月${now.getDate()}日 · ${getTodayDowLabel()}`;

  const todayPlan = s.weekPlan[todayIdx] || s.weekPlan[0];
  const todayTpl = todayPlan.key ? s.workoutTemplates[todayPlan.key] : null;
  const isRest = !todayTpl || s.workoutStatus === 'rest' || s.workoutStatus === 'postponed';
  const workoutTitle = isRest ? '休息恢复日' : todayTpl.title;
  const workoutSub = isRest ? '建议轻松游泳或拉伸' : `${todayTpl.items.length}动作 · ${todayTpl.estMin}分钟`;

  const partner = getCachedPartner();
  const roleId = getRole() || 'husband';
  const roleCfg = ROLES[roleId] || ROLES.husband;
  const partnerName = partner?.name || roleCfg.partnerLabel;
  const partnerChar = partnerName.slice(0, 1);
  const partnerBurn = partner?.isToday ? (Number(partner.burnCal) || 0) : 0;
  const partnerEaten = partner?.isToday ? (Number(partner.eatenCal) || 0) : 0;

  const deficitSign = summary.deficit >= 0 ? `-${summary.deficit}` : `+${Math.abs(summary.deficit)}`;
  const deficitLabel = summary.deficit >= 0 ? '今日热量缺口' : '今日热量盈余';
  const curTheme = THEME_LIST[(typeof s.bgIndex === 'number' && s.bgIndex >= 0 && s.bgIndex < THEME_LIST.length) ? s.bgIndex : 0];

  return `
    <!-- 满幅波浪顶图（支持 4 套多巴胺背景一键切换） -->
    <section class="wave-hero anim-in">
      <div class="wh-top-row">
        <div>
          <div class="wh-greet">${getGreetingPrefix()}，${esc(s.profile?.nickname || roleCfg.label)}</div>
          <div class="wh-date-row">
            <span class="wh-date">${dateHeader}</span>
          </div>
        </div>
        <div class="wh-avatar" data-action="goProfile">
          ${renderAvatarContent(s.profile, roleId)}
        </div>
      </div>

      <div class="wh-hero-center">
        <div class="wh-label">${deficitLabel}</div>
        <div class="wh-big-num"><span id="heroDeficitNum" style="font-size:inherit;margin:0;">${deficitSign}</span><span>kcal</span></div>
        <div class="wh-pills">
          <button class="wh-pill" data-action="openBurnMenu">总消耗 ${summary.totalBurn} kcal <span class="wh-pill-arrow">›</span></button>
          <button class="wh-pill" data-action="openIntakeMenu">已摄入 ${summary.eatenCal} kcal <span class="wh-pill-arrow">›</span></button>
        </div>
      </div>

      <svg class="wave-bottom-svg" viewBox="0 0 430 36" preserveAspectRatio="none">
        <path d="M0,18 Q108,38 215,16 T430,18 L430,36 L0,36 Z" fill="var(--bg)" />
      </svg>
    </section>

    <div class="home-body">
      <!-- 3 张高低错落微倾悬浮 3D 营养素圆环卡（显示还能再吃多少，点击按剩余量推荐餐食） -->
      <section class="macro-float-row anim-in d1">
        ${renderFloatMacroCard('c-p', 'protein', './assets/icons3d/protein.png', summary.proteinRemain, summary.proteinPct, '蛋白质', '#4F917D', 'rgba(79,145,125,0.16)')}
        ${renderFloatMacroCard('c-c', 'carb', './assets/icons3d/carb.png', summary.carbRemain, summary.carbPct, '碳水', '#F0AE3C', 'rgba(240,174,60,0.18)')}
        ${renderFloatMacroCard('c-f', 'fat', './assets/icons3d/fat.png', summary.fatRemain, summary.fatPct, '脂肪', '#DF6886', 'rgba(223,104,134,0.16)')}
      </section>

      <!-- 下方不对称和谐撞色双卡（今日训练 + 老婆今日） -->
      <section class="home-dual-grid anim-in d2">
        <div class="hd-work-card" data-action="${isRest ? 'goPlan' : 'startWorkout'}" data-key="${todayPlan.key || ''}">
          <svg class="hd-contours" viewBox="0 0 140 140" fill="none">
            <circle cx="92" cy="36" r="30" stroke="#FFFFFF" stroke-width="2" />
            <circle cx="92" cy="36" r="50" stroke="#FFFFFF" stroke-width="2" />
            <circle cx="92" cy="36" r="70" stroke="#FFFFFF" stroke-width="2" />
          </svg>
          <div>
            <span class="hd-tag">${s.workoutStatus === 'done' ? '今日已完成 ✓' : '今日训练'}</span>
            <div class="hd-title">${esc(workoutTitle)}</div>
            <div class="hd-sub">${esc(workoutSub)}</div>
          </div>
          <div class="hd-foot">
            <img class="hd-dumbbell" src="./assets/icons3d/dumbbell.png" alt="训练" />
            <span class="hd-go">→</span>
          </div>
        </div>

        <div class="hd-wife-card" data-action="openPartner">
          <div class="hd-wife-head">
            <span class="hd-wife-av" style="overflow:hidden;padding:0;"><img src="./assets/avatars/${roleId === 'wife' ? 'boy3d' : 'girl3d'}.png" alt="${esc(partnerName)}" style="width:100%;height:100%;object-fit:cover;display:block;" /></span>
            <span>${esc(partnerName)}今日</span>
          </div>
          <div class="hd-wife-stats">
            <div class="hd-wife-row">
              <span class="hd-wife-left">${renderWifeMiniRing(Math.min(100, Math.round((partnerBurn / 450) * 100)))}<span>消耗</span></span>
              <span>+${partnerBurn} kcal</span>
            </div>
            <div class="hd-wife-row">
              <span class="hd-wife-left">${renderWifeMiniRing(Math.min(100, Math.round((partnerEaten / 1600) * 100)))}<span>摄入</span></span>
              <span>${partnerEaten} kcal</span>
            </div>
          </div>
          <button class="hd-poke-btn" data-action="quickPoke" data-stop="1">贴贴 ♥</button>
        </div>
      </section>
    </div>
  `;
}

/* ==================== 2. 计划页（垂直巨型大卡片 · 对标 0101 Your Tasks） ==================== */
function renderPlan() {
  const s = getState();
  const keys = ['push', 'pull', 'legs', 'cardio'];
  const descMap = {
    push: '胸大肌 · 三角肌前中束 · 三头',
    pull: '背阔肌 · 中背厚度 · 二头后束',
    legs: '股四头 · 腘绳肌 · 臀部核心',
    cardio: '黄金燃脂心率 · 心肺与核心'
  };

  return `
    <div class="page-head anim-in">
      <div class="page-title">训练计划</div>
    </div>

    <div class="split-pills anim-in d1">
      ${Object.values(SPLIT_MODES).map((m) => `
        <button class="sp-pill ${s.splitMode === m.id ? 'active' : ''}" data-action="setSplit" data-mode="${m.id}">${esc(m.name)}</button>
      `).join('')}
    </div>

    <div class="anim-in d2">
      ${keys.map((k) => {
        const tpl = s.workoutTemplates[k];
        if (!tpl) return '';
        return `
          <div class="giant-card" data-action="startWorkout" data-key="${k}">
            <div class="gc-left">
              <div>
                <div class="gc-title">${esc(tpl.title.split(' · ')[0])}</div>
                <div class="gc-sub">${descMap[k]}</div>
              </div>
              <div class="gc-badges">
                <span class="gc-count">${tpl.items.length}</span>
                <span class="gc-time">约 ${tpl.estMin} 分钟 · ${tpl.estCal} kcal</span>
              </div>
            </div>
            ${artPlanCard(k)}
          </div>
        `;
      }).join('')}
    </div>
  `;
}

/* ==================== 3. 成长页（块状打卡进度卡 + 滑图体重卡） ==================== */
function renderGrowth() {
  const s = getState();
  const summary = getTodaySummary();
  const weights = s.weightHistory || [{ date: getTodayDateStr(), weight: s.profile.weightKg }];
  const curW = s.profile.weightKg;
  const diffW = (curW - s.profile.targetWeightKg).toFixed(1);

  const hist = [...(s.dailyHistory || [])];
  hist.push({ date: getTodayDateStr(), eatenCal: summary.eatenCal, burnCal: summary.burnCal, targetCal: summary.targetCal });
  const recent7 = hist.slice(-7);
  while (recent7.length < 7) recent7.unshift({ date: '', eatenCal: 0, burnCal: 0, targetCal: summary.targetCal });

  const pts = weights.length >= 2 ? weights : [weights[0], weights[0]];
  const vals = pts.map((p) => Number(p.weight));
  const minV = Math.min(...vals) - 0.5;
  const maxV = Math.max(...vals) + 0.5;
  const span = Math.max(0.5, maxV - minV);
  const svgPts = pts.map((p, i) => {
    const x = 18 + (i / Math.max(1, pts.length - 1)) * 284;
    const y = 114 - ((Number(p.weight) - minV) / span) * 86;
    return [x, y, p.weight];
  });
  const lineD = svgPts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const areaD = `${lineD} L${svgPts[svgPts.length - 1][0].toFixed(1)},128 L${svgPts[0][0].toFixed(1)},128 Z`;

  const weekBurn = recent7.reduce((acc, d) => acc + (Number(d.burnCal) || 0), 0);
  const activeDays = recent7.filter((d) => (d.eatenCal || 0) > 0 || (d.burnCal || 0) > 0).length;

  return `
    <div class="page-head anim-in">
      <div class="page-title">成长</div>
      <span class="sp-pill active">连胜 ${s.streakDays || 1} 天</span>
    </div>

    <!-- 紫色 Hero：7日块状打卡大卡 -->
    <div class="growth-hero-card anim-in d1">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <span style="font-size:15px;font-weight:900;">本周活跃 · ${activeDays}/7 天</span>
        <span class="bc-tag">轻衡节奏</span>
      </div>
      <div class="bp-grid">
        ${recent7.map((d, i) => {
          const active = (d.eatenCal || 0) > 0 || (d.burnCal || 0) > 0;
          const h = active ? Math.min(92, Math.max(52, Math.round(((d.eatenCal || 900) / Math.max(1, d.targetCal)) * 86))) : 38;
          const lbl = i === 6 ? '今天' : (d.date ? d.date.slice(8) : '-');
          return `
            <div class="bp-col">
              <div class="bp-bar" style="height:${h}px;background:rgba(255,255,255,0.65);">
                <div class="bp-cap ${active ? 'ok' : 'idle'}">${active ? '✓' : '·'}</div>
              </div>
              <span class="bp-lbl" style="color:#111114;opacity:0.75;">${lbl}</span>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <!-- 双列多巴胺指标卡（薄荷绿 + 暖杏橙） -->
    <div class="growth-bento-2 anim-in d2">
      <div class="gb-card mint" data-action="logWeight" style="cursor:pointer;">
        <div class="bc-top">
          <span class="gb-k">距目标体重</span>
          <span class="bc-arrow">＋</span>
        </div>
        <div>
          <div class="gb-v">${diffW > 0 ? `-${diffW}` : '达标'}<small style="font-size:13px;margin-left:2px;">kg</small></div>
          <div class="gb-sub">目标 ${s.profile.targetWeightKg} kg</div>
        </div>
      </div>
      <div class="gb-card honey" data-action="openQuickLog" data-tab="exercise" style="cursor:pointer;">
        <div class="bc-top">
          <span class="gb-k">近7日消耗</span>
          <span class="bc-arrow">↗</span>
        </div>
        <div>
          <div class="gb-v">+${weekBurn}</div>
          <div class="gb-sub">kcal · 运动燃脂</div>
        </div>
      </div>
    </div>

    <!-- 冰蓝体重曲线滑图大卡 -->
    <div class="measure-card anim-in d3">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <div>
          <div style="font-size:12px;font-weight:800;opacity:0.7;">体重趋势（手指滑动看每日）</div>
          <div style="font-size:28px;font-weight:900;letter-spacing:-1px;">${curW} <small style="font-size:13px;font-weight:700;opacity:0.7;">kg</small></div>
        </div>
        <button class="btn btn-primary btn-xs" data-action="logWeight">＋ 记体重</button>
      </div>
      <div id="weightChartWrap" class="chart-wrap" data-points='${esc(JSON.stringify(pts))}'>
        <div id="weightTooltip" class="chart-tooltip"></div>
        <svg class="chart-svg" viewBox="0 0 320 136">
          <defs>
            <linearGradient id="wGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.72" />
              <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.05" />
            </linearGradient>
          </defs>
          <path d="${areaD}" fill="url(#wGrad)" />
          <path d="${lineD}" fill="none" stroke="#111114" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
          <line id="weightScrubLine" x1="0" y1="12" x2="0" y2="128" stroke="#111114" stroke-width="1.8" stroke-dasharray="3 3" opacity="0" />
          ${svgPts.map(([x, y, w]) => `
            <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="#FFFFFF" stroke="#111114" stroke-width="2.5" />
            <text x="${x.toFixed(1)}" y="${(y - 9).toFixed(1)}" text-anchor="middle" font-size="10" fill="#111114" font-weight="800">${w}</text>
          `).join('')}
        </svg>
      </div>
    </div>
  `;
}

/* ==================== 4. 我的页（精准还原参考图 Profile：3色卡 + 极简线性列表） ==================== */
function renderProfile() {
  const s = getState();
  const p = s.profile;
  const roleId = getRole() || 'husband';
  const thIdx = (typeof s.bgIndex === 'number' && s.bgIndex >= 0 && s.bgIndex < THEME_LIST.length) ? s.bgIndex : 0;

  return `
    <div class="profile-center anim-in">
      <div class="pf-avatar" data-action="openAvatarName">
        ${renderAvatarContent(p, roleId)}
      </div>
      <div class="pf-name-btn" data-action="openAvatarName">
        <span class="pf-name">${esc(p.nickname)}</span>
        <span style="font-size:13px;opacity:0.6;">✎</span>
      </div>
      <div class="pf-sub">${ROLES[roleId]?.label || '老公'} · 点头像或名字可随时修改</div>
    </div>

    <!-- 3 色多巴胺核心指标卡 -->
    <div class="pf-stat-3 anim-in d1">
      <div class="pf-stat-box mint">
        <div class="pfs-k">当前体重</div>
        <div class="pfs-v">${p.weightKg}<small>kg</small></div>
      </div>
      <div class="pf-stat-box sky">
        <div class="pfs-k">目标体重</div>
        <div class="pfs-v">${p.targetWeightKg}<small>kg</small></div>
      </div>
      <div class="pf-stat-box honey">
        <div class="pfs-k">每日目标</div>
        <div class="pfs-v">${s.targets.trainingDayCal}<small>kcal</small></div>
      </div>
    </div>

    <!-- 极简线性功能列表 -->
    <div class="pf-list anim-in d2">
      <div class="pf-row" data-action="openAvatarName">
        <div class="pf-row-ico">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M5 20c1.4-3.6 4-5.4 7-5.4s5.6 1.8 7 5.4"/></svg>
        </div>
        <div class="pf-row-main">
          <div class="pf-row-title">卡通头像与昵称</div>
          <div class="pf-row-sub">8 款男女卡通头像 · 支持相册上传</div>
        </div>
        <span class="pf-chevron">›</span>
      </div>

      <div class="pf-row" data-action="openBodySheet">
        <div class="pf-row-ico">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12 20V10M18 20V4M6 20v-4"/></svg>
        </div>
        <div class="pf-row-main">
          <div class="pf-row-title">身体数据与热量目标</div>
          <div class="pf-row-sub">${p.heightCm}cm · ${p.age}岁 · BMR ${s.targets.bmr}</div>
        </div>
        <span class="pf-chevron">›</span>
      </div>

      <div class="pf-row" data-action="openRolePicker">
        <div class="pf-row-ico">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
        </div>
        <div class="pf-row-main">
          <div class="pf-row-title">切换身份</div>
          <div class="pf-row-sub">当前为「${ROLES[roleId]?.label || '老公'}」</div>
        </div>
        <span class="pf-chevron">›</span>
      </div>

      <div class="pf-row" data-action="cycleTheme">
        <div class="pf-row-ico">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2"/></svg>
        </div>
        <div class="pf-row-main">
          <div class="pf-row-title">多彩主题背景</div>
          <div class="pf-row-sub">当前：${THEME_LIST[thIdx].name}（点此切换）</div>
        </div>
        <span class="pf-chevron">›</span>
      </div>
    </div>
  `;
}

/* ==================== 弹层：卡通头像 & 昵称一键修改 ==================== */
function openAvatarNameModal() {
  const s = getState();
  const p = s.profile;
  const roleId = getRole() || 'husband';
  const curId = p.avatarId || (roleId === 'wife' ? 'f1' : 'm1');
  document.getElementById('tabBar').classList.add('hidden');
  document.getElementById('appRoot').classList.add('sheet-open');
  const existingOpen = Boolean(document.getElementById('activeSheet')?.classList.contains('is-open'));
  document.getElementById('modalHost').innerHTML = `
    <div class="sheet-mask ${existingOpen ? 'is-open' : ''}" data-action="closeModal">
      <div class="sheet ${existingOpen ? 'is-open' : ''}" id="activeSheet" data-stop="1">
        <div class="sheet-handle"></div>
        <div class="sheet-head">
          <span class="sheet-title">头像与昵称</span>
          <button class="close-btn" data-action="closeModal">×</button>
        </div>

        <div class="field" style="margin-bottom:14px;">
          <label>你的名字</label>
          <input class="input" id="quickNickInput" value="${esc(p.nickname)}" placeholder="输入新昵称" />
        </div>

        <div style="font-size:12px;font-weight:800;color:var(--ink-2);">选择卡通头像（4男 · 4女）</div>
        <div class="avatar-pick-grid">
          ${CARTOON_AVATARS.map((a) => `
            <button class="av-pick-item ${!p.avatar && curId === a.id ? 'active' : ''}" data-action="pickCartoonAvatar" data-id="${a.id}">
              ${a.svg}
              <span>${a.name}</span>
            </button>
          `).join('')}
        </div>

        <div class="action-pair">
          <label class="btn btn-soft" style="display:inline-flex;align-items:center;justify-content:center;">
            相册上传
            <input type="file" accept="image/*" id="avatarInput" style="display:none" />
          </label>
          <button class="btn btn-primary" data-action="saveQuickNick">保存昵称</button>
        </div>
      </div>
    </div>
  `;
  bindSheetDragDismiss(true);
}

/* ==================== 弹层 A：今日饮食账本 + 32 套参考大抽屉 ==================== */
function openDietStudioModal() {
  document.getElementById('tabBar').classList.add('hidden');
  document.getElementById('appRoot').classList.add('sheet-open');
  renderDietStudioModal();
}

function renderDietStudioModal() {
  const s = getState();
  const summary = getTodaySummary();
  const recList = RECOMMENDED_MEALS[ui.recTab] || [];

  const existingOpen = Boolean(document.getElementById('activeSheet')?.classList.contains('is-open'));
  document.getElementById('modalHost').innerHTML = `
    <div class="sheet-mask ${existingOpen ? 'is-open' : ''}" data-action="closeModal">
      <div class="sheet ${existingOpen ? 'is-open' : ''}" id="activeSheet" data-stop="1">
        <div class="sheet-handle"></div>
        <div class="sheet-head">
          <span class="sheet-title">今日饮食 · ${summary.eatenCal} kcal</span>
          <button class="close-btn" data-action="closeModal">×</button>
        </div>

        <button class="shutter-card" style="width:100%;border:none;text-align:left;" data-action="openQuickLog" data-tab="diet">
          <div class="shutter-left">
            <div class="shutter-lens">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                <circle cx="12" cy="13" r="3.5"/>
              </svg>
            </div>
            <div>
              <div class="shutter-title">拍一餐 / 记饮食</div>
              <div class="shutter-sub">AI 自动识别热量与蛋白</div>
            </div>
          </div>
          <div class="shutter-arrow">＋</div>
        </button>

        ${(s.foodLogs || []).length === 0 ? `
          <div style="text-align:center;padding:18px 0;font-size:13px;font-weight:700;color:var(--ink-3);">今日暂无记录</div>
        ` : `
          <div style="margin-bottom:16px;">
            ${s.foodLogs.map((item) => `
              <div class="swipe-item" data-swipe-id="${item.id}">
                <div class="swipe-del-bg" data-action="delFoodInSheet" data-id="${item.id}">删除</div>
                <div class="log-row">
                  ${item.thumb ? `<img class="log-thumb" src="${item.thumb}" alt="" />` : `<div class="log-dot-badge">${esc(item.mealType)}</div>`}
                  <div class="log-main">
                    <div class="log-top">
                      <span class="log-name">${esc(item.name)}</span>
                      <span class="log-cal">${item.cal}</span>
                    </div>
                    <div style="display:flex;justify-content:space-between;margin-top:2px;">
                      <span class="log-meta">${esc(item.time)} · 蛋白 ${item.p}g</span>
                      <span class="log-meta" data-action="delFoodInSheet" data-id="${item.id}" style="cursor:pointer;">✕</span>
                    </div>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        `}

        <div style="font-size:14px;font-weight:900;margin:8px 0 10px;">餐食参考（一键添加）</div>
        <div class="rec-tabs">
          ${[['breakfast', '早餐'], ['lunch', '午餐'], ['dinner', '晚餐'], ['snack', '加餐']].map(([k, label]) => `
            <button class="rec-tab ${ui.recTab === k ? 'active' : ''}" data-action="setRecTabInSheet" data-tab="${k}">${label}</button>
          `).join('')}
        </div>
        <div>
          ${recList.map((m, idx) => `
            <div class="ex-row">
              <div class="ex-body">
                <div class="ex-name">${esc(m.name)}</div>
                <div class="ex-meta">${m.cal} kcal · 蛋白 ${m.p}g</div>
              </div>
              <button class="btn btn-primary btn-xs" data-action="addRecMealInSheet" data-idx="${idx}">＋</button>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
  bindSheetDragDismiss();
  bindFoodSwipes();
}

/* ==================== 弹层 B：身体数据编辑抽屉 ==================== */
function openBodySheet() {
  const s = getState();
  const p = s.profile;
  document.getElementById('tabBar').classList.add('hidden');
  document.getElementById('appRoot').classList.add('sheet-open');
  const existingOpen = Boolean(document.getElementById('activeSheet')?.classList.contains('is-open'));
  document.getElementById('modalHost').innerHTML = `
    <div class="sheet-mask ${existingOpen ? 'is-open' : ''}" data-action="closeModal">
      <div class="sheet ${existingOpen ? 'is-open' : ''}" id="activeSheet" data-stop="1">
        <div class="sheet-handle"></div>
        <div class="sheet-head">
          <span class="sheet-title">身体数据与目标</span>
          <button class="close-btn" data-action="closeModal">×</button>
        </div>
        <div class="field" style="margin-bottom:10px;"><label>昵称</label><input class="input" id="inpNickname" value="${esc(p.nickname)}" /></div>
        <div class="form-grid">
          <div class="field"><label>性别</label><select class="input" id="inpGender"><option value="male" ${p.gender === 'male' ? 'selected' : ''}>男</option><option value="female" ${p.gender === 'female' ? 'selected' : ''}>女</option></select></div>
          <div class="field"><label>目标</label><select class="input" id="inpGoal"><option value="cut" ${p.goal === 'cut' ? 'selected' : ''}>温和减脂</option><option value="maintain" ${p.goal === 'maintain' ? 'selected' : ''}>维持塑形</option><option value="bulk" ${p.goal === 'bulk' ? 'selected' : ''}>干净增肌</option></select></div>
          <div class="field"><label>身高 (cm)</label><input class="input" type="number" id="inpHeight" value="${p.heightCm}" /></div>
          <div class="field"><label>年龄</label><input class="input" type="number" id="inpAge" value="${p.age}" /></div>
          <div class="field"><label>当前体重 (kg)</label><input class="input" type="number" step="0.1" id="inpWeight" value="${p.weightKg}" /></div>
          <div class="field"><label>目标体重 (kg)</label><input class="input" type="number" step="0.1" id="inpTargetWeight" value="${p.targetWeightKg}" /></div>
        </div>
        <button class="btn btn-primary btn-full" style="margin-top:16px;" data-action="saveProfile">保存并更新目标</button>
      </div>
    </div>
  `;
  bindSheetDragDismiss();
}

/* ==================== 弹层 C：极简「记录一笔」 ==================== */
const SPORT_PRESETS = [
  { id: 'swim', name: '游泳', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 17c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0"/><circle cx="15" cy="7" r="2"/><path d="M6 13l4-3 4 2 3-2"/></svg>' },
  { id: 'run', name: '跑步', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="15" cy="5" r="2"/><path d="M9 11l3-2 3 2 3-1M11 13l-3 6M14 13l3 6"/></svg>' },
  { id: 'badminton', name: '球类', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M7 7c2.5 2.5 2.5 7.5 0 10M17 7c-2.5 2.5-2.5 7.5 0 10"/></svg>' },
  { id: 'bike', name: '骑行', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="6.5" cy="16.5" r="3.5"/><circle cx="17.5" cy="16.5" r="3.5"/><path d="M6.5 16.5L11 9h4l2.5 7.5M11 9l-2 7.5"/></svg>' },
  { id: 'custom', name: '自定义', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>' }
];

function calcCurrentSportKcal(s) {
  const w = s.profile?.weightKg || 68;
  if (ui.sportPreset === 'swim') return calcSwimKcal(ui.swimStroke, ui.swimMode, ui.sportVal, w);
  const mapName = { run: '慢跑', badminton: '羽毛球', bike: '骑行', custom: ui.customSportName || '有氧运动' };
  return estimateSportKcal(mapName[ui.sportPreset] || '有氧', ui.sportVal, w);
}

function openQuickLogModal(tab = 'diet') {
  ui.quickLogTab = tab;
  ui.draftFood = null;
  ui.draftSport = null;
  ui.photoScanning = false;
  ui.scanThumb = '';
  ui.justLanded = false;
  document.getElementById('tabBar').classList.add('hidden');
  document.getElementById('appRoot').classList.add('sheet-open');
  mountQuickLogShell();
}

function getFrequentQuickList() {
  const realFreq = getFrequentFoods() || [];
  const merged = [];
  const seen = new Set();
  for (const it of realFreq) {
    if (!it?.name || seen.has(it.name)) continue;
    seen.add(it.name);
    merged.push({ ...it, isReal: true });
    if (merged.length >= 6) break;
  }
  const extraDefaults = [
    ...QUICK_FAVORITES,
    { name: '牛油果滑蛋吐司', cal: 340, p: 16, c: 28, f: 18 },
    { name: '香煎三文鱼饭', cal: 520, p: 36, c: 48, f: 19 },
    { name: '酸奶蓝莓燕麦', cal: 360, p: 18, c: 50, f: 9 },
    { name: '荞麦冷面鸡丝', cal: 410, p: 34, c: 48, f: 8 }
  ];
  for (const f of extraDefaults) {
    if (merged.length >= 6) break;
    if (!seen.has(f.name)) {
      seen.add(f.name);
      merged.push({ ...f, isReal: false });
    }
  }
  return merged;
}

function renderMiniMacroRing(val, goal, color, trackColor, label) {
  const r = 22;
  const circ = 2 * Math.PI * r;
  const num = Math.max(0, Number(val) || 0);
  const pct = num === 0 ? 0 : Math.max(0.05, Math.min(1, num / Math.max(1, goal)));
  const offset = circ * (1 - pct);
  return `
    <div class="ql-mr-pill">
      <div class="ql-mr-svgbox">
        <svg viewBox="0 0 54 54">
          <circle cx="27" cy="27" r="${r}" fill="none" stroke="${trackColor}" stroke-width="5.5" />
          ${num > 0 ? `<circle class="${ui.justLanded ? 'ql-mr-anim' : ''}" cx="27" cy="27" r="${r}" fill="none" stroke="${color}" stroke-width="5.5" stroke-linecap="round"
            stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" />` : ''}
        </svg>
        <div class="ql-mr-num">${Math.round(num)}g</div>
      </div>
      <div class="ql-mr-lbl">${label}</div>
    </div>
  `;
}

function buildQuickDietInner() {
  const d = ui.draftFood;
  const finalCal = d ? Math.max(0, (Number(d.cal) || 0) + (d.oilOffset || 0)) : 0;
  const freqList = getFrequentQuickList();
  const badgePalettes = [
    ['#FDF0F3', '#DF6483'],
    ['#EDF7F2', '#4F917D'],
    ['#FEF6E4', '#D9931B'],
    ['#F0F1FF', '#6D72E8'],
    ['#FFF2E8', '#E07A3D'],
    ['#EAF7F8', '#3B96A3']
  ];

  return `
    ${ui.photoScanning ? `
      <div class="ql-scan-stage" id="qlScanStage">
        <div class="ql-scan-ring"></div>
        <div class="ql-scan-frame">
          <img id="qlScanImg" src="${ui.scanThumb}" alt="识别中" />
          <div class="ql-scan-beam"></div>
        </div>
        <div class="ql-scan-status">✨ AI 正在分析蛋白 / 碳水 / 脂肪并抠图...</div>
      </div>
    ` : `
      <label class="ql-hero-capture">
        <div class="ql-cam-orb">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
            <circle cx="12" cy="13" r="4"/>
          </svg>
        </div>
        <div class="ql-cam-copy">
          <div class="ql-cam-title">拍照识别餐食</div>
          <div class="ql-cam-sub">自动分析蛋白 / 碳水 / 脂肪并抠图</div>
        </div>
        <span class="ql-cam-arrow">›</span>
        <input type="file" accept="image/*" id="foodPhotoInput" style="display:none" />
      </label>
    `}

    <div class="ql-manual-bar">
      <input id="foodTextInput" placeholder="手动输入吃了什么，如牛肉面、煎蛋..." />
      <button class="ql-send-btn" data-action="estimateFoodText" aria-label="估算">↑</button>
    </div>

    ${!d ? `
      <div class="ql-freq-head">
        <span class="ql-freq-title">常记推荐</span>
        <span style="font-size:11px;font-weight:700;color:var(--ink-3);">轻点直接记入</span>
      </div>
      <div class="ql-freq-grid">
        ${freqList.map((f, idx) => {
          const hasRealPhoto = f.thumb && f.thumb.startsWith('data:image');
          const [bg, fg] = badgePalettes[idx % badgePalettes.length];
          const ch = (f.name || '餐').slice(0, 1);
          return `
            <button class="ql-freq-card" data-action="addQuickFreq" data-idx="${idx}">
              ${hasRealPhoto
                ? `<img class="ql-freq-plate" src="${f.thumb}" alt="${esc(f.name)}" />`
                : `<span class="ql-freq-badge" style="background:${bg};color:${fg};">${esc(ch)}</span>`}
              <div class="ql-freq-info">
                <div class="ql-freq-name">${esc(f.name)}</div>
                <div class="ql-freq-meta"><span class="ql-freq-cal">${f.cal} kcal</span> · 蛋${f.p || 0}g</div>
              </div>
            </button>
          `;
        }).join('')}
      </div>
    ` : `
      <div class="ql-result-dock" id="qlResultDock">
        <div class="ql-res-top">
          ${d.cutoutUrl || d.thumb ? `
            <div class="ql-sticker-slot" id="qlStickerSlot">
              <img class="ql-sticker-img ${d.cutoutMode === 'alpha' ? '' : 'is-plate'}" src="${d.cutoutUrl || d.thumb}" alt="${esc(d.name)}" />
            </div>
          ` : `
            <div class="ql-sticker-slot" id="qlStickerSlot" style="width:68px;height:68px;background:linear-gradient(145deg,#FDF0F3,#FDE2E8);font-size:24px;font-weight:900;color:#DF6282;">
              ${esc((d.name || '餐').slice(0, 1))}
            </div>
          `}
          <div class="ql-res-meta">
            <span class="ql-res-badge">${esc(d.statusMsg || '已智能识别')}</span>
            <input class="ql-res-name-inp" id="draftName" value="${esc(d.name)}" />
            <div class="ql-res-kcal-row">
              <input class="ql-res-kcal-inp" type="number" id="draftCal" value="${finalCal}" />
              <span class="ql-res-kcal-unit">kcal</span>
            </div>
          </div>
        </div>

        <div class="ql-macro-rings-3">
          ${renderMiniMacroRing(d.p, 60, '#4F917D', 'rgba(79,145,125,0.16)', '蛋白质')}
          ${renderMiniMacroRing(d.c, 90, '#F0AE3C', 'rgba(240,174,60,0.18)', '碳水')}
          ${renderMiniMacroRing(d.f, 35, '#DF6886', 'rgba(223,104,134,0.16)', '脂肪')}
        </div>

        <div class="ql-oil-row">
          <button class="ql-oil-chip ${d.oilOffset === -60 ? 'active' : ''}" data-action="setOil" data-off="-60">清淡少油<small>-60 kcal</small></button>
          <button class="ql-oil-chip ${d.oilOffset === 0 ? 'active' : ''}" data-action="setOil" data-off="0">正常烹饪<small>基准</small></button>
          <button class="ql-oil-chip ${d.oilOffset === 110 ? 'active' : ''}" data-action="setOil" data-off="110">偏油外卖<small>+110 kcal</small></button>
        </div>

        <div style="display:flex;gap:8px;">
          <button class="fan-btn-ghost" data-action="clearDraftFood" style="padding:12px 16px;">重记</button>
          <button class="ql-confirm-btn" data-action="confirmDraftFood" style="flex:1;">记入这一餐 · ${finalCal} kcal</button>
        </div>
      </div>
    `}
  `;
}

function buildQuickSportInner() {
  const s = getState();
  const isSwimDist = ui.sportPreset === 'swim' && ui.swimMode === 'distance';
  const minVal = isSwimDist ? 200 : 10;
  const maxVal = isSwimDist ? 3000 : 120;
  const stepVal = isSwimDist ? 100 : 5;
  const curKcal = ui.draftSport ? ui.draftSport.cal : calcCurrentSportKcal(s);

  return `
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
        <div style="display:flex;gap:4px;flex-shrink:0;">
          <button class="rec-tab ${ui.swimMode === 'time' ? 'active' : ''}" style="padding:6px 10px;" data-action="swimMode" data-mode="time">分</button>
          <button class="rec-tab ${ui.swimMode === 'distance' ? 'active' : ''}" style="padding:6px 10px;" data-action="swimMode" data-mode="distance">米</button>
        </div>
      </div>
    ` : ''}

    <div class="dial-card ${ui.sportPreset === 'swim' ? 'swim-theme' : ''}">
      <div class="dial-num-row">
        <span id="dialBigVal" class="dial-big">${ui.sportVal}</span>
        <span class="dial-unit">${isSwimDist ? '米' : '分钟'}</span>
      </div>
      <div id="dialKcalBadge" class="dial-kcal-badge">约消耗 +${curKcal} kcal${ui.draftSport ? ` · ${esc(ui.draftSport.tip)}` : ''}</div>
      <input id="sportRangeSlider" class="tactile-range" type="range" min="${minVal}" max="${maxVal}" step="${stepVal}" value="${ui.sportVal}" />
      <div class="ruler-ticks">
        <span>${minVal}</span><span>${Math.round((minVal + maxVal) / 2)}</span><span>${maxVal}</span>
      </div>
      <div class="action-pair">
        <button class="btn btn-soft" data-action="aiEstimateCurrentSport">✨ AI精算</button>
        <button id="btnConfirmSport" class="btn btn-primary" data-action="confirmCurrentSport">记入 +${curKcal} kcal</button>
      </div>
    </div>
  `;
}

function mountQuickLogShell() {
  const isSport = ui.quickLogTab === 'exercise';
  document.getElementById('modalHost').innerHTML = `
    <div class="sheet-mask" id="sheetMask" data-action="closeModal">
      <div class="sheet" id="activeSheet" data-stop="1">
        <div class="sheet-handle"></div>
        <div class="sheet-head">
          <span class="sheet-title" id="qlSheetTitle">${isSport ? '记运动' : '记饮食'}</span>
          <button class="close-btn" data-action="closeModal">×</button>
        </div>

        <div class="seg-wide" id="qlSegWide">
          <div class="seg-wide-slider ${isSport ? 'is-sport' : ''}" id="qlSegSlider"></div>
          <button class="${!isSport ? 'active' : ''}" data-ql-btn="diet" data-action="qlTab" data-tab="diet">记饮食</button>
          <button class="${isSport ? 'active' : ''}" data-ql-btn="exercise" data-action="qlTab" data-tab="exercise">记运动</button>
        </div>

        <div class="ql-pane-viewport">
          <div class="ql-pane-track ${isSport ? 'show-sport' : ''}" id="qlPaneTrack">
            <div class="ql-pane" id="qlDietPane">${buildQuickDietInner()}</div>
            <div class="ql-pane" id="qlSportPane">${buildQuickSportInner()}</div>
          </div>
        </div>
      </div>
    </div>
  `;
  bindSheetDragDismiss(true);
}

function switchQuickLogTab(nextTab) {
  ui.quickLogTab = nextTab;
  const track = document.getElementById('qlPaneTrack');
  if (!track) return mountQuickLogShell();
  const isSport = nextTab === 'exercise';
  track.classList.toggle('show-sport', isSport);
  document.getElementById('qlSegSlider')?.classList.toggle('is-sport', isSport);
  const titleEl = document.getElementById('qlSheetTitle');
  if (titleEl) titleEl.textContent = isSport ? '记运动' : '记饮食';
  document.querySelectorAll('#qlSegWide button').forEach((b) => {
    b.classList.toggle('active', b.dataset.qlBtn === nextTab);
  });
}

function renderQuickLogModal() {
  const dietPane = document.getElementById('qlDietPane');
  const sportPane = document.getElementById('qlSportPane');
  if (!dietPane || !sportPane) return mountQuickLogShell();
  dietPane.innerHTML = buildQuickDietInner();
  sportPane.innerHTML = buildQuickSportInner();
  switchQuickLogTab(ui.quickLogTab);
}

/* ==================== 弹层 D：双人看板 & 全屏击掌庆祝页 ==================== */
async function openPartnerModal() {
  document.getElementById('tabBar').classList.add('hidden');
  document.getElementById('appRoot').classList.add('sheet-open');
  renderPartnerModal(true);
  await fetchPartnerFromCloud();
  renderPartnerModal(false);
}

function renderPartnerModal(loading = false) {
  const p = getCachedPartner();
  const roleCfg = ROLES[getRole()] || ROLES.husband;
  const s = getState();

  const existingOpen = Boolean(document.getElementById('activeSheet')?.classList.contains('is-open'));
  document.getElementById('modalHost').innerHTML = `
    <div class="sheet-mask ${existingOpen ? 'is-open' : ''}" data-action="closeModal">
      <div class="sheet ${existingOpen ? 'is-open' : ''}" id="activeSheet" data-stop="1">
        <div class="sheet-handle"></div>
        <div class="sheet-head">
          <div>
            <div class="sheet-title">${esc(p?.name || roleCfg.partnerLabel)}</div>
            <div style="font-size:12px;color:var(--ink-3);font-weight:600;">${loading ? '同步中...' : p?.isToday ? `更新于 ${p.syncTime}` : '今日暂未打卡'}</div>
          </div>
          <button class="close-btn" data-action="closeModal">×</button>
        </div>

        <div class="p-stats">
          <div class="ps-box"><div class="ps-num">+${p?.burnCal || 0}</div><div class="ps-k">消耗 kcal</div></div>
          <div class="ps-box"><div class="ps-num">${p?.eatenCal || 0}</div><div class="ps-k">摄入 kcal</div></div>
          <div class="ps-box"><div class="ps-num">${p?.protein || 0}g</div><div class="ps-k">蛋白质</div></div>
        </div>

        ${p?.note ? `<div class="p-note-box">TA 捎话：「${esc(p.note)}」</div>` : ''}

        <div style="display:flex;gap:7px;flex-wrap:wrap;margin-bottom:10px;">
          ${['今天超棒 ☀️', '今晚加鸡腿', '记得补蛋白'].map((msg) => `
            <button class="sp-pill ${s.myNote === msg ? 'active' : ''}" data-action="sendQuickNote" data-msg="${msg}">${msg}</button>
          `).join('')}
        </div>
        <div class="pill-search" style="margin-bottom:0;">
          <input id="customNoteInput" value="${esc(s.myNote || '')}" placeholder="给 TA 留句话..." />
          <button class="pill-go" data-action="sendCustomNote">↑</button>
        </div>
      </div>
    </div>
  `;
  bindSheetDragDismiss();
}

function showCelebration(title, sub) {
  launchConfetti();
  document.getElementById('tabBar').classList.add('hidden');
  document.getElementById('modalHost').innerHTML = `
    <div class="celebrate-overlay">
      ${artHighFive()}
      <div class="celebrate-title">${esc(title)}</div>
      <div class="celebrate-sub">${esc(sub)}</div>
      <button class="btn btn-primary" style="min-width:200px;padding:15px 28px;font-size:16px;" data-action="closeModal">太棒了</button>
    </div>
  `;
}

/* ==================== 弹层 E：全屏跟练页 ==================== */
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
    if (img) img.src = ui.demoFrame === 0 ? img.dataset.img0 : img.dataset.img1;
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
      showToast('组间休息结束，下一组！');
    }
    const badge = document.getElementById('restBadge');
    if (badge) badge.textContent = ui.restSec > 0 ? `休息 ${ui.restSec}s` : '休息 60s';
  }, 1000);
}

function renderWorkoutSession() {
  const s = getState();
  const tpl = s.workoutTemplates[ui.workoutKey];
  if (!tpl) return closeModal();

  const curItem = tpl.items[ui.demoIdx] || tpl.items[0];
  const curMeta = curItem ? (EXERCISE_MAP[curItem.exId] || {}) : {};
  let totalVol = 0, doneSets = 0, totalSets = 0;
  tpl.items.forEach((it) => it.sets.forEach((st) => {
    totalSets++;
    if (st.done) { doneSets++; totalVol += (Number(st.weight) || 0) * (Number(st.reps) || 0); }
  }));

  document.getElementById('modalHost').innerHTML = `
    <div class="workout-full">
      <div class="wf-inner">
        <div class="sheet-head">
          <button class="btn btn-soft btn-xs" data-action="closeModal">‹ 返回</button>
          <span style="font-size:16px;font-weight:900;">${esc(tpl.title.split(' · ')[0])}</span>
          <button id="restBadge" class="btn btn-soft btn-xs" data-action="startRest">${ui.restSec > 0 ? `休息 ${ui.restSec}s` : '休息 60s'}</button>
        </div>

        ${curMeta.name ? `
          <div class="ex-card">
            <div class="demo-stage">
              <img id="demoAnimImg" src="${curMeta.img0}" data-img0="${curMeta.img0}" data-img1="${curMeta.img1}" alt="" />
              <span class="demo-tag">${esc(curMeta.name)}</span>
            </div>
            <div style="font-size:12px;color:var(--ink-2);line-height:1.55;">
              ${(curMeta.tips || []).map((t) => `• ${esc(t)}`).join('<br/>')}
            </div>
          </div>
        ` : ''}

        ${tpl.items.map((it, exIdx) => {
          const meta = EXERCISE_MAP[it.exId] || {};
          return `
            <div class="ex-card">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                <span style="font-size:15px;font-weight:900;cursor:pointer;" data-action="pickDemo" data-idx="${exIdx}">${exIdx === ui.demoIdx ? '▶ ' : ''}${esc(meta.name || it.exId)}</span>
                <div style="display:flex;gap:6px;">
                  <button class="btn btn-soft btn-xs" data-action="swapEx" data-key="${ui.workoutKey}" data-idx="${exIdx}">换</button>
                  <button class="btn btn-soft btn-xs" data-action="addSet" data-ex="${exIdx}">＋组</button>
                </div>
              </div>
              ${it.sets.map((st, sIdx) => `
                <div class="set-row ${st.done ? 'done' : ''}">
                  <span style="font-size:12px;color:var(--ink-3);font-weight:800;">#${sIdx + 1}</span>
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

        <button class="btn btn-soft btn-full" style="margin-bottom:16px;" data-action="toggleExPicker">＋ 从 32 个动作库添加</button>

        ${ui.showExPicker ? `
          <div class="ex-card">
            <div class="split-pills">
              ${BODY_PARTS.map((bp) => `<button class="sp-pill ${ui.pickerPart === bp ? 'active' : ''}" data-action="pickerPart" data-part="${bp}">${bp}</button>`).join('')}
            </div>
            ${EXERCISE_LIBRARY.filter((e) => ui.pickerPart === '全部' || e.part === ui.pickerPart).map((e) => `
              <div class="ex-row" style="background:var(--card-white);">
                <img class="ex-thumb" src="${e.img0}" alt="" />
                <div class="ex-body"><div class="ex-name">${esc(e.name)}</div><div class="ex-meta">${e.part} · ${e.muscle}</div></div>
                <button class="btn btn-primary btn-xs" data-action="appendEx" data-id="${e.id}">添加</button>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>

      <div class="wf-footer">
        <div class="wf-footer-inner">
          <div>
            <div style="font-size:11px;color:var(--ink-3);font-weight:700;">${doneSets}/${totalSets} 组</div>
            <div style="font-size:16px;font-weight:900;">${Math.round(totalVol)} kg</div>
          </div>
          <button class="btn btn-primary" data-action="finishWorkout">完成训练 (+${tpl.estCal})</button>
        </div>
      </div>
    </div>
  `;
}

function openRolePickerModal(closable = false) {
  document.getElementById('tabBar').classList.add('hidden');
  document.getElementById('appRoot').classList.add('sheet-open');
  document.getElementById('modalHost').innerHTML = `
    <div class="sheet-mask" ${closable ? 'data-action="closeModal"' : ''}>
      <div class="sheet" id="activeSheet" data-stop="1">
        <div class="sheet-handle"></div>
        <div class="sheet-head">
          <span class="sheet-title">选择你的身份</span>
          ${closable ? '<button class="close-btn" data-action="closeModal">×</button>' : ''}
        </div>
        <div class="role-grid">
          <button class="role-card" data-action="pickRole" data-role="husband">
            <div class="role-emoji">🏋️‍♂️</div>
            <div class="role-name">我是老公</div>
            <div class="role-desc">三分化训练 · 控卡</div>
          </button>
          <button class="role-card" data-action="pickRole" data-role="wife">
            <div class="role-emoji">🏊‍♀️</div>
            <div class="role-name">我是媳妇</div>
            <div class="role-desc">游泳塑形 · 轻饮食</div>
          </button>
        </div>
      </div>
    </div>
  `;
  const sheet = document.getElementById('activeSheet');
  const mask = sheet?.closest('.sheet-mask');
  if (closable) bindSheetDragDismiss(true);
  else revealSheetAnimated(sheet, mask, true);
}

/* ==================== 二级菜单：总消耗明细 / 已摄入明细 / 智能补营养推荐（水平扇形叠放滑卡） ==================== */
function pickDishPlateImg(name = '', mealType = '') {
  const txt = `${mealType} ${name}`;
  if (/三文鱼|刺|金枪/.test(txt)) return './assets/icons3d/bowl_salmon.png';
  if (/番茄.*牛|豆腐锅|肥牛|冬瓜/.test(txt)) return './assets/icons3d/bowl_tomato_beef.png';
  if (/牛肉面|汤面|面馆/.test(txt)) return './assets/icons3d/bowl_beef_noodle.png';
  if (/麻辣烫|串|火锅|吊龙/.test(txt)) return './assets/icons3d/bowl_malatang.png';
  if (/荞麦|冷面|拌面/.test(txt)) return './assets/icons3d/bowl_soba_chicken.png';
  if (/虾|西兰花|海鲜|鱼柳/.test(txt)) return './assets/icons3d/bowl_shrimp_broc.png';
  if (/酸奶|燕麦|蓝莓|希腊|坚果/.test(txt)) return './assets/icons3d/bowl_yogurt_oat.png';
  if (/紫薯|玉米|红薯|土豆/.test(txt)) return './assets/icons3d/bowl_sweet_potato.png';
  if (/牛油果|吐司|贝果|煎蛋/.test(txt)) return './assets/icons3d/bowl_avo_toast.png';
  if (/三明治|赛百味|豆浆/.test(txt)) return './assets/icons3d/bowl_sandwich_soy.png';
  if (/拿铁|美式|咖啡|蛋白棒|蛋白粉|香蕉|魔芋/.test(txt)) return './assets/icons3d/bowl_latte_snack.png';
  if (/卤牛肉|杂粮饭|猪脚|牛肉|饭/.test(txt) && !/照烧|鸡腿/.test(txt)) return './assets/icons3d/bowl_beef_rice.png';
  if (/照烧|鸡腿|白切鸡|烤鸡/.test(txt)) return './assets/icons3d/bowl_teriyaki.png';
  if (/沙拉|轻食|黄瓜|木耳|蔬/.test(txt)) return './assets/icons3d/bowl_salad.png';
  if (/鸡胸|藜麦|蛋白/.test(txt)) return './assets/icons3d/bowl_chicken.png';
  if (/早|蛋|奶|包/.test(txt)) return './assets/icons3d/bowl_breakfast.png';
  // 根据名称哈希在 16 款精美俯拍餐盘里稳定分配，不重复单调
  const pool = [
    './assets/icons3d/bowl_chicken.png', './assets/icons3d/bowl_salmon.png',
    './assets/icons3d/bowl_beef_rice.png', './assets/icons3d/bowl_teriyaki.png',
    './assets/icons3d/bowl_shrimp_broc.png', './assets/icons3d/bowl_soba_chicken.png',
    './assets/icons3d/bowl_salad.png', './assets/icons3d/bowl_tomato_beef.png',
    './assets/icons3d/bowl_yogurt_oat.png', './assets/icons3d/bowl_avo_toast.png',
    './assets/icons3d/bowl_sandwich_soy.png', './assets/icons3d/bowl_sweet_potato.png',
    './assets/icons3d/bowl_beef_noodle.png', './assets/icons3d/bowl_malatang.png',
    './assets/icons3d/bowl_breakfast.png', './assets/icons3d/bowl_latte_snack.png'
  ];
  let h = 0;
  for (let i = 0; i < txt.length; i++) h = (h * 31 + txt.charCodeAt(i)) >>> 0;
  return pool[h % pool.length];
}

function pickBurn3DIcon(label = '') {
  if (/泳/.test(label)) return './assets/icons3d/swim.png';
  if (/推|拉|腿|胸|背|肩|力量|哑铃|深蹲|卧推/.test(label)) return './assets/icons3d/dumbbell.png';
  return './assets/icons3d/flame.png';
}

function dailySeedShuffle(list, salt = '') {
  const seedStr = `${getTodayDateStr()}_${salt}`;
  let seed = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    seed ^= seedStr.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getSmartMacroRecs(macro, summary) {
  const all = [
    ...(RECOMMENDED_MEALS.breakfast || []).map((x) => ({ ...x, mealType: '早餐' })),
    ...(RECOMMENDED_MEALS.lunch || []).map((x) => ({ ...x, mealType: '午餐' })),
    ...(RECOMMENDED_MEALS.dinner || []).map((x) => ({ ...x, mealType: '晚餐' })),
    ...(RECOMMENDED_MEALS.snack || []).map((x) => ({ ...x, mealType: '加餐' }))
  ];
  const remain = macro === 'protein' ? summary.proteinRemain : (macro === 'carb' ? summary.carbRemain : summary.fatRemain);
  const key = macro === 'protein' ? 'p' : (macro === 'carb' ? 'c' : 'f');
  // 取最符合当前营养素缺口的前 12 道，每天按日期自动洗牌换顺序与组合，保证新鲜感且餐盘图不重样
  const topPool = [...all]
    .sort((a, b) => {
      const sa = (Number(a[key]) || 0) * 1.4 - Math.abs((Number(a[key]) || 0) - Math.max(15, remain)) * 0.35;
      const sb = (Number(b[key]) || 0) * 1.4 - Math.abs((Number(b[key]) || 0) - Math.max(15, remain)) * 0.35;
      return sb - sa;
    })
    .slice(0, 12);

  const shuffled = dailySeedShuffle(topPool, macro);
  // 尽量让前 8 张的餐盘图互不重复
  const picked = [];
  const usedImgs = new Set();
  for (const item of shuffled) {
    const img = pickDishPlateImg(item.name, item.mealType);
    if (!usedImgs.has(img)) {
      usedImgs.add(img);
      picked.push(item);
    }
    if (picked.length >= 8) break;
  }
  for (const item of shuffled) {
    if (picked.length >= 8) break;
    if (!picked.includes(item)) picked.push(item);
  }
  return picked;
}

function openBurnMenu(filter = 'all') {
  ui.fanType = 'burn';
  ui.fanFilter = filter;
  ui.fanIdx = 0;
  renderFanMenu();
}

function openIntakeMenu(filter = 'all') {
  ui.fanType = 'intake';
  ui.fanFilter = filter;
  ui.fanIdx = 0;
  renderFanMenu();
}

function openMacroRecMenu(macro = 'protein') {
  ui.fanType = 'macro';
  ui.fanMacro = macro;
  ui.fanIdx = 0;
  renderFanMenu();
}

function closeFanMenu() {
  const mask = document.getElementById('fanMask');
  const sheet = document.getElementById('fanSheet');
  if (mask && sheet) {
    mask.classList.add('closing');
    sheet.style.transition = 'transform 0.24s cubic-bezier(0.32, 0, 0.67, 0)';
    sheet.style.transform = 'translate3d(0, 100%, 0)';
    document.getElementById('appRoot')?.classList.remove('sheet-open');
    setTimeout(() => {
      ui.fanType = null;
      closeModal();
    }, 210);
  } else {
    ui.fanType = null;
    closeModal();
  }
}

function renderFanMenu() {
  const s = getState();
  const summary = getTodaySummary();
  document.getElementById('tabBar').classList.add('hidden');
  document.getElementById('appRoot').classList.add('sheet-open');

  let eyebrow = '';
  let bigTitle = '';
  let tabsHtml = '';
  let cardsHtml = '';
  let footerHtml = '';
  let itemsCount = 0;
  const skins = ['skin-indigo', 'skin-apricot', 'skin-berry', 'skin-sage'];

  if (ui.fanType === 'burn') {
    const baseItem = { id: '__base__', kind: 'base', time: '全天', label: '基础日常消耗', sub: `基础代谢 ${summary.bmr} × 1.2`, cal: summary.baseBurn };
    const acts = (s.activityLogs || []).map((a) => ({ ...a, kind: 'sport', sub: `运动记录 · ${a.time || '今日'}` }));
    const allItems = [baseItem, ...acts];
    const list = ui.fanFilter === 'base' ? [baseItem] : (ui.fanFilter === 'sport' ? acts : allItems);
    itemsCount = list.length;
    ui.fanIdx = Math.max(0, Math.min(ui.fanIdx, Math.max(0, itemsCount - 1)));

    eyebrow = '今日总消耗';
    bigTitle = `${summary.totalBurn}<small>kcal</small>`;
    tabsHtml = [
      ['all', `全部 ${allItems.length} 项`],
      ['base', '基础消耗'],
      ['sport', `运动消耗 ${acts.length}`]
    ].map(([k, lbl]) => `<button class="fan-tab ${ui.fanFilter === k ? 'active indigo' : ''}" data-action="fanFilter" data-val="${k}">${lbl}</button>`).join('');

    cardsHtml = list.length ? list.map((item, i) => {
      const skin = item.kind === 'base' ? 'skin-apricot' : skins[i % skins.length];
      const icon = item.kind === 'base' ? './assets/icons3d/flame.png' : pickBurn3DIcon(item.label);
      return `
        <div class="fan-card ${skin}" data-fan-idx="${i}">
          <img class="fan-3d-art" src="${icon}" alt="${esc(item.label)}" />
          <div>
            <div class="fc-top-badges"><span class="fc-badge">${esc(item.sub)}</span></div>
            <div class="fc-title">${esc(item.label)}</div>
            <div class="fc-kcal">${item.kind === 'base' ? '' : '+'}${item.cal}<small>kcal</small></div>
          </div>
          <div>
            ${item.kind === 'sport'
              ? `<button class="fc-cta-btn" data-action="fanDeleteBurn" data-id="${item.id}" data-stop="1">撤销此项</button>`
              : `<span class="fc-badge">随体重身高自动测算</span>`}
          </div>
        </div>
      `;
    }).join('') : `<div class="fan-empty">今天还没有额外运动记录，去动一下吧 💪</div>`;

    footerHtml = `<button class="fan-btn-main indigo" data-action="openQuickLog" data-tab="exercise">+ 记一笔运动</button>`;

  } else if (ui.fanType === 'intake') {
    const logs = s.foodLogs || [];
    const list = ui.fanFilter === 'all' ? logs : logs.filter((x) => x.mealType === ui.fanFilter);
    itemsCount = list.length;
    ui.fanIdx = Math.max(0, Math.min(ui.fanIdx, Math.max(0, itemsCount - 1)));

    eyebrow = '今日已摄入';
    bigTitle = `${summary.eatenCal}<small>kcal</small>`;
    tabsHtml = [
      ['all', `全部 ${logs.length} 餐`],
      ['早餐', '早餐'],
      ['午餐', '午餐'],
      ['晚餐', '晚餐'],
      ['加餐', '加餐']
    ].map(([k, lbl]) => `<button class="fan-tab ${ui.fanFilter === k ? 'active' : ''}" data-action="fanFilter" data-val="${k}">${lbl}</button>`).join('');

    cardsHtml = list.length ? list.map((log, i) => {
      const hasPhoto = Boolean(log.thumb && log.thumb.startsWith('data:image'));
      return `
        <div class="fan-card skin-cream" data-fan-idx="${i}">
          ${hasPhoto
            ? `<img class="fan-cutout-plate" src="${log.thumb}" alt="${esc(log.name)}" />`
            : `<div class="fc-mono-badge">${esc((log.mealType || '餐').slice(0, 2))}</div>`}
          <div>
            <div class="fc-top-badges">
              <span class="fc-badge">${esc(log.mealType || '正餐')} · ${esc(log.time || '')}${hasPhoto ? ' · 拍照' : ''}</span>
            </div>
            <div class="fc-title">${esc(log.name)}</div>
            <div class="fc-kcal">${log.cal}<small>kcal</small></div>
          </div>
          <div class="fc-macros-row">
            <span class="fc-macro-chip">蛋白 ${log.p || 0}g</span>
            <span class="fc-macro-chip">碳水 ${log.c || 0}g</span>
            <span class="fc-macro-chip">脂肪 ${log.f || 0}g</span>
          </div>
        </div>
      `;
    }).join('') : `<div class="fan-empty">今天还没有饮食记录，拍一餐试试 🍽️</div>`;

    const curLog = list[ui.fanIdx];
    footerHtml = `
      ${curLog ? `<button class="fan-btn-ghost" id="btnFanDelFood" data-action="fanDeleteFood" data-id="${curLog.id}">删除这餐</button>` : ''}
      <button class="fan-btn-main" data-action="openQuickLog" data-tab="diet">+ 再记一餐</button>
    `;

  } else if (ui.fanType === 'macro') {
    const metaMap = {
      protein: { name: '蛋白质', eaten: summary.protein, goal: summary.proteinGoal, remain: summary.proteinRemain, pct: summary.proteinPct, color: '#4F917D', softBg: '#EDF7F2', tabCls: 'sage', key: 'p' },
      carb: { name: '碳水', eaten: summary.carb, goal: summary.carbGoal, remain: summary.carbRemain, pct: summary.carbPct, color: '#E89D24', softBg: '#FEF6E4', tabCls: '', key: 'c' },
      fat: { name: '脂肪', eaten: summary.fat, goal: summary.fatGoal, remain: summary.fatRemain, pct: summary.fatPct, color: '#DF6886', softBg: '#FDF0F3', tabCls: '', key: 'f' }
    };
    const meta = metaMap[ui.fanMacro] || metaMap.protein;
    const eatenLogs = [...(s.foodLogs || [])]
      .filter((x) => (Number(x[meta.key]) || 0) > 0)
      .sort((a, b) => (Number(b[meta.key]) || 0) - (Number(a[meta.key]) || 0));
    const recs = getSmartMacroRecs(ui.fanMacro, summary).slice(0, 5);

    const tabs = [
      ['protein', '蛋白质'],
      ['carb', '碳水'],
      ['fat', '脂肪']
    ].map(([k, lbl]) => {
      const activeStyle = ui.fanMacro === k ? `style="background:${metaMap[k].color};color:#FFFFFF;box-shadow:0 6px 14px rgba(0,0,0,0.14);"` : '';
      return `<button class="fan-tab ${ui.fanMacro === k ? 'active' : ''}" ${activeStyle} data-action="fanMacro" data-val="${k}">${lbl}</button>`;
    }).join('');

    const existingOpen = Boolean(document.getElementById('fanSheet')?.classList.contains('is-open'));
    document.getElementById('modalHost').innerHTML = `
      <div id="fanMask" class="fan-mask ${existingOpen ? 'is-open' : ''}" data-action="closeFanMenu">
        <div id="fanSheet" class="fan-sheet ${existingOpen ? 'is-open' : ''}" data-stop="1">
          <div id="fanHandle" class="fan-handle-area">
            <div class="fan-handle-bar"></div>
          </div>
          <div class="fan-head" style="padding-bottom:8px;">
            <div class="fan-eyebrow">今日${meta.name}摄入明细</div>
            <div class="fan-big-title">${meta.eaten}<small>/ ${meta.goal}g · ${meta.remain > 0 ? `还能吃 ${meta.remain}g` : '已达标 ✓'}</small></div>
          </div>
          <div class="macro-prog-wrap">
            <div class="macro-prog-track">
              <div class="macro-prog-fill" style="width:${meta.pct}%;background:${meta.color};"></div>
            </div>
          </div>
          <div class="fan-tabs" style="padding-bottom:10px;">${tabs}</div>

          <div class="ml-scroll" id="fanScrollBody">
            <div class="ml-sec-title">
              <span>今天吃的东西 (${eatenLogs.length})</span>
              <span style="font-size:11px;font-weight:700;color:var(--ink-3);">按${meta.name}贡献排序</span>
            </div>
            ${eatenLogs.length ? eatenLogs.map((log) => {
              const hasReal = log.thumb && log.thumb.startsWith('data:image');
              const val = Number(log[meta.key]) || 0;
              return `
                <div class="ml-row">
                  ${hasReal
                    ? `<img class="ml-thumb" src="${log.thumb}" alt="" />`
                    : `<span class="ml-dot-tag" style="background:${meta.softBg};color:${meta.color};">${esc((log.mealType || '餐').slice(0, 2))}</span>`}
                  <div class="ml-main">
                    <div class="ml-name">${esc(log.name)}</div>
                    <div class="ml-meta">${esc(log.time || '')} · ${log.cal} kcal · 蛋${log.p || 0} / 碳${log.c || 0} / 脂${log.f || 0}</div>
                  </div>
                  <span class="ml-gram-pill" style="background:${meta.softBg};color:${meta.color};">+${val}g</span>
                </div>
              `;
            }).join('') : `<div class="ml-empty">今天还没有${meta.name}记录，点下面推荐快速补一餐吧</div>`}

            <div class="ml-sec-title" style="margin-top:14px;">
              <span>推荐餐食</span>
              <span style="font-size:11px;font-weight:700;color:var(--ink-3);">每天自动换新</span>
            </div>
            ${recs.map((r, i) => `
              <div class="ml-row">
                <div class="ml-main">
                  <div class="ml-name">${esc(r.name)}</div>
                  <div class="ml-meta">${r.cal} kcal · ${meta.name} +${r[meta.key]}g · 蛋${r.p}/碳${r.c}/脂${r.f}</div>
                </div>
                <button class="ml-add-btn" style="background:${meta.color};" data-action="fanAddRec" data-idx="${i}" aria-label="添加">+</button>
              </div>
            `).join('')}
            <div style="height:12px;"></div>
          </div>
        </div>
      </div>
    `;
    bindFanSheetDismiss(!existingOpen);
    return;
  }

  const dotsHtml = itemsCount > 1
    ? `<div class="fan-dots" id="fanDots">${Array.from({ length: itemsCount }, (_, i) => `<span class="fan-dot ${i === ui.fanIdx ? 'active' : ''}"></span>`).join('')}</div>`
    : '';

  const existingOpen = Boolean(document.getElementById('fanSheet')?.classList.contains('is-open'));
  document.getElementById('modalHost').innerHTML = `
    <div id="fanMask" class="fan-mask ${existingOpen ? 'is-open' : ''}" data-action="closeFanMenu">
      <div id="fanSheet" class="fan-sheet ${existingOpen ? 'is-open' : ''}" data-stop="1">
        <div id="fanHandle" class="fan-handle-area">
          <div class="fan-handle-bar"></div>
        </div>
        <div class="fan-head">
          <div class="fan-eyebrow">${eyebrow}</div>
          <div class="fan-big-title">${bigTitle}</div>
        </div>
        <div class="fan-tabs">${tabsHtml}</div>
        <div id="fanStage" class="fan-stage">${cardsHtml}</div>
        ${dotsHtml}
        <div class="fan-footer">${footerHtml}</div>
      </div>
    </div>
  `;

  bindFanCarousel(itemsCount, (nextIdx) => {
    ui.fanIdx = nextIdx;
    document.querySelectorAll('#fanDots .fan-dot').forEach((d, i) => d.classList.toggle('active', i === nextIdx));
    if (ui.fanType === 'intake') {
      const logs = getState().foodLogs || [];
      const list = ui.fanFilter === 'all' ? logs : logs.filter((x) => x.mealType === ui.fanFilter);
      const delBtn = document.getElementById('btnFanDelFood');
      if (delBtn && list[nextIdx]) delBtn.dataset.id = list[nextIdx].id;
    }
  });
  bindFanSheetDismiss(!existingOpen);
}

function bindFanCarousel(total, onSelect) {
  const stage = document.getElementById('fanStage');
  if (!stage || total <= 0) return;
  const cards = Array.from(stage.querySelectorAll('.fan-card'));
  let cur = ui.fanIdx || 0;

  function layout(dragDx = 0) {
    const w = stage.clientWidth || 380;
    const progress = dragDx / (w * 0.65);
    cards.forEach((card, i) => {
      const rel = i - cur + progress;
      const absRel = Math.abs(rel);
      const tx = rel * 78;
      const ty = Math.min(26, absRel * 14);
      const sc = Math.max(0.78, 1 - absRel * 0.12);
      const rot = Math.max(-12, Math.min(12, rel * 6.5));
      const op = absRel > 1.75 ? 0 : Math.max(0.35, 1 - absRel * 0.25);
      card.style.zIndex = String(10 - Math.round(absRel * 3));
      card.style.opacity = String(op);
      card.style.transform = `translate3d(${tx.toFixed(1)}%, ${ty.toFixed(1)}px, 0) scale(${sc.toFixed(3)}) rotate(${rot.toFixed(2)}deg)`;
      card.style.pointerEvents = absRel > 1.3 ? 'none' : 'auto';
    });
  }

  layout(0);

  let startX = 0, startY = 0, dx = 0, dy = 0, dragging = false, startT = 0;

  function onStart(e) {
    if (e.target.closest('button')) return;
    const pt = e.touches ? e.touches[0] : e;
    startX = pt.clientX;
    startY = pt.clientY;
    dx = 0; dy = 0; dragging = false;
    startT = performance.now();
  }

  function onMove(e) {
    if (!startT) return;
    const pt = e.touches ? e.touches[0] : e;
    dx = pt.clientX - startX;
    dy = pt.clientY - startY;
    if (!dragging && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
      dragging = true;
      cards.forEach((c) => c.classList.add('dragging'));
    }
    if (!dragging) return;
    if (e.cancelable) e.preventDefault();
    // 边界橡皮筋阻尼
    const damped = ((cur === 0 && dx > 0) || (cur === total - 1 && dx < 0)) ? dx * 0.32 : dx;
    layout(damped);
  }

  function onEnd(e) {
    if (!startT) return;
    const dt = Math.max(1, performance.now() - startT);
    startT = 0;
    cards.forEach((c) => c.classList.remove('dragging'));

    if (!dragging) {
      // 点击露边的左右邻卡直接切到居中
      const clicked = e.target?.closest?.('.fan-card');
      if (clicked) {
        const idx = Number(clicked.dataset.fanIdx);
        if (!Number.isNaN(idx) && idx !== cur) {
          cur = idx;
          onSelect(cur);
          layout(0);
        }
      }
      return;
    }

    const vel = Math.abs(dx) / dt;
    if ((dx < -54 || (dx < -24 && vel > 0.38)) && cur < total - 1) cur += 1;
    else if ((dx > 54 || (dx > 24 && vel > 0.38)) && cur > 0) cur -= 1;
    onSelect(cur);
    layout(0);
  }

  stage.addEventListener('touchstart', onStart, { passive: true });
  stage.addEventListener('touchmove', onMove, { passive: false });
  stage.addEventListener('touchend', onEnd);
  stage.addEventListener('touchcancel', onEnd);
  stage.addEventListener('mousedown', onStart);
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onEnd);
}

let activeSheetAbort = null;

function revealSheetAnimated(sheet, mask, shouldAnimate = true) {
  if (!sheet) return;
  if (!shouldAnimate) {
    sheet.classList.add('is-open');
    if (mask) mask.classList.add('is-open');
    return;
  }
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      sheet.classList.add('is-open');
      if (mask) mask.classList.add('is-open');
    });
  });
}

function attachUnifiedPullDismiss(sheet, mask, { ignoreSelector = 'button, input, select, textarea', scrollEl = null, onClose, animateEnter = true } = {}) {
  if (!sheet) return;
  if (activeSheetAbort) activeSheetAbort.abort();
  const ac = new AbortController();
  activeSheetAbort = ac;
  const sig = { signal: ac.signal };
  const root = document.getElementById('appRoot');

  revealSheetAnimated(sheet, mask, animateEnter);

  let startY = 0, startX = 0, dy = 0, tracking = false, pulling = false, startTime = 0, fromHandle = false;

  function canStartDrag(target) {
    const inHandle = Boolean(target.closest('.sheet-handle, .fan-handle-area'));
    if (inHandle) return { ok: true, fromHandle: true };
    if (ignoreSelector && target.closest(ignoreSelector)) return { ok: false, fromHandle: false };
    const scroller = scrollEl || sheet;
    if (scroller && scroller.scrollTop > 2) return { ok: false, fromHandle: false };
    return { ok: true, fromHandle: false };
  }

  function onStart(clientX, clientY, target) {
    const check = canStartDrag(target);
    if (!check.ok) return;
    startX = clientX;
    startY = clientY;
    dy = 0;
    tracking = true;
    pulling = false;
    fromHandle = check.fromHandle;
    startTime = performance.now();
  }

  function onMove(clientX, clientY, e) {
    if (!tracking) return;
    const rawDy = clientY - startY;
    const rawDx = clientX - startX;
    if (!pulling) {
      const thresh = fromHandle ? 3 : 8;
      if (rawDy > thresh && (fromHandle || rawDy > Math.abs(rawDx))) {
        pulling = true;
        sheet.classList.add('is-dragging');
        if (mask) mask.style.transition = 'none';
      } else if (!fromHandle && Math.abs(rawDx) > 10) {
        tracking = false;
        return;
      } else {
        return;
      }
    }
    dy = Math.max(0, rawDy);
    if (e?.cancelable) e.preventDefault();
    const p = Math.min(1, dy / 320);
    const sc = 1 - p * 0.1;
    sheet.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
    sheet.style.borderRadius = `${(34 + p * 12).toFixed(1)}px ${(34 + p * 12).toFixed(1)}px 0 0`;
    if (mask) mask.style.background = `rgba(34, 24, 34, ${(0.34 * (1 - p * 0.78)).toFixed(3)})`;
    if (root) {
      root.style.transition = 'none';
      root.style.transform = `scale(${(0.93 + 0.07 * p).toFixed(3)})`;
      root.style.filter = `brightness(${(0.94 + 0.06 * p).toFixed(3)})`;
    }
  }

  function onEnd() {
    if (!tracking) return;
    tracking = false;
    if (!pulling) return;
    pulling = false;
    sheet.classList.remove('is-dragging');
    const dt = Math.max(1, performance.now() - startTime);
    const velocity = dy / dt;

    if (dy > 85 || velocity > 0.45) {
      if (mask) { mask.style.transition = 'opacity 0.22s ease'; mask.style.opacity = '0'; }
      if (root) { root.style.transition = 'transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), filter 0.24s ease'; root.style.transform = ''; root.style.filter = ''; }
      sheet.style.transition = 'transform 0.26s cubic-bezier(0.32, 0, 0.67, 0)';
      sheet.style.transform = 'translate3d(0, 105%, 0) scale(0.88)';
      setTimeout(() => { if (onClose) onClose(); }, 220);
    } else {
      if (mask) { mask.style.transition = ''; mask.style.background = ''; }
      if (root) { root.style.transition = ''; root.style.transform = ''; root.style.filter = ''; }
      sheet.style.transition = 'transform 0.36s cubic-bezier(0.22, 1.18, 0.36, 1), border-radius 0.28s ease';
      sheet.style.transform = 'translate3d(0, 0, 0) scale(1)';
      sheet.style.borderRadius = '';
      setTimeout(() => { sheet.style.transition = ''; sheet.style.transform = ''; }, 370);
    }
  }

  sheet.addEventListener('touchstart', (e) => { if (e.touches[0]) onStart(e.touches[0].clientX, e.touches[0].clientY, e.target); }, { passive: true, signal: ac.signal });
  sheet.addEventListener('touchmove', (e) => { if (e.touches[0]) onMove(e.touches[0].clientX, e.touches[0].clientY, e); }, { passive: false, signal: ac.signal });
  sheet.addEventListener('touchend', onEnd, sig);
  sheet.addEventListener('touchcancel', onEnd, sig);
  sheet.addEventListener('mousedown', (e) => onStart(e.clientX, e.clientY, e.target), sig);
  window.addEventListener('mousemove', (e) => onMove(e.clientX, e.clientY, e), sig);
  window.addEventListener('mouseup', onEnd, sig);
}

function bindFanSheetDismiss(animateEnter = true) {
  const sheet = document.getElementById('fanSheet');
  const mask = document.getElementById('fanMask');
  const scroller = document.getElementById('fanScrollBody') || sheet;
  attachUnifiedPullDismiss(sheet, mask, {
    ignoreSelector: 'button, input, #fanStage',
    scrollEl: scroller,
    animateEnter,
    onClose: () => { ui.fanType = null; closeModal(); }
  });
}

function closeModal() {
  if (activeSheetAbort) { activeSheetAbort.abort(); activeSheetAbort = null; }
  clearInterval(demoTimer);
  clearInterval(restTimer);
  ui.restSec = 0;
  document.getElementById('modalHost').innerHTML = '';
  document.getElementById('tabBar').classList.remove('hidden');
  const root = document.getElementById('appRoot');
  root.classList.remove('sheet-open');
  root.style.transform = '';
  root.style.filter = '';
  render();
}

/* ==================== 手势绑定 ==================== */
function bindSheetDragDismiss(animateEnter = true) {
  const sheet = document.getElementById('activeSheet');
  const mask = sheet?.closest('.sheet-mask');
  attachUnifiedPullDismiss(sheet, mask, {
    ignoreSelector: 'button, input, select, textarea, .tactile-range, .swipe-item',
    scrollEl: sheet,
    animateEnter,
    onClose: closeModal
  });
}

function bindFoodSwipes() {
  document.querySelectorAll('.swipe-item').forEach((wrap) => {
    const row = wrap.querySelector('.log-row');
    if (!row) return;
    let sx = 0, dx = 0, moved = false;
    row.addEventListener('touchstart', (e) => { if (e.touches[0]) { sx = e.touches[0].clientX; dx = 0; moved = false; } }, { passive: true });
    row.addEventListener('touchmove', (e) => {
      if (!e.touches[0]) return;
      dx = e.touches[0].clientX - sx;
      if (dx < -10) { moved = true; row.style.transition = 'none'; row.style.transform = `translateX(${Math.max(-76, dx)}px)`; }
    }, { passive: true });
    row.addEventListener('touchend', () => {
      if (!moved) return;
      row.style.transition = '';
      row.style.transform = dx < -38 ? 'translateX(-76px)' : 'translateX(0)';
    });
  });
}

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
    line.setAttribute('opacity', '0.8');
    tip.textContent = `${pt.date ? pt.date.slice(5) : '今天'} · ${pt.weight} kg`;
    tip.style.left = `${Math.max(16, Math.min(84, (xSvg / 320) * 100))}%`;
    tip.classList.add('show');
  }
  function hide() { line.setAttribute('opacity', '0'); tip.classList.remove('show'); }
  wrap.addEventListener('touchstart', (e) => e.touches[0] && showAt(e.touches[0].clientX), { passive: true });
  wrap.addEventListener('touchmove', (e) => e.touches[0] && showAt(e.touches[0].clientX), { passive: true });
  wrap.addEventListener('touchend', hide);
}

/* ==================== 全局事件委托 ==================== */
document.addEventListener('click', async (e) => {
  const target = e.target.closest('[data-action]');
  if (!target) return;
  if (e.target.closest('[data-stop]') && (target.dataset.action === 'closeModal' || target.dataset.action === 'closeFanMenu') && !e.target.classList.contains('close-btn')) return;

  const act = target.dataset.action;
  const s = getState();

  if (act === 'closeModal') return closeModal();
  if (act === 'closeFanMenu') return closeFanMenu();
  if (act === 'openBurnMenu') return openBurnMenu('all');
  if (act === 'openIntakeMenu') return openIntakeMenu('all');
  if (act === 'openMacroRecMenu') return openMacroRecMenu(target.dataset.macro || 'protein');
  if (act === 'fanFilter') { ui.fanFilter = target.dataset.val || 'all'; ui.fanIdx = 0; return renderFanMenu(); }
  if (act === 'fanMacro') { ui.fanMacro = target.dataset.val || 'protein'; ui.fanIdx = 0; return renderFanMenu(); }
  if (act === 'fanAddRec') {
    const recs = getSmartMacroRecs(ui.fanMacro, getTodaySummary());
    const item = recs[Number(target.dataset.idx)];
    if (item) {
      addFoodLog({ ...item, mealType: item.mealType || getDefaultMealType() });
      showToast(`已记入：${item.name} (+${item.cal} kcal)`);
      render();
      return renderFanMenu();
    }
    return;
  }
  if (act === 'fanDeleteFood') {
    removeFoodLog(target.dataset.id);
    showToast('已删除该餐食');
    render();
    return renderFanMenu();
  }
  if (act === 'fanDeleteBurn') {
    removeBurnLog(target.dataset.id);
    showToast('已撤销该运动消耗');
    render();
    return renderFanMenu();
  }
  if (act === 'goProfile') { ui.tab = 'profile'; return render(); }
  if (act === 'goPlan') { ui.tab = 'plan'; return render(); }
  if (act === 'selectHomeDay') { ui.selectedDay = Number(target.dataset.idx); return render(); }
  if (act === 'bringCard') { bringDeckCardToFront(target.dataset.card); return; }
  if (act === 'openPartner') return openPartnerModal();
  if (act === 'openDietStudio') return openDietStudioModal();
  if (act === 'openBodySheet') return openBodySheet();
  if (act === 'openAvatarName') return openAvatarNameModal();
  if (act === 'openRolePicker') return openRolePickerModal(true);
  if (act === 'openQuickLog') return openQuickLogModal(target.dataset.tab || 'diet');

  if (act === 'pickCartoonAvatar') {
    updateProfile({ avatarId: target.dataset.id, avatar: '' });
    showToast('卡通头像已更换');
    return openAvatarNameModal();
  }

  if (act === 'saveQuickNick') {
    const val = document.getElementById('quickNickInput')?.value?.trim();
    if (!val) return showToast('请输入昵称');
    updateProfile({ nickname: val });
    showToast(`已改名为「${val}」`);
    return closeModal();
  }

  if (act === 'pickRole') {
    setRole(target.dataset.role);
    closeModal();
    showToast(`欢迎，${ROLES[target.dataset.role].label}`);
    syncToCloud().catch(() => {});
    fetchPartnerFromCloud().then(() => render()).catch(() => {});
    return;
  }

  if (act === 'cycleTheme') {
    const cur = (typeof s.bgIndex === 'number' && s.bgIndex >= 0 && s.bgIndex < THEME_LIST.length) ? s.bgIndex : 0;
    s.bgIndex = (cur + 1) % THEME_LIST.length;
    saveState(s, false);
    showToast(`已切换：${THEME_LIST[s.bgIndex].name}`);
    return render();
  }

  if (act === 'quickPoke') {
    const cheers = ['今天超棒 ☀️', '给你点个赞 ✨', '今晚加鸡腿 🍗', '记得补蛋白 🥚'];
    const msg = cheers[Math.floor(Math.random() * cheers.length)];
    const rect = target.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top, ['☀️', '💛', '✨', '❤️']);
    setMyNote(msg);
    showToast(`已贴贴：「${msg}」`);
    return render();
  }

  if (act === 'sendQuickNote') { setMyNote(target.dataset.msg); showToast('已发送给 TA'); return renderPartnerModal(false); }
  if (act === 'sendCustomNote') { setMyNote(document.getElementById('customNoteInput')?.value?.trim() || ''); showToast('已发送给 TA'); return renderPartnerModal(false); }

  if (act === 'qlTab') { return switchQuickLogTab(target.dataset.tab); }
  if (act === 'setMealType') { ui.mealType = target.dataset.meal; return renderQuickLogModal(); }

  if (act === 'estimateFoodText') {
    const q = document.getElementById('foodTextInput')?.value?.trim();
    if (!q) return showToast('先输入吃了什么');
    showToast('AI 估算中...');
    const res = await estimateFoodText(q);
    ui.justLanded = true;
    ui.draftFood = { ...res, thumb: '', cutoutUrl: '', cutoutMode: '', oilOffset: 0, statusMsg: 'AI 已估算 · 可微调' };
    return renderQuickLogModal();
  }

  if (act === 'clearDraftFood') {
    ui.draftFood = null;
    ui.photoScanning = false;
    ui.justLanded = false;
    return renderQuickLogModal();
  }

  if (act === 'setOil' && ui.draftFood) {
    ui.draftFood.name = document.getElementById('draftName')?.value || ui.draftFood.name;
    const rawCal = document.getElementById('draftCal')?.value;
    if (rawCal !== '' && rawCal !== undefined && Number.isFinite(Number(rawCal))) {
      ui.draftFood.cal = Math.max(0, Number(rawCal) - (ui.draftFood.oilOffset || 0));
    }
    ui.draftFood.oilOffset = Number(target.dataset.off) || 0;
    ui.justLanded = false;
    return renderQuickLogModal();
  }

  if (act === 'confirmDraftFood' && ui.draftFood) {
    const name = document.getElementById('draftName')?.value?.trim() || ui.draftFood.name;
    const rawCal = document.getElementById('draftCal')?.value;
    const finalCal = (rawCal !== '' && rawCal !== undefined && Number.isFinite(Number(rawCal)))
      ? Math.max(0, Math.round(Number(rawCal)))
      : Math.max(0, (Number(ui.draftFood.cal) || 0) + (ui.draftFood.oilOffset || 0));
    const slot = document.getElementById('qlStickerSlot');
    if (slot) {
      const r = slot.getBoundingClientRect();
      spawnBurst(r.left + r.width / 2, r.top + r.height / 2, ['✨', '🍽️', '💛', '🎉']);
    }
    const safeMacro = (v) => (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v))) ? Math.max(0, Math.round(Number(v))) : 0;
    addFoodLog({
      mealType: getDefaultMealType(),
      name,
      cal: finalCal,
      p: safeMacro(ui.draftFood.p),
      c: safeMacro(ui.draftFood.c),
      f: safeMacro(ui.draftFood.f),
      thumb: ui.draftFood.cutoutUrl || ui.draftFood.thumb || ''
    });
    showToast(`已记入 · ${name} (${finalCal} kcal)`);
    return closeModal();
  }

  if (act === 'addQuickFreq') {
    const item = getFrequentQuickList()[Number(target.dataset.idx)];
    if (item) {
      const safeMacro = (v) => (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v))) ? Math.max(0, Math.round(Number(v))) : 0;
      addFoodLog({
        mealType: getDefaultMealType(),
        name: item.name,
        cal: safeMacro(item.cal),
        p: safeMacro(item.p),
        c: safeMacro(item.c),
        f: safeMacro(item.f),
        thumb: item.thumb || ''
      });
      const r = target.getBoundingClientRect();
      spawnBurst(r.left + r.width / 2, r.top + r.height / 2, ['✨', '💛', '😋']);
      showToast(`已记入 ${item.name}`);
      closeModal();
    }
    return;
  }

  if (act === 'addQuickFav') {
    const item = QUICK_FAVORITES[Number(target.dataset.idx)];
    if (item) { addFoodLog({ mealType: getDefaultMealType(), ...item }); showToast(`已记入 ${item.name}`); closeModal(); }
    return;
  }

  if (act === 'delFoodInSheet') {
    const rowEl = target.closest('.swipe-item');
    if (rowEl) spawnDissolve(rowEl.getBoundingClientRect());
    removeFoodLog(target.dataset.id);
    return renderDietStudioModal();
  }

  if (act === 'setRecTabInSheet') { ui.recTab = target.dataset.tab; return renderDietStudioModal(); }
  if (act === 'addRecMealInSheet') {
    const item = (RECOMMENDED_MEALS[ui.recTab] || [])[Number(target.dataset.idx)];
    if (item) { addFoodLog({ mealType: TAB_TO_MEAL[ui.recTab] || '加餐', ...item }); showToast('已添加'); renderDietStudioModal(); }
    return;
  }

  if (act === 'pickSportPreset') {
    ui.sportPreset = target.dataset.id;
    ui.draftSport = null;
    ui.sportVal = (ui.sportPreset === 'swim' && ui.swimMode === 'distance') ? 1000 : 35;
    return renderQuickLogModal();
  }

  if (act === 'swimMode') { ui.swimMode = target.dataset.mode; ui.draftSport = null; ui.sportVal = ui.swimMode === 'time' ? 45 : 1000; return renderQuickLogModal(); }
  if (act === 'swimStroke') { ui.swimStroke = target.dataset.id; ui.draftSport = null; return renderQuickLogModal(); }

  if (act === 'aiEstimateCurrentSport') {
    const stroke = SWIM_STROKES.find((x) => x.id === ui.swimStroke) || SWIM_STROKES[0];
    let desc = '';
    if (ui.sportPreset === 'swim') desc = `游泳（${stroke.name} ${ui.sportVal}${ui.swimMode === 'time' ? '分钟' : '米'}）`;
    else if (ui.sportPreset === 'custom') {
      const n = document.getElementById('customSportName')?.value?.trim() || ui.customSportName;
      if (!n) return showToast('先输入运动名称');
      ui.customSportName = n;
      desc = `${n} ${ui.sportVal}分钟`;
    } else desc = `${({ run: '慢跑', badminton: '羽毛球', bike: '骑行' })[ui.sportPreset] || '运动'} ${ui.sportVal}分钟`;
    showToast('AI 结合身高体重精算中...');
    const res = await estimateSportWithAI(desc, s.profile);
    ui.draftSport = res.ok ? res : { label: desc, cal: calcCurrentSportKcal(s), tip: '公式估算' };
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
    showCelebration('运动打卡成功！', `${label} · 消耗 +${cal} kcal，已实时同步给 TA`);
    return;
  }

  if (act === 'setSplit') { s.splitMode = target.dataset.mode; saveState(s); return render(); }
  if (act === 'startWorkout') return openWorkoutSession(target.dataset.key, 0);
  if (act === 'pickDemo') { ui.demoIdx = Number(target.dataset.idx); return renderWorkoutSession(); }
  if (act === 'startRest') return startRestTimer(60);

  if (act === 'swapEx') {
    const key = target.dataset.key, idx = Number(target.dataset.idx);
    const item = s.workoutTemplates[key]?.items[idx];
    const alts = EXERCISE_MAP[item?.exId]?.altIds || [];
    if (alts.length) {
      const used = s.workoutTemplates[key].items.map((x) => x.exId);
      const nextId = alts.find((id) => !used.includes(id)) || alts[0];
      s.workoutTemplates[key].items[idx] = buildWorkoutItem(nextId);
      saveState(s);
      showToast(`已换为：${EXERCISE_MAP[nextId].name}`);
      renderWorkoutSession();
    }
    return;
  }

  if (act === 'addSet') {
    const ex = s.workoutTemplates[ui.workoutKey]?.items[Number(target.dataset.ex)];
    if (ex) { const last = ex.sets[ex.sets.length - 1] || { weight: 20, reps: 10 }; ex.sets.push({ weight: last.weight, reps: last.reps, done: false }); saveState(s, false); renderWorkoutSession(); }
    return;
  }

  if (act === 'stepSet') {
    const st = s.workoutTemplates[ui.workoutKey]?.items[Number(target.dataset.ex)]?.sets[Number(target.dataset.s)];
    if (st) { st[target.dataset.field] = Math.max(0, Number(st[target.dataset.field]) + Number(target.dataset.delta)); saveState(s, false); renderWorkoutSession(); }
    return;
  }

  if (act === 'toggleSet') {
    const st = s.workoutTemplates[ui.workoutKey]?.items[Number(target.dataset.ex)]?.sets[Number(target.dataset.s)];
    if (st) { st.done = !st.done; saveState(s, false); if (st.done) startRestTimer(60); else renderWorkoutSession(); }
    return;
  }

  if (act === 'toggleExPicker') { ui.showExPicker = !ui.showExPicker; return renderWorkoutSession(); }
  if (act === 'pickerPart') { ui.pickerPart = target.dataset.part; return renderWorkoutSession(); }
  if (act === 'appendEx') { s.workoutTemplates[ui.workoutKey]?.items.push(buildWorkoutItem(target.dataset.id)); saveState(s, false); ui.showExPicker = false; return renderWorkoutSession(); }

  if (act === 'finishWorkout') {
    const tpl = s.workoutTemplates[ui.workoutKey];
    if (tpl) {
      s.workoutStatus = 'done';
      addBurnCal(tpl.estCal, tpl.title.split(' · ')[0]);
      showCelebration('Great Job!', `完成 ${tpl.title.split(' · ')[0]} · 消耗 +${tpl.estCal} kcal`);
    }
    return;
  }

  if (act === 'logWeight') {
    const val = prompt('输入今日体重 (kg)：', String(s.profile.weightKg));
    const num = Number(val);
    if (num >= 30 && num <= 200) { updateProfile({ weightKg: num }); showToast(`已记录 ${num} kg`); render(); }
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
    showToast('已更新身体数据');
    return closeModal();
  }
});

// 手动输入回车估算
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'foodTextInput') {
    e.preventDefault();
    document.querySelector('[data-action="estimateFoodText"]')?.click();
  }
});

// 滑尺实时响应
document.addEventListener('input', (e) => {
  if (e.target.id === 'sportRangeSlider' || e.target.id === 'customSportName') {
    if (e.target.id === 'sportRangeSlider') ui.sportVal = Number(e.target.value) || 0;
    else ui.customSportName = e.target.value;
    ui.draftSport = null;
    const k = calcCurrentSportKcal(getState());
    const numEl = document.getElementById('dialBigVal');
    const badgeEl = document.getElementById('dialKcalBadge');
    const btnEl = document.getElementById('btnConfirmSport');
    if (numEl) numEl.textContent = ui.sportVal;
    if (badgeEl) badgeEl.textContent = `约消耗 +${k} kcal`;
    if (btnEl) btnEl.textContent = `记入 +${k} kcal`;
  }
});

// 拍照识图（AI 扫描 + 智能抠图 + 飞行落地过渡动画）& 头像上传
function animateCutoutFlyToBottom(cutoutUrl, fromRect) {
  const slot = document.getElementById('qlStickerSlot');
  if (!slot || !fromRect) return;
  const toRect = slot.getBoundingClientRect();
  const flyer = document.createElement('img');
  flyer.src = cutoutUrl;
  flyer.className = 'ql-fly-sticker';
  flyer.style.left = `${fromRect.left + fromRect.width / 2 - 56}px`;
  flyer.style.top = `${fromRect.top + fromRect.height / 2 - 56}px`;
  flyer.style.transform = 'scale(1.18) rotate(-8deg)';
  document.body.appendChild(flyer);

  // 隐藏槽位原图，等飞行贴纸落位后无缝显示
  const slotImg = slot.querySelector('.ql-sticker-img');
  if (slotImg) slotImg.style.opacity = '0';

  requestAnimationFrame(() => {
    const dx = (toRect.left + toRect.width / 2) - (fromRect.left + fromRect.width / 2);
    const dy = (toRect.top + toRect.height / 2) - (fromRect.top + fromRect.height / 2);
    flyer.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(0.79) rotate(0deg)`;
  });

  setTimeout(() => {
    if (slotImg) slotImg.style.opacity = '1';
    flyer.style.opacity = '0';
    spawnBurst(toRect.left + toRect.width / 2, toRect.top + toRect.height / 2, ['✨', '💛']);
    setTimeout(() => flyer.remove(), 220);
  }, 590);
}

document.addEventListener('change', async (e) => {
  if (e.target.id === 'foodPhotoInput' && e.target.files?.[0]) {
    try {
      const t0 = performance.now();
      const dataUrl = await compressImageFile(e.target.files[0], 512, 0.58);
      ui.photoScanning = true;
      ui.scanThumb = dataUrl;
      ui.draftFood = null;
      ui.justLanded = false;
      renderQuickLogModal();

      const scanImg = document.getElementById('qlScanImg');
      const fromRect = scanImg ? scanImg.getBoundingClientRect() : null;

      // 并行执行：纯前端智能抠图 + DeepSeek 识别三大营养素
      const [cutoutRes, aiRes] = await Promise.all([
        extractFoodCutout(dataUrl, 260),
        recognizeFoodPhoto(dataUrl)
      ]);

      // 保证最少有 950ms 优雅扫描动画节奏，不闪屏
      const elapsed = performance.now() - t0;
      if (elapsed < 950) await new Promise((r) => setTimeout(r, 950 - elapsed));

      // 切换前再精确读取一次扫描图位置，保证飞行贴纸起点零偏移
      const latestScanImg = document.getElementById('qlScanImg');
      const liveFromRect = latestScanImg ? latestScanImg.getBoundingClientRect() : fromRect;

      ui.photoScanning = false;
      ui.justLanded = true;
      ui.draftFood = aiRes.ok
        ? {
            ...aiRes,
            thumb: dataUrl,
            cutoutUrl: cutoutRes.url,
            cutoutMode: cutoutRes.mode,
            oilOffset: 0,
            statusMsg: cutoutRes.mode === 'alpha' ? '已自动抠图 · AI 识别完成' : '已生成餐盘贴纸 · AI 识别完成'
          }
        : {
            name: '拍照餐食',
            cal: 480,
            p: 26,
            c: 48,
            f: 15,
            thumb: dataUrl,
            cutoutUrl: cutoutRes.url,
            cutoutMode: cutoutRes.mode,
            oilOffset: 0,
            statusMsg: aiRes.reason || '可手动微调营养素'
          };
      renderQuickLogModal();
      animateCutoutFlyToBottom(cutoutRes.url, liveFromRect);
    } catch (err) {
      ui.photoScanning = false;
      renderQuickLogModal();
      showToast('图片处理失败，请重试');
    }
  } else if (e.target.id === 'avatarInput' && e.target.files?.[0]) {
    try {
      const dataUrl = await compressImageFile(e.target.files[0], 220, 0.72);
      updateProfile({ avatar: dataUrl });
      showToast('头像已更新');
      render();
    } catch (err) {}
  }
});

// 底部液态玻璃跟手拖拽切换
function switchToTab(tabName, animate = true) {
  if (ui.tab !== tabName) {
    ui.tab = tabName;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  updateTabBar(animate);
}

(function initLiquidGlassScrubbing() {
  const track = document.getElementById('tabTrack');
  const slider = document.getElementById('tabGlassSlider');
  if (!track || !slider) return;
  let isDown = false, hasDragged = false, startX = 0, activeSlot = 0;

  function calcSlotAndPx(clientX) {
    const rect = track.getBoundingClientRect();
    const pad = 6, innerW = rect.width - pad * 2, slotW = innerW / 5;
    let rawLeft = clientX - rect.left - pad - slotW / 2;
    const maxLeft = slotW * 4;
    if (rawLeft < 0) rawLeft *= 0.25;
    if (rawLeft > maxLeft) rawLeft = maxLeft + (rawLeft - maxLeft) * 0.25;
    const rawSlot = Math.max(0, Math.min(4, Math.floor((clientX - rect.left - pad) / slotW)));
    const slot = rawSlot === 2 ? (activeSlot <= 1 ? 1 : 3) : rawSlot;
    return { rawLeft, slot };
  }

  function onStart(clientX, target) {
    if (target?.closest?.('.tab-fab')) return;
    isDown = true; hasDragged = false; startX = clientX; activeSlot = TAB_TO_SLOT[ui.tab] ?? 0;
  }
  function onMove(clientX) {
    if (!isDown) return;
    if (!hasDragged && Math.abs(clientX - startX) > 6) { hasDragged = true; slider.classList.add('dragging'); }
    if (!hasDragged) return;
    const { rawLeft, slot } = calcSlotAndPx(clientX);
    slider.style.transform = `translate3d(${rawLeft}px, 0, 0) scale(1.08, 1.08)`;
    if (slot !== activeSlot && SLOT_TO_TAB[slot]) {
      activeSlot = slot;
      const nextTab = SLOT_TO_TAB[slot];
      document.querySelectorAll('#tabTrack .tab-item').forEach((b) => b.classList.toggle('active', b.dataset.tab === nextTab));
      if (nextTab && nextTab !== ui.tab) { ui.tab = nextTab; render(); }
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

  track.addEventListener('touchstart', (e) => e.touches[0] && onStart(e.touches[0].clientX, e.target), { passive: true });
  track.addEventListener('touchmove', (e) => { if (e.touches[0]) { onMove(e.touches[0].clientX); if (hasDragged) e.preventDefault(); } }, { passive: false });
  track.addEventListener('touchend', onEnd);
  track.addEventListener('touchcancel', onEnd);
  track.addEventListener('mousedown', (e) => onStart(e.clientX, e.target));
  window.addEventListener('mousemove', (e) => onMove(e.clientX));
  window.addEventListener('mouseup', onEnd);
  track.addEventListener('click', (e) => {
    if (hasDragged) return;
    const btn = e.target.closest('.tab-item');
    if (btn) switchToTab(btn.dataset.tab, true);
  });
  document.getElementById('btnOpenQuickLog')?.addEventListener('click', () => openQuickLogModal('diet'));
})();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

(async function boot() {
  const params = new URLSearchParams(location.search);
  if (params.get('k')) { saveDeepSeekKeyLocal(params.get('k')); history.replaceState({}, '', location.pathname); }
  if (params.get('role') && ROLES[params.get('role')]) { setRole(params.get('role')); }
  if (params.get('tab') && TAB_ORDER.includes(params.get('tab'))) { ui.tab = params.get('tab'); }
  render();
  if (!getRole()) openRolePickerModal(false);
  else {
    fetchPartnerFromCloud().then(() => render()).catch(() => {});
    syncToCloud().catch(() => {});
  }
  setInterval(() => {
    if (getRole() && !document.hidden) {
      fetchPartnerFromCloud().then(() => { if (ui.tab === 'today' && !document.getElementById('modalHost').innerHTML) render(); }).catch(() => {});
    }
  }, 30000);
})();
