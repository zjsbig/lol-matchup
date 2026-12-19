/* 峡谷对位 v2 · 界面交互 */
(function () {
  'use strict';
  const E = window.LOL_ENGINE;
  const K = window.LOL_KNOWLEDGE;
  const VERSION = E.version;

  const splashUrl = id => `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${id}_0.jpg`;
  const FOCAL = window.LOL_FOCAL || {};
  const SPLASH_W = 1215, SPLASH_H = 717;
  let artFocusTimer = null;
  // 根据每个英雄原画的人物焦点（LOL_FOCAL）和当前舞台尺寸，实时计算背景取景位置：
  // 让英雄的脸/主体落在各自半区的 56% / 44% 处（靠近中线但不被 VS 与暗角遮住）
  function applyArtFocus(side, id) {
    const art = $(side === 'me' ? '#art-me' : '#art-foe');
    if (!art || !id) return;
    const f = FOCAL[id] || [0.5, 0.35];
    const box = art.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const scale = Math.max(box.width / SPLASH_W, box.height / SPLASH_H);
    const bgW = SPLASH_W * scale, bgH = SPLASH_H * scale;
    const tx = side === 'me' ? 0.56 : 0.44; // 目标落点：面板内横向位置
    const ty = 0.42;                         // 目标落点：面板内纵向位置（脸/上身）
    const ox = bgW - box.width, oy = bgH - box.height;
    const clampPct = v => Math.max(0, Math.min(100, v));
    const px = ox > 1 ? clampPct(((f[0] * bgW - tx * box.width) / ox) * 100) : 50;
    const py = oy > 1 ? clampPct(((f[1] * bgH - ty * box.height) / oy) * 100) : 50;
    art.style.backgroundPosition = `${px.toFixed(2)}% ${py.toFixed(2)}%`;
  }
  function refocusStage() {
    const me = state.me || state.showcase.me, foe = state.foe || state.showcase.foe;
    if (me) applyArtFocus('me', me.id);
    if (foe) applyArtFocus('foe', foe.id);
  }
  const loadingUrl = id => `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${id}_0.jpg`;
  const iconUrl = id => `https://ddragon.leagueoflegends.com/cdn/${VERSION}/img/champion/${id}.png`;
  const fallbackAttr = id => `onerror="this.onerror=null;this.src='${iconUrl(id)}'"`;
  const DMG_TEXT = { ad: '物理', ap: '魔法', mix: '混伤' };
  const DIR_TEXT = { buff: '增强', nerf: '削弱', adjust: '调整', info: '调整' };
  const DIR_ICON = { buff: '▲', nerf: '▼', adjust: '◆', info: '•' };
  const META = window.LOL_META || null;
  const META_POS = { top: 'top', mid: 'mid', jungle: 'jungle', bot: 'adc', support: 'support' };
  const POS_ZH = { top: '上路', jungle: '打野', mid: '中路', adc: '下路', support: '辅助' };
  const TIER_LABEL = ['T0', 'T1', 'T2', 'T3', 'T4', 'T5'];
  const TIER_DESC = ['版本断层第一', '版本强势', '版本可用', '中规中矩', '偏弱', '版本弱势'];
  function pctTxt(v) { return v == null ? '—' : (v * 100).toFixed(1) + '%'; }
  function ddItemIcon(id) { return `https://ddragon.leagueoflegends.com/cdn/${VERSION}/img/item/${id}.png`; }
  function ddSpellIcon(key) { return `https://ddragon.leagueoflegends.com/cdn/${VERSION}/img/spell/${key}.png`; }
  function ddRuneIcon(path) { return `https://ddragon.leagueoflegends.com/cdn/img/${path}`; }
  // 严格按当前分路取 OP.GG 数据：没有该分路样本就返回 null，绝不拿其他分路的符文/出门装冒充
  function metaFor(id, lane) {
    const c = META && META.champions && META.champions[id];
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
    if (lane === 'support') return { n: '辅助装 + 生命药水', d: '辅助开局买辅助装（云游图鉴系列），不抢 ADC 补刀；该分路暂无 OP.GG 样本' };
    if (c.build && c.build.start && !/宠物|风行狐|踏苔蜥|焰爪猫|森林伙伴|火爪|苔原|打野/.test(c.build.start.n)) return { n: c.build.start.n, d: c.build.start.d };
    // 打野英雄被拿去打线上且该分路无 OP.GG 样本时，不能把打野宠物当线上出门装
    return { n: '多兰之刃 + 生命药水', d: '该分路暂无 OP.GG 样本，按常规线上出门参考（不套用打野宠物出门）' };
  }
  function laneRecallInfo(c, m, lane) {
    if (E.recallForItem) return E.recallForItem(c, m, lane);
    if (lane === 'jungle') return { n: '升级打野宠物 + 速度之靴 + 控制守卫', d: '第一次回家优先升级打野宠物（提升刷野与惩戒伤害）+ 草鞋；每次出门带真眼' };
    if (lane === 'support') return { n: '升级辅助装 + 速度之靴 + 控制守卫', d: '辅助装优先升级，回城必带真眼排河道/三角草视野' };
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
    const r = META && META.runes && META.runes[id];
    if (r) return r.n;
    const s = META && META.shards && META.shards[id];
    return s || '';
  }
  function runeIconPath(id) {
    const r = META && META.runes && META.runes[id];
    return r && r.i ? ddRuneIcon(r.i) : '';
  }
  function styleInfo(id) { return (META && META.styles && META.styles[id]) || null; }
  function itemName(id) { return (META && META.items && META.items[id]) || ''; }
  function spellName(key) { return (META && META.spells && META.spells[key]) || key; }
  const FEATURED = [
    ['Yasuo', 'Zed'], ['Darius', 'Riven'], ['LeeSin', 'MasterYi'], ['Jinx', 'Caitlyn'],
    ['Ahri', 'Katarina'], ['Teemo', 'Darius'], ['Garen', 'Riven'], ['Jax', 'Fiora'],
    ['Leona', 'Morgana'], ['Kaisa', 'Ezreal'], ['Yone', 'Sylas'], ['Camille', 'Jax']
  ];
  const LANE_ICON = { top: '⚔', jungle: '❖', mid: '✦', bot: '➶', support: '✚' };
  const SORT_LABEL = { key: '默认排序', early: '1-3 级最强', mid: '6-11 级最强', late: '后期最强', patch: '版本公告有改动' };

  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

  const state = { me: null, foe: null, meSup: null, foeSup: null, laneOverride: null, showcase: { me: null, foe: null } };
  const pickerState = { side: 'me', lane: 'all', cls: 'all', query: '' };
  const codexState = { lane: 'all', cls: 'all', query: '', sort: 'key' };
  let detailState = { id: null, ctx: null };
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
    const c = META && META.champions && META.champions[adcId];
    const am = c && c.adc;
    if (am && am.synergy && am.synergy.with) {
      const hit = am.synergy.with.find(x => x.id === supId);
      if (hit) return hit;
    }
    const cs = META && META.champions && META.champions[supId];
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

  /* ---------------- 滚动显现 ---------------- */
  let revealObserver = null;
  function initReveal() {
    if (!('IntersectionObserver' in window)) { $$('.reveal').forEach(el => el.classList.add('in')); return; }
    revealObserver = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); revealObserver.unobserve(en.target); } });
    }, { threshold: 0.01, rootMargin: '80px 0px 80px 0px' });
    $$('.reveal').forEach(el => { if (!el.classList.contains('in')) revealObserver.observe(el); });
  }
  function observeNew(root) {
    const els = Array.from(root.querySelectorAll('.reveal'));
    if (!revealObserver) { els.forEach(el => el.classList.add('in')); return; }
    const vh = window.innerHeight || 900;
    els.forEach(el => {
      const rect = el.getBoundingClientRect();
      // 视口内或视口上方的元素直接显示，避免锚点/脚本快速滚动时卡在透明占位
      if (rect.top < vh + 120) el.classList.add('in');
      else revealObserver.observe(el);
    });
    // 兜底：报告主体内的关键板块在短暂延迟后若仍不可见则强制显现
    setTimeout(() => {
      els.forEach(el => {
        if (!el.classList.contains('in') && el.getBoundingClientRect().top < (window.innerHeight || 900) + 200) {
          el.classList.add('in');
        }
      });
    }, 350);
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

    artMe.style.backgroundImage = `url("${splashUrl(pickMe.id)}")`;
    artFoe.style.backgroundImage = `url("${splashUrl(pickFoe.id)}")`;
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
      const lvNow = r ? r.levels : null;
      const spikes = (champ.sp || []).map(s => `<span class="pill ${isFoe ? 'pill--red' : ''}">L${s.lv} ${esc(s.t)}</span>`).join('');
      const lanePills = champ.lanes.slice(0, 2).map(l => `<span class="pill pill--gold">${K.lanes[l]}</span>`).join('');
      const patch = E.patchFor(champ.id);
      const patchPill = patch ? `<span class="pill pill--gold">${E.patchList().patch} 更新公告有改动</span>` : '';
      info.innerHTML = `
        <div class="side-info-head">
          <img class="side-info-icon" src="${iconUrl(champ.id)}" alt="${esc(champ.name)}" loading="lazy" onerror="this.style.display='none'">
          <div class="side-info-id">
            <span class="side-info-tag">${isFoe ? '对线英雄 · 对手选择' : '我方英雄 · 我的选择'}</span>
            <div class="side-info-name">${esc(champ.name)}</div>
            <div class="side-info-title">${esc(champ.title)}</div>
          </div>
        </div>
        <div class="side-info-pills">
          ${lanePills}
          <span class="pill ${isFoe ? 'pill--red' : ''}">${cls.name}</span>
          <span class="pill pill--muted">${DMG_TEXT[champ.dmg] || ''}伤害</span>
          ${patchPill}
        </div>
        <div class="side-info-pills">${spikes}</div>
        <button class="side-info-change" type="button" data-change="${side}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 0 1 13.6-5.6L20 8M20 4v4h-4M20 12a8 8 0 0 1-13.6 5.6L4 16M4 20v-4h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          更换英雄
        </button>`;
      void lvNow;
    });

    const statusBox = $('#stage-status');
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
        statusBox.classList.remove('ready');
        const who = !state.meSup && !state.foeSup ? '我方与对手的搭档' : (!state.meSup ? '我方搭档' : '对手搭档');
        statusText.textContent = `双人路 2v2 · 已选 ${state.me.name} 与 ${state.foe.name}，请继续选择${who}（射手 + 辅助 组成双人组）`;
      } else if (duoOn) {
        const my = assignPair(state.me, state.meSup, 'me', 'meSup'), fo = assignPair(state.foe, state.foeSup, 'foe', 'foeSup');
        statusBox.classList.add('ready');
        statusText.textContent = `已就位 · 下路 2v2 双人组：${my.adc.name} + ${my.sup.name} vs ${fo.adc.name} + ${fo.sup.name} · 下方已生成 2v2 数据、配置与 Counter 报告`;
      } else {
        statusBox.classList.add('ready');
        statusText.textContent = `已就位 · ${r.laneName}对位（${r.laneFormat}）· 下方已生成开局 1 分钟速览、OP.GG 数据、推荐配置与 Counter 对位，下滑查看`;
      }
    } else {
      statusBox.classList.remove('ready');
      if (duoOn) {
        if (state.me && !state.meSup) statusText.textContent = `双人路 2v2 · 已选 ${state.me.name}（${roleZh(state.me)}），请选择搭档`;
        else if (state.foe && !state.foeSup) statusText.textContent = `双人路 2v2 · 已选对手 ${state.foe.name}（${roleZh(state.foe)}），请选择其搭档`;
        else if (state.me) statusText.textContent = `双人路 2v2 · 已选 ${state.me.name}，请继续选择对线英雄与双方搭档`;
        else statusText.textContent = '已选双人路 · 按顺序选择我方射手/辅助、对手射手/辅助（共 4 位英雄）';
      }
      else if (state.laneOverride && state.me) statusText.textContent = `分路：${laneChipLabel(state.laneOverride)} · 已选 ${state.me.name}，再选择对线英雄即可生成报告`;
      else if (state.laneOverride && state.foe) statusText.textContent = `分路：${laneChipLabel(state.laneOverride)} · 已选对线英雄 ${state.foe.name}，再选择你的英雄`;
      else if (state.laneOverride) statusText.textContent = `已选分路：${laneChipLabel(state.laneOverride)} · 点击左右两侧选择双方英雄`;
      else if (state.me) statusText.textContent = `已选择 ${state.me.name}，再选择对线英雄即可生成报告（也可先选上方分路）`;
      else if (state.foe) statusText.textContent = `已选择对线英雄 ${state.foe.name}，再选择你的英雄`;
      else statusText.textContent = '① 选择对位分路 → ② 点击左右两侧选择双方英雄，支持分路、职业筛选与搜索';
    }
  }

  /* ---------------- 英雄卡片 ---------------- */
  function cardHtml(c, opts) {
    opts = opts || {};
    const patch = E.patchFor(c.id);
    const cls = K.classes[c.cls];
    const used = !!opts.used;
    return `
      <div class="champ-card${opts.picker ? ' champ-card--picker' : ''}${used ? ' champ-card--used' : ''}" data-id="${c.id}" ${opts.attr || 'data-open'}="${c.id}" tabindex="0" role="button" aria-label="${esc(c.name)} ${esc(c.title)}${used ? ' 已被选择' : ''}">
        <div class="champ-card-media">
          <img src="${loadingUrl(c.id)}" alt="${esc(c.name)}" loading="lazy" ${fallbackAttr(c.id)}>
          <div class="champ-card-badges"><span class="cc-lane">${laneShort(c)}</span></div>
          ${patchBadge(c.id)}
          ${c.curated ? '<span class="cc-curated">精选</span>' : ''}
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
        const cls = K.classes[c.cls];
        const laneText = c.lanes.map(l => K.lanes[l]).join(' ') + ' ' + c.lanes.map(l => l === 'bot' ? 'adc' : (l === 'top' ? '上单' : (l === 'mid' ? '中单' : (l === 'support' ? '辅助' : '打野')))).join(' ');
        const hay = [c.name, c.title, c.id, aliasText(c), cls.name, cls.short, laneText].join(' ').toLowerCase();
        const words = s.split(/\s+/).filter(Boolean);
        if (!words.every(w => hay.includes(w))) return false;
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
    const pickedIds = ['me', 'foe', 'meSup', 'foeSup'].filter(s => s !== side && state[s]).map(s => state[s].id);
    const otherId = pickedIds.length ? pickedIds[0] : null;
    $('#picker-lanes').innerHTML = laneTabsHtml(pickerState, 'plane');
    $('#picker-classes').innerHTML = classChipsHtml(pickerState, 'pcls');
    const q = pickerState.query.trim();
    const list = filterList(null, pickerState).filter(c => !pickedIds.includes(c.id));
    let html = '';
    if (!q && pickerState.lane === 'all' && pickerState.cls === 'all') {
      const recent = getRecent().map(id => E.champMap[id]).filter(Boolean).filter(c => !pickedIds.includes(c.id));
      if (recent.length) {
        html += `<div class="picker-section-label">最近使用</div>` + recent.map(c => cardHtml(c, { picker: true })).join('');
      }
      html += `<div class="picker-section-label">全部英雄 · ${list.length}</div>` + list.map(c => cardHtml(c, { picker: true })).join('');
    } else {
      html += list.length ? list.map(c => cardHtml(c, { picker: true })).join('') : `<div class="picker-empty">没有找到匹配「${esc(q)}」的英雄，换个关键词或筛选条件试试。</div>`;
    }
    $('#picker-grid').innerHTML = html;
    const panel = picker.querySelector('.modal-panel');
    if (panel) panel.scrollTop = 0;
    const cnt = $('#picker-count');
    cnt.textContent = `共 ${list.length} 位英雄${pickerState.lane !== 'all' ? ' · ' + K.lanes[pickerState.lane] : ''}${pickerState.cls !== 'all' ? ' · ' + K.classes[pickerState.cls].name : ''}${q ? ' · 搜索“' + q + '”' : ''}${pickedIds.length ? ' · 已选英雄不可重复' : ''}`;
    $('#picker-clear').hidden = !q;
  }

  function openPicker(side) {
    pickerState.side = side;
    const isPartner = side === 'meSup' || side === 'foeSup';
    const main = side === 'meSup' ? state.me : (side === 'foeSup' ? state.foe : null);
    // 主英雄：按已选分路筛选；搭档：自动按相对位置筛选（射手配辅助、辅助配射手）
    pickerState.lane = isPartner ? partnerLaneFor(main) : (state.laneOverride || 'all');
    pickerState.cls = 'all'; pickerState.query = '';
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

  /* ---------------- 英雄详情 ---------------- */
  function renderDetail(id) {
    const c = E.champMap[id];
    if (!c) return;
    const cls = K.classes[c.cls];
    const patch = E.patchFor(id);
    const lvCells = E.levels.map((L, i) => {
      const isSp = (c.sp || []).some(s => s.lv === L.lv);
      return `<div class="detail-lv-item${isSp ? ' is-spike' : ''}">
        <b>${L.short}${isSp ? ' ★' : ''}</b><strong>${powerOf(c, i)}</strong>
        <div class="detail-lv-bar"><i style="width:${powerOf(c, i)}%"></i></div>
      </div>`;
    }).join('');
    const spHtml = (c.sp || []).map(s => `<div class="detail-sp-item"><b>L${s.lv} ${esc(s.t)}</b>${esc(s.d)}</div>`).join('');
    const b = c.build;
    const patchHtml = patch ? `
      <div class="detail-sec"><h4>版本更新公告 <small>${esc(E.patchList().patch)} 版本 · 该英雄改动</small></h4>
        <div class="detail-patch">
          ${patch.changes.map(ch => `<div class="patch-change"><i class="d-${ch.dir}">${DIR_ICON[ch.dir] || '•'}</i><span><b>${esc(ch.abilityZh || ch.ability)}</b>${esc(ch.textZh || ch.text)}</span></div>`).join('')}
        </div>
      </div>` : '';
    const mChamp = META && META.champions && META.champions[c.id];
    const dItemChip = id => { const n = itemName(id); return `<span class="item-chip" title="${esc(n)}"><img src="${ddItemIcon(id)}" alt="${esc(n)}" loading="lazy" onerror="this.style.display='none'"><em>${esc(n)}</em></span>`; };
    const metaHtml = mChamp ? `<div class="detail-sec">
      <h4>OP.GG 数据与推荐配置 <small>${esc(META.region)} · ${esc(META.tier)} · 版本 ${esc(META.patch)} · 按分路列出</small></h4>
      <div class="detail-og">
        ${['top', 'jungle', 'mid', 'adc', 'support'].filter(p => mChamp[p]).map(p => {
          const m = mChamp[p];
          const runeTxt = m.rune ? (m.rune.ids || []).map(id => runeName(id)).filter(Boolean).join(' / ') : '';
          return `<div class="detail-og-row">
            <div class="detail-og-pos"><b>${POS_ZH[p]}</b><span class="og-tier og-tier--${m.tier}">${TIER_LABEL[m.tier] || 'T?'}</span><small>同位置第 ${m.rank || '—'} 名</small></div>
            <div class="detail-og-stats"><span>胜率 <b>${pctTxt(m.win)}</b></span><span>登场率 <b>${pctTxt(m.pick)}</b></span><span>禁用率 <b>${pctTxt(m.ban)}</b></span></div>
            <div class="detail-og-info">
              ${runeTxt ? `<div class="detail-og-line"><span>符文</span><b>${esc(runeTxt)}</b></div>` : ''}
              ${m.spells && m.spells[0] ? `<div class="detail-og-line"><span>召唤师技能</span><span class="spell-chips">${m.spells[0].s.map(k => `<span class="spell-chip"><img src="${ddSpellIcon(k)}" alt="" loading="lazy" onerror="this.style.display='none'"><b>${esc(spellName(k))}</b></span>`).join('')}</span></div>` : ''}
              ${m.skill ? `<div class="detail-og-line"><span>技能加点</span><b>主升 ${esc((m.skill.max || '').split(' > ').join(' › '))} · 前三级 ${esc(m.skill.first3 || '')}</b></div>` : ''}
              ${(m.starter || m.boots || m.core) ? `<div class="detail-og-line"><span>出装</span><div class="item-icons">${(m.starter ? m.starter.ids : []).map(dItemChip).join('')}<span class="item-arrow">→</span>${(m.boots ? m.boots.ids : []).map(dItemChip).join('')}<span class="item-arrow">→</span>${(m.core && m.core[0] ? m.core[0].ids : []).map(dItemChip).join('')}</div></div>` : ''}
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>` : '';
    $('#detail-body').innerHTML = `
      <div class="detail-hero" style="background-image:url('${splashUrl(c.id)}')">
        <div class="detail-hero-in">
          <div class="detail-name" id="detail-name">${esc(c.name)}</div>
          <div class="detail-title">${esc(c.title)}</div>
          <div class="detail-pills">
            ${c.lanes.map(l => `<span class="pill pill--gold">${K.lanes[l]}</span>`).join('')}
            <span class="pill">${cls.name}</span>
            <span class="pill pill--muted">${DMG_TEXT[c.dmg] || ''}伤害</span>
            <span class="pill pill--muted">射程 ${c.range}</span>
            ${c.curated ? '<span class="pill pill--gold">✦ 精选画像</span>' : ''}
            ${patch ? `<span class="pill pill--gold">${esc(E.patchList().patch)} 更新公告有改动</span>` : ''}
          </div>
        </div>
      </div>
      <div class="detail-body">
        <div class="detail-sec">
          <h4>分等级 1v1 强度 <small>L1 / L2 / L3 / L6 / L11 / L16 · ★ 为质变等级</small></h4>
          <div class="detail-lv">${lvCells}</div>
          <div class="detail-sp">${spHtml}</div>
        </div>
        ${metaHtml}
        <div class="detail-sec">
          <h4>英雄通用出装画像 <small>非分路推荐：仅作英雄通用参考${c.lanes.includes('jungle') ? '（打野英雄请以上方 OP.GG 打野推荐或对位报告 03 配置为准，打野不买多兰）' : '；实战请以上方 OP.GG 分路推荐或对位报告 03 配置为准'}</small></h4>
          <div class="detail-build">
            <div class="build-col">
              <div class="build-col-title"><span>Ⅰ</span>出门装</div>
              <div class="build-item"><div class="build-item-n">${esc(b.start.n)}</div><div class="build-item-d">${esc(b.start.d)}</div></div>
              <div class="build-col-title" style="margin-top:12px"><span>Ⅱ</span>第一次回家小件</div>
              <div class="build-item"><div class="build-item-n">${esc(b.recall.n)}</div><div class="build-item-d">${esc(b.recall.d)}</div></div>
              <div class="boots-line"><b>鞋子：</b>${esc(b.boots)}</div>
            </div>
            <div class="build-col">
              <div class="build-col-title"><span>★</span>成装顺序 · 装备质变点</div>
              ${b.core.map((it, i) => `<div class="build-item${i === 0 ? ' build-item--spike' : ''}"><div class="build-item-n">${esc(it.n)}${i === 0 ? '<span class="build-item-tag">质变点</span>' : ''}</div><div class="build-item-d">${esc(it.d)}</div></div>`).join('')}
            </div>
          </div>
          <div class="counter-grid">
            ${[['vsAd', '针对高 AD / 普攻'], ['vsAp', '针对高 AP'], ['vsCC', '针对强控制'], ['vsHeal', '针对高回复']].map(([k, label]) => `<div class="counter-card"><div class="counter-k">${label}</div><div class="counter-n">${esc(b[k].n)}</div><div class="counter-d">${esc(b[k].d)}</div></div>`).join('')}
          </div>
        </div>
        <div class="detail-sec">
          <h4>对线技巧 <small>本命要点 · 核心连招 · 召唤师技能</small></h4>
          <ul class="detail-list">
            ${(c.tips || []).map(t => `<li><span>${esc(t)}</span></li>`).join('')}
            <li><span><b style="color:var(--gold-2)">核心连招：</b>${esc(c.combo || '—')}</span></li>
            <li><span><b style="color:var(--gold-2)">推荐召唤师技能：</b>${esc(c.sum || '闪现 + 引燃/传送')} · <b style="color:var(--gold-2)">参考出装：</b>${esc(c.core || '—')}</span></li>
          </ul>
        </div>
        ${patchHtml}
        <div class="detail-actions">
          <button type="button" class="btn btn--gold" data-set-side="me">设为我的英雄</button>
          <button type="button" class="btn" data-set-side="foe">设为对线英雄</button>
          <button type="button" class="btn" data-close-detail="1">关闭</button>
        </div>
      </div>`;
    $('#detail-body').scrollTop = 0;
    const panel = detail.querySelector('.detail-panel');
    if (panel) panel.scrollTop = 0;
  }

  function openDetail(id, ctx) {
    if (!E.champMap[id]) return;
    detailState = { id, ctx: ctx || (pickerOpen ? pickerState.side : null) };
    renderDetail(id);
    detail.hidden = false;
    detailOpen = true;
    document.body.style.overflow = 'hidden';
  }
  function closeDetail() {
    detail.hidden = true; detailOpen = false;
    if (!pickerOpen) document.body.style.overflow = '';
  }
  function applyPick(side, id) {
    const champ = E.champMap[id];
    if (!champ) return;
    const others = ['me', 'foe', 'meSup', 'foeSup'].filter(s => s !== side && state[s]);
    if (others.some(c => c.id === id)) { toast('当前双方阵容已选择该英雄，不能重复选择'); return; }
    state[side] = champ;
    pushRecent(id);
    closeDetail();
    renderStage();
    updateUrl();
    const rr = analyzeNow();
    const duoNow = state.laneOverride ? isDuoLane(state.laneOverride) : (rr ? isDuoLane(rr.lane) : false);
    if (duoNow) {
      const order = ['me', 'meSup', 'foe', 'foeSup'];
      const next = order.find(s => !state[s]);
      if (next) {
        const nextLabel = { me: '你的英雄', meSup: '我方搭档', foe: '对线英雄', foeSup: '对手搭档' }[next];
        toast(`已选择 ${champ.name}（${roleZh(champ)}），请继续选择${nextLabel}`);
        openPicker(next);
        return;
      }
    } else {
      const otherSide = side === 'me' ? 'foe' : 'me';
      if (!state[otherSide]) {
        toast(`已选择 ${champ.name}，请继续选择${otherSide === 'foe' ? '对线英雄' : '你的英雄'}`);
        openPicker(otherSide);
        return;
      }
    }
    if (pickerOpen) closePicker();
    runAnalysis({ scroll: true });
  }

  /* ---------------- 对位报告 ---------------- */
  function updateUrl() {
    const url = new URL(location.href);
    if (state.me && state.foe) {
      url.searchParams.set('me', state.me.id); url.searchParams.set('vs', state.foe.id);
      const r = analyzeNow();
      const ln = state.laneOverride || (r ? r.lane : null);
      if (ln) url.searchParams.set('lane', ln); else url.searchParams.delete('lane');
      if (ln && isDuoLane(ln)) {
        if (state.meSup) url.searchParams.set('ms', state.meSup.id); else url.searchParams.delete('ms');
        if (state.foeSup) url.searchParams.set('fs', state.foeSup.id); else url.searchParams.delete('fs');
      } else { url.searchParams.delete('ms'); url.searchParams.delete('fs'); }
    } else {
      url.searchParams.delete('me'); url.searchParams.delete('vs');
      url.searchParams.delete('ms'); url.searchParams.delete('fs');
      if (state.laneOverride) url.searchParams.set('lane', state.laneOverride); else url.searchParams.delete('lane');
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
          <div class="lvl-bars">
            <div class="lvl-bar lvl-bar--me"><span class="lvl-name">${esc(A.name)}</span><div class="lvl-track"><i data-w="${row.aPow}"></i></div><b>${row.aPow}</b></div>
            <div class="lvl-bar lvl-bar--foe"><span class="lvl-name">${esc(B.name)}</span><div class="lvl-track"><i data-w="${row.bPow}"></i></div><b>${row.bPow}</b></div>
          </div>
          <p class="lvl-advice">${esc(row.advice)}</p>
          ${row.note ? `<p class="lvl-note">${esc(row.note)}</p>` : ''}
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

    /* 双人路但未选齐双方搭档：提示补齐 4 人 2v2 阵容 */
    if (isDuoLane(r.lane) && !(state.meSup && state.foeSup)) {
      const pickBox = (c, slotKey, addSide, addText, isFoeSide) => c
        ? `<span class="duo-pick is-picked${isFoeSide ? ' is-foe' : ''}"><img src="${iconUrl(c.id)}" alt="${esc(c.name)}" loading="lazy"><b>${esc(c.name)}</b><em>${esc(roleZh(c))}</em></span>`
        : `<button class="duo-pick duo-pick--add" type="button" data-open-partner="${slotKey}">${esc(addText)}</button>`;
      const meSupRole = partnerLaneFor(state.me) === 'support' ? '辅助' : '射手';
      const foeSupRole = partnerLaneFor(state.foe) === 'support' ? '辅助' : '射手';
      reportBody.innerHTML = `
        <div class="report-head reveal">
          <div>
            <div class="eyebrow"><i></i>双人路 2v2 对位报告<i></i></div>
            <h2 class="report-title">${esc(A.name)}<i>VS</i>${esc(B.name)}</h2>
            <div class="report-meta">
              <span class="pill pill--gold">${r.laneName} · 双人路 2v2</span>
              <span class="pill pill--muted">需要补齐双方搭档</span>
              <span class="pill pill--muted">S16 · ${VERSION}</span>
              ${E.patchList().patch ? `<span class="pill pill--gold">版本 ${esc(E.patchList().patch)}</span>` : ''}
            </div>
            ${laneSwitch}
          </div>
        </div>
        <section class="duo-prompt reveal">
          <div class="sec-bar"><span class="step-tag">!</span><div><b>双人路是 2v2 对位：请先补齐双方搭档</b><span>下路要把“我方射手 + 我方辅助”和“对手射手 + 对手辅助”放在一起比较，才能生成 2v2 双人组数据、组合克制与整体打法。</span></div></div>
          <div class="duo-prompt-slots">
            <div class="duo-prompt-side duo-prompt-side--me">
              <span class="duo-prompt-k">我方组合</span>
              <div class="duo-prompt-picks">
                ${state.me ? `<span class="duo-pick is-picked"><img src="${iconUrl(state.me.id)}" alt="${esc(state.me.name)}" loading="lazy"><b>${esc(state.me.name)}</b><em>${esc(roleZh(state.me))}</em></span>` : '<span class="duo-pick">未选择我方英雄</span>'}
                <span class="duo-prompt-plus">+</span>
                ${pickBox(state.meSup, 'meSup', 'me', `＋ 选择我方${meSupRole}搭档`, false)}
              </div>
            </div>
            <span class="duo-prompt-vs">VS</span>
            <div class="duo-prompt-side duo-prompt-side--foe">
              <span class="duo-prompt-k">对手组合</span>
              <div class="duo-prompt-picks">
                ${state.foe ? `<span class="duo-pick is-picked is-foe"><img src="${iconUrl(state.foe.id)}" alt="${esc(state.foe.name)}" loading="lazy"><b>${esc(state.foe.name)}</b><em>${esc(roleZh(state.foe))}</em></span>` : '<span class="duo-pick">未选择对手英雄</span>'}
                <span class="duo-prompt-plus">+</span>
                ${pickBox(state.foeSup, 'foeSup', 'foe', `＋ 选择对手${foeSupRole}搭档`, true)}
              </div>
            </div>
          </div>
        </section>`;
      return;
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
          <div class="prow"><span class="prow-label">抓人节奏</span><span class="prow-val">${esc(j.gank)}</span></div>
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
          <div class="duo-partners-title">${d.role === '辅助' ? '最佳 ADC 搭档' : '最佳辅助搭档'}（理想组合）</div>
          <ul class="partner-list">${d.partners.map(partnerHtml).join('')}</ul>
        </div>`;
      };
      const rules5 = [
        '抢 2 级：和辅助一起 A 第一波兵，谁先到 2 级谁先多两个技能——这是下路全场最早的击杀窗口，抢到就压，抢不到就退塔前。',
        '换血公式：辅助先手控住 / 消耗到对手 ADC → ADC 立刻跟伤害 + 引燃；ADC 永远站在辅助身后一个身位，别越过辅助贪点。',
        '兵线三选一：想压就推线吃镀层；想稳就把线控在己方塔前；小龙刷新前 30 秒务必把兵线推出去再回城落位。',
        '防 3 级抓下：对面打野红开约 3:00-3:30 可能抓下，河道草和三角草必须有眼；没视野不压线过河道，血少直接回家。',
        '组合克制：硬开克消耗软辅，法辅消耗克短手硬开，软辅保护克刺客突进——先看清对面辅助类型，再决定是压在塔前还是缩在塔后。'
      ];
      laneExtra = `
        <h3 class="sec-title reveal">双人路组合与 2v2 打法 <small>${esc(r.laneInfo.name)}是双人路：ADC + 辅助 · 抢 2 级 · 组合搭配 · 克制关系</small></h3>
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
      const spikes = (c.sp || []).map(s => `<span class="chip${isFoe ? ' chip--foe' : ''}">L${s.lv} ${esc(s.t)}</span>`).join('');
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

    /* ---------- 开局 1 分钟速览 ---------- */
    const lvOf = lv => r.levels.find(x => x.lv === lv);
    const strongLv = r.levels.filter(x => x.winner === 'me');
    const foeLv = r.levels.filter(x => x.winner === 'foe');
    const evenLv = r.levels.filter(x => x.winner === 'even');
    const rangeGap = A.range - B.range;
    const rA = A.range > 300, rB = B.range > 300;
    const rangeShort = (rA && rB && Math.abs(rangeGap) >= 25)
      ? `（${rangeGap > 0 ? A.name : B.name} 远 ${Math.abs(rangeGap)} 码：${rangeGap > 0 ? '卡在 ' + (B.range + 15) + '-' + A.range + ' 码补刀偷点，对手往前一步你退一步再回头点' : '别站进对手 ' + B.range + ' 码射程里补刀，等其技能或补刀僵直再上前'}）`
      : (rA && !rB ? `（你远程 ${A.range} 码打他近战 ${B.range} 码：站兵后消耗，他贴脸就退，保持 ${Math.max(120, A.range - B.range - 80)} 码以上）` : (!rA && rB ? `（对手远程 ${B.range} 码、你近战 ${A.range} 码：贴兵线两侧走，等他交完消耗技能再贴脸打一套）` : `（双方近战：抢先手打一套技能就后撤，别站桩对 A）`));
    const mainWarn = (r.watch[0] || '') + (r.curated && r.curated.mine && r.curated.mine[0] ? ' ' + r.curated.mine[0] : '');
    const isJg = r.lane === 'jungle';
    const quickItems = [];
    if (r.jungle) {
      quickItems.push({ k: '开局', t: `${A.name} ${r.jungle.A.start}：${r.jungle.A.clear}；${B.name} ${r.jungle.B.start}：${r.jungle.B.clear}。3:30 河蟹是第一节奏点。` });
    } else if (r.lane === 'mid') {
      quickItems.push({ k: '线权', t: '中路短线：先用技能清后排兵抢线权，清完往河道/边路靠 3-5 秒；两侧草丛插真眼，别无视野越过河道中线。' });
    } else {
      quickItems.push({ k: '兵线', t: '上路长线：前 3 级把兵线控在己方半场，抢 2 级压一波；3 级前河道/三角草插眼防打野第一波抓上。' });
    }
    const lvQuick = lv => {
      const row = lvOf(lv);
      if (!row) return '';
      return row.note ? `${row.advice} 【精校要点：${row.note}】` : row.advice;
    };
    quickItems.push(
      { k: '1 级', t: lvQuick(1) },
      { k: '2 级', t: lvQuick(2) },
      { k: '3 级', t: lvQuick(3) },
      { k: '6 级', t: lvQuick(6) },
      { k: '首件成装', t: `${myItem.og ? 'OP.GG 同分路' : '通用参考'}：你「${myItem.n}」——${myItem.d}；对手「${foeItem.n}」——${foeItem.d}` },
      { k: '最需注意', t: mainWarn || (r.textbook.find(x => /换血|野区遭遇/.test(x.t)) || {}).d || '' }
    );
    const lvChip = (x, isFoe) => `<span class="chip${isFoe ? ' chip--foe' : ''}" title="当前分路强度对比 ${x.aPow}:${x.bPow}">${x.short} ${esc(x.who.replace(A.name + ' ', '').replace(B.name + ' ', ''))} ${x.aPow}:${x.bPow}</span>`;
    const oddsSourceTxt = r.directOpgg && r.directOpgg.games >= 15
      ? `综合倾向（融合等级曲线与 OP.GG 翡翠+ ${r.directOpgg.games} 场直接对位胜率 ${pctTxt(r.directOpgg.win)}）`
      : '理论推演倾向（基于逐级强度与英雄原型，OP.GG 暂无直接样本）';
    const quickHtml = `
      <section class="quick reveal">
        <div class="sec-bar sec-bar--quick"><span class="step-tag">01</span><div><b>开局 1 分钟速览</b><span>对局加载时先看这里：谁强、怎么打、带什么、先出什么</span></div></div>
        <div class="quick-top">
          <div class="quick-verdict quick-verdict--${r.verdict.k}">
            <div class="quick-kicker">${esc(r.laneName)} · ${esc(r.laneFormat)} · 综合判定（${esc(A.name)} 视角）</div>
            <div class="quick-title">${r.verdict.t}</div>
            <div class="quick-sub">${esc(r.verdict.sub)}</div>
            <div class="odds">
              <div class="odds-names"><span>${esc(A.name)}</span><span>${esc(B.name)}</span></div>
              <div class="odds-bar"><div class="odds-fill" data-w="${r.winRate}"></div><div class="odds-mid"></div></div>
              <div class="odds-nums"><span>${r.winRate}%</span><span>${100 - r.winRate}%</span></div>
              <div class="odds-note">${esc(oddsSourceTxt)}</div>
            </div>
            <p class="quick-summary">${esc(r.summary)}</p>
            ${r.dataNote ? `<div class="quick-datanote">${esc(r.dataNote)}</div>` : ''}
          </div>
          <div class="quick-facts">
            <div class="quick-fact"><span>${isJg ? '你的强势节奏点' : '你的强势等级'}</span><div class="spike-chips">${strongLv.length ? strongLv.map(x => lvChip(x, false)).join('') : `<span class="chip chip--mute">${isJg ? '无前期节奏优势，靠刷野与反蹲' : '无 1v1 优势等级，靠节奏与团战'}</span>`}</div></div>
            <div class="quick-fact"><span>${isJg ? '对手强势节奏点' : '对手强势等级'}</span><div class="spike-chips">${foeLv.length ? foeLv.map(x => lvChip(x, true)).join('') : '<span class="chip chip--mute">对手没有明显强势等级</span>'}</div></div>
            <div class="quick-fact"><span>${isJg ? '节奏质变点' : '质变等级'}</span><div class="quick-fact-text">${esc(A.name)}：${(A.sp || []).map(s => 'L' + s.lv + ' ' + s.t).join('、') || 'L6'}　｜　${esc(B.name)}：${(B.sp || []).map(s => 'L' + s.lv + ' ' + s.t).join('、') || 'L6'}</div></div>
            ${isJg
              ? `<div class="quick-fact"><span>野区开局与单挑</span><div class="quick-fact-text">${esc(A.name)} 开局 ${esc(r.jungle.A.start)}（${esc(r.jungle.A.clear)}）　｜　${esc(B.name)} 开局 ${esc(r.jungle.B.start)}（${esc(r.jungle.B.clear)}）</div></div>`
              : `<div class="quick-fact"><span>${r.lane === 'mid' ? '线权与射程' : '射程对比'}</span><div class="quick-fact-text">${esc(A.name)} ${A.range} 码 vs ${esc(B.name)} ${B.range} 码${esc(rangeShort)}</div></div>`}
            <div class="quick-fact"><span>召唤师技能（${esc(r.laneName)}）</span><div class="quick-fact-text">你：${esc(mySum)}　｜　对手：${esc(foeSum)}</div></div>
            <div class="quick-fact"><span>装备质变点</span><div class="quick-fact-text">你出完「${esc(myItem.n)}」质变；对手出完「${esc(foeItem.n)}」质变，注意 ${esc(foeItem.n)} 成型的那一波别硬拼。</div></div>
            ${(r.patchA || r.patchB) ? `<div class="quick-fact"><span>版本改动</span><div class="spike-chips">${patchRow(A, r.patchA, false)}${patchRow(B, r.patchB, true)}</div></div>` : ''}
          </div>
        </div>
        <div class="quick-list">
          <div class="quick-list-title">开局 1 分钟速查 <small>按顺序看完即可开局：${esc(A.name)} 对 ${esc(B.name)} · ${esc(r.laneInfo.name)}${esc(r.laneFormat)}</small></div>
          ${quickItems.map((it, i) => `<div class="quick-item"><span class="quick-num">${i + 1}</span><span class="quick-k">${it.k}</span><span class="quick-v">${esc(it.t)}</span></div>`).join('')}
        </div>
      </section>`;

    /* ---------- 02 OP.GG 数据对比 ---------- */
    const metaLabel = META ? `${META.region} · ${META.tier} · 版本 ${META.patch}` : '';
    const ogCard = (c, m, isFoe) => {
      const cls = 'og-card' + (isFoe ? ' og-card--foe' : '');
      if (!m) return `<div class="${cls}">
        <div class="og-card-head"><img src="${iconUrl(c.id)}" alt="${esc(c.name)}" loading="lazy"><div><b>${esc(c.name)}</b><span>${esc(r.laneName)} · 暂无该分路 OP.GG 样本</span></div></div>
        <p class="og-nodata">OP.GG 本版本在${esc(r.laneName)}位置暂无 ${esc(c.name)} 的足够样本；本报告不会拿其他分路的符文/出装冒充，03 配置与结论按${esc(r.laneName)}打法单独推演。</p></div>`;
      const pos = POS_ZH[m._pos] || '';
      const stat = (label, val) => `<div class="og-stat"><span class="og-stat-k">${label}</span><div class="og-bar"><i style="width:${Math.max(4, Math.min(100, (val || 0) * 100))}%"></i></div><b>${pctTxt(val)}</b></div>`;
      return `<div class="${cls}">
        <div class="og-card-head">
          <img src="${iconUrl(c.id)}" alt="${esc(c.name)}" loading="lazy">
          <div><b>${esc(c.name)}</b><span>${esc(pos)} · 同位置第 <em>${m.rank || '—'}</em> 名</span></div>
          <span class="og-tier og-tier--${m.tier}">${TIER_LABEL[m.tier] || 'T?'}<small>${TIER_DESC[m.tier] || ''}</small></span>
        </div>
        <div class="og-stats">
          ${stat('胜率', m.win)}
          ${stat('登场率', m.pick)}
          ${stat('禁用率', m.ban)}
        </div>
      </div>`;
    };
    const ogSection = `<section class="og-section reveal">
      <div class="sec-bar"><span class="step-tag">02</span><div><b>OP.GG 版本数据对比</b><span>${esc(metaLabel)} · 仅对比双方在${esc(r.laneName)}位置的梯度、胜率、登场率与禁用率</span></div><span class="og-badge">OP.GG</span></div>
      <div class="og-duel">${ogCard(A, mA, false)}${ogCard(B, mB, true)}</div>
    </section>`;

    /* ---------- 03 本局配置：符文 / 召唤师技能 / 加点 / 出装 ---------- */
    const setupCard = (c, m, isFoe, roleTag, lane) => {
      const ln = lane || r.lane;
      const cls = 'setup-card ' + (isFoe ? 'setup-card--foe' : 'setup-card--me');
      const headSpan = m
        ? `${esc(POS_ZH[m._pos] || '')} · ${TIER_LABEL[m.tier] || ''} · 胜率 ${pctTxt(m.win)}`
        : `${esc(POS_ZH[META_POS[ln]] || K.lanes[ln] || '')} · 暂无 OP.GG 样本`;
      const headBase = `<div class="setup-card-head"><img src="${iconUrl(c.id)}" alt="${esc(c.name)}" loading="lazy"><div><b>${esc(c.name)}</b><span>${headSpan}</span></div><span class="setup-side-tag">${roleTag || (isFoe ? '对线英雄' : '我方英雄')}</span></div>`;
      const buildRunesBlock = (runeData) => {
        if (!runeData) return '';
        const ps = styleInfo(runeData.ps), ss = styleInfo(runeData.ss);
        const chips = (runeData.ids || []).map(id => {
          const n = runeName(id), ic = runeIconPath(id);
          return n ? `<span class="rune-chip">${ic ? `<img src="${ic}" alt="${esc(n)}" loading="lazy" onerror="this.style.display='none'">` : ''}${esc(n)}</span>` : '';
        }).join('');
        const subMeta = runeData._fallback
          ? '主流参考配置'
          : `OP.GG 实时 · 登场率 ${pctTxt(runeData.pick)} · 胜率 ${pctTxt(runeData.win)}`;
        return `<div class="setup-sub">
          <div class="setup-subhead">符文 <small>${subMeta}</small></div>
          <div class="rune-line">
            ${ps ? `<span class="rune-style">${ps.i ? `<img src="${ddRuneIcon(ps.i)}" alt="" loading="lazy">` : ''}${esc(ps.n)}</span>` : ''}
            ${ps && ss ? '<span class="rune-plus">＋</span>' : ''}
            ${ss ? `<span class="rune-style rune-style--sub">${ss.i ? `<img src="${ddRuneIcon(ss.i)}" alt="" loading="lazy">` : ''}${esc(ss.n)}</span>` : ''}
          </div>
          <div class="rune-chips">${chips}</div>
        </div>`;
      };
      const fallbackRune = (window.LOL_RUNES_FALLBACK && window.LOL_RUNES_FALLBACK.get(c, ln)) || null;
      if (!m) {
        const sum = laneSummonTxt(c, null, ln);
        const st = laneStartInfo(c, null, ln);
        const rc = laneRecallInfo(c, null, ln);
        const cores = laneCoreItems(c, null, 4);
        return `<div class="${cls}">${headBase}${buildRunesBlock(fallbackRune)}
          <div class="setup-sub"><div class="setup-subhead">${ln === 'jungle' ? '打野通用开局（不买多兰）' : '画像推荐配置'} · 该分路 OP.GG 样本不足</div>
            <div class="setup-line"><span class="setup-k">召唤师技能</span><span class="setup-v">${esc(sum)}</span></div>
            <div class="setup-line"><span class="setup-k">出门装</span><span class="setup-v">${esc(st.n)}</span></div>
            <div class="setup-line"><span class="setup-k">第一次回家</span><span class="setup-v">${esc(rc.n)}</span></div>
            <div class="setup-line"><span class="setup-k">核心装参考</span><span class="setup-v">${esc(c.core || cores.join(' → '))}</span></div>
            <div class="setup-line"><span class="setup-k">核心连招</span><span class="setup-v">${esc(c.combo || '—')}</span></div>
          </div></div>`;
      }
      const runesHtml = buildRunesBlock(m.rune || fallbackRune);
      const spellsHtml = m.spells && m.spells.length ? `<div class="setup-sub"><div class="setup-subhead">召唤师技能</div>
        ${m.spells.map((sp, i) => `<div class="spell-line"><div class="spell-chips">${(sp.s || []).map(k => `<span class="spell-chip"><img src="${ddSpellIcon(k)}" alt="${esc(spellName(k))}" loading="lazy" onerror="this.style.display='none'"><b>${esc(spellName(k))}</b></span>`).join('')}</div><span class="rate">${i === 0 ? '主流' : '备选'} · 登场率 ${pctTxt(sp.pick)} · 胜率 ${pctTxt(sp.win)}</span></div>`).join('')}
      </div>` : '';
      let skillHtml = '';
      if (m.skill) {
        const order = (m.skill.max || '').split(' > ');
        const seq = (m.skill.seq || '').split('');
        skillHtml = `<div class="setup-sub"><div class="setup-subhead">技能加点 <small>登场率 ${pctTxt(m.skill.pick)} · 胜率 ${pctTxt(m.skill.win)}</small></div>
          <div class="skill-main">主升 <b>${esc(order[0] || '—')}</b>${order[1] ? `<i>›</i>次升 <b>${esc(order[1])}</b>` : ''}${order[2] ? `<i>›</i>最后 <b>${esc(order[2])}</b>` : ''}<span class="skill-first">前三级 <b>${esc(m.skill.first3 || '')}</b></span></div>
          <div class="skill-seq">${seq.map((x, i) => `<b class="sk sk-${x}${i < 3 ? ' is-first' : ''}" title="第 ${i + 1} 级">${x}</b>`).join('')}</div>
        </div>`;
      }
      const itemChip = id => { const n = itemName(id); return `<span class="item-chip" title="${esc(n)}"><img src="${ddItemIcon(id)}" alt="${esc(n)}" loading="lazy" onerror="this.style.display='none'"><em>${esc(n)}</em></span>`; };
      const itemRow = (label, row, rate) => row && row.ids && row.ids.length ? `<div class="item-line"><span class="item-k">${label}</span><div class="item-icons">${row.ids.map(itemChip).join('')}</div>${rate ? `<span class="rate">${rate}</span>` : ''}</div>` : '';
      const coreIds = (m.core && m.core[0] && m.core[0].ids) || [];
      const fourthIds = (m.fourth || []).filter(id => !coreIds.includes(id));
      const buildHtml = (m.starter || m.boots || m.core) ? `<div class="setup-sub"><div class="setup-subhead">出装路线</div>
        ${itemRow('出门装', m.starter, m.starter ? `登场率 ${pctTxt(m.starter.pick)} · 胜率 ${pctTxt(m.starter.win)}` : '')}
        ${itemRow('鞋子', m.boots, m.boots ? `登场率 ${pctTxt(m.boots.pick)} · 胜率 ${pctTxt(m.boots.win)}` : '')}
        ${m.core && m.core[0] ? itemRow('核心三件套', m.core[0], `登场率 ${pctTxt(m.core[0].pick)} · 胜率 ${pctTxt(m.core[0].win)}`) : ''}
        ${fourthIds.length ? `<div class="item-line"><span class="item-k">第四件备选</span><div class="item-icons">${fourthIds.map(id => itemChip(id)).join('')}</div></div>` : ''}
      </div>` : '';
      return `<div class="${cls}">${headBase}${runesHtml}${spellsHtml}${skillHtml}${buildHtml}</div>`;
    };
    const setupSection = `<section class="setup reveal">
      <div class="sec-bar"><span class="step-tag">03</span><div><b>本局配置 · 直接照抄</b><span>双方已按当前分路匹配 OP.GG 主流符文、召唤师技能、技能加点与出装</span></div><span class="og-badge">OP.GG</span></div>
      <div class="setup-grid">${setupCard(A, mA, false, null, r.lane)}${setupCard(B, mB, true, null, r.lane)}</div>
      <p class="setup-note">说明：符文、技能加点与装备为 OP.GG 当前版本${esc(r.laneName)}位置使用率最高的主流方案；若某英雄在该分路样本不足，会显示${esc(r.laneName)}通用开局提示（例如打野必带惩戒、买打野宠物、不买多兰），不会拿其他分路的配置冒充。</p>
    </section>`;

    /* ---------- 04 Counter 对位与换人建议 ---------- */
    const directA = (() => {
      const find = (m, id, invert) => {
        if (!m) return null;
        const w = (m.weak || []).find(x => x.id === id);
        if (w) return { win: invert ? 1 - w.win : w.win, games: w.games };
        const s = (m.strong || []).find(x => x.id === id);
        if (s) return { win: invert ? 1 - s.win : s.win, games: s.games };
        return null;
      };
      return find(mA, B.id, false) || find(mB, A.id, true);
    })();
    const directHtml = directA
      ? `<div class="og-direct ${directA.win >= 0.5 ? 'is-good' : 'is-bad'}"><b>直接对位数据</b><span>OP.GG 统计：${esc(A.name)} 对 ${esc(B.name)} 的历史对位胜率为 <strong>${pctTxt(directA.win)}</strong>（${directA.games || '—'} 场样本）→ ${directA.win >= 0.5 ? `${esc(A.name)} 在对位中占优，可按速览主动换血` : `${esc(B.name)} 在对位中占优，前期以保血发育、呼叫打野为主`}</span></div>`
      : `<div class="og-direct og-direct--none"><b>直接对位数据</b><span>OP.GG 当前分路暂未收录这两位英雄的直接对位样本，可参考 01 速览判定以及下方双方克制链。</span></div>`;
    const counterCard = (title, sub, list, mode) => {
      const items = (list || []).slice(0, 5);
      const good = mode === 'beat-foe' || mode === 'good-me';
      const rateLabel = mode === 'foe-good' ? `${esc(B.name)} 胜率` : (mode === 'beat-foe' ? `${esc(B.name)} 胜率` : `${esc(A.name)} 胜率`);
      return `<div class="og-counter-card og-counter-card--${mode}">
        <div class="og-counter-head"><b>${title}</b><span>${sub}</span></div>
        ${items.length ? items.map(x => {
          const ch = E.champMap[x.id];
          if (!ch) return '';
          return `<div class="og-counter-item">
            <img src="${iconUrl(ch.id)}" alt="${esc(ch.name)}" loading="lazy" onerror="this.style.display='none'">
            <div class="og-counter-info"><b>${esc(ch.name)}</b><span>${esc(ch.title)}</span></div>
            <span class="og-counter-rate ${good ? 'is-good' : 'is-bad'}"><small>${rateLabel}</small>${pctTxt(x.win)}</span>
            ${mode === 'beat-foe' ? `<button class="og-use" type="button" data-use-counter="${ch.id}">换我打</button>` : ''}
          </div>`;
        }).join('') : '<p class="og-nodata">当前分路样本不足，暂无该方向的对位数据。</p>'}
      </div>`;
    };
    const counterSection = `<section class="og-counters reveal">
      <div class="sec-bar"><span class="step-tag">04</span><div><b>Counter 对位 · 克制关系与换人建议</b><span>仅使用 OP.GG ${esc(r.laneName)}位置同分路对位统计（${esc(metaLabel)}）· 可直接点击「换我打」切换我方英雄</span></div><span class="og-badge">OP.GG</span></div>
      ${directHtml}
      ${(!mA && !mB)
        ? `<div class="og-direct og-direct--none"><b>同分路克制样本不足</b><span>OP.GG 本版本在${esc(r.laneName)}位置暂无 ${esc(A.name)} 与 ${esc(B.name)} 的足够样本，无法给出同分路克制链；这里不会用其他分路的数据替代，请以 01 速览、03 分路配置与深度教科书为准。</span></div>`
        : `<div class="og-counter-grid">
          ${counterCard(`克制 ${esc(B.name)} 的英雄`, `${esc(B.name)} 对位胜率越低越适合应对；点击「换我打」立即切换`, mB && mB.weak, 'beat-foe')}
          ${counterCard(`${esc(A.name)} 需要避开的克星`, `这些英雄对位 ${esc(A.name)} 时占优，遇到要稳线或换人`, mA && mA.weak, 'avoid-me')}
          ${counterCard(`${esc(A.name)} 好打的对手`, `${esc(A.name)} 对位这些英雄时胜率更高`, mA && mA.strong, 'good-me')}
          ${counterCard(`${esc(B.name)} 好打的英雄`, `${esc(B.name)} 对位这些英雄时占优，需留意对面换人与阵容搭配`, mB && mB.strong, 'foe-good')}
        </div>`}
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
            <div class="spike-group"><span class="spike-label">你的质变等级</span><div class="spike-chips">${(A.sp || []).map(s => `<span class="chip">L${s.lv} ${esc(s.t)}</span>`).join('') || '<span class="chip">L6 之后</span>'}</div></div>
            <div class="spike-group"><span class="spike-label">对手质变等级</span><div class="spike-chips">${(B.sp || []).map(s => `<span class="chip chip--foe">L${s.lv} ${esc(s.t)}</span>`).join('') || '<span class="chip chip--foe">L6 之后</span>'}</div></div>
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
      fold('01', '综合判定与对局解读', `${esc(r.laneName)}${esc(r.laneFormat)} · 胜率倾向 · 等级对比`, verdictHtml),
      fold('02', r.lane === 'jungle' ? `分路说明与野区对位 · ${esc(r.laneName)}${esc(r.laneFormat)}` : (r.lane === 'mid' ? `分路说明与线权拉扯 · ${esc(r.laneName)}${esc(r.laneFormat)}` : `分路说明与射程拉扯 · ${esc(r.laneName)}${esc(r.laneFormat)}`), r.lane === 'jungle' ? `打野怎么打：清野路线、3 级窗口、河蟹与控龙` : `这条路怎么打 + ${A.name} ${A.range} 码 vs ${B.name} ${B.range} 码`, laneBanner),
      fold('03', r.lane === 'jungle' ? '野区节奏与逐级强度' : (r.duo ? '逐级强弱对比 · 双人路 2v2' : (r.lane === 'mid' ? '中路线权逐级对比' : '上路逐级强弱对比')), `1 级 · 2 级 · 3 级 · 6 级 · 11 级 · 16 级 —— 谁强、强在哪、${r.lane === 'jungle' ? '几级抓人 / 入侵 / 控资源' : (r.duo ? '2 级怎么抢、双招怎么打' : '怎么打')}`, `<div class="lvl-list">${lvRows}</div>`),
      fold('04', '三阶段走势', r.lane === 'jungle' ? '前期野区 · 节奏期 · 决胜期' : (r.lane === 'mid' ? '对线期 · 游走期 · 团战期' : (r.duo ? '对线期 2v2 · 节奏期 · 决胜期' : '对线期 · 节奏期 · 单带期')), `<div class="phase-grid">${phaseCards}</div>`),
      laneExtra ? fold('05', r.jungle ? '野区对位与节奏' : '双人路组合与 2v2 打法', r.jungle ? '双方开局路线 · 3 级窗口 · 控龙节奏' : '最佳搭档 · 组合克制 · 2v2 五件事', laneExtra) : '',
      fold(laneExtra ? '06' : '05', '装备与小件选择', r.lane === 'jungle' ? '打野宠物（不买多兰）· 第一次回家 · 成装顺序 · 质变点 · 针对装' : '出门装 · 第一次回家小件 · 成装顺序 · 出完哪件开始强 · 针对装', buildInner),
      fold(laneExtra ? '07' : '06', r.lane === 'jungle' ? '打野教科书' : (r.duo ? '双人路教科书' : '对线教科书'), tbSub, tbInner),
      fold(laneExtra ? '08' : '07', '英雄档案', '双方质变点 · 装备质变 · 分等级强度 · 连招', `<div class="profiles">${profileHtml(A, aCls, false)}${profileHtml(B, bCls, true)}</div>`)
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
        return `L${lv} 双方接近：谁先手谁占便宜——${winTxt}；被先手则${defTxt}`;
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
      const summary2 = `我方组合 ${A2.name}（${roleZh(A2)}）+ ${AS.name}（${roleZh(AS)}），${compA.label}；对手 ${B2.name} + ${BS.name}，${compB.label}。综合推演胜率 ${duoWin}%，${verdict.t}${strongLv2.length ? `，强势等级 ${strongLv2.map(x => x.short).join(' / ')}` : ''}${foeLv2.length ? `，需避开对手强势等级 ${foeLv2.map(x => x.short).join(' / ')}` : ''}。${compA.vsTxt || ''}`;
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

      const metaLabel2 = META ? `${META.region} · ${META.tier} · 版本 ${META.patch}` : '';
      const duoQuickHtml = `
        <section class="quick reveal">
          <div class="sec-bar sec-bar--quick"><span class="step-tag">01</span><div><b>开局 1 分钟速览 · 双人路 2v2</b><span>对局加载时先看这里：哪边组合强、几级能打、怎么打、带什么</span></div></div>
          <div class="quick-top">
            <div class="quick-verdict quick-verdict--${verdict.k}">
              <div class="quick-kicker">双人路 2v2 · ${esc(r.laneInfo.name)} · 我方组合视角</div>
              <div class="quick-title">${verdict.t}</div>
              <div class="quick-sub">${esc(A2.name)} + ${esc(AS.name)}　vs　${esc(B2.name)} + ${esc(BS.name)}</div>
              <div class="odds">
                <div class="odds-names"><span>我方组合 ${esc(A2.name)}+${esc(AS.name)}</span><span>对手组合 ${esc(B2.name)}+${esc(BS.name)}</span></div>
                <div class="odds-bar"><div class="odds-fill" data-w="${duoWin}"></div><div class="odds-mid"></div></div>
                <div class="odds-nums"><span>${duoWin}%</span><span>${100 - duoWin}%</span></div>
              </div>
              <p class="quick-summary">${esc(summary2)}</p>
            </div>
            <div class="quick-facts">
              <div class="quick-fact"><span>我方强势等级</span><div class="spike-chips">${strongLv2.length ? strongLv2.map(x => `<span class="chip">${x.short} 我方占优 ${x.aPow}:${x.bPow}</span>`).join('') : '<span class="chip chip--mute">无明显优势等级，靠先手与配合</span>'}</div></div>
              <div class="quick-fact"><span>对手强势等级</span><div class="spike-chips">${foeLv2.length ? foeLv2.map(x => `<span class="chip chip--foe">${x.short} 对手占优 ${x.aPow}:${x.bPow}</span>`).join('') : '<span class="chip chip--mute">对手没有明显强势等级</span>'}</div></div>
              <div class="quick-fact"><span>组合类型</span><div class="quick-fact-text">我方「${esc(compA.label)}」　｜　对手「${esc(compB.label)}」</div></div>
              <div class="quick-fact"><span>射手射程</span><div class="quick-fact-text">${esc(A2.name)} ${A2.range} 码 vs ${esc(B2.name)} ${B2.range} 码${rangeGap2 > 0 ? `（我方远 ${rangeGap2} 码）` : (rangeGap2 < 0 ? `（我方短 ${-rangeGap2} 码）` : '（射程相同）')} · 辅助：${esc(AS.name)} ${AS.range} vs ${esc(BS.name)} ${BS.range}</div></div>
              <div class="quick-fact"><span>OP.GG 组合</span><div class="quick-fact-text">我方：${synMy ? `组合胜率 <b>${pctTxt(synMy.win)}</b>（${synMy.games || '—'} 场）` : '暂无精确组合样本'}　｜　对手：${synFoe ? `组合胜率 <b>${pctTxt(synFoe.win)}</b>（${synFoe.games || '—'} 场）` : '暂无精确组合样本'}</div></div>
              <div class="quick-fact"><span>装备质变点</span><div class="quick-fact-text">我方 ${esc(A2.name)} 出完「${esc(A2.item.n)}」质变；对手 ${esc(B2.name)} 出完「${esc(B2.item.n)}」质变，那波别硬拼。</div></div>
            </div>
          </div>
          <div class="quick-list">
            <div class="quick-list-title">开局 1 分钟速查 <small>按顺序看完即可开局：${esc(A2.name)} + ${esc(AS.name)} 对 ${esc(B2.name)} + ${esc(BS.name)} · 下路 2v2</small></div>
            ${[
              { k: '1 级', t: duoLevels[0].advice },
              { k: '2 级', t: duoLevels[1].advice },
              { k: '3 级', t: duoLevels[2].advice },
              { k: '6 级', t: duoLevels[3].advice },
              { k: '首件成装', t: `我方 ${A2.name} 质变成装「${A2.item.n}」——${A2.item.d}；对手 ${B2.name} 先出「${B2.item.n}」——${B2.item.d}` },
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
      const directRow2 = (label, a, b, d) => `<div class="og-direct ${d ? (d.win >= 0.5 ? 'is-good' : 'is-bad') : 'og-direct--none'}"><b>${label}</b><span>${d ? `OP.GG 统计：${esc(a.name)} 对 ${esc(b.name)} 历史对位胜率 <strong>${pctTxt(d.win)}</strong>（${d.games || '—'} 场样本）→ ${d.win >= 0.5 ? `${esc(a.name)} 占优` : `${esc(b.name)} 占优`}` : `OP.GG 当前样本未收录 ${esc(a.name)} 与 ${esc(b.name)} 的直接对位，参考下方克制链。`}</span></div>`;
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
        <div class="sec-bar"><span class="step-tag">04</span><div><b>Counter 2v2 对位 · 克制链与换人建议</b><span>数据来自 OP.GG 同分路对位与双人组统计（${esc(metaLabel2)}）· 可点击按钮直接更换我方射手/辅助</span></div><span class="og-badge">OP.GG</span></div>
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
              <span class="pill pill--muted">S16 · ${VERSION}</span>
              ${E.patchList().patch ? `<span class="pill pill--gold">版本 ${esc(E.patchList().patch)}</span>` : ''}
              ${META ? `<span class="pill pill--muted">OP.GG 数据 ${esc(META.patch)}</span>` : ''}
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
        <p class="report-note reveal"><b>说明：</b>双人路报告综合了射手对位、辅助对位与组合克制关系推演 2v2 结论，并接入 OP.GG（${META ? esc(META.region) + ' · ' + esc(META.tier) + ' · 版本 ' + esc(META.patch) : '暂未接入'}）的同位置数据、双人组搭配胜率与克制统计；胜率为统计参考，具体以当前版本（英雄数据 ${VERSION}${E.patchList().patch ? ' · 版本 ' + esc(E.patchList().patch) : ''}）和实战为准。</p>`;
    }

    reportBody.innerHTML = isDuoLane(r.lane) && duoHtml ? duoHtml : `
      <div class="report-head reveal">
        <div>
          <div class="eyebrow"><i></i>对位报告<i></i></div>
          <h2 class="report-title">${esc(A.name)}<i>VS</i>${esc(B.name)}</h2>
          <div class="report-meta">
            <span class="pill pill--gold">${r.laneName}对位 · ${esc(r.laneFormat)}</span>
            ${r.sharedLane ? '' : `<span class="pill pill--muted">跨分路参考 · 可在下方切换分路</span>`}
            ${sourcePill}
            <span class="pill pill--muted">S16 · ${VERSION}</span>
            ${E.patchList().patch ? `<span class="pill pill--gold">版本 ${esc(E.patchList().patch)}</span>` : ''}
            ${META ? `<span class="pill pill--muted">OP.GG 数据 ${esc(META.patch)}</span>` : ''}
          </div>
          ${laneSwitch}
        </div>
        <div class="report-tools">
          <button class="btn" type="button" data-act="copy"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>复制链接</button>
          <button class="btn" type="button" data-act="swap"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h11l-3-3M17 17H6l3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>交换先后手</button>
          <button class="btn" type="button" data-act="random"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="9" r="1.3" fill="currentColor"/><circle cx="15" cy="15" r="1.3" fill="currentColor"/><circle cx="15" cy="9" r="1.3" fill="currentColor"/><circle cx="9" cy="15" r="1.3" fill="currentColor"/></svg>随机一组</button>
        </div>
      </div>

      ${quickHtml}
      ${ogSection}
      ${setupSection}
      ${counterSection}

      <div class="fold-bar reveal">
        <div><b>深度教科书</b><span>时间充裕、想研究透这一局再看：综合解读 · 分路与射程拉扯 · 逐级强弱 · 三阶段 · 出装 · 对线细节 · 英雄档案</span></div>
        <button type="button" class="btn" data-fold-all="1">展开全部深度内容</button>
      </div>

      <div class="folds">${folds}</div>

      <p class="report-note reveal"><b>说明：</b>本报告结合英雄机制、等级强度曲线、装备质变点与对位笔记推演结论，并接入 OP.GG（${META ? esc(META.region) + ' · ' + esc(META.tier) + ' · 版本 ' + esc(META.patch) : '暂未接入'}）的梯度、胜率、召唤师技能、加点、出装与克制数据；胜率数字为统计参考，不代表绝对强度，具体以当前版本（英雄数据 ${VERSION}${E.patchList().patch ? ' · 版本 ' + esc(E.patchList().patch) : ''}）和实战为准，共收录 ${E.champions.length} 位英雄。
        <span class="report-feedback"><a href="https://github.com/zjsbig/lol-matchup/issues/new?title=${encodeURIComponent(`[对位纠错] ${A.name} vs ${B.name} (${r.laneName})`)}&body=${encodeURIComponent(`- 当前对位：${A.name} vs ${B.name}（${r.laneName}）\n- 页面链接：${location.href}\n- 发现的问题或本命对位细节建议：\n`)}" target="_blank" rel="noopener">✎ 发现细节偏差？提交纠错 / 贡献本命对位笔记 →</a></span>
      </p>`;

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
      }, 140);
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
      <span class="live-chip"><i></i>每日自动同步</span>
      <span>版本号 <b>${esc(p.patch)}</b></span>
      <span>英雄数据 <b>${esc(p.ddragon)}</b></span>
      <span>更新时间 ${esc(when)}</span>
      <a href="${esc(p.source)}" target="_blank" rel="noopener">查看官方更新公告原文 ↗</a>`;
    const champs = p.champions.slice().sort((a, b) => String(a.nameZh || '').localeCompare(String(b.nameZh || ''), 'zh-Hans-CN'));
    const totalChanges = champs.reduce((n, c) => n + c.changes.length, 0) + (p.others || []).reduce((n, o) => n + o.changes.length, 0);
    const changeHtml = ch => `<div class="patch-change"><i class="d-${ch.dir}">${DIR_ICON[ch.dir] || '•'}</i><span><b>${esc(ch.abilityZh || ch.ability)}</b>${esc(ch.textZh || ch.text)}</span></div>`;
    body.innerHTML = `
      <div class="patch-summary">${esc(p.patch)} 版本更新公告：本版本共包含 <b>${champs.length}</b> 位英雄的 <b>${totalChanges - (p.others || []).reduce((n, o) => n + o.changes.length, 0)}</b> 条技能与属性改动${p.others && p.others.length ? `，以及 <b>${p.others.length}</b> 项装备与其他改动` : ''}。以下按英雄列出完整改动内容，点击「查看英雄」可阅读该英雄的对线教科书。</div>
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

  /* ---------------- 英雄大全（浏览区） ---------------- */
  function renderCodex() {
    $('#codex-lanes').innerHTML = laneTabsHtml(codexState, 'clane');
    $('#codex-classes').innerHTML = classChipsHtml(codexState, 'ccls');
    $$('#codex-sort button').forEach(b => b.classList.toggle('active', b.dataset.sort === codexState.sort));
    const list = filterList(null, codexState);
    $('#codex-grid').innerHTML = list.length
      ? list.map(c => cardHtml(c, { attr: 'data-open-detail' })).join('')
      : `<div class="codex-empty">没有找到匹配「${esc(codexState.query)}」的英雄，换个关键词或筛选条件试试。</div>`;
    $('#codex-count').textContent = `显示 ${list.length} / ${E.champions.length} 位英雄${codexState.lane !== 'all' ? ' · ' + K.lanes[codexState.lane] : ''}${codexState.cls !== 'all' ? ' · ' + K.classes[codexState.cls].name : ''}${codexState.query.trim() ? ' · 搜索“' + codexState.query.trim() + '”' : ''} · ${SORT_LABEL[codexState.sort]}`;
    $('#codex-clear').hidden = !codexState.query;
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
    el.addEventListener('click', e => {
      if (e.target.closest('[data-change]')) { openPicker(el.dataset.side); return; }
      openPicker(el.dataset.side);
    });
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPicker(el.dataset.side); } });
  });
  $('#btn-swap').addEventListener('click', swapSides);
  $('#btn-random').addEventListener('click', randomMatchup);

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
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    if (btn.dataset.act === 'copy') copyLink();
    else if (btn.dataset.act === 'swap') swapSides();
    else if (btn.dataset.act === 'random') randomMatchup();
  });

  /* 选人弹窗 */
  picker.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) { closePicker(); return; }
    const info = e.target.closest('[data-info]');
    if (info) { e.stopPropagation(); openDetail(info.dataset.info); return; }
    if (e.target.closest('[data-plane]')) {
      const v = e.target.closest('[data-plane]').dataset.plane;
      const isPartnerPicker = pickerState.side === 'meSup' || pickerState.side === 'foeSup';
      pickerState.lane = v;
      if (v !== 'all' && !isPartnerPicker) { state.laneOverride = v; renderStage(); updateUrl(); }
      renderPicker();
      return;
    }
    if (e.target.closest('[data-pcls]')) { pickerState.cls = e.target.closest('[data-pcls]').dataset.pcls; renderPicker(); return; }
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
    const setBtn = e.target.closest('[data-set-side]');
    if (setBtn) { applyPick(setBtn.dataset.setSide, detailState.id); }
  });

  /* 英雄大全浏览区 */
  const codexGrid = $('#codex-grid');
  codexGrid.addEventListener('click', e => {
    const card = e.target.closest('[data-open-detail]');
    if (card) openDetail(card.dataset.openDetail);
  });
  codexGrid.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const card = e.target.closest('[data-open-detail]');
    if (card) { e.preventDefault(); openDetail(card.dataset.openDetail); }
  });
  $('#codex-lanes').addEventListener('click', e => {
    const b = e.target.closest('[data-clane]'); if (!b) return;
    codexState.lane = b.dataset.clane; renderCodex();
  });
  $('#codex-classes').addEventListener('click', e => {
    const b = e.target.closest('[data-ccls]'); if (!b) return;
    codexState.cls = b.dataset.ccls; renderCodex();
  });
  $('#codex-sort').addEventListener('click', e => {
    const b = e.target.closest('[data-sort]'); if (!b) return;
    codexState.sort = b.dataset.sort; renderCodex();
  });
  $('#codex-search').addEventListener('input', e => { codexState.query = e.target.value; renderCodex(); });
  $('#codex-clear').addEventListener('click', () => { $('#codex-search').value = ''; codexState.query = ''; renderCodex(); $('#codex-search').focus(); });

  /* 版本速报 → 详情 */
  $('#patch-body').addEventListener('click', e => {
    const b = e.target.closest('[data-open-detail]');
    if (b) openDetail(b.dataset.openDetail);
  });

  /* 全局键盘 */
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (detailOpen) { closeDetail(); return; }
      if (pickerOpen) { closePicker(); return; }
    }
    if (!pickerOpen && !detailOpen && e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) {
      e.preventDefault();
      openPicker(state.me ? (state.foe ? 'me' : 'foe') : 'me');
    }
  });

  /* ---------------- 背景余烬粒子 ---------------- */
  function initEmbers() {
    const c = document.getElementById('embers');
    if (!c) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = c.getContext('2d');
    let w = 0, h = 0, parts = [], dpr = Math.min(window.devicePixelRatio || 1, 2);
    function resize() { w = window.innerWidth; h = window.innerHeight; c.width = Math.floor(w * dpr); c.height = Math.floor(h * dpr); c.style.width = w + 'px'; c.style.height = h + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function make() {
      parts = [];
      const count = Math.max(20, Math.min(46, Math.round(w / 30)));
      for (let i = 0; i < count; i++) parts.push({ x: Math.random() * w, y: Math.random() * h, r: 0.6 + Math.random() * 1.7, vx: (Math.random() - 0.5) * 0.16, vy: -(0.1 + Math.random() * 0.34), a: 0.1 + Math.random() * 0.34, ph: Math.random() * Math.PI * 2, teal: Math.random() < 0.24 });
    }
    function tick() {
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.x += p.vx + Math.sin(p.ph) * 0.1; p.y += p.vy; p.ph += 0.012;
        if (p.y < -12) { p.y = h + 10; p.x = Math.random() * w; }
        if (p.x < -12) p.x = w + 10; if (p.x > w + 12) p.x = -10;
        ctx.beginPath();
        ctx.fillStyle = p.teal ? `rgba(10,200,185,${p.a * (0.6 + 0.4 * Math.sin(p.ph * 1.4))})` : `rgba(214,182,116,${p.a * (0.6 + 0.4 * Math.sin(p.ph * 1.4))})`;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      requestAnimationFrame(tick);
    }
    resize(); make(); tick();
    let rt;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { resize(); make(); }, 180); clearTimeout(artFocusTimer); artFocusTimer = setTimeout(refocusStage, 100); });
  }

  /* ---------------- 运行时检查新版本（仅提示，数据由脚本更新） ---------------- */
  function checkLiveVersion() {
    if (!window.fetch) return;
    fetch('https://ddragon.leagueoflegends.com/api/versions.json', { cache: 'no-store' })
      .then(r => r.ok ? r.json() : null)
      .then(v => {
        if (v && v[0] && v[0] !== VERSION) {
          const chip = $('#ver-chip');
          chip.title = `Data Dragon 已更新到 ${v[0]}，本站版本速报将在下次自动更新后同步`;
          chip.innerHTML = `S16 · ${esc(VERSION)} <span style="color:var(--green)">→ ${esc(v[0])}</span>`;
        }
      }).catch(() => { /* 忽略离线/跨域错误 */ });
  }

  /* ---------------- 初始化 ---------------- */
  function init() {
    $('#ver-text').textContent = VERSION;
    $('#foot-ver').textContent = VERSION;
    $('#codex-total').textContent = E.champions.length;

    const pair = FEATURED[Math.floor(Math.random() * FEATURED.length)];
    state.showcase.me = E.champMap[pair[0]];
    state.showcase.foe = E.champMap[pair[1]];

    const params = new URLSearchParams(location.search);
    const meId = params.get('me'), vsId = params.get('vs');
    const msId = params.get('ms'), fsId = params.get('fs');
    const lnParam = params.get('lane');
    if (lnParam && LANE_ORDER.includes(lnParam)) state.laneOverride = lnParam;
    if (meId && vsId && E.champMap[meId] && E.champMap[vsId] && meId !== vsId) {
      state.me = E.champMap[meId];
      state.foe = E.champMap[vsId];
      if (msId && E.champMap[msId] && ![meId, vsId, fsId].includes(msId)) state.meSup = E.champMap[msId];
      if (fsId && E.champMap[fsId] && ![meId, vsId, msId].includes(fsId)) state.foeSup = E.champMap[fsId];
    }
    renderStage();
    renderPatch();
    initReveal();
    renderCodex();
    if (state.me && state.foe) runAnalysis({ scroll: false });
    initEmbers();
    onScroll();
    checkLiveVersion();
  }
  init();
})();
