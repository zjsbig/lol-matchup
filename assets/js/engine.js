/* 对位分析引擎 v3：分路感知（上路 1v1 / 打野野区对位 / 中路 1v1 / 下路双人路 / 辅助双人路）
   + 分等级强度、射程拉扯、质变点、出装路线、分路教科书 */
(function () {
  'use strict';
  const K = window.LOL_KNOWLEDGE;
  const D = window.LOL_DATA;
  const L = window.LOL_LANE || { meta: {}, textbook: {}, adc: {}, junglePlans: {}, duoRules: {} };
  const P = window.LOL_PATCH || null;
  const META_POS = { top: 'top', jungle: 'jungle', mid: 'mid', bot: 'adc', support: 'support' };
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

  function getMeta() { return window.LOL_META || null; }
  function metaOf(id, lane) {
    const M = getMeta();
    const c = M && M.champions && M.champions[id];
    if (!c) return null;
    const want = META_POS[lane] || lane;
    return c[want] || null;
  }
  function metaItemName(id) {
    const M = getMeta();
    return (M && M.items && M.items[id]) || '';
  }
  function metaSpellName(key) {
    const M = getMeta();
    return (M && M.spells && M.spells[key]) || key;
  }
  function directMetaWin(A, B, lane) {
    const mA = metaOf(A.id, lane), mB = metaOf(B.id, lane);
    if (mA && mA.mu && mA.mu[B.id]) {
      return { win: mA.mu[B.id][0], games: mA.mu[B.id][1] || 0 };
    }
    if (mB && mB.mu && mB.mu[A.id]) {
      return { win: Number((1 - mB.mu[A.id][0]).toFixed(4)), games: mB.mu[A.id][1] || 0 };
    }
    const find = (m, id, invert) => {
      if (!m) return null;
      const w = (m.weak || []).find(x => x.id === id);
      if (w) return { win: invert ? 1 - w.win : w.win, games: w.games || 0 };
      const s = (m.strong || []).find(x => x.id === id);
      if (s) return { win: invert ? 1 - s.win : s.win, games: s.games || 0 };
      return null;
    };
    return find(mA, B.id, false) || find(mB, A.id, true);
  }
  // 常见第一件成装 -> 真实合成小件映射（避免给 AP/坦克推战士小件）
  const ITEM_RECALL_MAP = {
    '3078': { n: '耀光 + 净蚀 / 速度之靴', d: '先做耀光触发咒刃爆发，再补净蚀与草鞋合三相之力' },
    '3152': { n: '海克斯科技发电机 + 燃烧宝石 / 速度之靴', d: '先做海克斯发电机补爆发与法强，再补血量/技能急速合火箭腰带' },
    '4633': { n: '幽魂面具 + 恶魔法典 / 速度之靴', d: '先做幽魂面具撑血量与法强，合成裂隙制造者' },
    '6653': { n: '幽魂面具 + 命定灰烬 / 速度之靴', d: '先做命定灰烬/幽魂面具提升清线与持续灼烧，合成兰德里的折磨' },
    '3068': { n: '斑比的熔渣 + 锁子甲 / 速度之靴', d: '先做斑比的熔渣加快清线与灼烧，再补护甲合日炎圣盾' },
    '3084': { n: '巨人腰带 + 晶体护腕 / 速度之靴', d: '先撑血量与回复小件，尽早合出心之钢叠层' },
    '6692': { n: '考尔菲德的战锤 + 十字镐 / 速度之靴', d: '先做攻击力与技能急速小件，合成星蚀' },
    '3142': { n: '锯齿短匕 + 速度之靴', d: '先做锯齿短匕拉满前期穿甲爆发，合成幽梦之灵' },
    '6631': { n: '提亚马特 + 净蚀 / 速度之靴', d: '先做提亚马特提升清线与换血，合成挺进破坏者' },
    '3071': { n: '净蚀 + 燃烧宝石 / 速度之靴', d: '先做血量与攻击力小件，合成黑色切割者' },
    '3153': { n: '吸血鬼节杖 + 反曲之弓 / 速度之靴', d: '先补吸血或攻速小件撑续航与对拼，合成破败王者之刃' },
    '6610': { n: '掘道钻头 + 考尔菲德的战锤 / 速度之靴', d: '先做血量与攻击力小件，合成焚天强化首下暴击回血' },
    '3074': { n: '提亚马特 + 吸血鬼节杖 / 速度之靴', d: '先做提亚马特清线与吸血小件，合成贪欲九头蛇' },
    '3748': { n: '提亚马特 + 巨人腰带 / 速度之靴', d: '先做提亚马特与血量小件，合成巨型九头蛇' },
    '6672': { n: '斥候弹弓 + 正午箭袋 / 反曲之弓', d: '先做攻速与攻击力小件，合成海妖杀手' },
    '6676': { n: '锯齿短匕 + 十字镐 / 速度之靴', d: '先做穿甲与攻击力小件，合成收集者' },
    '3032': { n: '暴风之剑 + 斥候弹弓 / 速度之靴', d: '优先攒暴风之剑拉高前期伤害，合成育恩塔尔荒野箭' },
    '3087': { n: '斥候弹弓 + 十字镐 / 速度之靴', d: '先做清线与攻速小件，合成斯塔缇克电刃' },
    '3508': { n: '考尔菲德的战锤 + 耀光 / 速度之靴', d: '先做耀光/战锤补技能循环与蓝量，合成夺萃之镰' },
    '3118': { n: '遗失的章节 + 速度之靴', d: '优先做遗失的章节解决蓝量与清线，合成残疫' },
    '6655': { n: '遗失的章节 + 速度之靴', d: '优先做遗失的章节解决蓝量与消耗，合成卢登的回声' },
    '2503': { n: '遗失的章节 + 命定灰烬 / 速度之靴', d: '先做遗失的章节或命定灰烬强化清线，合成黯炎火炬' },
    '6657': { n: '万世催化石 + 爆裂魔杖 / 速度之靴', d: '先做万世催化石撑血蓝续航，尽早合出时光之杖叠层' },
    '3115': { n: '反曲之弓 + 爆裂魔杖 / 速度之靴', d: '先做攻速或法强小件，合成纳什之牙' },
    '3100': { n: '耀光 + 以太精魂 / 速度之靴', d: '先做耀光强化普攻爆发，合成巫妖之祸' },
    '3146': { n: '海克斯科技发电机 + 吸血鬼节杖 / 速度之靴', d: '先做海克斯发电机补爆发，合成海克斯科技枪刃' },
    '3003': { n: '女神之泪 + 遗失的章节', d: '尽早买女神之泪叠蓝量，补遗失的章节合大天使之杖' },
    '3004': { n: '女神之泪 + 考尔菲德的战锤', d: '尽早买女神之泪叠层，补攻击力小件合魔宗' },
    '6697': { n: '锯齿短匕 + 考尔菲德的战锤 / 速度之靴', d: '先做穿甲与攻击力小件，合成狂妄滚雪球' },
    '6698': { n: '提亚马特 + 锯齿短匕 / 速度之靴', d: '先做穿甲或提亚马特加快清线与秒杀，合成亵渎九头蛇' },
    '6699': { n: '锯齿短匕 + 残暴之力 / 速度之靴', d: '先做穿甲小件，合成电震涡流剑' },
    '3190': { n: '燃烧宝石 + 军团圣盾小件 / 速度之靴', d: '先补双抗与血量小件，合成钢铁烈阳之匣' },
    '3050': { n: '冰川圆盾 + 燃烧宝石 / 速度之靴', d: '先补护甲与技能急速小件，合成基克的聚合' },
    '6617': { n: '燃烧宝石 + 禁忌雕像 / 速度之靴', d: '先做治疗护盾强度与急速小件，合成月石再生器' },
    '2065': { n: '以太精魂 + 燃烧宝石 / 速度之靴', d: '先做移速与技能急速小件，合成舒瑞娅的战歌' },
    '4005': { n: '恶魔法典 + 仙女护符 / 速度之靴', d: '先做回蓝与法强小件，合成帝国指令' },
    '6662': { n: '耀光 + 锁子甲 / 速度之靴', d: '先做耀光或护甲小件，合成冰脉护手' },
    '2502': { n: '锁子甲 + 巨人腰带 / 速度之靴', d: '先做护甲与血量小件，合成无终恨意' },
    '3110': { n: '守望者铠甲 + 冰川圆盾 / 速度之靴', d: '先做守望者铠甲克制敌方普攻，合成冰霜之心' },
    '2504': { n: '负极斗篷 + 幽魂斗篷 / 速度之靴', d: '先做魔抗小件稳线，合成败魔' },
    '3161': { n: '考尔菲德的战锤 + 掘道钻头 / 速度之靴', d: '先做攻击力与血量小件，合成朔极之矛' },
    '3181': { n: '掘道钻头 + 十字镐 / 速度之靴', d: '先做血量与攻击力小件，合成破舰者' },
    '4645': { n: '海克斯科技发电机 + 无用大棒 / 速度之靴', d: '先做法穿与法强小件，合成影焰' },
    '4646': { n: '海克斯科技发电机 + 以太精魂 / 速度之靴', d: '先做爆发与移速小件，合成风暴狂涌' }
  };
  function recallForItem(c, m, lane) {
    if (lane === 'jungle') return { n: '升级打野宠物 + 速度之靴 + 控制守卫', d: '第一次回家优先升级打野宠物（提升刷野与惩戒伤害）+ 草鞋；每次出门带真眼' };
    if (lane === 'support') return { n: '升级云游图鉴 + 速度之靴 + 控制守卫', d: '云游图鉴优先升级，回城必带真眼排河道与三角草视野' };
    const firstId = m && m.core && m.core[0] && m.core[0].ids && m.core[0].ids[0];
    if (firstId && ITEM_RECALL_MAP[firstId]) return ITEM_RECALL_MAP[firstId];
    if (firstId) {
      const firstName = metaItemName(firstId);
      if (c.dmg === 'ap') return { n: `增幅典籍 / 爆裂魔杖 + 速度之靴`, d: `先做「${firstName || '第一件法装'}」的法强/血量小件与草鞋` };
      if (c.cls === 'tank' || c.cls === 'vanguard') return { n: `红水晶 + 布甲/抗魔斗篷 + 速度之靴`, d: `先做「${firstName || '第一件防装'}」的抗性与血量小件` };
      if (c.cls === 'marksman') return { n: `十字镐 / 斥候弹弓 + 速度之靴`, d: `先做「${firstName || '第一件成装'}」的攻击/攻速小件` };
      return { n: `长剑 / 考尔菲德的战锤 + 速度之靴`, d: `先做「${firstName || '第一件成装'}」的合成小件与草鞋` };
    }
    if (c.build && c.build.recall) {
      // 防止静态模板给 AP/坦克错配物理战士小件
      if (c.dmg === 'ap' && /净蚀|战锤|长剑|十字镐/.test(c.build.recall.n)) {
        return { n: '红水晶 / 增幅典籍 + 速度之靴', d: '先做法系/血量小件与草鞋，避免错买物理小件' };
      }
      return { n: c.build.recall.n, d: c.build.recall.d };
    }
    return { n: '第一件成装小件 + 速度之靴', d: '先做核心成装的小件' };
  }
  function activeItem(c, lane) {
    const m = metaOf(c.id, lane);
    if (m && m.core && m.core[0] && m.core[0].ids && m.core[0].ids.length) {
      const id = m.core[0].ids[0];
      const n = metaItemName(id);
      if (n) return { id, n, d: 'OP.GG 同分路使用率最高的第一件成装，出完进入发力期', og: true };
    }
    return { id: null, n: (c.item && c.item.n) || '第一件成装', d: (c.item && c.item.d) || '出完第一件成装进入强势期', og: false };
  }
  function activeSumms(c, lane) {
    const m = metaOf(c.id, lane);
    if (m && m.spells && m.spells.length && m.spells[0].s) {
      const t = m.spells[0].s.map(k => metaSpellName(k)).filter(Boolean).join(' + ');
      if (t) return t;
    }
    return cleanSumms(c, lane);
  }
  function hasTeleport(c, lane) { return /传送/.test(activeSumms(c, lane)); }
  function firstLevelSkill(c, lane) {
    const m = metaOf(c.id, lane);
    if (m && m.skill && m.skill.first3) {
      const lv1 = m.skill.first3[0];
      // 尝试在 combo 中找到同按键的技能名
      const segs = String(c.combo || '').split('→').map(s => s.trim());
      const hit = segs.find(s => new RegExp('^' + lv1 + '\\b|^' + lv1 + '[^A-Za-z]').test(s));
      if (hit) return `1 级学 ${hit}（前三级 ${m.skill.first3}）`;
      return `1 级主学 ${lv1} 技能（前三级 ${m.skill.first3}）`;
    }
    return firstSkill(c);
  }

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function isRanged(c) { return c.range > 300; }
  function firstSkill(c) { return (c.combo || '').split('→')[0].trim() || '核心技能'; }
  function laneSpikes(c, lane) {
    const raw = c.sp || [];
    if (lane === 'jungle') return raw;
    return raw.filter(s => !/入侵|抓人|反野|野区|河蟹|打野/.test((s.t || '') + (s.d || '')));
  }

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

  /* ---------------- 分路强度模型：同一英雄在不同分路的强度不同 ----------------
     上路：长线 1v1，看近战对拼、持续换血与单带；
     中路：短线，看清线速度、技能消耗与游走支援；
     打野：不看补刀/换血，看刷野速度、野区单挑、3 级抓人与控资源。 */
  function lanePower(c, lane, i) {
    const base = c.lv[i] != null ? c.lv[i] : 60;
    if (lane !== 'top' && lane !== 'mid' && lane !== 'jungle') return base;
    let adj = 0;
    const cls = c.cls;
    const ranged = isRanged(c);
    const has = c.lanes.includes(lane);
    if (lane === 'jungle') {
      adj += has ? 4 : -5;
      if (i <= 1) {
        if (['skirmisher', 'assassin'].includes(cls)) adj += 6;
        else if (['juggernaut', 'tank', 'vanguard'].includes(cls)) adj += 2;
        else adj -= 6;
        if (ranged) adj -= 3;
        if (c.dmg === 'ap') adj -= 1;
      } else if (i === 2) {
        if (['skirmisher', 'assassin', 'vanguard', 'tank'].includes(cls)) adj += 5;
        else if (['mage', 'poke', 'marksman', 'enchanter'].includes(cls)) adj -= 5;
        if (ranged) adj -= 2;
      } else if (i === 3) {
        if (['tank', 'vanguard', 'skirmisher'].includes(cls)) adj += 3;
        else if (['enchanter', 'poke'].includes(cls)) adj -= 4;
        else adj += 1;
      } else {
        if (['tank', 'vanguard', 'juggernaut'].includes(cls)) adj += 4;
        else if (['skirmisher', 'assassin', 'battle'].includes(cls)) adj += 2;
        else if (['enchanter', 'poke', 'mage'].includes(cls)) adj -= 2;
        else adj += 1;
      }
    } else if (lane === 'mid') {
      adj += has ? 3 : -3;
      if (i <= 2) {
        if (['mage', 'burst', 'poke', 'assassin'].includes(cls)) adj += 4;
        else if (cls === 'marksman') adj += 2;
        else if (['tank', 'juggernaut', 'vanguard'].includes(cls)) adj -= 3;
        if (ranged) adj += 2;
      } else if (i === 3) {
        if (['burst', 'assassin', 'mage'].includes(cls)) adj += 3;
        else if (['skirmisher', 'battle'].includes(cls)) adj += 1;
      } else {
        if (['mage', 'burst', 'marksman'].includes(cls)) adj += 2;
        else if (['juggernaut', 'tank'].includes(cls)) adj -= 1;
      }
    } else {
      adj += has ? 3 : -3;
      if (i <= 2) {
        if (['juggernaut', 'skirmisher', 'tank'].includes(cls)) adj += 3;
        else if (['marksman', 'poke', 'mage', 'enchanter'].includes(cls)) adj -= 3;
      } else if (i >= 4) {
        if (['skirmisher', 'juggernaut', 'marksman'].includes(cls)) adj += 2;
        else if (['enchanter', 'poke'].includes(cls)) adj -= 2;
      }
    }
    return clamp(Math.round(base + adj), 25, 99);
  }

  function cleanSumms(c, lane) {
    let parts = String(c.sum || '').split('/').map(x => x.trim()).filter(Boolean);
    if (lane === 'jungle') {
      const hasSmite = parts.some(x => /惩戒/.test(x));
      const rest = parts.filter(x => !/惩戒/.test(x));
      const first = rest.find(x => /闪现/.test(x)) || '闪现';
      return `${first} + 惩戒${hasSmite ? '' : '（打野必带）'}`;
    }
    parts = parts.filter(x => !/惩戒/.test(x));
    return parts.join(' / ') || '闪现 + 引燃';
  }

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
    enchanter: [['Ashe', '减速 + 长手，护盾下盲目风筝'], ['KogMaw', '四保一体系核心，护盾下站桩融化前排'], ['Jinx', '后期大核，保护到位就能收割'], ['Vayne', '前期弱，需要保护拖到三件套']],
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
        role: '下路射手', type: 'adc', typeName: adc.type,
        typeDesc: `${c.name}（${adc.type}），射程 ${c.range}。${adc.note}`,
        partners: adc.best.map(([id, why]) => ({ id, why })),
        note: adc.note
      };
    }
    // 非常规下路英雄
    return {
      role: c.lanes.includes('bot') ? '下路射手' : '下路', type: 'adc', typeName: `${K.classes[c.cls].name}下路`,
      typeDesc: `${c.name} 走下的打法：${c.tip || ''}`,
      partners: (SUP_TYPE_ADCS.enchanter || []).slice(0, 3).map(([id, why]) => ({ id, why })),
      note: `${c.name} 并非常规 下路射手，走下路更依赖组合搭配与前期节奏。`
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
    const clear = isAp && !isEarly ? '蓝野区增益 → 三狼 → F6 → 红野区增益 → 河蟹（3:30）' : '红野区增益 → F6 → 三狼 → 蓝野区增益 → 河蟹（3:30）';
    const 游走抓人 = isTank ? '3 级看边路压线情况给控制，6 级后配合队友开团/控龙' : (isEarly ? '3 级抓压线过深的边路或反野，6 级后找机会单抓' : '3 级抓有控制的边路，6 级后配合大招节奏');
    const note = `${c.name}：核心连招 ${c.combo || '—'}；质变点在 L${(c.sp && c.sp[0] ? c.sp[0].lv : 6)}（${(c.sp && c.sp[0] ? c.sp[0].t : '六级质变')}），${c.tip || ''}`;
    return { start, clear, 游走抓人, note };
  }
  function jungleCompare(A, B) {
    const ja = junglePlan(A), jb = junglePlan(B);
    const aa = lanePower(A, 'jungle', 0) + lanePower(A, 'jungle', 1) + lanePower(A, 'jungle', 2);
    const bb = lanePower(B, 'jungle', 0) + lanePower(B, 'jungle', 1) + lanePower(B, 'jungle', 2);
    const early = aa - bb;
    let tip;
    if (early >= 12) tip = `野区 1v1：${A.name} 前期明显更强（1-3 级野区强度 ${aa} vs ${bb}）——可以主动入侵 ${B.name} 的野区、抢河蟹，逼他换半区刷。`;
    else if (early <= -12) tip = `野区 1v1：${B.name} 前期更强（${bb} vs ${aa}）——${A.name} 别在河道/野区单挑，镜像开野、错开路线刷，尽量在 ${B.name} 抓另一路时偷他的野。`;
    else tip = `野区 1v1：双方前期强度接近（${aa} vs ${bb}）——开局镜像刷野、先到河蟹的人拿主动权，谁先在边路打人数差谁滚雪球。`;
    return { A: ja, B: jb, earlyTip: tip };
  }

  /* ---------------- 射程与拉扯（仅在射程差 >= 50 码时给具体拉扯细节，避免 25 码形式化编造） ---------------- */
  function rangeText(A, B) {
    const rA = isRanged(A), rB = isRanged(B), d = A.range - B.range;
    if (rA && rB) {
      if (Math.abs(d) >= 50) {
        const hi = d > 0 ? A : B, lo = d > 0 ? B : A, gap = Math.abs(d);
        return `${hi.name} 射程 ${hi.range} 码，${lo.name} 射程 ${lo.range} 码，${hi.name} 拥有 ${gap} 码显著射程优势：${hi.name} 可在对手补刀抬手瞬间进行免费普攻消耗；${lo.name} 单靠普攻交换处于劣势，需依靠技能消耗、位移或队友先手缩短距离后再反打。`;
      }
      return `双方射程接近（${A.name} ${A.range} 码 vs ${B.name} ${B.range} 码，差距不足 50 码）：射程不构成决定性差距，换血胜负主要取决于补刀抬手时机、技能命中率与兵线位置。`;
    }
    if (rA && !rB) return `${A.name} 为 ${A.range} 码远程，${B.name} 为 ${B.range} 码近战：${B.name} 每次补刀都必须靠近兵线，${A.name} 应站在兵线侧后在其补刀抬手瞬间用普攻与技能消耗；盯紧 ${B.name} 的突进或拉人技能（${firstSkill(B)}），一旦其交位移贴身立刻后撤拉开，避免原地持续普攻交换。`;
    if (!rA && rB) return `${B.name} 为 ${B.range} 码远程，${A.name} 为 ${A.range} 码近战：补刀时贴着兵线两侧走位规避直线技能，等 ${B.name} 交出关键消耗或保命技能后再贴身打满一套；贴身之后其射程优势将大幅削弱。`;
    return `双方均为近战（${A.name} ${A.range} 码 vs ${B.name} ${B.range} 码）：优先争夺 2 级与先手换血权——${A.name} 起手技能为「${firstSkill(A)}」，${B.name} 起手技能为「${firstSkill(B)}」，打完一套技能立刻撤出敌方小兵仇恨范围。`;
  }

  /* ---------------- 逐级建议 ---------------- */
  function levelAdvice(A, B, level, diff, aSp, bSp, lane, rTxt, duo, jg) {
    const me = diff >= 5, foe = diff <= -5;
    const ra = isRanged(A), rb = isRanged(B);
    const strong = Math.abs(diff) >= 12;
    const aItemObj = activeItem(A, lane);
    const bItemObj = activeItem(B, lane);
    const aItem = aItemObj.n;
    const bItem = bItemObj.n;
    const tpA = hasTeleport(A, lane);
    const sumA = activeSumms(A, lane);
    const lv1SkillA = firstLevelSkill(A, lane);
    const tpOrRoam = tpA ? '带传送可清线 T 边路支援' : (/引燃/.test(sumA) ? '带引燃算好斩杀线与重伤压制' : (/疾跑|幽灵疾步/.test(sumA) ? '留疾跑拉扯追击或支援河道' : '清完线可往河道/先锋靠'));
    const isDuo = lane === 'bot' || lane === 'support';
    const meSup = isDuo && duo && duo.A && duo.A.role === '辅助';
    const foeSup = isDuo && duo && duo.B && duo.B.role === '辅助';
    const who = meSup ? '你' : (foeSup ? B.name : '你方 下路射手');
    const jpA = jg ? junglePlan(A) : null;
    const jpB = jg ? junglePlan(B) : null;

    if (level === 1) {
      if (jg) {
        return (me ? '1 级野区：你单挑与清野更强，' : (foe ? `1 级野区：${B.name} 单挑更强，` : '1 级野区：双方接近，'))
          + `开局 ${jpA.start}，按「${jpA.clear}」刷第一轮；${me ? `抢完第一组野可以看 ${B.name} 的开局方向，找机会反他一组小野` : (foe ? `避开 ${B.name} 的开局半区，先保自己野区到 3 级` : '先抢刷野速度，别在 1 级无意义缠斗')}。`;
      }
      if (isDuo) {
        if (me) return `${strong ? '你方 1 级明显更强' : '你方 1 级略占上风'}：${meSup ? '你是辅助——站外侧草丛/兵线侧翼给压力，先不出钩，等 下路射手 补刀僵直再上前消耗' : '你是 下路射手——卡射程补刀顺带普攻消耗对手，辅助站侧前方；能抢 2 级就一起推第一波兵'}。`;
        if (foe) return `${strong ? B.name + ' 方 1 级明显更强' : B.name + ' 方 1 级略占上风'}：站塔前等兵线，${meSup ? '你别先交控制/保护，站 下路射手 侧前方挡技能' : '稳健补尾刀，保持安全站位防范敌方先手控制与远程消耗'}。`;
        return '1 级双方接近：先看对手辅助类型与前排站位，补刀为主；能抢 2 级就一起推线，不能抢就站塔前。';
      }
      if (lane === 'mid') {
        if (!ra && !rb) {
          if (me) return `${strong ? '你 1 级近战对拼明显更强' : '你 1 级换血略占优'}：建议 ${lv1SkillA}，站在兵线前压制 ${B.name} 补刀，他上前补近战兵就打一套先手。`;
          if (foe) return `${strong ? B.name + ' 1 级对拼更凶' : B.name + ' 1 级略占上风'}：别在兵堆里和他站撸，用技能补尾刀，等兵线回推到己方塔前吃经验。`;
          return `1 级双近战均势：先看对手第一个技能，建议 ${lv1SkillA}，在对手补刀抬手时换血，打完立刻拉出小兵仇恨。`;
        }
        if (me) return `${strong ? '你 1 级线权明显更强' : '你 1 级线权略占优'}：${ra && !rb ? `你 ${A.range} 码远程打 ${B.range} 码近战，站在兵线侧后压制，他补近战兵就 A + 技能消耗。` : (!ra && rb ? `你近战 ${A.range} 对 ${B.name} ${B.range} 码远程：躲小兵后保血量，等他交掉消耗技能再贴脸换血。` : `建议 ${lv1SkillA}，边清兵边压血线，率先抢到 2 级。`)}`;
        if (foe) return `${strong ? B.name + ' 1 级线权明显更强' : B.name + ' 1 级线权略占优'}：让兵线回推，塔前用技能补尾刀；${rb && !ra ? `别走进他 ${B.range} 码射程内吃免费普攻，保住血量等 3 级技能齐全。` : `别站着和他对点，等他技能空窗再补刀。`}`;
        return `1 级中路均势：${ra ? '以稳定补刀与消耗为主，抢先拿到 2 级线权' : '稳住血量吃经验，别为了 1 个远程兵掉三分之一血'}。`;
      }
      // 上路（以及未走双人路的单线兜底）
      if (me) return `${strong ? '你 1 级就明显更强' : '你 1 级略占上风'}：${ra && rb ? `你射程 ${A.range} vs 对手 ${B.range}，${A.range > B.range ? '站在 ' + (B.range + 15) + '-' + A.range + ' 码之间，对手补刀就 A+技能偷血，他往前一步你退一步' : '别让对手卡射程白点，躲小兵后面，等他补刀僵直再上前'}。` : (ra && !rb ? `你 ${A.range} 码远程打他 ${B.range} 码近战：站在兵线后消耗，他补刀就 A，他贴脸就退。` : (!ra && rb ? `你 1 级换血更硬但手短（${A.range} vs ${B.range}）：别被白点，站在兵后/草丛边缘，等他交掉消耗技能或上前补刀时贴脸打一套，打完立刻退。` : `建议 ${lv1SkillA}，抢线权压他补刀。`))}`;
      if (foe) return `${strong ? B.name + ' 1 级明显更强' : B.name + ' 1 级略占上风'}：${ra && rb ? `${B.name} 射程 ${B.range} vs 你 ${A.range}，${B.range > A.range ? `别走进他 ${B.range} 码的普攻距离，站在兵后只补尾刀，等他技能/补刀僵直再靠近` : `你射程更长，但 1 级你伤害/技能更弱，先用射程补刀别硬拼`}。` : (!ra && rb ? `对手 ${B.range} 码远程：站兵线后吃经验，别为了补刀被 A 到，等 2-3 级技能齐全再找机会` : (ra && !rb ? `别看对手是近战就压线：他 1 级换血更凶，保持射程边缘补刀，别让他贴到脸上` : `别硬抢线，用技能补尾刀，让他先推线你塔前吃`))}`;
      return '1 级双方接近：先看清对手第一个技能与符文，上路长线以补刀为主，别在兵堆里持续普攻交换，也别第一波就把线推到对手塔前。';
    }
    if (level === 2) {
      if (jg) {
        if (me) return `2 级：你的第一个抓人窗口——${jpA.start}开局的红/蓝野区增益 让你 2 级就有黏人或爆发，看中路/边路谁压线过河，从河道草绕后抓一波，逼出闪现就是赚。`;
        if (foe) return `2 级：${B.name}（${jpB.start}）2 级就可能抓人，线上队友压线时提前 ping 退；你自己先刷完第二组野到 3 级，别被反野。`;
        return '2 级：双方都可能在 2 级抓人——先看两边线上兵线位置，谁压线谁危险；没机会就继续刷到 3 级抢河蟹。';
      }
      if (isDuo) {
        if (me) return `2 级是下路第一击杀窗口：${meSup ? `你是辅助——和 下路射手 一起清完第一波兵抢到 2 级，你负责先手控/钩/突进对面 下路射手，让 下路射手 立刻跟伤害 + 引燃` : `你方强度更高——和辅助一起推完第一波兵抢 2 级，辅助先手控/钩/突进，你立刻跟伤害 + 引燃`}，逼闪甚至拿一血。`;
        if (foe) return `2 级 ${who}更凶${foeSup ? '（硬开/先手型辅助最强的时间点）' : ''}：别让他们先到 2 级——一起推线抢 2，抢不到就退回塔前；${meSup ? '你站 下路射手 侧前方卡位，钩/控冷却时别硬吃对面先手，把保护技能/闪现留给 下路射手' : '注意借兵线掩体防范先手控制，补刀时切忌孤身压前'}。`;
        return `2 级五五开：谁先清完第一波兵谁先到 2 级、谁先手成功谁拿线权；${meSup ? '你先手前先确认 下路射手 能跟上伤害' : '辅助先手前确认 下路射手 能跟上伤害'}。`;
      }
      if (lane === 'mid') {
        if (!ra) {
          if (me) return `${strong ? '2 级你是近战爆发强势点' : '2 级你换血稍占上风'}：抢到 2 级立刻利用多一个技能找机会打一套${aSp ? '（' + aSp.t + '）' : ''}，打完立刻拉出兵线防反打。`;
          if (foe) return `2 级 ${B.name} 更主动${bSp ? '（' + bSp.t + '）' : ''}：把血线保在 75% 以上，用技能补尾刀，等 3 级技能齐全再找贴脸窗口。`;
          return '2 级均势：双方都在等 3 级完整连招，先保证血量健康，别在技能冷却时硬吃对手一套。';
        }
        if (me) return `${strong ? '2 级你压制力明显占优' : '2 级你稍占主动'}：抢到 2 级用技能压血线或推线进塔，压出河道视野优势；注意单侧河道草丛防打野 2 级绕中。`;
        if (foe) return `2 级 ${B.name} 换血/清线更主动${bSp ? '（' + bSp.t + '）' : ''}：塔前用技能补刀稳血，他进河道消失立刻 ping 边路。`;
        return '2 级均势：谁先到 2 级谁先手打一套消耗，控制好蓝量与兵线位置，准备 3 级河蟹节奏。';
      }
      if (me) return `${strong ? '2 级是你的强势点' : '2 级你稍强'}：抢到 2 级立刻压上去换血${aSp ? '——' + aSp.t + '已经就位' : ''}，起手用「${firstSkill(A)}」，对手敢回头补刀就再打一套${ra && !rb ? '（他补刀就 A+技能，保持安全拉扯距离）' : ''}。`;
      if (foe) return `2 级 ${B.name} 更主动${bSp ? '（' + bSp.t + '）' : ''}：让他先推线，你塔前补刀；他越兵线换血就后退，别让 ${B.name} 的「${firstSkill(B)}」先手打满。`;
      return '2 级上路均势：看谁先到 2 级拿线权；谁先手换血成功谁占主动，但兵线别推过河道。';
    }
    if (level === 3) {
      if (jg) {
        if (me) return `3 级：你野区 1v1 占优——拿完河蟹可以入侵 ${B.name} 的野区或直接抓压线边路；抓人前先看线上队友有没有控制、对手交没交闪现。`;
        if (foe) return `3 级：${B.name} 更强，别去他野区碰面——换半区刷或先控己方河蟹，抓人优先抓他不在的半区。`;
        return '3 级：双方都能做事——3:30 抢河蟹拿河道视野，然后抓压线过河的边路；别在没有线权时深入侵。';
      }
      if (isDuo) {
        if (me) return `3 级你方更强：${meSup ? '你技能齐全（先手/保护都在手），继续压线——你先手控住对面 下路射手 或消耗压血线，让 下路射手 跟伤害' : '辅助技能齐全，继续压线——辅助先手/消耗，你立刻跟伤害'}；同时注意对面打野约 3:00-3:30 会来抓下，压线前河道/三角草必须要有视野。`;
        if (foe) return `3 级 ${foeSup ? B.name + ' 方' : B.name + ' 方'}更凶，而且对面打野 3 级很可能抓下：把兵线放回塔前，${meSup ? '你站 下路射手 侧前方，关键控制/保护留给对面先手' : '辅助站侧前方保护，你补刀别过河'}。`;
        return '3 级均势：双方技能都齐了，也是打野第一波抓下的时间——辅助补三角草/河道视野，没视野别压线。';
      }
      if (lane === 'mid') {
        if (!ra) {
          if (me) return `${strong ? '3 级是你的单杀/重伤换血窗口' : '3 级你基础连招成型占优'}：等 ${B.name} 交掉关键控制或消耗技能，直接「${firstSkill(A)}」起手打满一套，打完立刻拉开；3:30 注意帮打野抢河蟹。`;
          if (foe) return `3 级 ${B.name} 连招爆发更强：别在他关键技能（${firstSkill(B)}）手里捏着时硬贴脸，留好位移/反手技，血量低于 60% 果断回城。`;
          return `3 级近战/技能完整均势：谁先骗出对手保命或控制技能谁赢换血；同时盯紧 3:30 河道蟹与打野动向。`;
        }
        if (me) return `${strong ? '3 级你中路强势发力' : '3 级你小优'}：三个基础技能齐全，用「${firstSkill(A)}」压低对手血线并掌握线权，3:30 率先支援己方打野争河蟹。`;
        if (foe) return `3 级 ${B.name} 技能齐全更具威胁：保持安全站位与河道视野，他交「${firstSkill(B)}」空窗时再反手消耗，血线低于 60% 就回城。`;
        return '3 级五五开：双方技能齐全，先逼出对手关键技能再换血；推完线优先看 3:30 河蟹与边路支援。';
      }
      if (me) return `${strong ? '3 级是你的单杀窗口' : '3 级你小优'}：上路三个基础技能齐全——找机会用「${firstSkill(A)}」起手打一套完整连招，打完就撤不站桩${rTxt && Math.abs(A.range - B.range) >= 25 && isRanged(A) && isRanged(B) ? `；继续卡射程（你 ${A.range} vs 他 ${B.range}）` : ''}。同时河道/三角草插眼，防 3:00-3:30 打野抓上。`;
      if (foe) return `3 级 ${B.name} 单杀窗口，别在技能空窗期换血：留给对手「${firstSkill(B)}」一个闪现/位移的距离；兵线放回塔前，河道必须有眼，血线低于 60% 就回城。`;
      return '3 级上路五五开：技能都齐了，重点把兵线控在己方半场，骗出对手关键技能再反打；此时也是打野第一波抓上的窗口。';
    }
    if (level === 6) {
      if (jg) {
        if (me) return `6 级：你大招到手（${A.sp && A.sp.find(s => s.lv === 6) ? A.sp.find(s => s.lv === 6).t : (A.sp || []).map(s => 'L' + s.lv + ' ' + s.t).join('、') || '大招'}）——对着没闪现/没位移的边路抓单，或配合队友越塔；同时看第一条小龙/峡谷先锋，惩戒别提前交。`;
        if (foe) return `6 级：${B.name} 大招到手，抓人/开团能力质变——线上队友压线时提前 ping，河道龙坑补视野，反蹲他抓的那一路。`;
        return '6 级双方大招都有：先做河道与龙坑视野，围绕第一条小龙/先锋打人数差，别在野区 1v1 空大。';
      }
      if (isDuo) {
        if (me) return `6 级：你方双大招组合更完整——${meSup ? '你的大招先手/反手直接开团，紧接着让 下路射手 用大招打满伤害' : '辅助大招先手/反手 + 你的大招（' + escSkill(A) + '）一波打满'}；越塔前先确认对手闪现与打野位置。`;
        if (foe) return `6 级 ${B.name} 方大招更致命：血量保持 70% 以上，留好闪现/位移，${meSup ? '你手上的保护技能（护盾/治疗/反手控）只留给 下路射手 被开的那一下' : '辅助把保护技能留给 下路射手'}。`;
        return '6 级双方大招都在：谁先交关键控制谁占便宜，也可以叫打野来打第一波人数差。';
      }
      if (lane === 'mid') {
        if (!ra) {
          if (me) return `6 级大招到手，进入单杀线：先压低 ${B.name} 血量至 65% 以下，抓他交保命技的空窗一套带走；没单杀机会就推线游走边路。`;
          if (foe) return `6 级 ${B.name} 大招斩杀/游走极致命：血量保持 70% 以上，留位移/闪现躲他大招关键一段；他消失立刻狂 ping 边路。`;
          return '6 级双大招拼操作：留好位移或反手技规避对手大招，谁先交空大招谁丢线权；优先配合打野控第一条小龙/巢虫。';
        }
        if (me) return `6 级大招质变：${['assassin', 'burst'].includes(A.cls) ? '先用小技能压低血线找单杀，或推线游走边路打人数差' : '推线压制后配合打野控河道、小龙或支援边路，别在中路白白空大'}。`;
        if (foe) return `6 级 ${B.name} 大招威胁极大：插好河道两侧真眼，血线低于 70% 切忌贪心兵线先回城，他消失立刻给边路信号。`;
        return '6 级双大招：看谁先抓到技能空窗或率先清线支援边路，配合打野围绕小龙/巢虫打人数差。';
      }
      if (me) return `6 级大招到手，${A.name} 进入单杀线：先把对手磨到 60% 血左右，再用${A.sp && A.sp.find(s => s.lv === 6) ? '「' + A.sp.find(s => s.lv === 6).t + '」' : '大招 + ' + firstSkill(A)}一波带走；越塔前确认对手闪现，${tpOrRoam}。`;
      if (foe) return `6 级 ${B.name} 大招质变，别在塔外残血晃：血量保持 70% 以上，留好闪现/位移；他开大瞬间往塔后撤，起手是「${firstSkill(B)}」。`;
      return `6 级双方都有大招：谁先交关键技能谁处于下风；优先配合打野打人数差，或${tpOrRoam}，别 1v1 硬拼。`;
    }
    if (level === 11) {
      if (jg) {
        if (me) return `11 级：第一件成装成型（${aItem}），入侵与控资源节奏加快——抢敌方野区增益、控小龙/先锋，把优势换成资源；每次回城带真眼。`;
        if (foe) return `11 级 ${B.name} 第一件成装（${bItem}）成型后更强势：${bItemObj.d}。别在野区硬碰，控己方半区河蟹，视野压在河道口，避免落单被单抓。`;
        return '11 级双方第一件成装成型：围绕小龙/先锋做视野，谁先落位谁拿主动权；别单走河道，跟线上队友一起动。';
      }
      if (isDuo) {
        if (me) return `11 级：双人组第一件成装成型，${A.name} 进入发力期（${aItem}）：推完下路兵线就转小龙/中路线，别在下路单带被包。`;
        if (foe) return `11 级 ${B.name} 第一件成装（${bItem}）成型后更强势：下路兵线别过河，补河道/龙坑视野，避免落单被他抓。`;
        return '11 级双方第一件成装成型：谁先推完下路兵线谁先落位小龙，围绕龙坑打人数差。';
      }
      if (lane === 'mid') {
        if (me) return `11 级：第一件成装（${aItem}）成型，清线更快——推完中路兵线立刻转河道/边路，把装备优势换成小龙、先锋和镀层。`;
        if (foe) return `11 级 ${B.name} 第一件成装（${bItem}）成型后清线游走更快：插好两侧河道视野，别被先手，兵线别过河道中线。`;
        return '11 级双方第一件成装成型：中路清线→河道→边路的节奏决定主动权，围绕小龙/先锋打人数差。';
      }
      if (me) return `11 级：第一件成装（${aItem}）成型，单带压制力质变——把兵线带到对手二塔逼回防，再和队友打人数差；大龙刷新前 30 秒提前落位视野。`;
      if (foe) return `11 级 ${B.name} 第一件成装（${bItem}）成型后单带难处理：别落单，兵线控在己方半场，叫打野反蹲，避免被他拖入单带节奏。`;
      return `11 级双方第一件成装成型：兵线处理与${tpA ? '传送支援' : '河道转线'}决定节奏，大龙刷新前 30 秒提前落位。`;
    }
    if (jg) {
      if (me) return `16 级后期：${A.name} 野区与团战更占优（强度 ${lanePower(A, lane, 5)} vs ${lanePower(B, lane, 5)}）——围绕大龙/远古龙做视野，惩戒留给关键资源，开团或反手盯紧对手 C 位。`;
      if (foe) return `16 级后期：${B.name} 更占优（强度 ${lanePower(B, lane, 5)} vs ${lanePower(A, lane, 5)}）——别在野区单独碰面，大龙/远古龙视野优先，尽量抓他队友落单、逼团前先消耗。`;
      return `16 级后期五五开（强度 ${lanePower(A, lane, 5)} vs ${lanePower(B, lane, 5)}）：大龙/远古龙团前先占好视野，谁先落位、谁先交惩戒谁被动，盯紧对手打野位置。`;
    }
    if (isDuo) {
      if (me) return `16 级后期：${A.name} 更占优（强度 ${lanePower(A, lane, 5)} vs ${lanePower(B, lane, 5)}）：抱团逼大龙，站在队友保护圈内输出，别落单被切。`;
      if (foe) return `16 级后期：${B.name} 更棘手（强度 ${lanePower(B, lane, 5)} vs ${lanePower(A, lane, 5)}）：别和他单带对位，跟团逼大龙，抓他队友落单，尽量在他接管前结束。`;
      return `16 级后期五五开（强度 ${lanePower(A, lane, 5)} vs ${lanePower(B, lane, 5)}）：大龙/远古龙团前先站好视野，谁先被开谁输团。`;
    }
    if (lane === 'mid') {
      if (me) return `16 级后期：${A.name} 清线与团战输出更占优（强度 ${lanePower(A, lane, 5)} vs ${lanePower(B, lane, 5)}）——抱团逼大龙，站在队友保护圈内打满 AOE/控制。`;
      if (foe) return `16 级后期：${B.name} 更棘手（强度 ${lanePower(B, lane, 5)} vs ${lanePower(A, lane, 5)}）——兵线别过河道，抢龙坑视野，抓他落单，别让他先手清线压制。`;
      return `16 级后期五五开（强度 ${lanePower(A, lane, 5)} vs ${lanePower(B, lane, 5)}）：中路兵线先推出去，龙坑视野做好，谁先被开谁输团。`;
    }
    if (me) return `16 级后期：${A.name} 单带/团战更占优（强度 ${lanePower(A, lane, 5)} vs ${lanePower(B, lane, 5)}）——把兵线带到对手二塔逼回防，${tpA ? '传送或绕后进场' : '推完线提前绕后落位'}打人数差，别落单给翻盘机会。`;
    if (foe) return `16 级后期：${B.name} 更难处理（强度 ${lanePower(B, lane, 5)} vs ${lanePower(A, lane, 5)}）——别和他单带对位，跟团逼大龙，尽量在他接管比赛前结束。`;
    return `16 级后期五五开（强度 ${lanePower(A, lane, 5)} vs ${lanePower(B, lane, 5)}）：大龙/远古龙团前先站好视野，单带时留好${tpA ? '传送/位移' : '保命位移与闪现'}防被抓。`;
  }
  function escSkill(c) { const s = (c.combo || '').split('→'); return (s[0] || '核心技能').trim(); }

  /* ---------------- 通用教科书 ---------------- */
  function waveTips(lane) {
    if (lane === 'jungle') return [
      '开局路线：红开/蓝开按上面「打野开局」执行，第一个河蟹（约 3:30）和第一条小龙（约 5:00）是打野的节奏点。',
      '刷野时切屏看线上：哪路兵线压过河道、哪路对手交了闪现，记下来，刷完这组野直接去那路。'
    ];
    if (lane === 'support') return [
      '抢 2 级：第一波兵清完到 2 级是最强开团窗口，提前和 下路射手 沟通好；兵线推出去后立刻补河道草与三角草视野再回城。',
      '回城前确保 下路射手 兵线安全、三角草有眼；游走前把兵线推到对手塔前。'
    ];
    if (lane === 'bot') return [
      '第一波兵：和辅助一起 A 兵抢 2 级；抢不到就退到塔前补尾刀，别在对手 2 级时站兵线外。',
      '炮车线 / 小龙刷新前 30 秒是回城窗口：把兵线推出去再回家，回来刚好落位小龙团。'
    ];
    if (lane === 'mid') return [
      '中路第一波兵：用技能清后排兵抢线权，清完优先往河道草/边路靠；不要为了压对手血线把兵线停在自己塔外被反抓。',
      '中路回城窗口：每波炮车线清完或把线推到对手塔前再回城；回来后优先接下一波兵，别让中路塔掉镀层。'
    ];
    return [
      '上路第一波兵：只补最后一刀，让兵线停在自己塔前；对手推线过河就呼叫打野，没视野不把线推到对手塔前。',
      '炮车线是回城窗口：先把线推到对手塔前再回家；劣势时宁可漏几个兵也要保经验与塔皮，别空手回线。'
    ];
  }
  function visionTips(lane) {
    if (lane === 'jungle') return '打野的视野 = 线上队友的命：3 级前把河道蟹拿了（给河道视野），4 分钟起带扫描排对手河道眼，龙/先锋刷新前 30 秒提前占龙坑视野。';
    if (lane === 'support' || lane === 'bot') return '眼位三件套：河道草（防中野绕后）、三角草（防 3 级抓下）、龙坑口（小龙/先锋刷新前 30 秒）。没视野不压线过河道，辅助回城带真眼排对面河道眼。';
    if (lane === 'mid') return '视野放在河道两侧草丛（一侧真眼、一侧河道眼）：任意一侧眼消失 5 秒以上立刻 ping 边路；自己不要无视野压过河道中线。';
    return '三角草和河道入口是打野必经之路：河道的眼能看到对手打野动向；没有视野不压线过河道，血少直接回家切忌贪心镀层。';
  }
  function summonTips(A, lane) {
    if (lane === 'jungle') {
      return '召唤师技能：闪现 + 惩戒（打野必带，不带惩戒无法购买打野宠物、抢河蟹/小龙也没有拼惩手段）—— 惩戒伤害要算准（河蟹/小龙/先锋拼惩前先看对手打野位置）；闪现用来穿墙抓人/逃跑，前期别乱交。';
    }
    const s = activeSumms(A, lane) || cleanSumms(A, lane) || A.sum || '';
    if (lane === 'mid') {
      if (/传送/.test(s)) return `召唤师技能：${s} —— 中路带传送：清完线 T 回线或 T 边路支援，6 级后配合大招游走更值；别把传送只当成回线工具。`;
      if (/引燃/.test(s)) return `召唤师技能：${s} —— 引燃 = 斩杀线 + 重伤，中路算好 2-3 级与 6 级大招波的血线，先消耗再一套带走。`;
      if (/屏障/.test(s)) return `召唤师技能：${s} —— 屏障防越塔与反杀，留给对手交大招的瞬间；中路短线被压时保命比多打一套更值。`;
      return `召唤师技能：${s || '闪现 + 引燃/传送'} —— 中路优先保命与线权：闪现留给躲对手大招/关键控制，别用来清线。`;
    }
    if (/引燃/.test(s) && /传送/.test(s)) return `召唤师技能：${s} —— 带传送就多利用「回城补装再 T 回线」，也能 T 边路支援；带引燃则要在 2-3 级或 6 级算斩杀线打一波。`;
    if (/引燃/.test(s)) return `召唤师技能：${s} —— 引燃 = 斩杀线 + 重伤，上路算好 2-3 级或 6 级斩杀线，先消耗再一套带走。`;
    if (/传送/.test(s)) return `召唤师技能：${s} —— 上路传送别只用来回线：兵线被推回时 T 边路支援小龙团或配合打野，单带时也靠传送绕后。`;
    if (/屏障|治疗/.test(s)) return `召唤师技能：${s} —— 屏障/治疗是防越塔和反杀的关键，留给对手交大招或血量 30% 的瞬间，别提前交。`;
    if (/疾跑|幽灵疾步/.test(s)) return `召唤师技能：${s} —— 疾跑适合追着打和逃命，等对手交完位移再开，别一开始就交。`;
    if (/虚弱/.test(s)) return `召唤师技能：${s} —— 虚弱专治对面 下路射手/刺客突进：等他进场第一下普攻或大招时给，减攻速 + 减伤。`;
    return `召唤师技能：${s || '闪现 + 引燃/传送'} —— 闪现永远留给保命或关键击杀（闪现开团/闪现躲控），别用来蹭回线。`;
  }

  function laneTextbook(A, B, lane, overall, curated, rangeStr, duo) {
    const out = [];
    const lt = (L.textbook && L.textbook[lane]) || [];
    lt.forEach(x => out.push({ t: x.t, icon: x.icon || '◈', d: x.d, lane: true }));

    /* 射程与拉扯：具体到码数（只适用于对线分路；打野看野区遭遇与抓人，不套用对线射程） */
    const bothMelee = !isRanged(A) && !isRanged(B);
    const isJungle = lane === 'jungle';
    if (!isJungle) out.push({ t: bothMelee ? `近战对拼 · 起手与距离（${A.name} ${A.range} 码 vs ${B.name} ${B.range} 码）` : `卡射程与拉扯 · ${A.name} ${A.range} 码 vs ${B.name} ${B.range} 码`, icon: '➶', d: rangeStr });

    if (isJungle) {
      const ja = junglePlan(A), jb = junglePlan(B);
      out.push({ t: `野区开局 · ${A.name}（${ja.start}）`, icon: '❖', d: `清野路线：${ja.clear}。抓人节奏：${ja.游走抓人}。${ja.note}` });
      out.push({ t: `对手打野 · ${B.name}（${jb.start}）`, icon: '⚠', d: `清野路线：${jb.clear}。抓人节奏：${jb.游走抓人}。应对：${jb.start === ja.start ? '同侧开野 → 3:30 河蟹可能撞面，先拉好惩戒血量；若他前期更强就错开半区' : '异侧开野 → 3 级前不会碰面，可以放心抓他不在的半区，河蟹在己方半区拿'}。` });
    } else {
      if (overall >= 0.45) out.push({ t: '兵线处理（优势）', icon: '☗', d: lane === 'bot' || lane === 'support' ? '推线压进塔吃镀层：下路射手 补刀、辅助站侧前方给压力；推线前河道/三角草插眼防 3 级抓下，别在无视野时越塔。' : (lane === 'mid' ? '中路优势先清后排兵抢线权，推完立刻往河道/边路靠，把线权换成支援与河蟹；别无视野越过河道中线。' : '上路优势优先控线抢 2 级，把兵线压进塔吃镀层或回家；推线前在河道/三角草插眼防抓，别无视野越塔。') });
      else if (overall > -0.45) out.push({ t: '兵线处理（均势）', icon: '☗', d: lane === 'bot' || lane === 'support' ? '把兵线控在己方塔前，下路射手 只补最后一下；对手推线就呼叫打野反蹲，辅助站 下路射手 侧前方卡位。' : (lane === 'mid' ? '中路均势把兵线停在自己塔前 1-2 个身位，只补尾刀；清完线再看河道与边路，别赖在中路被先手。' : '把兵线控在己方塔前，只补最后一下；对手推线就呼叫打野反蹲，兵线进塔时别硬守残血兵。') });
      else out.push({ t: '兵线处理（劣势）', icon: '☗', d: lane === 'bot' || lane === 'support' ? '让兵线回推到你方半区，别越过河道；塔下补刀时辅助站 下路射手 前面挡钩/消耗，血少直接回城。' : (lane === 'mid' ? '中路劣势用技能清后排兵保塔，兵线别过河道中线；清完线跟打野节奏走，别单独去河道草探视野。' : '上路劣势让兵线回推到你方半区，必要时用技能清线；血量低直接回城，别为了几个兵送人头，塔皮让给对手也比送强。') });
      waveTips(lane).forEach((d, i) => out.push({ t: i === 0 ? '兵线细节' : '资源节奏', icon: i === 0 ? '☰' : '◈', d }));
    }
    // 换血 / 野区遭遇
    const rA = isRanged(A), rB = isRanged(B);
    let trade;
    if (lane === 'jungle') trade = `野区遭遇：${A.name} 的起手是「${firstSkill(A)}」，${B.name} 是「${firstSkill(B)}」。遭遇前先看线上有没有线权（队友能不能先到），能打就先手打一套逼闪；打不过立刻交位移穿墙走，别在对手野区恋战。`;
    else if (duo) trade = `双人路换血 = 辅助先手/保护 + 下路射手 跟伤害：${isSupportChamp(A) ? `你（${A.name}）是辅助：找 ${B.name} 方 下路射手 走位靠前或补刀僵直的瞬间先手，下路射手 跟上伤害；技能空了立刻后撤。` : `你是 下路射手：永远站在辅助身后一个身位，辅助控住/消耗到对手再上前跟伤害，别越过辅助去贪点。`}${A.range > B.range ? `你射程 ${A.range} 比对手 ${B.range} 远，补刀间隙卡射程偷点。` : (A.range < B.range ? `你射程 ${A.range} 比对手 ${B.range} 短，别在对手射程里补刀，等他技能/补刀僵直再上前。` : '')}`;
    else if (rA && !rB) trade = `${A.name} 手更长（${A.range} vs ${B.range}）：${B.name} 补刀时用普攻/远程技能消耗，保持一个身位以上距离；他交位移或控制前绝不贴脸。`;
    else if (!rA && rB) trade = `别被 ${B.name} 白白消耗：躲在小兵后面，等他交掉关键消耗技能（冷却通常 6-10 秒）再贴脸换血，打完立刻后撤，别在射程边缘来回晃。`;
    else if (['assassin', 'skirmisher'].includes(A.cls)) trade = `用位移先骗出 ${B.name} 的关键控制或保命技能，再打「${firstSkill(A)}」起手的完整连招；一套打完就拉开等下一轮冷却，别无技能站撸。`;
    else if (['juggernaut', 'tank', 'vanguard'].includes(A.cls)) trade = `靠贴身持续输出换血：绕着对手走位躲技能方向（如外圈 Q、回旋镖），他交完爆发再追；别在技能真空期站桩对拼。`;
    else if (['burst', 'poke', 'battle', 'magesup', 'enchanter', 'catcher'].includes(A.cls)) trade = `以技能消耗为主：技能命中后再补普攻，控制/保命技能永远留给 ${B.name} 的突进；蓝量低于 30% 就收着打。`;
    else trade = `普攻间隙用技能取消后摇；换血后立刻后撤，别吃满 ${B.name} 的爆发连招，血量低于 60% 优先回城。`;
    if (!isJungle && !duo) {
      if (lane === 'mid') trade += ' 中路短线：换血前先清后排兵，换完立刻回线清兵，别为追人丢线权；河道两侧草丛插真眼防打野绕后。';
      else if (lane === 'top') trade += ' 上路长线：换血后利用草丛/兵线后撤，别越兵线深追；3 级前河道与三角草必须给眼，防打野第一波抓上。';
    }
    out.push({ t: isJungle ? '野区遭遇与单挑' : '换血方式', icon: '⚔', d: trade });

    out.push({ t: '视野与防抓', icon: '◎', d: visionTips(lane) });
    out.push({ t: '召唤师技能', icon: '✦', d: summonTips(A, lane) });
    if (lane === 'jungle') {
      out.push({ t: '控龙与资源节奏', icon: '◈', d: '河蟹约 3:30 → 小龙 5:00 → 巢虫/先锋刷新前 30 秒落位。打龙前先做三件事：① 把下路/中路兵线推出去 ② 回城买真眼 ③ 扫掉龙坑眼。能开龙但对手打野在另一侧时，先控龙再打团；对手在龙坑附近就不要硬开，先抓他落单的队友。' });
      out.push({ t: '游走抓人 路线与抓人判断', icon: '◈', d: '抓人优先级：① 对手压线过河道且交了闪现/位移 ② 己方队友有稳定控制 ③ 对手血线低于 60%。绕后路线走三角草/隔墙位置，把对手往己方队友方向赶；抓不到就立刻回野区，别在线上分队友经验。' });
      if (overall >= 0.45) out.push({ t: '滚雪球方式', icon: '★', d: '拿到优势后：入侵对手野区争夺野区增益 → 控小龙/先锋 → 帮优势路越塔吃镀层；每次回城带真眼，把对手野区点亮。' });
      else if (overall <= -0.45) out.push({ t: '劣势止损', icon: '⛨', d: '别去对手野区硬碰：镜像开野换半区刷，优先控己方半区河蟹；线上被压就反蹲塔下而不是硬抓，等对手打野出现在另一侧再去控龙/偷野。' });
      else out.push({ t: '节奏选择', icon: '★', d: '均势局比谁先动：刷完第二组野就看线上有没有机会，没有就抢河蟹做视野；哪条线有控制/优势就去哪条，别把时间浪费在被压制的线上。' });
      out.push({ t: '打野回城与装备节奏', icon: '⌂', d: '刷完一轮或抓完人立刻回城：第一次回家优先升级打野宠物 + 速度之靴 + 控制守卫，别攒钱裸憋大件；打野不买多兰，出门装与核心装以打野宠物和成装为主。' });
    } else {
      if (overall >= 0.45) out.push({ t: `越塔与斩杀 · ${A.name}`, icon: '☠', d: `想单杀先确认三件事：① 对手闪现是否交出 ② 对手打野位置（看小地图/眼）③ 自己血量 > 70%。满足后先用小技能磨到斩杀线，最后交「${firstSkill(A)}」/闪现收尾；越塔时先让兵线进塔，别自己先抗塔。` });
      else out.push({ t: `防越塔 · ${A.name}`, icon: '⛨', d: `对手有单杀能力时：血量保持 70% 以上、别把兵线压在对手塔前；召唤打野反蹲。被越塔时先交控制/位移拉开距离，跑不掉就换掉对面最脆的一个。` });
      const rcA = recallForItem(A, metaOf(A.id, lane), lane);
      const rcFirst = (rcA.n || '第一件小件').split('+')[0].trim();
      out.push({ t: '回城时机', icon: '⌂', d: lane === 'support' ? `先帮 下路射手 把兵线推到对手塔前再回城；回城必带真眼（控制守卫），第一次回家至少补出「${rcFirst}」+ 鞋子。` : (lane === 'mid' ? `清完中路炮车线并把兵线推到对手塔前再回城；第一次回家优先补出「${rcFirst}」，回线时留好河道视野。` : `把上路兵线推到对手塔前再回城；第一次回家至少带出「${rcFirst}」，别空手回线被滚雪球。`) });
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
    if (A.tips && A.tips.length) {
      const laningWords = /补刀|兵线|上单|换血|塔前|塔下|推线|对线/;
      const tips = A.tips.filter(t => t.length >= 14 && (!isJungle || !laningWords.test(t)));
      if (tips.length) out.push({ t: `${A.name} 英雄要点`, icon: '★', d: tips.slice(0, 3).join(' ') });
    }
    if (A.tip) out.push({ t: '本命细节', icon: '✧', d: A.tip });
    const curatedTipsOk = curated && (lane === 'top' || lane === 'mid');
    if (curatedTipsOk && curated.mine) curated.mine.forEach((x, i) => out.push({ t: '精选对位细节 ' + (i + 1), icon: '◆', d: x }));
    return out;
  }

  function enemyNotes(A, B, lane) {
    const arr = [];
    if (lane === 'jungle') {
      const ja = junglePlan(A), jb = junglePlan(B);
      arr.push(`${B.name} 开局 ${jb.start}（${jb.clear}）：3:30 河蟹前判断他的路线，提前落位或换半区拿资源。`);
      if (['vanguard', 'catcher', 'tank'].includes(B.cls)) arr.push(`${B.name} 有稳定先手控制（起手「${firstSkill(B)}」）：野区狭窄地形别先探草，反蹲时让线上队友先手。`);
      if (['assassin', 'skirmisher'].includes(B.cls)) arr.push(`${B.name} 野区单点爆发与入侵强：河道入口和己方野区增益 口插眼，别在没有视野时单独进他野区。`);
      if (['poke', 'battle', 'magesup', 'burst'].includes(B.cls)) arr.push(`${B.name} 的抓人/消耗依赖技能：反蹲前先看他交没交关键技能，抢河蟹时拉好惩戒血量。`);
      if (B.sp && B.sp.length) arr.push(`${B.name} 节奏质变点：${B.sp.map(s => 'L' + s.lv + ' ' + s.t).join('、')}——这些等级前提醒线上队友做好视野与防抓。`);
      const bItJg = activeItem(B, lane);
      if (bItJg) arr.push(`${B.name} 出完「${bItJg.n}」后质变：${bItJg.d}`);
      void ja;
      return arr.slice(0, 4);
    }
    if (lane === 'mid') {
      if (['mage', 'burst', 'poke'].includes(B.cls)) arr.push(`${B.name} 清线/消耗强（起手「${firstSkill(B)}」）：站兵线两侧躲技能，他清完后排兵就往河道靠时立刻 ping 边路。`);
      if (['assassin', 'skirmisher'].includes(B.cls)) arr.push(`${B.name} 中路单杀与游走强：技能永远留一个保命，别无视野过河道草，血量低于 60% 别给他单杀机会。`);
      if (['vanguard', 'tank', 'catcher'].includes(B.cls)) arr.push(`${B.name} 先手控制强（起手「${firstSkill(B)}」）：别站在他技能距离内补刀，河道支援绕开他的先手路径。`);
      if (isRanged(B)) arr.push(`${B.name} 射程 ${B.range}：中路短线用技能清后排兵，别为了补尾刀走进他射程白吃消耗。`);
      if (B.sp && B.sp.length) arr.push(`${B.name} 质变等级：${B.sp.map(s => 'L' + s.lv + ' ' + s.t).join('、')}——6 级后他清完线可能游走，提前给边路信号。`);
      const bItMid = activeItem(B, lane);
      if (bItMid) arr.push(`${B.name} 出完「${bItMid.n}」后质变：${bItMid.d}`);
      return arr.slice(0, 4);
    }
    // 上路 / 双人路
    if (['vanguard', 'catcher', 'tank'].includes(B.cls)) arr.push(`${B.name} 有稳定先手控制（起手「${firstSkill(B)}」）：站位别压太前，留好闪现或位移躲关键技能。`);
    if (['assassin', 'skirmisher'].includes(B.cls)) arr.push(`${B.name} 机动与单点爆发强：血量低于 60% 时别给他单杀机会，保命技能别乱交。`);
    if (['poke', 'battle', 'magesup', 'burst'].includes(B.cls)) arr.push(`${B.name} 的消耗/爆发依赖技能：注意躲「${firstSkill(B)}」，抓他技能真空期反打。`);
    if (B.cls === 'marksman') arr.push(`${B.name} 射程 ${B.range}：${B.range > A.range ? `比你远 ${B.range - A.range} 码，别站在他射程里补刀，用技能补刀或让辅助给压力` : `比你近，卡射程消耗；别直线追，利用草丛视野贴近`}。`);
    if (['juggernaut'].includes(B.cls)) arr.push(`${B.name} 身板厚、持续作战强：别在技能真空期和他站撸，用拉扯和兵线磨血。`);
    if (B.cls === 'enchanter') arr.push(`${B.name} 自保与回复能力强：先逼出护盾/治疗，再打爆发。`);
    const extra = [];
      const bSpList = laneSpikes(B, lane);
      if (bSpList.length) extra.push(`${B.name} 质变等级：${bSpList.map(s => 'L' + s.lv + ' ' + s.t).join('、')}——这些等级前尽量别给机会。`);
    const bItTop = activeItem(B, lane);
    if (bItTop) extra.push(`${B.name} 出完「${bItTop.n}」后质变：${bItTop.d}`);
    return arr.concat(extra).slice(0, 4);
  }

  function phaseTextEarly(A, B, rows, lane, rangeStr, duo, jg) {
    const aSpList = laneSpikes(A, lane), bSpList = laneSpikes(B, lane);
    const sp = `质变等级：${A.name} ${aSpList.map(s => 'L' + s.lv + ' ' + s.t).join('、') || 'L6'}；${B.name} ${bSpList.map(s => 'L' + s.lv + ' ' + s.t).join('、') || 'L6'}。`;
    const jpA = jg ? junglePlan(A) : null, jpB = jg ? junglePlan(B) : null;
    if (jg) {
      const lead = `野区 1-3 级节奏强度：L1 ${rows[0].aPow}:${rows[0].bPow}、L3 ${rows[2].aPow}:${rows[2].bPow}、L6 ${rows[3].aPow}:${rows[3].bPow}（${A.name} vs ${B.name}）。开局：${A.name} ${jpA.start}（${jpA.clear}），${B.name} ${jpB.start}（${jpB.clear}）。`;
      const act = rows[0].winner === 'me' || rows[1].winner === 'me'
        ? `${A.name} 前期野区更主动：3:30 抢河蟹后可以入侵 ${B.name} 的野区或抓压线边路；入侵前确认线上队友能先到。`
        : (rows[0].winner === 'foe' || rows[1].winner === 'foe' ? `${B.name} 前期野区更强：避开他的开局半区、镜像换野，3 级前别在河道撞面，等他抓另一路时再偷野/控己方河蟹。` : '前期野区均势：谁先到 3 级、谁先抢到河蟹谁拿主动权；没机会就镜像刷野，别硬入侵。');
      return `${lead}${sp}${act}`;
    }
    if (duo) {
      const lead = `1-3 级 2v2 强度：L1 ${rows[0].aPow}:${rows[0].bPow}、L2 ${rows[1].aPow}:${rows[1].bPow}、L3 ${rows[2].aPow}:${rows[2].bPow}——L2 是下路第一击杀窗口。`;
      const act = rows[0].winner === 'me' || rows[1].winner === 'me' ? `${A.name} 方前期更主动：抢 2 级先手压线。` : (rows[0].winner === 'foe' || rows[1].winner === 'foe' ? `${B.name} 方前期更凶：塔前补刀、留保护技能。` : '前期均势：谁先到 2 级谁先手。');
      return `${lead}${sp}${act}`;
    }
    if (lane === 'mid') {
      const lead = `1-3 级中路线权强度：L1 ${rows[0].aPow}:${rows[0].bPow}、L2 ${rows[1].aPow}:${rows[1].bPow}、L3 ${rows[2].aPow}:${rows[2].bPow}（${A.name} vs ${B.name}）。`;
      const act = rows[0].winner === 'me' || rows[1].winner === 'me'
        ? `${A.name} 前期线权更主动：用技能清后排兵抢线权，清完往河道/边路靠 3-5 秒给压力，别无视野越过河道中线。`
        : (rows[0].winner === 'foe' || rows[1].winner === 'foe' ? `${B.name} 前期清线/消耗更凶：让兵线回推，塔前用技能补尾刀，他清完线就 ping 边路。` : '前期线权均势：谁先清完后排兵谁先动，重点看河道蟹与两侧草丛。');
      return `${lead}${sp}${act}`;
    }
    // 上路（以及非双人路兜底）
    const lead = `1-3 级上路 1v1 强度：L1 ${rows[0].aPow}:${rows[0].bPow}、L2 ${rows[1].aPow}:${rows[1].bPow}、L3 ${rows[2].aPow}:${rows[2].bPow}（${A.name} vs ${B.name}）。`;
    const act = rows[0].winner === 'me' || rows[1].winner === 'me'
      ? `${A.name} 前期更主动：抢 2 级压一波，兵线控在己方半场，3 级前河道/三角草插眼防打野。`
      : (rows[0].winner === 'foe' || rows[1].winner === 'foe' ? `${B.name} 前期更凶：让兵线回推，塔前补刀吃经验，等你的质变点再找机会，别越兵线换血。` : '前期均势：上路长线以补刀与兵线为主，谁先交关键技能谁亏，注意 3 级打野抓上。');
    return `${lead}${sp}${act} 射程与拉扯：${rangeStr}`;
  }

  /* ---------------- 扩展引擎：微观对拼决策模型（红黄绿灯 + 开战窗口 + 禁手红线 + 双分段视角） ---------------- */
  const HEAL_CHAMPS = new Set(['Aatrox', 'Darius', 'DrMundo', 'Warwick', 'Vladimir', 'Soraka', 'Nasus', 'Sylas', 'Illaoi', 'Briar', 'Zac', 'Swain', 'Fiora', 'Olaf', 'Renekton', 'Trundle', 'Volibear', 'Maokai', 'Yuumi', 'Nami', 'Sona', 'Milio', 'Seraphine', 'Kayn', 'Belveth', 'Gwen', 'Mordekaiser', 'Sett']);
  const HEAVY_CC_CHAMPS = new Set(['Leona', 'Nautilus', 'Thresh', 'Blitzcrank', 'Morgana', 'Lissandra', 'Malzahar', 'Skarner', 'Mordekaiser', 'Ashe', 'Varus', 'Sejuani', 'Amumu', 'Maokai', 'Rell', 'Alistar', 'Pyke', 'Veigar', 'Lux', 'Neeko', 'Annie', 'TwistedFate', 'Pantheon', 'Renekton', 'Galio', 'Vi', 'Warwick']);
  const BURST_ASSASSINS = new Set(['Zed', 'Talon', 'Fizz', 'LeBlanc', 'Katarina', 'Qiyana', 'Akali', 'Evelynn', 'Rengar', 'Khazix', 'Naafiri', 'Ekko', 'Diana', 'Syndra', 'Annie', 'Riven', 'Renekton', 'Pantheon', 'Jayce', 'Tristana']);

  /* ---------------- 精校笔记方向解析：确保卡片标题/判定方向与人工精校 100% 一致 ---------------- */
  function inferNoteWinner(note, A, B) {
    if (!note) return null;
    const head = note.split(/[。；]/)[0] || note;
    if (/五五开|均势|旗鼓相当|双方接近/.test(head)) return 'even';
    const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const aRe = new RegExp(escRe(A.name) + '[^，。；]{0,6}(小优|大优|占优|更强|更凶|压制|领先|反超|主动|更好打|换血换赢|碾压)');
    const bRe = new RegExp(escRe(B.name) + '[^，。；]{0,6}(小优|大优|占优|更强|更凶|压制|领先|反超|主动|更好打|换血换赢|碾压)');
    const hitA = aRe.test(note), hitB = bRe.test(note);
    if (hitA && !hitB) return 'me';
    if (hitB && !hitA) return 'foe';
    if (hitA && hitB) {
      const idxA = note.search(aRe), idxB = note.search(bRe);
      return idxA <= idxB ? 'me' : 'foe';
    }
    return null;
  }

  function buildCombatModel(A, B, lane, levelRows, curated, duo, jg) {
    const earlyDiff = (levelRows[0].diff + levelRows[1].diff + levelRows[2].diff) / 3;
    const lv6Diff = levelRows[3].diff;
    const midDiff = levelRows[4].diff;
    const isSup = lane === 'support';
    const isBot = lane === 'bot';
    const isJg = lane === 'jungle';
    const toLight = (d, stage, greenTip, yellowTip, redTip) => {
      if (d >= 5) return { stage, light: 'green', badge: '绿灯 · 主动寻找机会', tip: greenTip };
      if (d <= -5) return { stage, light: 'red', badge: '红灯 · 稳健避战为主', tip: redTip };
      return { stage, light: 'yellow', badge: '黄灯 · 把握技能窗口', tip: yellowTip };
    };
    const bFirst = firstSkill(B), aFirst = firstSkill(A);
    const aItem = activeItem(A, lane).n, bItem = activeItem(B, lane).n;
    const lights = isSup ? [
      toLight(
        earlyDiff, '1–3 级对线',
        `抢占外侧草丛与线权，用「${aFirst}」为下路射手创造先手换血机会`,
        `保留控制与保护技能，待 ${B.name} 交空「${bFirst}」后再果断反打`,
        `稳守己方射手侧翼，优先提供护盾、治疗或反手控制，避免无视野探草`
      ),
      toLight(
        lv6Diff, '6 级大招波',
        `配合己方射手先手开团或反手留人，围绕第一条小龙建立视野优势`,
        `关注双方大招冷却，保留关键控制与闪现应对敌方 6 级先手`,
        `保持团队健康血线与防越塔站位，防范 ${B.name} 6 级强开或游走支援`
      ),
      toLight(
        midDiff, '中期功能成型',
        `做出「${aItem}」后围绕中路线权与大小龙区布控视野，积极联动打野开团`,
        `紧盯小龙与先锋刷新前 30 秒落位视野，保护核心输出位安全`,
        `对手做出「${bItem}」后避免河道盲目探草，优先跟随己方核心打反手团`
      )
    ] : [
      toLight(
        earlyDiff, '1–3 级对线',
        isJg ? `前期野区对抗占优，可围绕 3:30 河道蟹与入侵压制 ${B.name}` : `抢 2/3 级主动换血，起手「${aFirst}」建立血量与线权优势`,
        `不盲目硬拼，等 ${B.name} 交出「${bFirst}」进入冷却后再打一套换血`,
        isJg ? `前期避开与 ${B.name} 正面遭遇，优先镜像刷野并提醒队友防抓` : `保血吃经验、让兵线回推至塔前稳健补刀，避免越过兵线换血`
      ),
      toLight(
        lv6Diff, '6 级大招波',
        `具备单杀或先手资本，先将血线压至 65% 以下再交大招收割`,
        `博弈技能命中与先手时机，保留闪现或位移规避 ${B.name} 核心大招`,
        `血量保持在 70% 以上，避免塔外低血量滞留，防范对手 6 级一套越塔`
      ),
      toLight(
        midDiff, '1 件套发力期',
        isBot ? `做出「${aItem}」后及时转中清线并参团控龙，放大中期输出优势` : (isJg ? `做出「${aItem}」后加快控龙、先锋与抓单节奏，将优势转为地图资源` : `做出「${aItem}」后主动接团、控资源或边线施压逼迫对手回防`),
        `关注双方首件成装节点，留意 ${B.name} 做出「${bItem}」后的伤害跃升`,
        `对手做出「${bItem}」后避免 1v1 正面硬拼，依靠视野与团队配合寻找反打机会`
      )
    ];

    // 开战窗口（Win Condition）
    const winConds = [];
    if (curated && curated.mine && curated.mine[0]) {
      winConds.push(curated.mine[0]);
    }
    if (isJg) {
      winConds.push(`确认敌方打野露头于另一半区、或交掉关键位移「${bFirst}」后，立即反野、控龙或支援边路。`);
    } else if (isSup) {
      winConds.push(`盯紧 ${B.name} 的先手技能「${bFirst}」：在其交空后的冷却窗口内，立即前压占据草丛并配合队友反打。`);
      winConds.push(`兵线推进敌方塔下后，及时与打野联动布控河道与三角草视野，寻找中路或野区人数差机会。`);
    } else if (isRanged(A) && !isRanged(B)) {
      winConds.push(`在对手补近战兵抬手瞬间用普攻消耗；待 ${B.name} 交空突进或拉人技能「${bFirst}」后，继续拉扯追击。`);
    } else if (!isRanged(A) && isRanged(B)) {
      winConds.push(`耐心等待 ${B.name} 交出核心消耗或保命技能「${bFirst}」后的 6–10 秒真空期，再果断贴身打满连招。`);
    } else {
      winConds.push(`盯紧 ${B.name} 的核心起手「${bFirst}」：一旦其交空或用于清兵，立即上前打一套短换血后拉开。`);
    }
    if (!isSup) {
      if (['juggernaut', 'skirmisher'].includes(A.cls)) {
        winConds.push(`兵线位于己方半场且具备等级或血量优势时，可拉长战线持续追击打满输出。`);
      } else {
        winConds.push(`先以小技能将 ${B.name} 血线压低至 60% 以下再打斩杀波，避免满血交空全部技能。`);
      }
    }

    // 禁手红线（Lose Condition）
    const loseConds = [];
    if (curated && curated.theirs && curated.theirs[0]) {
      loseConds.push(`警惕对手节奏：${curated.theirs[0]}`);
    }
    if (isSup) {
      loseConds.push(`避免在缺乏河道与草丛视野时独自深入排眼，防止被 ${B.name} 先手「${bFirst}」开团集火。`);
      loseConds.push(`关键保护或控制技能处于冷却时切忌强行压前，以免队友失去保护被对手反打。`);
    } else if (B.cls === 'juggernaut') {
      loseConds.push(`避免在技能真空期与 ${B.name} 贴身持久对拼，防止被叠满被动或征服者反杀。`);
    } else if (['assassin', 'burst'].includes(B.cls)) {
      loseConds.push(`血量低于 60% 且缺乏保命技能或闪现时，切忌为少量小兵继续滞留线上。`);
    } else if (['catcher', 'vanguard'].includes(B.cls)) {
      loseConds.push(`避免脱离兵线掩体直线走位，防范 ${B.name} 的「${bFirst}」先手控制。`);
    } else if (isRanged(B) && !isRanged(A)) {
      loseConds.push(`避免在半血以下为补单个远程兵承受 ${B.name} 连续多次免费消耗。`);
    } else {
      loseConds.push(`河道与三角草视野尚未就位前，避免把兵线压过河道中线后仍交位移深追。`);
    }
    if (!isSup) {
      loseConds.push(`对手刚合成「${bItem}」或率先升 6 级而我方尚未回城补装时，切忌 1v1 正面硬拼。`);
    }

    // 双视角打法（严格按分路隔离，辅助绝不出现补刀/单带）
    const safePlan = isSup ? [
      `【稳健保排】前 3 级优先守住外侧草丛与三角草视野，确保己方核心安全发育，不强行越兵线先手。`,
      `【技能纪律】只打“对手先交控制技能打空 → 我方反手控场”的稳健交换，关键保护技留给敌方突进瞬间。`,
      `【视野与防装】每次回城常备控制守卫，逆风优先补抗性鞋与团队保命件，提高小龙团容错率。`
    ] : (isJg ? [
      `【稳健刷野】前 3 级以完整清野与保血量为主，尽量错开对手强势半区，不盲目无视野入侵。`,
      `【反蹲优先】优先反蹲敌方可能抓人的压线边路，只在对手交出位移或血线偏低时出手。`,
      `【控图止损】回城常备控制守卫，龙坑与河道视野先行，避免在缺乏线权时硬开中立资源。`
    ] : [
      `【稳健对线】前 3 级以稳定补刀与保持健康血量为第一目标，宁可放弃风险过高的远程兵也不贸然换血。`,
      `【换血纪律】只打“对手先交核心技能打空 → 我方反打一套即撤”的稳赚交换，不追入敌方兵堆。`,
      `【容错出装】首次回城优先补草鞋、针对抗性或续航小件与控制守卫，大幅降低被单杀风险。`
    ]);

    const aggroPlan = isSup ? [
      `【抢 2 压制】协助下路射手快速清完第一波兵与第二波首个近战兵抢 2 级，第一时间发难逼闪或击杀。`,
      `【线权游走】兵线压入敌方塔下后立刻向河道与中路靠拢，配合打野入侵野区或控下巢虫与小龙。`,
      `【视野压迫】顺风主动将真眼压入敌方野区入口，持续压缩 ${B.name} 的活动与游走空间。`
    ] : (isJg ? [
      `【主动入侵】利用前期野区强度优势抢占 3:30 河道蟹并入侵敌方半区，持续压缩 ${B.name} 发育空间。`,
      `【节奏滚雪球】围绕有稳定控制的边路连续发动突袭，击杀后直接转拿巢虫、小龙与防御塔镀层。`,
      `【装备压制】顺风尽早合成「${aItem}」强化单挑与抓单能力，不给对手喘息发育时间。`
    ] : [
      `【抢 2 压制】开局抢占 2 级时间差直接前压换血逼闪，随后控住回推线持续惩罚对手补刀。`,
      `【滚雪球节奏】算准 3 级与 6 级斩杀线及技能冷却，拿到血量优势后慢推囤线越塔或转河道控资源。`,
      `【装备压制】顺风第一时间合成「${aItem}」，将对线优势转化为防御塔镀层、小龙与边路牵制。`
    ]);

    return {
      lights,
      winConds: winConds.slice(0, 2),
      loseConds: loseConds.slice(0, 2),
      playstyles: { safe: safePlan, aggro: aggroPlan }
    };
  }

  /* ---------------- 扩展引擎：本局针对性出装 & 符文微调（打对手 B 专属） ---------------- */
  function buildMatchupAdjustments(A, B, lane) {
    const items = [];
    const isMeleeA = !isRanged(A);
    const isRangedB = isRanged(B);
    const isTankA = ['tank', 'vanguard', 'juggernaut'].includes(A.cls);
    const isApA = A.dmg === 'ap' || (A.dmg !== 'ad' && ['burst', 'battle', 'poke', 'magesup'].includes(A.cls));
    const isAdcA = A.cls === 'marksman';
    const isSupA = lane === 'support';

    // 1. 出门装微调
    if (lane !== 'jungle' && lane !== 'support') {
      if (isMeleeA && isRangedB) {
        items.push({ tag: '出门装微调', title: '多兰之盾 + 生命药水', why: `你是近战打 ${B.name}（${B.range} 码远程消耗），多兰盾配合回血能扛住前 5 级消耗，比常规进攻装稳得多。`, priority: 'high' });
      } else if (B.cls === 'poke' || B.cls === 'magesup') {
        items.push({ tag: '出门装微调', title: '多兰之盾 / 复用型药水', why: `面对 ${B.name} 的高频远程技能消耗，优先保血量续航，避免前 4 级被迫提前回城亏线。`, priority: 'mid' });
      }
    }

    // 2. 符文副系微调
    if (BURST_ASSASSINS.has(B.id) || ['assassin', 'burst'].includes(B.cls)) {
      items.push({ tag: '符文微调', title: '副系换「骸骨镀层」+ 成长生命值', why: `${B.name} 擅长一套爆发秒杀，骸骨镀层能直接挡掉他 3 级/6 级起手连招的大量伤害。`, priority: 'high' });
    } else if ((isMeleeA && isRangedB) || ['poke', 'battle'].includes(B.cls)) {
      items.push({ tag: '符文微调', title: '副系换「复苏之风」+ 生命值小符文', why: `面对 ${B.name} 的持续磨血消耗，复苏之风配合多兰盾回血效率极高。`, priority: 'high' });
    } else if (HEAVY_CC_CHAMPS.has(B.id) || ['vanguard', 'catcher'].includes(B.cls)) {
      items.push({ tag: '符文微调', title: '副系/小符文补「韧性」或带「净化」', why: `${B.name} 控制链极强，补韧性或水银鞋能大幅降低被控到死的风险。`, priority: 'mid' });
    }

    // 3. 鞋子微调
    if (HEAVY_CC_CHAMPS.has(B.id) || B.dmg === 'ap') {
      items.push({
        tag: '鞋子微调',
        title: B.dmg === 'ap' ? '水银之靴（高 AP + 控制首选）' : '水银之靴（解控制缩短被控时间）',
        why: B.dmg === 'ap' ? `${B.name} 为魔法伤害，早出魔抗鞋既减伤又能防被控制接爆发带走。` : `${B.name} 控制时间长，水银鞋的韧性能让你在被开后更快交出位移/闪现。`,
        priority: 'high'
      });
    } else if (B.dmg === 'ad' && (['marksman', 'skirmisher', 'juggernaut', 'assassin'].includes(B.cls))) {
      items.push({
        tag: '鞋子微调',
        title: isAdcA ? '铁板靴（劣势防单杀） / 常规攻速鞋（顺风）' : '铁板靴（护甲减免普攻伤害）',
        why: `${B.name} 高度依赖物理伤害与普攻输出，铁板靴对线期性价比极高。`,
        priority: isAdcA ? 'mid' : 'high'
      });
    }

    // 4. 功能针对小件（重伤 / 保命 / 视野）
    if (HEAL_CHAMPS.has(B.id)) {
      const gw = isTankA ? '棘刺背心（800 金）' : (isApA ? '湮灭宝珠（800 金）' : '死刑宣告（800 金）');
      items.push({ tag: '关键针对件', title: `提前补「${gw}」挂重伤`, why: `${B.name} 具备极强吸血/回血能力，第一件成装前后花 800 金补出重伤小件（不必急着合大件），对拼直接压制其回复。`, priority: 'high' });
    }
    if (B.id === 'Teemo' || B.id === 'Shaco' || B.id === 'Akali' || B.id === 'Twitch' || B.id === 'Evelynn' || B.id === 'Vayne') {
      items.push({ tag: '饰品微调', title: '6 级前换「扫描透镜」+ 每次回城带真眼', why: `面对 ${B.name} 的隐身/陷阱机制，扫描透镜和真眼能直接废掉他的核心地形与先手优势。`, priority: 'high' });
    }
    if (B.id === 'Malzahar' || B.id === 'Mordekaiser' || B.id === 'Skarner' || B.id === 'Warwick') {
      items.push({ tag: '保命针对件', title: isApA ? '中娅沙漏 / 女妖面纱' : '水银饰带（解关键压制/控制）', why: `防备 ${B.name} 的强点控/大招锁定，避免中后期团战被直接先手秒杀。`, priority: 'high' });
    } else if (B.dmg === 'ap' && (BURST_ASSASSINS.has(B.id) || B.cls === 'burst')) {
      const mr = isTankA ? '负极斗篷 / 败魔小件' : (isApA ? '女妖面纱 / 翠绿屏障' : (isSupA ? '钢铁烈阳之匣' : '饮魔刀（1300 金）'));
      items.push({ tag: '防爆发小件', title: `劣势先补「${mr}」`, why: `面对 ${B.name} 的高额 AP 爆发，提前补一件魔抗护盾小件能直接打破他的 6 级斩杀线。`, priority: 'mid' });
    } else if (B.dmg === 'ad' && BURST_ASSASSINS.has(B.id)) {
      const ar = isApA ? '探索者的护臂 → 中娅沙漏' : (isTankA ? '守望者铠甲 / 锁子甲' : (isSupA ? '骑士之誓 / 冰川圆盾' : '布甲 / 守护天使'));
      items.push({ tag: '防爆发小件', title: `劣势先补「${ar}」`, why: `面对 ${B.name} 的物理穿甲一套爆发，前期补出护甲小件能极大提升存活率。`, priority: 'mid' });
    }

    // 保底至少给出 2 条有针对性的微调建议
    if (items.length < 2) {
      items.push({
        tag: '通用防线',
        title: B.dmg === 'ap' ? '抗魔斗篷（400 金）+ 控制守卫' : '布甲（300 金）+ 控制守卫',
        why: `对线 ${B.name}（${DMG_TEXT[B.dmg] || '常规'}）若前期处于劣势，回家先花小钱补对应抗性小件与真眼稳住发育。`,
        priority: 'mid'
      });
    }
    return items.slice(0, 4);
  }

  function analyze(AId, BId, laneOverride) {
    const A = CHAMP_MAP[AId], B = CHAMP_MAP[BId];
    if (!A || !B) return null;
    const isMirror = A.id === B.id;
    const resolved = resolveLane(A, B, laneOverride);
    const lane = resolved.lane;
    const laneInfo = (L.meta && L.meta[lane]) || { name: K.lanes[lane], format: laneFormat(lane), icon: '◈', desc: '', tag: '', keys: [] };
    const curated = isMirror ? null : curatedFor(A, B);
    const laneCurated = !!(curated && (lane === 'top' || lane === 'mid') && A.lanes.includes(lane) && B.lanes.includes(lane));
    const muNotes = laneCurated && curated.notes ? curated.notes : null;
    const rangeStr = rangeText(A, B);
    const duo = (lane === 'bot' || lane === 'support') ? duoInfo(A, B) : null;
    const jg = lane === 'jungle' ? jungleCompare(A, B) : null;
    const aSpikes = laneSpikes(A, lane);
    const bSpikes = laneSpikes(B, lane);

    const levelRows = LEVELS.map((Lv, i) => {
      let ap = lanePower(A, lane, i), bp = lanePower(B, lane, i);
      let diff = ap - bp;
      let winner = diff >= 5 ? 'me' : (diff <= -5 ? 'foe' : 'even');
      const aSp = aSpikes.find(s => s.lv === Lv.lv) || null;
      const bSp = bSpikes.find(s => s.lv === Lv.lv) || null;
      let note = null;
      let curatedAligned = false;
      if (muNotes && muNotes.lv && muNotes.lv[Lv.key]) {
        note = muNotes.lv[Lv.key];
        const noteWin = inferNoteWinner(note, A, B);
        if (noteWin) {
          winner = noteWin;
          curatedAligned = true;
          // 同步校准数值方向，确保引擎判定、进度条与精校笔记 100% 方向一致、绝不自相矛盾
          if (noteWin === 'me' && diff < 6) { diff = 8; ap = clamp(bp + 8, 30, 99); }
          else if (noteWin === 'foe' && diff > -6) { diff = -8; bp = clamp(ap + 8, 30, 99); }
          else if (noteWin === 'even' && Math.abs(diff) >= 5) { const avg = Math.round((ap + bp) / 2); ap = avg; bp = avg; diff = 0; }
        }
      }
      let who;
      if (winner === 'me') who = `${A.name} ${curatedAligned ? '占优（精校）' : winWord(diff)}`;
      else if (winner === 'foe') who = `${B.name} ${curatedAligned ? '占优（精校）' : winWord(diff)}`;
      else who = curatedAligned ? '双方五五开（精校）' : '双方接近';
      return {
        lv: Lv.lv, short: Lv.short, name: Lv.name,
        aPow: ap, bPow: bp, diff, winner, who,
        aSpike: aSp, bSpike: bSp, curatedAligned,
        advice: levelAdvice(A, B, Lv.lv, diff, aSp, bSp, lane, rangeStr, duo, jg),
        note
      };
    });

    const wMap = {
      top: [0.16, 0.14, 0.16, 0.20, 0.16, 0.18],
      mid: [0.14, 0.14, 0.18, 0.20, 0.18, 0.16],
      jungle: [0.12, 0.14, 0.22, 0.20, 0.16, 0.16],
      bot: [0.16, 0.14, 0.16, 0.20, 0.16, 0.18],
      support: [0.16, 0.14, 0.16, 0.20, 0.16, 0.18]
    };
    const w = wMap[lane] || wMap.top;
    const weighted = levelRows.reduce((s, r, i) => s + r.diff * w[i], 0);
    const overallRaw = clamp(weighted / 100 * 4.4 + muBase(A.cls, B.cls) * (lane === 'jungle' ? 0.12 : 0.2), -3.2, 3.2);
    const theoryOverall = clamp(laneCurated ? curated.s : overallRaw, -3.4, 3.4);
    const theoryWinRate = clamp(Math.round(50 + theoryOverall * 10), 10, 90);

    // 仅当 OP.GG 同分路真实样本 >= 100 场时才作为统计胜率融合展示；< 100 场明确标注样本不足，不展示误导性百分比
    const directOpgg = directMetaWin(A, B, lane);
    const hasReliableOpgg = !!(directOpgg && directOpgg.games >= 100);
    let overall = theoryOverall;
    let winRate = theoryWinRate;
    let dataNote = null;
    if (hasReliableOpgg) {
      const opggScore = clamp((directOpgg.win - 0.5) * 32, -3.2, 3.2);
      const alpha = clamp(0.60 + Math.min(directOpgg.games, 2000) / 2000 * 0.25, 0.60, 0.85);
      overall = clamp(theoryOverall * (1 - alpha) + opggScore * alpha, -3.4, 3.4);
      const opggPct = Math.round(directOpgg.win * 100);
      winRate = clamp(Math.round(theoryWinRate * (1 - alpha) + opggPct * alpha), 15, 85);
      const opggStr = (directOpgg.win * 100).toFixed(1) + '%';
      const earlyDiffAvg = (levelRows[0].diff + levelRows[1].diff + levelRows[2].diff) / 3;
      const laneVsGlobalDiverge = (earlyDiffAvg >= 4 && directOpgg.win < 0.495) || (earlyDiffAvg <= -4 && directOpgg.win > 0.505);
      const diverge = laneVsGlobalDiverge || (((theoryWinRate - 50) * (directOpgg.win - 0.5) < 0) && (Math.abs(theoryWinRate - directOpgg.win * 100) >= 5));
      if (diverge) {
        if ((earlyDiffAvg >= 4 || theoryWinRate > 50) && directOpgg.win < 0.5) {
          dataNote = `对线期 vs 整局胜率提示：前中期机制看 ${A.name} 更具对线主动权，但 OP.GG 铂金+ 直接对位胜率为 ${opggStr}（样本 ${directOpgg.games} 场），说明 ${B.name} 在容错率、清线或中后期团战上更稳健。建议把对线优势转化为镀层与团队资源，避免失误被反打。`;
        } else {
          dataNote = `对线期 vs 整局胜率提示：虽然前期机制偏向 ${B.name}，但 OP.GG 铂金+ 直接对位胜率达到 ${opggStr}（样本 ${directOpgg.games} 场），说明 ${A.name} 稳住前期后在整局实战中胜率更高。`;
        }
      } else {
        dataNote = `统计融合说明：综合倾向已按大样本主导（权重 ${Math.round(alpha * 100)}%）融合 OP.GG 铂金+ 直接对位胜率 ${opggStr}（样本 ${directOpgg.games} 场）。`;
      }
    } else if (directOpgg && directOpgg.games >= 30) {
      dataNote = `小样本提示：OP.GG 铂金+ 收录 ${directOpgg.games} 场直接对位（胜率 ${(directOpgg.win * 100).toFixed(1)}%），样本量尚未满 100 场，结论仅供辅助参考，请结合 01 机制倾向判断。`;
    } else if (directOpgg && directOpgg.games > 0) {
      dataNote = `样本量提示：OP.GG 当前仅收录 ${directOpgg.games} 场直接对位样本（低于 30 场统计底线），为避免极小样本误导，本页不展示百分比胜率，仅提供基于英雄机制的五档定性倾向参考。`;
    }

    const d = i => levelRows[i].diff;
    const scale = v => clamp(v / 100 * 6.2 + overall * 0.28, -3.2, 3.2);
    const earlyScore = scale(d(0) * 0.25 + d(1) * 0.25 + d(2) * 0.35 + d(3) * 0.15);
    const midScore = scale(d(3) * 0.45 + d(4) * 0.55);
    const lateScore = scale(d(4) * 0.4 + d(5) * 0.6);

    const midBias = midScore + (d(3) * 0.45 + d(4) * 0.55) / 50 * 0.6;
    const lateBias = lateScore + (d(4) * 0.4 + d(5) * 0.6) / 50 * 0.6;
    const aActiveItem = activeItem(A, lane);
    const bActiveItem = activeItem(B, lane);
    const tpA = hasTeleport(A, lane);
    const itemPair = `装备质变：你「${aActiveItem.n}」——${aActiveItem.d}；对手「${bActiveItem.n}」——${bActiveItem.d}。`;
    let earlyTitle, earlySub, midSub, lateSub, midText, lateText;
    if (jg) {
      earlyTitle = '前期野区'; earlySub = '开局路线 · 3 级抓人 · 河蟹';
      midSub = '6 级大招 · 控小龙 / 先锋'; lateSub = '大龙团 · 惩戒 · 视野';
      midText = `野区 6-11 级节奏：L6 ${levelRows[3].who}（${levelRows[3].aPow}:${levelRows[3].bPow}），L11 ${levelRows[4].who}（${levelRows[4].aPow}:${levelRows[4].bPow}）。${itemPair}${midBias >= 0.45 ? `${A.name} 这一阶段更主动：6 级后围绕小龙/先锋落位，入侵对手野区把 ${aActiveItem.n} 成型的那一波换成资源；` : (midBias > -0.45 ? '双方节奏接近：谁先到 6 级、谁先控河蟹/小龙谁拿主动权，别在河道空耗；' : `${B.name} 这一阶段更主动：少进他野区，守住己方野区增益 与河道视野，等你的质变等级。`)}`;
      lateText = `16 级后期强度：${A.name} ${lanePower(A, lane, 5)} vs ${B.name} ${lanePower(B, lane, 5)}（${levelRows[5].who}）。${lateBias >= 0.45 ? `${A.name} 后期团战与资源控制更占优：${K.classes[A.cls].strength}——围绕大龙/远古龙做视野，惩戒留给关键资源。` : (lateBias > -0.45 ? '后期基本五五开：大龙/远古龙团先占视野，谁先落位、谁先交惩戒谁被动。' : `${B.name} 后期更棘手（强度 ${levelRows[5].bPow} vs ${levelRows[5].aPow}）：${K.classes[B.cls].strength}——别在野区单独碰面，尽量抓他队友落单、逼团前先消耗。`)}`;
    } else if (lane === 'mid') {
      earlyTitle = '对线期 · 中路'; earlySub = '抢线权 · 清线游走 · 河道蟹';
      midSub = '大招波 · 清线游走 · 小龙 / 先锋'; lateSub = '团战输出 · 大龙 · 清线';
      midText = `中路 6-11 级节奏：L6 ${levelRows[3].who}（${levelRows[3].aPow}:${levelRows[3].bPow}），L11 ${levelRows[4].who}（${levelRows[4].aPow}:${levelRows[4].bPow}）。${itemPair}${midBias >= 0.45 ? `清完后排兵就往河道/边路靠，把 ${aActiveItem.n} 成型的那一波换成小龙、先锋或边路人数差；` : (midBias > -0.45 ? '谁先清完线谁先动：盯紧 6 级大招波与河道蟹，别在中路空耗技能；' : `${B.name} 清线游走更主动：兵线别过河道中线，用两侧河道真眼拖住他的支援，等你的质变等级。`)}`;
      lateText = `16 级后期强度：${A.name} ${lanePower(A, lane, 5)} vs ${B.name} ${lanePower(B, lane, 5)}（${levelRows[5].who}）。${lateBias >= 0.45 ? `${A.name} 后期清线与团战更占优：${K.classes[A.cls].strength}——抱团逼大龙，站在队友保护圈内打满 AOE/控制。` : (lateBias > -0.45 ? '后期基本五五开：谁先被开、谁闪现交得早决定团战，围绕大龙做视野打人数差。' : `${B.name} 后期更棘手（强度 ${levelRows[5].bPow} vs ${levelRows[5].aPow}）：${K.classes[B.cls].strength}——兵线别过河道，抢龙坑视野，抓他落单。`)}`;
    } else if (duo) {
      earlyTitle = '对线期 2v2'; earlySub = '抢 2 级 · 换血 · 兵线';
      midSub = '大招波 · 首件成装 · 资源团'; lateSub = '团战 · 大龙 · 站位';
      midText = `6-11 级对比：L6 ${levelRows[3].who}（${levelRows[3].aPow}:${levelRows[3].bPow}），L11 ${levelRows[4].who}（${levelRows[4].aPow}:${levelRows[4].bPow}）。${itemPair}${midBias >= 0.45 ? `推完线先动，把 ${aActiveItem.n} 成型的那一波换成小龙/先锋或镀层。` : (midBias > -0.45 ? '谁先做出第一件成装谁掌握主动权：盯紧 6 级大招波与第一条小龙。' : `${B.name} 在这个阶段更舒服：兵线别过河，用视野拖住他的节奏，等你的质变等级。`)}`;
      lateText = `16 级后期强度：${A.name} ${lanePower(A, lane, 5)} vs ${B.name} ${lanePower(B, lane, 5)}（${levelRows[5].who}）。${lateBias >= 0.45 ? `${A.name} 后期更占优：${K.classes[A.cls].strength}——抱团逼大龙，别给翻盘机会。` : (lateBias > -0.45 ? '后期基本五五开：谁先被开、谁闪现交得早决定团战，围绕大龙做视野打人数差。' : `${B.name} 后期更棘手（强度 ${levelRows[5].bPow} vs ${levelRows[5].aPow}）：${K.classes[B.cls].strength}——别和他单带对位，跟团逼大龙团，抓他队友落单，尽量在他接管比赛前结束。`)}`;
    } else {
      earlyTitle = '对线期 · 上路'; earlySub = '抢 2 级 · 控线 · 防 3 级抓';
      midSub = tpA ? '大招波 · 首件成装 · 传送 / 镀层' : '大招波 · 首件成装 · 镀层 / 先锋';
      lateSub = tpA ? '单带 · 大龙 · 传送绕后' : '单带 · 大龙 · 提前落位';
      midText = `上路 6-11 级节奏：L6 ${levelRows[3].who}（${levelRows[3].aPow}:${levelRows[3].bPow}），L11 ${levelRows[4].who}（${levelRows[4].aPow}:${levelRows[4].bPow}）。${itemPair}${midBias >= 0.45 ? `把兵线压进塔吃镀层，${tpA ? '或用传送支援小龙/先锋' : '推完线配合打野控先锋/巢虫'}，把 ${aActiveItem.n} 成型的那一波换成边路优势；` : (midBias > -0.45 ? `谁先做出第一件成装谁掌握主动权：盯紧 6 级大招波、兵线与${tpA ? '传送支援' : '先锋资源'}时机；` : `${B.name} 在这个阶段更舒服：兵线控在己方半场，${tpA ? '留传送防边路被越塔' : '保血量防越塔'}，用视野拖住他的节奏。`)}`;
      lateText = `16 级后期强度：${A.name} ${lanePower(A, lane, 5)} vs ${B.name} ${lanePower(B, lane, 5)}（${levelRows[5].who}）。${lateBias >= 0.45 ? `${A.name} 后期单带与团战更占优：${K.classes[A.cls].strength}——把兵线带到对手二塔逼回防，再${tpA ? '用传送/绕后' : '提前转线绕后'}打人数差。` : (lateBias > -0.45 ? `后期基本五五开：大龙/远古龙团前先站视野，单带时留${tpA ? '传送' : '位移与闪现'}防被抓，谁先被开谁输团。` : `${B.name} 后期更棘手（强度 ${levelRows[5].bPow} vs ${levelRows[5].aPow}）：${K.classes[B.cls].strength}——别和他单带对位，跟团逼大龙，尽量在他接管比赛前结束。`)}`;
    }

    const phases = [
      { key: 'early', lv: '1-5 级', title: earlyTitle, sub: earlySub, score: earlyScore, label: phaseLabel(earlyScore), text: phaseTextEarly(A, B, levelRows, lane, rangeStr, duo, jg) },
      { key: 'mid', lv: '6-11 级', title: '节奏期', sub: midSub, score: midScore, label: phaseLabel(midScore), text: midText },
      { key: 'late', lv: '12 级+', title: '决胜期', sub: lateSub, score: lateScore, label: phaseLabel(lateScore), text: lateText }
    ];

    const verdict = verdictOf(overall, lane, tpA);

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
    const itemNote = laneCurated && muNotes && muNotes.item ? { who: muNotes.item[0], item: muNotes.item[1], text: muNotes.item[2] } : null;
    const pickCounter = B.dmg === 'ad' ? 'vsAd' : (B.dmg === 'ap' ? 'vsAp' : (B.cls === 'enchanter' || B.id === 'DrMundo' || B.id === 'Nasus' || B.id === 'Warwick' ? 'vsHeal' : 'vsCC'));

    const textbook = laneTextbook(A, B, lane, overall, laneCurated ? curated : null, rangeStr, duo);
    const theirTips = laneCurated && curated.theirs.length ? curated.theirs : [];
    const combat = buildCombatModel(A, B, lane, levelRows, laneCurated ? curated : null, duo, jg);
    const adjustments = buildMatchupAdjustments(A, B, lane);

    return {
      A, B, isMirror, lane, laneName: laneInfo.name, laneInfo, laneFormat: laneInfo.format,
      laneOptions: resolved.options, sharedLane: resolved.shared,
      curated: laneCurated, hasNotes: !!muNotes,
      aSpikes, bSpikes, combat, adjustments,
      overall, overallRaw, theoryOverall, theoryWinRate, winRate, hasReliableOpgg, verdict, directOpgg, dataNote,
      levels: levelRows, phases,
      summary: isMirror ? `镜像对局（${A.name} vs ${B.name}）：双方技能与数值完全一致，胜负完全取决于抢 2 级、技能命中率、先手躲关键技能与打野介入。` : buildSummary(A, B, overall, phases, laneCurated ? curated : null, lane, jg, tpA),
      rangeText: rangeStr, duo, jungle: jg,
      itemSpike, foeItemSpike, itemRows, counterItems, pickCounter, itemNote, foeBuild,
      textbook, theirTips, watch: enemyNotes(A, B, lane),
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
  function verdictOf(overall, lane, hasTp) {
    if (lane === 'jungle') {
      if (overall >= 2.2) return { t: '野区碾压', sub: '刷野、单挑、抓人全面压过对手，从开局入侵控到第一条小龙', k: 'great', en: 'JUNGLE GAP' };
      if (overall >= 1.2) return { t: '野区占优', sub: '主动抢河蟹、入侵反野，把野区优势换成小龙与先锋', k: 'adv', en: 'JUNGLE WIN' };
      if (overall >= 0.45) return { t: '野区小优', sub: '节奏略占上风，3 级窗口与河蟹是滚雪球起点', k: 'slight', en: 'SLIGHT EDGE' };
      if (overall > -0.45) return { t: '野区均势', sub: '镜像刷野比谁先动：3 级抓人、河蟹与小龙决胜负', k: 'even', en: 'EVEN JUNGLE' };
      if (overall > -1.2) return { t: '野区小劣', sub: '避开对手开局半区，守住己方河蟹与视野，靠反蹲止损', k: 'slight-bad', en: 'SLIGHT DOWN' };
      if (overall > -2.2) return { t: '野区劣势', sub: '别在河道硬碰面，换半区刷野，优先抓对手不在的边路', k: 'bad', en: 'TOUGH JUNGLE' };
      return { t: '野区崩盘', sub: '守住己方野区与等级，别送节奏，靠反蹲和团战找机会', k: 'great-bad', en: 'NIGHTMARE' };
    }
    if (lane === 'mid') {
      if (overall >= 2.2) return { t: '线权大优', sub: '清线、消耗、支援全面占优：清完后排兵就游走边路与河道', k: 'great', en: 'MID KING' };
      if (overall >= 1.2) return { t: '线权占优', sub: '先清线先动，把中路线权换成河道蟹、边路支援与小龙', k: 'adv', en: 'MID WIN' };
      if (overall >= 0.45) return { t: '线权小优', sub: '清线略快，清完就动，别在中路空耗技能', k: 'slight', en: 'SLIGHT EDGE' };
      if (overall > -0.45) return { t: '线权均势', sub: '谁先清完后排兵谁先动：盯紧河道蟹与两侧草丛', k: 'even', en: 'EVEN MID' };
      if (overall > -1.2) return { t: '线权小劣', sub: '用技能清线保塔，跟打野节奏游走，别无视野过河道', k: 'slight-bad', en: 'SLIGHT DOWN' };
      if (overall > -2.2) return { t: '线权劣势', sub: '塔前清线吃经验，插好两侧河道真眼，等打野与边路支援', k: 'bad', en: 'TOUGH MID' };
      return { t: '线权大劣', sub: '守住中一塔与等级，别在中路被单杀，靠团战补发育', k: 'great-bad', en: 'NIGHTMARE' };
    }
    if (lane === 'bot' || lane === 'support') {
      if (overall >= 2.2) return { t: '下路大优', sub: '抢 2 级与换血全面压制，把优势换成镀层与小龙节奏', k: 'great', en: 'BOT GAP' };
      if (overall >= 1.2) return { t: '下路占优', sub: '主动抢 2 级压线换血，围绕第一条小龙扩大优势', k: 'adv', en: 'BOT WIN' };
      if (overall >= 0.45) return { t: '下路小优', sub: '对线细节略占上风，稳住视野防 3 级打野抓下即可压制', k: 'slight', en: 'SLIGHT EDGE' };
      if (overall > -0.45) return { t: '下路五五开', sub: '双人路均势，胜负看抢 2 级、辅助先手命中率与打野节奏', k: 'even', en: 'EVEN BOT' };
      if (overall > -1.2) return { t: '下路小劣', sub: '稳健补刀保血量，站辅助保护位防先手，等打野或中期团战', k: 'slight-bad', en: 'SLIGHT DOWN' };
      if (overall > -2.2) return { t: '下路劣势', sub: '让线回推塔前补刀，保住等级与血量，避免被越塔滚雪球', k: 'bad', en: 'TOUGH BOT' };
      return { t: '下路大劣', sub: '塔下吃经验保发育，别被强开送双杀，靠中后期团战翻盘', k: 'great-bad', en: 'NIGHTMARE' };
    }
    if (overall >= 2.2) return { t: '大优对位', sub: '从 1 级压到 16 级，把优势换成镀层、单带与资源', k: 'great', en: 'HARD WIN' };
    if (overall >= 1.2) return { t: '优势对位', sub: '主动压线换血，把优势换成镀层、峡谷先锋与单带', k: 'adv', en: 'WIN LANE' };
    if (overall >= 0.45) return { t: '小优对位', sub: '对线细节略占上风，控好兵线与 3 级防抓就能滚雪球', k: 'slight', en: 'SLIGHT EDGE' };
    if (overall > -0.45) return { t: '均势对位', sub: '上路五五开，看控线、换血细节与打野时机', k: 'even', en: 'EVEN MATCHUP' };
    if (overall > -1.2) return { t: '小劣对位', sub: hasTp ? '稳住血线与兵线，留传送/闪现等对手失误或支援边路' : '稳住血线与兵线，留闪现等对手失误或呼叫打野反蹲', k: 'slight-bad', en: 'SLIGHT DOWN' };
    if (overall > -2.2) return { t: '劣势对位', sub: '避战控线，塔前补刀，呼叫打野反蹲', k: 'bad', en: 'TOUGH LANE' };
    return { t: '大劣对位', sub: '稳住等级吃经验，别送人头，等团战与单带翻盘', k: 'great-bad', en: 'NIGHTMARE' };
  }
  function buildSummary(A, B, overall, phases, curated, lane, jg, hasTp) {
    if (curated) return curated.why;
    const p = phases.map(x => x.label.t);
    const trend = `前期${p[0]}、中期${p[1]}、后期${p[2]}`;
    if (lane === 'jungle') {
      const ja = junglePlan(A), jb = junglePlan(B);
      const base = `开局 ${ja.start} vs ${jb.start}：${A.name} ${ja.clear}；${B.name} ${jb.clear}。`;
      const vt = verdictOf(overall, lane).t;
      if (overall >= 1.2) return `${vt}（${trend}）：${jg.earlyTip} ${base}${A.name} 要主动入侵/控资源，把优势换成河蟹、小龙和先锋；${B.name} 只能错开半区刷野、靠反蹲翻盘。`;
      if (overall >= 0.45) return `${vt}（${trend}）：${jg.earlyTip} ${A.name} 利用路线差与 3 级抓人窗口先控河蟹/小龙；${B.name} 野区单挑与节奏稍弱，别在河道被先手。`;
      if (overall > -0.45) return `${vt}（${trend}）：双方节奏点接近（${ja.start} vs ${jb.start}）。比谁先到 3 级、谁先抢到河蟹，以及谁先在边路打出人数差；没机会就镜像刷野保发育。`;
      if (overall > -1.2) return `${vt}（${trend}）：${jg.earlyTip} ${B.name} 节奏略占先，${A.name} 别在河道硬碰，错开半区刷、用惩戒保己方河蟹，优先反蹲他不在的一侧。`;
      return `${vt}（${trend}）：${jg.earlyTip} ${B.name} 在野区单挑与节奏上都更强势，${A.name} 要避开他的开局半区、镜像换野，靠线上反蹲与后期团战找机会。`;
    }
    if (lane === 'mid') {
      if (overall >= 1.2) return `中路整体${verdictOf(overall, lane).t}（${trend}）：${A.name} 清线速度与线权都占优，清完后排兵立刻支援河道/边路；${B.name} 只能塔前吃线，注意别被越塔或断线。`;
      if (overall >= 0.45) return `中路整体${verdictOf(overall, lane).t}（${trend}）：${A.name} 线权略占上风，先清完后排兵再动，别在中路和 ${B.name} 空对拼；${B.name} 清线偏慢，需要打野帮忙解线。`;
      if (overall > -0.45) return `中路整体${verdictOf(overall, lane).t}（${trend}）：双方线权接近，谁先清完后排兵谁先动。重点看河道蟹、两侧草丛视野与边路支援，别在中路空耗技能。`;
      if (overall > -1.2) return `中路整体${verdictOf(overall, lane).t}（${trend}）：${B.name} 清线/消耗略占主动，${A.name} 用技能清线保塔、跟打野节奏游走，别无视野越过河道中线。`;
      return `中路整体${verdictOf(overall, lane).t}（${trend}）：${B.name} 在清线、消耗与游走上都更主动，${A.name} 守住中一塔吃线、做两侧河道视野，等打野与边路支援，别在中路被单杀。`;
    }
    const rangeBit = isRanged(A) && isRanged(B) && Math.abs(A.range - B.range) >= 25 ? `${A.range > B.range ? A.name : B.name} 射程远 ${Math.abs(A.range - B.range)} 码，拉扯与卡射程是这局的关键；` : '';
    const head = lane === 'bot' || lane === 'support' ? '下路 2v2 对位' : '上路对位';
    if (lane === 'bot' || lane === 'support') {
      if (overall >= 1.2) return `${head}整体大优（${trend}）：${rangeBit}${A.name} 要主动打节奏，把优势换成镀层、小龙和装备；${B.name} 只能稳健发育拖后期或呼叫打野。`;
      if (overall >= 0.45) return `${head}整体小优（${trend}）：${rangeBit}${A.name} 对线细节占优，重点是抢 2 级与兵线；${B.name} 容错更低，别给他抓到失误。`;
      if (overall > -0.45) return `${head}整体均势（${trend}）：${rangeBit}双方各有强势等级，胜负取决于兵线处理、技能命中率和打野节奏。`;
      if (overall > -1.2) return `${head}整体小劣（${trend}）：${rangeBit}${B.name} 略占主动，${A.name} 稳线发育、避免被单杀，靠中后期团战找机会。`;
      return `${head}整体劣势（${trend}）：${rangeBit}${B.name} 在多个等级段都更强势，${A.name} 塔前补刀、呼叫打野反蹲。`;
    }
    if (overall >= 1.2) return `上路整体${verdictOf(overall, lane).t}（${trend}）：${rangeBit}${A.name} 要主动压线换血，把优势换成镀层、峡谷先锋和单带压力；${B.name} 想翻盘只能靠稳健补刀拖后期或呼叫打野。`;
    if (overall >= 0.45) return `上路整体${verdictOf(overall, lane).t}（${trend}）：${rangeBit}${A.name} 控线与换血细节占优，抢 2 级压一波、3 级前做好河道视野就能滚雪球；${B.name} 容错更低。`;
    if (overall > -0.45) return `上路整体${verdictOf(overall, lane).t}（${trend}）：${rangeBit}双方各有强势等级，胜负取决于兵线控制、换血细节与打野第一波抓上，谁先犯错谁被滚雪球。`;
    if (overall > -1.2) return `上路整体${verdictOf(overall, lane, hasTp).t}（${trend}）：${rangeBit}${B.name} 略占主动，${A.name} 要把兵线控在己方半场、避免被单杀，${hasTp ? '留传送与打野反蹲找机会' : '呼叫打野反蹲找机会'}。`;
    return `上路整体${verdictOf(overall, lane).t}（${trend}）：${rangeBit}${B.name} 在多个等级段都更强势，${A.name} 要稳住等级、塔前补刀，别越兵线换血。`;
  }

  /* ---------------- 版本速报 ---------------- */
  function patchFor(id) {
    if (!P || !P.champions) return null;
    return P.champions.find(c => c.id === id) || null;
  }
  function patchList() { return P || { patch: '', source: '', champions: [], others: [], statChanges: [] }; }

  /* ---------------- 针对对位自适应符文（保留主系合法性 + 3 个属性小符文动态微调） ---------------- */
  const PHASE_PREF_VS = new Set(['Darius', 'Nasus', 'Olaf', 'Tryndamere', 'Mordekaiser', 'Sett', 'Garen', 'Volibear', 'Trundle', 'TahmKench']);
  function adaptRunesForMatchup(hero, opp, lane, meta, fallbackRune) {
    const pool = (meta && Array.isArray(meta.runes) && meta.runes.length) ? meta.runes : (meta && meta.rune ? [meta.rune] : []);
    const baseRaw = pool[0] || fallbackRune;
    if (!baseRaw) return null;
    const cloneRune = r => ({
      ps: String(r.ps || ''), ss: String(r.ss || ''),
      ids: (r.ids || []).map(String),
      shards: (r.shards && r.shards.length === 3 ? r.shards : ['5008', '5008', '5001']).map(String),
      pick: r.pick != null ? r.pick : null,
      win: r.win != null ? r.win : null,
      games: r.games != null ? r.games : null,
      _fallback: !!r._fallback
    });
    const base = cloneRune(baseRaw);
    const adapted = cloneRune(baseRaw);
    const changedIds = [];
    const changedShards = [];
    const reasons = [];

    if (opp && lane !== 'jungle') {
      const oppIsBurst = BURST_ASSASSINS.has(opp.id) || ['assassin', 'burst'].includes(opp.cls);
      const oppIsPoke = (!isRanged(hero) && isRanged(opp)) || opp.cls === 'poke' || opp.cls === 'magesup';
      const oppIsBruiserOrTank = ['juggernaut', 'tank', 'vanguard'].includes(opp.cls);
      const oppIsJugChase = opp.cls === 'juggernaut' || PHASE_PREF_VS.has(opp.id);
      const pickKeystone = (ids, why) => {
        const hit = pool.find(r => ids.includes(String((r.ids || [])[0] || '')));
        if (!hit || String(adapted.ids[0]) === String(hit.ids[0])) return false;
        Object.assign(adapted, cloneRune(hit));
        changedIds.push(String(adapted.ids[0]));
        reasons.push(why);
        return true;
      };

      // 1) 全英雄基石级智能择优：在 OP.GG 铂金+ 真实多套高频符文 pool 中按对手类型动态切换
      let switched = false;
      if ((isRanged(hero) && oppIsJugChase) || (hero.cls === 'juggernaut' && isRanged(opp)) || (oppIsJugChase && !switched)) {
        switched = pickKeystone(['8230'], `基石切换为相位猛冲（拉扯规避 ${opp.name} 的减速贴身与追击）`);
      }
      if (!switched && oppIsPoke) {
        switched = pickKeystone(['8021'], `基石切换为迅捷步法（提升续航扛住 ${opp.name} 远程消耗）`);
      }
      if (!switched && oppIsBruiserOrTank && ['marksman', 'skirmisher', 'juggernaut', 'battle'].includes(hero.cls)) {
        switched = pickKeystone(['8010', '8008'], `基石优先长战线输出（应对 ${opp.name} 的持续对拼与坦度）`);
      }
      if (!switched && oppIsBurst && ['skirmisher', 'juggernaut', 'tank'].includes(hero.cls)) {
        switched = pickKeystone(['8437'], `基石切换为不灭之握（提升短换血容错抗衡 ${opp.name} 爆发）`);
      }
      if (!switched && !oppIsBruiserOrTank && ['burst', 'assassin', 'poke'].includes(hero.cls)) {
        switched = pickKeystone(['8112'], `基石切换为电刑（抓 ${opp.name} 脆皮窗口打短爆发）`);
      }
      if (!switched && oppIsBruiserOrTank && ['burst', 'poke', 'magesup'].includes(hero.cls)) {
        switched = pickKeystone(['8229', '8214', '8369'], `基石优先消耗/发育向（拉扯 ${opp.name} 前排）`);
      }

      // 2) 副系抗压位微调：高爆发刺客 → 骸骨镀层；近战打远程/消耗 → 复苏之风
      const isBurstFoe = oppIsBurst;
      const isPokeFoe = oppIsPoke;
      const hasResolveInIds = adapted.ps === '8400' || adapted.ss === '8400';

      if (isBurstFoe && lane !== 'support') {
        if (hasResolveInIds) {
          const idx = adapted.ids.findIndex(x => x === '8444' || x === '8429');
          if (idx >= 0) {
            adapted.ids[idx] = '8473';
            changedIds.push('8473');
            reasons.push(`抗压槽替换为骸骨镀层（抵挡 ${opp.name} 一套爆发）`);
          }
        } else if (adapted.ids.length >= 6 && adapted.ps !== '8400') {
          adapted.ss = '8400';
          adapted.ids[4] = '8473';
          adapted.ids[5] = '8451';
          changedIds.push('8473', '8451');
          reasons.push(`副系调整为坚决（骸骨镀层 + 过度生长，防 ${opp.name} 爆发秒杀）`);
        }
      } else if (isPokeFoe && lane !== 'support') {
        if (hasResolveInIds) {
          const idx = adapted.ids.findIndex(x => x === '8473' || x === '8429');
          if (idx >= 0) {
            adapted.ids[idx] = '8444';
            changedIds.push('8444');
            reasons.push(`抗压槽替换为复苏之风（缓解 ${opp.name} 持续远程消耗）`);
          }
        } else if (adapted.ids.length >= 6 && adapted.ps !== '8400') {
          adapted.ss = '8400';
          adapted.ids[4] = '8444';
          adapted.ids[5] = '8451';
          changedIds.push('8444', '8451');
          reasons.push(`副系调整为坚决（复苏之风 + 过度生长，扛住 ${opp.name} 消耗）`);
        }
      }

      // 3) 3 个属性小符文动态微调（始终保证 3 槽完整且合法）
      const heavyCC = HEAVY_CC_CHAMPS.has(opp.id) || ['vanguard', 'catcher'].includes(opp.cls);
      const earlyThreat = isBurstFoe || ['juggernaut', 'skirmisher'].includes(opp.cls) || opp.id === 'Pantheon' || opp.id === 'Renekton';
      if (heavyCC) {
        if (adapted.shards[2] !== '5013') {
          adapted.shards[2] = '5013';
          changedShards.push(2);
          reasons.push(`生存小符文换「韧性与减速抗性」（应对 ${opp.name} 控制链）`);
        }
      } else if (earlyThreat) {
        if (adapted.shards[2] !== '5011') {
          adapted.shards[2] = '5011';
          changedShards.push(2);
          reasons.push(`生存小符文换「固定生命 +65」（稳住 ${opp.name} 前期对拼）`);
        }
      } else if (adapted.shards[2] !== '5001') {
        adapted.shards[2] = '5001';
        changedShards.push(2);
        reasons.push(`生存小符文用「成长生命值」（中后期收益更高）`);
      }

      // 若是近战法师/战士打高爆发，且第一行仍是纯攻速但本身非普攻核心，保持原有更贴合玩家习惯
      if (hero.cls === 'burst' || hero.cls === 'poke') {
        if (adapted.shards[0] === '5005') {
          adapted.shards[0] = '5008';
          changedShards.push(0);
        }
      }
    }

    return {
      base,
      adapted,
      pool: pool.map(cloneRune),
      isAdapted: reasons.length > 0,
      changedIds,
      changedShards,
      reasons
    };
  }

  /* ---------------- 局势三态出装（均势主流 / 顺风压制 / 逆风抗压） ---------------- */
  function buildSituationalBuilds(hero, opp, lane, meta) {
    const mStarter = (meta && meta.starter && meta.starter.ids) ? meta.starter.ids : (lane === 'jungle' ? [1102, 2003] : (lane === 'support' ? [3865, 2003] : (hero.dmg === 'ap' ? [1056, 2003] : [1055, 2003])));
    const mBoots = (meta && meta.boots && meta.boots.ids) ? meta.boots.ids : (hero.dmg === 'ap' ? [3020] : (hero.cls === 'marksman' ? [3006] : [3047]));
    const mCore = (meta && meta.core && meta.core[0] && meta.core[0].ids) ? meta.core[0].ids.slice(0, 3) : [];
    const mFourth = (meta && meta.fourth) ? meta.fourth.slice(0, 3) : [];

    const isAp = hero.dmg === 'ap' || (hero.dmg !== 'ad' && ['burst', 'battle', 'poke', 'magesup'].includes(hero.cls));
    const isTank = hero.cls === 'tank' || hero.cls === 'vanguard';
    const isAdc = hero.cls === 'marksman';
    const isAssassin = hero.cls === 'assassin' || (hero.id === 'Jayce' && lane !== 'support');
    const isSup = lane === 'support';
    const oppAp = opp && opp.dmg === 'ap';
    const oppCC = opp && (HEAVY_CC_CHAMPS.has(opp.id) || ['vanguard', 'catcher'].includes(opp.cls));
    const oppHeal = opp && HEAL_CHAMPS.has(opp.id);
    const meleeVsRanged = opp && lane !== 'jungle' && lane !== 'support' && !isRanged(hero) && isRanged(opp);

    // 顺风压制：优先进攻鞋 + 高伤害滚雪球件
    const first = mCore[0];
    let aheadBoots = mBoots;
    let aheadCore = mCore.slice();
    let aheadFourth = mFourth.slice();
    if (isSup) {
      aheadBoots = [3158];
      aheadFourth = [3089, 4645, 3135].filter(() => isAp);
      if (!aheadFourth.length) aheadFourth = [3050, 3190, 2065];
    } else if (isAp) {
      aheadBoots = [3020];
      aheadCore = [first || 6653, 4645, 3089];
      aheadFourth = [3135, 3157, 4646];
    } else if (isAdc) {
      aheadBoots = [3006];
      aheadCore = [first || 3032, 3031, 3036];
      aheadFourth = [3072, 3085, 3046];
    } else if (isAssassin) {
      aheadBoots = [3158];
      aheadCore = [first || 3142, 6694, 3814];
      aheadFourth = [6697, 6699, 6333];
    } else if (isTank) {
      aheadBoots = [3009];
      aheadCore = [first || 3084, 3742, 4401];
      aheadFourth = [3075, 2502, 3065];
    } else {
      aheadBoots = [3006];
      aheadCore = [first || 6631, 3071, 6333];
      aheadFourth = [6610, 3053, 3161];
    }
    const dedupe = arr => arr.filter((x, i) => x && arr.indexOf(x) === i).slice(0, 3);
    aheadCore = dedupe(aheadCore);
    if (aheadCore.length < 3 && mCore.length) aheadCore = dedupe(aheadCore.concat(mCore));

    // 逆风抗压：根据对手伤害类型、控制与回复动态换装
    const behindStarter = meleeVsRanged ? [1054, 2003] : mStarter;
    const behindBoots = (oppAp || oppCC) ? [3111] : [3047];
    let behindCore = [first || (isAp ? 6653 : (isTank ? 3068 : 6631))];
    let antiItem = null;
    if (oppHeal) antiItem = isTank ? 3076 : (isAp ? 3916 : 3123);
    if (isAp) {
      behindCore.push(oppAp ? 3102 : 3157, 3116);
      if (antiItem) behindCore.splice(2, 0, antiItem);
    } else if (isAdc) {
      behindCore.push(oppAp ? 3156 : 3072, 3026);
    } else if (isTank) {
      behindCore.push(oppAp ? 2504 : 3143, oppHeal ? 3075 : 3065);
    } else if (isSup) {
      behindCore.push(3190, 3109);
    } else {
      behindCore.push(oppAp ? 3156 : 6333, 3053);
    }
    behindCore = dedupe(behindCore);
    const behindFourth = dedupe([antiItem, oppAp ? 4401 : 3143, 3026, 3157, 3053].filter(Boolean));

    return {
      even: {
        label: '均势主流',
        note: meta && !meta._src ? 'OP.GG 铂金+ 玩家高频主流出装与胜率' : '当前分路常规主流参考',
        starter: meta && meta.starter ? meta.starter : { ids: mStarter },
        boots: meta && meta.boots ? meta.boots : { ids: mBoots },
        core: (meta && meta.core && meta.core[0]) ? meta.core[0] : { ids: mCore },
        fourth: mFourth
      },
      ahead: {
        label: '顺风压制',
        note: `扩大雪球优先进攻鞋与输出成装，把 ${hero.name} 的优势尽快转化为推进与控资源`,
        starter: { ids: mStarter },
        boots: { ids: aheadBoots },
        core: { ids: aheadCore },
        fourth: dedupe(aheadFourth.filter(id => !aheadCore.includes(id)))
      },
      behind: {
        label: '逆风抗压',
        note: opp
          ? `针对 ${opp.name}（${oppAp ? '魔法' : '物理'}${oppCC ? ' · 强控' : ''}${oppHeal ? ' · 高回复' : ''}）切换保命防装${antiItem ? '并提前补重伤小件' : ''}`
          : '优先补抗性鞋与保命装备稳住团战容错',
        starter: { ids: behindStarter },
        boots: { ids: behindBoots },
        core: { ids: behindCore },
        fourth: dedupe(behindFourth.filter(id => !behindCore.includes(id)))
      }
    };
  }

  window.LOL_ENGINE = {
    analyze, champions: D.champions, champMap: CHAMP_MAP, classes: K.classes, lanes: K.lanes, dmgText: DMG_TEXT,
    version: D.version, classOrder: CLASS_ORDER, levels: LEVELS, phaseLabel, patchFor, patchList, isSupportChamp, laneDefault, laneOrder: LANE_ORDER,
    recallForItem, activeItem, activeSumms, laneSpikes, adaptRunesForMatchup, buildSituationalBuilds
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = window.LOL_ENGINE;
})();
