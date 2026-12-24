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
  updateProfile, addFoodLog, removeFoodLog, addBurnCal, setMyNote,
  syncToCloud, fetchPartnerFromCloud, getCachedPartner, saveDeepSeekKeyLocal
} from './store.js';
import { compressImageFile, recognizeFoodPhoto, estimateFoodText, estimateSportWithAI } from './ai.js';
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
  deckOrder: ['workout', 'partner', 'diet']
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
  { id: 'dopamine', name: '多巴胺果冻', meta: '#F8F6FC' },
  { id: 'peach', name: '蜜桃晚霞', meta: '#FDF7F3' },
  { id: 'mint', name: '晴空薄荷', meta: '#F2FBF8' },
  { id: 'night', name: '深色暗夜', meta: '#0E0E13' }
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
  if (ui.tab === 'today') {
    const prev = ui.lastRemainCal;
    root.innerHTML = renderToday();
    bindCardDeckPhysics();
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

/* ==================== 1. 今日页（巨型海报排版 + 圆环营养素 + 60fps 叠卡） ==================== */
function renderMacroRing(id, val, goal, pct, label, c1, c2) {
  const r = 31;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.max(0.04, Math.min(1, pct / 100)));
  return `
    <div class="mr-item">
      <div class="mr-svg-wrap">
        <svg class="mr-svg" viewBox="0 0 78 78">
          <defs>
            <linearGradient id="grad_${id}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="${c1}" />
              <stop offset="100%" stop-color="${c2}" />
            </linearGradient>
          </defs>
          <circle class="mr-track" cx="39" cy="39" r="${r}" />
          <circle class="mr-prog" cx="39" cy="39" r="${r}"
            stroke="url(#grad_${id})"
            stroke-dasharray="${circ.toFixed(1)}"
            stroke-dashoffset="${offset.toFixed(1)}" />
        </svg>
        <div class="mr-val">${val}g<small>/${goal}g</small></div>
      </div>
      <div class="mr-label">${label}</div>
    </div>
  `;
}

function renderMiniRing(pct, color = '#FFFFFF') {
  const r = 14;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.max(0.08, Math.min(1, pct / 100)));
  return `
    <svg class="pd-mini-ring" viewBox="0 0 38 38">
      <circle cx="19" cy="19" r="${r}" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="4.5" />
      <circle cx="19" cy="19" r="${r}" fill="none" stroke="${color}" stroke-width="4.5" stroke-linecap="round"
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
  const workoutSub = isRest ? '建议轻松游泳或 15 分钟拉伸' : `${todayTpl.items.length} 个动作 · 预计 ${todayTpl.estMin} 分钟`;

  const partner = getCachedPartner();
  const roleId = getRole() || 'husband';
  const roleCfg = ROLES[roleId] || ROLES.husband;
  const partnerName = partner?.name || roleCfg.partnerLabel;
  const partnerChar = partnerName.slice(0, 1);
  const partnerBurn = partner?.isToday ? (Number(partner.burnCal) || 0) : 0;
  const partnerEaten = partner?.isToday ? (Number(partner.eatenCal) || 0) : 0;
  const partnerNote = partner?.isToday
    ? (partner.note || (partnerBurn > 0 ? `今日已消耗 +${partnerBurn} kcal` : '已同步今日动态'))
    : `等待${partnerName}打卡`;

  const deficitSign = summary.deficit >= 0 ? `-${summary.deficit}` : `+${Math.abs(summary.deficit)}`;
  const deficitLabel = summary.deficit >= 0 ? '今日热量缺口' : '今日热量盈余';

  const cardMap = {
    workout: `
      <div class="deck-card theme-volt" data-card="workout" data-pos="${ui.deckOrder.indexOf('workout')}">
        <svg class="dc-watermark" viewBox="0 0 120 120" fill="none">
          <circle cx="60" cy="60" r="46" stroke="#111318" stroke-width="14"/>
          <circle cx="60" cy="60" r="24" stroke="#111318" stroke-width="8" stroke-dasharray="14 10"/>
        </svg>
        <div class="dc-peek-bar">
          <span class="dc-tag">${s.workoutStatus === 'done' ? '今日训练 · 已完成 ✓' : `今日训练 · ${getTodayDowLabel()}`}</span>
          <span class="dc-peek-hint">${isRest ? '自由活动' : `${todayTpl.estMin}min`}</span>
        </div>
        <div>
          <div class="dc-main-title">${esc(workoutTitle)}</div>
          <div class="dc-sub">${esc(workoutSub)}</div>
        </div>
        <div class="dc-footer">
          <div class="couple-stack" data-action="bringCard" data-card="partner">
            <div class="cs-avatars">
              <span class="cs-av" style="overflow:hidden;">${renderAvatarContent(s.profile, roleId)}</span>
              <span class="cs-av partner">${esc(partnerChar)}</span>
            </div>
            <span class="cs-text">${esc(partnerName)} · +${partnerBurn} kcal</span>
          </div>
          <button class="dc-go-btn" data-action="${isRest ? 'goPlan' : 'startWorkout'}" data-key="${todayPlan.key || ''}" aria-label="开始训练">→</button>
        </div>
      </div>
    `,
    partner: `
      <div class="deck-card theme-coral" data-card="partner" data-pos="${ui.deckOrder.indexOf('partner')}">
        <div class="dc-peek-bar">
          <span class="dc-tag">${esc(partnerName)}今日 · 消耗 +${partnerBurn}</span>
          <button class="dc-poke-btn" data-action="quickPoke">贴贴 ♥</button>
        </div>
        <div class="partner-dual-row">
          <div class="pd-box">
            ${renderMiniRing(Math.min(100, Math.round((partnerBurn / 450) * 100)), '#FFF3B0')}
            <div>
              <div class="pd-k">运动消耗</div>
              <div class="pd-v">+${partnerBurn}</div>
            </div>
          </div>
          <div class="pd-box">
            ${renderMiniRing(Math.min(100, Math.round((partnerEaten / 1600) * 100)), '#FFFFFF')}
            <div>
              <div class="pd-k">今日摄入</div>
              <div class="pd-v">${partnerEaten}</div>
            </div>
          </div>
        </div>
        <div class="dc-footer">
          <span class="dc-sub" style="opacity:0.92;">${esc(partnerNote)}</span>
          <button class="dc-go-btn" data-action="openPartner" aria-label="双人看板">→</button>
        </div>
      </div>
    `,
    diet: `
      <div class="deck-card theme-ink" data-card="diet" data-pos="${ui.deckOrder.indexOf('diet')}">
        <div class="dc-peek-bar">
          <span class="dc-tag">今日饮食 · ${(s.foodLogs || []).length} 餐</span>
          <span class="dc-peek-hint">目标 ${summary.targetCal} kcal</span>
        </div>
        <div>
          <div class="dc-main-title">${summary.eatenCal} <small style="font-size:16px;opacity:0.7;">kcal</small></div>
          <div class="dc-sub">蛋白 ${summary.protein}g · 碳水 ${summary.carb}g · 脂肪 ${summary.fat}g</div>
        </div>
        <div class="dc-footer">
          <button class="dc-poke-btn" style="color:#111318;background:#CBFF33;" data-action="openQuickLog" data-tab="diet">拍一餐 / 记饮食</button>
          <button class="dc-go-btn" data-action="openDietStudio" aria-label="查看饮食账本">→</button>
        </div>
      </div>
    `
  };

  const labels = { workout: '今日训练', partner: `${partnerName}今日`, diet: '今日饮食' };

  return `
    <!-- 极简顶栏 -->
    <header class="home-header anim-in">
      <div class="hh-avatar" data-action="goProfile">
        ${renderAvatarContent(s.profile, roleId)}
      </div>
      <div class="hh-center">
        <div class="hh-name">你好，${esc(s.profile?.nickname || roleCfg.label)}</div>
        <div class="hh-date">${dateHeader}</div>
      </div>
      <button class="hh-icon-btn" data-action="openQuickLog" data-tab="diet" aria-label="拍一餐">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
          <circle cx="12" cy="13" r="3.5"/>
        </svg>
      </button>
    </header>

    <!-- 巨型海报级粗体：今日热量缺口 -->
    <section class="deficit-hero anim-in d1">
      <div class="dh-top-row">
        <div class="dh-eyebrow">
          <span class="dh-dot ${summary.deficit < 0 ? 'over' : ''}"></span>
          <span>${deficitLabel}</span>
        </div>
      </div>
      <div class="dh-big-row">
        <span id="heroDeficitNum" class="dh-num">${deficitSign}</span>
        <span class="dh-unit">kcal</span>
      </div>
      <div class="dh-pills">
        <span class="dh-pill dark">总消耗 ${summary.totalBurn}</span>
        <span class="dh-pill glass">已摄入 ${summary.eatenCal}</span>
        ${summary.burnCal > 0 ? `<span class="dh-pill glass">运动 +${summary.burnCal}</span>` : ''}
      </div>
    </section>

    <!-- 悬浮液态玻璃三大营养素圆环舱 -->
    <section class="macro-ring-bar anim-in d2" data-action="openDietStudio">
      ${renderMacroRing('p', summary.protein, summary.proteinGoal, summary.proteinPct, '蛋白质', '#4E6BFF', '#7C5CFF')}
      ${renderMacroRing('c', summary.carb, summary.carbGoal, summary.carbPct, '碳水', '#FF8C37', '#FF5B45')}
      ${renderMacroRing('f', summary.fat, summary.fatGoal, summary.fatPct, '脂肪', '#00C9A7', '#38BDF8')}
    </section>

    <!-- 60fps.design 物理弹簧 3 卡堆叠舞台（左右滑动或点露边切卡） -->
    <section class="deck-section anim-in d3">
      <div id="deckStage" class="deck-stage">
        ${ui.deckOrder.map((id) => cardMap[id]).join('')}
      </div>
      <div class="deck-switcher">
        ${['workout', 'partner', 'diet'].map((id) => `
          <button class="ds-pill ${ui.deckOrder[0] === id ? 'active' : ''}" data-action="bringCard" data-card="${id}">${esc(labels[id])}</button>
        `).join('')}
      </div>
    </section>
  `;
}

/* ==================== 60fps.design 卡片堆叠物理弹簧引擎 ==================== */
function bringDeckCardToFront(cardId) {
  const idx = ui.deckOrder.indexOf(cardId);
  if (idx <= 0) return;
  ui.deckOrder = [...ui.deckOrder.slice(idx), ...ui.deckOrder.slice(0, idx)];
  syncDeckPositions();
}

function cycleDeckForward(dir = -1) {
  const stage = document.getElementById('deckStage');
  const front = stage?.querySelector('.deck-card[data-pos="0"]');
  if (front) {
    front.style.transition = 'transform 0.28s cubic-bezier(0.32, 0, 0.67, 0), opacity 0.24s ease';
    front.style.transform = `translate3d(${dir * 340}px, 18px, 0) rotate(${dir * 16}deg) scale(0.92)`;
    front.style.opacity = '0';
  }
  setTimeout(() => {
    ui.deckOrder = [...ui.deckOrder.slice(1), ui.deckOrder[0]];
    if (front) {
      front.style.transition = 'none';
      front.style.opacity = '';
      front.style.transform = '';
    }
    syncDeckPositions();
  }, 220);
}

function syncDeckPositions() {
  const stage = document.getElementById('deckStage');
  if (!stage) return;
  stage.querySelectorAll('.deck-card').forEach((card) => {
    const pos = ui.deckOrder.indexOf(card.dataset.card);
    card.dataset.pos = String(pos);
    card.classList.remove('dragging');
    card.style.transition = '';
    card.style.transform = '';
    card.style.opacity = '';
  });
  document.querySelectorAll('.deck-switcher .ds-pill').forEach((pill) => {
    pill.classList.toggle('active', pill.dataset.card === ui.deckOrder[0]);
  });
}

function bindCardDeckPhysics() {
  const stage = document.getElementById('deckStage');
  if (!stage) return;

  let activeCard = null;
  let startX = 0, startY = 0, dx = 0, dy = 0;
  let isDragging = false;
  let startTime = 0;

  function onStart(e) {
    const card = e.target.closest('.deck-card');
    if (!card) return;
    // 如果点的是内部按钮，交给 click 处理
    if (e.target.closest('button')) return;
    // 如果点的是露边的后方卡片，直接弹簧翻到最前！
    if (card.dataset.pos !== '0') {
      bringDeckCardToFront(card.dataset.card);
      return;
    }
    const pt = e.touches ? e.touches[0] : e;
    activeCard = card;
    startX = pt.clientX;
    startY = pt.clientY;
    dx = 0;
    dy = 0;
    isDragging = false;
    startTime = performance.now();
  }

  function onMove(e) {
    if (!activeCard) return;
    const pt = e.touches ? e.touches[0] : e;
    dx = pt.clientX - startX;
    dy = pt.clientY - startY;
    if (!isDragging && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
      isDragging = true;
      activeCard.classList.add('dragging');
      stage.querySelectorAll('.deck-card:not([data-pos="0"])').forEach((c) => c.classList.add('dragging'));
    }
    if (!isDragging) return;
    if (e.cancelable) e.preventDefault();

    const rot = Math.max(-18, Math.min(18, dx * 0.048));
    activeCard.style.transform = `translate3d(${dx}px, ${dy * 0.22}px, 0) rotate(${rot}deg)`;

    // 60fps 景深联动：后面两张卡随拖拽进度实时上浮放大！
    const p = Math.min(1, Math.abs(dx) / 140);
    const c1 = stage.querySelector('.deck-card[data-pos="1"]');
    const c2 = stage.querySelector('.deck-card[data-pos="2"]');
    if (c1) {
      const y1 = -38 + 38 * p;
      const s1 = 0.94 + 0.06 * p;
      c1.style.transform = `translate3d(0, ${y1.toFixed(1)}px, 0) scale(${s1.toFixed(3)})`;
    }
    if (c2) {
      const y2 = -70 + 32 * p;
      const s2 = 0.88 + 0.06 * p;
      c2.style.transform = `translate3d(0, ${y2.toFixed(1)}px, 0) scale(${s2.toFixed(3)})`;
    }
  }

  function onEnd() {
    if (!activeCard) return;
    const card = activeCard;
    activeCard = null;
    if (!isDragging) return;

    const dt = Math.max(1, performance.now() - startTime);
    const velocity = Math.abs(dx) / dt;
    if (Math.abs(dx) > 72 || velocity > 0.45) {
      cycleDeckForward(dx >= 0 ? 1 : -1);
    } else {
      card.classList.remove('dragging');
      syncDeckPositions();
    }
  }

  stage.addEventListener('touchstart', onStart, { passive: true });
  stage.addEventListener('touchmove', onMove, { passive: false });
  stage.addEventListener('touchend', onEnd);
  stage.addEventListener('touchcancel', onEnd);
  stage.addEventListener('mousedown', onStart);
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onEnd);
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
  document.getElementById('modalHost').innerHTML = `
    <div class="sheet-mask" data-action="closeModal">
      <div class="sheet" id="activeSheet" data-stop="1">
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
  bindSheetDragDismiss();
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

  document.getElementById('modalHost').innerHTML = `
    <div class="sheet-mask" data-action="closeModal">
      <div class="sheet" id="activeSheet" data-stop="1">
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
  document.getElementById('modalHost').innerHTML = `
    <div class="sheet-mask" data-action="closeModal">
      <div class="sheet" id="activeSheet" data-stop="1">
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
    { bg: '#EFE9FF', em: '☕' },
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

          <div class="rec-tabs">
            ${['早餐', '午餐', '晚餐', '加餐'].map((m) => `
              <button class="rec-tab ${ui.mealType === m ? 'active' : ''}" data-action="setMealType" data-meal="${m}">${m}</button>
            `).join('')}
          </div>

          ${d ? `
            <div class="dial-card" style="text-align:left;">
              <div style="display:flex;gap:10px;align-items:center;margin-bottom:10px;">
                ${d.thumb ? `<img src="${d.thumb}" style="width:48px;height:48px;border-radius:14px;object-fit:cover;" />` : ''}
                <div style="font-size:12px;color:#B45309;font-weight:800;">${esc(d.statusMsg || '可自由微调')}</div>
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
        `}
      </div>
    </div>
  `;
  bindSheetDragDismiss();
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

  document.getElementById('modalHost').innerHTML = `
    <div class="sheet-mask" data-action="closeModal">
      <div class="sheet" id="activeSheet" data-stop="1">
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

/* ==================== 手势绑定 ==================== */
function bindSheetDragDismiss() {
  const sheet = document.getElementById('activeSheet');
  if (!sheet) return;
  let startY = 0, dy = 0, tracking = false;
  sheet.addEventListener('touchstart', (e) => {
    if (sheet.scrollTop <= 2 && e.touches[0]) { startY = e.touches[0].clientY; dy = 0; tracking = true; }
  }, { passive: true });
  sheet.addEventListener('touchmove', (e) => {
    if (!tracking || !e.touches[0]) return;
    dy = e.touches[0].clientY - startY;
    if (dy > 8) { sheet.style.transition = 'none'; sheet.style.transform = `translateY(${dy}px)`; e.preventDefault(); }
  }, { passive: false });
  sheet.addEventListener('touchend', () => {
    if (!tracking) return;
    tracking = false;
    sheet.style.transition = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
    if (dy > 110) { sheet.style.transform = 'translateY(100%)'; setTimeout(closeModal, 200); }
    else sheet.style.transform = 'translateY(0)';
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
  if (e.target.closest('[data-stop]') && target.dataset.action === 'closeModal' && !e.target.classList.contains('close-btn')) return;

  const act = target.dataset.action;
  const s = getState();

  if (act === 'closeModal') return closeModal();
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

  if (act === 'qlTab') { ui.quickLogTab = target.dataset.tab; return renderQuickLogModal(); }
  if (act === 'setMealType') { ui.mealType = target.dataset.meal; return renderQuickLogModal(); }

  if (act === 'estimateFoodText') {
    const q = document.getElementById('foodTextInput')?.value?.trim();
    if (!q) return showToast('先输入吃了什么');
    showToast('AI 估算中...');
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
    addFoodLog({ mealType: ui.mealType, name, cal: finalCal, p, c: ui.draftFood.c || Math.round((finalCal * 0.45) / 4), f: ui.draftFood.f || Math.round((finalCal * 0.25) / 9), thumb: ui.draftFood.thumb || '' });
    showToast(`已记入 ${finalCal} kcal`);
    return closeModal();
  }

  if (act === 'addQuickFav') {
    const item = QUICK_FAVORITES[Number(target.dataset.idx)];
    if (item) { addFoodLog({ mealType: ui.mealType, ...item }); showToast(`已记入 ${item.name}`); closeModal(); }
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

// 拍照识图 & 头像上传
document.addEventListener('change', async (e) => {
  if (e.target.id === 'foodPhotoInput' && e.target.files?.[0]) {
    showToast('AI 识图中...');
    try {
      const dataUrl = await compressImageFile(e.target.files[0], 512, 0.55);
      ui.draftFood = { name: '识别中...', cal: 500, p: 28, c: 50, f: 15, thumb: dataUrl, oilOffset: 0, statusMsg: 'AI 识别中，约 3~5 秒...' };
      renderQuickLogModal();
      const res = await recognizeFoodPhoto(dataUrl);
      ui.draftFood = res.ok
        ? { ...res, thumb: dataUrl, oilOffset: 0, statusMsg: 'AI 识别完成，可微调' }
        : { name: '拍照餐食', cal: 520, p: 28, c: 52, f: 16, thumb: dataUrl, oilOffset: 0, statusMsg: res.reason };
      renderQuickLogModal();
    } catch (err) { showToast('图片处理失败'); }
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
