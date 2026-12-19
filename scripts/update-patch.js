#!/usr/bin/env node
/*
 * 峡谷对位 · 版本自动更新脚本
 * 运行：node scripts/update-patch.js
 * 作用：
 *   1. 抓取 Data Dragon 最新版本号与英雄数据，更新 champions.js 的版本号与基础属性（不覆盖人工画像字段）
 *   2. 抓取官网最新一期 Patch Notes，解析英雄/装备改动，自动判定 增强 / 削弱 / 调整
 *   3. 生成 assets/js/data/patch.js（版本速报）与 _raw/patch_state.json
 * 无第三方依赖，需要 Node 18+（内置 fetch）。GitHub Actions 每天定时执行。
 */
const fs = require('fs');
const path = require('path');
const { translateAbility, translateChange } = require('./patch-zh');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'assets', 'js', 'data');
const STATE_FILE = path.join(ROOT, '_raw', 'patch_state.json');
const UA = { 'User-Agent': 'lane-lab-updater/1.0 (+https://github.com/zjsbig/lol-matchup)' };

async function getText(url) {
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  return res.text();
}
async function getJson(url) {
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  return res.json();
}

/* ---------------- 1. 版本与基础属性 ---------------- */
async function fetchDdragon() {
  const versions = await getJson('https://ddragon.leagueoflegends.com/api/versions.json');
  const latest = versions[0];
  const enc = encodeURIComponent;
  const [zh, en] = await Promise.all([
    getJson(`https://ddragon.leagueoflegends.com/cdn/${enc(latest)}/data/zh_CN/champion.json`),
    getJson(`https://ddragon.leagueoflegends.com/cdn/${enc(latest)}/data/en_US/champion.json`)
  ]);
  return { latest, zh: zh.data, en: en.data };
}

/* ---------------- 2. 解析官网 Patch Notes ---------------- */
function stripTags(html) {
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/⇒/g, '⇒')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchLatestPatch() {
  const listing = await getText('https://www.leagueoflegends.com/en-us/news/game-updates/');
  const m = listing.match(/\/en-us\/news\/game-updates\/league-of-legends-patch-\d+-\d+-notes/g);
  if (!m) throw new Error('未能从更新列表中定位最新补丁');
  const slug = Array.from(new Set(m))[0];
  const url = 'https://www.leagueoflegends.com' + slug;
  const html = await getText(url);
  const patchName = (slug.match(/patch-(\d+-\d+)-notes/) || [])[1].replace('-', '.');
  const nd = html.match(/id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!nd) throw new Error('补丁页面缺少 __NEXT_DATA__');
  const data = JSON.parse(nd[1]);
  let blob = null;
  (function walk(o) {
    if (blob) return;
    if (typeof o === 'string') { if (o.includes('patch-change-block')) blob = o; return; }
    if (o && typeof o === 'object') Object.values(o).forEach(walk);
  })(data);
  if (!blob) throw new Error('补丁页面里没有解析到改动块');
  // 只保留主模式（召唤师峡谷）部分：遇到 Classic / ARAM / Arena 等模式标题即截断
  const cut = blob.search(/<h2[^>]*id="patch-(?:classic|aram|arena|urf|swiftplay|brawl|spellbook|nexus)/i);
  if (cut > 0) blob = blob.slice(0, cut);
  return { url, patchName, blocks: parseBlocks(blob) };
}

function parseBlocks(blob) {
  const raw = blob.split(/<div class="patch-change-block/).slice(1);
  const out = [];
  raw.forEach(b => {
    // 只取当前块自身的标题与列表
    const h3 = b.match(/<h3[^>]*>([\s\S]*?)<\/h3>/);
    if (!h3) return;
    const name = stripTags(h3[1]);
    if (!name) return;
    const ctx = (b.match(/<blockquote[^>]*class="[^"]*context[^"]*"[^>]*>([\s\S]*?)<\/blockquote>/) || [])[1];
    const ctxText = ctx ? stripTags(ctx) : '';
    // 按 <h4> 分节，h4 前的内容属于「基础属性」
    const body = b.slice(h3.index + h3[0].length);
    const sections = [];
    const parts = body.split(/<h4[^>]*>/);
    const pushSection = (title, chunk) => {
      const lis = [];
      const re = /<li[^>]*>([\s\S]*?)<\/li>/g;
      let lm;
      while ((lm = re.exec(chunk))) {
        const t = stripTags(lm[1]);
        if (t) lis.push(t);
      }
      if (lis.length) sections.push({ title: title || '基础属性', changes: lis });
    };
    pushSection('基础属性', parts[0]);
    for (let i = 1; i < parts.length; i++) {
      const p = parts[i];
      const end = p.indexOf('</h4>');
      if (end === -1) continue;
      const title = stripTags(p.slice(0, end));
      pushSection(title, p.slice(end + 5));
    }
    if (sections.length) out.push({ name, ctx: ctxText, sections });
  });
  return out;
}

/* 数值方向判定：把 “old ⇒ new” 转成方向分 */
const UP_GOOD = [/damage/i, /ratio/i, /heal/i, /shield/i, /range/i, /duration/i, /attack speed/i, /move speed/i, /slow/i, /armor/i, /magic resist/i, /health/i, /shield/i, /bonus/i, /power/i, /speed/i, /radius/i, /range/i, /ratio/i, /amount/i, /resist/i, /tenacity/i, /execute/i, /damage reduction/i, /cooldown reduction/i, /ability haste/i, /ap\b/i, /ad\b/i, /stun/i, /root/i, /buff/i];
const UP_BAD = [/cooldown/i, /mana cost/i, /cost/i, /health cost/i, /cast time/i, /charge time/i, /recharge/i, /windup/i];

function nums(s) {
  const clean = s.replace(/,/g, '').replace(/per \d+\s*(?:\/\s*level)?/gi, ' ').replace(/\/\s*level/gi, ' ');
  const arr = clean.match(/-?\d*\.?\d+%?/g) || [];
  return arr.map(x => parseFloat(x));
}
function dirOfChange(text) {
  if (/bug ?fix|fixed|visual|tooltip|animation|sound|sfx|vfx|updated|clarified|now grants|new effect|added/i.test(text) && !/⇒/.test(text)) return 'info';
  const parts = text.split(/⇒|->|→/);
  if (parts.length < 2) {
    // 纯文字改动：根据关键词粗判
    if (/now|also|additionally|new/i.test(text)) return 'buff';
    return 'info';
  }
  const a = nums(parts[0]), b = nums(parts[parts.length - 1]);
  const label = parts[0];
  if (!a.length || !b.length) return 'info';
  // 优先比较“主要数值”（最后一个数字）与“首个数字”的净变化
  let sumA = 0, sumB = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) { sumA += a[i]; sumB += b[i]; }
  if (sumA === sumB) return /add|new|also/i.test(text) ? 'buff' : 'info';
  const increased = sumB > sumA;
  // 冷却/蓝耗/蓄力时间上升 = 削弱
  if (UP_BAD.some(r => r.test(label.split(/:|：/)[0] + ' ')) && !/damage|heal|shield|ratio|range|armor|resist|health|speed|slow|duration|amount/i.test(label.split(/:|：/)[0])) {
    return increased ? 'nerf' : 'buff';
  }
  // 蓝耗/冷却一旦上升就是削弱
  if (/cooldown|mana cost|cost|cast time|charge time|recharge/i.test(text.slice(0, 60)) && !/damage|ratio|heal|shield|range|duration|speed/i.test(text.slice(0, 60))) {
    return increased ? 'nerf' : 'buff';
  }
  return increased ? 'buff' : 'nerf';
}

function classifyBlock(block) {
  let buff = 0, nerf = 0, info = 0;
  const changes = [];
  block.sections.forEach(sec => {
    sec.changes.forEach(c => {
      const dir = dirOfChange(c);
      if (dir === 'buff') buff++; else if (dir === 'nerf') nerf++; else info++;
      changes.push({ ability: sec.title, text: c, dir });
    });
  });
  let dir = 'adjust';
  if (buff > 0 && nerf === 0) dir = 'buff';
  else if (nerf > 0 && buff === 0) dir = 'nerf';
  else if (buff > nerf) dir = 'buff';
  else if (nerf > buff) dir = 'nerf';
  else if (buff === 0 && nerf === 0) dir = 'info';
  return { dir, changes, score: { buff, nerf, info } };
}

/* ---------------- 3. 更新 champions.js ---------------- */
function updateChampions(dd) {
  const file = path.join(DATA_DIR, 'champions.js');
  const src = fs.readFileSync(file, 'utf8');
  const m = src.match(/window\.LOL_DATA\s*=\s*(\{[\s\S]*\});\s*$/);
  if (!m) throw new Error('champions.js 格式无法识别');
  const data = JSON.parse(m[1]);
  const prevVersion = data.version;
  let changed = [];
  data.champions.forEach(c => {
    const raw = dd.zh[c.id];
    if (!raw) return;
    const st = raw.stats;
    const next = {
      name: raw.title, title: raw.name,
      range: Math.round(st.attackrange), hp: Math.round(st.hp), armor: Math.round(st.armor),
      mr: Math.round(st.spellblock), ms: Math.round(st.movespeed)
    };
    Object.keys(next).forEach(k => {
      if (c[k] !== next[k]) { changed.push({ id: c.id, field: k, from: c[k], to: next[k] }); c[k] = next[k]; }
    });
  });
  data.version = dd.latest;
  const out = `/* 英雄基础数据：Data Dragon ${dd.latest} + 人工对线画像（由 scripts/update-patch.js 自动维护） */\nwindow.LOL_DATA = ${JSON.stringify(data)};\n`;
  fs.writeFileSync(file, out, 'utf8');
  return { prevVersion, version: dd.latest, statChanges: changed };
}

/* ---------------- 4. 生成 patch.js ---------------- */
async function main() {
  fs.mkdirSync(path.join(ROOT, '_raw'), { recursive: true });
  const prevState = fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) : {};

  const dd = await fetchDdragon();
  const champs = updateChampions(dd);

  // 英文名 -> id 映射（兼容 Wukong / MonkeyKing 等差异）
  const enToId = {};
  Object.keys(dd.en).forEach(id => {
    enToId[dd.en[id].name.toLowerCase()] = id;
    enToId[id.toLowerCase()] = id;
  });

  const patch = await fetchLatestPatch();
  const blocks = patch.blocks.map(b => {
    const id = enToId[b.name.toLowerCase()] || null;
    const cls = classifyBlock(b);
    return {
      id, en: b.name,
      nameZh: id && dd.zh[id] ? dd.zh[id].title : b.name,
      titleZh: id && dd.zh[id] ? dd.zh[id].name : '',
      ctx: b.ctx,
      dir: cls.dir,
      changes: cls.changes.map(c => ({ ability: c.ability, abilityZh: translateAbility(c.ability), text: c.text, textZh: translateChange(c.ability, c.text), dir: c.dir }))
    };
  });

  // 英雄改动在前，装备等在后
  const played = new Set();
  const m2 = fs.readFileSync(path.join(DATA_DIR, 'champions.js'), 'utf8').match(/window\.LOL_DATA\s*=\s*(\{[\s\S]*\});\s*$/);
  JSON.parse(m2[1]).champions.forEach(c => played.add(c.id));

  const champBlocks = blocks.filter(b => b.id);
  const otherBlocks = blocks.filter(b => !b.id);

  const othersOut = otherBlocks.map(b => ({
    name: b.en, nameZh: OTHER_ZH[b.en] || b.en, dir: b.dir,
    changes: b.changes.map(c => ({ ability: c.ability, abilityZh: translateAbility(c.ability), text: c.text, textZh: translateChange(c.ability, c.text), dir: c.dir }))
  }));
  // 若版本号、补丁改动与上一版完全一致，不刷新 generatedAt，避免每天无意义提交
  const prevFile = path.join(DATA_DIR, 'patch.js');
  let prevOut = null;
  try {
    const psrc = fs.readFileSync(prevFile, 'utf8');
    const pm = psrc.match(/window\.LOL_PATCH\s*=\s*(\{[\s\S]*\});/);
    if (pm) prevOut = JSON.parse(pm[1]);
  } catch (e) { prevOut = null; }
  const coreNow = JSON.stringify({
    patch: patch.patchName, ddragon: dd.latest, source: patch.url,
    champions: champBlocks, others: othersOut
  });
  const corePrev = prevOut ? JSON.stringify({
    patch: prevOut.patch, ddragon: prevOut.ddragon, source: prevOut.source,
    champions: prevOut.champions, others: prevOut.others
  }) : null;
  const unchanged = !!(corePrev && coreNow === corePrev && prevOut && prevOut.generatedAt);
  const out = {
    generatedAt: unchanged ? prevOut.generatedAt : new Date().toISOString(),
    patch: patch.patchName,
    ddragon: dd.latest,
    source: patch.url,
    ddragonChanged: champs.prevVersion !== champs.version,
    statChanges: champs.statChanges,
    champions: champBlocks,
    others: othersOut
  };
  const js = `/* 版本速报：由 scripts/update-patch.js 自动抓取官网 Patch Notes 生成，请勿手动修改 */\nwindow.LOL_PATCH = ${JSON.stringify(out)};\n`;
  fs.writeFileSync(path.join(DATA_DIR, 'patch.js'), js, 'utf8');

  fs.writeFileSync(STATE_FILE, JSON.stringify({
    patch: patch.patchName, ddragon: dd.latest, source: patch.url, generatedAt: out.generatedAt,
    championCount: champBlocks.length, otherCount: otherBlocks.length
  }, null, 2), 'utf8');

  console.log(`[update] patch ${patch.patchName} | ddragon ${dd.latest} (prev ${champs.prevVersion}) | champions ${champBlocks.length} | others ${otherBlocks.length} | unchanged ${unchanged}`);
  champBlocks.forEach(b => console.log(`  ${b.dir.padEnd(6)} ${b.nameZh} (${b.en}) ×${b.changes.length}`));
  otherBlocks.forEach(b => console.log(`  ${b.dir.padEnd(6)} [item/other] ${b.en} ×${b.changes.length}`));
}

/* 常见装备中文名（用于版本速报里装备改动显示） */
const OTHER_ZH = {
  'Iceborn Gauntlet': '冰脉护手', 'Trinity Force': '三相之力', "Doran's Blade": '多兰之刃', "Doran's Shield": '多兰之盾',
  "Doran's Ring": '多兰之戒', 'Infinity Edge': '无尽之刃', 'Rabadon\'s Deathcap': '灭世者的死亡之帽',
  'Zhonya\'s Hourglass': '中娅沙漏', 'Stridebreaker': '挺进破坏者', 'Eclipse': '星蚀', 'Black Cleaver': '黑色切割者',
  'Blade of the Ruined King': '破败王者之刃', 'Kraken Slayer': '海妖杀手', 'Luden\'s Companion': '卢登的伙伴',
  'Luden\'s Echo': '卢登的回声', 'Liandry\'s Torment': '兰德里的折磨', 'Sorcerer\'s Shoes': '法师之靴',
  'Plated Steelcaps': '铁板靴', 'Mercury\'s Treads': '水银之靴', 'Berserker\'s Greaves': '狂战士胫甲',
  'Ionian Boots of Lucidity': '明朗之靴', 'Boots of Swiftness': '轻灵之靴', 'Thornmail': '荆棘之甲',
  'Randuin\'s Omen': '兰顿之兆', 'Spirit Visage': '振奋盔甲', 'Force of Nature': '自然之力', 'Warmog\'s Armor': '狂徒铠甲',
  'Sunfire Aegis': '日炎圣盾', 'Heartsteel': '心之钢', 'Jak\'Sho, The Protean': '贾修', 'Riftmaker': '裂隙制造者',
  'Shadowflame': '影焰', 'Stormsurge': '风暴狂涌', 'Youmuu\'s Ghostblade': '幽梦之灵', 'Hubris': '狂妄',
  'Serylda\'s Grudge': '赛瑞尔达的怨恨', 'The Collector': '收集者', 'Guardian Angel': '守护天使',
  'Immortal Shieldbow': '不朽盾弓', 'Mortal Reminder': '凡性的提醒', 'Maw of Malmortius': '玛莫提乌斯之噬'
};

main().catch(err => { console.error('[update] 失败：', err.message); process.exit(1); });
