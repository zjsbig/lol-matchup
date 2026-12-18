/* 对位分析引擎 v3：分路感知（上路 1v1 / 打野野区对位 / 中路 1v1 / 下路双人路 / 辅助双人路）
   + 分等级强度、射程拉扯、质变点、出装路线、分路教科书 */
(function () {
  'use strict';
  const K = window.LOL_KNOWLEDGE;
  const D = window.LOL_DATA;
  const L = window.LOL_LANE || { meta: {}, textbook: {}, adc: {}, junglePlans: {}, duoRules: {} };
  const P = window.LOL_PATCH || null;
  const CLASS_ORDER = ['juggernaut', 'skirmisher', 'tank', 'assassin', 'burst', 'battle', 'poke', 'marksman', 'enchanter', 'vanguard', 'catcher', 'magesup'];
  const LANE_ORDER = ['top', 'mid', 'jungle', 'bot', 'support'];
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
  function firstSkill(c) { return (c.combo || '').split('→')[0].trim() || '核心技能'; }

  function muBase(a, b) {
    if (a === b) return 0;
    const direct = K.muPairs[a + '>' + b];
    if (direct != null) return direct;
    const rev = K.muPairs[b + '>' + a];
    return rev != null ? -rev : 0;
  }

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

  /* ---------------- 分路 ---------------- */
  function laneOptions(A, B) {
    // 始终提供全部五条分路：即使英雄冷门/跨分路，玩家也能指定按哪条路对线来读报告
    const common = LANE_ORDER.filter(l => A.lanes.includes(l) && B.lanes.includes(l));
    let preferred;
    if (common.length) preferred = common[0];
    else preferred = A.lanes.find(l => l === 'top' || l === 'mid') || B.lanes.find(l => l === 'top' || l === 'mid') || A.lanes[0];
    return { options: LANE_ORDER.slice(), preferred, shared: common.length > 0 };
  }
  function resolveLane(A, B, override) {
    const lo = laneOptions(A, B);
    const lane = override && lo.options.includes(override) ? override : lo.preferred;
    return { lane, shared: A.lanes.includes(lane) && B.lanes.includes(lane), options: lo.options };
  }
  function laneFormat(lane) {
    if (lane === 'jungle') return '野区对位';
    if (lane === 'bot' || lane === 'support') return '双人路 2v2';
    return '1v1 单线';
  }
  function laneDefault(A, B) { return laneOptions(A, B).preferred; }

  /* ---------------- 双人路定位 ---------------- */
  const SUP_TYPE_OVERRIDE = { Braum: 'enchanter', Taric: 'enchanter', TahmKench: 'enchanter', Morgana: 'enchanter', Rakan: 'engage', Pyke: 'engage', Bard: 'catcher', Senna: 'mage', Seraphine: 'enchanter', Karma: 'mage', Lux: 'mage', Swain: 'mage' };
  const KNOWN_SUPPORTS = ['Braum', 'Taric', 'TahmKench', 'Morgana', 'Rakan', 'Pyke', 'Bard', 'Senna', 'Seraphine', 'Karma', 'Lux', 'Swain', 'Xerath', 'Velkoz', 'Heimerdinger', 'Brand', 'Zyra', 'Sona', 'Soraka', 'Janna', 'Lulu', 'Yuumi', 'Milio', 'Nami', 'Renata', 'Rell', 'Leona', 'Nautilus', 'Blitzcrank', 'Thresh', 'Alistar', 'Maokai', 'Zilean', 'Ivern', 'Teemo', 'Poppy', 'Shen', 'Pantheon', 'Neeko'];
  function isSupportChamp(c) {
    if (['enchanter', 'catcher', 'magesup'].includes(c.cls)) return true;
    if (c.cls === 'vanguard') return true;
    return KNOWN_SUPPORTS.includes(c.id) && !(c.cls === 'marksman' && c.id === 'Teemo');
  }
  function supTypeOf(c) {
    if (SUP_TYPE_OVERRIDE[c.id]) return SUP_TYPE_OVERRIDE[c.id];
    if (c.cls === 'enchanter') return 'enchanter';
    if (c.cls === 'vanguard' || c.cls === 'catcher') return 'engage';
    if (c.cls === 'magesup') return 'mage';
    return 'mage';
  }
  const SUP_TYPE_ADCS = {
    engage: [['Draven', '双斧爆发配合硬开控住直接带走'], ['Samira', '硬控进场后莎弥拉叠评价开 R'], ['Kalista', 'R 可以把硬辅扔出去二次开团'], ['Kaisa', '贴脸叠电浆，硬控命中就是一套']],
    enchanter: [['Ashe', '减速 + 长手，护盾下无脑风筝'], ['KogMaw', '四保一体系核心，护盾下站桩融化前排'], ['Jinx', '后期大核，保护到位就能收割'], ['Vayne', '前期弱，需要保护拖到三件套']],
    mage: [['Ezreal', '双消耗压血线，Q 消耗互相成就'], ['Jhin', '先手控制 + 第四枪斩杀'], ['Ashe', 'W 消耗 + 远程 R 先手']],
    catcher: [['Jhin', '钩中接 W 定身 + 第四枪'], ['Xayah', '钩中后羽毛倒钩反打'], ['Caitlyn', '钩中接夹子与和平使者']]
  };
  function duoProfile(c) {
    const adc = L.adc && L.adc[c.id];
    const sup = isSupportChamp(c);
    if (sup) {
      const t = supTypeOf(c);
      const rule = (L.duoRules || {})[t] || {};
      const partners = [];
      Object.keys(L.adc || {}).forEach(adcId => {
        const entry = L.adc[adcId];
        if (entry.best && entry.best.some(b => b[0] === c.id)) {
          const why = entry.best.find(b => b[0] === c.id)[1];
          partners.push({ id: adcId, why });
        }
      });
      if (!partners.length) (SUP_TYPE_ADCS[t] || []).forEach(([id, why]) => partners.push({ id, why }));
      return { role: '辅助', type: t, typeName: rule.name || '辅助', typeDesc: rule.desc || '', partners: partners.slice(0, 4), note: `${c.name} 属于「${rule.name || '辅助'}」：${c.tip || ''}` };
    }
    if (adc) {
      return {
        role: 'ADC', type: 'adc', typeName: adc.type,
        typeDesc: `${c.name}（${adc.type}），射程 ${c.range}。${adc.note}`,
        partners: adc.best.map(([id, why]) => ({ id, why })),
        note: adc.note
      };
    }
    // 非常规下路英雄
    return {
      role: c.lanes.includes('bot') ? 'ADC' : '下路', type: 'adc', typeName: `${K.classes[c.cls].name}下路`,
      typeDesc: `${c.name} 走下的打法：${c.tip || ''}`,
      partners: (SUP_TYPE_ADCS.enchanter || []).slice(0, 3).map(([id, why]) => ({ id, why })),
      note: `${c.name} 并非常规 ADC，走下路更依赖组合搭配与前期节奏。`
    };
  }
  function duoInfo(A, B) {
    const pa = duoProfile(A), pb = duoProfile(B);
    let rule = null;
    if (pa.type !== 'adc' && pb.type !== 'adc' && pa.type !== pb.type) {
      const r = ((L.duoRules || {})[pa.type] || {}).vs || {};
      const text = r[pb.type] || '';
      if (text) rule = { title: `${pa.typeName}（${A.name}） vs ${pb.typeName}（${B.name}）`, text };
    }
    return { A: pa, B: pb, rule };
  }

  /* ---------------- 打野计划 ---------------- */
  function junglePlan(c) {
    const cur = (L.junglePlans || {})[c.id];
    if (cur) return cur;
    const isAp = c.dmg === 'ap';
    const isTank = ['tank', 'vanguard'].includes(c.cls) || c.cls === 'enchanter';
    const isEarly = ['assassin', 'skirmisher'].includes(c.cls);
    const start = isAp && !isEarly ? '蓝开' : '红开';
    const clear = isAp && !isEarly ? '蓝 Buff → 三狼 → F6 → 红 Buff → 河蟹（3:30）' : '红 Buff → F6 → 三狼 → 蓝 Buff → 河蟹（3:30）';
    const gank = isTank ? '3 级看边路压线情况给控制，6 级后配合队友开团/控龙' : (isEarly ? '3 级抓压线过深的边路或反野，6 级后找机会单抓' : '3 级抓有控制的边路，6 级后配合大招节奏');
    const note = `${c.name}：核心连招 ${c.combo || '—'}；质变点在 L${(c.sp && c.sp[0] ? c.sp[0].lv : 6)}（${(c.sp && c.sp[0] ? c.sp[0].t : '六级质变')}），${c.tip || ''}`;
    return { start, clear, gank, note };
  }
  function jungleCompare(A, B) {
    const ja = junglePlan(A), jb = junglePlan(B);
    const aa = A.lv[0] + A.lv[1] + A.lv[2], bb = B.lv[0] + B.lv[1] + B.lv[2];
    const early = aa - bb;
    let tip;
    if (early >= 8) tip = `野区 1v1：${A.name} 前期明显更强（1-3 级强度和 ${aa} vs ${bb}）——可以主动入侵 ${B.name} 的野区、抢河蟹，逼他换半区刷。`;
    else if (early <= -8) tip = `野区 1v1：${B.name} 前期更强（${bb} vs ${aa}）——${A.name} 别在河道/野区单挑，镜像开野、错开路线刷，尽量在 ${B.name} 抓另一路时偷他的野。`;
    else tip = `野区 1v1：双方前期强度接近（${aa} vs ${bb}）——开局镜像刷野、先到河蟹的人拿主动权，谁先在边路打人数差谁滚雪球。`;
    return { A: ja, B: jb, earlyTip: tip };
  }

  /* ---------------- 射程与拉扯（具体到码数） ---------------- */
  function rangeText(A, B) {
    const rA = isRanged(A), rB = isRanged(B), d = A.range - B.range;
    if (rA && rB) {
      if (Math.abs(d) >= 25) {
        const hi = d > 0 ? A : B, lo = d > 0 ? B : A, gap = Math.abs(d);
        return `${hi.name} 射程 ${hi.range}，${lo.name} 射程 ${lo.range}，${hi.name} 远 ${gap} 码：${hi.name} 线上要始终卡在 ${lo.range + 15}-${hi.range} 码之间补刀并偷点，${lo.name} 想还手必须往前走 ${gap} 码——他往前的瞬间你就后撤一步再 A（拉扯），${lo.name} 如果硬追就要吃塔或兵集火。${gap >= 50 ? `${lo.name} 手短 ${gap} 码，单靠对点换不过，必须靠技能/位移/辅助先手贴脸才能打。` : `${lo.name} 可以靠技能消耗或等 ${hi.name} 交位移/走位失误贴脸反打。`}`;
      }
      return `双方射程几乎相同（${A.name} ${A.range} vs ${B.name} ${B.range}）：没有射程便宜可占，拼的是谁先补刀僵直、谁先交技能——普攻偷点只在对手补炮车/近战兵抬手的一瞬间打，别站桩对 A。`;
    }
    if (rA && !rB) return `${A.name} 射程 ${A.range} 远程，${B.name} 只有 ${B.range} 码近战：${B.name} 每次补刀都必须走到小兵旁，${A.name} 站在兵线后 450-${Math.min(A.range, 550)} 码 A + 技能消耗；${B.name} 交位移/加速贴脸时立刻后撤，保持 ${Math.max(120, A.range - B.range - 80)} 码以上拉扯空间，绝不站桩对 A。`;
    if (!rA && rB) return `${B.name} 射程 ${B.range} 远程，${A.name} 只有 ${A.range} 码：补刀时贴着小兵两侧走（别直线后退吃技能），等 ${B.name} 交掉关键消耗/位移技能或补刀僵直，用闪现/位移贴脸打一套；贴身之后 ${B.name} 的 ${B.range} 码射程优势就没了，他必须走位重新拉开。`;
    return `双方都是近战（${A.name} ${A.range} vs ${B.name} ${B.range} 码）：谁先抢 2 级谁先手——${A.name} 的起手是「${firstSkill(A)}」，${B.name} 的起手是「${firstSkill(B)}」，先手打完一套就后撤，别在兵堆里站撸吃小兵伤害。`;
  }

  /* ---------------- 逐级建议 ---------------- */
  function levelAdvice(A, B, level, diff, aSp, bSp, lane, rTxt, duo) {
    const me = diff >= 5, foe = diff <= -5;
    const ra = isRanged(A), rb = isRanged(B);
    const strong = Math.abs(diff) >= 12;
    const aItem = A.item ? A.item.n : '第一件成装';
    const bItem = B.item ? B.item.n : '第一件成装';
    const isDuo = lane === 'bot' || lane === 'support';
    const jg = lane === 'jungle';
    const meSup = isDuo && duo && duo.A && duo.A.role === '辅助';
    const foeSup = isDuo && duo && duo.B && duo.B.role === '辅助';
    const sideWord = meSup ? '你（辅助）' : (foeSup ? `对手辅助 ${B.name}` : '对手');

    if (level === 1) {
      let s = me
        ? `${strong ? '你 1 级就明显更强' : '你 1 级略占上风'}：${ra && rb ? `你射程 ${A.range} vs 对手 ${B.range}，${A.range > B.range ? '站在 ' + (B.range + 15) + '-' + A.range + ' 码之间，对手补刀就 A+技能偷血，他往前一步你退一步' : '别让对手卡射程白点，躲小兵后面，等他补刀僵直再上前'}。` : (ra && !rb ? `你 ${A.range} 码远程打他 ${B.range} 码近战：站在兵线后消耗，他补刀就 A，他贴脸就退。` : (!ra && rb ? `你 1 级换血更硬但手短（${A.range} vs ${B.range}）：别被白点，站在兵后/草丛边缘，等他交掉消耗技能或上前补刀时贴脸打一套，打完立刻退。` : `学能换血的技能（${firstSkill(A)}），抢线权压他补刀。`))}`
        : (foe
          ? `${strong ? B.name + ' 1 级明显更强' : B.name + ' 1 级略占上风'}：${ra && rb ? `${B.name} 射程 ${B.range} vs 你 ${A.range}，${B.range > A.range ? `别走进他 ${B.range} 码的普攻距离，站在兵后只补尾刀，等他技能/补刀僵直再靠近` : `你射程更长，但 1 级你伤害/技能更弱，先用射程补刀别硬拼`}。` : (!ra && rb ? `对手 ${B.range} 码远程：站兵线后吃经验，别为了补刀被 A 到，等 2-3 级技能齐全再找机会` : (ra && !rb ? `别看对手是近战就压线：他 1 级换血更凶，保持射程边缘补刀，别让他贴到脸上` : `别硬抢线，用技能补尾刀，让他先推线你塔前吃`))}`
          : `1 级双方接近：先看清对手第一个技能与符文，以补刀为主，别在兵堆里对 A${isDuo ? `；下路先和${meSup ? ' ADC ' : '辅助'}沟通好：能抢 2 级就一起推线，不能抢就站塔前` : ''}。`);
      if (jg) s = (me ? '1 级野区：你单挑更强，' : (foe ? `1 级野区：${B.name} 单挑更强，` : '1 级野区：双方接近，')) + `开局 ${junglePlan(A).start}，按「${junglePlan(A).clear}」刷第一轮；别在 1 级无意义缠斗，先抢刷野速度。`;
      return s;
    }
    if (level === 2) {
      if (jg) {
        return me ? '2 级：你的第一个 Gank 窗口（红开红 Buff 减速黏人）——看中路/下路谁压线过河，从河道草绕后抓一波，逼出闪现就是赚。' : (foe ? `2 级：${B.name} 可能红开直接抓人，线上队友压线时提前 ping 退；你自己先刷完第二组野别被反。` : '2 级：双方都可能在 2 级抓人——先看两边线上兵线位置，谁压线谁危险；没机会就继续刷到 3 级。');
      }
      if (isDuo) {
        const who = meSup ? '你' : (foeSup ? B.name : '你方 ADC');
        if (me) return `2 级是下路第一击杀窗口：${meSup ? `你是辅助——和 ADC 一起清完第一波兵抢到 2 级，你负责先手控/钩/突进对面 ADC，让 ADC 立刻跟伤害 + 引燃` : `你方强度更高——和${foeSup ? '辅助' : '辅助'}一起推完第一波兵抢 2 级，辅助先手控/钩/突进，你立刻跟伤害 + 引燃`}，逼闪甚至拿一血。`;
        if (foe) return `2 级 ${who}更凶${foeSup ? '（硬开/先手型辅助最强的时间点）' : ''}：别让他们先到 2 级——一起推线抢 2，抢不到就退回塔前；${meSup ? '你站 ADC 侧前方卡位，钩/控冷却时别硬吃对面先手，把保护技能/闪现留给 ADC' : '辅助站 ADC 侧前方挡钩/控，你补刀别越过辅助'}。`;
        return `2 级五五开：谁先清完第一波兵谁先到 2 级、谁先手成功谁拿线权；${meSup ? '你先手前先确认 ADC 能跟上伤害' : '辅助先手前确认 ADC 能跟上伤害'}。`;
      }
      if (me) return `${strong ? '2 级是你的强势点' : '2 级你稍强'}：抢到 2 级立刻压上去换血${aSp ? '——' + aSp.t + '已经就位' : ''}，起手用「${firstSkill(A)}」，对手敢回头补刀就再打一套${ra && !rb ? '（他补刀就 A+技能，保持射程边缘）' : ''}。`;
      if (foe) return `2 级 ${B.name} 更主动${bSp ? '（' + bSp.t + '）' : ''}：让他先推线，你塔前补刀；他越兵线换血就后退，别让 ${B.name} 的「${firstSkill(B)}」先手打满。`;
      return '2 级均势：看谁先到 2 级、谁先学控制/位移；谁先手换血成功谁拿线权。';
    }
    if (level === 3) {
      if (jg) {
        return me ? `3 级：你 1v1 占优——拿完河蟹可以入侵 ${B.name} 的野区或直接抓压线边路；抓人前确认线上队友有控制/对手交了闪现。`
          : (foe ? `3 级：${B.name} 更强，别去他野区碰面——换半区刷或先控河蟹，抓人优先抓他不在的半区。`
            : '3 级：双方都能做事——抢河蟹拿到河道视野，然后抓压线过河的边路；别在没有线上线权时深入侵。');
      }
      if (isDuo) {
        if (me) return `3 级你方更强：${meSup ? '你技能齐全（先手/保护都在手），继续压线——你先手控住对面 ADC 或消耗压血线，让 ADC 跟伤害' : '辅助技能齐全，继续压线——辅助先手/消耗，你立刻跟伤害'}；同时注意对面打野约 3:00-3:30 会来抓下，压线前河道/三角草必须要有视野。`;
        if (foe) return `3 级 ${foeSup ? B.name + ' 方' : B.name + ' 方'}更凶，而且对面打野 3 级很可能抓下：把兵线放回塔前，${meSup ? '你站 ADC 侧前方，关键控制/保护留给对面先手' : '辅助站侧前方保护，你补刀别过河'}。`;
        return '3 级均势：双方技能都齐了，也是打野第一波抓下的时间——辅助补三角草/河道视野，没视野别压线。';
      }
      if (me) return `${strong ? '3 级是你的质变点' : '3 级你小优'}：基础技能齐全——找机会用「${firstSkill(A)}」起手打一套完整连招，打完就撤不站桩${rTxt && Math.abs(A.range - B.range) >= 25 && isRanged(A) && isRanged(B) ? `；继续卡射程（你 ${A.range} vs 他 ${B.range}）` : ''}。`;
      if (foe) return `3 级 ${B.name} 技能齐全更凶：别在技能空窗期换血，留给对手的「${firstSkill(B)}」一个闪现/位移的距离；血线低于 60% 就回城。`;
      return '3 级五五开：双方技能都齐了，重心是骗出对手关键技能再反打，兵线保持在自己半场。';
    }
    if (level === 6) {
      if (jg) return me ? `6 级：你大招到手（${A.sp && A.sp.find(s => s.lv <= 6) ? A.sp.find(s => s.lv <= 6).t : '大招'}）——对着没闪现/没位移的线 R 起手抓单，或配合线上越塔；同时看第一条小龙/先锋落位。`
        : (foe ? `6 级：${B.name} 大招到手，他的抓人/开团能力质变——线上队友压线时提前 ping，河道龙坑补视野，别让他在没人管的情况下开团。` : '6 级双方大招都有：谁先交大招谁被反打，最好先做视野等队友一起打人数差。');
      if (isDuo) {
        if (me) return `6 级：你方双大招组合更完整——${meSup ? '你的大招先手/反手直接开团，紧接着让 ADC 用大招打满伤害' : '辅助大招先手/反手 + 你的大招（' + escSkill(A) + '）一波打满'}；越塔前先确认对手闪现与打野位置。`;
        if (foe) return `6 级 ${B.name} 方大招更致命：血量保持 70% 以上，留好闪现/位移，${meSup ? '你手上的保护技能（护盾/治疗/反手控）只留给 ADC 被开的那一下' : '辅助把保护技能留给 ADC'}。`;
        return '6 级双方大招都在：谁先交关键控制谁占便宜，也可以叫打野来打第一波人数差。';
      }
      if (me) return `6 级大招到手，${A.name} 进入斩杀线：先把对手磨到 60% 血左右，再用${A.sp && A.sp.find(s => s.lv === 6) ? '「' + A.sp.find(s => s.lv === 6).t + '」' : '大招 + ' + firstSkill(A)}一波带走；越塔前确认对手闪现。`;
      if (foe) return `6 级 ${B.name} 大招质变，别在塔外残血晃：血量保持 70% 以上，留好闪现/位移，对手开大瞬间往塔后撤；他的起手是「${firstSkill(B)}」。`;
      return '6 级双方都有大招：谁先交关键技能谁吃亏，最好配合打野打第一波人数差，别 1v1 硬拼。';
    }
    if (level === 11) {
      if (me) return `${jg ? '11 级' : '第一件成装成型'}，${A.name} 进入发力期（${aItem}）：${A.item ? A.item.d : ''}推完线就转小龙/先锋或边路带线，把优势换成资源。`;
      if (foe) return `${B.name} 第一件成装（${bItem}）成型后更强势：${B.item ? B.item.d : ''}兵线别过河，补河道视野，避免落单被他单抓。`;
      return '11 级双方第一件成装成型：谁先推完线谁先动，围绕小龙和峡谷先锋打人数差。';
    }
    if (me) return `16 级后期 ${A.name} 更占优（强度 ${A.lv[5]} vs ${B.lv[5]}）：抱团逼大龙，逼对手接团${A.cls === 'marksman' || A.cls === 'battle' ? '，你站在队友保护圈内最远射程输出' : '，别落单给翻盘机会'}。`;
    if (foe) return `16 级后期 ${B.name} 更棘手（强度 ${B.lv[5]} vs ${A.lv[5]}）：别和他单带对位，跟团逼大龙团，抓他队友落单，尽量在他接管比赛前结束。`;
    return `16 级后期五五开（强度 ${A.lv[5]} vs ${B.lv[5]}）：大龙/远古龙团前先站好视野，谁先被开谁输团。`;
  }
  function escSkill(c) { const s = (c.combo || '').split('→'); return (s[0] || '核心技能').trim(); }

  /* ---------------- 通用教科书 ---------------- */
  function waveTips(lane) {
    if (lane === 'jungle') return [
      '开局路线：红开/蓝开按上面「打野开局」执行，第一个河蟹（约 3:30）和第一条小龙（约 5:00）是打野的节奏点。',
      '刷野时切屏看线上：哪路兵线压过河道、哪路对手交了闪现，记下来，刷完这组野直接去那路。'
    ];
    if (lane === 'support') return [
      '抢 2 级：第一波兵清完到 2 级是最强开团窗口，提前和 ADC 沟通好；兵线推出去后立刻补河道草与三角草视野再回城。',
      '回城前确保 ADC 兵线安全、三角草有眼；游走前把兵线推到对手塔前。'
    ];
    if (lane === 'bot') return [
      '第一波兵：和辅助一起 A 兵抢 2 级；抢不到就退到塔前补尾刀，别在对手 2 级时站兵线外。',
      '炮车线 / 小龙刷新前 30 秒是回城窗口：把兵线推出去再回家，回来刚好落位小龙团。'
    ];
    return [
      '第一波兵：只补最后一刀，让兵线往自己塔前推；对手想抢 2 级就适当放线。',
      '炮车线是回城窗口：把线推到对手塔前再回家，回来后尽量不让兵线亏经验。'
    ];
  }
  function visionTips(lane) {
    if (lane === 'jungle') return '打野的视野 = 线上队友的命：3 级前把河道蟹拿了（给河道视野），4 分钟起带扫描排对手河道眼，龙/先锋刷新前 30 秒提前占龙坑视野。';
    if (lane === 'support' || lane === 'bot') return '眼位三件套：河道草（防中野绕后）、三角草（防 3 级抓下）、龙坑口（小龙/先锋刷新前 30 秒）。没视野不压线过河道，辅助回城带真眼排对面河道眼。';
    if (lane === 'mid') return '视野放在河道两侧草丛（一侧真眼、一侧河道眼）：任意一侧眼消失 5 秒以上立刻 ping 边路；自己不要无视野压过河道中线。';
    return '三角草和河道入口是打野必经之路：河道的眼能看到对手打野动向；没有视野不压线过河道，血少直接回家别贪镀层。';
  }
  function summonTips(A, lane) {
    const s = A.sum || '';
    if (lane === 'jungle' || /惩戒/.test(s)) return `召唤师技能：${s || '闪现 + 惩戒'} —— 惩戒伤害要算准（河蟹/小龙/先锋拼惩前先看对手打野位置）；闪现用来穿墙抓人/逃跑，前期别乱交。`;
    if (/引燃/.test(s) && /传送/.test(s)) return `召唤师技能：${s} —— 带传送就多利用「回城补装再 T 回线」，也能 T 边路支援；带引燃则要在 2-3 级或 6 级算斩杀线打一波。`;
    if (/引燃/.test(s)) return `召唤师技能：${s} —— 引燃 = 斩杀线 + 重伤，算好对手血线与自己的爆发（下路 2 级/6 级，上路 3 级/6 级），先消耗再一套带走。`;
    if (/传送/.test(s)) return `召唤师技能：${s} —— 传送别只用来回线：兵线被推回时 T 边路支援或配合打野控龙更值。`;
    if (/屏障|治疗/.test(s)) return `召唤师技能：${s} —— 屏障/治疗是防越塔和反杀的关键，下路对拼时留给 ADC 血量 30% 的瞬间，别提前交。`;
    if (/疾跑/.test(s)) return `召唤师技能：${s} —— 疾跑适合追着打和逃命，等对手交完位移再开，别一开始就交。`;
    if (/虚弱/.test(s)) return `召唤师技能：${s} —— 虚弱专治对面 ADC/刺客突进：等他进场第一下普攻或大招时给，减攻速 + 减伤。`;
    return `召唤师技能：${s || '闪现 + 引燃/传送'} —— 闪现永远留给保命或关键击杀（闪现开团/闪现躲控），别用来蹭回线。`;
  }

  function laneTextbook(A, B, lane, overall, curated, rangeStr, duo) {
    const out = [];
    const lt = (L.textbook && L.textbook[lane]) || [];
    lt.forEach(x => out.push({ t: x.t, icon: x.icon || '◈', d: x.d, lane: true }));

    /* 射程与拉扯：具体到码数 */
    const bothMelee = !isRanged(A) && !isRanged(B);
    out.push({ t: bothMelee ? `近战对拼 · 起手与距离（${A.name} ${A.range} 码 vs ${B.name} ${B.range} 码）` : `卡射程与拉扯 · ${A.name} ${A.range} 码 vs ${B.name} ${B.range} 码`, icon: '➶', d: rangeStr });

    if (lane === 'jungle') {
      const ja = junglePlan(A), jb = junglePlan(B);
      out.push({ t: `${A.name} 打野路线（开局 ${ja.start}）`, icon: '❖', d: `清野路线：${ja.clear}。抓人节奏：${ja.gank}。${ja.note}` });
      out.push({ t: `对手 ${B.name} 的打野路线（开局 ${jb.start}）`, icon: '⚠', d: `清野路线：${jb.clear}。抓人节奏：${jb.gank}。应对：${jb.start === ja.start ? '同侧开野 → 3:30 河蟹可能撞面，先拉好惩戒血量；若他前期更强就错开半区' : '异侧开野 → 3 级前不会碰面，可以放心抓他不在的半区，河蟹在己方半区拿'}。` });
    } else {
      if (overall >= 0.45) out.push({ t: '兵线处理（优势）', icon: '☗', d: lane === 'bot' || lane === 'support' ? '推线压进塔吃镀层：ADC 补刀、辅助站侧前方给压力；推线前河道/三角草插眼防 3 级抓下，别在无视野时越塔。' : '优先推线抢 2 级，把兵线压进塔吃镀层或回家；推线前先在河道插眼防抓，别在无视野时越塔。' });
      else if (overall > -0.45) out.push({ t: '兵线处理（均势）', icon: '☗', d: lane === 'bot' || lane === 'support' ? '把兵线控在己方塔前，ADC 只补最后一下；对手推线就呼叫打野反蹲，辅助站 ADC 侧前方卡位。' : '把兵线控在己方塔前，只补最后一下；对手推线就呼叫打野反蹲，兵线进塔时别硬守残血兵。' });
      else out.push({ t: '兵线处理（劣势）', icon: '☗', d: lane === 'bot' || lane === 'support' ? '让兵线回推到你方半区，别越过河道；塔下补刀时辅助站 ADC 前面挡钩/消耗，血少直接回城。' : '让兵线回推到你方半区，必要时用技能清线；血量低直接回城，别为了几个兵送人头，塔皮让给对手也比送强。' });
      waveTips(lane).forEach((d, i) => out.push({ t: i === 0 ? '兵线细节' : '资源节奏', icon: i === 0 ? '☰' : '◈', d }));
    }
    // 换血
    const rA = isRanged(A), rB = isRanged(B);
    let trade;
    if (lane === 'jungle') trade = `野区遭遇：${A.name} 的起手是「${firstSkill(A)}」，${B.name} 是「${firstSkill(B)}」。遭遇时先看线上有没有线权（队友能不能先到），能打就先手打一套逼闪，打不过立刻交位移穿墙走，别在对手野区恋战。`;
    else if (duo) trade = `双人路换血 = 辅助先手/保护 + ADC 跟伤害：${isSupportChamp(A) ? `你（${A.name}）是辅助：找 ${B.name} 方 ADC 走位靠前或补刀僵直的瞬间先手，ADC 跟上伤害；技能空了立刻后撤。` : `你是 ADC：永远站在辅助身后一个身位，辅助控住/消耗到对手再上前跟伤害，别越过辅助去贪点。`}${A.range > B.range ? `你射程 ${A.range} 比对手 ${B.range} 远，补刀间隙卡射程偷点。` : (A.range < B.range ? `你射程 ${A.range} 比对手 ${B.range} 短，别在对手射程里补刀，等他技能/补刀僵直再上前。` : '')}`;
    else if (rA && !rB) trade = `${A.name} 手更长（${A.range} vs ${B.range}）：${B.name} 补刀时用普攻/远程技能消耗，保持一个身位以上距离；他交位移或控制前绝不贴脸。`;
    else if (!rA && rB) trade = `别被 ${B.name} 白白消耗：躲在小兵后面，等他交掉关键消耗技能（冷却通常 6-10 秒）再贴脸换血，打完立刻后撤，别在射程边缘来回晃。`;
    else if (['assassin', 'skirmisher'].includes(A.cls)) trade = `用位移先骗出 ${B.name} 的控制或护盾，再打「${firstSkill(A)}」起手的完整连招；一套打完就拉开等下一轮冷却，别无技能站撸。`;
    else if (['juggernaut', 'tank', 'vanguard'].includes(A.cls)) trade = `靠贴身持续输出换血：绕着对手走位躲技能方向（如外圈 Q、回旋镖），他交完爆发再追；别在技能真空期站桩对拼。`;
    else if (['burst', 'poke', 'battle', 'magesup', 'enchanter', 'catcher'].includes(A.cls)) trade = `以技能消耗为主：技能命中后再补普攻，控制/保命技能永远留给 ${B.name} 的突进；蓝量低于 30% 就收着打。`;
    else trade = `普攻间隙用技能取消后摇；换血后立刻后撤，别吃满 ${B.name} 的爆发连招，血量低于 60% 优先回城。`;
    out.push({ t: '换血方式', icon: '⚔', d: trade });

    out.push({ t: '视野与防抓', icon: '◎', d: visionTips(lane) });
    out.push({ t: '召唤师技能', icon: '✦', d: summonTips(A, lane) });
    if (lane === 'jungle') {
      out.push({ t: '控龙与资源节奏', icon: '◈', d: '河蟹约 3:30 → 小龙 5:00 → 巢虫/先锋刷新前 30 秒落位。打龙前先做三件事：① 把下路/中路兵线推出去 ② 回城买真眼 ③ 扫掉龙坑眼。能开龙但对手打野在另一侧时，先控龙再打团；对手在龙坑附近就不要硬开，先抓他落单的队友。' });
      out.push({ t: 'Gank 路线与抓人判断', icon: '◈', d: '抓人优先级：① 对手压线过河道且交了闪现/位移 ② 己方队友有稳定控制 ③ 对手血线低于 60%。绕后路线走三角草/隔墙位置，把对手往己方队友方向赶；抓不到就立刻回野区，别在线上分队友经验。' });
      if (overall >= 0.45) out.push({ t: '滚雪球方式', icon: '★', d: '拿到优势后：入侵对手野区抢 Buff → 控小龙/先锋 → 帮优势路越塔吃镀层；每次回城带真眼，把对手野区点亮。' });
      else if (overall <= -0.45) out.push({ t: '劣势止损', icon: '⛨', d: '别去对手野区硬碰：镜像开野换半区刷，优先控己方半区河蟹；线上被压就反蹲塔下而不是硬抓，等对手打野出现在另一侧再去控龙/偷野。' });
      else out.push({ t: '节奏选择', icon: '★', d: '均势局比谁先动：刷完第二组野就看线上有没有机会，没有就抢河蟹做视野；哪条线有控制/优势就去哪条，别把时间浪费在被压制的线上。' });
    } else {
      if (overall >= 0.45) out.push({ t: `越塔与斩杀 · ${A.name}`, icon: '☠', d: `想单杀先确认三件事：① 对手闪现是否交出 ② 对手打野位置（看小地图/眼）③ 自己血量 > 70%。满足后先用小技能磨到斩杀线，最后交「${firstSkill(A)}」/闪现收尾；越塔时先让兵线进塔，别自己先抗塔。` });
      else out.push({ t: `防越塔 · ${A.name}`, icon: '⛨', d: `对手有单杀能力时：血量保持 70% 以上、别把兵线压在对手塔前；召唤打野反蹲。被越塔时先交控制/位移拉开距离，跑不掉就换掉对面最脆的一个。` });
      out.push({ t: '回城时机', icon: '⌂', d: lane === 'support' ? `先帮 ADC 把兵线推到对手塔前再回城；回城必带真眼（控制守卫），第一次回家至少补出「${A.build && A.build.recall ? A.build.recall.n.split('+')[0].trim() : '第一件小件'}」+ 鞋子。` : `把兵线推到对手塔前再回城；第一次回家至少带出「${A.build && A.build.recall ? A.build.recall.n.split('+')[0].trim() : '第一件小件'}」，别空手回线被滚雪球。` });
    }
    // 双人路组合搭配
    if (duo && duo.A) {
      out.push({
        t: `${A.name} 的理想搭档（${duo.A.role} · ${duo.A.typeName}）`, icon: '♥',
        d: `${duo.A.typeDesc || ''} 推荐搭配：${duo.A.partners.map(p => `${(CHAMP_MAP[p.id] || {}).name || p.id}（${p.why}）`).join('；')}。`
      });
      out.push({
        t: `对手 ${B.name} 的组合特点（${duo.B.role} · ${duo.B.typeName}）`, icon: '⚠',
        d: `${duo.B.typeDesc || ''} 他的常见搭档：${duo.B.partners.map(p => `${(CHAMP_MAP[p.id] || {}).name || p.id}（${p.why}）`).join('；')}。`
      });
    }
    if (A.tips && A.tips.length) out.push({ t: `${A.name} 英雄要点`, icon: '★', d: A.tips.filter(t => t.length >= 14).slice(0, 3).join(' ') });
    if (A.tip) out.push({ t: '本命细节', icon: '✧', d: A.tip });
    if (curated && curated.mine) curated.mine.forEach((x, i) => out.push({ t: '精选对位细节 ' + (i + 1), icon: '◆', d: x }));
    return out;
  }

  function enemyNotes(A, B) {
    const arr = [];
    if (['vanguard', 'catcher', 'tank'].includes(B.cls)) arr.push(`${B.name} 有稳定先手控制（起手「${firstSkill(B)}」）：站位别压太前，留好闪现或位移躲关键技能。`);
    if (['assassin', 'skirmisher'].includes(B.cls)) arr.push(`${B.name} 机动与单点爆发强：血量低于 60% 时别给他单杀机会，保命技能别乱交。`);
    if (['poke', 'battle', 'magesup', 'burst'].includes(B.cls)) arr.push(`${B.name} 的消耗/爆发依赖技能：注意躲「${firstSkill(B)}」，抓他技能真空期反打。`);
    if (B.cls === 'marksman') arr.push(`${B.name} 射程 ${B.range}：${B.range > A.range ? `比你远 ${B.range - A.range} 码，别站在他射程里补刀，用技能补刀或让辅助给压力` : `比你近，卡射程消耗；别直线追，利用草丛视野贴近`}。`);
    if (['juggernaut'].includes(B.cls)) arr.push(`${B.name} 身板厚、持续作战强：别在技能真空期和他站撸，用拉扯和兵线磨血。`);
    if (B.cls === 'enchanter') arr.push(`${B.name} 自保与回复能力强：先逼出护盾/治疗，再打爆发。`);
    const extra = [];
    if (B.sp && B.sp.length) extra.push(`${B.name} 质变等级：${B.sp.map(s => 'L' + s.lv + ' ' + s.t).join('、')}——这些等级前尽量别给机会。`);
    if (B.item) extra.push(`${B.name} 出完「${B.item.n}」后质变：${B.item.d}`);
    return arr.concat(extra).slice(0, 4);
  }

  function phaseTextEarly(A, B, rows, lane, rangeStr, duo, jg) {
    const lv = i => `L${rows[i].lv}`;
    let lead;
    if (jg) lead = `野区 1v1：L1 ${A.lv[0]}:${B.lv[0]}、L3 ${A.lv[2]}:${B.lv[2]}、L6 ${A.lv[3]}:${B.lv[3]}（${A.name} vs ${B.name}）。`;
    else if (duo) lead = `1-3 级 2v2 强度：L1 ${A.lv[0]}:${B.lv[0]}、L2 ${A.lv[1]}:${B.lv[1]}、L3 ${A.lv[2]}:${B.lv[2]}——L2 是下路第一击杀窗口。`;
    else lead = `1-3 级 1v1 强度：L1 ${A.lv[0]}:${B.lv[0]}、L2 ${A.lv[1]}:${B.lv[1]}、L3 ${A.lv[2]}:${B.lv[2]}（${A.name} vs ${B.name}）。`;
    const sp = `你的质变等级：${(A.sp || []).map(s => 'L' + s.lv + ' ' + s.t).join('、') || 'L6'}；对手质变等级：${(B.sp || []).map(s => 'L' + s.lv + ' ' + s.t).join('、') || 'L6'}。`;
    const act = rows[0].winner === 'me' || rows[1].winner === 'me'
      ? `${A.name} 前期更主动：按等级逐级压（见上方逐级建议），别越塔送节奏。`
      : (rows[0].winner === 'foe' || rows[1].winner === 'foe' ? `${B.name} 前期更凶：先保血线吃经验，等 ${(A.sp || []).map(s => 'L' + s.lv).join('/') || 'L6'} 你的质变点再找机会。` : '前期均势：以补刀和兵线为主，谁先交关键技能谁亏。');
    return `${lead}${rangeStr.split('：')[0]}。${sp}${act}`;
  }

  function analyze(AId, BId, laneOverride) {
    const A = CHAMP_MAP[AId], B = CHAMP_MAP[BId];
    if (!A || !B) return null;
    const resolved = resolveLane(A, B, laneOverride);
    const lane = resolved.lane;
    const laneInfo = (L.meta && L.meta[lane]) || { name: K.lanes[lane], format: laneFormat(lane), icon: '◈', desc: '', tag: '', keys: [] };
    const curated = curatedFor(A, B);
    const muNotes = curated && curated.notes ? curated.notes : null;
    const rangeStr = rangeText(A, B);
    const duo = (lane === 'bot' || lane === 'support') ? duoInfo(A, B) : null;
    const jg = lane === 'jungle' ? jungleCompare(A, B) : null;

    const levelRows = LEVELS.map((Lv, i) => {
      const ap = A.lv[i], bp = B.lv[i];
      const diff = ap - bp;
      const winner = diff >= 5 ? 'me' : (diff <= -5 ? 'foe' : 'even');
      const aSp = (A.sp || []).find(s => s.lv === Lv.lv) || null;
      const bSp = (B.sp || []).find(s => s.lv === Lv.lv) || null;
      let who;
      if (winner === 'me') who = `${A.name} ${winWord(diff)}`;
      else if (winner === 'foe') who = `${B.name} ${winWord(diff)}`;
      else who = '双方接近';
      let note = null;
      if (muNotes && muNotes.lv && muNotes.lv[Lv.key]) note = muNotes.lv[Lv.key];
      return {
        lv: Lv.lv, short: Lv.short, name: Lv.name,
        aPow: ap, bPow: bp, diff, winner, who,
        aSpike: aSp, bSpike: bSp,
        advice: levelAdvice(A, B, Lv.lv, diff, aSp, bSp, lane, rangeStr, duo),
        note
      };
    });

    const w = [0.16, 0.14, 0.16, 0.20, 0.16, 0.18];
    const weighted = levelRows.reduce((s, r, i) => s + r.diff * w[i], 0);
    const overallRaw = clamp(weighted / 100 * 4.6 + muBase(A.cls, B.cls) * 0.22, -3.2, 3.2);
    let overall = curated ? curated.s : overallRaw;
    overall = clamp(overall, -3.4, 3.4);

    const d = i => levelRows[i].diff;
    const scale = v => clamp(v / 100 * 6.2 + overall * 0.28, -3.2, 3.2);
    const earlyScore = scale(d(0) * 0.25 + d(1) * 0.25 + d(2) * 0.35 + d(3) * 0.15);
    const midScore = scale(d(3) * 0.45 + d(4) * 0.55);
    const lateScore = scale(d(4) * 0.4 + d(5) * 0.6);

    const midBias = midScore + (d(3) * 0.45 + d(4) * 0.55) / 50 * 0.6;
    const lateBias = lateScore + (d(4) * 0.4 + d(5) * 0.6) / 50 * 0.6;
    const midText = `${jg ? '6 级' : '6-11 级'}对比：L6 ${levelRows[3].who}（${A.lv[3]}:${B.lv[3]}），L11 ${levelRows[4].who}（${A.lv[4]}:${B.lv[4]}）。装备质变：你「${A.item.n}」——${A.item.d}；对手「${B.item.n}」——${B.item.d}。${midBias >= 0.45 ? `推完线先动，把 ${A.item.n} 成型的那一波换成小龙/先锋或镀层。` : (midBias > -0.45 ? '谁先做出第一件成装谁掌握主动权：盯紧 6 级大招波与第一条小龙。' : `${B.name} 在这个阶段更舒服：兵线别过河，用视野拖住他的节奏，等你的质变等级。`)}`;
    const lateText = `16 级后期强度：${A.name} ${A.lv[5]} vs ${B.name} ${B.lv[5]}（${levelRows[5].who}）。${lateBias >= 0.45 ? `${A.name} 后期更占优：${K.classes[A.cls].strength}——抱团逼大龙，别给翻盘机会。` : (lateBias > -0.45 ? '后期基本五五开：谁先被开、谁闪现交得早决定团战，围绕大龙做视野打人数差。' : `${B.name} 后期更棘手（强度 ${B.lv[5]} vs ${A.lv[5]}）：${K.classes[B.cls].strength}——别和他单带对位，跟团逼大龙团，抓他队友落单，尽量在他接管比赛前结束。`)}`;

    const phases = [
      { key: 'early', lv: '1-5 级', title: jg ? '前期野区' : (duo ? '对线期 2v2' : '对线期'), sub: jg ? '开局 · 3 级窗口 · 河蟹' : (duo ? '抢 2 级 · 换血 · 兵线' : '抢等级 · 换血 · 控线'), score: earlyScore, label: phaseLabel(earlyScore), text: phaseTextEarly(A, B, levelRows, lane, rangeStr, duo, jg) },
      { key: 'mid', lv: '6-11 级', title: '节奏期', sub: jg ? 'Gank · 小龙 / 先锋' : '大招波 · 首件成装 · 资源团', score: midScore, label: phaseLabel(midScore), text: midText },
      { key: 'late', lv: '12 级+', title: '决胜期', sub: '团战 · 大龙 · 单带', score: lateScore, label: phaseLabel(lateScore), text: lateText }
    ];

    const winRate = clamp(Math.round(50 + overall * 10), 10, 90);
    const verdict = verdictOf(overall);

    const myBuild = A.build || null;
    const foeBuild = B.build || null;
    const itemRows = myBuild ? [
      { k: 'start', label: '出门装', n: myBuild.start.n, d: myBuild.start.d, icon: 'Ⅰ' },
      { k: 'recall', label: '第一次回家小件', n: myBuild.recall.n, d: myBuild.recall.d, icon: 'Ⅱ' },
      ...myBuild.core.map((c, i) => ({ k: 'core', label: i === 0 ? '第一件成装（质变点）' : '第' + ['一', '二', '三', '四'][i] + '件成装', n: c.n, d: c.d, icon: ['★', 'Ⅲ', 'Ⅳ', 'Ⅴ'][i], spike: i === 0 }))
    ] : [];
    const itemSpike = { n: A.item.n, d: A.item.d, t: '第一件成装' };
    const foeItemSpike = { n: B.item.n, d: B.item.d, t: '第一件成装' };
    const counterItems = myBuild ? [
      { k: 'vsAd', label: '针对高 AD / 普攻', n: myBuild.vsAd.n, d: myBuild.vsAd.d },
      { k: 'vsAp', label: '针对高 AP', n: myBuild.vsAp.n, d: myBuild.vsAp.d },
      { k: 'vsCC', label: '针对强控制', n: myBuild.vsCC.n, d: myBuild.vsCC.d },
      { k: 'vsHeal', label: '针对高回复', n: myBuild.vsHeal.n, d: myBuild.vsHeal.d }
    ] : [];
    const itemNote = muNotes && muNotes.item ? { who: muNotes.item[0], item: muNotes.item[1], text: muNotes.item[2] } : null;
    const pickCounter = B.dmg === 'ad' ? 'vsAd' : (B.dmg === 'ap' ? 'vsAp' : (B.cls === 'enchanter' || B.id === 'DrMundo' || B.id === 'Nasus' || B.id === 'Warwick' ? 'vsHeal' : 'vsCC'));

    const textbook = laneTextbook(A, B, lane, overall, curated, rangeStr, duo);
    const theirTips = curated && curated.theirs.length ? curated.theirs : [];

    return {
      A, B, lane, laneName: laneInfo.name, laneInfo, laneFormat: laneInfo.format,
      laneOptions: resolved.options, sharedLane: resolved.shared,
      curated: !!curated, hasNotes: !!muNotes,
      overall, overallRaw, winRate, verdict,
      levels: levelRows, phases,
      summary: buildSummary(A, B, overall, phases, curated, lane),
      rangeText: rangeStr, duo, jungle: jg,
      itemSpike, foeItemSpike, itemRows, counterItems, pickCounter, itemNote, foeBuild,
      textbook, theirTips, watch: enemyNotes(A, B),
      patchA: patchFor(A.id), patchB: patchFor(B.id)
    };
  }

  function winWord(diff) {
    if (diff >= 12) return '明显更强';
    if (diff >= 5) return '更强';
    if (diff > -5) return '接近';
    if (diff > -12) return '更强';
    return '明显更强';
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
  function buildSummary(A, B, overall, phases, curated, lane) {
    if (curated) return curated.why;
    const p = phases.map(x => x.label.t);
    const trend = `前期${p[0]}、中期${p[1]}、后期${p[2]}`;
    const head = lane === 'jungle' ? '野区对位' : (lane === 'bot' || lane === 'support' ? '下路 2v2 对位' : '对线对位');
    const rangeBit = isRanged(A) && isRanged(B) && Math.abs(A.range - B.range) >= 25 ? `${A.range > B.range ? A.name : B.name} 射程远 ${Math.abs(A.range - B.range)} 码，拉扯与卡射程是这局的关键；` : '';
    if (overall >= 1.2) return `${head}整体${verdictOf(overall).t}（${trend}）：${rangeBit}${A.name} 要主动打节奏，把优势换成镀层、小龙和装备；${B.name} 想翻盘只能靠稳健发育拖后期或呼叫打野。`;
    if (overall >= 0.45) return `${head}整体${verdictOf(overall).t}（${trend}）：${rangeBit}${A.name} 细节做好就能滚雪球，重点是抢等级与兵线；${B.name} 容错更低，别给他抓到失误。`;
    if (overall > -0.45) return `${head}整体${verdictOf(overall).t}（${trend}）：${rangeBit}双方各有强势等级，胜负取决于兵线处理、技能命中率和打野节奏，谁先犯错谁被滚雪球。`;
    if (overall > -1.2) return `${head}整体${verdictOf(overall).t}（${trend}）：${rangeBit}${B.name} 略占主动，${A.name} 要稳线发育、避免被单杀，靠中后期团战找机会。`;
    return `${head}整体${verdictOf(overall).t}（${trend}）：${rangeBit}${B.name} 在多个等级段都更强势，${A.name} 要苟住等级、呼叫打野反蹲，尽量别让节奏被带走。`;
  }

  /* ---------------- 版本速报 ---------------- */
  function patchFor(id) {
    if (!P || !P.champions) return null;
    return P.champions.find(c => c.id === id) || null;
  }
  function patchList() { return P || { patch: '', source: '', champions: [], others: [], statChanges: [] }; }

  window.LOL_ENGINE = {
    analyze, champions: D.champions, champMap: CHAMP_MAP, classes: K.classes, lanes: K.lanes, dmgText: DMG_TEXT,
    version: D.version, classOrder: CLASS_ORDER, levels: LEVELS, phaseLabel, patchFor, patchList, isSupportChamp, laneDefault, laneOrder: LANE_ORDER
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = window.LOL_ENGINE;
})();
