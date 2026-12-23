/* 峡谷对位 v2 · 界面交互 */
(function () {
  'use strict';
  const E = window.LOL_ENGINE;
  const K = window.LOL_KNOWLEDGE;
  const VERSION = E.version;

  // 官方居中仓库原画（1280×720，173/173 全覆盖，画师人工居中构图，彻底根治偏位与女警消失）
  const centeredSplashUrl = id => {
    const key = id === 'Fiddlesticks' ? 'FiddleSticks' : id;
    return `https://ddragon.leagueoflegends.com/cdn/img/champion/centered/${key}_0.jpg`;
  };
  const splashUrl = centeredSplashUrl;
  let artFocusTimer = null;
  // 私密留言收件箱配置（已接通 Web3Forms 直发作者 QQ 邮箱：零注册、零密码、零实名，免费 250 条/月；仅作者邮箱与后台可见，绝不公开）
  // provider 支持：'web3forms' | 'bark' | 'serverchan' | 'pushplus' | 'formspree'
  const PRIVATE_INBOX = { provider: 'web3forms', token: atob('ZDYwNzUyYWEtOGM1ZS00MzlmLWIzMWYtYWM4NWNhOTM3NGRi'), endpoint: '' };

  function applyArtFocus(side, id) {
    const art = $(side === 'me' ? '#art-me' : '#art-foe');
    if (!art || !id) return;
    const isDuel = !!(state.me && state.foe);
    art.style.backgroundSize = 'cover';
    art.style.backgroundPosition = isDuel ? '50% 20%' : '50% 22%';
  }
  function refocusStage() {
    const me = state.me || state.showcase.me, foe = state.foe || state.showcase.foe;
    if (me) applyArtFocus('me', me.id);
    if (foe) applyArtFocus('foe', foe.id);
  }
  const loadingUrl = id => `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${id}_0.jpg`;
  const iconUrl = id => `https://ddragon.leagueoflegends.com/cdn/${VERSION}/img/champion/${id}.png`;
  const fallbackAttr = id => `decoding="async" onerror="window.__imgRetry(this,'${iconUrl(id)}')"`;
  // 统一图片自动重试与无黑框平滑降级
  window.__imgRetry = function (img, fallbackSrc) {
    if (!img) return;
    const tries = Number(img.dataset.retry || 0);
    if (tries < 1 && img.src) {
      img.dataset.retry = String(tries + 1);
      const sep = img.src.includes('?') ? '&' : '?';
      setTimeout(() => { img.src = img.src.split('&_r=')[0].split('?_r=')[0] + sep + '_r=' + Date.now(); }, 450);
      return;
    }
    if (fallbackSrc && img.dataset.fbTried !== '1') {
      img.dataset.fbTried = '1';
      img.src = fallbackSrc;
      return;
    }
    img.classList.add('is-broken');
    img.style.display = 'none';
  };
  const imgErrAttr = `decoding="async" onerror="window.__imgRetry(this)"`;
  const DMG_TEXT = { ad: '物理', ap: '魔法', mix: '混伤' };
  const DIR_TEXT = { 野区增益: '增强', nerf: '削弱', adjust: '调整', info: '调整' };
  const DIR_ICON = { 野区增益: '▲', nerf: '▼', adjust: '◆', info: '•' };
  const getMeta = () => window.LOL_META || null;
  let metaLoadPromise = null;
  function ensureMetaLoaded() {
    if (window.LOL_META) return Promise.resolve(window.LOL_META);
    if (metaLoadPromise) return metaLoadPromise;
    metaLoadPromise = new Promise(resolve => {
      const s = document.createElement('script');
      const dayTag = new Date().toISOString().slice(0, 10);
      s.src = `assets/js/data/meta.js?v=20&d=${dayTag}`;
      s.onload = () => resolve(window.LOL_META || null);
      s.onerror = () => resolve(null);
      document.body.appendChild(s);
    });
    return metaLoadPromise;
  }
  const PATCH_NUM = (E.patchList && E.patchList().patch) || '26.24';
  const UNIFIED_VER = `版本 ${PATCH_NUM}（Data Dragon ${VERSION}）`;
  const META_POS = { top: 'top', mid: 'mid', jungle: 'jungle', bot: 'adc', support: 'support' };
  const POS_ZH = { top: '上路', jungle: '打野', mid: '中路', adc: '下路', support: '辅助' };
  const TIER_LABEL = ['T0', 'T1', 'T2', 'T3', 'T4', 'T5'];
  const TIER_DESC = ['版本断层第一', '版本强势', '版本可用', '中规中矩', '偏弱', '版本弱势'];
  function pctTxt(v) { return v == null ? '—' : (v * 100).toFixed(1) + '%'; }
  const SHARD_META = {
    '5005': { n: '攻速', v: '+10%', ic: '⚡', cls: 'atk' },
    '5008': { n: '自适应之力', v: '+9', ic: '◆', cls: 'flex' },
    '5007': { n: '技能急速', v: '+8', ic: '◷', cls: 'haste' },
    '5010': { n: '移速', v: '+2%', ic: '»', cls: 'ms' },
    '5011': { n: '固定生命', v: '+65', ic: '♥', cls: 'hp' },
    '5013': { n: '韧性抗减速', v: '+10%', ic: '◈', cls: 'ten' },
    '5001': { n: '成长生命', v: '+10~180', ic: '✚', cls: 'hp' },
    '5002': { n: '护甲', v: '+6', ic: '🛡', cls: 'def' },
    '5003': { n: '魔抗', v: '+8', ic: '✧', cls: 'def' }
  };
  function renderShardsHtml(shards, changedIdxs) {
    const arr = (shards && shards.length === 3 ? shards : ['5008', '5008', '5001']).map(String);
    const chSet = new Set(changedIdxs || []);
    return `<div class="shard-row" aria-label="三个属性小符文">
      <span class="shard-label">小符文</span>
      ${arr.map((id, idx) => {
        const sm = SHARD_META[id] || { n: runeName(id) || '自适应', v: '', ic: '◆', cls: 'flex' };
        return `<span class="shard-chip shard-chip--${sm.cls}${chSet.has(idx) ? ' is-adapted' : ''}" title="第 ${idx + 1} 行属性小符文：${esc(sm.n)} ${esc(sm.v)}"><i>${sm.ic}</i><b>${esc(sm.n)}</b>${sm.v ? `<small>${esc(sm.v)}</small>` : ''}</span>`;
      }).join('')}
    </div>`;
  }
  function fmtGames(g) { return g == null ? '' : Number(g).toLocaleString('en-US') + ' 场'; }
  function safeWinTxt(win, games) {
    if (win == null) return '—';
    if (games != null && games < 30) return `样本不足（${games} 场）`;
    if (games != null && games < 100) return `${pctTxt(win)}（小样本 ${games} 场）`;
    return games != null ? `${pctTxt(win)}（${fmtGames(games)}）` : pctTxt(win);
  }
  function multiSourceLinks(id, lane) {
    const slug = String(id || '').toLowerCase();
    const llLane = { top: 'top', jungle: 'jungle', mid: 'middle', bot: 'bottom', support: 'support' }[lane] || 'top';
    const uggLane = { top: 'top', jungle: 'jungle', mid: 'mid', bot: 'adc', support: 'support' }[lane] || 'top';
    const mobaLane = { top: 'top', jungle: 'jungle', mid: 'mid', bot: 'adc', support: 'support' }[lane] || 'top';
    const opggLane = { top: 'top', jungle: 'jungle', mid: 'mid', bot: 'adc', support: 'support' }[lane] || 'top';
    return `<div class="ms-links">
      <span>多平台实时查证：</span>
      <a href="https://lolalytics.com/lol/${slug}/build/?lane=${llLane}" target="_blank" rel="noopener">LoLalytics ↗</a>
      <a href="https://u.gg/lol/champions/${slug}/build/${uggLane}" target="_blank" rel="noopener">U.GG ↗</a>
      <a href="https://mobalytics.gg/lol/champions/${slug}/build/${mobaLane}" target="_blank" rel="noopener">Mobalytics ↗</a>
      <a href="https://www.op.gg/champions/${slug}/build/${opggLane}" target="_blank" rel="noopener">OP.GG ↗</a>
    </div>`;
  }
  function counterSourceLinks(id, lane) {
    const slug = String(id || '').toLowerCase();
    const llLane = { top: 'top', jungle: 'jungle', mid: 'middle', bot: 'bottom', support: 'support' }[lane] || 'top';
    const uggLane = { top: 'top', jungle: 'jungle', mid: 'mid', bot: 'adc', support: 'support' }[lane] || 'top';
    return `<div class="ms-links">
      <span>克制专页：</span>
      <a href="https://lolalytics.com/lol/${slug}/counters/?lane=${llLane}" target="_blank" rel="noopener">LoLalytics ↗</a>
      <a href="https://u.gg/lol/champions/${slug}/counter?role=${uggLane}" target="_blank" rel="noopener">U.GG ↗</a>
      <a href="https://mobalytics.gg/lol/champions/${slug}/counters" target="_blank" rel="noopener">Mobalytics ↗</a>
    </div>`;
  }
  function fallbackCounters(champ, lane, wantWeak) {
    if (!champ) return [];
    const pool = E.champions.filter(c => c.id !== champ.id && c.lanes.includes(lane));
    const scored = pool.map(other => {
      const rr = E.analyze(champ.id, other.id, lane);
      return { id: other.id, score: rr ? rr.overallRaw : 0, _theory: true };
    });
    // wantWeak=true 找克制 champ 的（champ 的 score 越低越被克制）；wantWeak=false 找 champ 好打的（score 越高越好打）
    scored.sort((a, b) => wantWeak ? (a.score - b.score) : (b.score - a.score));
    return scored.slice(0, 5);
  }
  function ddItemIcon(id) { return `https://ddragon.leagueoflegends.com/cdn/${VERSION}/img/item/${id}.png`; }
  function ddSpellIcon(key) { return `https://ddragon.leagueoflegends.com/cdn/${VERSION}/img/spell/${key}.png`; }
  function ddRuneIcon(path) { return `https://ddragon.leagueoflegends.com/cdn/img/${path}`; }
  // 严格按当前分路取 OP.GG 数据：没有该分路样本就返回 null，绝不拿其他分路的符文/出门装冒充
  function metaFor(id, lane) {
    const M = getMeta();
    const c = M && M.champions && M.champions[id];
    if (!c) return null;
    const want = META_POS[lane] || lane;
    if (!c[want]) return null;
    return Object.assign({ _pos: want, _fallback: false }, c[want]);
  }
  function cleanSummonText(c, lane) {
    if (lane === 'jungle') return '闪现 + 惩戒';
    if (!c || !c.sum) return '';
    const parts = String(c.sum).split('/').map(x => x.trim()).filter(x => x && !/惩戒/.test(x));
    if (!parts.length) return '闪现 + 引燃';
    const hasSecond = parts.some(x => /引燃|传送|屏障|治疗|疾跑|虚弱|净化/.test(x));
    if (!hasSecond) parts.push(lane === 'support' ? '引燃' : '引燃');
    return parts.join(' / ');
  }
  function laneSummonTxt(c, m, lane) {
    if (m && m.spells && m.spells.length && m.spells[0].s) {
      const t = m.spells[0].s.map(k => spellName(k)).filter(Boolean).join(' + ');
      if (t) return t;
    }
    return cleanSummonText(c, lane) || '闪现 + 引燃';
  }
  function laneStartInfo(c, m, lane) {
    if (m && m.starter && m.starter.ids && m.starter.ids.length) {
      const names = m.starter.ids.map(id => itemName(id)).filter(Boolean);
      if (names.length) return { n: names.join(' + '), d: 'OP.GG 当前分路主流出门装' };
    }
    if (lane === 'jungle') return { n: '打野宠物 + 生命药水', d: '打野不买多兰：风行狐幼体 / 踏苔蜥幼苗 / 焰爪猫幼崽 三选一 + 生命药水，开局就有对野怪额外伤害与经验' };
    if (lane === 'support') return { n: '云游图鉴 + 生命药水', d: '辅助开局买云游图鉴（云游图鉴系列），不抢 下路射手 补刀；该分路暂无 OP.GG 样本' };
    if (c.build && c.build.start && !/宠物|风行狐|踏苔蜥|焰爪猫|森林伙伴|火爪|苔原|打野/.test(c.build.start.n)) return { n: c.build.start.n, d: c.build.start.d };
    // 打野英雄被拿去打线上且该分路无 OP.GG 样本时，不能把打野宠物当线上出门装
    return { n: '多兰之刃 + 生命药水', d: '该分路暂无 OP.GG 样本，按常规线上出门参考（不套用打野宠物出门）' };
  }
  function laneRecallInfo(c, m, lane) {
    if (E.recallForItem) return E.recallForItem(c, m, lane);
    if (lane === 'jungle') return { n: '升级打野宠物 + 速度之靴 + 控制守卫', d: '第一次回家优先升级打野宠物（提升刷野与惩戒伤害）+ 草鞋；每次出门带真眼' };
    if (lane === 'support') return { n: '升级云游图鉴 + 速度之靴 + 控制守卫', d: '云游图鉴优先升级，回城必带真眼排河道/三角草视野' };
    if (c.build && c.build.recall) return { n: c.build.recall.n, d: c.build.recall.d };
    return { n: '第一件成装小件 + 速度之靴', d: '先做核心成装的小件' };
  }
  function laneBootsTxt(c, m) {
    if (m && m.boots && m.boots.ids && m.boots.ids.length) {
      const names = m.boots.ids.map(id => itemName(id)).filter(Boolean);
      if (names.length) return names.join(' / ');
    }
    return (c.build && c.build.boots) || '按对面伤害类型选鞋';
  }
  function laneCoreItems(c, m, n) {
    if (m && m.core && m.core[0] && m.core[0].ids && m.core[0].ids.length) {
      return m.core[0].ids.slice(0, n || 3).map(id => itemName(id)).filter(Boolean);
    }
    return (c.build && c.build.core ? c.build.core : []).slice(0, n || 3).map(x => x.n);
  }
  function laneSpikeItem(c, m, lane) {
    if (m && m.core && m.core[0] && m.core[0].ids && m.core[0].ids.length) {
      const n = itemName(m.core[0].ids[0]);
      if (n) return { n, d: 'OP.GG 同分路使用率最高的第一件成装，出完进入发力期', og: true };
    }
    if (lane === 'jungle') {
      const n = (c.item && c.item.n) || laneCoreItems(c, null, 1)[0] || '核心成装';
      return { n, d: ((c.item && c.item.d) || '') + '（该分路暂无 OP.GG 样本，按英雄通用核心装参考）', og: false };
    }
    return { n: c.item.n, d: c.item.d + '（该分路暂无 OP.GG 样本，按英雄通用核心装参考）', og: false };
  }
  function runeName(id) {
    const M = getMeta();
    const r = M && M.runes && M.runes[id];
    if (r) return r.n;
    const s = M && M.shards && M.shards[id];
    return s || '';
  }
  function runeIconPath(id) {
    const M = getMeta();
    const r = M && M.runes && M.runes[id];
    return r && r.i ? ddRuneIcon(r.i) : '';
  }
  function styleInfo(id) { const M = getMeta(); return (M && M.styles && M.styles[id]) || null; }
  function itemName(id) { const M = getMeta(); return (M && M.items && M.items[id]) || ''; }
  function spellName(key) { const M = getMeta(); return (M && M.spells && M.spells[key]) || key; }
  const FEATURED = [
    ['Yasuo', 'Zed'], ['Darius', 'Garen'], ['Ahri', 'Akali'], ['Jinx', 'Caitlyn'],
    ['LeeSin', 'Viego'], ['Yone', 'Sylas'], ['Jax', 'Fiora'], ['Kaisa', 'Ezreal'],
    ['Darius', 'Riven'], ['Camille', 'Jax']
  ];
  const LANE_ICON = { top: '⚔', jungle: '❖', mid: '✦', bot: '➶', support: '✚' };
  const SORT_LABEL = { key: '默认排序', early: '1-3 级最强', mid: '6-11 级最强', late: '后期最强', patch: '版本公告有改动' };

  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

  const state = {
    me: null, foe: null, meSup: null, foeSup: null,
    laneOverride: null, playstyle: 'safe',
    buildMode: { me: 'even', foe: 'even' },
    runeMode: { me: 'adapt', foe: 'adapt' },
    showcase: { me: null, foe: null }
  };
  const pickerState = { side: 'me', lane: 'all', cls: 'all', query: '', limit: 36 };
  let detailState = { id: null, ctx: null, lane: null };
  let pickerOpen = false, detailOpen = false;
  let toastTimer = null;

  const topbar = $('#topbar');
  const picker = $('#picker');
  const detail = $('#detail');
  const toastEl = $('#toast');
  const reportEmpty = $('#report-empty');
  const reportBody = $('#report-body');

  /* ---------------- 工具 ---------------- */
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }
  function getRecent() {
    try { return JSON.parse(localStorage.getItem('laneLab.recent') || '[]').filter(id => E.champMap[id]); }
    catch (e) { return []; }
  }
  function pushRecent(id) {
    try { localStorage.setItem('laneLab.recent', JSON.stringify([id].concat(getRecent().filter(x => x !== id)).slice(0, 10))); } catch (e) { /* ignore */ }
  }
  function clearRecent() {
    try { localStorage.removeItem('laneLab.recent'); } catch (e) { /* ignore */ }
  }
  function getFavs() {
    try { return JSON.parse(localStorage.getItem('laneLab.favs') || '[]').filter(id => E.champMap[id]); }
    catch (e) { return []; }
  }
  function isFav(id) { return getFavs().includes(id); }
  function toggleFav(id) {
    if (!E.champMap[id]) return false;
    const list = getFavs();
    const exists = list.includes(id);
    const next = exists ? list.filter(x => x !== id) : [id].concat(list).slice(0, 16);
    try { localStorage.setItem('laneLab.favs', JSON.stringify(next)); } catch (e) { /* ignore */ }
    return !exists;
  }
  function patchBadge(id) {
    const p = E.patchFor(id);
    if (!p) return '';
    if (p.dir === 'info') return '';
    return `<span class="cc-patch cc-patch--v" title="版本 ${E.patchList().patch} 更新公告收录该英雄改动">${E.patchList().patch} 更新</span>`;
  }
  function laneShort(c) { return c.lanes.map(l => K.lanes[l].replace('路', '') || K.lanes[l]).slice(0, 2).join('·'); }
  function powerOf(c, i) { return c.lv && c.lv[i] != null ? c.lv[i] : 60; }
  function champsInLane(lane) { return lane === 'all' ? E.champions : E.champions.filter(c => c.lanes.includes(lane)); }

  /* ---------------- 双人路 2v2：搭档与角色判定 ---------------- */
  function isDuoLane(l) { return l === 'bot' || l === 'support'; }
  function supScore(c) {
    let s = 0;
    if (c.lanes.includes('support')) s += 3;
    if (c.lanes.includes('bot')) s -= 2;
    if (c.range <= 300) s += 1;
    if (['enchanter', 'catcher', 'vanguard', 'magesup'].includes(c.cls)) s += 2;
    if (c.cls === 'marksman') s -= 2;
    return s;
  }
  function roleZh(c) {
    if (!c) return '';
    if (c.lanes.includes('support') && !c.lanes.includes('bot')) return '辅助';
    if (c.lanes.includes('bot') && !c.lanes.includes('support')) return '射手';
    if (!c.lanes.includes('bot') && !c.lanes.includes('support') && c.cls !== 'marksman') {
      return supScore(c) >= 3 ? '辅助位' : '非常规下路';
    }
    return supScore(c) >= 3 ? '辅助' : '射手';
  }
  // 返回 { adc, sup, adcSlot, supSlot }，按英雄定位把同一方的两名英雄归到射手/辅助
  function assignPair(x, y, xSlot, ySlot) {
    if (!x) return { adc: y, sup: x, adcSlot: ySlot, supSlot: xSlot };
    if (!y) return { adc: x, sup: y, adcSlot: xSlot, supSlot: ySlot };
    return supScore(x) > supScore(y)
      ? { adc: y, sup: x, adcSlot: ySlot, supSlot: xSlot }
      : { adc: x, sup: y, adcSlot: xSlot, supSlot: ySlot };
  }
  function partnerLaneFor(main) {
    if (!main) return 'support';
    if (main.lanes.includes('support') && !main.lanes.includes('bot')) return 'bot';
    if (main.lanes.includes('bot') && !main.lanes.includes('support')) return 'support';
    return supScore(main) >= 3 ? 'bot' : 'support';
  }
  function pickerSideLabel(side) {
    return { me: '我方英雄', foe: '对线英雄', meSup: '我方搭档', foeSup: '对手搭档' }[side] || '英雄';
  }
  function synergyBetween(adcId, supId) {
    if (adcId === supId) return null;
    const M = getMeta();
    const c = M && M.champions && M.champions[adcId];
    const am = c && c.adc;
    if (am && am.synergy && am.synergy.with) {
      const hit = am.synergy.with.find(x => x.id === supId);
      if (hit) return hit;
    }
    const cs = M && M.champions && M.champions[supId];
    const sm = cs && cs.support;
    if (sm && sm.synergy && sm.synergy.with) {
      const hit = sm.synergy.with.find(x => x.id === adcId);
      if (hit) return hit;
    }
    return null;
  }

  /* ---------------- 顶部导航 ---------------- */
  function onScroll() {
    if (window.scrollY > 30) topbar.classList.add('scrolled'); else topbar.classList.remove('scrolled');
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------------- 滚动显现（报告区强制立即可见，彻底杜绝动态渲染/移动端隐藏模块 Bug） ---------------- */
  let revealObserver = null;
  function initReveal() {
    if (!('IntersectionObserver' in window)) { $$('.reveal').forEach(el => el.classList.add('in')); return; }
    revealObserver = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); revealObserver.unobserve(en.target); } });
    }, { threshold: 0.01, rootMargin: '120px 0px 120px 0px' });
    $$('.reveal').forEach(el => { if (!el.classList.contains('in')) revealObserver.observe(el); });
  }
  function observeNew(root) {
    const els = Array.from(root.querySelectorAll('.reveal'));
    // 报告区内所有板块立即显现，彻底解决交换/随机/切分路及移动端滚动时 02/03/04 隐藏变黑屏的 Bug
    els.forEach(el => el.classList.add('in'));
  }

  /* ---------------- 舞台 ---------------- */
  function analyzeNow() {
    if (!state.me || !state.foe) return null;
    return E.analyze(state.me.id, state.foe.id, state.laneOverride);
  }
  const LANE_ORDER = ['top', 'mid', 'jungle', 'bot', 'support'];
  // 始终提供全部五条分路：上/中 1v1、打野野区、下路与辅助双人路，任何英雄组合都可读
  function laneOptionsFor(A, B) { return LANE_ORDER.slice(); }
  function defaultLaneFor(A, B) {
    const common = LANE_ORDER.filter(l => A.lanes.includes(l) && B.lanes.includes(l));
    if (common.length) return common[0];
    return A.lanes.find(l => l === 'top' || l === 'mid') || B.lanes.find(l => l === 'top' || l === 'mid') || A.lanes[0];
  }
  function laneChipLabel(lane) {
    const m = (window.LOL_LANE && window.LOL_LANE.meta && window.LOL_LANE.meta[lane]) || { name: K.lanes[lane], format: '' };
    return `${m.name} · ${m.format}`;
  }

  function renderStage() {
    const stage = $('#lab');
    const r = analyzeNow();
    const artMe = $('#art-me'), artFoe = $('#art-foe');
    const pickMe = state.me || state.showcase.me;
    const pickFoe = state.foe || state.showcase.foe;

    artMe.style.backgroundImage = `url("${centeredSplashUrl(pickMe.id)}")`;
    artFoe.style.backgroundImage = `url("${centeredSplashUrl(pickFoe.id)}")`;
    artMe.className = 'stage-art stage-art--me ' + (state.me ? 'is-picked is-tinted-me' : 'is-idle');
    artFoe.className = 'stage-art stage-art--foe ' + (state.foe ? 'is-picked is-tinted-foe' : 'is-idle');
    stage.classList.toggle('is-duel', !!(state.me && state.foe));
    applyArtFocus('me', pickMe.id);
    applyArtFocus('foe', pickFoe.id);
    requestAnimationFrame(() => { applyArtFocus('me', pickMe.id); applyArtFocus('foe', pickFoe.id); });

    ['me', 'foe'].forEach(side => {
      const champ = state[side];
      const slot = $(side === 'me' ? '#slot-me' : '#slot-foe');
      const info = $(side === 'me' ? '#info-me' : '#info-foe');
      slot.classList.toggle('is-picked', !!champ);
      if (!champ) { info.hidden = true; info.innerHTML = ''; return; }
      info.hidden = false;
      const isFoe = side === 'foe';
      const cls = K.classes[champ.cls];
      const spikes = (champ.sp || []).slice(0, 2).map(s => `<span class="pill ${isFoe ? 'pill--red' : ''}">L${s.lv} ${esc(s.t)}</span>`).join('');
      const lanePill = champ.lanes && champ.lanes[0] ? `<span class="pill pill--gold">${K.lanes[champ.lanes[0]]}</span>` : '';
      info.innerHTML = `
        <div class="side-info-hud">
          <img class="side-info-avatar" src="${iconUrl(champ.id)}" alt="${esc(champ.name)}" loading="eager" onerror="this.style.display='none'">
          <div class="side-info-main">
            <span class="side-info-tag">${isFoe ? '对线英雄 · MATCHUP' : '我方英雄 · MY PICK'}</span>
            <div class="side-info-name">${esc(champ.name)} <small class="side-info-title">${esc(champ.title)}</small></div>
            <div class="side-info-pills">
              ${lanePill}
              <span class="pill ${isFoe ? 'pill--red' : ''}">${cls.name}</span>
              <span class="pill pill--muted">${DMG_TEXT[champ.dmg] || ''}伤害</span>
              ${spikes}
            </div>
            <button class="side-info-change" type="button" data-change="${side}">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 0 1 13.6-5.6L20 8M20 4v4h-4M20 12a8 8 0 0 1-13.6 5.6L4 16M4 20v-4h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
              更换英雄
            </button>
          </div>
        </div>`;
    });

    const presetsEl = $('#quick-presets');
    if (presetsEl) presetsEl.hidden = !!(state.me && state.foe);

    const statusBox = $('#stage-status');
    // 未选任何英雄或已选完双英雄（报告已直接展示）时隐藏多余说明条，保持画面通透高级
    if (statusBox) statusBox.hidden = !(state.me || state.foe) || !!(state.me && state.foe);
    const statusText = $('#status-text');
    const laneBar = $('#lane-bar'), laneOpts = $('#lane-opts');
    const activeLane = state.laneOverride || (r ? r.lane : null);
    // 分路始终可选：未选英雄时也能先点分路，选人弹窗会按该分路筛选英雄
    laneBar.hidden = false;
    laneBar.classList.toggle('is-chosen', !!state.laneOverride);
    laneOpts.innerHTML = LANE_ORDER.map(l => `<button type="button" class="lane-chip${l === activeLane ? ' active' : ''}" data-lane="${l}" aria-pressed="${l === activeLane}">${esc(laneChipLabel(l))}</button>`).join('');
    const laneLabel = $('#lane-bar-label');
    if (laneLabel) laneLabel.textContent = state.laneOverride ? '对位分路（已选）' : '① 选择对位分路';

    /* 双人路：搭档选择条 */
    const duoOn = activeLane === 'bot' || activeLane === 'support';
    const duoBar = $('#duo-bar');
    duoBar.hidden = !duoOn;
    if (duoOn) {
      [['meSup', 'me', '#duo-slot-me', false], ['foeSup', 'foe', '#duo-slot-foe', true]].forEach(([ps, ms, sel, isFoe]) => {
        const el = $(sel);
        if (!el) return;
        const p = state[ps], main = state[ms];
        if (p) {
          el.classList.add('is-picked');
          el.innerHTML = `<img src="${iconUrl(p.id)}" alt="${esc(p.name)}" loading="lazy" onerror="this.style.display='none'"><span class="duo-slot-name">${esc(p.name)}</span><span class="duo-slot-role">${esc(roleZh(p))}</span>`;
        } else {
          el.classList.remove('is-picked');
          el.innerHTML = `<span class="duo-slot-empty">＋ 选择${partnerLaneFor(main) === 'support' ? '辅助' : '射手'}搭档</span>`;
        }
        el.classList.toggle('is-foe', isFoe);
      });
    }

    if (state.me && state.foe) {
      if (duoOn && (!state.meSup || !state.foeSup)) {
        statusBox.classList.add('ready');
        const who = !state.meSup && !state.foeSup ? '双方辅助' : (!state.meSup ? '我方搭档' : '对手搭档');
        statusText.textContent = `已生成基础对位报告 · ${state.me.name} vs ${state.foe.name}（可选：继续补选${who}升级为 2v2 双人组报告）`;
      } else if (duoOn) {
        const my = assignPair(state.me, state.meSup, 'me', 'meSup'), fo = assignPair(state.foe, state.foeSup, 'foe', 'foeSup');
        statusBox.classList.add('ready');
        statusText.textContent = `已就位 · 下路 2v2 双人组：${my.adc.name} + ${my.sup.name} vs ${fo.adc.name} + ${fo.sup.name} · 下方已生成 2v2 完整报告`;
      } else {
        statusBox.classList.add('ready');
        statusText.textContent = `已就位 · ${r.laneName}对位（${r.laneFormat}${r.isMirror ? ' · 镜像对局' : ''}）· 下方已生成红绿灯决策、针对微调与完整报告`;
      }
    } else {
      statusBox.classList.remove('ready');
      if (duoOn) {
        if (state.me && !state.meSup) statusText.textContent = `双人路 · 已选 ${state.me.name}（${roleZh(state.me)}），选择对手即可先看基础报告，也可补选搭档`;
        else if (state.foe && !state.foeSup) statusText.textContent = `双人路 · 已选对手 ${state.foe.name}（${roleZh(state.foe)}），选择你的英雄即可先看基础报告`;
        else if (state.me) statusText.textContent = `双人路 · 已选 ${state.me.name}，请选择对线英雄`;
        else statusText.textContent = '已选双人路 · 点击左右两侧选好射手即可看报告（补选辅助可升级为 2v2 报告）';
      }
      else if (state.laneOverride && state.me) statusText.textContent = `分路：${laneChipLabel(state.laneOverride)} · 已选 ${state.me.name}，再选择对线英雄即可生成报告`;
      else if (state.laneOverride && state.foe) statusText.textContent = `分路：${laneChipLabel(state.laneOverride)} · 已选对线英雄 ${state.foe.name}，再选择你的英雄`;
      else if (state.laneOverride) statusText.textContent = `已选分路：${laneChipLabel(state.laneOverride)} · 点击左右两侧选择双方英雄`;
      else if (state.me) statusText.textContent = `已选择 ${state.me.name}，再选择对线英雄即可生成报告（也可切换分路）`;
      else if (state.foe) statusText.textContent = `已选择对线英雄 ${state.foe.name}，再选择你的英雄`;
      else statusText.textContent = '点击左右两侧选择双方英雄，或先选分路 · 支持外号、称号、拼音缩写与镜像对局';
    }
  }

  /* ---------------- 英雄卡片 ---------------- */
  function cardHtml(c, opts) {
    opts = opts || {};
    const cls = K.classes[c.cls];
    const used = !!opts.used;
    const mirror = !!opts.mirror;
    const fav = isFav(c.id);
    return `
      <div class="champ-card${opts.picker ? ' champ-card--picker' : ''}${used ? ' champ-card--used' : ''}" data-id="${c.id}" ${opts.attr || 'data-open'}="${c.id}" tabindex="0" aria-label="${esc(c.name)} ${esc(c.title)}${mirror ? ' 镜像对局可选' : ''}">
        <div class="champ-card-media">
          <img src="${loadingUrl(c.id)}" alt="${esc(c.name)}" loading="lazy" ${fallbackAttr(c.id)}>
          <div class="champ-card-badges"><span class="cc-lane">${laneShort(c)}</span>${mirror ? '<span class="cc-mirror">镜像</span>' : ''}</div>
          ${patchBadge(c.id)}
          ${c.curated ? '<span class="cc-curated">精选</span>' : ''}
          <button class="cc-fav${fav ? ' is-fav' : ''}" type="button" data-fav="${c.id}" aria-label="${fav ? '取消本命收藏' : '收藏为本命英雄'}" title="${fav ? '取消本命收藏' : '收藏为本命英雄'}">${fav ? '★' : '☆'}</button>
          ${opts.picker ? `<button class="cc-info" type="button" data-info="${c.id}" aria-label="查看 ${esc(c.name)} 详情" title="查看英雄教科书">ⓘ</button>` : ''}
        </div>
        <div class="champ-card-info">
          <div class="champ-card-name">${esc(c.name)}</div>
          <div class="champ-card-title">${esc(c.title)}</div>
          <div class="champ-card-foot">
            <span class="cc-cls">${cls.short}</span>
            <span class="cc-dmg">${DMG_TEXT[c.dmg] || ''}</span>
          </div>
        </div>
      </div>`;
  }

  /* ---------------- 筛选逻辑 ---------------- */
  function aliasText(c) {
    const AL = window.LOL_ALIASES;
    return (AL && AL[c.id]) ? AL[c.id] : '';
  }
  function matchQuery(c, q) {
    if (!q) return true;
    const s = q.trim().toLowerCase();
    if (!s) return true;
    const cls = K.classes[c.cls];
    const hay = [c.name, c.title, c.id, aliasText(c), cls.name, cls.short, c.core || '', c.sum || ''].join(' ').toLowerCase();
    const laneHit = c.lanes.some(l => K.lanes[l].includes(s) || l.includes(s));
    const words = s.split(/\s+/).filter(Boolean);
    return laneHit || words.every(w => hay.includes(w));
  }
  function sortList(list, sort) {
    const arr = list.slice();
    if (sort === 'early') arr.sort((a, b) => ((b.lv[0] + b.lv[1] + b.lv[2]) - (a.lv[0] + a.lv[1] + a.lv[2])));
    else if (sort === 'mid') arr.sort((a, b) => ((b.lv[3] + b.lv[4]) - (a.lv[3] + a.lv[4])));
    else if (sort === 'late') arr.sort((a, b) => (b.lv[5] - a.lv[5]));
    else if (sort === 'patch') {
      arr.sort((a, b) => {
        const pa = E.patchFor(a.id), pb = E.patchFor(b.id);
        const na = pa ? pa.changes.length : 0, nb = pb ? pb.changes.length : 0;
        return nb - na || a.key - b.key;
      });
    } else arr.sort((a, b) => a.key - b.key);
    return arr;
  }
  function filterList(cfg, st) {
    const q = st.query.trim();
    return sortList(E.champions.filter(c => {
      if (st.lane !== 'all' && !c.lanes.includes(st.lane)) return false;
      if (st.cls !== 'all' && c.cls !== st.cls) return false;
      if (q) {
        const s = q.toLowerCase();
        const sNoSpace = s.replace(/\s+/g, '');
        const cls = K.classes[c.cls];
        const laneText = c.lanes.map(l => K.lanes[l]).join(' ') + ' ' + c.lanes.map(l => l === 'bot' ? 'adc' : (l === 'top' ? '上单' : (l === 'mid' ? '中单' : (l === 'support' ? '辅助' : '打野')))).join(' ');
        const hay = [c.name, c.title, c.id, aliasText(c), cls.name, cls.short, laneText].join(' ').toLowerCase();
        const hayNoSpace = hay.replace(/\s+/g, '');
        const words = s.split(/\s+/).filter(Boolean);
        if (!words.every(w => hay.includes(w) || hayNoSpace.includes(w)) && !hayNoSpace.includes(sNoSpace)) return false;
      }
      return true;
    }), st.sort || 'key');
  }

  function laneTabsHtml(st, idAttr) {
    const lanes = [{ k: 'all', label: '全部' }, { k: 'top', label: '上路' }, { k: 'jungle', label: '打野' }, { k: 'mid', label: '中路' }, { k: 'bot', label: '下路' }, { k: 'support', label: '辅助' }];
    return lanes.map(l => {
      const n = champsInLane(l.k).length;
      return `<button type="button" class="lane-tab${st.lane === l.k ? ' active' : ''}" data-${idAttr}="${l.k}" role="tab" aria-selected="${st.lane === l.k}">${LANE_ICON[l.k] || '◈'} ${l.label} <em>${n}</em></button>`;
    }).join('');
  }
  function classChipsHtml(st, idAttr) {
    return `<button type="button" class="cls-chip${st.cls === 'all' ? ' active' : ''}" data-${idAttr}="all">全部职业</button>` +
      E.classOrder.map(k => `<button type="button" class="cls-chip${st.cls === k ? ' active' : ''}" data-${idAttr}="${k}">${K.classes[k].name}</button>`).join('');
  }

  /* ---------------- 英雄选择弹窗（英雄大全） ---------------- */
  function renderPicker() {
    const side = pickerState.side;
    // 仅禁止同阵营重复（我方主英雄与我方搭档不能同一人；允许敌我镜像对局）
    const sameTeamBlocked = side === 'me' ? (state.meSup ? [state.meSup.id] : [])
      : side === 'meSup' ? (state.me ? [state.me.id] : [])
      : side === 'foe' ? (state.foeSup ? [state.foeSup.id] : [])
      : side === 'foeSup' ? (state.foe ? [state.foe.id] : []) : [];
    const oppMainId = side === 'me' ? (state.foe && state.foe.id) : (side === 'foe' ? (state.me && state.me.id) : null);
    $('#picker-lanes').innerHTML = laneTabsHtml(pickerState, 'plane');
    $('#picker-classes').innerHTML = classChipsHtml(pickerState, 'pcls');
    const q = pickerState.query.trim();
    const list = filterList(null, pickerState).filter(c => !sameTeamBlocked.includes(c.id));
    let html = '';
    const renderCards = arr => arr.map(c => cardHtml(c, { picker: true, mirror: c.id === oppMainId })).join('');
    if (!q && pickerState.lane === 'all' && pickerState.cls === 'all') {
      const favs = getFavs().map(id => E.champMap[id]).filter(Boolean).filter(c => !sameTeamBlocked.includes(c.id));
      if (favs.length) {
        html += `<div class="picker-section-label">★ 我的本命英雄池 · ${favs.length}</div>` + renderCards(favs);
      }
      const recent = getRecent().map(id => E.champMap[id]).filter(Boolean).filter(c => !sameTeamBlocked.includes(c.id));
      if (recent.length) {
        html += `<div class="picker-section-label">最近使用 <button type="button" class="picker-clear-recent" data-clear-recent="1">清空记录</button></div>` + renderCards(recent);
      }
      const slice = list.slice(0, pickerState.limit);
      html += `<div class="picker-section-label">全部英雄 · ${list.length}</div>` + renderCards(slice);
      if (slice.length < list.length) {
        html += `<div class="picker-more-wrap"><button type="button" class="btn" data-picker-more="1">显示更多英雄（已显示 ${slice.length} / ${list.length}，或直接顶部搜索）</button></div>`;
      }
    } else {
      const slice = list.slice(0, q ? list.length : pickerState.limit);
      html += slice.length ? renderCards(slice) : `<div class="picker-empty">没有找到匹配「${esc(q)}」的英雄，换个外号、称号或英文名试试。</div>`;
      if (!q && slice.length < list.length) {
        html += `<div class="picker-more-wrap"><button type="button" class="btn" data-picker-more="1">显示更多英雄（已显示 ${slice.length} / ${list.length}）</button></div>`;
      }
    }
    $('#picker-grid').innerHTML = html;
    const panel = picker.querySelector('.modal-panel');
    if (panel && pickerState.limit === 36) panel.scrollTop = 0;
    const cnt = $('#picker-count');
    cnt.textContent = `共 ${list.length} 位英雄${pickerState.lane !== 'all' ? ' · ' + K.lanes[pickerState.lane] : ''}${pickerState.cls !== 'all' ? ' · ' + K.classes[pickerState.cls].name : ''}${q ? ' · 搜索“' + q + '”' : ''} · 支持同英雄镜像对局`;
    $('#picker-clear').hidden = !q;
  }

  function openPicker(side) {
    pickerState.side = side;
    const isPartner = side === 'meSup' || side === 'foeSup';
    const main = side === 'meSup' ? state.me : (side === 'foeSup' ? state.foe : null);
    // 主英雄：按已选分路筛选；搭档：自动按相对位置筛选（射手配辅助、辅助配射手）
    pickerState.lane = isPartner ? partnerLaneFor(main) : (state.laneOverride || 'all');
    pickerState.cls = 'all'; pickerState.query = ''; pickerState.limit = 36;
    const isFoeSide = side === 'foe' || side === 'foeSup';
    const sideEl = $('#picker-side');
    sideEl.textContent = pickerSideLabel(side) + ' · 正在选择';
    sideEl.className = 'picker-side' + (isFoeSide ? ' picker-side--foe' : '');
    const titleMap = { me: '选择你的英雄', foe: '选择对线英雄', meSup: '选择我方搭档', foeSup: '选择对手搭档' };
    const roleWord = isPartner ? (pickerState.lane === 'support' ? '辅助' : '射手') : '';
    const laneTxt = isPartner ? (roleWord ? `（${roleWord}）` : '') : (state.laneOverride ? `（${K.lanes[state.laneOverride]}）` : '');
    $('#picker-title').textContent = `英雄大全 · ${titleMap[side]}${laneTxt}`;
    $('#picker-search').value = '';
    renderPicker();
    picker.hidden = false;
    pickerOpen = true;
    document.body.style.overflow = 'hidden';
    setTimeout(() => { try { $('#picker-search').focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 60);
  }
  function closePicker() {
    picker.hidden = true; pickerOpen = false;
    if (!detailOpen) document.body.style.overflow = '';
  }

  /* ---------------- 英雄详情（清爽分路 Tabs · 全分路独立教学 · 去除臃肿旧静态块） ---------------- */
  function renderDetail(id) {
    const c = E.champMap[id];
    if (!c) return;
    const cls = K.classes[c.cls];
    const patch = E.patchFor(id);
    const M = getMeta();
    const mChamp = M && M.champions && M.champions[c.id];
    const posToLane = { top: 'top', jungle: 'jungle', mid: 'mid', adc: 'bot', support: 'support' };
    // 合并该英雄所有参与的分路（c.lanes + META 中出现的全部位置）
    const laneSet = [];
    (c.lanes || []).forEach(l => { if (LANE_ORDER.includes(l) && !laneSet.includes(l)) laneSet.push(l); });
    if (mChamp) {
      ['top', 'jungle', 'mid', 'adc', 'support'].forEach(p => {
        const l = posToLane[p];
        if (mChamp[p] && !laneSet.includes(l)) laneSet.push(l);
      });
    }
    if (!laneSet.length) laneSet.push('top');
    const activeLane = (detailState.lane && laneSet.includes(detailState.lane)) ? detailState.lane : laneSet[0];
    detailState.lane = activeLane;
    const posKey = META_POS[activeLane] || activeLane;
    const m = mChamp && mChamp[posKey] ? mChamp[posKey] : null;
    const fbRune = (window.LOL_RUNES_FALLBACK && window.LOL_RUNES_FALLBACK.get(c, activeLane)) || null;
    const runeData = (m && m.rune) ? m.rune : fbRune;
    const dItemChip = iid => { const n = itemName(iid); return `<span class="item-chip" title="${esc(n)}"><img src="${ddItemIcon(iid)}" alt="${esc(n)}" loading="lazy" ${imgErrAttr}><em>${esc(n)}</em></span>`; };
    const laneTabsHtml2 = `<div class="detail-lane-tabs" role="tablist" aria-label="切换英雄分路">
      ${laneSet.map(l => {
        const pk = META_POS[l] || l;
        const hasM = !!(mChamp && mChamp[pk] && !mChamp[pk]._src);
        return `<button type="button" class="detail-lane-tab${l === activeLane ? ' active' : ''}" data-detail-lane="${l}" role="tab" aria-selected="${l === activeLane}">${LANE_ICON[l] || '◈'} ${esc(K.lanes[l])}${hasM ? `<small>${TIER_LABEL[mChamp[pk].tier] || ''}</small>` : ''}</button>`;
      }).join('')}
    </div>`;

    const ps = runeData ? styleInfo(runeData.ps) : null;
    const ss = runeData ? styleInfo(runeData.ss) : null;
    const runeMetaLine = (rd) => {
      if (!rd) return '';
      if (rd._fallback) return '站内推荐模板';
      const parts = ['OP.GG 铂金+'];
      if (rd.pick != null) parts.push(`登场 ${pctTxt(rd.pick)}`);
      if (rd.win != null) parts.push(`胜率 ${safeWinTxt(rd.win, rd.games)}`);
      return parts.join(' · ');
    };
    const runeBlock = runeData ? `<div class="detail-sub">
      <div class="detail-sub-k">符文配置 <small>${runeMetaLine(runeData)}</small></div>
      <div class="rune-line">
        ${ps ? `<span class="rune-style">${ps.i ? `<img src="${ddRuneIcon(ps.i)}" alt="" loading="lazy" ${imgErrAttr}>` : ''}${esc(ps.n)}</span>` : ''}
        ${ps && ss ? '<span class="rune-plus">＋</span>' : ''}
        ${ss ? `<span class="rune-style rune-style--sub">${ss.i ? `<img src="${ddRuneIcon(ss.i)}" alt="" loading="lazy" ${imgErrAttr}>` : ''}${esc(ss.n)}</span>` : ''}
      </div>
      <div class="rune-chips">${(runeData.ids || []).map(rid => { const n = runeName(rid), ic = runeIconPath(rid); return n ? `<span class="rune-chip">${ic ? `<img src="${ic}" alt="${esc(n)}" loading="lazy" ${imgErrAttr}>` : ''}${esc(n)}</span>` : ''; }).join('')}</div>
      ${renderShardsHtml(runeData.shards, [])}
    </div>` : '';

    const sumKeys = (m && m.spells && m.spells[0] && m.spells[0].s)
      ? m.spells[0].s
      : (activeLane === 'jungle' ? ['SummonerFlash', 'SummonerSmite'] : (activeLane === 'bot' ? ['SummonerFlash', 'SummonerBarrier'] : (activeLane === 'support' ? ['SummonerFlash', 'SummonerDot'] : ['SummonerFlash', 'SummonerTeleport'])));
    const spellBlock = `<div class="detail-sub">
      <div class="detail-sub-k">召唤师技能与加点</div>
      <div class="detail-inline-row">
        <div class="spell-chips">${sumKeys.map(k => `<span class="spell-chip"><img src="${ddSpellIcon(k)}" alt="" loading="lazy" ${imgErrAttr}><b>${esc(spellName(k))}</b></span>`).join('')}</div>
        ${m && m.skill ? `<span class="detail-skill-txt">主升 <b>${esc((m.skill.max || '').split(' > ').join(' › '))}</b> · 前三级 <em>${esc(m.skill.first3 || '')}</em></span>` : `<span class="detail-skill-txt">${esc(laneSummonTxt(c, m, activeLane))}</span>`}
      </div>
    </div>`;

    const buildBlock = (() => {
      const sit = E.buildSituationalBuilds ? E.buildSituationalBuilds(c, null, activeLane, m) : null;
      const ev = sit ? sit.even : null;
      if (ev && ev.core && ev.core.ids && ev.core.ids.length) {
        return `<div class="detail-sub">
          <div class="detail-sub-k">${esc(K.lanes[activeLane])}主流出装 <small>${m && !m._src ? 'OP.GG 铂金+' : (m && m._src ? m._src + ' 综合补全' : '常规分路参考')}</small></div>
          <div class="item-icons">
            ${ev.starter.ids.map(dItemChip).join('')}
            <span class="item-arrow">→</span>
            ${ev.boots.ids.map(dItemChip).join('')}
            <span class="item-arrow">→</span>
            ${ev.core.ids.map(dItemChip).join('')}
          </div>
          ${ev.fourth && ev.fourth.length ? `<div class="detail-fourth">备选：${ev.fourth.map(iid => esc(itemName(iid))).filter(Boolean).join(' / ')}</div>` : ''}
        </div>`;
      }
      const st = laneStartInfo(c, null, activeLane);
      const fbCore = c.core || laneCoreItems(c, null, 3).join(' → ');
      return `<div class="detail-sub"><div class="detail-sub-k">${esc(K.lanes[activeLane])}出装参考 <small>副分路通用模板</small></div><p class="og-nodata">${esc(st.n)} → ${esc(fbCore)}</p></div>`;
    })();

    const statsBar = m && !m._src
      ? `<div class="detail-stats-bar"><span class="og-tier og-tier--${m.tier}">${TIER_LABEL[m.tier] || 'T?'}</span><span>同位置第 <b>${m.rank || '—'}</b> 名</span><span>胜率 <b>${pctTxt(m.win)}</b></span><span>登场 <b>${pctTxt(m.pick)}</b></span><span>禁用 <b>${pctTxt(m.ban)}</b></span></div>`
      : `<div class="detail-stats-bar"><span class="pill pill--muted">${m && m._src ? esc(m._src) + ' 副分路补全' : esc(K.lanes[activeLane]) + '教学参考'}</span><span>射程 <b>${c.range}</b></span><span>定位 <b>${cls.name}</b></span></div>`;

    const lvCells = E.levels.map((L, i) => {
      const isSp = (c.sp || []).some(s => s.lv === L.lv);
      return `<div class="detail-lv-item${isSp ? ' is-spike' : ''}">
        <b>${L.short}${isSp ? ' ★' : ''}</b><strong>${powerOf(c, i)}</strong>
        <div class="detail-lv-bar"><i style="width:${powerOf(c, i)}%"></i></div>
      </div>`;
    }).join('');
    const patchHtml = patch ? `
      <div class="detail-sec"><h4>版本改动 <small>${esc(E.patchList().patch)}</small></h4>
        <div class="detail-patch">
          ${patch.changes.map(ch => `<div class="patch-change"><i class="d-${ch.dir}">${DIR_ICON[ch.dir] || '•'}</i><span><b>${esc(ch.abilityZh || ch.ability)}</b>${esc(ch.textZh || ch.text)}</span></div>`).join('')}
        </div>
      </div>` : '';

    $('#detail-body').innerHTML = `
      <div class="detail-hero" style="background-image:url('${splashUrl(c.id)}')">
        <img class="detail-hero-portrait" src="${loadingUrl(c.id)}" alt="${esc(c.name)}" ${fallbackAttr(c.id)}>
        <div class="detail-hero-in">
          <div class="detail-name" id="detail-name">${esc(c.name)}</div>
          <div class="detail-title">${esc(c.title)}</div>
          <div class="detail-pills">
            ${c.lanes.map(l => `<span class="pill pill--gold">${K.lanes[l]}</span>`).join('')}
            <span class="pill">${cls.name}</span>
            <span class="pill pill--muted">${DMG_TEXT[c.dmg] || ''}伤害</span>
            ${patch ? `<span class="pill pill--gold">${esc(E.patchList().patch)} 改动</span>` : ''}
          </div>
        </div>
      </div>
      <div class="detail-body">
        <div class="detail-sec">
          <h4>分路符文与出装教学 <small>覆盖该英雄参与的全部 ${laneSet.length} 个分路</small></h4>
          ${laneTabsHtml2}
          <div class="detail-lane-card">
            ${statsBar}
            ${runeBlock}
            ${spellBlock}
            ${buildBlock}
            ${multiSourceLinks(c.id, activeLane)}
          </div>
        </div>
        <div class="detail-sec">
          <h4>核心要点与强度节奏 <small>L1–L16 · ★ 为质变等级</small></h4>
          <div class="detail-lv">${lvCells}</div>
          <ul class="detail-list" style="margin-top:10px">
            ${(c.tips || []).slice(0, 4).map(t => `<li><span>${esc(t)}</span></li>`).join('')}
            <li><span><b style="color:var(--gold-2)">核心连招：</b>${esc(c.combo || '—')}</span></li>
          </ul>
        </div>
        ${patchHtml}
        <div class="detail-actions">
          <button type="button" class="btn btn--gold" data-set-side="me">设为我的英雄</button>
          <button type="button" class="btn" data-set-side="foe">设为对线英雄</button>
          <button type="button" class="btn${isFav(c.id) ? ' btn--fav-on' : ''}" data-detail-fav="${c.id}">${isFav(c.id) ? '★ 已收藏本命' : '☆ 收藏为本命'}</button>
          <button type="button" class="btn" data-close-detail="1">关闭</button>
        </div>
      </div>`;
    $('#detail-body').scrollTop = 0;
    const panel = detail.querySelector('.detail-panel');
    if (panel) panel.scrollTop = 0;
  }

  function openDetail(id, ctx) {
    if (!E.champMap[id]) return;
    detailState = { id, ctx: ctx || (pickerOpen ? pickerState.side : null), lane: state.laneOverride || null };
    renderDetail(id);
    detail.hidden = false;
    detailOpen = true;
    document.body.style.overflow = 'hidden';
    if (!getMeta()) {
      ensureMetaLoaded().then(() => { if (detailOpen && detailState.id === id) renderDetail(id); });
    }
  }
  function closeDetail() {
    detail.hidden = true; detailOpen = false;
    if (!pickerOpen) document.body.style.overflow = '';
  }
  function applyPick(side, id) {
    const champ = E.champMap[id];
    if (!champ) return;
    // 只禁止同阵营重复（我方主英雄与我方搭档、对手主英雄与对手搭档）；允许敌我镜像对局
    const teamPeer = { me: 'meSup', meSup: 'me', foe: 'foeSup', foeSup: 'foe' }[side];
    if (teamPeer && state[teamPeer] && state[teamPeer].id === id) {
      toast('同一阵营不能选择两位相同英雄');
      return;
    }
    state[side] = champ;
    pushRecent(id);
    closeDetail();
    renderStage();
    updateUrl();
    const otherSide = side === 'me' ? 'foe' : (side === 'foe' ? 'me' : null);
    if (otherSide && !state[otherSide]) {
      toast(`已选择 ${champ.name}，请继续选择${otherSide === 'foe' ? '对线英雄' : '你的英雄'}`);
      openPicker(otherSide);
      return;
    }
    if (pickerOpen) closePicker();
    if (state.me && state.foe) runAnalysis({ scroll: true });
  }

  /* ---------------- 对位报告 ---------------- */
  function updateUrl() {
    const url = new URL(location.href);
    if (state.me) url.searchParams.set('me', state.me.id); else url.searchParams.delete('me');
    if (state.foe) url.searchParams.set('vs', state.foe.id); else url.searchParams.delete('vs');
    const r = analyzeNow();
    const ln = state.laneOverride || (r ? r.lane : null);
    if (ln) url.searchParams.set('lane', ln); else url.searchParams.delete('lane');
    if (ln && isDuoLane(ln)) {
      if (state.meSup) url.searchParams.set('ms', state.meSup.id); else url.searchParams.delete('ms');
      if (state.foeSup) url.searchParams.set('fs', state.foeSup.id); else url.searchParams.delete('fs');
    } else {
      url.searchParams.delete('ms'); url.searchParams.delete('fs');
    }
    history.replaceState(null, '', url.toString());
  }

  function renderReport(r) {
    const A = r.A, B = r.B;
    const aCls = K.classes[A.cls], bCls = K.classes[B.cls];
    const lvRows = r.levels.map(row => {
      const spikeTags = [];
      if (row.aSpike) spikeTags.push(`<span class="spike-tag spike-tag--me">${esc(A.name)} L${row.aSpike.lv} ${esc(row.aSpike.t)}</span>`);
      if (row.bSpike) spikeTags.push(`<span class="spike-tag spike-tag--foe">${esc(B.name)} L${row.bSpike.lv} ${esc(row.bSpike.t)}</span>`);
      return `
        <article class="lvl-item lvl-item--${row.winner} reveal">
          <div class="lvl-head">
            <span class="lvl-badge">${row.short}</span>
            <span class="lvl-who">${esc(row.who)}</span>
            <span class="lvl-spikes">${spikeTags.join('')}</span>
          </div>
          ${row.curatedAligned ? '' : `<div class="lvl-bars">
            <div class="lvl-bar lvl-bar--me"><span class="lvl-name">${esc(A.name)}</span><div class="lvl-track"><i data-w="${row.aPow}"></i></div><b>${row.aPow}</b></div>
            <div class="lvl-bar lvl-bar--foe"><span class="lvl-name">${esc(B.name)}</span><div class="lvl-track"><i data-w="${row.bPow}"></i></div><b>${row.bPow}</b></div>
          </div>`}
          <p class="lvl-advice">${row.note ? `<span class="curated-inline-tag">✦ 精校</span>${esc(row.note)}` : esc(row.advice)}</p>
        </article>`;
    }).join('');

    const phaseCards = r.phases.map(p => {
      const pct = Math.min(50, Math.abs(p.score) / 3.4 * 50);
      const neg = p.score < 0;
      return `
        <article class="phase-card ${p.label.k} reveal">
          <div class="phase-head"><span class="phase-lv">${p.lv}</span><span class="badge ${p.label.k}">${p.label.t}</span></div>
          <div class="phase-name">${p.title}</div>
          <div class="phase-sub">${p.sub}</div>
          <div class="phase-bar"><div class="phase-bar-fill${neg ? ' neg' : ''}" data-pct="${pct.toFixed(1)}" data-neg="${neg ? 1 : 0}"></div></div>
          <p class="phase-text">${esc(p.text)}</p>
        </article>`;
    }).join('');

    /* ---------- 当前分路数据（严格匹配，不跨分路套用） ---------- */
    const mA = metaFor(A.id, r.lane), mB = metaFor(B.id, r.lane);
    const myItem = laneSpikeItem(A, mA, r.lane), foeItem = laneSpikeItem(B, mB, r.lane);
    const mySum = laneSummonTxt(A, mA, r.lane), foeSum = laneSummonTxt(B, mB, r.lane);
    const myStart = laneStartInfo(A, mA, r.lane), foeStart = laneStartInfo(B, mB, r.lane);
    const myRecall = laneRecallInfo(A, mA, r.lane), foeRecall = laneRecallInfo(B, mB, r.lane);
    const myBoots = laneBootsTxt(A, mA), foeBoots = laneBootsTxt(B, mB);
    const myCoreNames = laneCoreItems(A, mA, 4), foeCoreNames = laneCoreItems(B, mB, 4);
    const b = A.build;
    const coreChain = myCoreNames.map((n, i) => {
      const fb = (b.core && b.core[i]) || null;
      const desc = (mA && mA.core && mA.core[0] && mA.core[0].ids[i]) ? `OP.GG ${r.laneName}位置核心成装（${i === 0 ? '第一件成装' : '第' + (i + 1) + '件'}）` : (fb ? fb.d : '');
      return `
      <div class="build-item${i === 0 ? ' build-item--spike' : ''}">
        <div class="build-item-n">${esc(n)}${i === 0 ? '<span class="build-item-tag">装备质变点</span>' : ''}</div>
        <div class="build-item-d">${esc(desc)}</div>
      </div>`;
    }).join('');
    const counters = r.counterItems.map(c => `
      <div class="counter-card${c.k === r.pickCounter ? ' is-pick' : ''}">
        <div class="counter-k"><span>${esc(c.label)}</span>${c.k === r.pickCounter ? '<span class="counter-pick">本局优先</span>' : ''}</div>
        <div class="counter-n">${esc(c.n)}</div>
        <div class="counter-d">${esc(c.d)}</div>
      </div>`).join('');

    const tbCards = r.textbook.map(t => `
      <article class="tb-card reveal">
        <div class="tb-icon">${t.icon || '◈'}</div>
        <div><div class="tb-title">${esc(t.t)}</div><div class="tb-text">${esc(t.d)}</div></div>
      </article>`).join('');

    const watchList = r.watch.map(w => `<li class="tip-item">${esc(w)}</li>`).join('');
    const foeTips = r.theirTips.length
      ? `<div class="panel panel--foe reveal"><div class="panel-title">⚠ 对手的赢面 · 他可能会这样打你</div><ul class="tips-list">${r.theirTips.map(t => `<li class="tip-item">${esc(t)}</li>`).join('')}</ul></div>`
      : `<div class="panel reveal"><div class="panel-title">对位数据速览</div><ul class="tips-list">
          <li class="tip-item">${esc(A.name)}（${aCls.name}）：${esc(aCls.strength)}；短板：${esc(aCls.weakness)}</li>
          <li class="tip-item">${esc(B.name)}（${bCls.name}）：${esc(bCls.strength)}；短板：${esc(bCls.weakness)}</li>
          <li class="tip-item">${r.overall >= 0.45 ? `${esc(A.name)} 争取在 15 分钟前把对线优势换成镀层、小龙和先锋。` : (r.overall > -0.45 ? '前 6 级稳住血量，6 级后配合打野打第一波人数差；谁先动谁拿主动权。' : `${esc(A.name)} 以吃经验保发育为主，围绕 6 级、11 级节点呼叫打野反打。`)}</li>
        </ul></div>`;

    /* 分路切换 + 分路信息 */
    const laneSwitch = `<div class="report-lane-switch">` + r.laneOptions.map(l => `<button type="button" class="lane-chip${l === r.lane ? ' active' : ''}" data-report-lane="${l}">${esc(laneChipLabel(l))}</button>`).join('') + `</div>`;

    /* 双人路未选齐搭档时不再阻塞整份报告：顶部展示可选补齐条，下方照常渲染 01–04 基础报告 */
    let duoUpgradeBanner = '';
    if (isDuoLane(r.lane) && !(state.meSup && state.foeSup)) {
      const pickBox = (c, slotKey, addText, isFoeSide) => c
        ? `<span class="duo-pick is-picked${isFoeSide ? ' is-foe' : ''}"><img src="${iconUrl(c.id)}" alt="${esc(c.name)}" loading="lazy" ${imgErrAttr}><b>${esc(c.name)}</b><em>${esc(roleZh(c))}</em></span>`
        : `<button class="duo-pick duo-pick--add" type="button" data-open-partner="${slotKey}">${esc(addText)}</button>`;
      const meSupRole = partnerLaneFor(state.me) === 'support' ? '辅助' : '射手';
      const foeSupRole = partnerLaneFor(state.foe) === 'support' ? '辅助' : '射手';
      duoUpgradeBanner = `
        <section class="duo-prompt duo-prompt--compact">
          <div class="sec-bar"><span class="step-tag">2v2</span><div><b>可选：补齐双方搭档，升级为 2v2 双人组报告</b><span>下方已为你先生成 ${esc(A.name)} vs ${esc(B.name)} 的基础对位、符文与出装；补齐双方${meSupRole}后将解锁 2v2 组合胜率与联动打法。</span></div></div>
          <div class="duo-prompt-slots">
            <div class="duo-prompt-side duo-prompt-side--me">
              <span class="duo-prompt-k">我方组合</span>
              <div class="duo-prompt-picks">
                <span class="duo-pick is-picked"><img src="${iconUrl(state.me.id)}" alt="${esc(state.me.name)}" loading="lazy" ${imgErrAttr}><b>${esc(state.me.name)}</b><em>${esc(roleZh(state.me))}</em></span>
                <span class="duo-prompt-plus">+</span>
                ${pickBox(state.meSup, 'meSup', `＋ 补选我方${meSupRole}`, false)}
              </div>
            </div>
            <span class="duo-prompt-vs">VS</span>
            <div class="duo-prompt-side duo-prompt-side--foe">
              <span class="duo-prompt-k">对手组合</span>
              <div class="duo-prompt-picks">
                <span class="duo-pick is-picked is-foe"><img src="${iconUrl(state.foe.id)}" alt="${esc(state.foe.name)}" loading="lazy" ${imgErrAttr}><b>${esc(state.foe.name)}</b><em>${esc(roleZh(state.foe))}</em></span>
                <span class="duo-prompt-plus">+</span>
                ${pickBox(state.foeSup, 'foeSup', `＋ 补选对手${foeSupRole}`, true)}
              </div>
            </div>
          </div>
        </section>`;
    }

    const laneBanner = `
      <div class="lane-banner reveal">
        <div class="lane-banner-icon">${r.laneInfo.icon || '◈'}</div>
        <div class="lane-banner-main">
          <div class="lane-banner-title">${esc(r.laneInfo.name)} · ${esc(r.laneFormat)} <small>${esc(r.laneInfo.tag || '')}</small></div>
          <p>${esc(r.laneInfo.desc || '')}</p>
          ${r.lane === 'jungle'
            ? `<p class="lane-banner-kite"><b>野区对位要点：</b>${esc(r.jungle ? r.jungle.earlyTip : '')}</p>`
            : `<p class="lane-banner-kite"><b>${r.lane === 'mid' ? '线权与拉扯：' : '射程与拉扯：'}</b>${esc(r.rangeText)}</p>`}
        </div>
        <div class="lane-banner-keys">${(r.laneInfo.keys || []).map(k => `<span class="pill pill--gold">${esc(k)}</span>`).join('')}</div>
      </div>`;

    const partnerName = id => (E.champMap[id] || {}).name || id;
    const partnerHtml = p => `<li class="partner-item"><img src="${iconUrl(p.id)}" alt="${esc(partnerName(p.id))}" loading="lazy" onerror="this.style.display='none'"><div><b>${esc(partnerName(p.id))}</b><span>${esc(p.why)}</span></div></li>`;

    let laneExtra = '';
    if (r.jungle) {
      const jc = (side, isFoe) => {
        const c = isFoe ? B : A, j = isFoe ? r.jungle.B : r.jungle.A;
        return `<div class="jgl-card${isFoe ? ' jgl-card--foe' : ''} reveal">
          <div class="jgl-head"><img src="${loadingUrl(c.id)}" alt="${esc(c.name)}" ${fallbackAttr(c.id)}><div><div class="jgl-tag">${isFoe ? '对手打野' : '你的打野'} · 开局 ${esc(j.start)}</div><div class="jgl-name">${esc(c.name)} <small>${esc(c.title)}</small></div></div></div>
          <div class="prow"><span class="prow-label">清野路线</span><span class="prow-val">${esc(j.clear)}</span></div>
          <div class="prow"><span class="prow-label">抓人节奏</span><span class="prow-val">${esc(j.游走抓人)}</span></div>
          <div class="prow"><span class="prow-label">英雄要点</span><span class="prow-val">${esc(j.note)}</span></div>
          <div class="prow"><span class="prow-label">质变等级</span><span class="prow-val">${(c.sp || []).map(s => 'L' + s.lv + ' ' + s.t).join('、')}</span></div>
        </div>`;
      };
      laneExtra = `
        <h3 class="sec-title reveal">野区对位与节奏 <small>开局路线 · 3 级抓人窗口 · 河蟹 3:30 / 小龙 5:00 / 先锋 · 反野与防反野</small></h3>
        <div class="jgl-grid">${jc('me', false)}${jc('foe', true)}</div>
        <div class="duo-rule reveal"><b>野区 1v1 与节奏判断：</b>${esc(r.jungle.earlyTip)}</div>`;
    } else if (r.duo) {
      const dc = (side, isFoe) => {
        const c = isFoe ? B : A, d = isFoe ? r.duo.B : r.duo.A;
        return `<div class="duo-card${isFoe ? ' duo-card--foe' : ''} reveal">
          <div class="duo-head"><img src="${loadingUrl(c.id)}" alt="${esc(c.name)}" ${fallbackAttr(c.id)}><div><div class="duo-tag">${isFoe ? '对手' : '你方'} · ${esc(d.role)} · ${esc(d.typeName)}</div><div class="duo-name">${esc(c.name)} <small>射程 ${c.range}</small></div></div></div>
          <p class="duo-desc">${esc(d.typeDesc || '')}</p>
          <div class="duo-partners-title">${d.role === '辅助' ? '最佳 下路射手 搭档' : '最佳辅助搭档'}（理想组合）</div>
          <ul class="partner-list">${d.partners.map(partnerHtml).join('')}</ul>
        </div>`;
      };
      const rules5 = [
        '抢 2 级：和辅助一起 A 第一波兵，谁先到 2 级谁先多两个技能——这是下路全场最早的击杀窗口，抢到就压，抢不到就退塔前。',
        '换血公式：辅助先手控住 / 消耗到对手 下路射手 → 下路射手 立刻跟伤害 + 引燃；下路射手 永远站在辅助身后一个身位，别越过辅助贪点。',
        '兵线三选一：想压就推线吃镀层；想稳就把线控在己方塔前；小龙刷新前 30 秒务必把兵线推出去再回城落位。',
        '防 3 级抓下：对面打野红开约 3:00-3:30 可能抓下，河道草和三角草必须有眼；没视野不压线过河道，血少直接回家。',
        '组合克制：硬开克消耗软辅，法辅消耗克短手硬开，软辅保护克刺客突进——先看清对面辅助类型，再决定是压在塔前还是缩在塔后。'
      ];
      laneExtra = `
        <h3 class="sec-title reveal">双人路组合与 2v2 打法 <small>${esc(r.laneInfo.name)}是双人路：下路射手 + 辅助 · 抢 2 级 · 组合搭配 · 克制关系</small></h3>
        <div class="duo-grid">${dc('me', false)}${dc('foe', true)}</div>
        ${r.duo.rule ? `<div class="duo-rule reveal"><b>组合克制（${esc(r.duo.rule.title)}）：</b>${esc(r.duo.rule.text)}</div>` : ''}
        <div class="panel reveal" style="margin-top:12px"><div class="panel-title">下路双人路 · 2v2 必须写进肌肉记忆的 5 件事</div><ul class="tips-list">${rules5.map(x => `<li class="tip-item">${esc(x)}</li>`).join('')}</ul></div>`;
    }

    const patchRow = (c, p, isFoe) => {
      if (!p || !p.changes || !p.changes.length) return '';
      const ch = p.changes[0];
      const t = ch.textZh || ch.text || '';
      return `<span class="patch-note patch-note--info">${isFoe ? '对手' : '你'} · ${esc(c.name)} 本版本有改动（${esc(ch.abilityZh || '技能调整')}）：${esc(t.slice(0, 46))}${t.length > 46 ? '…' : ''}</span>`;
    };

    const profileHtml = (c, cls, isFoe) => {
      const lanes = c.lanes.map(l => `<span class="pill pill--muted">${K.lanes[l]}</span>`).join('');
      const spikes = (E.laneSpikes ? E.laneSpikes(c, r.lane) : (c.sp || [])).map(s => `<span class="chip${isFoe ? ' chip--foe' : ''}">L${s.lv} ${esc(s.t)}</span>`).join('');
      const lvNow = isFoe ? r.levels.map((x, i) => `<div class="prow"><span class="prow-label">${x.short}</span><span class="prow-val">强度 ${x.bPow} · ${esc(x.bSpike ? x.bSpike.t : (x.winner === 'foe' ? `${B.name}占优` : (x.winner === 'me' ? `${A.name}占优` : '双方接近')))}</span></div>`).join('')
        : r.levels.map(x => `<div class="prow"><span class="prow-label">${x.short}</span><span class="prow-val">强度 ${x.aPow} · ${esc(x.aSpike ? x.aSpike.t : (x.winner === 'me' ? `${A.name}占优` : (x.winner === 'foe' ? `${B.name}占优` : '双方接近')))}</span></div>`).join('');
      return `
        <div class="profile${isFoe ? ' profile--foe' : ''} reveal">
          <div class="profile-head">
            <img class="profile-art" src="${loadingUrl(c.id)}" alt="${esc(c.name)}" loading="lazy" ${fallbackAttr(c.id)}>
            <div>
              <div class="profile-name">${esc(c.name)}</div>
              <div class="profile-sub">${esc(c.title)}</div>
              <div class="profile-pills"><span class="pill">${cls.name}</span>${lanes}<span class="pill pill--muted">${DMG_TEXT[c.dmg] || ''}伤害</span></div>
            </div>
          </div>
          <div class="profile-rows">
            <div class="prow"><span class="prow-label">质变点</span><span class="prow-val">${spikes}</span></div>
            <div class="prow"><span class="prow-label">装备质变</span><span class="prow-val">${esc((isFoe ? foeItem : myItem).n)}：${esc((isFoe ? foeItem : myItem).d)}</span></div>
            ${lvNow}
            <div class="prow"><span class="prow-label">召唤师技能（${esc(r.laneName)}）</span><span class="prow-val">${esc(isFoe ? foeSum : mySum)}</span></div>
            <div class="prow"><span class="prow-label">核心连招</span><span class="prow-val">${esc(c.combo)}</span></div>
          </div>
        </div>`;
    };

    const sourcePill = r.curated
      ? `<span class="pill pill--curated" title="由人工逐级校准的对位笔记与打法细节">✦ 人工精校对位${r.hasNotes ? ' + 分级教科书' : ''}</span>`
      : `<span class="pill pill--algo" title="由逐级强度曲线与 OP.GG 同分路实时数据自动推演">⚙ 算法 + OP.GG 推演</span>`;

    /* ---------- 开局 1 分钟速览（红黄绿灯决策 + 开战/禁手条件 + 强度曲线图 + 单一事实来源） ---------- */
    const lvOf = lv => r.levels.find(x => x.lv === lv);
    const strongLv = r.levels.filter(x => x.winner === 'me');
    const foeLv = r.levels.filter(x => x.winner === 'foe');
    const rangeGap = A.range - B.range;
    const rA = A.range > 300, rB = B.range > 300;
    const rangeShort = (rA && rB && Math.abs(rangeGap) >= 25)
      ? `（${rangeGap > 0 ? A.name : B.name} 远 ${Math.abs(rangeGap)} 码：${rangeGap > 0 ? '卡在 ' + (B.range + 15) + '-' + A.range + ' 码补刀偷点，对手往前一步你退一步再回头点' : '别站进对手 ' + B.range + ' 码射程里补刀，等其技能或补刀僵直再上前'}）`
      : (rA && !rB ? `（你远程 ${A.range} 码打他近战 ${B.range} 码：站兵线侧后在他补刀抬手时偷点，留位移/减速防他突进贴脸）` : (!rA && rB ? `（对手远程 ${B.range} 码、你近战 ${A.range} 码：贴兵线两侧走，等他交完消耗技能再贴脸打一套）` : `（双方近战：抢先手打一套技能就后撤，别原地持续普攻交换）`));
    const mainWarn = (r.watch[0] || '') + (r.curated && r.curated.mine && r.curated.mine[0] ? ' ' + r.curated.mine[0] : '');
    const isJg = r.lane === 'jungle';
    const quickItems = [];
    const l1Win = lvOf(1) && lvOf(1).winner, l2Win = lvOf(2) && lvOf(2).winner;
    if (r.jungle) {
      quickItems.push({ k: '开局', t: `${A.name} ${r.jungle.A.start}：${r.jungle.A.clear}；${B.name} ${r.jungle.B.start}：${r.jungle.B.clear}。3:30 河蟹是第一节奏点。` });
    } else if (r.lane === 'mid') {
      quickItems.push({ k: '线权', t: rA ? '中路短线：远程优先边补刀边压血线，推完线再看河道蟹与边路支援，两侧草丛插真眼防绕后。' : '中路近战：前 2 级保血量吃经验，3 级技能齐全再抓对手技能空窗贴脸换血，清线后再动河道。' });
    } else {
      if (l1Win === 'foe' || l2Win === 'foe') {
        quickItems.push({ k: '兵线', t: '上路长线（前期避战）：前 3 级让兵线回推到己方塔前稳健补尾刀，3 级前河道/三角草插眼防越塔与抓上。' });
      } else if (l1Win === 'me' || l2Win === 'me') {
        quickItems.push({ k: '兵线', t: '上路长线（前期主动）：抢 2 级压一波血线后控回推线惩罚对手补刀，3 级前河道/三角草插眼防打野抓上。' });
      } else {
        quickItems.push({ k: '兵线', t: '上路长线（均势控线）：把兵线控在己方半场只补尾刀，等对手交关键技能再反打，3 级前做好河道视野。' });
      }
    }
    // 单一事实来源：命中人工精校时直接采用精校要点，绝不把矛盾的算法模板拼在前面
    const lvQuick = lv => {
      const row = lvOf(lv);
      if (!row) return '';
      return row.note ? `✦ 精校：${row.note}` : row.advice;
    };
    const first3Txt = (mA && mA.skill && mA.skill.first3) ? `（OP.GG 主流前三级加点：${mA.skill.first3}）` : '';
    quickItems.push(
      { k: '1 级', t: lvQuick(1) + (first3Txt ? ' ' + first3Txt : '') },
      { k: '2 级', t: lvQuick(2) },
      { k: '3 级', t: lvQuick(3) },
      { k: '6 级', t: lvQuick(6) },
      { k: '首件成装', t: `${myItem.og ? 'OP.GG 同分路' : '通用参考'}：你「${myItem.n}」——${myItem.d}；对手「${foeItem.n}」——${foeItem.d}` },
      { k: '最需注意', t: mainWarn || (r.textbook.find(x => /换血|野区遭遇/.test(x.t)) || {}).d || '' }
    );
    const lvChip = (x, isFoe) => `<span class="chip${isFoe ? ' chip--foe' : ''}" title="当前分路强度对比 ${x.aPow}:${x.bPow}">${x.short} ${esc(x.who.replace(A.name + ' ', '').replace(B.name + ' ', ''))} ${x.aPow}:${x.bPow}</span>`;
    const hasDirectSample = !!r.hasReliableOpgg;
    const oddsSourceTxt = hasDirectSample
      ? `OP.GG 铂金+ 真实直接对位胜率 ${pctTxt(r.directOpgg.win)}（样本 ${fmtGames(r.directOpgg.games)}）`
      : (r.directOpgg && r.directOpgg.games >= 30
        ? `OP.GG 铂金+ 直接样本 ${r.directOpgg.games} 场（小样本 ${pctTxt(r.directOpgg.win)}，未满 100 场仅作辅助参考）`
        : (r.directOpgg && r.directOpgg.games > 0
          ? `OP.GG 直接样本仅 ${r.directOpgg.games} 场（低于 30 场统计底线），以下为五档定性倾向，不展示胜率百分比`
          : 'OP.GG 暂无直接对位样本，以下为基于英雄机制的五档定性倾向，不展示胜率百分比'));

    // SVG 1–16 级双方强度走势折线图
    const buildCurveSvg = (levels, nameA, nameB) => {
      const W = 440, H = 132, padL = 32, padR = 16, padT = 16, padB = 26;
      const plotW = W - padL - padR, plotH = H - padT - padB;
      const xs = levels.map((_, i) => padL + (plotW * i) / Math.max(1, levels.length - 1));
      const yOf = v => padT + plotH * (1 - (Math.max(25, Math.min(100, v)) - 25) / 75);
      const ptsA = levels.map((x, i) => `${xs[i].toFixed(1)},${yOf(x.aPow).toFixed(1)}`).join(' ');
      const ptsB = levels.map((x, i) => `${xs[i].toFixed(1)},${yOf(x.bPow).toFixed(1)}`).join(' ');
      const grid = [40, 60, 80, 95].map(v => {
        const y = yOf(v).toFixed(1);
        return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="rgba(200,170,110,.12)" stroke-dasharray="3 3"/><text x="${padL - 5}" y="${Number(y) + 3}" text-anchor="end" fill="#7c8798" font-size="9.5">${v}</text>`;
      }).join('');
      const labels = levels.map((x, i) => `<text x="${xs[i].toFixed(1)}" y="${H - 7}" text-anchor="middle" fill="#a8b4c4" font-size="10.5" font-weight="600">${x.short}</text>`).join('');
      const dotsA = levels.map((x, i) => `<circle cx="${xs[i].toFixed(1)}" cy="${yOf(x.aPow).toFixed(1)}" r="${x.aSpike ? 4.5 : 3}" fill="#0ac8b9" stroke="#050b14" stroke-width="1.5"><title>${esc(nameA)} ${x.short}：${x.aPow}${x.aSpike ? ' ★ ' + esc(x.aSpike.t) : ''}</title></circle>`).join('');
      const dotsB = levels.map((x, i) => `<circle cx="${xs[i].toFixed(1)}" cy="${yOf(x.bPow).toFixed(1)}" r="${x.bSpike ? 4.5 : 3}" fill="#e2574c" stroke="#050b14" stroke-width="1.5"><title>${esc(nameB)} ${x.short}：${x.bPow}${x.bSpike ? ' ★ ' + esc(x.bSpike.t) : ''}</title></circle>`).join('');
      return `<div class="curve-box">
        <div class="curve-head"><b>1–16 级双方强度走势</b><span class="curve-legend"><i class="lg-me"></i>${esc(nameA)} <i class="lg-foe"></i>${esc(nameB)}</span></div>
        <svg class="curve-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(nameA)} 与 ${esc(nameB)} 逐级强度走势图">
          ${grid}
          <polyline fill="none" stroke="#e2574c" stroke-width="2" stroke-linejoin="round" points="${ptsB}"/>
          <polyline fill="none" stroke="#0ac8b9" stroke-width="2.4" stroke-linejoin="round" points="${ptsA}"/>
          ${dotsB}${dotsA}${labels}
        </svg>
      </div>`;
    };

    const lightsHtml = r.combat ? `<div class="combat-lights">${r.combat.lights.map(x => `
      <div class="light-card light-card--${x.light}">
        <div class="light-head"><span class="light-dot"></span><b>${esc(x.stage)}</b><em>${esc(x.badge)}</em></div>
        <p>${esc(x.tip)}</p>
      </div>`).join('')}</div>` : '';

    const winLoseHtml = r.combat ? `<div class="combat-rules">
      <div class="combat-rule combat-rule--win">
        <div class="combat-rule-title">✓ 开战窗口（满足再上）</div>
        <ul>${r.combat.winConds.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      </div>
      <div class="combat-rule combat-rule--lose">
        <div class="combat-rule-title">✕ 禁手红线（犯了必送）</div>
        <ul>${r.combat.loseConds.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      </div>
    </div>` : '';

    const activeStyle = state.playstyle === 'aggro' ? 'aggro' : 'safe';
    const playstyleHtml = r.combat ? `<div class="playstyle-box">
      <div class="playstyle-head">
        <b>分段打法视角</b>
        <div class="playstyle-tabs" role="tablist">
          <button type="button" class="ps-tab${activeStyle === 'safe' ? ' active' : ''}" data-playstyle="safe" role="tab" aria-selected="${activeStyle === 'safe'}">稳健保命版（青铜–铂金推荐）</button>
          <button type="button" class="ps-tab${activeStyle === 'aggro' ? ' active' : ''}" data-playstyle="aggro" role="tab" aria-selected="${activeStyle === 'aggro'}">极限压制版（进阶）</button>
        </div>
      </div>
      <ul class="playstyle-list">${r.combat.playstyles[activeStyle].map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    </div>` : '';

    const quickHtml = `
      <section class="quick reveal">
        <div class="sec-bar sec-bar--quick"><span class="step-tag">01</span><div><b>开局 1 分钟速览 · 能不能拼一眼看懂</b><span>红绿灯对拼信号 · 开战窗口与禁手红线 · 1–16 级强度走势 · 极速开局清单</span></div></div>
        ${lightsHtml}
        <div class="quick-top">
          <div class="quick-verdict quick-verdict--${r.verdict.k}">
            <div class="quick-kicker">${esc(r.laneName)} · ${esc(r.laneFormat)} · 综合判定（${esc(A.name)} 视角）</div>
            <div class="quick-title">${r.isMirror ? '镜像对局' : r.verdict.t}</div>
            <div class="quick-sub">${r.isMirror ? '双方英雄完全相同：纯拼对线细节、抢 2 级、技能命中率与打野节奏' : esc(r.verdict.sub)}</div>
            ${hasDirectSample ? `<div class="odds">
              <div class="odds-names"><span>${esc(A.name)}</span><span>${esc(B.name)}</span></div>
              <div class="odds-bar"><div class="odds-fill" data-w="${r.winRate}"></div><div class="odds-mid"></div></div>
              <div class="odds-nums"><span>${pctTxt(r.directOpgg.win)}（样本 ${r.directOpgg.games} 场）</span><span>${pctTxt(1 - r.directOpgg.win)}</span></div>
              <div class="odds-note">${esc(oddsSourceTxt)}</div>
            </div>` : `<div class="odds-qual">
              <span class="odds-qual-badge">对位倾向：${r.isMirror ? '镜像均势' : esc(r.verdict.t)}</span>
              <span class="odds-qual-note">${esc(oddsSourceTxt)}</span>
            </div>`}
            <p class="quick-summary">${esc(r.summary)}</p>
            ${r.dataNote ? `<div class="quick-datanote">${esc(r.dataNote)}</div>` : ''}
            ${buildCurveSvg(r.levels, A.name, B.name)}
          </div>
          <div class="quick-facts">
            <div class="quick-fact"><span>${isJg ? '你的强势节奏点' : '你的强势等级'}</span><div class="spike-chips">${strongLv.length ? strongLv.map(x => lvChip(x, false)).join('') : `<span class="chip chip--mute">${isJg ? '无前期节奏优势，靠刷野与反蹲' : '无 1v1 优势等级，靠节奏与团战'}</span>`}</div></div>
            <div class="quick-fact"><span>${isJg ? '对手强势节奏点' : '对手强势等级'}</span><div class="spike-chips">${foeLv.length ? foeLv.map(x => lvChip(x, true)).join('') : '<span class="chip chip--mute">对手没有明显强势等级</span>'}</div></div>
            <div class="quick-fact"><span>${isJg ? '节奏质变点' : '质变等级'}</span><div class="quick-fact-text">${esc(A.name)}：${(r.aSpikes || []).map(s => 'L' + s.lv + ' ' + s.t).join('、') || 'L6 大招'}　｜　${esc(B.name)}：${(r.bSpikes || []).map(s => 'L' + s.lv + ' ' + s.t).join('、') || 'L6 大招'}</div></div>
            ${isJg
              ? `<div class="quick-fact"><span>野区开局与单挑</span><div class="quick-fact-text">${esc(A.name)} 开局 ${esc(r.jungle.A.start)}（${esc(r.jungle.A.clear)}）　｜　${esc(B.name)} 开局 ${esc(r.jungle.B.start)}（${esc(r.jungle.B.clear)}）</div></div>`
              : `<div class="quick-fact"><span>${r.lane === 'mid' ? '线权与射程' : '射程对比'}</span><div class="quick-fact-text">${esc(A.name)} ${A.range} 码 vs ${esc(B.name)} ${B.range} 码${esc(rangeShort)}</div></div>`}
            <div class="quick-fact"><span>召唤师技能（${esc(r.laneName)}）</span><div class="quick-fact-text">你：${esc(mySum)}　｜　对手：${esc(foeSum)}</div></div>
            <div class="quick-fact"><span>装备质变点</span><div class="quick-fact-text">你出完「${esc(myItem.n)}」质变；对手出完「${esc(foeItem.n)}」质变，注意 ${esc(foeItem.n)} 成型的那一波别硬拼。</div></div>
            ${(r.patchA || r.patchB) ? `<div class="quick-fact"><span>版本改动</span><div class="spike-chips">${patchRow(A, r.patchA, false)}${patchRow(B, r.patchB, true)}</div></div>` : ''}
          </div>
        </div>
        ${winLoseHtml}
        ${playstyleHtml}
        <div class="quick-list">
          <div class="quick-list-title">开局 1 分钟速查 <small>按顺序看完即可开局：${esc(A.name)} 对 ${esc(B.name)} · ${esc(r.laneInfo.name)}${esc(r.laneFormat)}</small></div>
          ${quickItems.map((it, i) => `<div class="quick-item"><span class="quick-num">${i + 1}</span><span class="quick-k">${it.k}</span><span class="quick-v">${esc(it.t)}</span></div>`).join('')}
        </div>
      </section>`;

    /* ---------- 02 多源版本数据对比 ---------- */
    const M = getMeta();
    const metaLabel = M ? `${M.region} · ${M.tier} · ${UNIFIED_VER}${M.fetchedAt ? ` · 数据同步于 ${M.fetchedAt}（每 6 小时自动更新）` : ''}` : UNIFIED_VER;
    const ogCard = (c, m, isFoe) => {
      const cls = 'og-card' + (isFoe ? ' og-card--foe' : '');
      if (!m || m._src || m.win == null) return `<div class="${cls}">
        <div class="og-card-head"><img src="${iconUrl(c.id)}" alt="${esc(c.name)}" loading="lazy" ${imgErrAttr}><div><b>${esc(c.name)}</b><span>${esc(r.laneName)} · ${m && m._src ? esc(m._src) + ' 副分路补全' : (m ? 'OP.GG 铂金+ 详情构建已接入（总榜样本暂缺）' : 'OP.GG 暂无该分路大样本')}</span></div></div>
        <p class="og-nodata">${m && m._src ? `OP.GG 暂缺 ${esc(c.name)} 的${esc(r.laneName)}榜单排名，下方 03 配置已自动接入 ${esc(m._src)} 主流打法补全；也可直接前往多平台查看实时大数据：` : (m ? `OP.GG 铂金+ 总榜暂未列出 ${esc(c.name)} ${esc(r.laneName)}排名，但下方 03 符文/出装与 04 对位胜率已完整接入。更多细分数据可查：` : `OP.GG 在${esc(r.laneName)}位置暂无 ${esc(c.name)} 的足够样本；建议通过下方多平台实时查证：`)}</p>
        ${multiSourceLinks(c.id, r.lane)}</div>`;
      const pos = POS_ZH[m._pos] || '';
      const stat = (label, val) => `<div class="og-stat"><span class="og-stat-k">${label}</span><div class="og-bar"><i style="width:${Math.max(4, Math.min(100, (val || 0) * 100))}%"></i></div><b>${pctTxt(val)}</b></div>`;
      return `<div class="${cls}">
        <div class="og-card-head">
          <img src="${iconUrl(c.id)}" alt="${esc(c.name)}" loading="lazy" ${imgErrAttr}>
          <div><b>${esc(c.name)}</b><span>${esc(pos)} · 同位置第 <em>${m.rank || '—'}</em> 名</span></div>
          <span class="og-tier og-tier--${m.tier}">${TIER_LABEL[m.tier] || 'T?'}<small>${TIER_DESC[m.tier] || ''}</small></span>
        </div>
        <div class="og-stats">
          ${stat('胜率', m.win)}
          ${stat('登场率', m.pick)}
          ${stat('禁用率', m.ban)}
        </div>
        ${multiSourceLinks(c.id, r.lane)}
      </div>`;
    };
    const ogSection = `<section class="og-section reveal">
      <div class="sec-bar"><span class="step-tag">02</span><div><b>多源版本数据对比</b><span>${esc(metaLabel)} · 聚合 OP.GG 榜单与 LoLalytics / U.GG / Mobalytics 副分路实时查证</span></div><span class="og-badge">多源数据</span></div>
      <div class="og-duel">${ogCard(A, mA, false)}${ogCard(B, mB, true)}</div>
    </section>`;

    /* ---------- 03 本局配置：动态对位符文（含 3 小符文） / 召唤师技能 / 加点 / 局势三态出装 ---------- */
    const setupCard = (c, m, isFoe, roleTag, lane) => {
      const ln = lane || r.lane;
      const sideKey = isFoe ? 'foe' : 'me';
      const opp = isFoe ? A : B;
      const cls = 'setup-card ' + (isFoe ? 'setup-card--foe' : 'setup-card--me');
      const headSpan = m
        ? (m._src
          ? `${esc(POS_ZH[m._pos] || K.lanes[ln] || '')} · ${esc(m._src)} 综合配置`
          : `${esc(POS_ZH[m._pos] || '')} · ${TIER_LABEL[m.tier] || ''} · 胜率 ${pctTxt(m.win)}`)
        : `${esc(POS_ZH[META_POS[ln]] || K.lanes[ln] || '')} · 通用分路参考`;
      const headBase = `<div class="setup-card-head"><img src="${iconUrl(c.id)}" alt="${esc(c.name)}" loading="lazy"><div><b>${esc(c.name)}</b><span>${headSpan}</span></div><span class="setup-side-tag">${roleTag || (isFoe ? '对线英雄' : '我方英雄')}</span></div>`;

      const fallbackRune = (window.LOL_RUNES_FALLBACK && window.LOL_RUNES_FALLBACK.get(c, ln)) || null;
      const adaptPack = E.adaptRunesForMatchup ? E.adaptRunesForMatchup(c, opp, ln, m, fallbackRune) : null;
      const rMode = (state.runeMode && state.runeMode[sideKey]) === 'base' ? 'base' : 'adapt';
      const buildRunesBlock = () => {
        if (!adaptPack) return '';
        const showAdapted = rMode === 'adapt' && adaptPack.isAdapted;
        const runeData = showAdapted ? adaptPack.adapted : adaptPack.base;
        const chIds = new Set(showAdapted ? adaptPack.changedIds : []);
        const chShards = showAdapted ? adaptPack.changedShards : [];
        const ps = styleInfo(runeData.ps), ss = styleInfo(runeData.ss);
        const chips = (runeData.ids || []).map(rid => {
          const n = runeName(rid), ic = runeIconPath(rid);
          return n ? `<span class="rune-chip${chIds.has(String(rid)) ? ' is-adapted' : ''}">${ic ? `<img src="${ic}" alt="${esc(n)}" loading="lazy" ${imgErrAttr}>` : ''}${esc(n)}</span>` : '';
        }).join('');
        const subMeta = runeData._fallback
          ? '站内推荐模板（暂无 OP.GG 符文）'
          : ['OP.GG 铂金+', runeData.pick != null ? `登场 ${pctTxt(runeData.pick)}` : '', runeData.win != null ? `胜率 ${safeWinTxt(runeData.win, runeData.games)}` : ''].filter(Boolean).join(' · ');
        const toggleHtml = adaptPack.isAdapted ? `<div class="mini-tabs" role="tablist">
          <button type="button" class="mini-tab${rMode === 'adapt' ? ' active' : ''}" data-rune-mode="adapt" data-card-side="${sideKey}">针对${esc(opp.name)}</button>
          <button type="button" class="mini-tab${rMode === 'base' ? ' active' : ''}" data-rune-mode="base" data-card-side="${sideKey}">玩家主流</button>
        </div>` : '';
        const reasonLine = (showAdapted && adaptPack.reasons.length)
          ? `<div class="adapt-note">✦ 已针对 ${esc(opp.name)} 微调：${esc(adaptPack.reasons.join('；'))}</div>`
          : '';
        return `<div class="setup-sub">
          <div class="setup-subhead"><span>符文 <small>${subMeta}</small></span>${toggleHtml}</div>
          <div class="rune-line">
            ${ps ? `<span class="rune-style">${ps.i ? `<img src="${ddRuneIcon(ps.i)}" alt="" loading="lazy" ${imgErrAttr}>` : ''}${esc(ps.n)}</span>` : ''}
            ${ps && ss ? '<span class="rune-plus">＋</span>' : ''}
            ${ss ? `<span class="rune-style rune-style--sub">${ss.i ? `<img src="${ddRuneIcon(ss.i)}" alt="" loading="lazy" ${imgErrAttr}>` : ''}${esc(ss.n)}</span>` : ''}
          </div>
          <div class="rune-chips">${chips}</div>
          ${renderShardsHtml(runeData.shards, chShards)}
          ${reasonLine}
        </div>`;
      };

      const bMode = (state.buildMode && state.buildMode[sideKey]) || 'even';
      const sitBuilds = E.buildSituationalBuilds ? E.buildSituationalBuilds(c, opp, ln, m) : null;
      const itemChip = iid => { const n = itemName(iid); return `<span class="item-chip" title="${esc(n)}"><img src="${ddItemIcon(iid)}" alt="${esc(n)}" loading="lazy" ${imgErrAttr}><em>${esc(n)}</em></span>`; };
      const itemRow = (label, row, rate) => row && row.ids && row.ids.length ? `<div class="item-line"><span class="item-k">${label}</span><div class="item-icons">${row.ids.map(itemChip).join('')}</div>${rate ? `<span class="rate">${rate}</span>` : ''}</div>` : '';
      const buildSituationalHtml = () => {
        if (!sitBuilds) return '';
        const cur = sitBuilds[bMode] || sitBuilds.even;
        const tabs = `<div class="mini-tabs" role="tablist">
          ${[['even', '均势主流'], ['ahead', '顺风压制'], ['behind', '逆风抗压']].map(([k, lbl]) => `<button type="button" class="mini-tab${bMode === k ? ' active' : ''}" data-build-mode="${k}" data-card-side="${sideKey}">${lbl}</button>`).join('')}
        </div>`;
        const isEven = bMode === 'even';
        const coreIds = (cur.core && cur.core.ids) || [];
        const fourthIds = (cur.fourth || []).filter(iid => !coreIds.includes(iid));
        return `<div class="setup-sub">
          <div class="setup-subhead"><span>出装路线</span>${tabs}</div>
          <div class="sit-note">${esc(cur.note)}</div>
          ${itemRow('出门装', cur.starter, isEven && m && m.starter && m.starter.win != null ? `登场 ${pctTxt(m.starter.pick)} · 胜率 ${safeWinTxt(m.starter.win, m.starter.games)}` : '')}
          ${itemRow('鞋子', cur.boots, isEven && m && m.boots && m.boots.win != null ? `登场 ${pctTxt(m.boots.pick)} · 胜率 ${safeWinTxt(m.boots.win, m.boots.games)}` : '')}
          ${itemRow('核心三件套', cur.core, isEven && m && m.core && m.core[0] && m.core[0].win != null ? `登场 ${pctTxt(m.core[0].pick)} · 胜率 ${safeWinTxt(m.core[0].win, m.core[0].games)}` : '')}
          ${fourthIds.length ? `<div class="item-line"><span class="item-k">备选调整</span><div class="item-icons">${fourthIds.map(itemChip).join('')}</div></div>` : ''}
        </div>`;
      };

      if (!m) {
        const sum = laneSummonTxt(c, null, ln);
        const rc = laneRecallInfo(c, null, ln);
        const sumKeys = ln === 'jungle' ? ['SummonerFlash', 'SummonerSmite'] : (ln === 'bot' ? ['SummonerFlash', 'SummonerBarrier'] : (ln === 'support' ? ['SummonerFlash', 'SummonerDot'] : ['SummonerFlash', 'SummonerTeleport']));
        const fbSpells = `<div class="setup-sub"><div class="setup-subhead">召唤师技能 <small>分路常规参考</small></div>
          <div class="spell-line"><div class="spell-chips">${sumKeys.map(k => `<span class="spell-chip"><img src="${ddSpellIcon(k)}" alt="${esc(spellName(k))}" loading="lazy" ${imgErrAttr}><b>${esc(spellName(k))}</b></span>`).join('')}</div><span class="rate">${esc(sum)}</span></div></div>`;
        return `<div class="${cls}">${headBase}${buildRunesBlock()}${fbSpells}${buildSituationalHtml()}
          <div class="setup-line" style="margin-top:6px"><span class="setup-k">第一次回家</span><span class="setup-v">${esc(rc.n)}</span></div>
          ${multiSourceLinks(c.id, ln)}</div>`;
      }
      const runesHtml = buildRunesBlock();
      const spellsHtml = m.spells && m.spells.length ? `<div class="setup-sub"><div class="setup-subhead">召唤师技能</div>
        ${m.spells.map((sp, i) => `<div class="spell-line"><div class="spell-chips">${(sp.s || []).map(k => `<span class="spell-chip"><img src="${ddSpellIcon(k)}" alt="${esc(spellName(k))}" loading="lazy" onerror="this.style.display='none'"><b>${esc(spellName(k))}</b></span>`).join('')}</div><span class="rate">${i === 0 ? '主流' : '备选'} · 登场 ${pctTxt(sp.pick)}${sp.win != null ? ` · 胜率 ${pctTxt(sp.win)}` : ''}</span></div>`).join('')}
      </div>` : '';
      let skillHtml = '';
      if (m.skill) {
        const order = (m.skill.max || '').split(' > ');
        const seq = (m.skill.seq || '').split('');
        skillHtml = `<div class="setup-sub"><div class="setup-subhead">技能加点 <small>登场 ${pctTxt(m.skill.pick)}${m.skill.win != null ? ` · 胜率 ${pctTxt(m.skill.win)}` : ''}</small></div>
          <div class="skill-main">主升 <b>${esc(order[0] || '—')}</b>${order[1] ? `<i>›</i>次升 <b>${esc(order[1])}</b>` : ''}${order[2] ? `<i>›</i>最后 <b>${esc(order[2])}</b>` : ''}<span class="skill-first">前三级 <b>${esc(m.skill.first3 || '')}</b></span></div>
          <div class="skill-seq">${seq.map((x, i) => `<b class="sk sk-${x}${i < 3 ? ' is-first' : ''}" title="第 ${i + 1} 级">${x}</b>`).join('')}</div>
        </div>`;
      }
      return `<div class="${cls}">${headBase}${runesHtml}${spellsHtml}${skillHtml}${buildSituationalHtml()}${multiSourceLinks(c.id, ln)}</div>`;
    };
    const adjHtml = (r.adjustments && r.adjustments.length) ? `
      <div class="adj-box">
        <div class="adj-head"><b>✦ 本局针对性微调（打 ${esc(B.name)} 必看）</b><span>下方配置为全局主流方案；针对本局对手（${esc(B.name)} · ${DMG_TEXT[B.dmg]}伤害），优先按以下微调：</span></div>
        <div class="adj-grid">
          ${r.adjustments.map(x => `<div class="adj-card adj-card--${x.priority || 'mid'}"><span class="adj-tag">${esc(x.tag)}</span><b>${esc(x.title)}</b><p>${esc(x.why)}</p></div>`).join('')}
        </div>
      </div>` : '';
    const setupSection = `<section class="setup reveal">
      <div class="sec-bar"><span class="step-tag">03</span><div><b>本局配置 · 多源聚合 + 对位微调</b><span>结合 OP.GG 主流分路与 LoLalytics / U.GG / Mobalytics 副分路补全，先看针对微调再照抄</span></div><span class="og-badge">多源配置</span></div>
      ${adjHtml}
      <div class="setup-grid">${setupCard(A, mA, false, null, r.lane)}${setupCard(B, mB, true, null, r.lane)}</div>
      <p class="setup-note">说明：技能、召唤师技能、主符文与均势主流出装优先取自 OP.GG 铂金+ 真实玩家数据；「针对对手」符文与「顺风/逆风」出装基于对位伤害类型、控制与回复动态微调，并完整展示 3 个属性小符文。</p>
    </section>`;

    /* ---------- 04 四向 Counter 对位与换人建议（紧凑高密度排版） ---------- */
    const directA = r.directOpgg || null;
    const directHtml = directA
      ? (directA.games >= 100
        ? `<div class="og-direct ${directA.win >= 0.5 ? 'is-good' : 'is-bad'}"><b>直接对位统计</b><span>OP.GG 铂金+：${esc(A.name)} 对 ${esc(B.name)} 胜率 <strong>${pctTxt(directA.win)}</strong>（样本 ${fmtGames(directA.games)}）→ ${directA.win >= 0.5 ? `${esc(A.name)} 统计占优` : `${esc(B.name)} 统计占优，建议稳线配合打野`}</span></div>`
        : (directA.games >= 30
          ? `<div class="og-direct og-direct--none"><b>小样本参考</b><span>OP.GG 铂金+ 收录 ${directA.games} 场（${esc(A.name)} 胜率 <strong>${pctTxt(directA.win)}</strong>），未满 100 场仅供参考，请结合下方四向克制链。</span></div>`
          : `<div class="og-direct og-direct--none"><b>直接对位样本不足</b><span>OP.GG 当前仅收录 ${directA.games || '少量'} 场（低于 30 场统计底线），不展示百分比胜率，请参考 01 定性倾向与下方克制链。</span></div>`))
      : `<div class="og-direct og-direct--none"><b>直接对位统计</b><span>OP.GG 当前分路暂未收录这两位英雄的直接对位样本，可参考 01 速览定性倾向与下方双方克制链。</span></div>`;
    const counterCard = (badge, title, sub, list, mode, targetChamp, wantWeak) => {
      const hasReal = !!(list && list.length);
      const items = (hasReal ? list : fallbackCounters(targetChamp, r.lane, wantWeak)).slice(0, 5);
      const good = mode === 'beat-foe' || mode === 'good-me';
      const rateOwner = mode === 'foe-good' || mode === 'beat-foe' ? B.name : A.name;
      return `<div class="og-counter-card og-counter-card--${mode}">
        <div class="og-counter-head"><b><em class="ct-badge">${badge}</em>${title}</b><span>${hasReal ? sub : `${sub}（机制推演）`}</span></div>
        ${items.length ? items.map(x => {
          const ch = E.champMap[x.id];
          if (!ch) return '';
          const rateHtml = x._theory
            ? `<span class="og-counter-rate ${good ? 'is-good' : 'is-bad'}"><small>推演</small>${wantWeak ? '克制' : '占优'}</span>`
            : (x.games != null && x.games < 30
              ? `<span class="og-counter-rate is-mute"><small>${x.games}场</small>样本少</span>`
              : `<span class="og-counter-rate ${good ? 'is-good' : 'is-bad'}"><strong>${pctTxt(x.win)}</strong><small>${esc(rateOwner)}·${x.games != null ? (x.games < 100 ? `小样本${x.games}` : fmtGames(x.games).replace(' ', '')) : ''}</small></span>`);
          return `<div class="og-counter-item">
            <img src="${iconUrl(ch.id)}" alt="${esc(ch.name)}" loading="lazy" ${imgErrAttr}>
            <div class="og-counter-info"><b>${esc(ch.name)}</b><span>${esc(ch.title)}</span></div>
            ${rateHtml}
            ${mode === 'beat-foe' ? `<button class="og-use" type="button" data-use-counter="${ch.id}">换我打</button>` : ''}
          </div>`;
        }).join('') : '<p class="og-nodata">暂无推荐。</p>'}
        ${counterSourceLinks(targetChamp.id, r.lane)}
      </div>`;
    };
    const counterSection = `<section class="og-counters reveal">
      <div class="sec-bar"><span class="step-tag">04</span><div><b>四向 Counter 对位 · 克制关系与换人建议</b><span>OP.GG 铂金+ 全量对位（${esc(metaLabel)}），一眼分清谁克制对面、谁克制我们、我们与对面各好打谁</span></div><span class="og-badge">铂金+</span></div>
      ${directHtml}
      <div class="og-counter-grid">
        ${counterCard('① 谁 Counter 对面', `克制 ${esc(B.name)}`, `${esc(B.name)} 胜率越低越克制`, mB && mB.weak, 'beat-foe', B, true)}
        ${counterCard('② 谁 Counter 我们', `${esc(A.name)} 需避开`, `遇到建议稳线或换人`, mA && mA.weak, 'avoid-me', A, true)}
        ${counterCard('③ 我们 Counter 谁', `${esc(A.name)} 好打`, `${esc(A.name)} 对位占优`, mA && mA.strong, 'good-me', A, false)}
        ${counterCard('④ 对面 Counter 谁', `${esc(B.name)} 好打`, `${esc(B.name)} 对位占优`, mB && mB.strong, 'foe-good', B, false)}
      </div>
    </section>`;

    /* ---------- 深度教科书（折叠区） ---------- */
    const fold = (idx, title, sub, inner) => `
      <details class="fold reveal">
        <summary><span class="fold-idx">${idx}</span><span class="fold-t">${title}</span><span class="fold-sub">${sub}</span><span class="fold-arrow"></span></summary>
        <div class="fold-body">${inner}</div>
      </details>`;

    const verdictHtml = `
      <section class="verdict verdict--${r.verdict.k}">
        <div class="verdict-main">
          <div class="verdict-kicker">${esc(r.laneName)} · ${esc(r.laneFormat)} 综合判定 · 你的英雄视角</div>
          <div class="verdict-title">${r.verdict.t}</div>
          <div class="verdict-sub">${r.verdict.sub}</div>
          <p class="verdict-summary" style="margin-bottom:14px">${esc(r.summary)}</p>
          <div class="odds">
            <div class="odds-names"><span>${esc(A.name)}</span><span>${esc(B.name)}</span></div>
            <div class="odds-bar"><div class="odds-fill" data-w="${r.winRate}"></div><div class="odds-mid"></div></div>
            <div class="odds-nums"><span>${r.winRate}%</span><span>${100 - r.winRate}%</span></div>
            <div class="odds-note">* ${esc(oddsSourceTxt)}</div>
          </div>
          ${r.dataNote ? `<div class="quick-datanote">${esc(r.dataNote)}</div>` : ''}
        </div>
        <div class="verdict-side">
          <div class="spike-row">
            <div class="spike-group"><span class="spike-label">你的质变等级</span><div class="spike-chips">${(r.aSpikes || []).map(s => `<span class="chip">L${s.lv} ${esc(s.t)}</span>`).join('') || '<span class="chip">L6 之后</span>'}</div></div>
            <div class="spike-group"><span class="spike-label">对手质变等级</span><div class="spike-chips">${(r.bSpikes || []).map(s => `<span class="chip chip--foe">L${s.lv} ${esc(s.t)}</span>`).join('') || '<span class="chip chip--foe">L6 之后</span>'}</div></div>
            <div class="spike-group"><span class="spike-label">等级对比</span><div class="spike-chips">${r.levels.map(x => `<span class="chip ${x.winner === 'me' ? '' : (x.winner === 'foe' ? 'chip--foe' : 'chip--mute')}">${x.short} ${x.aPow}:${x.bPow}</span>`).join('')}</div></div>
            ${r.patchA || r.patchB ? `<div class="spike-group"><span class="spike-label">版本公告</span><div class="spike-chips">${patchRow(A, r.patchA, false)}${patchRow(B, r.patchB, true)}</div></div>` : ''}
          </div>
        </div>
      </section>`;

    const buildInner = `
      <div class="build-top">
        <div class="spike-card">
          <div class="spike-card-k">你的装备质变点 · 出完这件开始厉害</div>
          <div class="spike-card-n">${esc(myItem.n)}</div>
          <div class="spike-card-d">${esc(myItem.d)}</div>
        </div>
        <div class="spike-card spike-card--foe">
          <div class="spike-card-k">对手的装备质变点 · 他出完这件要小心</div>
          <div class="spike-card-n">${esc(foeItem.n)}</div>
          <div class="spike-card-d">${esc(foeItem.d)}<br><span style="color:var(--muted);font-size:12.5px">对手全套：召唤 ${esc(foeSum)} · 出门 ${esc(foeStart.n)} → ${esc(foeRecall.n)} → 核心 ${esc(foeCoreNames.join(' / '))}</span></div>
        </div>
      </div>
      ${r.itemNote ? `<div class="item-note"><b>对位装备笔记：</b>${esc(r.itemNote.text)}</div>` : ''}
      <div class="build-grid">
        <div class="build-col">
          <div class="build-col-title"><span>Ⅰ</span>${r.lane === 'jungle' ? '打野开局 & 第一次回家（不买多兰）' : '出门装 & 第一次回家小件'}</div>
          <div class="build-item"><div class="build-item-n">${esc(myStart.n)}</div><div class="build-item-d">${esc(myStart.d)}</div></div>
          <div class="build-item"><div class="build-item-n">${esc(myRecall.n)}</div><div class="build-item-d">${esc(myRecall.d)}</div></div>
          <div class="boots-line"><b>鞋子选择：</b>${esc(myBoots)}</div>
        </div>
        <div class="build-col">
          <div class="build-col-title"><span>★</span>成装顺序 ${mA ? '<small style="font-family:var(--font-sans);font-size:11.5px;color:var(--gold-3);font-weight:400">· OP.GG 当前分路</small>' : '<small style="font-family:var(--font-sans);font-size:11.5px;color:var(--gold-3);font-weight:400">· 通用参考</small>'}</div>
          ${coreChain}
        </div>
      </div>
      <div>
        <h4 style="font-family:var(--font-serif);font-size:17px;color:var(--gold-1);margin:22px 0 0;letter-spacing:.04em">针对装 · 按对面阵容换装 <small style="font-family:var(--font-sans);font-size:12px;font-weight:400;color:var(--gold-3);margin-left:8px">已按本局对手（${esc(B.name)} · ${DMG_TEXT[B.dmg]}伤害）标出优先项</small></h4>
        <div class="counter-grid">${counters}</div>
      </div>`;

    const tbInner = `
      <div class="tb-grid">${tbCards}</div>
      <div class="two-col">
        <div class="panel panel--foe">
          <div class="panel-title">⚠ ${r.lane === 'jungle' ? `野区对位必须警惕的 ${esc(B.name)}` : (r.lane === 'mid' ? `中路对线必须警惕的 ${esc(B.name)}` : `对线期必须警惕的 ${esc(B.name)}`)}</div>
          <ul class="tips-list">${watchList}</ul>
        </div>
        ${foeTips}
      </div>`;

    const tbSub = r.lane === 'jungle'
      ? `开局路线 · 反野与防反野 · 抓人窗口 · 控龙节奏 · 视野 · 惩戒 · ${esc(A.name)} 细节`
      : (r.lane === 'mid'
        ? `线权 · 清线游走 · 河道视野 · 召唤师技能 · 越塔与回城 · ${esc(A.name)} 细节`
        : (r.duo
          ? `八强搭档 · 组合克制 · 2v2 换血 · 视野 · 回城 · ${esc(A.name)} 细节`
          : `兵线 · 换血 · 防 3 级抓 · 视野 · 召唤师技能 · 越塔与单带 · ${esc(A.name)} 细节`));
    const folds = [
      fold('01', r.lane === 'jungle' ? `分路说明与野区对位 · ${esc(r.laneName)}${esc(r.laneFormat)}` : (r.lane === 'mid' ? `分路说明与线权拉扯 · ${esc(r.laneName)}${esc(r.laneFormat)}` : `分路说明与射程拉扯 · ${esc(r.laneName)}${esc(r.laneFormat)}`), r.lane === 'jungle' ? `打野怎么打：清野路线、3 级窗口、河蟹与控龙` : `这条路怎么打 + ${A.name} ${A.range} 码 vs ${B.name} ${B.range} 码`, laneBanner),
      fold('02', r.lane === 'jungle' ? '野区节奏与逐级强度' : (r.duo ? '逐级强弱对比 · 双人路 2v2' : (r.lane === 'mid' ? '中路线权逐级对比' : '上路逐级强弱对比')), `1 级 · 2 级 · 3 级 · 6 级 · 11 级 · 16 级 —— 谁强、强在哪、${r.lane === 'jungle' ? '几级抓人 / 入侵 / 控资源' : (r.duo ? '2 级怎么抢、双招怎么打' : '怎么打')}`, `<div class="lvl-list">${lvRows}</div>`),
      fold('03', '三阶段走势', r.lane === 'jungle' ? '前期野区 · 节奏期 · 决胜期' : (r.lane === 'mid' ? '对线期 · 游走期 · 团战期' : (r.duo ? '对线期 2v2 · 节奏期 · 决胜期' : '对线期 · 节奏期 · 单带期')), `<div class="phase-grid">${phaseCards}</div>`),
      laneExtra ? fold('04', r.jungle ? '野区对位与节奏' : '双人路组合与 2v2 打法', r.jungle ? '双方开局路线 · 3 级窗口 · 控龙节奏' : '最佳搭档 · 组合克制 · 2v2 五件事', laneExtra) : '',
      fold(laneExtra ? '05' : '04', '装备与小件选择', r.lane === 'jungle' ? '打野宠物（不买多兰）· 第一次回家 · 成装顺序 · 质变点 · 针对装' : '出门装 · 第一次回家小件 · 成装顺序 · 出完哪件开始强 · 针对装', buildInner),
      fold(laneExtra ? '06' : '05', r.lane === 'jungle' ? '打野参考' : (r.duo ? '双人路参考' : '对线细节'), tbSub, tbInner),
      fold(laneExtra ? '07' : '06', '英雄档案', '双方质变点 · 装备质变 · 分等级强度 · 连招', `<div class="profiles">${profileHtml(A, aCls, false)}${profileHtml(B, bCls, true)}</div>`)
    ].filter(Boolean).join('');

    /* ==================== 双人路 2v2 专属报告 ==================== */
    let duoHtml = '';
    if (isDuoLane(r.lane) && state.meSup && state.foeSup) {
      const myPair = assignPair(state.me, state.meSup, 'me', 'meSup');
      const foePair = assignPair(state.foe, state.foeSup, 'foe', 'foeSup');
      const A2 = myPair.adc, AS = myPair.sup, B2 = foePair.adc, BS = foePair.sup;
      const rAdc = E.analyze(A2.id, B2.id, 'bot');
      const rSup = E.analyze(AS.id, BS.id, 'support');
      const mA2 = metaFor(A2.id, 'bot'), mAS = metaFor(AS.id, 'support');
      const mB2 = metaFor(B2.id, 'bot'), mBS = metaFor(BS.id, 'support');
      const synMy = synergyBetween(A2.id, AS.id), synFoe = synergyBetween(B2.id, BS.id);
      const SUP_OVR = { Braum: 'enchanter', Taric: 'enchanter', TahmKench: 'enchanter', Morgana: 'enchanter', Rakan: 'engage', Pyke: 'engage', Bard: 'catcher', Senna: 'mage', Seraphine: 'enchanter', Karma: 'mage', Lux: 'mage', Swain: 'mage' };
      const supType2 = c => {
        if (SUP_OVR[c.id]) return SUP_OVR[c.id];
        if (c.cls === 'enchanter') return 'enchanter';
        if (c.cls === 'vanguard' || c.cls === 'catcher') return 'engage';
        return 'mage';
      };
      const DLR = (window.LOL_LANE && window.LOL_LANE.duoRules) || {};
      const LADC = (window.LOL_LANE && window.LOL_LANE.adc) || {};
      const stA = supType2(AS), stB = supType2(BS);
      const aAdcInfo = LADC[A2.id] || null, bAdcInfo = LADC[B2.id] || null;
      const typeA = aAdcInfo ? aAdcInfo.type : (K.classes[A2.cls].name + '下路');
      const typeB = bAdcInfo ? bAdcInfo.type : (K.classes[B2.cls].name + '下路');
      const supNameA = (DLR[stA] || {}).name || '辅助', supNameB = (DLR[stB] || {}).name || '辅助';
      const compA = { label: `${typeA} × ${supNameA}`, vsTxt: (((DLR[stA] || {}).vs || {})[stB]) || '', adcNote: aAdcInfo ? aAdcInfo.note : (A2.tip || ''), supTip: AS.tip || '' };
      const compB = { label: `${typeB} × ${supNameB}`, vsTxt: (((DLR[stB] || {}).vs || {})[stA]) || '', adcNote: bAdcInfo ? bAdcInfo.note : (B2.tip || ''), supTip: BS.tip || '' };

      const duoAdvice2 = (lv, winner) => {
        const winTxt = lv === 1
          ? `1 级抢先手：${AS.name} 站外侧草丛/兵线侧翼给压力，${A2.name} 卡射程补刀顺带消耗`
          : lv === 2 ? `抢 2 级一波：第二波兵第一只阵亡瞬间升 2，${AS.name} 立刻先手控人，${A2.name} 跟满伤害 + 引燃`
          : lv === 3 ? `3 级辅助双技能齐全是第一击杀点：${AS.name} 先手控住 → ${A2.name} 跟伤害，没击杀就退回兵线后`
          : lv === 6 ? `6 级双大招：${AS.name} 大招先手控住 ${B2.name}，${A2.name} 大招收割；留闪现躲 ${BS.name} 反手`
          : lv === 11 ? `11 级转线 / 小龙团：双人组先推线再落位控龙，别在下路单带被包`
          : `16 级决胜团：围绕 ${A2.name} 输出，${AS.name} 保排或开团，紧跟队伍`;
        const defTxt = lv === 1
          ? `1 级别被白嫖：站塔前等兵线过来，${BS.name} 往前压就后撤，让 ${A2.name} 只补最后一刀`
          : lv === 2 ? `2 级别被抢 2 级：若对手先到 2 级就退到塔前，${AS.name} 留保护/反手技能`
          : lv === 3 ? `3 级别硬接先手：${BS.name} 上来控人时先交护盾/闪现保 ${A2.name}，再反手打一套逼退`
          : lv === 6 ? `6 级别硬接双大招：${BS.name} 大招起手时 ${AS.name} 立刻反手或拉开，血线低于一半直接回城`
          : lv === 11 ? `11 级别在没视野的河道/野区接团，先保 ${A2.name} 别被切`
          : `16 级别单走：紧跟队伍，让 ${AS.name} 贴身保护 ${A2.name}`;
        if (winner === 'me') return `我方 L${lv} 更强：${winTxt}`;
        if (winner === 'foe') return `对手 L${lv} 更强：${defTxt}`;
        return `L${lv} 双方接近：谁先手谁占便宜——${winTxt}；被先手则 ${defTxt}`;
      };
      const duoLevels = rAdc.levels.map((x, i) => {
        const y = rSup.levels[i];
        const aPow = Math.round((x.aPow + y.aPow) / 2), bPow = Math.round((x.bPow + y.bPow) / 2);
        const diff = aPow - bPow;
        const winner = diff >= 4 ? 'me' : (diff <= -4 ? 'foe' : 'even');
        return { lv: x.lv, short: x.short, aPow, bPow, diff, winner, advice: duoAdvice2(x.lv, winner) };
      });
      const duoWin = (() => {
        let w = Math.round((rAdc.winRate + rSup.winRate) / 2);
        if (synMy) w += Math.round((synMy.win - 0.5) * 40);
        if (synFoe) w -= Math.round((synFoe.win - 0.5) * 40);
        return Math.max(22, Math.min(78, w));
      })();
      const verdict = duoWin >= 64 ? { k: 'great', t: '明显占优' }
        : duoWin >= 56 ? { k: 'slight', t: '略占上风' }
        : duoWin >= 45 ? { k: '', t: '五五开' }
        : duoWin >= 37 ? { k: 'slight-bad', t: '略处下风' }
        : { k: 'great-bad', t: '明显劣势' };
      const strongLv2 = duoLevels.filter(x => x.winner === 'me'), foeLv2 = duoLevels.filter(x => x.winner === 'foe');
      const rangeGap2 = A2.range - B2.range;
      const summary2 = `我方组合 ${A2.name}（${roleZh(A2)}）+ ${AS.name}（${roleZh(AS)}），${compA.label}；对手 ${B2.name} + ${BS.name}，${compB.label}。对位定性倾向：${verdict.t}${strongLv2.length ? `，强势等级 ${strongLv2.map(x => x.short).join(' / ')}` : ''}${foeLv2.length ? `，需避开对手强势等级 ${foeLv2.map(x => x.short).join(' / ')}` : ''}。${compA.vsTxt || ''}`;
      const duoTips = [
        `组合定位：我方「${compA.label}」（${A2.name} + ${AS.name}）对 对手「${compB.label}」（${B2.name} + ${BS.name}）。${compA.vsTxt || '按谁先手谁占优处理：先看双方辅助类型决定压线还是稳线。'}`,
        `1 级站位：射手 ${A2.name} 射程 ${A2.range} vs ${B2.name} ${B2.range}（${rangeGap2 > 0 ? `我方远 ${rangeGap2} 码，卡射程偷点` : (rangeGap2 < 0 ? `我方短 ${-rangeGap2} 码，别站进对手射程补刀` : '射程相同，拼补刀僵直')}）；辅助 ${AS.name}（射程 ${AS.range}）站射手侧前方一个身位——硬开/钩子型站外侧草丛，软辅/法辅站侧后。`,
        `抢 2 级：第二波兵第一只阵亡瞬间升 2 级——我方 L2 强度 ${duoLevels[1].aPow} vs 对手 ${duoLevels[1].bPow}，${duoLevels[1].winner === 'me' ? '主动抢 2 级先手打一波' : (duoLevels[1].winner === 'foe' ? '对手 2 级更强，前两波别硬推，留技能防先手' : '均势抢 2 级，谁先到 2 级谁先手')}。`,
        `3 级与 6 级窗口：3 级辅助双技能齐全是第一击杀点；6 级双大招——${duoLevels[3].winner === 'me' ? '我方 6 级更强，主动开大逼闪或击杀' : (duoLevels[3].winner === 'foe' ? '对手 6 级更强，留闪现与保护技能反手' : '6 级均势，等对手大招交空再反打')}。`,
        `兵线管理：想压就慢推（只补最后一刀）把兵线控在对手塔前吃镀层；被压就快速清线回推，别让兵线停在对手塔前被控线；小龙刷新前 30 秒先把线推出去再回城。`,
        `视野与防抓：2:30-3:30 对手打野到 3 级，河道草与三角草必须给眼；压线时辅助站外侧草丛开视野，对手辅助消失立刻后撤报点。`,
        `回城与装备：推完炮车线或击杀后立刻回城，${A2.name} 优先补出「${A2.item.n}」开始质变，${AS.name} 优先补控制/功能装与真眼；先掉一塔的一方转中吃线。`,
        `我方组合要点：${compA.adcNote} ${compA.supTip ? '辅助：' + compA.supTip : ''}`
      ];

      /* 02 OP.GG 2v2 双人组卡 */
      const duoOgCard = (pair, mAdc, mSup, isFoe) => {
        const cls = 'og-card duo-og-card' + (isFoe ? ' og-card--foe' : '');
        const heroRow = (c, m, role) => {
          if (!m) return `<div class="duo-og-hero"><img src="${iconUrl(c.id)}" alt="${esc(c.name)}" loading="lazy"><div class="duo-og-info"><b>${esc(c.name)} <small>${role} · 暂无 OP.GG 样本</small></b></div></div>`;
          const stat = (label, val) => `<div class="og-stat"><span class="og-stat-k">${label}</span><div class="og-bar"><i style="width:${Math.max(4, Math.min(100, (val || 0) * 100))}%"></i></div><b>${pctTxt(val)}</b></div>`;
          return `<div class="duo-og-hero">
            <img src="${iconUrl(c.id)}" alt="${esc(c.name)}" loading="lazy">
            <div class="duo-og-info">
              <b>${esc(c.name)} <small>${role} · 同位置第 ${m.rank || '—'} 名${m._fallback ? `（按${POS_ZH[m._pos] || ''}位数据）` : ''}</small></b>
              <div class="og-stats og-stats--mini">${stat('胜率', m.win)}${stat('登场率', m.pick)}${stat('禁用率', m.ban)}</div>
            </div>
            <span class="og-tier og-tier--${m.tier}">${TIER_LABEL[m.tier] || 'T?'}<small>${TIER_DESC[m.tier] || ''}</small></span>
          </div>`;
        };
        const avgWin = (mAdc && mSup) ? (mAdc.win + mSup.win) / 2 : (mAdc ? mAdc.win : (mSup ? mSup.win : null));
        const syn = synergyBetween(pair.adc.id, pair.sup.id);
        const bestList = (mAdc && mAdc.synergy && mAdc.synergy.with) || (mSup && mSup.synergy && mSup.synergy.with) || [];
        const bestHtml = bestList.slice(0, 4).map(x => {
          const ch = E.champMap[x.id];
          return ch ? `<span class="duo-best"><img src="${iconUrl(ch.id)}" alt="${esc(ch.name)}" loading="lazy"><b>${esc(ch.name)}</b><em>${pctTxt(x.win)}</em></span>` : '';
        }).join('');
        return `<div class="${cls}">
          <div class="duo-og-head"><span class="duo-og-side">${isFoe ? '对手组合' : '我方组合'}</span><b>${esc(pair.adc.name)} + ${esc(pair.sup.name)}</b><span class="duo-og-type">${esc(isFoe ? compB.label : compA.label)}</span></div>
          <div class="duo-og-heroes">${heroRow(pair.adc, mAdc, '射手')}${heroRow(pair.sup, mSup, '辅助')}</div>
          <div class="duo-og-syn ${syn ? (syn.win >= 0.5 ? 'is-good' : 'is-bad') : ''}">
            <div><span>OP.GG 双人组胜率</span><b>${syn ? pctTxt(syn.win) : '暂无精确组合样本'}</b><small>${syn ? `样本 ${syn.games || '—'} 场 · 组合登场占比 ${pctTxt(syn.share)}` : '该组合未进入当前分路前 10 热门双人组'}</small></div>
            <div><span>双人平均胜率</span><b>${pctTxt(avgWin)}</b><small>射手与辅助同位置胜率平均</small></div>
          </div>
          ${bestHtml ? `<div class="duo-best-row"><span>OP.GG 热门搭配：</span>${bestHtml}</div>` : ''}
        </div>`;
      };

      const metaLabel2 = M ? `${M.region} · ${M.tier} · ${UNIFIED_VER}` : UNIFIED_VER;
      const a2Item = laneSpikeItem(A2, mA2, 'bot'), b2Item = laneSpikeItem(B2, mB2, 'bot');
      const duoQuickHtml = `
        <section class="quick reveal">
          <div class="sec-bar sec-bar--quick"><span class="step-tag">01</span><div><b>开局 1 分钟速览 · 双人路 2v2</b><span>对局加载时先看这里：哪边组合强、几级能打、怎么打、带什么</span></div></div>
          <div class="quick-top">
            <div class="quick-verdict quick-verdict--${verdict.k}">
              <div class="quick-kicker">双人路 2v2 · ${esc(r.laneInfo.name)} · 我方组合视角</div>
              <div class="quick-title">${verdict.t}</div>
              <div class="quick-sub">${esc(A2.name)} + ${esc(AS.name)}　vs　${esc(B2.name)} + ${esc(BS.name)}</div>
              <div class="odds-qual">
                <span class="odds-qual-badge">2v2 组合倾向：${esc(verdict.t)}</span>
                <span class="odds-qual-note">我方组合统计：${synMy ? safeWinTxt(synMy.win, synMy.games) : '暂无组合统计'} ｜ 对手组合统计：${synFoe ? safeWinTxt(synFoe.win, synFoe.games) : '暂无组合统计'}</span>
              </div>
              <p class="quick-summary">${esc(summary2)}</p>
              ${buildCurveSvg(duoLevels, A2.name + '+' + AS.name, B2.name + '+' + BS.name)}
            </div>
            <div class="quick-facts">
              <div class="quick-fact"><span>我方强势等级</span><div class="spike-chips">${strongLv2.length ? strongLv2.map(x => `<span class="chip">${x.short} 我方占优 ${x.aPow}:${x.bPow}</span>`).join('') : '<span class="chip chip--mute">无明显优势等级，靠先手与配合</span>'}</div></div>
              <div class="quick-fact"><span>对手强势等级</span><div class="spike-chips">${foeLv2.length ? foeLv2.map(x => `<span class="chip chip--foe">${x.short} 对手占优 ${x.aPow}:${x.bPow}</span>`).join('') : '<span class="chip chip--mute">对手没有明显强势等级</span>'}</div></div>
              <div class="quick-fact"><span>组合类型</span><div class="quick-fact-text">我方「${esc(compA.label)}」　｜　对手「${esc(compB.label)}」</div></div>
              <div class="quick-fact"><span>射手射程</span><div class="quick-fact-text">${esc(A2.name)} ${A2.range} 码 vs ${esc(B2.name)} ${B2.range} 码${rangeGap2 > 0 ? `（我方远 ${rangeGap2} 码）` : (rangeGap2 < 0 ? `（我方短 ${-rangeGap2} 码）` : '（射程相同）')} · 辅助：${esc(AS.name)} ${AS.range} vs ${esc(BS.name)} ${BS.range}</div></div>
              <div class="quick-fact"><span>OP.GG 组合</span><div class="quick-fact-text">我方：${synMy ? `组合胜率 <b>${pctTxt(synMy.win)}</b>（${synMy.games || '—'} 场）` : '暂无精确组合样本'}　｜　对手：${synFoe ? `组合胜率 <b>${pctTxt(synFoe.win)}</b>（${synFoe.games || '—'} 场）` : '暂无精确组合样本'}</div></div>
              <div class="quick-fact"><span>装备质变点</span><div class="quick-fact-text">我方 ${esc(A2.name)} 出完「${esc(a2Item.n)}」质变；对手 ${esc(B2.name)} 出完「${esc(b2Item.n)}」质变，那波别硬拼。</div></div>
            </div>
          </div>
          <div class="quick-list">
            <div class="quick-list-title">开局 1 分钟速查 <small>按顺序看完即可开局：${esc(A2.name)} + ${esc(AS.name)} 对 ${esc(B2.name)} + ${esc(BS.name)} · 下路 2v2</small></div>
            ${[
              { k: '1 级', t: duoLevels[0].advice },
              { k: '2 级', t: duoLevels[1].advice },
              { k: '3 级', t: duoLevels[2].advice },
              { k: '6 级', t: duoLevels[3].advice },
              { k: '首件成装', t: `我方 ${A2.name} 质变成装「${a2Item.n}」——${a2Item.d}；对手 ${B2.name} 先出「${b2Item.n}」——${b2Item.d}` },
              { k: '最需注意', t: `${rAdc.watch[0] || ''} ${rSup.watch[0] || ''}`.trim() }
            ].map((it, i) => `<div class="quick-item"><span class="quick-num">${i + 1}</span><span class="quick-k">${it.k}</span><span class="quick-v">${esc(it.t)}</span></div>`).join('')}
          </div>
        </section>`;

      const duoOgSection = `<section class="og-section reveal">
        <div class="sec-bar"><span class="step-tag">02</span><div><b>OP.GG 2v2 双人组数据对比</b><span>${esc(metaLabel2)} · 我方射手 + 辅助 vs 对手射手 + 辅助：梯度、胜率、登场率、禁用率与双人组胜率</span></div><span class="og-badge">OP.GG</span></div>
        <div class="og-duel">${duoOgCard(myPair, mA2, mAS, false)}${duoOgCard(foePair, mB2, mBS, true)}</div>
      </section>`;

      const duoSetupSection = `<section class="setup reveal">
        <div class="sec-bar"><span class="step-tag">03</span><div><b>本局 2v2 配置 · 四人照抄</b><span>我方射手 + 我方辅助 与 对手射手 + 对手辅助 的符文、召唤师技能、加点与出装</span></div><span class="og-badge">OP.GG</span></div>
        <div class="setup-grid setup-grid--duo">
          <div class="duo-setup-col">
            <div class="duo-setup-col-head"><b>我方组合</b><span>${esc(A2.name)}（射手）+ ${esc(AS.name)}（辅助）</span></div>
            ${setupCard(A2, mA2, false, `我方射手 · ${A2.name}`, 'bot')}
            ${setupCard(AS, mAS, false, `我方辅助 · ${AS.name}`, 'support')}
          </div>
          <div class="duo-setup-col">
            <div class="duo-setup-col-head is-foe"><b>对手组合</b><span>${esc(B2.name)}（射手）+ ${esc(BS.name)}（辅助）</span></div>
            ${setupCard(B2, mB2, true, `对手射手 · ${B2.name}`, 'bot')}
            ${setupCard(BS, mBS, true, `对手辅助 · ${BS.name}`, 'support')}
          </div>
        </div>
        <p class="setup-note">说明：符文、技能加点与装备为 OP.GG 当前版本对应位置使用率最高的主流方案；对手辅助的符文决定其先手距离与保护能力，需在加载阶段看清。</p>
      </section>`;

      /* 04 Counter 2v2 */
      const directBetween = (m1, m2, id1, id2) => {
        if (m1 && m1.mu && m1.mu[id2]) return { win: m1.mu[id2][0], games: m1.mu[id2][1] || 0 };
        if (m2 && m2.mu && m2.mu[id1]) return { win: Number((1 - m2.mu[id1][0]).toFixed(4)), games: m2.mu[id1][1] || 0 };
        const find = (m, id, invert) => {
          if (!m) return null;
          const w = (m.weak || []).find(x => x.id === id);
          if (w) return { win: invert ? 1 - w.win : w.win, games: w.games };
          const s = (m.strong || []).find(x => x.id === id);
          if (s) return { win: invert ? 1 - s.win : s.win, games: s.games };
          return null;
        };
        return find(m1, id2, false) || find(m2, id1, true);
      };
      const dAdc = directBetween(mA2, mB2, A2.id, B2.id), dSup = directBetween(mAS, mBS, AS.id, BS.id);
      const directRow2 = (label, a, b, d) => `<div class="og-direct ${d && d.games >= 30 ? (d.win >= 0.5 ? 'is-good' : 'is-bad') : 'og-direct--none'}"><b>${label}</b><span>${d && d.games >= 30 ? `OP.GG 铂金+：${esc(a.name)} 对 ${esc(b.name)} 胜率 <strong>${pctTxt(d.win)}</strong>（${fmtGames(d.games)}${d.games < 100 ? '·小样本' : ''}）→ ${d.win >= 0.5 ? `${esc(a.name)} 占优` : `${esc(b.name)} 占优`}` : `OP.GG 当前样本不足，参考下方克制链。`}</span></div>`;
      const duoCounterCard = (title, sub, list, labelName, good, slot) => {
        const items = (list || []).slice(0, 5);
        const btnLabel = slot === 'sup' ? '换我辅助' : '换我射手';
        return `<div class="og-counter-card og-counter-card--${good ? 'beat-foe' : 'avoid-me'}">
          <div class="og-counter-head"><b>${title}</b><span>${sub}</span></div>
          ${items.length ? items.map(x => {
            const ch = E.champMap[x.id];
            if (!ch) return '';
            return `<div class="og-counter-item">
              <img src="${iconUrl(ch.id)}" alt="${esc(ch.name)}" loading="lazy" onerror="this.style.display='none'">
              <div class="og-counter-info"><b>${esc(ch.name)}</b><span>${esc(ch.title)}</span></div>
              <span class="og-counter-rate ${good ? 'is-good' : 'is-bad'}"><small>${esc(labelName)} 胜率</small>${pctTxt(x.win)}</span>
              ${slot ? `<button class="og-use" type="button" data-use-counter="${ch.id}" data-duo-slot="${slot}">${btnLabel}</button>` : ''}
            </div>`;
          }).join('') : '<p class="og-nodata">当前分路样本不足，暂无该方向的对位数据。</p>'}
        </div>`;
      };
      const partnerCard2 = (title, sub, list, btn) => {
        const items = (list || []).slice(0, 5);
        return `<div class="og-counter-card og-counter-card--synergy">
          <div class="og-counter-head"><b>${title}</b><span>${sub}</span></div>
          ${items.length ? items.map(x => {
            const ch = E.champMap[x.id];
            if (!ch) return '';
            return `<div class="og-counter-item">
              <img src="${iconUrl(ch.id)}" alt="${esc(ch.name)}" loading="lazy" onerror="this.style.display='none'">
              <div class="og-counter-info"><b>${esc(ch.name)}</b><span>${esc(ch.title)} · 样本 ${x.games || '—'} 场</span></div>
              <span class="og-counter-rate is-good"><small>组合胜率</small>${pctTxt(x.win)}</span>
              <button class="og-use" type="button" data-use-partner="${ch.id}">${btn}</button>
            </div>`;
          }).join('') : '<p class="og-nodata">OP.GG 当前样本不足，暂无热门组合数据。</p>'}
        </div>`;
      };
      const synAdcPartners = (mA2 && mA2.synergy && mA2.synergy.with) || [];
      const synSupPartners = (mAS && mAS.synergy && mAS.synergy.with) || [];
      const duoCounterSection = `<section class="og-counters reveal">
        <div class="sec-bar"><span class="step-tag">04</span><div><b>Counter 2v2 对位 · 多源克制链与换人建议</b><span>聚合 OP.GG 同分路对位统计与 LoLalytics / U.GG / Mobalytics 专页查证（${esc(metaLabel2)}）· 可直接更换我方射手或辅助</span></div><span class="og-badge">多源 Counter</span></div>
        ${directRow2('射手对位', A2, B2, dAdc)}
        ${directRow2('辅助对位', AS, BS, dSup)}
        <div class="og-counter-grid">
          ${duoCounterCard(`克制对手射手 ${esc(B2.name)} 的射手`, `${esc(B2.name)} 对位胜率越低越适合应对，点击即可换我射手`, mB2 && mB2.weak, B2.name, true, 'adc')}
          ${duoCounterCard(`克制对手辅助 ${esc(BS.name)} 的辅助`, `${esc(BS.name)} 对位胜率越低越适合应对，点击即可换我辅助`, mBS && mBS.weak, BS.name, true, 'sup')}
          ${duoCounterCard(`我方射手 ${esc(A2.name)} 需要避开的克星`, `遇到这些射手时 ${esc(A2.name)} 对位处于下风，需要辅助多保或换人`, mA2 && mA2.weak, A2.name, false, null)}
          ${duoCounterCard(`我方辅助 ${esc(AS.name)} 需要避开的克星`, `遇到这些辅助时 ${esc(AS.name)} 对位处于下风，注意站位与技能交换`, mAS && mAS.weak, AS.name, false, null)}
          ${partnerCard2(`与 ${esc(A2.name)} 最搭的辅助`, `OP.GG 双人组胜率最高的辅助搭档，点击「换我辅助」直接替换`, synAdcPartners, '换我辅助')}
          ${partnerCard2(`与 ${esc(AS.name)} 最搭的射手`, `OP.GG 双人组胜率最高的射手搭档，点击「换我射手」直接替换`, synSupPartners, '换我射手')}
        </div>
      </section>`;

      /* 深度折叠（2v2） */
      const duoFoldLevels = duoLevels.map(row => `
        <article class="lvl-item lvl-item--${row.winner}">
          <div class="lvl-head"><span class="lvl-badge">${row.short}</span><span class="lvl-who">${row.winner === 'me' ? '我方组合占优' : (row.winner === 'foe' ? '对手组合占优' : '双方接近')}</span></div>
          <div class="lvl-bars">
            <div class="lvl-bar lvl-bar--me"><span class="lvl-name">我方 ${esc(A2.name)}+${esc(AS.name)}</span><div class="lvl-track"><i data-w="${row.aPow}"></i></div><b>${row.aPow}</b></div>
            <div class="lvl-bar lvl-bar--foe"><span class="lvl-name">对手 ${esc(B2.name)}+${esc(BS.name)}</span><div class="lvl-track"><i data-w="${row.bPow}"></i></div><b>${row.bPow}</b></div>
          </div>
          <p class="lvl-advice">${esc(row.advice)}</p>
        </article>`).join('');
      const subTextbook2 = (rr, heroA, heroB) => `
        <div class="tb-grid">${rr.textbook.map(t => `<article class="tb-card"><div class="tb-icon">${t.icon || '◈'}</div><div><div class="tb-title">${esc(t.t)}</div><div class="tb-text">${esc(t.d)}</div></div></article>`).join('')}</div>
        <div class="panel" style="margin-top:12px"><div class="panel-title">⚠ 对线期必须警惕的 ${esc(heroB.name)}（${esc(heroA.name)} 视角）</div><ul class="tips-list">${rr.watch.map(w => `<li class="tip-item">${esc(w)}</li>`).join('')}</ul></div>`;
      const simpleHero2 = (c, tag, isFoe) => `
        <div class="profile${isFoe ? ' profile--foe' : ''}">
          <div class="profile-head"><img class="profile-art" src="${loadingUrl(c.id)}" alt="${esc(c.name)}" loading="lazy" ${fallbackAttr(c.id)}>
            <div><div class="profile-name">${esc(c.name)} <small>${esc(tag)}</small></div><div class="profile-sub">${esc(c.title)}</div>
            <div class="profile-pills"><span class="pill">${K.classes[c.cls].name}</span>${c.lanes.map(l => `<span class="pill pill--muted">${K.lanes[l]}</span>`).join('')}<span class="pill pill--muted">${DMG_TEXT[c.dmg] || ''}伤害</span></div></div></div>
          <div class="profile-rows">
            <div class="prow"><span class="prow-label">质变点</span><span class="prow-val">${(c.sp || []).map(s => `<span class="chip${isFoe ? ' chip--foe' : ''}">L${s.lv} ${esc(s.t)}</span>`).join('')}</span></div>
            <div class="prow"><span class="prow-label">装备质变</span><span class="prow-val">${esc(c.item.n)}：${esc(c.item.d)}</span></div>
            <div class="prow"><span class="prow-label">召唤师技能</span><span class="prow-val">${esc(c.sum || '')}</span></div>
            <div class="prow"><span class="prow-label">核心连招</span><span class="prow-val">${esc(c.combo)}</span></div>
          </div>
        </div>`;
      const duoFolds = [
        fold('01', '2v2 综合判定与逐级对比', 'L1 / L2 / L3 / L6 / L11 / L16 我方组合 vs 对手组合 · 射手与辅助两条线单独解读', `<div class="duo-sub-summary"><p><b>射手对位（${esc(A2.name)} vs ${esc(B2.name)}）：</b>${esc(rAdc.summary)}</p><p><b>辅助对位（${esc(AS.name)} vs ${esc(BS.name)}）：</b>${esc(rSup.summary)}</p></div><div class="lvl-list">${duoFoldLevels}</div>`),
        fold('02', '双人路组合类型与整体打法', '组合定位 · 组合克制 · 8 条 2v2 必备技巧', `<div class="duo-rule"><b>我方组合：</b>${esc(compA.label)} —— ${esc(compA.adcNote)} ${esc(compA.vsTxt)}</div><div class="duo-rule"><b>对手组合：</b>${esc(compB.label)} —— ${esc(compB.adcNote)} ${esc(compB.vsTxt)}</div><div class="panel" style="margin-top:12px"><div class="panel-title">下路 2v2 整体打法 · 8 条要点</div><ul class="tips-list">${duoTips.map(x => `<li class="tip-item">${esc(x)}</li>`).join('')}</ul></div>`),
        fold('03', `我方射手 · ${esc(A2.name)} 对线教科书`, `对位 ${esc(B2.name)} 的换血、兵线与警惕项`, subTextbook2(rAdc, A2, B2)),
        fold('04', `我方辅助 · ${esc(AS.name)} 对线教科书`, `对位 ${esc(BS.name)} 的开团、保护与游走细节`, subTextbook2(rSup, AS, BS)),
        fold('05', '四英雄档案与装备质变', '射手与辅助的质变等级、装备质变、召唤师技能、核心连招', `<div class="profiles">${simpleHero2(A2, '我方射手', false)}${simpleHero2(AS, '我方辅助', false)}${simpleHero2(B2, '对手射手', true)}${simpleHero2(BS, '对手辅助', true)}</div>`)
      ].join('');

      duoHtml = `
        <div class="report-head reveal">
          <div>
            <div class="eyebrow"><i></i>双人路 2v2 对位报告<i></i></div>
            <h2 class="report-title">${esc(A2.name)} + ${esc(AS.name)}<i>VS</i>${esc(B2.name)} + ${esc(BS.name)}</h2>
            <div class="report-meta">
              <span class="pill pill--gold">${esc(r.laneName)} · 双人路 2v2</span>
              <span class="pill pill--muted">我方：${esc(roleZh(A2))} ${esc(A2.name)} + ${esc(roleZh(AS))} ${esc(AS.name)}</span>
              <span class="pill pill--muted">对手：${esc(roleZh(B2))} ${esc(B2.name)} + ${esc(roleZh(BS))} ${esc(BS.name)}</span>
              <span class="pill pill--muted">${esc(UNIFIED_VER)}</span>
            </div>
            ${laneSwitch}
          </div>
          <div class="report-tools">
            <button class="btn" type="button" data-act="copy">复制链接</button>
            <button class="btn" type="button" data-act="swap">交换先后手</button>
            <button class="btn" type="button" data-act="random">随机一组</button>
          </div>
        </div>
        ${duoQuickHtml}
        ${duoOgSection}
        ${duoSetupSection}
        ${duoCounterSection}
        <div class="fold-bar reveal">
          <div><b>深度教科书 · 2v2</b><span>逐级对比 · 组合打法 · 射手/辅助对线教科书 · 四英雄档案</span></div>
          <button type="button" class="btn" data-fold-all="1">展开全部深度内容</button>
        </div>
        <div class="folds">${duoFolds}</div>
        <p class="report-note reveal"><b>说明：</b>双人路报告基于下路射手对位、辅助对位与组合克制关系提供定性倾向参考，并接入 OP.GG（${M ? esc(M.region) + ' · ' + esc(M.tier) + ' · ' + esc(UNIFIED_VER) : esc(UNIFIED_VER)}）的同位置统计与双人组真实搭配数据（符文为站内主流推荐模板，非 OP.GG 实时样本）。</p>`;
    }

    const offLaneWarn = !r.sharedLane ? `<div class="offlane-warn"><b>⚠ 非常规分路提示：</b>${esc(A.name)} 或 ${esc(B.name)} 并非当前「${esc(r.laneName)}」的主流常规英雄，缺乏该分路大样本统计。以下内容仅为基于英雄基础机制的通用参考，请结合实战灵活调整。</div>` : '';
    const unifiedVer = UNIFIED_VER;
    const fbKey = `${r.lane}:${A.id}:${B.id}`;
    const savedFb = (() => { try { return JSON.parse(localStorage.getItem('laneLab.fb') || '{}')[fbKey] || null; } catch (e) { return null; } })();
    const quickFeedbackHtml = `
      <div class="fb-card" data-fb-key="${esc(fbKey)}">
        <div class="fb-top">
          <div><b>本局对位报告准不准？</b><span>免登录一键反馈，帮我们持续打磨对位细节</span></div>
          <div class="fb-votes">
            <button type="button" class="fb-btn${savedFb && savedFb.vote === 'up' ? ' is-active' : ''}" data-fb-vote="up">👍 很准，有帮助</button>
            <button type="button" class="fb-btn${savedFb && savedFb.vote === 'down' ? ' is-active' : ''}" data-fb-vote="down">👎 有偏差，想纠错</button>
          </div>
        </div>
        <div class="fb-form" id="fb-form" ${savedFb && savedFb.vote === 'down' ? '' : 'hidden'}>
          <div class="fb-tags">
            ${['强弱判反了', '对线细节不准', '出装/符文过时', '针对装不合理'].map(t => `<button type="button" class="fb-tag" data-fb-tag="${t}">${t}</button>`).join('')}
          </div>
          <div class="fb-row">
            <input type="text" class="fb-input" id="fb-input" placeholder="补充你的实战体会（选填，例如：打盖伦 2 级要先学 W…）" value="${esc(savedFb && savedFb.text || '')}">
            <button type="button" class="btn btn--gold" data-fb-submit="1">保存并复制反馈</button>
            <a class="btn" href="https://github.com/zjsbig/lol-matchup/issues/new?title=${encodeURIComponent(`[对位纠错] ${A.name} vs ${B.name} (${r.laneName})`)}&body=${encodeURIComponent(`- 当前对位：${A.name} vs ${B.name}（${r.laneName}）\n- 页面链接：${location.href}\n- 发现的问题或本命对位细节建议：\n`)}" target="_blank" rel="noopener">GitHub 提交 ↗</a>
          </div>
        </div>
      </div>`;

    reportBody.innerHTML = isDuoLane(r.lane) && duoHtml ? duoHtml : `
      <div class="report-head reveal">
        <div>
          <div class="eyebrow"><i></i>对位报告<i></i></div>
          <h2 class="report-title">${esc(A.name)}<i>VS</i>${esc(B.name)}</h2>
          <div class="report-meta">
            <span class="pill pill--gold">${r.laneName}对位 · ${esc(r.laneFormat)}</span>
            ${r.isMirror ? '<span class="pill pill--curated">镜像对局</span>' : ''}
            ${r.sharedLane ? '' : `<span class="pill pill--muted">跨分路参考 · 可在下方切换分路</span>`}
            ${sourcePill}
            <span class="pill pill--muted">${esc(unifiedVer)}</span>
          </div>
          ${laneSwitch}
        </div>
        <div class="report-tools">
          <button class="btn btn--gold" type="button" data-act="memo">复制 3 行备忘录</button>
          <button class="btn" type="button" data-act="copy"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>复制链接</button>
          <button class="btn" type="button" data-act="swap"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h11l-3-3M17 17H6l3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>交换先后手</button>
          <button class="btn" type="button" data-act="random"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="9" r="1.3" fill="currentColor"/><circle cx="15" cy="15" r="1.3" fill="currentColor"/><circle cx="15" cy="9" r="1.3" fill="currentColor"/><circle cx="9" cy="15" r="1.3" fill="currentColor"/></svg>随机一组</button>
        </div>
      </div>

      ${offLaneWarn}
      ${duoUpgradeBanner}
      ${quickHtml}
      ${ogSection}
      ${setupSection}
      ${counterSection}

      <div class="fold-bar reveal">
        <div><b>深度教科书</b><span>时间充裕、想研究透这一局再看：综合解读 · 分路与射程拉扯 · 逐级强弱 · 三阶段 · 出装 · 对线细节 · 英雄档案</span></div>
        <button type="button" class="btn" data-fold-all="1">展开全部深度内容</button>
      </div>

      <div class="folds">${folds}</div>
      ${quickFeedbackHtml}

      <p class="report-note reveal"><b>说明：</b>本报告结合英雄机制、装备节点与精校笔记提供对线参考，并接入 OP.GG（${M ? esc(M.region) + ' · ' + esc(M.tier) + ' · ' + esc(UNIFIED_VER) + (M.fetchedAt ? ' · 同步于 ' + esc(M.fetchedAt) + '，每 6 小时自动更新' : '') : esc(UNIFIED_VER)}）同分路玩家数据（含多套符文与 3 个属性小符文、全量直接对位胜率）；样本满 100 场正常融合，30–99 场标“小样本”，低于 30 场隐藏百分比。共收录 ${E.champions.length} 位英雄。</p>`;

    requestAnimationFrame(() => requestAnimationFrame(() => {
      reportBody.querySelectorAll('.odds-fill').forEach(el => { el.style.width = el.dataset.w + '%'; });
      reportBody.querySelectorAll('.lvl-track i').forEach(el => { el.style.width = el.dataset.w + '%'; });
      reportBody.querySelectorAll('.phase-bar-fill').forEach(el => {
        if (el.dataset.neg === '1') { el.style.left = (50 - Number(el.dataset.pct)) + '%'; el.style.width = el.dataset.pct + '%'; }
        else { el.style.left = '50%'; el.style.width = el.dataset.pct + '%'; }
      });
    }));
  }

  function runAnalysis(opts) {
    opts = opts || {};
    if (!state.me || !state.foe) return;
    if (!getMeta()) {
      // 按需懒加载 meta.js（354KB），未选英雄前首屏完全不下载
      ensureMetaLoaded().then(() => runAnalysis(opts));
      return;
    }
    const r = analyzeNow();
    if (!r) return;
    renderReport(r);
    reportEmpty.hidden = true;
    reportBody.hidden = false;
    observeNew(reportBody);
    if (opts.scroll) {
      setTimeout(() => {
        const top = reportBody.getBoundingClientRect().top + window.scrollY - 74;
        window.scrollTo({ top, behavior: 'smooth' });
      }, 100);
    }
  }

  /* ---------------- 版本更新公告 ---------------- */
  const STAT_ZH = { hp: '生命值', hpPerLevel: '生命成长', mp: '法力值', mpPerLevel: '法力成长', ad: '攻击力', adPerLevel: '攻击力成长', armor: '护甲', armorPerLevel: '护甲成长', mr: '魔抗', mrPerLevel: '魔抗成长', attackSpeed: '攻速', attackSpeedPerLevel: '攻速成长', moveSpeed: '移速', range: '射程' };
  function renderPatch() {
    const p = E.patchList();
    const meta = $('#patch-meta');
    const body = $('#patch-body');
    const titleEl = $('#patch-title');
    if (!p || !p.champions || !p.champions.length) {
      if (titleEl) titleEl.textContent = '版本更新公告';
      meta.innerHTML = '';
      body.innerHTML = '<div class="patch-empty">暂未获取到版本更新公告数据，请稍后再试。</div>';
      return;
    }
    if (titleEl) titleEl.innerHTML = `${esc(p.patch)} 版本更新公告`;
    const when = p.generatedAt ? new Date(p.generatedAt).toLocaleString('zh-CN', { hour12: false }) : '';
    meta.innerHTML = `
      <span class="live-chip"><i></i>自动同步</span>
      <span><b>${esc(UNIFIED_VER)}</b></span>
      <span>更新时间 ${esc(when)}</span>
      <a href="https://lol.qq.com/news/index.shtml" target="_blank" rel="noopener">国服中文公告 ↗</a>
      <a href="${esc(p.source)}" target="_blank" rel="noopener">国际服英文原文 ↗</a>`;
    const champs = p.champions.slice().sort((a, b) => String(a.nameZh || '').localeCompare(String(b.nameZh || ''), 'zh-Hans-CN'));
    const totalChanges = champs.reduce((n, c) => n + c.changes.length, 0) + (p.others || []).reduce((n, o) => n + o.changes.length, 0);
    const changeHtml = ch => `<div class="patch-change"><i class="d-${ch.dir}">${DIR_ICON[ch.dir] || '•'}</i><span><b>${esc(ch.abilityZh || ch.ability)}</b>${esc(ch.textZh || ch.text)}</span></div>`;
    body.innerHTML = `
      <div class="patch-summary"><b>抓取范围说明：</b>本页仅自动统计召唤师峡谷英雄（${champs.length} 位）与部分装备改动，不含排位赛、娱乐模式与皮肤公告，完整更新说明请查看上方官方公告。</div>
      <div class="patch-groups">
        <div class="patch-group patch-group--all">
          <div class="patch-group-head"><span class="patch-group-title">英雄改动</span><span class="patch-group-count">${champs.length} 位英雄 · ${totalChanges - (p.others || []).reduce((n, o) => n + o.changes.length, 0)} 条改动</span></div>
          <div class="patch-champs">
            ${champs.map(c => {
              const id = c.id;
              return `<div class="patch-champ">
                <div class="patch-champ-head">
                  ${id ? `<img src="${iconUrl(id)}" alt="${esc(c.nameZh)}" loading="lazy" onerror="this.style.display='none'">` : ''}
                  <div><div class="patch-champ-name">${esc(c.nameZh)} ${c.titleZh ? `<span class="patch-champ-title">${esc(c.titleZh)}</span>` : ''}</div></div>
                  ${id ? `<button class="patch-go" type="button" data-open-detail="${id}">查看英雄 →</button>` : ''}
                </div>
                ${c.changes.map(changeHtml).join('')}
              </div>`;
            }).join('')}
          </div>
        </div>
        ${p.others && p.others.length ? `<div class="patch-group patch-group--all">
          <div class="patch-group-head"><span class="patch-group-title">装备与其他改动</span><span class="patch-group-count">${p.others.length} 项</span></div>
          <div class="patch-champs">
            ${p.others.map(o => `<div class="patch-champ">
              <div class="patch-champ-head"><div><div class="patch-champ-name">${esc(o.nameZh)}</div></div></div>
              ${o.changes.map(changeHtml).join('')}
            </div>`).join('')}
          </div>
        </div>` : ''}
      </div>
      ${p.statChanges && p.statChanges.length ? `<div class="patch-stat">英雄数据 ${esc(p.ddragon)} 基础属性同步：${p.statChanges.slice(0, 12).map(s => `${esc((E.champMap[s.id] || {}).name || s.id)} ${esc(STAT_ZH[s.field] || s.field)} ${esc(s.from)} → ${esc(s.to)}`).join('；')}${p.statChanges.length > 12 ? ' 等 ' + p.statChanges.length + ' 项' : ''}</div>` : ''}
      <div class="patch-foot">版本更新公告由脚本每日自动从官方更新说明抓取、翻译并整理生成，随游戏版本同步更新。</div>`;
  }

  /* ---------------- 版本更新公告（懒渲染，首屏零开销） ---------------- */
  let patchRendered = false;
  function ensurePatchRendered() {
    if (patchRendered) return;
    patchRendered = true;
    renderPatch();
  }
  function initLazyPatch() {
    const sec = $('#patch');
    if (!sec) return;
    if (!('IntersectionObserver' in window)) { ensurePatchRendered(); return; }
    const io = new IntersectionObserver(entries => {
      if (entries.some(en => en.isIntersecting)) {
        ensurePatchRendered();
        io.disconnect();
      }
    }, { rootMargin: '300px 0px' });
    io.observe(sec);
    const navLink = $('a[href="#patch"]');
    if (navLink) navLink.addEventListener('click', ensurePatchRendered);
  }

  /* ---------------- 动作 ---------------- */
  function swapSides() {
    if (!state.me && !state.foe) return;
    const t = state.me; state.me = state.foe; state.foe = t;
    const ts = state.meSup; state.meSup = state.foeSup; state.foeSup = ts;
    renderStage(); updateUrl();
    if (state.me && state.foe) runAnalysis({ scroll: false });
    toast('已交换先后手');
  }
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function randomMatchup() {
    const lanes = ['top', 'mid', 'bot', 'support', 'jungle'];
    const lane = lanes[Math.floor(Math.random() * lanes.length)];
    const pool = shuffle(E.champions.filter(c => c.lanes.includes(lane)));
    if (pool.length < 2) return;
    state.me = pool[0]; state.foe = pool[1]; state.laneOverride = lane;
    state.meSup = null; state.foeSup = null;
    if (isDuoLane(lane)) {
      const adcPool = shuffle(E.champions.filter(c => c.lanes.includes('bot') && roleZh(c) === '射手'));
      const supPool = shuffle(E.champions.filter(c => c.lanes.includes('support') && roleZh(c) === '辅助'));
      const used = new Set([state.me.id, state.foe.id]);
      const a = adcPool.find(c => !used.has(c.id));
      if (a) { used.add(a.id); state.meSup = a; }
      const s = supPool.find(c => !used.has(c.id));
      if (s) { used.add(s.id); state.foeSup = s; }
    }
    pushRecent(state.me.id); pushRecent(state.foe.id);
    renderStage(); updateUrl();
    runAnalysis({ scroll: true });
    toast(`随机对位：${state.me.name} vs ${state.foe.name}（${K.lanes[lane]}${isDuoLane(lane) ? ' · 2v2 双人组' : ''}）`);
  }
  function copyMemo() {
    const r = analyzeNow();
    if (!r) return;
    const l1 = r.combat ? r.combat.lights.map(x => `${x.stage}:${x.badge}`).join(' | ') : r.verdict.t;
    const win = (r.combat && r.combat.winConds[0]) || '';
    const lose = (r.combat && r.combat.loseConds[0]) || '';
    const adj = (r.adjustments || []).slice(0, 2).map(x => `${x.tag}:${x.title}`).join('；');
    const txt = `【${r.A.name} vs ${r.B.name} · ${r.laneName}】\n1. 对拼节奏：${l1}\n2. 开战/红线：✓ ${win} ｜ ✕ ${lose}\n3. 针对微调：${adj || '按常规主流配置'}`;
    const done = () => toast('已复制 3 行开局备忘录，可直接发给队友或贴小窗');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done).catch(() => legacyCopy(txt, done));
    else legacyCopy(txt, done);
  }
  function copyLink() {
    const url = location.href;
    const done = () => toast('已复制对位链接，发给队友即可查看');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done).catch(() => legacyCopy(url, done));
    else legacyCopy(url, done);
  }
  function legacyCopy(text, cb) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); cb(); } catch (e) { toast('复制失败，请手动复制地址栏链接'); }
    document.body.removeChild(ta);
  }

  function pickChampion(id) {
    applyPick(pickerState.side, id);
  }

  /* ---------------- 事件绑定 ---------------- */
  ['#slot-me', '#slot-foe'].forEach(sel => {
    const el = $(sel);
    if (!el) return;
    el.addEventListener('click', e => {
      if (e.target.closest('[data-change]')) { openPicker(el.dataset.side); return; }
      openPicker(el.dataset.side);
    });
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPicker(el.dataset.side); } });
  });

  /* 返回首页（点击左上角「峡谷对位」Logo 一键清空当前对局并回到满屏封面） */
  function goHome(e) {
    if (e) e.preventDefault();
    if (detailOpen) closeDetail();
    if (pickerOpen) closePicker();
    state.me = null;
    state.foe = null;
    state.meSup = null;
    state.foeSup = null;
    state.laneOverride = null;
    state.buildMode = { me: 'even', foe: 'even' };
    state.runeMode = { me: 'adapt', foe: 'adapt' };
    const pair = FEATURED[Math.floor(Math.random() * FEATURED.length)];
    state.showcase.me = E.champMap[pair[0]];
    state.showcase.foe = E.champMap[pair[1]];
    if (reportBody) reportBody.hidden = true;
    if (reportEmpty) reportEmpty.hidden = false;
    history.replaceState(null, '', location.pathname);
    renderStage();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast('已返回首页');
  }
  const brandHome = $('#brand-home');
  if (brandHome) brandHome.addEventListener('click', goHome);

  /* 右下角固定悬浮私密留言抽屉（仅作者后台可见，绝不公开到 GitHub Issue） */
  const fabFb = $('#fab-feedback');
  const fbDrawer = $('#fb-drawer');
  const fbDrawerClose = $('#fb-drawer-close');
  const fbDrawerForm = $('#fb-drawer-form');
  const fbDrawerCats = $('#fb-drawer-cats');
  const fbDrawerCtx = $('#fb-drawer-ctx');
  const fbDrawerMsg = $('#fb-drawer-msg');
  const fbDrawerContact = $('#fb-drawer-contact');
  const fbDrawerStatus = $('#fb-drawer-status');
  const fbDrawerSubmit = $('#fb-drawer-submit');
  let fbActiveCat = '对位纠错';

  function updateFbCtx() {
    if (!fbDrawerCtx) return;
    if (state.me && state.foe) {
      const r = analyzeNow();
      fbDrawerCtx.textContent = `当前对位：${state.me.name} vs ${state.foe.name}（${r ? r.laneName : '常规'}）`;
    } else {
      fbDrawerCtx.textContent = '当前页面：首页';
    }
  }
  function setFbDrawerOpen(open) {
    if (!fbDrawer || !fabFb) return;
    fbDrawer.hidden = !open;
    fabFb.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      updateFbCtx();
      if (fbDrawerStatus) fbDrawerStatus.hidden = true;
      setTimeout(() => { try { if (fbDrawerMsg) fbDrawerMsg.focus(); } catch (err) { /* ignore */ } }, 60);
    }
  }
  if (fabFb && fbDrawer) {
    fabFb.addEventListener('click', () => setFbDrawerOpen(fbDrawer.hidden));
    if (fbDrawerClose) fbDrawerClose.addEventListener('click', () => setFbDrawerOpen(false));
    if (fbDrawerCats) {
      fbDrawerCats.addEventListener('click', e => {
        const b = e.target.closest('[data-fb-cat]');
        if (!b) return;
        fbActiveCat = b.dataset.fbCat;
        fbDrawerCats.querySelectorAll('.fb-cat').forEach(x => x.classList.toggle('active', x === b));
      });
    }
    if (fbDrawerForm) {
      fbDrawerForm.addEventListener('submit', async e => {
        e.preventDefault();
        const gotcha = fbDrawerForm.querySelector('[name="_gotcha"]');
        if (gotcha && gotcha.value) return; // 防机器人蜜罐
        const msg = (fbDrawerMsg && fbDrawerMsg.value || '').trim();
        const contact = (fbDrawerContact && fbDrawerContact.value || '').trim();
        if (!msg) {
          if (fbDrawerStatus) {
            fbDrawerStatus.hidden = false;
            fbDrawerStatus.className = 'fb-drawer-status is-warn';
            fbDrawerStatus.textContent = '请先输入你想留言的内容';
          }
          if (fbDrawerMsg) fbDrawerMsg.focus();
          return;
        }
        const payload = {
          category: fbActiveCat,
          message: msg,
          contact: contact || '未填写',
          matchup: state.me && state.foe ? `${state.me.name} vs ${state.foe.name}` : '首页',
          url: location.href,
          time: new Date().toLocaleString('zh-CN', { hour12: false })
        };
        if (fbDrawerSubmit) { fbDrawerSubmit.disabled = true; fbDrawerSubmit.textContent = '发送中…'; }
        const isReady = (PRIVATE_INBOX.provider === 'web3forms' && PRIVATE_INBOX.token)
          || (PRIVATE_INBOX.provider === 'pushplus' && PRIVATE_INBOX.token)
          || (PRIVATE_INBOX.provider === 'serverchan' && PRIVATE_INBOX.token)
          || (PRIVATE_INBOX.provider === 'bark' && PRIVATE_INBOX.endpoint)
          || (PRIVATE_INBOX.provider === 'formspree' && PRIVATE_INBOX.endpoint);
        if (isReady) {
          try {
            let ok = false;
            if (PRIVATE_INBOX.provider === 'web3forms') {
              const res = await fetch('https://api.web3forms.com/submit', {
                method: 'POST',
                headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  access_key: PRIVATE_INBOX.token,
                  subject: `【峡谷对位】${payload.category} · ${payload.matchup}`,
                  from_name: '峡谷对位私密留言',
                  category: payload.category,
                  matchup: payload.matchup,
                  message: payload.message,
                  contact: payload.contact,
                  url: payload.url,
                  time: payload.time
                })
              });
              const json = await res.json().catch(() => ({}));
              ok = res.ok && !!json.success;
              if (!ok) throw new Error(json.message || ('HTTP ' + res.status));
            } else if (PRIVATE_INBOX.provider === 'pushplus') {
              const htmlContent = [
                `<p><b>分类：</b>${esc(payload.category)}</p>`,
                `<p><b>当前对位：</b>${esc(payload.matchup)}</p>`,
                `<p><b>留言内容：</b><br>${esc(payload.message).replace(/\n/g, '<br>')}</p>`,
                `<p><b>联系方式：</b>${esc(payload.contact)}</p>`,
                `<p><b>来源页面：</b>${esc(payload.url)}</p>`,
                `<p style="color:#888;font-size:12px;">时间：${esc(payload.time)}</p>`
              ].join('');
              const res = await fetch('https://www.pushplus.plus/send', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  token: PRIVATE_INBOX.token,
                  title: `【峡谷对位】${payload.category} · ${payload.matchup}`,
                  content: htmlContent,
                  template: 'html'
                })
              });
              const json = await res.json().catch(() => ({}));
              ok = res.ok && json.code === 200;
              if (!ok) throw new Error(json.msg || ('HTTP ' + res.status));
            } else if (PRIVATE_INBOX.provider === 'serverchan') {
              const body = new URLSearchParams({
                title: `【峡谷对位】${payload.category} · ${payload.matchup}`,
                desp: `**分类**：${payload.category}\n\n**当前对位**：${payload.matchup}\n\n**留言**：${payload.message}\n\n**联系方式**：${payload.contact}\n\n**链接**：${payload.url}`
              });
              const res = await fetch(`https://sctapi.ftqq.com/${PRIVATE_INBOX.token}.send`, { method: 'POST', body });
              const json = await res.json().catch(() => ({}));
              ok = res.ok && json.code === 0;
              if (!ok) throw new Error(json.message || ('HTTP ' + res.status));
            } else if (PRIVATE_INBOX.provider === 'bark') {
              const res = await fetch(PRIVATE_INBOX.endpoint.replace(/\/$/, '') + '/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  title: `峡谷对位 · ${payload.category}`,
                  body: `${payload.matchup}\n${payload.message}\n联系：${payload.contact}`
                })
              });
              ok = res.ok;
              if (!ok) throw new Error('HTTP ' + res.status);
            } else {
              const res = await fetch(PRIVATE_INBOX.endpoint, {
                method: 'POST',
                headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              ok = res.ok;
              if (!ok) throw new Error('HTTP ' + res.status);
            }
            if (fbDrawerMsg) fbDrawerMsg.value = '';
            if (fbDrawerContact) fbDrawerContact.value = '';
            if (fbDrawerStatus) {
              fbDrawerStatus.hidden = false;
              fbDrawerStatus.className = 'fb-drawer-status is-ok';
              fbDrawerStatus.textContent = '✓ 留言已私密直达作者，仅作者本人可见，感谢建议！';
            }
            toast('私密留言已发送');
          } catch (err) {
            if (fbDrawerStatus) {
              fbDrawerStatus.hidden = false;
              fbDrawerStatus.className = 'fb-drawer-status is-warn';
              fbDrawerStatus.textContent = '网络波动暂未发送成功，请稍后重试（不会公开你的内容）';
            }
          }
        } else {
          // 尚未绑定作者私密收件箱 token：安全暂存本机，绝不跳去公开 GitHub Issue
          try {
            const list = JSON.parse(localStorage.getItem('laneLab.privateDrafts') || '[]');
            list.push(payload);
            localStorage.setItem('laneLab.privateDrafts', JSON.stringify(list.slice(-20)));
          } catch (err) { /* ignore */ }
          if (fbDrawerMsg) fbDrawerMsg.value = '';
          if (fbDrawerContact) fbDrawerContact.value = '';
          if (fbDrawerStatus) {
            fbDrawerStatus.hidden = false;
            fbDrawerStatus.className = 'fb-drawer-status is-ok';
            fbDrawerStatus.textContent = '✓ 已安全暂存本机（作者接入微信私密收件箱后即可直达，绝不公开）';
          }
          toast('已安全暂存，绝不公开');
        }
        if (fbDrawerSubmit) { fbDrawerSubmit.disabled = false; fbDrawerSubmit.textContent = '加密发送给作者'; }
      });
    }
  }
  $('#btn-swap').addEventListener('click', swapSides);
  $('#btn-random').addEventListener('click', randomMatchup);
  const presetsBox = $('#quick-presets');
  if (presetsBox) {
    presetsBox.addEventListener('click', e => {
      const b = e.target.closest('[data-preset]');
      if (!b) return;
      const [ln, meId, vsId] = b.dataset.preset.split(':');
      if (!E.champMap[meId] || !E.champMap[vsId]) return;
      state.laneOverride = ln;
      state.me = E.champMap[meId];
      state.foe = E.champMap[vsId];
      state.meSup = null; state.foeSup = null;
      pushRecent(meId); pushRecent(vsId);
      renderStage(); updateUrl();
      runAnalysis({ scroll: true });
    });
  }

  $('#duo-bar').addEventListener('click', e => {
    const b = e.target.closest('[data-partner]');
    if (!b) return;
    openPicker(b.dataset.partner);
  });

  $('#lane-opts').addEventListener('click', e => {
    const b = e.target.closest('[data-lane]');
    if (!b) return;
    state.laneOverride = b.dataset.lane;
    renderStage(); updateUrl();
    if (isDuoLane(state.laneOverride) && (state.me || state.foe)) {
      const order = ['me', 'meSup', 'foe', 'foeSup'];
      const next = order.find(s => !state[s]);
      if (next) {
        toast(`双人路 2v2：已选${laneChipLabel(state.laneOverride)}，请继续选择${pickerSideLabel(next)}`);
        openPicker(next);
        if (state.me && state.foe) runAnalysis({ scroll: false });
        return;
      }
    }
    if (state.me && state.foe) runAnalysis({ scroll: false });
    else toast(`已选对位分路：${laneChipLabel(state.laneOverride)}`);
  });
  reportBody.addEventListener('click', e => {
    const lb = e.target.closest('[data-report-lane]');
    if (lb) {
      state.laneOverride = lb.dataset.reportLane;
      renderStage(); updateUrl();
      if (state.me && state.foe) runAnalysis({ scroll: false });
      return;
    }
    const op = e.target.closest('[data-open-partner]');
    if (op) { openPicker(op.dataset.openPartner); return; }
    const useBtn = e.target.closest('[data-use-counter],[data-use-partner]');
    if (useBtn) {
      const isPartnerBtn = useBtn.dataset.usePartner !== undefined;
      const ch = E.champMap[isPartnerBtn ? useBtn.dataset.usePartner : useBtn.dataset.useCounter];
      if (!ch || !state.me || !state.foe) return;
      const cur = analyzeNow();
      if (cur) state.laneOverride = cur.lane;
      const duoSlot = useBtn.dataset.duoSlot;
      if (cur && isDuoLane(cur.lane) && (duoSlot || isPartnerBtn)) {
        const used = ['me', 'foe', 'meSup', 'foeSup'].filter(s => state[s]).map(s => state[s].id);
        if (used.includes(ch.id)) { toast('该英雄已在当前双方阵容中'); return; }
        const my = assignPair(state.me, state.meSup, 'me', 'meSup');
        const slot = isPartnerBtn ? my.supSlot : (duoSlot === 'sup' ? my.supSlot : my.adcSlot);
        state[slot] = ch;
        pushRecent(ch.id);
        renderStage(); updateUrl();
        runAnalysis({ scroll: false });
        toast(`已将${isPartnerBtn || duoSlot === 'sup' ? '辅助' : '射手'}更换为 ${ch.name}`);
        return;
      }
      if (ch.id === state.foe.id) { toast('该英雄已是对线对手'); return; }
      state.me = ch;
      pushRecent(ch.id);
      renderStage(); updateUrl();
      runAnalysis({ scroll: false });
      toast(`已将我方英雄切换为 ${ch.name}`);
      return;
    }
    const foldAll = e.target.closest('[data-fold-all]');
    if (foldAll) {
      const folds = Array.from(reportBody.querySelectorAll('details.fold'));
      const expand = folds.some(d => !d.open);
      folds.forEach(d => { d.open = expand; });
      foldAll.textContent = expand ? '收起全部深度内容' : '展开全部深度内容';
      return;
    }
    const psBtn = e.target.closest('[data-playstyle]');
    if (psBtn) {
      state.playstyle = psBtn.dataset.playstyle;
      runAnalysis({ scroll: false });
      return;
    }
    const rmBtn = e.target.closest('[data-rune-mode]');
    if (rmBtn) {
      const side = rmBtn.dataset.cardSide === 'foe' ? 'foe' : 'me';
      state.runeMode[side] = rmBtn.dataset.runeMode;
      runAnalysis({ scroll: false });
      return;
    }
    const bmBtn = e.target.closest('[data-build-mode]');
    if (bmBtn) {
      const side = bmBtn.dataset.cardSide === 'foe' ? 'foe' : 'me';
      state.buildMode[side] = bmBtn.dataset.buildMode;
      runAnalysis({ scroll: false });
      return;
    }
    const fbVote = e.target.closest('[data-fb-vote]');
    if (fbVote) {
      const card = fbVote.closest('[data-fb-key]');
      const key = card && card.dataset.fbKey;
      const vote = fbVote.dataset.fbVote;
      card.querySelectorAll('[data-fb-vote]').forEach(b => b.classList.toggle('is-active', b === fbVote));
      const form = $('#fb-form');
      if (form) form.hidden = vote !== 'down';
      try {
        const all = JSON.parse(localStorage.getItem('laneLab.fb') || '{}');
        all[key] = Object.assign(all[key] || {}, { vote, ts: Date.now() });
        localStorage.setItem('laneLab.fb', JSON.stringify(all));
      } catch (err) { /* ignore */ }
      toast(vote === 'up' ? '感谢认可！已记录你的评价' : '请选择具体偏差项，帮我们改进');
      return;
    }
    const fbTag = e.target.closest('[data-fb-tag]');
    if (fbTag) {
      fbTag.classList.toggle('is-active');
      return;
    }
    const fbSubmit = e.target.closest('[data-fb-submit]');
    if (fbSubmit) {
      const card = fbSubmit.closest('[data-fb-key]');
      const key = card && card.dataset.fbKey;
      const tags = Array.from(card.querySelectorAll('.fb-tag.is-active')).map(x => x.dataset.fbTag);
      const inp = $('#fb-input');
      const note = inp ? inp.value.trim() : '';
      try {
        const all = JSON.parse(localStorage.getItem('laneLab.fb') || '{}');
        all[key] = { vote: 'down', tags, text: note, ts: Date.now() };
        localStorage.setItem('laneLab.fb', JSON.stringify(all));
      } catch (err) { /* ignore */ }
      const summary = `[峡谷对位纠错] ${key} | 问题：${tags.join('、') || '未勾选'} | 说明：${note || '无'} | 链接：${location.href}`;
      const done = () => toast('反馈已本地记录并复制到剪贴板！');
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(summary).then(done).catch(() => legacyCopy(summary, done));
      else legacyCopy(summary, done);
      return;
    }
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    if (btn.dataset.act === 'copy') copyLink();
    else if (btn.dataset.act === 'memo') copyMemo();
    else if (btn.dataset.act === 'swap') swapSides();
    else if (btn.dataset.act === 'random') randomMatchup();
  });

  /* 选人弹窗（严格解耦：弹窗内分路筛选绝不篡改主页面对位分路） */
  picker.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) { closePicker(); return; }
    const favBtn = e.target.closest('[data-fav]');
    if (favBtn) {
      e.stopPropagation();
      const added = toggleFav(favBtn.dataset.fav);
      toast(added ? '已收藏到「我的本命英雄池」' : '已从本命英雄池移除');
      renderPicker();
      return;
    }
    if (e.target.closest('[data-picker-more]')) {
      e.stopPropagation();
      pickerState.limit += 60;
      renderPicker();
      return;
    }
    if (e.target.closest('[data-clear-recent]')) {
      e.stopPropagation();
      clearRecent();
      toast('已清空最近使用记录');
      renderPicker();
      return;
    }
    const info = e.target.closest('[data-info]');
    if (info) { e.stopPropagation(); openDetail(info.dataset.info); return; }
    if (e.target.closest('[data-plane]')) {
      pickerState.lane = e.target.closest('[data-plane]').dataset.plane;
      pickerState.limit = 36;
      renderPicker();
      return;
    }
    if (e.target.closest('[data-pcls]')) { pickerState.cls = e.target.closest('[data-pcls]').dataset.pcls; pickerState.limit = 36; renderPicker(); return; }
    const card = e.target.closest('[data-id]');
    if (card) pickChampion(card.dataset.id);
  });
  picker.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const info = e.target.closest('[data-info]');
    if (info) { e.preventDefault(); openDetail(info.dataset.info); return; }
    const card = e.target.closest('[data-id]');
    if (card) { e.preventDefault(); pickChampion(card.dataset.id); }
  });
  $('#picker-search').addEventListener('input', e => { pickerState.query = e.target.value; renderPicker(); });
  $('#picker-search').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const first = $('#picker-grid .champ-card');
      if (first) pickChampion(first.dataset.id);
    }
  });
  $('#picker-clear').addEventListener('click', () => { $('#picker-search').value = ''; pickerState.query = ''; renderPicker(); $('#picker-search').focus(); });

  /* 详情弹窗 */
  detail.addEventListener('click', e => {
    if (e.target.closest('[data-close-detail]')) { closeDetail(); return; }
    const dl = e.target.closest('[data-detail-lane]');
    if (dl) {
      detailState.lane = dl.dataset.detailLane;
      renderDetail(detailState.id);
      return;
    }
    const dfav = e.target.closest('[data-detail-fav]');
    if (dfav) {
      const added = toggleFav(dfav.dataset.detailFav);
      toast(added ? '已收藏到「我的本命英雄池」' : '已从本命英雄池移除');
      renderDetail(dfav.dataset.detailFav);
      if (pickerOpen) renderPicker();
      return;
    }
    const setBtn = e.target.closest('[data-set-side]');
    if (setBtn) { applyPick(setBtn.dataset.setSide, detailState.id); }
  });

  /* 版本速报 → 详情 */
  $('#patch-body').addEventListener('click', e => {
    const b = e.target.closest('[data-open-detail]');
    if (b) openDetail(b.dataset.openDetail);
  });

  /* 全局键盘 */
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (fbDrawer && !fbDrawer.hidden) { setFbDrawerOpen(false); return; }
      if (detailOpen) { closeDetail(); return; }
      if (pickerOpen) { closePicker(); return; }
    }
    if (!pickerOpen && !detailOpen && e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) {
      e.preventDefault();
      openPicker(state.me ? (state.foe ? 'me' : 'foe') : 'me');
    }
  });

  /* ---------------- 初始化（轻量化极速首屏，meta.js 按需懒加载） ---------------- */
  function init() {
    $('#ver-text').textContent = UNIFIED_VER;
    $('#foot-ver').textContent = UNIFIED_VER;

    const pair = FEATURED[Math.floor(Math.random() * FEATURED.length)];
    state.showcase.me = E.champMap[pair[0]];
    state.showcase.foe = E.champMap[pair[1]];

    const params = new URLSearchParams(location.search);
    const hasEmptyMe = params.has('me') && !params.get('me') && !params.get('vs');
    const meId = params.get('me'), vsId = params.get('vs');
    const msId = params.get('ms'), fsId = params.get('fs');
    const lnParam = params.get('lane');
    if (lnParam && LANE_ORDER.includes(lnParam)) state.laneOverride = lnParam;
    if (hasEmptyMe) {
      // ?me 空参自动载入经典默认示例，避免空白着陆页
      state.laneOverride = state.laneOverride || 'top';
      state.me = E.champMap.Darius || E.champions[0];
      state.foe = E.champMap.Garen || E.champions[1];
    } else {
      if (meId && E.champMap[meId]) state.me = E.champMap[meId];
      if (vsId && E.champMap[vsId]) state.foe = E.champMap[vsId];
      if (msId && E.champMap[msId] && (!state.me || msId !== state.me.id)) state.meSup = E.champMap[msId];
      if (fsId && E.champMap[fsId] && (!state.foe || fsId !== state.foe.id)) state.foeSup = E.champMap[fsId];
    }
    renderStage();
    initLazyPatch();
    initReveal();
    if (state.me && state.foe) runAnalysis({ scroll: false });
    onScroll();
    window.addEventListener('resize', () => { clearTimeout(artFocusTimer); artFocusTimer = setTimeout(refocusStage, 120); });
  }
  init();
})();
