/*
 * 更新公告中文化：把官网英文改动翻译成中文
 * 1) ABILITY：技能/属性标题翻译
 * 2) EXACT：已收录版本的精确译文（ability|text 为键）
 * 3) autoTranslate：未收录的新版本按术语词典自动翻译（数值保留，箭头统一为 →）
 */

const ABILITY = {
  'Base Stats': '基础属性',
  'Passive': '被动',
  'Passive - Hemorrhage': '被动 · 出血',
  'Passive - Backstab': '被动 · 背刺',
  'E - Heroic Swing': 'E · 矫捷步法',
  'R - Comeuppance': 'R · 制裁',
  'Q - Head Rush': 'Q · 头槌冲锋',
  'E - Chilling Scream': 'E · 寒颤尖啸',
  'Q - Rootcaller': 'Q · 根须缠绕',
  'W - Brushmaker': 'W · 灌木编织',
  'E - Triggerseed': 'E · 引爆种子',
  'Q - Icathian Rain': 'Q · 艾卡西亚暴雨',
  'E - Lightning Rush': 'E · 闪电冲击',
  'R - Slicing Maelstrom': 'R · 雷霆风暴',
  'W - Shapesplitter': 'W · 分裂',
  'E - Tangle-Barbs': 'E · 缠结倒刺',
  'R - The Equalizer': 'R · 恒温灼烧',
  'Q - Overload': 'Q · 超负荷',
  'E - Spell Flux': 'E · 法术涌动',
  'W - Jack-in-the-Box': 'W · 惊吓魔盒',
  'Q - Tumble': 'Q · 闪避突袭',
  'W - Decoy': 'W · 真假猴王',
  'R - Cyclone': 'R · 大闹天宫',
  'W - Satchel Charge': 'W · 定点爆破'
};

/* 已收录版本精确译文：key = 原英文 ability + '|' + 原英文 text */
const EXACT = {
  /* ---- 26.24 ---- */
  'E - Heroic Swing|Damage: 8 / 16 / 24 / 32 / 40 (+25% AD) x (1 + .3 per 100% bonus AS) ⇒ 12 / 21 / 30 / 39 / 48 (+25% AD) x (1 + .3 per 100% bonus AS)':
    '伤害：8/16/24/32/40（+25% 攻击力）×（1 + 每 100% 额外攻速提供 0.3）→ 12/21/30/39/48（+25% 攻击力）×（1 + 每 100% 额外攻速提供 0.3）',
  'E - Heroic Swing|On-Hit and On-Attack Effects: 25% Damage ⇒ 30% Damage':
    '命中与攻击特效：25% 伤害 → 30% 伤害',
  'E - Heroic Swing|Bug Fix: Hurricane no longer ignores this damage reduction':
    '问题修复：卢安娜的飓风不再忽略该技能的伤害减免',
  'R - Comeuppance|NEW Bullets: Apply On-Hit and On-Attack effects at 30% Damage (5 / 6 / 7 bullets)':
    '新增效果：子弹现在会以 30% 伤害触发命中与攻击特效（5/6/7 发子弹）',
  'Q - Head Rush|Damage: 60 / 85 / 110 / 135 / 160 (+80% bonus AD) (+60% AP) ⇒ 60 / 85 / 110 / 135 / 160 (+60% bonus AD) (+60% AP)':
    '伤害：60/85/110/135/160（+80% 额外攻击力）（+60% 法术强度）→ 60/85/110/135/160（+60% 额外攻击力）（+60% 法术强度）',
  'E - Chilling Scream|Wall Damage: 140 / 215 / 290 / 365 / 440 (+240% bonus AD) (+240% AP) ⇒ 120 / 185 / 250 / 315 / 380 (+200% bonus AD) (+240% AP)':
    '撞墙伤害：140/215/290/365/440（+240% 额外攻击力）（+240% 法术强度）→ 120/185/250/315/380（+200% 额外攻击力）（+240% 法术强度）',
  'E - Chilling Scream|Maximum Damage: 220 / 330 / 440 / 550 / 660 (+340% bonus AD) (+340% AP) ⇒ 200 / 300 / 400 / 500 / 600 (+300% bonus AD) (+340% AP)':
    '最大伤害：220/330/440/550/660（+340% 额外攻击力）（+340% 法术强度）→ 200/300/400/500/600（+300% 额外攻击力）（+340% 法术强度）',
  'Passive - Hemorrhage|Bleed Damage per Stack: 13 - 30 (+30% bonus AD) ⇒ 13 - 30 (+25% bonus AD)':
    '每层流血伤害：13-30（+30% 额外攻击力）→ 13-30（+25% 额外攻击力）',
  'Passive - Hemorrhage|Maximum Bleed Damage: 65 - 150 (+150% bonus AD) ⇒ 65 - 150 (+125% bonus AD)':
    '最大流血伤害：65-150（+150% 额外攻击力）→ 65-150（+125% 额外攻击力）',
  'Base Stats|Mana Growth: 70 / Level ⇒ 60 / Level': '法力成长：70/级 → 60/级',
  'Base Stats|Health Regeneration per 5: 9 + .9 / Level ⇒ 8 + .9 / Level': '每 5 秒生命回复：9（+0.9/级）→ 8（+0.9/级）',
  'Q - Rootcaller|Ability Power Ratio: 70% ⇒ 80%': '法术强度加成：70% → 80%',
  'W - Brushmaker|Self On-Hit Damage: 20 / 27.5 / 35 / 42.5 / 50 + 20% AP ⇒ 20 / 30 / 40 / 50 / 60 + 30% AP':
    '自身命中伤害：20/27.5/35/42.5/50（+20% 法术强度）→ 20/30/40/50/60（+30% 法术强度）',
  'E - Triggerseed|Shield: 75 / 115 / 155 / 195 / 235 + 50% AP ⇒ 75 / 110 / 145 / 180 / 215 + 60% AP':
    '护盾值：75/115/155/195/235（+50% 法术强度）→ 75/110/145/180/215（+60% 法术强度）',
  'Q - Icathian Rain|Damage: 40 / 55 / 70 / 85 / 100 (+55% bonus AD) (+20% AP) ⇒ 35 / 50 / 65 / 80 / 95 (+55% bonus AD) (+15% AP)':
    '伤害：40/55/70/85/100（+55% 额外攻击力）（+20% 法术强度）→ 35/50/65/80/95（+55% 额外攻击力）（+15% 法术强度）',
  'Q - Icathian Rain|Maximum Non-Evolved Single Target Damage: 90 / 123.75 / 157.5 / 191.25 / 225 (+123.75% bonus AD) (+45% AP) ⇒ 78.75 / 112.5 / 146.25 / 180 / 213.75 (+123.75% bonus AD) (+33.75% AP)':
    '未进化单体最大伤害：90/123.75/157.5/191.25/225（+123.75% 额外攻击力）（+45% 法术强度）→ 78.75/112.5/146.25/180/213.75（+123.75% 额外攻击力）（+33.75% 法术强度）',
  'Q - Icathian Rain|Maximum Evolved Single Target Damage: 150 / 206.25 / 262.5 / 318.75 / 375 (+206.25% bonus AD) (+75% AP) ⇒ 131.25 / 187.5 / 243.75 / 300 / 356.25 (+206.25% bonus AD) (+56.25% AP)':
    '已进化单体最大伤害：150/206.25/262.5/318.75/375（+206.25% 额外攻击力）（+75% 法术强度）→ 131.25/187.5/243.75/300/356.25（+206.25% 额外攻击力）（+56.25% 法术强度）',
  'E - Lightning Rush|Attack Speed Duration: 4 ⇒ 5': '攻速加成持续时间：4 秒 → 5 秒',
  'E - Lightning Rush|Attack Speed Buff: 50 / 60 / 70 / 80 / 90% ⇒ 50 / 65 / 80 / 95 / 110%': '攻速加成：50/60/70/80/90% → 50/65/80/95/110%',
  'R - Slicing Maelstrom|Damage per Hit: 40 / 80 / 120 ⇒ 50 / 85 / 120': '每次伤害：40/80/120 → 50/85/120',
  'R - Slicing Maelstrom|Maximum Damage: 300 / 600 / 900 ⇒ 375 / 637.5 / 900': '最大伤害：300/600/900 → 375/637.5/900',
  'Base Stats|Armor: 43 ⇒ 38': '护甲：43 → 38',
  'Base Stats|Attack Speed Ratio: .67 ⇒ .7': '攻速系数：0.67 → 0.7',
  'W - Shapesplitter|On-Hit Damage: 30 / 65 / 100 / 135 / 170 (+60% AP) ⇒ 30 / 65 / 100 / 135 / 170 (+60% AP) (+30% bonus AD)':
    '命中伤害：30/65/100/135/170（+60% 法术强度）→ 30/65/100/135/170（+60% 法术强度）（+30% 额外攻击力）',
  'E - Tangle-Barbs|Minimum Root Duration: .7 / .9 / 1.1 / 1.3 / 1.5s ⇒ .9 / 1.1 / 1.3 / 1.5 / 1.7s':
    '最短禁锢时间：0.7/0.9/1.1/1.3/1.5 秒 → 0.9/1.1/1.3/1.5/1.7 秒',
  'Base Stats|Attack Damage Growth: 2.6 ⇒ 3': '攻击力成长：2.6 → 3',
  'Base Stats|Armor Growth: 4.2 ⇒ 4.6': '护甲成长：4.2 → 4.6',
  'Base Stats|Magic Resistance Growth: 1.55 ⇒ 2.05': '魔法抗性成长：1.55 → 2.05',
  'R - The Equalizer|Damage per 0.25 Seconds: 30 / 50 / 70 (+10% AP) ⇒ 30 / 50 / 70 (+12% AP)': '每 0.25 秒伤害：30/50/70（+10% 法术强度）→ 30/50/70（+12% 法术强度）',
  'R - The Equalizer|Maximum Damage: 600 / 1000 / 1400 (+200% AP) ⇒ 600 / 1000 / 1400 (+240% AP)': '最大伤害：600/1000/1400（+200% 法术强度）→ 600/1000/1400（+240% 法术强度）',
  'Q - Overload|Ability Power Ratio: 55% ⇒ 60%': '法术强度加成：55% → 60%',
  'E - Spell Flux|Ability Power Ratio: 50% ⇒ 60%': '法术强度加成：50% → 60%',
  'Passive - Backstab|Two-Shiv Poison Bonus Damage: 15 - 50 + 10% AP ⇒ 15 - 30 + 10% AP + 10% bonus AD':
    '双面毒刃额外伤害：15-50（+10% 法术强度）→ 15-30（+10% 法术强度）（+10% 额外攻击力）',
  'W - Jack-in-the-Box|Multi-Target Ability Power Ratio: 12% ⇒ 10%': '群体法术强度加成：12% → 10%',
  'W - Jack-in-the-Box|Single-Target Ability Power Ratio: 18% ⇒ 15%': '单体法术强度加成：18% → 15%',
  'Q - Tumble|Bonus Damage: 75 / 85 / 95 / 105 / 115% AD (+50% AP) ⇒ 85 / 95 / 105 / 115 / 125% AD (+50% AP)':
    '额外伤害：75/85/95/105/115% 攻击力（+50% 法术强度）→ 85/95/105/115/125% 攻击力（+50% 法术强度）',
  'W - Decoy|Clone Damage: 40 / 45 / 50 / 55 / 60% ⇒ 35 / 40 / 45 / 50 / 55%': '分身伤害：40/45/50/55/60% → 35/40/45/50/55%',
  'R - Cyclone|Cooldown: 130 / 110 / 90 ⇒ 130 / 120 / 110': '冷却时间：130/110/90 秒 → 130/120/110 秒',
  'Base Stats|Attack Damage Growth: 3.5 / Level ⇒ 3 / Level': '攻击力成长：3.5/级 → 3/级',
  'Base Stats|Mana: 480 + 23.5 / Level ⇒ 420 + 40 / Level': '法力值：480（+23.5/级）→ 420（+40/级）',
  'W - Satchel Charge|Base Damage: 70 / 105 / 140 / 175 / 210 ⇒ 70 / 115 / 160 / 205 / 250': '基础伤害：70/105/140/175/210 → 70/115/160/205/250',
  '基础属性|Ability Haste: 15 ⇒ 20': '技能急速：15 → 20'
};

/* 自动翻译词典（用于未来新版本中未收录的改动） */
const TERMS = [
  [/Ability Power Ratio/g, '法术强度加成'], [/Bonus AD/g, '额外攻击力'], [/Base AD/g, '基础攻击力'], [/Base Damage/g, '基础伤害'],
  [/Maximum Damage/g, '最大伤害'], [/Maximum Non-Evolved Single Target Damage/g, '未进化单体最大伤害'], [/Maximum Evolved Single Target Damage/g, '已进化单体最大伤害'],
  [/Damage per Hit/g, '每次伤害'], [/Damage per Stack/g, '每层伤害'], [/Damage per 0\.25 Seconds/g, '每 0.25 秒伤害'], [/Damage/g, '伤害'],
  [/Health Regeneration per 5/g, '每 5 秒生命回复'], [/Health Regeneration/g, '生命回复'], [/Health Growth/g, '生命成长'], [/Base Health/g, '基础生命值'], [/Health/g, '生命值'],
  [/Mana Growth/g, '法力成长'], [/Mana Cost/g, '法力消耗'], [/Mana/g, '法力值'], [/Magic Resistance Growth/g, '魔法抗性成长'], [/Magic Resistance/g, '魔法抗性'], [/Magic Resist/g, '魔法抗性'],
  [/Armor Growth/g, '护甲成长'], [/Armor/g, '护甲'], [/Attack Damage Growth/g, '攻击力成长'], [/Attack Damage/g, '攻击力'],
  [/Attack Speed Duration/g, '攻速加成持续时间'], [/Attack Speed Ratio/g, '攻速系数'], [/Attack Speed Buff/g, '攻速加成'], [/Attack Speed/g, '攻击速度'],
  [/Movement Speed/g, '移动速度'], [/Cooldown/g, '冷却时间'], [/Duration/g, '持续时间'], [/Shield/g, '护盾值'], [/Heal/g, '治疗量'], [/Slow/g, '减速'],
  [/Root Duration/g, '禁锢时间'], [/Minimum Root Duration/g, '最短禁锢时间'], [/Root/g, '禁锢'], [/Stun/g, '眩晕'], [/Range/g, '射程'], [/Radius/g, '范围'],
  [/Bonus Damage/g, '额外伤害'], [/True Damage/g, '真实伤害'], [/Max Health/g, '最大生命值'], [/Base Stats/g, '基础属性'], [/Ability Haste/g, '技能急速'],
  [/On-Hit and On-Attack Effects/g, '命中与攻击特效'], [/On-Hit Damage/g, '命中伤害'], [/Self On-Hit Damage/g, '自身命中伤害'], [/Clone Damage/g, '分身伤害'],
  [/Wall Damage/g, '撞墙伤害'], [/Bonus AD/g, '额外攻击力'], [/AP/g, '法术强度'], [/AD/g, '攻击力'], [/NEW/g, '新增'], [/Bug Fix/g, '问题修复'],
  [/per 100% bonus AS/g, '每 100% 额外攻速'], [/\/ Level/g, '/级'], [/per Stack/g, '每层']
];
function autoTranslate(text) {
  let s = String(text).replace(/\s*⇒\s*/g, ' → ').replace(/\s*->\s*/g, ' → ');
  // 数字串整理：8 / 16 / 24 → 8/16/24
  s = s.replace(/(\d)\s*\/\s*(?=\d)/g, '$1/').replace(/(\d)\s*\/\s*(?=[\d.])/g, '$1/');
  TERMS.forEach(([re, zh]) => { s = s.replace(re, zh); });
  s = s.replace(/\(\+(\d+(?:\.\d+)?)%\s*([^)]+)\)/g, '（+$1% $2）').replace(/\+(\d+(?:\.\d+)?)%\s*([^\s,，→]+)/g, '+$1% $2');
  return s.replace(/\s{2,}/g, ' ').trim();
}
function translateAbility(a) {
  if (ABILITY[a]) return ABILITY[a];
  if (/^Base Stats$/i.test(a)) return '基础属性';
  if (/^Passive$/i.test(a)) return '被动';
  const m = String(a).match(/^([QWER])\s*-\s*(.+)$/);
  if (m) return `${m[1]} · ${autoTranslate(m[2])}`;
  return autoTranslate(a);
}
function translateChange(ability, text) {
  const key = `${ability}|${text}`;
  if (EXACT[key]) return EXACT[key];
  return autoTranslate(text);
}

module.exports = { translateAbility, translateChange, autoTranslate };
