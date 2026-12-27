/**
 * 轻衡 LightFit 核心状态管理、跨零点切日 & Supabase 实时双人同步
 */
import { SUPABASE_URL, ROOM_CODE, supabaseHeaders } from './config.js';
import { getDefaultWorkoutTemplates, DEFAULT_WEEK_PLAN } from './data.js';

const ROLE_KEY = 'LIGHTFIT_PWA_ROLE_V1';
const API_KEY_CACHE = 'LIGHTFIT_DEEPSEEK_KEY_V1';

export const ROLES = {
  husband: {
    id: 'husband',
    label: '老公',
    partnerId: 'wife',
    partnerLabel: '媳妇',
    defaultProfile: {
      nickname: '老公',
      avatar: '',
      gender: 'male',
      age: 28,
      heightCm: 175,
      weightKg: 71.8,
      targetWeightKg: 68.0,
      weeklyWorkouts: 4,
      goal: 'cut'
    }
  },
  wife: {
    id: 'wife',
    label: '媳妇',
    partnerId: 'husband',
    partnerLabel: '老公',
    defaultProfile: {
      nickname: '媳妇',
      avatar: '',
      gender: 'female',
      age: 27,
      heightCm: 164,
      weightKg: 54.0,
      targetWeightKg: 51.0,
      weeklyWorkouts: 3,
      goal: 'cut'
    }
  }
};

export function getTodayDateStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getTodayPlanIndex() {
  return (new Date().getDay() + 6) % 7; // 0=周一 ... 6=周日
}

export function getTodayDowLabel() {
  return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][new Date().getDay()];
}

export function formatNow() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function inferMealType() {
  const h = new Date().getHours();
  if (h < 10) return '早餐';
  if (h < 14) return '午餐';
  if (h < 17) return '加餐';
  if (h < 21) return '晚餐';
  return '夜宵';
}

export function calculateNutritionTargets(profile) {
  const {
    gender = 'male',
    age = 28,
    heightCm = 175,
    weightKg = 71.8,
    weeklyWorkouts = 4,
    goal = 'cut'
  } = profile;

  const bmr = Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + (gender === 'male' ? 5 : -161));
  let factor = 1.375;
  if (weeklyWorkouts >= 5) factor = 1.55;
  else if (weeklyWorkouts >= 3) factor = 1.45;
  else if (weeklyWorkouts <= 1) factor = 1.25;

  const tdee = Math.round(bmr * factor);
  let trainingDayCal = tdee;
  if (goal === 'cut') trainingDayCal = Math.max(1250, tdee - 380);
  else if (goal === 'bulk') trainingDayCal = tdee + 260;

  const restDayCal = Math.max(1200, trainingDayCal - 150);
  const weekendCal = trainingDayCal + 200;

  const proteinG = Math.round(weightKg * (goal === 'cut' ? 1.8 : 1.7));
  const fatG = Math.round((trainingDayCal * 0.25) / 9);
  const carbG = Math.max(85, Math.round((trainingDayCal - proteinG * 4 - fatG * 9) / 4));

  return { bmr, tdee, trainingDayCal, restDayCal, weekendCal, proteinG, carbG, fatG };
}

export function getRole() {
  return localStorage.getItem(ROLE_KEY) || '';
}

export function setRole(roleId) {
  if (!ROLES[roleId]) return;
  localStorage.setItem(ROLE_KEY, roleId);
  cachedState = null;
}

function storageKeyFor(roleId) {
  return `LIGHTFIT_PWA_STATE_V1_${roleId || 'husband'}`;
}

function createInitialState(roleId) {
  const cfg = ROLES[roleId] || ROLES.husband;
  const profile = { ...cfg.defaultProfile };
  const targets = calculateNutritionTargets(profile);
  const planIdx = getTodayPlanIndex();
  const todayPlan = DEFAULT_WEEK_PLAN[planIdx] || DEFAULT_WEEK_PLAN[0];
  const isWeekend = planIdx === 5 || planIdx === 6;

  return {
    lastActiveDate: getTodayDateStr(),
    profile,
    targets,
    dayMode: isWeekend ? 'weekend' : 'workday',
    bgIndex: -1,
    splitMode: 'ppl_cardio',
    todayWorkoutKey: todayPlan.key || null,
    workoutStatus: todayPlan.key ? 'pending' : 'rest',
    isCarriedOver: false,
    burnCal: 0,
    activityLogs: [],
    streakDays: 1,
    foodLogs: [],
    workoutTemplates: getDefaultWorkoutTemplates(),
    weekPlan: DEFAULT_WEEK_PLAN,
    weightHistory: [
      { date: getTodayDateStr(), weight: profile.weightKg }
    ],
    dailyHistory: [], // { date, eatenCal, targetCal, burnCal, protein }
    myNote: ''
  };
}

let cachedState = null;
let cachedPartner = null;

function ensureTodayState(s) {
  if (!s) return s;
  const todayStr = getTodayDateStr();
  if (s.lastActiveDate === todayStr) return s;

  // 归档昨天数据到近 7 天趋势
  if (s.lastActiveDate) {
    const eaten = (s.foodLogs || []).reduce((sum, x) => sum + (Number(x.cal) || 0), 0);
    const protein = (s.foodLogs || []).reduce((sum, x) => sum + (Number(x.p) || 0), 0);
    if (eaten > 0 || s.burnCal > 0) {
      s.dailyHistory = (s.dailyHistory || []).filter((d) => d.date !== s.lastActiveDate);
      s.dailyHistory.push({
        date: s.lastActiveDate,
        eatenCal: eaten,
        burnCal: s.burnCal || 0,
        protein,
        targetCal: s.targets?.trainingDayCal || 1800
      });
      if (s.dailyHistory.length > 14) s.dailyHistory = s.dailyHistory.slice(-14);
      s.streakDays = (Number(s.streakDays) || 0) + 1;
    }
  }

  const planIdx = getTodayPlanIndex();
  const weekPlan = s.weekPlan || DEFAULT_WEEK_PLAN;
  const todayPlan = weekPlan[planIdx] || DEFAULT_WEEK_PLAN[0];
  const isWeekend = planIdx === 5 || planIdx === 6;

  let nextKey = todayPlan.key || null;
  let nextStatus = todayPlan.key ? 'pending' : 'rest';
  let carried = false;

  if (s.lastActiveDate && s.workoutStatus === 'postponed' && s.todayWorkoutKey && !todayPlan.key) {
    nextKey = s.todayWorkoutKey;
    nextStatus = 'pending';
    carried = true;
  }

  s.lastActiveDate = todayStr;
  s.dayMode = isWeekend ? 'weekend' : 'workday';
  s.todayWorkoutKey = nextKey;
  s.workoutStatus = nextStatus;
  s.isCarriedOver = carried;
  s.foodLogs = [];
  s.burnCal = 0;
  s.activityLogs = [];
  s.myNote = '';
  saveState(s, false);
  return s;
}

export function getState() {
  const roleId = getRole() || 'husband';
  if (!cachedState) {
    try {
      const raw = localStorage.getItem(storageKeyFor(roleId));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.profile && parsed.workoutTemplates) {
          cachedState = ensureTodayState(parsed);
          return cachedState;
        }
      }
    } catch (e) {}
    cachedState = createInitialState(roleId);
    saveState(cachedState, false);
  }
  return ensureTodayState(cachedState);
}

export function saveState(nextState, triggerCloud = true) {
  const roleId = getRole() || 'husband';
  cachedState = nextState;
  try {
    localStorage.setItem(storageKeyFor(roleId), JSON.stringify(nextState));
  } catch (e) {
    console.warn('localStorage save failed:', e);
  }
  if (triggerCloud && getRole()) {
    syncToCloud().catch(() => {});
  }
}

export function getTodaySummary() {
  const s = getState();
  let eatenCal = 0, protein = 0, carb = 0, fat = 0;
  (s.foodLogs || []).forEach((item) => {
    eatenCal += Number(item.cal) || 0;
    protein += Number(item.p) || 0;
    carb += Number(item.c) || 0;
    fat += Number(item.f) || 0;
  });

  let targetCal = s.targets.trainingDayCal;
  if (s.dayMode === 'weekend') targetCal = s.targets.weekendCal;
  else if (s.workoutStatus === 'postponed' || s.workoutStatus === 'rest' || !s.todayWorkoutKey) {
    targetCal = s.targets.restDayCal;
  }

  const bmr = s.targets?.bmr || 1650;
  const baseBurn = Math.round(bmr * 1.2); // 基础代谢 + 日常非运动活动（不重复计入专门运动）
  const burnCal = s.burnCal || 0;
  const totalBurn = baseBurn + burnCal;
  const deficit = totalBurn - eatenCal; // 正数=热量缺口(减脂中)，负数=热量盈余
  const remainCal = targetCal + burnCal - eatenCal;
  const proteinGoal = s.targets?.proteinG || 120;
  const carbGoal = s.targets?.carbG || 180;
  const fatGoal = s.targets?.fatG || 55;
  return {
    bmr,
    baseBurn,
    tdee: baseBurn,
    totalBurn,
    deficit,
    targetCal,
    burnCal,
    eatenCal,
    remainCal,
    isOver: remainCal < 0,
    protein,
    carb,
    fat,
    proteinGoal,
    carbGoal,
    fatGoal,
    proteinRemain: Math.max(0, proteinGoal - protein),
    carbRemain: Math.max(0, carbGoal - carb),
    fatRemain: Math.max(0, fatGoal - fat),
    proteinPct: Math.min(100, Math.round((protein / Math.max(1, proteinGoal)) * 100)),
    carbPct: Math.min(100, Math.round((carb / Math.max(1, carbGoal)) * 100)),
    fatPct: Math.min(100, Math.round((fat / Math.max(1, fatGoal)) * 100))
  };
}

export function updateProfile(patch) {
  const s = getState();
  s.profile = { ...s.profile, ...patch };
  s.targets = calculateNutritionTargets(s.profile);
  if (patch.weightKg) {
    const todayStr = getTodayDateStr();
    const list = (s.weightHistory || []).filter((w) => w.date !== todayStr);
    list.push({ date: todayStr, weight: Number(patch.weightKg) });
    s.weightHistory = list.slice(-14);
  }
  saveState(s, true);
  return s;
}

export function addFoodLog(food) {
  const s = getState();
  const entry = {
    id: `log_${Date.now()}`,
    time: food.time || formatNow(),
    mealType: food.mealType || inferMealType(),
    name: food.name || '日常一餐',
    cal: Math.round(Number(food.cal) || 0),
    p: Math.round(Number(food.p) || 0),
    c: Math.round(Number(food.c) || 0),
    f: Math.round(Number(food.f) || 0),
    thumb: food.thumb || ''
  };
  s.foodLogs.unshift(entry);
  // 记录常吃食物频次与最新营养数据，供「记饮食」底部推荐
  if (!Array.isArray(s.frequentFoods)) s.frequentFoods = [];
  const normName = entry.name.trim();
  if (normName && normName !== '识别中...' && normName !== '拍照餐食') {
    const existing = s.frequentFoods.find((x) => x.name === normName);
    if (existing) {
      existing.count = (existing.count || 1) + 1;
      existing.cal = entry.cal;
      existing.p = entry.p;
      existing.c = entry.c;
      existing.f = entry.f;
      existing.lastUsed = Date.now();
      if (entry.thumb) existing.thumb = entry.thumb;
    } else {
      s.frequentFoods.push({
        name: normName,
        cal: entry.cal,
        p: entry.p,
        c: entry.c,
        f: entry.f,
        thumb: entry.thumb || '',
        count: 1,
        lastUsed: Date.now()
      });
    }
    s.frequentFoods.sort((a, b) => (b.count - a.count) || (b.lastUsed - a.lastUsed));
    if (s.frequentFoods.length > 20) s.frequentFoods = s.frequentFoods.slice(0, 20);
  }
  saveState(s, true);
  return s;
}

export function getFrequentFoods() {
  const s = getState();
  return Array.isArray(s.frequentFoods) ? s.frequentFoods : [];
}

export function removeFoodLog(id) {
  const s = getState();
  s.foodLogs = (s.foodLogs || []).filter((x) => x.id !== id);
  saveState(s, true);
  return s;
}

export function addBurnCal(cal, label) {
  const s = getState();
  s.burnCal = (s.burnCal || 0) + Math.round(Number(cal) || 0);
  if (!s.activityLogs) s.activityLogs = [];
  if (label) {
    s.activityLogs.unshift({
      id: `act_${Date.now()}`,
      time: formatNow(),
      label,
      cal: Math.round(Number(cal) || 0)
    });
  }
  saveState(s, true);
  return s;
}

export function removeBurnLog(id) {
  const s = getState();
  const target = (s.activityLogs || []).find((x) => x.id === id);
  if (target) {
    s.burnCal = Math.max(0, (s.burnCal || 0) - (Number(target.cal) || 0));
    s.activityLogs = (s.activityLogs || []).filter((x) => x.id !== id);
    saveState(s, true);
  }
  return s;
}

export function setMyNote(note) {
  const s = getState();
  s.myNote = note;
  saveState(s, true);
  return s;
}

/* ==================== Supabase 实时双人同步 ==================== */

function buildStatusText(s, summary) {
  const latest = s.activityLogs && s.activityLogs[0];
  if (latest) return `${latest.label} · +${latest.cal} kcal`;
  if (s.workoutStatus === 'done') return `已完成训练 · +${summary.burnCal} kcal`;
  if (summary.eatenCal > 0) return `已吃 ${summary.eatenCal} kcal · 蛋白 ${summary.protein}g`;
  return '今天刚打开轻衡';
}

export async function syncToCloud() {
  const roleId = getRole();
  if (!roleId) return false;
  const s = getState();
  const summary = getTodaySummary();
  const payload = {
    room_code: ROOM_CODE,
    member_id: roleId,
    nickname: s.profile?.nickname || ROLES[roleId].label,
    sync_date: getTodayDateStr(),
    eaten_cal: summary.eatenCal,
    burn_cal: summary.burnCal,
    protein: summary.protein,
    target_cal: summary.targetCal,
    status_text: buildStatusText(s, summary),
    note: s.myNote || '',
    updated_at: new Date().toISOString()
  };

  const res = await fetch(`${SUPABASE_URL}/rest/v1/lightfit_daily`, {
    method: 'POST',
    headers: supabaseHeaders({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
    body: JSON.stringify(payload)
  });
  return res.ok;
}

export async function fetchPartnerFromCloud() {
  const roleId = getRole();
  if (!roleId) return null;
  const partnerId = ROLES[roleId]?.partnerId;
  if (!partnerId) return null;

  const url = `${SUPABASE_URL}/rest/v1/lightfit_daily?room_code=eq.${encodeURIComponent(ROOM_CODE)}&member_id=eq.${encodeURIComponent(partnerId)}&select=*`;
  const res = await fetch(url, { headers: supabaseHeaders() });
  if (!res.ok) return cachedPartner;
  const rows = await res.json();
  if (Array.isArray(rows) && rows.length > 0) {
    const row = rows[0];
    const isToday = row.sync_date === getTodayDateStr();
    const d = row.updated_at ? new Date(row.updated_at) : null;
    const syncTime = d ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '';
    cachedPartner = {
      name: row.nickname || ROLES[partnerId].label,
      isToday,
      syncDate: row.sync_date,
      syncTime,
      eatenCal: isToday ? (row.eaten_cal || 0) : 0,
      burnCal: isToday ? (row.burn_cal || 0) : 0,
      protein: isToday ? (row.protein || 0) : 0,
      targetCal: row.target_cal || 1800,
      statusText: isToday ? (row.status_text || '今日暂无动态') : '今日还没打卡',
      note: isToday ? (row.note || '') : ''
    };
    return cachedPartner;
  }
  return null;
}

export function getCachedPartner() {
  return cachedPartner;
}

export async function getDeepSeekKey() {
  const local = localStorage.getItem(API_KEY_CACHE);
  if (local && local.startsWith('sk-')) return local;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/lightfit_config?key=eq.deepseek_api_key&select=value`,
      { headers: supabaseHeaders() }
    );
    if (res.ok) {
      const rows = await res.json();
      if (rows?.[0]?.value) {
        localStorage.setItem(API_KEY_CACHE, rows[0].value);
        return rows[0].value;
      }
    }
  } catch (e) {}
  return '';
}

export function saveDeepSeekKeyLocal(key) {
  if (key) localStorage.setItem(API_KEY_CACHE, key.trim());
}
