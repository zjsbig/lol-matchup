/* 对位分析引擎：结合精选对位笔记、英雄原型矩阵与三阶段成长曲线给出结论 */
(function () {
  const K = window.LOL_KNOWLEDGE;
  const D = window.LOL_DATA;
  const CLASS_ORDER = ['juggernaut', 'skirmisher', 'tank', 'assassin', 'burst', 'battle', 'poke', 'marksman', 'enchanter', 'vanguard', 'catcher', 'magesup'];

  const CHAMP_MAP = {};
  D.champions.forEach(c => { CHAMP_MAP[c.id] = c; });

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  /* 原型克制基础值（对线期视角） */
  function muBase(a, b) {
    if (a === b) return 0;
    const direct = K.muPairs[a + '>' + b];
    if (direct != null) return direct;
    const rev = K.muPairs[b + '>' + a];
    return rev != null ? -rev : 0;
  }

  function isRanged(c) { return c.range > 300; }

  /* 远程/近战在三个阶段的小修正 */
  function rangeMod(A, B) {
    const rA = isRanged(A), rB = isRanged(B);
    if (rA && !rB) return [0.4, 0, -0.2];
    if (!rA && rB) return [-0.4, 0, 0.2];
    return [0, 0, 0];
  }

  /* 查找精选对位：返回 A 视角的数据 */
  function curatedFor(A, B) {
    const m1 = K.matchups[A.id + '|' + B.id];
    if (m1) return { s: m1.s, why: m1.why, mine: m1.a || [], theirs: m1.b || [], key: true };
    const m2 = K.matchups[B.id + '|' + A.id];
    if (m2) return { s: -m2.s, why: m2.why, mine: m2.b || [], theirs: m2.a || [], key: true };
    return null;
  }

  /* 自动推断分路：优先取两者共有的分路（按 A 的分路优先级） */
  function detectLane(A, B) {
    const common = A.lanes.filter(l => B.lanes.includes(l));
    return { lane: common[0] || A.lanes[0], shared: common.length > 0 };
  }

  function phaseLabel(s) {
    if (s >= 2.0) return { t: '大优', k: 'great' };
    if (s >= 1.1) return { t: '优势', k: 'adv' };
    if (s >= 0.35) return { t: '小优', k: 'slight' };
    if (s > -0.35) return { t: '均势', k: 'even' };
    if (s > -1.1) return { t: '小劣', k: 'slight-bad' };
    if (s > -2.0) return { t: '劣势', k: 'bad' };
    return { t: '大劣', k: 'great-bad' };
  }

  function verdictOf(overall) {
    if (overall >= 2.2) return { t: '大优对位', sub: '压制到底，别给对手喘息机会', k: 'great', en: 'HARD WIN' };
    if (overall >= 1.2) return { t: '优势对位', sub: '主动出击，把优势换成资源', k: 'adv', en: 'WIN LANE' };
    if (overall >= 0.45) return { t: '小优对位', sub: '细节做到位就能滚起雪球', k: 'slight', en: 'SLIGHT EDGE' };
    if (overall > -0.45) return { t: '均势对位', sub: '五五开，看操作与兵线处理', k: 'even', en: 'EVEN MATCHUP' };
    if (overall > -1.2) return { t: '小劣对位', sub: '稳住发育，等机会反打', k: 'slight-bad', en: 'SLIGHT DOWN' };
    if (overall > -2.2) return { t: '劣势对位', sub: '避战控线，呼叫打野帮忙', k: 'bad', en: 'TOUGH LANE' };
    return { t: '大劣对位', sub: '苟住等级，别送就是贡献', k: 'great-bad', en: 'NIGHTMARE' };
  }

  function rangeSentence(A, B) {
    const rA = isRanged(A), rB = isRanged(B);
    if (rA && !rB) return `${A.name} 手更长，可以用射程和远程技能消耗 ${B.name} 补刀，但要防他 2-3 级贴身一波。`;
    if (!rA && rB) return `${B.name} 手更长，会一直消耗你；别在残血时贪兵，找机会用位移贴身打一套再撤。`;
    if (A.cls === 'poke' || A.cls === 'burst' || A.cls === 'battle' || A.cls === 'magesup') return `双方都是远程，拼的是技能命中率与走位，别站在小兵堆里被连带消耗。`;
    return `双方都是近战，重点看谁先抢到 2 级、谁的换血连招更完整。`;
  }

  function earlyText(A, B, score) {
    const r = rangeSentence(A, B);
    if (score >= 1.6) return `${r} 这是你的强势期：抢到 2 级就压上去换血，控住兵线逼 ${B.name} 漏刀；只要不越塔硬拼，6 级前就能拉开血量或补刀差。`;
    if (score >= 0.45) return `${r} 前期你小占上风：补刀间隙积极消耗，抢 2 级打一波；但别压线过深，留好逃生技能防对面打野。`;
    if (score > -0.45) return `${r} 前期基本均势：重心放在补刀与兵线，把线控在己方塔前；谁先交掉关键技能，谁就会被对方抓机会。`;
    if (score > -1.6) return `${r} 前期稍处下风：以稳线吃兵为主，血量过半就回城，别为了一波兵交闪现；等 3/6 级技能齐全再找反打机会。`;
    return `${r} 前期会被明显压制：多兰盾或抗性装出门，站在兵线后只吃经验，呼叫打野反蹲；别和 ${B.name} 硬换血，活着发育就是赢。`;
  }

  function midText(A, B, score) {
    const meC = K.classes[A.cls], foeC = K.classes[B.cls];
    if (score >= 1.1) return `6-11 级是你的发力期：${A.name} 的${meC.strength}在小规模作战里更吃香。推完线就找打野联动控龙/先锋，或去边路收塔皮，把对线优势换成团队资源。`;
    if (score >= 0.35) return `6-11 级你略微主动：${A.name} 在 6 级大招这一波更强一些，可以尝试逼闪甚至单杀；但记得在河道和三角草补视野，别被反蹲。`;
    if (score > -0.35) return `6-11 级双方互有机会：谁先做出第一件成装谁掌握主动权。盯紧 6 级大招第一波、第一条小龙和峡谷先锋，和打野同步节奏。`;
    if (score > -1.1) return `6-11 级是对手更舒服的阶段：${B.name} 的${foeC.strength}会开始发力。避免被单抓，兵线别过河，用视野和兵线牵制他，不让他舒服游走。`;
    return `6-11 级要格外小心：${B.name} 进入强势期（${foeC.strength}）。守在塔前清线、做好视野，尽量把他拖在你的塔下打，别让他在边路滚起雪球。`;
  }

  function lateText(A, B, score) {
    const meC = K.classes[A.cls], foeC = K.classes[B.cls];
    if (score >= 1.1) return `12 级以后 ${A.name} 更占优势：${meC.strength}。大龙团前先把兵线推出去，逼对手接团，把强势点发挥到最大。`;
    if (score >= 0.35) return `后期你稍占上风：${A.name} 的${meC.strength}更有发挥空间。跟紧团队、别单带过深，团战把关键技能留给对面的核心。`;
    if (score > -0.35) return `后期基本五五开：谁先被开、谁的闪现交得更早往往决定团战。别落单被抓，围绕大龙做视野、逼团打人数差。`;
    if (score > -1.1) return `后期 ${B.name} 会更强一些（${foeC.strength}）：别和他单带对拼，尽量跟团逼大龙团，用团队配合限制他的输出环境。`;
    return `后期 ${B.name} 的${foeC.strength}非常棘手：避其锋芒，不要给他单带或收割的机会，抱团做视野、抓他落单的队友，尽量在他装备成型前结束比赛。`;
  }

  function tradePlan(A, B) {
    if (isRanged(A) && !isRanged(B)) return `在 ${B.name} 补刀时用普攻与远程技能消耗，和他保持一个身位以上的距离；他交位移或关键控制前不要贸然贴脸。`;
    if (!isRanged(A) && isRanged(B)) return `别被白白消耗：等 ${B.name} 关键技能进入冷却，或用位移、草丛贴身打一套再后撤，不要一直在他的射程边缘晃动。`;
    if (A.cls === 'assassin' || A.cls === 'skirmisher') return `用位移骗出 ${B.name} 的控制或护盾，打完一套就拉开，等下一轮技能冷却再进场。`;
    if (A.cls === 'juggernaut' || A.cls === 'tank') return `靠贴身持续输出换血：边打边绕开他的技能方向，他交完爆发再追；别在技能真空期站桩对拼。`;
    if (A.cls === 'burst' || A.cls === 'poke' || A.cls === 'magesup' || A.cls === 'battle') return `以技能消耗为主，命中后再补普攻；控制或保命技能留给 ${B.name} 的突进。`;
    return `普攻间隙用技能取消后摇，换血后及时后撤，别吃满对方的爆发连招。`;
  }

  function wavePlan(early) {
    if (early >= 0.8) return '优先推线抢 2 级，把兵线压进塔后吃镀层或回家；推线前先做好河道视野防抓。';
    if (early >= -0.4) return '把兵线控在己方塔前，只补最后一下；兵线快进塔时呼叫打野，或等对手把线推过来再换血。';
    return '让兵线回推到你方半区，必要时用技能清线；血量低直接回城，别硬守塔下残血兵。';
  }

  function tempoPlan(lane, A) {
    switch (lane) {
      case 'top': return '上路视野放在三角草与河道；有优势推线吃塔皮，没优势就等兵线回推，别盲目越塔。';
      case 'mid': return '清完线就看边路：6 级后优先帮有控制的边路，或配合打野控小龙/峡谷先锋。';
      case 'bot': return '和辅助同步：优势压线吃镀层，劣势塔下补刀；小龙刷新前 30 秒把兵线推出去。';
      case 'support': return '配合 ADC 抢 2 级，视野铺在河道和三角草；游走前先把兵线推出去。';
      case 'jungle': return '规划刷野路线：3 级/6 级找线上 gank，优势入侵野区，劣势换半区刷并做好河道视野。';
      default: return '保持兵线推出去再游走，做好河道视野。';
    }
  }

  function championSpikes(c) {
    const lv = [];
    if (c.cur[0] >= 4) lv.push('1-3 级');
    if (c.cur[1] >= 4) lv.push('6-9 级');
    if (c.cur[2] >= 4) lv.push('11-16 级');
    return lv.length ? lv : ['6 级之后'];
  }

  function enemyNotes(A, B) {
    const arr = [];
    if (['vanguard', 'catcher', 'tank'].includes(B.cls)) arr.push(`${B.name} 有稳定先手控制：站位别压太前，留好闪现或位移躲关键技能。`);
    if (['assassin', 'skirmisher'].includes(B.cls)) arr.push(`${B.name} 机动与单点爆发强：血量低于 60% 时别给他单杀机会，保命技能别乱交。`);
    if (['poke', 'battle', 'magesup', 'burst'].includes(B.cls)) arr.push(`${B.name} 的消耗/爆发依赖技能：注意躲关键技能，抓他技能真空期反打。`);
    if (B.cls === 'marksman') arr.push(`${B.name} 手长：别直线追击，利用草丛、视野贴近，或等他落单再动手。`);
    if (['juggernaut', 'tank'].includes(B.cls)) arr.push(`${B.name} 身板厚、持续作战强：别在技能真空期和他站撸，用拉扯和兵线磨血。`);
    if (B.cls === 'enchanter') arr.push(`${B.name} 自保与回复能力强：先逼出护盾/治疗，再打爆发。`);
    return arr.slice(0, 2);
  }

  function buildSummary(A, B, overall, phases, curated) {
    if (curated) return curated.why;
    const p = phases.map(x => x.label.t);
    const trend = `前期${p[0]}、中期${p[1]}、后期${p[2]}`;
    if (overall >= 1.2) return `整体${verdictOf(overall).t}（${trend}）：${A.name} 要主动打节奏，把对线优势换成镀层、小龙和装备；${B.name} 想翻盘只能靠稳健发育拖后期或呼叫打野。`;
    if (overall >= 0.45) return `整体${verdictOf(overall).t}（${trend}）：${A.name} 细节做好就能滚雪球，重点是抢等级与兵线；${B.name} 的容错更低，别给他抓到失误。`;
    if (overall > -0.45) return `整体${verdictOf(overall).t}（${trend}）：双方各有强势阶段，胜负取决于兵线处理、技能命中率和打野节奏，谁先犯错谁被滚雪球。`;
    if (overall > -1.2) return `整体${verdictOf(overall).t}（${trend}）：${B.name} 略占主动，${A.name} 要稳线发育、避免被单杀，靠 6 级后和团战找机会。`;
    return `整体${verdictOf(overall).t}（${trend}）：${B.name} 在对线与团战都更强势，${A.name} 要苟住等级、呼叫打野反蹲，尽量别让节奏被带走。`;
  }

  function analyze(AId, BId) {
    const A = CHAMP_MAP[AId], B = CHAMP_MAP[BId];
    if (!A || !B) return null;

    const base = muBase(A.cls, B.cls);
    const rm = rangeMod(A, B);
    let raw = [
      base + (A.cur[0] - B.cur[0]) * 0.85 + rm[0],
      base + (A.cur[1] - B.cur[1]) * 0.85 + rm[1],
      base + (A.cur[2] - B.cur[2]) * 0.85 + rm[2]
    ];
    let overallRaw = 0.42 * raw[0] + 0.34 * raw[1] + 0.24 * raw[2];
    const curated = curatedFor(A, B);
    let overall = overallRaw;
    if (curated) {
      overall = curated.s;
      const delta = curated.s - overallRaw;
      raw = raw.map(v => v + delta);
    }
    raw = raw.map(v => clamp(v, -3.4, 3.4));
    overall = clamp(overall, -3.4, 3.4);

    const detected = detectLane(A, B);
    const lane = detected.lane;
    const laneName = K.lanes[lane];

    const phases = [
      { key: 'early', lv: '1-5 级', title: '对线期', sub: '抢等级 · 换血 · 控线', score: raw[0], label: phaseLabel(raw[0]), text: earlyText(A, B, raw[0]) },
      { key: 'mid', lv: '6-11 级', title: '节奏期', sub: '大招波 · 游走 · 资源团', score: raw[1], label: phaseLabel(raw[1]), text: midText(A, B, raw[1]) },
      { key: 'late', lv: '12 级+', title: '决胜期', sub: '团战 · 单带 · 大龙', score: raw[2], label: phaseLabel(raw[2]), text: lateText(A, B, raw[2]) }
    ];

    const winRate = clamp(Math.round(50 + overall * 10), 10, 90);
    const verdict = verdictOf(overall);

    const nodeScores = [raw[0], raw[0] * 0.65 + raw[1] * 0.35, raw[0] * 0.35 + raw[1] * 0.65, raw[1], raw[2]];
    const nodeMeta = [
      { lv: '1-3', name: '对线开局', act: '抢 2 级、控线试探' },
      { lv: '4-5', name: '首次回家', act: '推线回城补装' },
      { lv: '6', name: '大招转折', act: '第一波 all-in 窗口' },
      { lv: '11', name: '中期团战', act: '小龙 / 先锋资源团' },
      { lv: '16', name: '后期决胜', act: '大龙团定胜负' }
    ];
    const timeline = nodeMeta.map((n, i) => {
      const s = nodeScores[i];
      const label = phaseLabel(s);
      const side = s >= 0.35 ? 'me' : (s <= -0.35 ? 'foe' : 'even');
      let text;
      if (i === 0) text = s >= 0.35 ? `${A.name} 更主动：抢 2 级压线换血，逼对手漏刀。` : (s <= -0.35 ? `${B.name} 更主动：别硬抢 2 级，站兵线后吃经验，等技能齐。` : '双方 1-3 级接近：先看清对手加点与一级团站位，别贸然换血。');
      else if (i === 1) text = s >= 0.35 ? '优势方先推线再回家补第一件小装；劣势方让兵线回推，回城补多兰盾/抗性装。' : (s <= -0.35 ? '利用回家节点补抗性装与血瓶，别在残血时硬守兵线。' : '补刀后找机会回城，别为了几个兵掉太多血；第一次回家尽量带出成装小件。');
      else if (i === 2) text = s >= 0.35 ? `${A.name} 的 6 级大招波更强：可以逼闪甚至配合打野越塔；留好大招别空放。` : (s <= -0.35 ? `${B.name} 的 6 级大招波更致命：保持血量健康，留好闪现/位移，别在塔外残血晃。` : '6 级双方都有大招：谁先交出关键技能谁吃亏，可以叫打野来打第一波人数差。');
      else if (i === 3) text = s >= 0.35 ? `${A.name} 在小规模团/单带更有优势：推完线先动，配合打野控龙或先锋。` : (s <= -0.35 ? `${B.name} 的中期更强势：别在河道落单，兵线别过河，用视野拖住他的节奏。` : '中期双方均势：围绕小龙和峡谷先锋打人数差，先做好河道视野再动手。');
      else text = s >= 0.35 ? `${A.name} 后期更强：提前把兵线推出去，逼对手接大龙团，别给翻盘机会。` : (s <= -0.35 ? `${B.name} 后期更强势：别和他单带，尽量抱团逼大龙团，抓他队友落单。` : '后期五五开：大龙/远古龙团前先站好视野，谁先被开谁输团。');
      return { ...n, side, label, text };
    });

    const tips = [];
    if (A.tip) tips.push({ t: '本命要点', text: A.tip });
    const notes = enemyNotes(A, B);
    notes.forEach(n => tips.push({ t: '对位注意', text: n }));
    if (curated) curated.mine.forEach(x => tips.push({ t: '制胜细节', text: x }));

    return {
      A, B, lane, laneName, sharedLane: detected.shared,
      curated: !!curated,
      overall, overallRaw, winRate, verdict,
      phases, timeline,
      summary: buildSummary(A, B, overall, phases, curated),
      plans: [
        { icon: '⚔', title: '换血方式', text: tradePlan(A, B) },
        { icon: '☗', title: '兵线处理', text: wavePlan(raw[0]) },
        { icon: '◎', title: '视野与节奏', text: tempoPlan(lane, A) }
      ],
      tips: tips.slice(0, 6),
      spikes: { A: championSpikes(A), B: championSpikes(B) },
      theirTips: curated ? curated.theirs : []
    };
  }

  window.LOL_ENGINE = {
    analyze,
    champions: D.champions,
    champMap: CHAMP_MAP,
    classes: K.classes,
    lanes: K.lanes,
    version: D.version,
    classOrder: CLASS_ORDER,
    phaseLabel
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = window.LOL_ENGINE;
})();
