/**
 * 轻衡 LightFit 完整静态数据库：
 * - 5 套每日自动循环风景背景
 * - 32 个独立健身动作（配本地 64 张真人实拍双帧演示图）
 * - 32 套早中晚加餐接地气饮食参考
 * - 游泳与 25+ 项自定义运动 MET 热量估算
 */

export const THEMES = [
  { id: 'morning', name: '晨光暖杏', swatch: 'linear-gradient(135deg, #FDE68A, #FDBA74)' },
  { id: 'amber', name: '暮色琥珀', swatch: 'linear-gradient(135deg, #FDBA74, #FB7185)' },
  { id: 'sage', name: '薄雾松林', swatch: 'linear-gradient(135deg, #A7F3D0, #6EE7B7)' },
  { id: 'night', name: '暗夜星辰', swatch: 'linear-gradient(135deg, #292524, #0C0A09)' }
];

export function getCurrentBg(bgIndex = -1) {
  if (typeof bgIndex === 'number' && bgIndex >= 0 && bgIndex < THEMES.length) {
    return THEMES[bgIndex];
  }
  const h = new Date().getHours();
  if (h >= 22 || h < 6) return THEMES[3]; // 深夜自动护眼暗色（ISHO 助眠感）
  if (h >= 17) return THEMES[1];          // 傍晚暖琥珀
  return THEMES[0];                       // 白天晨光暖杏
}

export const SPLIT_MODES = {
  ppl_cardio: {
    id: 'ppl_cardio',
    name: '三分化 + 有氧',
    desc: '推（胸肩三头）/ 拉（背二头）/ 腿 / 有氧，每周 4 练，加班随时顺延。'
  },
  upper_lower: {
    id: 'upper_lower',
    name: '上下肢四分化',
    desc: '上肢 A / 下肢 A / 上肢 B / 下肢 B，每部位每周刺激 2 次。'
  },
  full_body: {
    id: 'full_body',
    name: '全身三分化',
    desc: '每周 3 次全身复合训练 + 1 次有氧，时间最灵活。'
  }
};

export const BODY_PARTS = ['全部', '胸', '背', '肩', '手臂', '臀腿', '核心', '有氧'];

const RAW_EXERCISES = [
  // 胸 (5)
  { id: 'bench_press', name: '杠铃平板卧推', part: '胸', stage: '复合主打', stageClass: 'stage-compound', muscle: '胸大肌中部 · 前束、三头', defaultWeight: 40, defaultReps: 10, defaultSets: 4, altIds: ['machine_chest_press', 'incline_db_press'], tips: ['双脚踩实，肩胛骨微收下沉贴紧卧推凳', '控制 2 秒下放至胸口中下部，手肘约 45°~60°', '呼气垂直向上推起，顶峰感受胸肌挤压'], avoid: '切忌手肘外展 90° 伤肩，不要臀部离凳借力。' },
  { id: 'incline_db_press', name: '哑铃上斜卧推', part: '胸', stage: '复合主打', stageClass: 'stage-compound', muscle: '胸大肌上束 · 饱满上胸', defaultWeight: 15, defaultReps: 10, defaultSets: 3, altIds: ['bench_press', 'machine_chest_press'], tips: ['凳面调至 30°~45°', '哑铃沿上胸弧线推起，顶峰不碰撞', '下放至哑铃接近上胸两侧充分拉伸'], avoid: '手腕保持中立不要后折，核心收紧不反弓腰。' },
  { id: 'machine_chest_press', name: '固定坐姿推胸器', part: '胸', stage: '复合主打', stageClass: 'stage-compound', muscle: '胸大肌 · 轨迹稳定', defaultWeight: 35, defaultReps: 12, defaultSets: 3, altIds: ['bench_press', 'incline_db_press'], tips: ['座椅调至把手对准胸口中下部', '沉肩挺胸向前推出，手肘不完全锁死', '慢速还原感受胸肌张力'], avoid: '不要含胸耸肩用肩膀前束代偿。' },
  { id: 'butterfly_fly', name: '蝴蝶机夹胸', part: '胸', stage: '孤立塑形', stageClass: 'stage-iso', muscle: '胸大肌中缝 · 孤立挤压', defaultWeight: 30, defaultReps: 12, defaultSets: 3, altIds: ['cable_crossover', 'machine_chest_press'], tips: ['挺胸沉肩，双臂微屈固定如抱大树', '向胸前合拢停顿 1 秒挤压胸肌', '控制离心缓慢打开'], avoid: '重量适中追求泵感，不要耸肩硬夹。' },
  { id: 'cable_crossover', name: '龙门架绳索夹胸', part: '胸', stage: '孤立塑形', stageClass: 'stage-iso', muscle: '胸大肌下缘与中缝', defaultWeight: 12.5, defaultReps: 15, defaultSets: 3, altIds: ['butterfly_fly', 'incline_db_press'], tips: ['弓箭步站稳，躯干微前倾', '双臂微屈向斜下方弧线夹拢', '顶峰挤压 1 秒后缓慢回放'], avoid: '避免大臂过度后拉导致肩前侧拉伤。' },

  // 肩 (4)
  { id: 'lateral_raise', name: '哑铃侧平举', part: '肩', stage: '孤立塑形', stageClass: 'stage-iso', muscle: '三角肌中束 · 改善圆肩', defaultWeight: 7.5, defaultReps: 15, defaultSets: 3, altIds: ['db_shoulder_press', 'face_pull'], tips: ['躯干微前倾 10°，手肘微屈固定角度', '向身体斜前方 30° 抬至与肩同高', '缓慢下放保持肩部持续紧张'], avoid: '重量宁轻勿重，严禁甩腰借力或耸肩。' },
  { id: 'db_shoulder_press', name: '坐姿哑铃推举', part: '肩', stage: '复合主打', stageClass: 'stage-compound', muscle: '三角肌前束、中束', defaultWeight: 12.5, defaultReps: 10, defaultSets: 3, altIds: ['lateral_raise', 'face_pull'], tips: ['背部贴紧靠背，核心收紧不反弓', '大臂略微前收约 30° 向上推起', '下放至哑铃与耳垂齐平'], avoid: '顶峰不要锁死肘关节，不要仰头借力。' },
  { id: 'face_pull', name: '龙门架绳索面拉', part: '肩', stage: '孤立塑形', stageClass: 'stage-iso', muscle: '三角肌后束 · 护肩动作', defaultWeight: 15, defaultReps: 15, defaultSets: 3, altIds: ['reverse_fly', 'lateral_raise'], tips: ['滑轮调至额头高度，双手对握绳索', '向眉心方向拉并同时外旋双肩', '顶峰夹紧后束停顿 1 秒'], avoid: '轻重量高次数，不要后仰用体重拽。' },
  { id: 'reverse_fly', name: '俯身/坐姿反向飞鸟', part: '肩', stage: '孤立塑形', stageClass: 'stage-iso', muscle: '三角肌后束 · 改善驼背', defaultWeight: 5, defaultReps: 15, defaultSets: 3, altIds: ['face_pull', 'lateral_raise'], tips: ['俯身稳定躯干，双臂微屈', '用手肘带动向两侧打开至与背齐平', '缓慢控制下放'], avoid: '不要用斜方肌耸肩代偿。' },

  // 三头 (3)
  { id: 'rope_pushdown', name: '龙门架绳索下压', part: '手臂', stage: '孤立塑形', stageClass: 'stage-iso', muscle: '肱三头肌 · 紧致大臂后侧', defaultWeight: 20, defaultReps: 12, defaultSets: 3, altIds: ['triceps_pushdown', 'overhead_ext'], tips: ['大臂紧贴身体两侧固定不动', '呼气向下压直并向两侧微微掰开绳索', '吸气控制还原至小臂略高于水平'], avoid: '不要身体前扑靠体重往下压。' },
  { id: 'triceps_pushdown', name: '直杆三头下压', part: '手臂', stage: '孤立塑形', stageClass: 'stage-iso', muscle: '肱三头肌外侧头', defaultWeight: 22.5, defaultReps: 12, defaultSets: 3, altIds: ['rope_pushdown', 'overhead_ext'], tips: ['手肘锁定在体侧，只动小臂', '下压至接近伸直感受三头收缩', '控制速度慢速还原'], avoid: '不要耸肩或手肘前后乱晃。' },
  { id: 'overhead_ext', name: '哑铃颈后臂屈伸', part: '手臂', stage: '孤立塑形', stageClass: 'stage-iso', muscle: '肱三头肌长头 · 充分拉伸', defaultWeight: 12.5, defaultReps: 12, defaultSets: 3, altIds: ['rope_pushdown', 'triceps_pushdown'], tips: ['双手托住哑铃片一端举过头顶', '大臂尽量贴近耳侧固定不动', '小臂向后下放拉伸，呼气向上推直'], avoid: '手肘不要过度向外撇，保护肘关节。' },

  // 背 (5)
  { id: 'lat_pulldown', name: '宽握高位下拉', part: '背', stage: '复合主打', stageClass: 'stage-compound', muscle: '背阔肌 · 倒三角宽度', defaultWeight: 40, defaultReps: 10, defaultSets: 4, altIds: ['pullups', 'seated_cable_row'], tips: ['握距略宽于肩，挺胸微微后仰 10°', '先沉肩再用手肘带动下拉至锁骨处', '有控制地回放充分拉长背阔肌'], avoid: '切忌耸肩用手臂硬拽，手只是挂钩。' },
  { id: 'seated_cable_row', name: '坐姿绳索划船', part: '背', stage: '复合主打', stageClass: 'stage-compound', muscle: '中背部、菱形肌 · 背部厚度', defaultWeight: 35, defaultReps: 12, defaultSets: 3, altIds: ['one_arm_db_row', 'barbell_row'], tips: ['双脚蹬稳，脊柱保持中立不弓背', '向肚脐方向拉动手柄，顶峰夹紧肩胛骨', '慢速前送感受中背拉伸'], avoid: '不要大幅度前后晃腰借力。' },
  { id: 'one_arm_db_row', name: '哑铃单臂划船', part: '背', stage: '复合主打', stageClass: 'stage-compound', muscle: '单侧背阔肌 · 纠正不平衡', defaultWeight: 15, defaultReps: 12, defaultSets: 3, altIds: ['seated_cable_row', 'barbell_row'], tips: ['一手一膝支撑平凳，背部平直', '哑铃沿弧线拉向髋部口袋方向', '顶峰停顿挤压背阔肌下缘'], avoid: '核心稳住不要转体借力。' },
  { id: 'barbell_row', name: '俯身杠铃划船', part: '背', stage: '复合主打', stageClass: 'stage-compound', muscle: '整个背部与核心稳定', defaultWeight: 40, defaultReps: 10, defaultSets: 3, altIds: ['seated_cable_row', 'one_arm_db_row'], tips: ['屈髋俯身约 45°，腰背挺直绷紧', '杠铃贴近大腿拉向小腹位置', '顶峰夹背 1 秒后缓慢下放'], avoid: '严禁圆背，腰部不适时改做坐姿划船。' },
  { id: 'pullups', name: '引体向上（可辅助）', part: '背', stage: '复合主打', stageClass: 'stage-compound', muscle: '背阔肌、大圆肌', defaultWeight: 0, defaultReps: 8, defaultSets: 3, altIds: ['lat_pulldown', 'seated_cable_row'], tips: ['略宽于肩正握，先沉肩启动', '胸口主动向单杠靠拢', '拉不起来可用辅助引体机或弹力带'], avoid: '不要疯狂蹬腿甩身体借力。' },

  // 二头 (3)
  { id: 'db_curl', name: '哑铃交替弯举', part: '手臂', stage: '孤立塑形', stageClass: 'stage-iso', muscle: '肱二头肌 · 饱满手臂线条', defaultWeight: 10, defaultReps: 12, defaultSets: 3, altIds: ['barbell_curl', 'hammer_curl'], tips: ['大臂贴紧体侧，掌心向上缓慢弯举', '顶峰挤压二头肌 1 秒，下放控制 2 秒', '左右交替保持节奏稳定'], avoid: '不要晃动腰背甩哑铃。' },
  { id: 'barbell_curl', name: '杠铃二头弯举', part: '手臂', stage: '孤立塑形', stageClass: 'stage-iso', muscle: '肱二头肌整体围度', defaultWeight: 20, defaultReps: 10, defaultSets: 3, altIds: ['db_curl', 'hammer_curl'], tips: ['与肩同宽反握杠铃，挺胸核心收紧', '肘部固定在体侧向上弯举', '缓慢下放至接近伸直'], avoid: '避免手肘过度前移或后仰借力。' },
  { id: 'hammer_curl', name: '哑铃锤式弯举', part: '手臂', stage: '孤立塑形', stageClass: 'stage-iso', muscle: '肱肌、肱桡肌 · 立体感', defaultWeight: 10, defaultReps: 12, defaultSets: 3, altIds: ['db_curl', 'barbell_curl'], tips: ['双手对握（掌心相对），大臂固定', '向上弯举至前臂接近垂直', '缓慢下放控制离心'], avoid: '不要甩臂，手腕保持中立。' },

  // 臀腿 (6)
  { id: 'barbell_squat', name: '杠铃深蹲', part: '臀腿', stage: '复合主打', stageClass: 'stage-compound', muscle: '股四头肌、臀大肌', defaultWeight: 60, defaultReps: 8, defaultSets: 4, altIds: ['leg_press', 'bulgarian_squat'], tips: ['双脚与肩同宽略外八，核心吸气绷紧', '屈髋屈膝下蹲至大腿与地面平行', '膝盖与脚尖同向，全脚掌发力站起'], avoid: '切忌膝盖内扣或底部圆背。' },
  { id: 'rdl', name: '罗马尼亚硬拉（RDL）', part: '臀腿', stage: '复合主打', stageClass: 'stage-compound', muscle: '腘绳肌、臀大肌 · 后侧链', defaultWeight: 50, defaultReps: 10, defaultSets: 3, altIds: ['lying_leg_curl', 'barbell_squat'], tips: ['膝盖微屈固定，屈髋把臀部向后推', '杠铃贴近腿前侧下放至小腿中上段', '感受大腿后侧拉伸后夹臀站直'], avoid: '全程挺直腰背，不要用下腰代偿。' },
  { id: 'leg_press', name: '倒蹬机腿举', part: '臀腿', stage: '复合主打', stageClass: 'stage-compound', muscle: '股四头肌、臀大肌 · 护腰', defaultWeight: 80, defaultReps: 12, defaultSets: 3, altIds: ['barbell_squat', 'leg_extension'], tips: ['腰臀紧紧贴实靠背不离垫', '缓慢下放至膝盖约 90° 后蹬起', '顶部保留微屈不要完全锁死膝盖'], avoid: '严禁顶部膝关节反弓锁死！' },
  { id: 'leg_extension', name: '坐姿腿屈伸', part: '臀腿', stage: '孤立塑形', stageClass: 'stage-iso', muscle: '股四头肌 · 雕刻大腿前侧', defaultWeight: 35, defaultReps: 12, defaultSets: 3, altIds: ['leg_press', 'bulgarian_squat'], tips: ['靠背调好使膝关节对准器械轴心', '呼气踢直双腿，顶峰停顿 1 秒挤压', '控制速度缓慢下放'], avoid: '不要靠惯性猛踢伤膝盖。' },
  { id: 'lying_leg_curl', name: '俯卧腿弯举', part: '臀腿', stage: '孤立塑形', stageClass: 'stage-iso', muscle: '腘绳肌 · 平衡肌力护膝', defaultWeight: 30, defaultReps: 12, defaultSets: 3, altIds: ['rdl', 'bulgarian_squat'], tips: ['骨盆贴紧垫面不要翘臀', '勾起脚尖发力向臀部方向弯举', '顶峰挤压后缓慢还原'], avoid: '避免腰部代偿拱起。' },
  { id: 'bulgarian_squat', name: '哑铃分腿蹲', part: '臀腿', stage: '复合主打', stageClass: 'stage-compound', muscle: '臀大肌、股四头肌', defaultWeight: 10, defaultReps: 10, defaultSets: 3, altIds: ['barbell_squat', 'leg_press'], tips: ['前后步距适中，重心放在前腿全脚掌', '垂直向下蹲至前大腿接近水平', '前腿臀腿发力蹬起'], avoid: '前膝不要大幅内扣，稳住核心。' },

  // 核心 (3)
  { id: 'hanging_leg_raise', name: '悬垂举腿', part: '核心', stage: '核心收尾', stageClass: 'stage-cardio', muscle: '下腹部、腹直肌', defaultWeight: 0, defaultReps: 12, defaultSets: 3, altIds: ['crunch', 'plank'], tips: ['双臂稳住身体不前后荡秋千', '呼气卷起骨盆带动双腿/屈膝上抬', '缓慢控制下放'], avoid: '不要靠惯性甩腿。' },
  { id: 'crunch', name: '卷腹', part: '核心', stage: '核心收尾', stageClass: 'stage-cardio', muscle: '腹直肌上束', defaultWeight: 0, defaultReps: 15, defaultSets: 3, altIds: ['plank', 'hanging_leg_raise'], tips: ['下背部始终贴紧垫面', '呼气肩胛骨离地卷起腹部即可', '下放时头颈保持放松'], avoid: '不要双手抱头死拽脖子。' },
  { id: 'plank', name: '平板支撑（秒）', part: '核心', stage: '核心收尾', stageClass: 'stage-cardio', muscle: '腹横肌、深层核心稳定', defaultWeight: 0, defaultReps: 60, defaultSets: 3, altIds: ['crunch', 'hanging_leg_raise'], tips: ['手肘在肩正下方，头肩臀踝成一直线', '收紧腹部与臀部，保持均匀呼吸', '每组坚持 45~60 秒'], avoid: '切忌塌腰或过度撅臀。' },

  // 有氧 (3)
  { id: 'treadmill_walk', name: '跑步机爬坡快走（分）', part: '有氧', stage: '有氧燃脂', stageClass: 'stage-cardio', muscle: '心肺耐力 · 黄金燃脂心率', defaultWeight: 0, defaultReps: 35, defaultSets: 1, altIds: ['elliptical', 'stationary_bike'], tips: ['坡度 6~10、速度 4.2~4.8，持续 30~35 分钟', '微微喘气但能完整说话为最佳燃脂区', '自然摆臂不死抓扶手'], avoid: '护膝低冲击，不用强求高速冲刺。' },
  { id: 'elliptical', name: '椭圆机有氧（分）', part: '有氧', stage: '有氧燃脂', stageClass: 'stage-cardio', muscle: '全身低冲击心肺燃脂', defaultWeight: 0, defaultReps: 35, defaultSets: 1, altIds: ['treadmill_walk', 'stationary_bike'], tips: ['阻力调至中等，手脚协调用力', '脚掌贴实踏板减少膝盖压力', '保持心率 125~140 区间'], avoid: '避免阻力过轻空踩。' },
  { id: 'stationary_bike', name: '动感单车骑行（分）', part: '有氧', stage: '有氧燃脂', stageClass: 'stage-cardio', muscle: '下肢耐力 · 高效燃脂', defaultWeight: 0, defaultReps: 30, defaultSets: 1, altIds: ['treadmill_walk', 'elliptical'], tips: ['座椅调至与髋同高，踩到底膝盖微屈', '核心收紧不要大幅左右晃动', '间歇变速或稳定巡航均可'], avoid: '膝盖不要外翻或内扣。' }
];

export const EXERCISE_LIBRARY = RAW_EXERCISES.map((ex) => ({
  ...ex,
  img0: `./assets/exercises/${ex.id}_0.jpg`,
  img1: `./assets/exercises/${ex.id}_1.jpg`
}));

export const EXERCISE_MAP = Object.fromEntries(EXERCISE_LIBRARY.map((ex) => [ex.id, ex]));

export function buildWorkoutItem(id) {
  const base = EXERCISE_MAP[id] || EXERCISE_LIBRARY[0];
  const sets = Array.from({ length: base.defaultSets }, () => ({
    weight: base.defaultWeight,
    reps: base.defaultReps,
    done: false
  }));
  return {
    exId: base.id,
    lastStr: base.defaultWeight > 0 ? `${base.defaultWeight}kg×${base.defaultReps}` : `自重×${base.defaultReps}`,
    sets
  };
}

export function getDefaultWorkoutTemplates() {
  return {
    push: {
      key: 'push',
      title: '推日 · 胸 + 肩 + 三头',
      estMin: 55,
      estCal: 340,
      items: [
        buildWorkoutItem('bench_press'),
        buildWorkoutItem('incline_db_press'),
        buildWorkoutItem('butterfly_fly'),
        buildWorkoutItem('lateral_raise'),
        buildWorkoutItem('rope_pushdown')
      ]
    },
    pull: {
      key: 'pull',
      title: '拉日 · 背 + 二头 + 后束',
      estMin: 55,
      estCal: 330,
      items: [
        buildWorkoutItem('lat_pulldown'),
        buildWorkoutItem('seated_cable_row'),
        buildWorkoutItem('one_arm_db_row'),
        buildWorkoutItem('face_pull'),
        buildWorkoutItem('db_curl')
      ]
    },
    legs: {
      key: 'legs',
      title: '腿日 · 臀腿 + 核心',
      estMin: 60,
      estCal: 390,
      items: [
        buildWorkoutItem('barbell_squat'),
        buildWorkoutItem('rdl'),
        buildWorkoutItem('leg_extension'),
        buildWorkoutItem('lying_leg_curl'),
        buildWorkoutItem('hanging_leg_raise')
      ]
    },
    cardio: {
      key: 'cardio',
      title: '有氧日 · 心肺 + 核心',
      estMin: 45,
      estCal: 320,
      items: [
        buildWorkoutItem('treadmill_walk'),
        buildWorkoutItem('plank')
      ]
    }
  };
}

export const DEFAULT_WEEK_PLAN = [
  { dow: '一', type: '休', key: null, full: '主动恢复 · 休息日', isRest: true },
  { dow: '二', type: '推', key: 'push', full: '推日 · 胸 + 肩 + 三头', isRest: false },
  { dow: '三', type: '休', key: null, full: '休息日（弹性缓冲）', isRest: true },
  { dow: '四', type: '拉', key: 'pull', full: '拉日 · 背 + 二头 + 后束', isRest: false },
  { dow: '五', type: '休', key: null, full: '休息日（弹性缓冲）', isRest: true },
  { dow: '六', type: '腿', key: 'legs', full: '腿日 · 臀腿 + 核心', isRest: false },
  { dow: '日', type: '有氧', key: 'cardio', full: '有氧日 · 心肺 + 核心', isRest: false }
];

export const RECOMMENDED_MEALS = {
  breakfast: [
    { name: '无糖豆浆 + 水煮蛋 2 颗 + 全麦吐司 2 片', scene: '便利店/食堂', cal: 430, p: 26, c: 48, f: 14 },
    { name: '鲜肉包 1 个 + 茶叶蛋 2 颗 + 无糖美式', scene: '包子铺', cal: 420, p: 23, c: 46, f: 15 },
    { name: '燕麦牛奶粥 1 碗 + 煎蛋 1 个 + 蓝莓', scene: '快手早餐', cal: 410, p: 22, c: 52, f: 12 },
    { name: '双蛋鸡肉三明治 + 无糖豆浆', scene: '便利店', cal: 450, p: 28, c: 45, f: 16 },
    { name: '玉米 1 根 + 煮蛋 2 颗 + 纯牛奶 1 盒', scene: '极简控卡', cal: 390, p: 24, c: 44, f: 12 },
    { name: '杂粮煎饼（少酱无薄脆）+ 鸡蛋 + 豆浆', scene: '街边早餐', cal: 440, p: 21, c: 58, f: 13 },
    { name: '全麦贝果半个 + 煎鸡胸 + 无糖拿铁', scene: '咖啡轻食', cal: 435, p: 32, c: 46, f: 12 },
    { name: '紫薯 1 个 + 希腊酸奶 1 杯 + 核桃 2 颗', scene: '减脂友好', cal: 380, p: 18, c: 48, f: 11 }
  ],
  lunch: [
    { name: '1 拳米饭 + 卤牛肉/去皮鸡腿 + 2 拳青菜', scene: '食堂打菜', cal: 560, p: 42, c: 60, f: 15 },
    { name: '番茄骨汤麻辣烫（牛肉卷+豆腐+蔬菜+半份粉）', scene: '麻辣烫', cal: 550, p: 38, c: 54, f: 18 },
    { name: '黑椒鸡胸杂粮饭（半酱）+ 温泉蛋', scene: '外卖轻食', cal: 530, p: 45, c: 52, f: 14 },
    { name: '清汤牛肉面（吃 2/3）+ 卤牛肉/卤蛋', scene: '面馆点法', cal: 590, p: 35, c: 72, f: 16 },
    { name: '白切鸡去皮 + 杂粮饭 1 拳 + 白灼菜心', scene: '粤式快餐', cal: 540, p: 44, c: 56, f: 13 },
    { name: '照烧鸡腿饭（去皮少汁）+ 西兰花', scene: '日料快餐', cal: 580, p: 39, c: 66, f: 16 },
    { name: '赛百味 6 寸烤鸡全麦（少酱多菜）', scene: '轻食连锁', cal: 460, p: 32, c: 52, f: 11 },
    { name: '隆江猪脚饭（纯瘦肉+卤蛋+青菜+半碗饭）', scene: '打工人外食', cal: 610, p: 36, c: 58, f: 24 }
  ],
  dinner: [
    { name: '半拳杂粮饭 + 清蒸鱼/虾仁滑蛋 + 西兰花', scene: '外卖/快餐', cal: 470, p: 40, c: 40, f: 14 },
    { name: '番茄肥牛豆腐锅（瘦牛肉+嫩豆腐+娃娃菜）', scene: '快手晚餐', cal: 460, p: 38, c: 30, f: 17 },
    { name: '烤鸡腿去皮 + 金枪鱼饭团 + 油醋沙拉', scene: '便利店', cal: 490, p: 39, c: 46, f: 15 },
    { name: '即食鸡胸 + 凉拌黄瓜 + 紫菜蛋花汤', scene: '聚餐后轻补救', cal: 290, p: 36, c: 12, f: 8 },
    { name: '鲜虾冬瓜汤 + 玉米半根 + 凉拌木耳', scene: '清淡掉秤', cal: 360, p: 32, c: 36, f: 8 },
    { name: '煎巴沙鱼柳 150g + 蒸南瓜 + 清炒油麦菜', scene: '居家快手', cal: 420, p: 35, c: 38, f: 12 },
    { name: '潮汕牛肉火锅（吊龙/匙仁+生菜+萝卜）', scene: '聚餐优选', cal: 520, p: 46, c: 22, f: 24 },
    { name: '煎鸡胸荞麦面（少油拌汁）+ 小番茄', scene: '练后晚餐', cal: 480, p: 41, c: 54, f: 10 }
  ],
  snack: [
    { name: '无糖希腊酸奶 1 小杯 + 圣女果', scene: '夜间防饿', cal: 110, p: 10, c: 11, f: 2 },
    { name: '无糖豆浆 1 盒 + 水煮蛋 1 颗', scene: '暖胃补蛋白', cal: 135, p: 14, c: 5, f: 6 },
    { name: '便利店即食鸡胸肉 1 袋', scene: '极速补蛋白', cal: 135, p: 28, c: 2, f: 2 },
    { name: '乳清蛋白粉 1 勺（水冲）', scene: '练后补充', cal: 120, p: 24, c: 3, f: 1 },
    { name: '无糖冰拿铁', scene: '下午提神', cal: 110, p: 6, c: 9, f: 5 },
    { name: '香蕉 1 根（练前充能）', scene: '练前加餐', cal: 105, p: 1, c: 27, f: 0 },
    { name: '卤蛋 1 颗 + 魔芋爽 2 小包', scene: '解馋低卡', cal: 100, p: 8, c: 5, f: 5 },
    { name: '低糖蛋白棒 1 根', scene: '加班应急', cal: 180, p: 18, c: 16, f: 5 }
  ]
};

export const QUICK_FAVORITES = [
  { name: '无糖冰拿铁', cal: 110, p: 6, c: 9, f: 5 },
  { name: '乳清蛋白粉 1 勺', cal: 120, p: 24, c: 3, f: 1 },
  { name: '即食鸡胸肉', cal: 135, p: 28, c: 2, f: 2 },
  { name: '水煮蛋 / 卤蛋', cal: 78, p: 7, c: 1, f: 5 }
];

export const EXTRA_WORKOUTS = [
  { name: '慢跑 30 分钟', cal: 240 },
  { name: '爬坡快走 25 分钟', cal: 180 },
  { name: '骑行 30 分钟', cal: 260 },
  { name: '居家拉伸 15 分钟', cal: 55 }
];

export const SWIM_STROKES = [
  { id: 'breast', name: '蛙泳', met: 6.0, speedMPerMin: 32 },
  { id: 'free', name: '自由泳', met: 8.3, speedMPerMin: 44 },
  { id: 'back', name: '仰泳', met: 5.5, speedMPerMin: 30 },
  { id: 'fly', name: '蝶泳', met: 11.0, speedMPerMin: 42 },
  { id: 'easy', name: '轻松慢游', met: 4.8, speedMPerMin: 25 }
];

export function calcSwimKcal(strokeId, mode, value, weightKg = 65) {
  const stroke = SWIM_STROKES.find((s) => s.id === strokeId) || SWIM_STROKES[0];
  const v = Math.max(0, Number(value) || 0);
  if (!v) return 0;
  const minutes = mode === 'distance' ? v / stroke.speedMPerMin : v;
  return Math.round((stroke.met * weightKg * minutes) / 60 * 1.05);
}

const SPORT_MET_DICT = [
  ['跳绳', 11.0], ['hiit', 9.5], ['拳击', 9.0], ['波比', 9.0],
  ['跑步', 8.5], ['慢跑', 7.5], ['快跑', 10.0], ['游泳', 7.0],
  ['羽毛球', 6.5], ['篮球', 7.5], ['足球', 7.8], ['网球', 7.0], ['乒乓', 4.5],
  ['爬山', 7.0], ['登山', 7.5], ['爬楼', 8.0], ['骑行', 6.8], ['单车', 7.5],
  ['椭圆机', 6.0], ['划船', 7.0], ['快走', 4.8], ['散步', 3.2], ['走路', 3.5],
  ['撸铁', 5.5], ['力量', 5.5], ['瑜伽', 3.0], ['普拉提', 3.8], ['拉伸', 2.5],
  ['帕梅拉', 7.5], ['尊巴', 6.8], ['跳舞', 5.8], ['滑雪', 7.0], ['滑冰', 6.5]
];

export function estimateSportKcal(name, minutes, weightKg = 68) {
  const m = Math.max(1, Number(minutes) || 0);
  const lower = String(name || '').toLowerCase();
  let met = 5.5;
  for (const [kw, val] of SPORT_MET_DICT) {
    if (lower.includes(kw)) {
      met = val;
      break;
    }
  }
  return Math.round((met * weightKg * m) / 60 * 1.05);
}
