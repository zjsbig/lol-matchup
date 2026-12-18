/* 对位分析引擎 v2：分等级强度对比 + 质变点 + 出装路线 + 对线教科书 */
(function () {
  'use strict';
  const K = window.LOL_KNOWLEDGE;
  const D = window.LOL_DATA;
  const P = window.LOL_PATCH || null;
  const CLASS_ORDER = ['juggernaut', 'skirmisher', 'tank', 'assassin', 'burst', 'battle', 'poke', 'marksman', 'enchanter', 'vanguard', 'catcher', 'magesup'];
  const LEVELS = [
    { lv: 1, key: '1', short: 'L1', name: '一级' },
    { lv: 2, key: '2', short: 'L2', name: '二级' },
    { lv: 3, key: '3', short: 'L3', name: '三级' },
    { lv: 6, key: '6', short: 'L6', name: '六级' },
    { lv: 11, key: '11', short: 'L11', name: '十一级' },
    { lv: 16, key: '16', short: 'L16', name: '十六级' }
  ];
  const DMG_TEXT = { ad: '物理伤害', ap: '魔法伤害', mix: '混合伤害' };

  const CHAMP_MAP = {};
  D.champions.forEach(c => { CHAMP_MAP[c.id] = c; });

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function isRanged(c) { return c.range > 300; }
  function num(n) { return Math.round(n * 10) / 10; }

  function muBase(a, b) {
    if (a === b) return 0;
    const direct = K.muPairs[a + '>' + b];
    if (direct != null) return direct;
    const rev = K.muPairs[b + '>' + a];
    return rev != null ? -rev : 0;
  }

  /* 精选对位：返回 A 视角 */
  function curatedFor(A, B) {
    const m1 = K.matchups[A.id + '|' + B.id];
    if (m1) return { s: m1.s, why: m1.why, mine: m1.a || [], theirs: m1.b || [], notes: (K.muNotes || {})[A.id + '|' + B.id] || null, key: true };
    const m2 = K.matchups[B.id + '|' + A.id];
    if (m2) {
      const n2 = (K.muNotes || {})[B.id + '|' + A.id] || null;
      let notes = n2;
      if (n2 && n2.item) notes = { lv: n2.lv, item: [n2.item[0] === 'a' ? 'b' : 'a', n2.item[1], n2.item[2]] };
      return { s: -m2.s, why: m2.why, mine: m2.b || [], theirs: m2.a || [], notes, key: true };
    }
    return null;
  }

  function detectLane(A, B) {
    const order = ['mid', 'top', 'bot', 'support', 'jungle'];
    const common = A.lanes.filter(l => B.lanes.includes(l)).sort((a, b) => order.indexOf(a) - order.indexOf(b));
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
    if (overall >= 2.2) return { t: '大优对位', sub: '从 1 级压到 16 级，别给对手喘息机会', k: 'great', en: 'HARD WIN' };
    if (overall >= 1.2) return { t: '优势对位', sub: '主动出击，把优势换成镀层和资源', k: 'adv', en: 'WIN LANE' };
    if (overall >= 0.45) return { t: '小优对位', sub: '细节做到位就能滚起雪球', k: 'slight', en: 'SLIGHT EDGE' };
    if (overall > -0.45) return { t: '均势对位', sub: '五五开，看操作、兵线与打野节奏', k: 'even', en: 'EVEN MATCHUP' };
    if (overall > -1.2) return { t: '小劣对位', sub: '稳住发育，等对手犯错再反打', k: 'slight-bad', en: 'SLIGHT DOWN' };
    if (overall > -2.2) return { t: '劣势对位', sub: '避战控线，呼叫打野帮忙', k: 'bad', en: 'TOUGH LANE' };
    return { t: '大劣对位', sub: '苟住等级，别送就是贡献', k: 'great-bad', en: 'NIGHTMARE' };
  }

  function winWord(diff) {
    if (diff >= 12) return '明显更强';
    if (diff >= 5) return '更强';
    if (diff > -5) return '接近';
    if (diff > -12) return '更强';
    return '明显更强';
  }

  /* ---------------- 等级节点建议 ---------------- */
  function levelAdvice(A, B, level, diff, aSp, bSp, lane) {
    const me = diff >= 5, foe = diff <= -5;
    const ra = isRanged(A), rb = isRanged(B);
    const strong = Math.abs(diff) >= 12;
    const aItem = A.item ? A.item.n : '第一件成装';
    const bItem = B.item ? B.item.n : '第一件成装';
    if (level === 1) {
      if (me) return `${strong ? '你 1 级就明显更强' : '你 1 级略占上风'}：${ra && !rb ? '用射程和远程技能卡距离消耗，别让小兵集火你' : (!ra && rb ? '别被白白消耗，趁对手补刀僵直贴脸打一套再退' : '卡兵线抢 2 级，对手补刀时用技能消耗')}，把 ${B.name} 压出兵线区。`;
      if (foe) return `${strong ? B.name + ' 1 级明显更强' : B.name + ' 1 级略占上风'}：${!ra && rb ? '站在兵线后只吃经验，别为了补刀挨消耗' : (ra && !rb ? '保持最远距离补刀，别让对手贴到脸上' : '不要硬抢线，用技能补尾刀，等 2 级再争')}。`;
      return '1 级双方接近：先看清对手第一个技能和符文，以补刀为主，别在兵堆里和对手对 A。';
    }
    if (level === 2) {
      if (me) return `${strong ? '2 级是你的强势点' : '2 级你稍强'}：抢到 2 级立刻压上去换血${aSp ? '，' + aSp.t + '已经就位' : ''}；对手敢回头补刀就再打一套。`;
      if (foe) return `2 级 ${B.name} 更主动${bSp ? '（' + bSp.t + '）' : ''}：让他先推线，你塔前补刀；他越兵线就呼叫打野，别单独被耗血。`;
      return '2 级均势：看谁先到 2 级、谁先学控制/位移；谁先手换血成功谁拿线权。';
    }
    if (level === 3) {
      if (me) return `${strong ? '3 级是你的质变点' : '3 级你小优'}：基础技能齐全，找机会打一套完整连招（${A.combo ? A.combo.split('→')[0].trim() : '核心连招'} 起手），打完就撤，别站桩。`;
      if (foe) return `3 级 ${B.name} 技能齐全更凶：技能被躲或交空立刻后撤等冷却，血线低于 60% 就回城；别在河道没视野时压线。`;
      return '3 级五五开：双方技能都齐了，重心是骗出对手关键技能再反打，兵线保持在自己半场。';
    }
    if (level === 6) {
      if (me) return `6 级大招到手，${A.name} 进入斩杀线：先把对手磨到 60% 血左右，再用${A.sp && A.sp[0] && A.sp[0].lv === 6 ? A.sp[0].t : '大招'}起手一套带走；越塔前先确认对手闪现。`;
      if (foe) return `6 级 ${B.name} 大招质变，别在塔外残血晃：血量保持 70% 以上，留好闪现/位移，对手开大瞬间往塔后撤。`;
      return '6 级双方都有大招：谁先交关键技能谁吃亏，最好配合打野打第一波人数差，别 1v1 硬拼。';
    }
    if (level === 11) {
      if (me) return `${A.name} 第一件成装成型进入发力期（${aItem}）：推完线就转小龙/先锋或边路带线，把对线优势换成团队资源。`;
      if (foe) return `${B.name} 第一件成装（${bItem}）成型后更强势：兵线别过河，补视野，避免在河道落单被他单抓。`;
      return '11 级双方第一件成装成型：谁先推完线谁先动，围绕小龙和峡谷先锋打人数差。';
    }
    if (me) return `16 级后期 ${A.name} 更占优：抱团逼大龙，逼对手接团，别落单给对面翻盘机会。`;
    if (foe) return `16 级后期 ${B.name} 更棘手：别和他单带，跟团逼大龙团，抓他队友落单，尽量在他接管比赛前结束。`;
    return '16 级后期五五开：大龙/远古龙团前先站好视野，谁先被开谁输团。';
  }

  /* ---------------- 通用对线教科书（按分路 / 英雄类型） ---------------- */
  function waveTips(lane, A) {
    if (lane === 'jungle') return [
      '开局路线：红开/蓝开后先看线上有无击杀机会，3 级前别强行抓满血有闪现的线。',
      '河蟹和第一波小龙/先锋是打野的节奏点，刷完第一轮野区就做河道视野。'
    ];
    if (lane === 'support') return [
      '抢 2 级：第一波兵清完到 2 级是最强开团窗口，提前和 ADC 沟通好。',
      '兵线推出去后立刻补河道草丛和三角草视野，回城前确保 ADC 有眼。'
    ];
    return [
      '第一波兵：只补最后一刀，让兵线往自己塔前推；对手想抢 2 级就适当放线。',
      '炮车线是回城窗口：把线推到对手塔前再回家，回来后尽量不让兵线亏经验。'
    ];
  }
  function visionTips(lane) {
    if (lane === 'jungle') return '追踪对手打野起手：对面红开就提醒下路 3 级防抓，蓝开则提醒上路；反蹲比主动抓更值。';
    if (lane === 'support') return '河道蟹、三角草、龙坑三处视野轮换；关键资源刷新前 30 秒必须占好视野并排掉对面眼。';
    if (lane === 'mid') return '视野放在河道两侧草丛；两侧消失 5 秒以上就 ping 边路，别自己压过河道。';
    return '三角草和河道入口是抓人必经之路；没有视野时不压线过河道，血少时直接回家别贪塔皮。';
  }
  function summonTips(A, B) {
    const s = A.sum || '';
    if (/引燃/.test(s) && /传送/.test(s)) return `召唤师技能：${s} —— 带传送就多利用回城补装再 T 回线，带引燃则要在 2-3 级或 6 级打出单杀。`;
    if (/引燃/.test(s)) return `召唤师技能：${s} —— 引燃是你的斩杀保险，算好对手血线和自己的爆发，6 级后先消耗再一套带走。`;
    if (/传送/.test(s)) return `召唤师技能：${s} —— 传送别只用来回线：兵线被推回时 T 边路支援或配合打野控资源更值。`;
    if (/惩戒/.test(s)) return `召唤师技能：${s} —— 惩戒伤害要算准：留惩戒抢河蟹/小龙/先锋，拼惩前先看对手打野位置。`;
    if (/屏障|治疗/.test(s)) return `召唤师技能：${s} —— 屏障/治疗是防越塔和反杀的关键，别在血量还高的时候乱交。`;
    if (/疾跑/.test(s)) return `召唤师技能：${s} —— 疾跑适合追着打和逃命，等对手交完位移再开，别一开始就交。`;
    return `召唤师技能：${s || '闪现 + 引燃/传送'} —— 闪现永远留给保命或关键击杀，别用来蹭回线。`;
  }

  function laneTextbook(A, B, lane, diff, curated) {
    const out = [];
    const rA = isRanged(A), rB = isRanged(B);
    // 换血
    let trade;
    if (rA && !rB) trade = `${A.name} 手更长：在 ${B.name} 补刀时用普攻/远程技能消耗，保持一个身位以上的距离；他交位移或控制前不要贴脸。`;
    else if (!rA && rB) trade = `别被 ${B.name} 白白消耗：躲在小兵后面，等他交掉关键消耗技能（冷却通常 6-10 秒）再贴脸换血，打完立刻后撤，别在射程边缘来回晃。`;
    else if (['assassin', 'skirmisher'].includes(A.cls)) trade = `用位移先骗出 ${B.name} 的控制或护盾，再打完整连招；一套打完就拉开等下一轮冷却，别无技能站撸。`;
    else if (['juggernaut', 'tank', 'vanguard'].includes(A.cls)) trade = `靠贴身持续输出换血：绕着对手走位躲技能方向（如外圈 Q、回旋镖），他交完爆发再追；别在技能真空期站桩对拼。`;
    else if (['burst', 'poke', 'battle', 'magesup', 'enchanter', 'catcher'].includes(A.cls)) trade = `以技能消耗为主：技能命中后再补普攻，控制/保命技能永远留给 ${B.name} 的突进；蓝量低于 30% 就收着打。`;
    else trade = `普攻间隙用技能取消后摇；换血后立刻后撤，别吃满 ${B.name} 的爆发连招，血量低于 60% 优先回城。`;
    out.push({ t: '换血方式', icon: '⚔', d: trade });
    // 兵线
    if (diff >= 0.45) out.push({ t: '兵线处理（优势）', icon: '☗', d: '优先推线抢 2 级，把兵线压进塔吃镀层或回家；推线前先在河道插眼防抓，别在无视野时越塔。' });
    else if (diff > -0.45) out.push({ t: '兵线处理（均势）', icon: '☗', d: '把兵线控在己方塔前，只补最后一下；对手推线就呼叫打野反蹲，兵线进塔时别硬守残血兵。' });
    else out.push({ t: '兵线处理（劣势）', icon: '☗', d: '让兵线回推到你方半区，必要时用技能清线；血量低直接回城，别为了几个兵送人头，塔皮让给对手也比送强。' });
    waveTips(lane, A).forEach((d, i) => out.push({ t: i === 0 ? '兵线细节' : '资源节奏', icon: i === 0 ? '☰' : '◈', d }));
    out.push({ t: '视野与防抓', icon: '◎', d: visionTips(lane) });
    out.push({ t: '召唤师技能', icon: '✦', d: summonTips(A, B) });
    // 越塔 / 防越塔
    if (diff >= 0.45) out.push({ t: '越塔与斩杀', icon: '☠', d: `想单杀先确认：①对手闪现是否交出 ②对手打野位置 ③自己血量是否 > 70%。满足再先用小技能磨到斩杀线，最后交闪现/位移收尾；越塔时先让兵线进塔，别自己先抗塔。` });
    else out.push({ t: '防越塔', icon: '⛨', d: `对手有单杀能力时，保持血量在 70% 以上且不要把兵线压到对手塔前；被越塔先用控制/位移拉开距离，实在跑不掉就换掉对面最脆的一个。` });
    // 回城
    out.push({ t: '回城时机', icon: '⌂', d: `把兵线推到对手塔前再回城；第一次回家至少带出「${A.build && A.build.recall ? A.build.recall.n.split('+')[0].trim() : '第一件小件'}」，别空手回线被滚雪球。` });
    // 英雄要点
    if (A.tips && A.tips.length) out.push({ t: `${A.name} 英雄要点`, icon: '★', d: A.tips.slice(0, 3).join(' ') });
    if (A.tip) out.push({ t: '本命细节', icon: '✧', d: A.tip });
    if (curated && curated.mine) curated.mine.forEach((x, i) => out.push({ t: curated.key ? '精选对位细节 ' + (i + 1) : '对位细节', icon: '◆', d: x }));
    return out;
  }

  function enemyNotes(A, B) {
    const arr = [];
    if (['vanguard', 'catcher', 'tank'].includes(B.cls)) arr.push(`${B.name} 有稳定先手控制：站位别压太前，留好闪现或位移躲关键技能（钩子/突进/眩晕）。`);
    if (['assassin', 'skirmisher'].includes(B.cls)) arr.push(`${B.name} 机动与单点爆发强：血量低于 60% 时别给他单杀机会，保命技能别乱交。`);
    if (['poke', 'battle', 'magesup', 'burst'].includes(B.cls)) arr.push(`${B.name} 的消耗/爆发依赖技能：注意躲关键技能，抓他技能真空期反打。`);
    if (B.cls === 'marksman') arr.push(`${B.name} 手长：别直线追击，利用草丛和视野贴近，或等他落单再动手。`);
    if (['juggernaut', 'tank'].includes(B.cls)) arr.push(`${B.name} 身板厚、持续作战强：别在技能真空期和他站撸，用拉扯和兵线磨血。`);
    if (B.cls === 'enchanter') arr.push(`${B.name} 自保与回复能力强：先逼出护盾/治疗，再打爆发。`);
    const extra = [];
    if (B.sp && B.sp.length) extra.push(`${B.name} 的质变等级：${B.sp.map(s => 'L' + s.lv + ' ' + s.t).join('、')}——这些等级前尽量别给机会。`);
    if (B.item) extra.push(`${B.name} 出完「${B.item.n}」后质变：${B.item.d}`);
    return arr.concat(extra).slice(0, 4);
  }

  function buildSummary(A, B, overall, phases, curated) {
    if (curated) return curated.why;
    const p = phases.map(x => x.label.t);
    const trend = `1-3 级${p[0]}、6-11 级${p[1]}、16 级后${p[2]}`;
    if (overall >= 1.2) return `整体${verdictOf(overall).t}（${trend}）：${A.name} 要主动打节奏，把对线优势换成镀层、小龙和装备；${B.name} 想翻盘只能靠稳健发育拖后期或呼叫打野。`;
    if (overall >= 0.45) return `整体${verdictOf(overall).t}（${trend}）：${A.name} 细节做好就能滚雪球，重点是抢等级与兵线；${B.name} 容错更低，别给他抓到失误。`;
    if (overall > -0.45) return `整体${verdictOf(overall).t}（${trend}）：双方各有强势等级，胜负取决于兵线处理、技能命中率和打野节奏，谁先犯错谁被滚雪球。`;
    if (overall > -1.2) return `整体${verdictOf(overall).t}（${trend}）：${B.name} 略占主动，${A.name} 要稳线发育、避免被单杀，靠中后期团战找机会。`;
    return `整体${verdictOf(overall).t}（${trend}）：${B.name} 在多个等级段都更强势，${A.name} 要苟住等级、呼叫打野反蹲，尽量别让节奏被带走。`;
  }

  function buildText(c) {
    return c.build || null;
  }

  function analyze(AId, BId) {
    const A = CHAMP_MAP[AId], B = CHAMP_MAP[BId];
    if (!A || !B) return null;

    const detected = detectLane(A, B);
    const lane = detected.lane;
    const curated = curatedFor(A, B);
    const muNotes = curated && curated.notes ? curated.notes : null;

    /* 等级强度对比 */
    const levelRows = LEVELS.map((L, i) => {
      const ap = A.lv[i], bp = B.lv[i];
      const diff = ap - bp;
      const winner = diff >= 5 ? 'me' : (diff <= -5 ? 'foe' : 'even');
      const aSp = (A.sp || []).find(s => s.lv === L.lv) || null;
      const bSp = (B.sp || []).find(s => s.lv === L.lv) || null;
      let who;
      if (winner === 'me') who = `${A.name} ${winWord(diff)}`;
      else if (winner === 'foe') who = `${B.name} ${winWord(diff)}`;
      else who = '双方接近';
      let note = null;
      if (muNotes && muNotes.lv && muNotes.lv[L.key]) note = muNotes.lv[L.key];
      return {
        lv: L.lv, short: L.short, name: L.name,
        aPow: ap, bPow: bp, diff, winner, who,
        aSpike: aSp, bSpike: bSp,
        advice: levelAdvice(A, B, L.lv, diff, aSp, bSp, lane),
        note
      };
    });

    /* 综合分 */
    const w = [0.16, 0.14, 0.16, 0.20, 0.16, 0.18];
    const weighted = levelRows.reduce((s, r, i) => s + r.diff * w[i], 0); // 约 -40..40
    const overallRaw = clamp(weighted / 100 * 4.6 + muBase(A.cls, B.cls) * 0.22, -3.2, 3.2);
    let overall = overallRaw;
    if (curated) overall = curated.s;
    overall = clamp(overall, -3.4, 3.4);

    /* 三阶段 */
    const d1 = levelRows[0].diff, d2 = levelRows[1].diff, d3 = levelRows[2].diff, d6 = levelRows[3].diff, d11 = levelRows[4].diff, d16 = levelRows[5].diff;
    const scale = d => clamp(d / 100 * 6.2 + overall * 0.28, -3.2, 3.2);
    const earlyScore = scale((d1 * 0.25 + d2 * 0.25 + d3 * 0.35 + d6 * 0.15));
    const midScore = scale((d6 * 0.45 + d11 * 0.55));
    const lateScore = scale((d11 * 0.4 + d16 * 0.6));
    const spikeA = (A.sp || []).map(s => 'L' + s.lv + ' ' + s.t).join('、') || '6 级后';
    const spikeB = (B.sp || []).map(s => 'L' + s.lv + ' ' + s.t).join('、') || '6 级后';
    const phases = [
      {
        key: 'early', lv: '1-5 级', title: '对线期', sub: '抢等级 · 换血 · 控线', score: earlyScore, label: phaseLabel(earlyScore),
        text: `1-3 级${levelRows[0].who.includes(A.name) ? '你' : (levelRows[2].who.includes(A.name) ? '你在 3 级' : '双方接近')}各有强弱：${levelRows[0].short} ${levelRows[0].who}，${levelRows[2].short} ${levelRows[2].who}。你的质变点：${spikeA}；对手质变点：${spikeB}。${earlyScore >= 0.45 ? '前期主动换血，把对手压出兵线区。' : (earlyScore > -0.45 ? '前期以补刀和控线为主，别在对手强势等级硬拼。' : '前期稳住血量，吃经验为主，等对手技能真空或打野支援。')}`
      },
      {
        key: 'mid', lv: '6-11 级', title: '节奏期', sub: '大招波 · 首件成装 · 资源团', score: midScore, label: phaseLabel(midScore),
        text: `${levelRows[3].short}：${levelRows[3].who}；${levelRows[4].short}：${levelRows[4].who}。${A.name} 第一件质变装是「${A.item.n}」，${B.name} 是「${B.item.n}」——谁先做出关键装谁掌握主动权。${midScore >= 0.45 ? '推完线先动，配合打野控小龙/先锋。' : (midScore > -0.45 ? '围绕资源打人数差，别在河道落单。' : '兵线别过河，做好视野拖住对手节奏。')}`
      },
      {
        key: 'late', lv: '12 级+', title: '决胜期', sub: '团战 · 单带 · 大龙', score: lateScore, label: phaseLabel(lateScore),
        text: `${levelRows[5].short}：${levelRows[5].who}。${lateScore >= 0.45 ? `${A.name} 后期更占优，抱团逼大龙，别给翻盘机会。` : (lateScore > -0.45 ? '后期基本五五开：谁先被开、谁闪现交得早决定团战。' : `${B.name} 后期更棘手：别和他单带对位，跟团逼大龙团，抓他队友落单。`)}`
      }
    ];

    const winRate = clamp(Math.round(50 + overall * 10), 10, 90);
    const verdict = verdictOf(overall);

    /* 出装 */
    const myBuild = buildText(A);
    const foeBuild = buildText(B);
    const itemRows = myBuild ? [
      { k: 'start', label: '出门装', n: myBuild.start.n, d: myBuild.start.d, icon: 'Ⅰ' },
      { k: 'recall', label: '第一次回家小件', n: myBuild.recall.n, d: myBuild.recall.d, icon: 'Ⅱ' },
      ...myBuild.core.map((c, i) => ({ k: 'core', label: i === 0 ? '第一件成装（质变点）' : '第' + ['一', '二', '三', '四'][i] + '件成装', n: c.n, d: c.d, icon: ['★', 'Ⅲ', 'Ⅳ', 'Ⅴ'][i], spike: i === 0 && A.item && c.n === A.item.n }))
    ] : [];
    const itemSpike = { n: A.item.n, d: A.item.d, t: A.item.t };
    const foeItemSpike = { n: B.item.n, d: B.item.d, t: B.item.t };
    const counterItems = myBuild ? [
      { k: 'vsAd', label: '针对高 AD / 普攻', n: myBuild.vsAd.n, d: myBuild.vsAd.d },
      { k: 'vsAp', label: '针对高 AP', n: myBuild.vsAp.n, d: myBuild.vsAp.d },
      { k: 'vsCC', label: '针对强控制', n: myBuild.vsCC.n, d: myBuild.vsCC.d },
      { k: 'vsHeal', label: '针对高回复', n: myBuild.vsHeal.n, d: myBuild.vsHeal.d }
    ] : [];
    const itemNote = muNotes && muNotes.item ? { who: muNotes.item[0], item: muNotes.item[1], text: muNotes.item[2] } : null;
    // 根据对手伤害类型推荐优先的针对装
    const pickCounter = B.dmg === 'ad' ? 'vsAd' : (B.dmg === 'ap' ? 'vsAp' : (B.cls === 'enchanter' || B.name === '蒙多医生' || B.name === '内瑟斯' ? 'vsHeal' : 'vsCC'));

    /* 对线教科书 */
    const textbook = laneTextbook(A, B, lane, overall, curated);
    const theirTips = curated && curated.theirs.length ? curated.theirs : [];

    /* 提示 */
    const watch = enemyNotes(A, B);

    /* 版本改动 */
    const patchA = patchFor(A.id), patchB = patchFor(B.id);

    return {
      A, B, lane, laneName: K.lanes[lane], sharedLane: detected.shared,
      curated: !!curated, hasNotes: !!muNotes,
      overall, overallRaw, winRate, verdict,
      levels: levelRows,
      phases,
      summary: buildSummary(A, B, overall, phases, curated),
      itemSpike, foeItemSpike, itemRows, counterItems, pickCounter, itemNote,
      foeBuild,
      textbook, theirTips, watch,
      spikes: { A: spikeA, B: spikeB },
      patchA, patchB
    };
  }

  /* ---------------- 版本速报 ---------------- */
  function patchFor(id) {
    if (!P || !P.champions) return null;
    const hit = P.champions.find(c => c.id === id);
    return hit || null;
  }
  function patchList() {
    if (!P) return { patch: '', source: '', champions: [], others: [], statChanges: [] };
    return P;
  }

  window.LOL_ENGINE = {
    analyze,
    champions: D.champions,
    champMap: CHAMP_MAP,
    classes: K.classes,
    lanes: K.lanes,
    dmgText: DMG_TEXT,
    version: D.version,
    classOrder: CLASS_ORDER,
    levels: LEVELS,
    phaseLabel,
    patchFor,
    patchList
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = window.LOL_ENGINE;
})();
