/* 峡谷对位 v2 · 界面交互 */
(function () {
  'use strict';
  const E = window.LOL_ENGINE;
  const K = window.LOL_KNOWLEDGE;
  const VERSION = E.version;

  const splashUrl = id => `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${id}_0.jpg`;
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
  function metaFor(id, lane) {
    const c = META && META.champions && META.champions[id];
    if (!c) return null;
    const want = META_POS[lane] || lane;
    let key = c[want] ? want : null;
    if (!key && (lane === 'bot' || lane === 'support')) {
      const alt = lane === 'bot' ? 'support' : 'adc';
      if (c[alt]) key = alt;
    }
    if (!key) { const ks = Object.keys(c); if (ks.length) key = ks[0]; }
    if (!key) return null;
    return Object.assign({ _pos: key, _fallback: key !== want }, c[key]);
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

  const state = { me: null, foe: null, laneOverride: null, showcase: { me: null, foe: null } };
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
    }, { threshold: 0.06, rootMargin: '0px 0px -20px 0px' });
    $$('.reveal').forEach(el => { if (!el.classList.contains('in')) revealObserver.observe(el); });
  }
  function observeNew(root) {
    if (!revealObserver) { root.querySelectorAll('.reveal').forEach(el => el.classList.add('in')); return; }
    root.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));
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
        <span class="side-info-tag">${isFoe ? '对线英雄 · 对手选择' : '我方英雄 · 我的选择'}</span>
        <div class="side-info-name">${esc(champ.name)}</div>
        <div class="side-info-title">${esc(champ.title)}</div>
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
    if (state.me && state.foe) {
      statusBox.classList.add('ready');
      statusText.textContent = `已就位 · ${r.laneName}对位（${r.laneFormat}）· 下方已生成开局 1 分钟速览、OP.GG 数据、推荐配置与 Counter 对位，下滑查看`;
    } else {
      statusBox.classList.remove('ready');
      if (state.laneOverride && state.me) statusText.textContent = `分路：${laneChipLabel(state.laneOverride)} · 已选 ${state.me.name}，再选择对线英雄即可生成报告`;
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
  function matchQuery(c, q) {
    if (!q) return true;
    const s = q.trim().toLowerCase();
    if (!s) return true;
    const cls = K.classes[c.cls];
    const hay = [c.name, c.title, c.id, c.name.toLowerCase(), c.title.toLowerCase(), c.id.toLowerCase(), cls.name, cls.short, c.core || '', c.sum || ''].join(' ').toLowerCase();
    const laneHit = c.lanes.some(l => K.lanes[l].includes(s) || l.includes(s));
    // 多关键词：空格分词后需全部命中
    const words = s.split(/\s+/).filter(Boolean);
    return laneHit || /上单|中单|下单|打野|辅助|adc|ad|ap/.test(s) && (s === 'adc' ? c.lanes.includes('bot') : true) && words.every(w => hay.includes(w) || laneHit && words.length === 1);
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
        const hay = [c.name, c.title, c.id, c.name.toLowerCase(), c.title.toLowerCase(), c.id.toLowerCase(), cls.name, cls.short, laneText].join(' ').toLowerCase();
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
    const otherId = side === 'me' ? (state.foe && state.foe.id) : (state.me && state.me.id);
    $('#picker-lanes').innerHTML = laneTabsHtml(pickerState, 'plane');
    $('#picker-classes').innerHTML = classChipsHtml(pickerState, 'pcls');
    const q = pickerState.query.trim();
    const list = filterList(null, pickerState).filter(c => c.id !== otherId);
    let html = '';
    if (!q && pickerState.lane === 'all' && pickerState.cls === 'all') {
      const recent = getRecent().map(id => E.champMap[id]).filter(Boolean).filter(c => c.id !== otherId);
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
    cnt.textContent = `共 ${list.length} 位英雄${pickerState.lane !== 'all' ? ' · ' + K.lanes[pickerState.lane] : ''}${pickerState.cls !== 'all' ? ' · ' + K.classes[pickerState.cls].name : ''}${q ? ' · 搜索“' + q + '”' : ''}${otherId ? ' · 已选对手不可重复选择' : ''}`;
    $('#picker-clear').hidden = !q;
  }

  function openPicker(side) {
    pickerState.side = side;
    // 已选分路时，选人列表默认按该分路筛选，选完一侧自动切到另一侧
    pickerState.lane = state.laneOverride || 'all';
    pickerState.cls = 'all'; pickerState.query = '';
    const sideEl = $('#picker-side');
    sideEl.textContent = side === 'me' ? '我方英雄 · 正在选择' : '对线英雄 · 正在选择';
    sideEl.className = 'picker-side' + (side === 'foe' ? ' picker-side--foe' : '');
    $('#picker-title').textContent = (side === 'me' ? '英雄大全 · 选择你的英雄' : '英雄大全 · 选择对线英雄') + (state.laneOverride ? `（${K.lanes[state.laneOverride]}）` : '');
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
          <h4>出装路线 <small>出门装 · 第一次回家小件 · 成装顺序 · 装备质变点</small></h4>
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
            ${(c.tips || []).map(t => `<li>${esc(t)}</li>`).join('')}
            <li><b style="color:var(--gold-2)">核心连招：</b>${esc(c.combo || '—')}</li>
            <li><b style="color:var(--gold-2)">推荐召唤师技能：</b>${esc(c.sum || '—')} · <b style="color:var(--gold-2)">参考出装：</b>${esc(c.core || '—')}</li>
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
    const other = side === 'me' ? state.foe : state.me;
    if (other && other.id === id) { toast('双方不能选择同一位英雄'); return; }
    state[side] = champ;
    pushRecent(id);
    closeDetail();
    renderStage();
    updateUrl();
    const otherSide = side === 'me' ? 'foe' : 'me';
    const otherEmpty = otherSide === 'foe' ? !state.foe : !state.me;
    if (otherEmpty) {
      // 选完一侧后保持分路筛选，直接切换到另一侧继续选人
      toast(`已选择 ${champ.name}，请继续选择${otherSide === 'foe' ? '对线英雄' : '你的英雄'}`);
      openPicker(otherSide);
      return;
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
    } else {
      url.searchParams.delete('me'); url.searchParams.delete('vs');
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

    const b = A.build;
    const coreChain = b.core.map((it, i) => `
      <div class="build-item${i === 0 ? ' build-item--spike' : ''}">
        <div class="build-item-n">${esc(it.n)}${i === 0 ? '<span class="build-item-tag">装备质变点</span>' : ''}</div>
        <div class="build-item-d">${esc(it.d)}</div>
      </div>`).join('');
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
    const laneBanner = `
      <div class="lane-banner reveal">
        <div class="lane-banner-icon">${r.laneInfo.icon || '◈'}</div>
        <div class="lane-banner-main">
          <div class="lane-banner-title">${esc(r.laneInfo.name)} · ${esc(r.laneFormat)} <small>${esc(r.laneInfo.tag || '')}</small></div>
          <p>${esc(r.laneInfo.desc || '')}</p>
          <p class="lane-banner-kite"><b>射程与拉扯：</b>${esc(r.rangeText)}</p>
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
      const lvNow = isFoe ? r.levels.map((x, i) => `<div class="prow"><span class="prow-label">${x.short}</span><span class="prow-val">强度 ${x.bPow} · ${esc(x.bSpike ? x.bSpike.t : (x.winner === 'foe' ? '对手占优' : (x.winner === 'me' ? '你占优' : '双方接近')))}</span></div>`).join('')
        : r.levels.map(x => `<div class="prow"><span class="prow-label">${x.short}</span><span class="prow-val">强度 ${x.aPow} · ${esc(x.aSpike ? x.aSpike.t : (x.winner === 'me' ? '你占优' : (x.winner === 'foe' ? '对手占优' : '双方接近')))}</span></div>`).join('');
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
            <div class="prow"><span class="prow-label">装备质变</span><span class="prow-val">${esc(c.item.n)}：${esc(c.item.d)}</span></div>
            ${lvNow}
            <div class="prow"><span class="prow-label">召唤师技能</span><span class="prow-val">${esc(c.sum || '')}</span></div>
            <div class="prow"><span class="prow-label">核心连招</span><span class="prow-val">${esc(c.combo)}</span></div>
          </div>
        </div>`;
    };

    const sourcePill = r.curated
      ? `<span class="pill">✦ 精选对位笔记${r.hasNotes ? ' + 分级教科书' : ''}</span>`
      : `<span class="pill pill--muted">按英雄画像与等级曲线推演</span>`;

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
    const quickItems = [
      { k: '1 级', t: lvOf(1).advice },
      { k: '2 级', t: lvOf(2).advice },
      { k: '3 级', t: lvOf(3).advice },
      { k: '6 级', t: lvOf(6).advice },
      { k: '首件成装', t: `你「${A.item.n}」——${A.item.d}；对手「${B.item.n}」——${B.item.d}` },
      { k: '最需注意', t: mainWarn || (r.textbook.find(x => x.t.indexOf('换血') >= 0) || {}).d || '' }
    ];
    const lvChip = (x, isFoe) => `<span class="chip${isFoe ? ' chip--foe' : ''}">${x.short} ${esc(x.who.replace(A.name + ' ', '').replace(B.name + ' ', ''))}</span>`;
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
            </div>
            <p class="quick-summary">${esc(r.summary)}</p>
          </div>
          <div class="quick-facts">
            <div class="quick-fact"><span>你的强势等级</span><div class="spike-chips">${strongLv.length ? strongLv.map(x => lvChip(x, false)).join('') : '<span class="chip chip--mute">无 1v1 优势等级，靠节奏与团战</span>'}</div></div>
            <div class="quick-fact"><span>对手强势等级</span><div class="spike-chips">${foeLv.length ? foeLv.map(x => lvChip(x, true)).join('') : '<span class="chip chip--mute">对手没有明显强势等级</span>'}</div></div>
            <div class="quick-fact"><span>质变等级</span><div class="quick-fact-text">${esc(A.name)}：${(A.sp || []).map(s => 'L' + s.lv + ' ' + s.t).join('、') || 'L6'}　｜　${esc(B.name)}：${(B.sp || []).map(s => 'L' + s.lv + ' ' + s.t).join('、') || 'L6'}</div></div>
            <div class="quick-fact"><span>射程对比</span><div class="quick-fact-text">${esc(A.name)} ${A.range} 码 vs ${esc(B.name)} ${B.range} 码${esc(rangeShort)}</div></div>
            <div class="quick-fact"><span>装备质变点</span><div class="quick-fact-text">你出完「${esc(A.item.n)}」质变；对手出完「${esc(B.item.n)}」质变，注意 ${esc(B.item.n)} 成型的那一波别硬拼。</div></div>
            ${(r.patchA || r.patchB) ? `<div class="quick-fact"><span>版本改动</span><div class="spike-chips">${patchRow(A, r.patchA, false)}${patchRow(B, r.patchB, true)}</div></div>` : ''}
          </div>
        </div>
        <div class="quick-list">
          <div class="quick-list-title">开局 1 分钟速查 <small>按顺序看完即可开局：${esc(A.name)} 对 ${esc(B.name)} · ${esc(r.laneInfo.name)}${esc(r.laneFormat)}</small></div>
          ${quickItems.map((it, i) => `<div class="quick-item"><span class="quick-num">${i + 1}</span><span class="quick-k">${it.k}</span><span class="quick-v">${esc(it.t)}</span></div>`).join('')}
        </div>
      </section>`;

    /* ---------- 02 OP.GG 数据对比 ---------- */
    const mA = metaFor(A.id, r.lane), mB = metaFor(B.id, r.lane);
    const metaLabel = META ? `${META.region} · ${META.tier} · 版本 ${META.patch}` : '';
    const ogCard = (c, m, isFoe) => {
      const cls = 'og-card' + (isFoe ? ' og-card--foe' : '');
      if (!m) return `<div class="${cls}">
        <div class="og-card-head"><img src="${iconUrl(c.id)}" alt="${esc(c.name)}" loading="lazy"><div><b>${esc(c.name)}</b><span>${esc(r.laneName)} · 暂无该分路 OP.GG 样本</span></div></div>
        <p class="og-nodata">OP.GG 在本版本该分路暂无足够样本，以下配置与结论由本站英雄画像推演。</p></div>`;
      const pos = POS_ZH[m._pos] || '';
      const stat = (label, val) => `<div class="og-stat"><span class="og-stat-k">${label}</span><div class="og-bar"><i style="width:${Math.max(4, Math.min(100, (val || 0) * 100))}%"></i></div><b>${pctTxt(val)}</b></div>`;
      return `<div class="${cls}">
        <div class="og-card-head">
          <img src="${iconUrl(c.id)}" alt="${esc(c.name)}" loading="lazy">
          <div><b>${esc(c.name)}</b><span>${esc(pos)} · 同位置第 <em>${m.rank || '—'}</em> 名${m._fallback ? ` · 按${esc(pos)}位数据` : ''}</span></div>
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
      <div class="sec-bar"><span class="step-tag">02</span><div><b>OP.GG 版本数据对比</b><span>${esc(metaLabel)} · 双方在同位置的梯度、胜率、登场率与禁用率</span></div><span class="og-badge">OP.GG</span></div>
      <div class="og-duel">${ogCard(A, mA, false)}${ogCard(B, mB, true)}</div>
    </section>`;

    /* ---------- 03 本局配置：符文 / 召唤师技能 / 加点 / 出装 ---------- */
    const setupCard = (c, m, isFoe) => {
      const cls = 'setup-card ' + (isFoe ? 'setup-card--foe' : 'setup-card--me');
      const headBase = `<div class="setup-card-head"><img src="${iconUrl(c.id)}" alt="${esc(c.name)}" loading="lazy"><div><b>${esc(c.name)}</b><span>${m ? esc(POS_ZH[m._pos] || '') + ' · ' + (TIER_LABEL[m.tier] || '') + ' · 胜率 ' + pctTxt(m.win) : '暂无 OP.GG 样本'}</span></div><span class="setup-side-tag">${isFoe ? '对线英雄' : '我方英雄'}</span></div>`;
      if (!m) {
        const bb = c.build;
        return `<div class="${cls}">${headBase}
          <div class="setup-sub"><div class="setup-subhead">画像推荐配置</div>
            <div class="setup-line"><span class="setup-k">召唤师技能</span><span class="setup-v">${esc(c.sum || '—')}</span></div>
            <div class="setup-line"><span class="setup-k">出装</span><span class="setup-v">${esc(bb.start.n)} → ${esc(bb.recall.n)} → ${esc(bb.core.map(x => x.n).join(' → '))}</span></div>
            <div class="setup-line"><span class="setup-k">核心连招</span><span class="setup-v">${esc(c.combo || '—')}</span></div>
          </div></div>`;
      }
      let runesHtml = '';
      if (m.rune) {
        const ps = styleInfo(m.rune.ps), ss = styleInfo(m.rune.ss);
        const chips = (m.rune.ids || []).map(id => {
          const n = runeName(id), ic = runeIconPath(id);
          return n ? `<span class="rune-chip">${ic ? `<img src="${ic}" alt="${esc(n)}" loading="lazy" onerror="this.style.display='none'">` : ''}${esc(n)}</span>` : '';
        }).join('');
        runesHtml = `<div class="setup-sub">
          <div class="setup-subhead">符文 <small>登场率 ${pctTxt(m.rune.pick)} · 胜率 ${pctTxt(m.rune.win)}</small></div>
          <div class="rune-line">
            ${ps ? `<span class="rune-style">${ps.i ? `<img src="${ddRuneIcon(ps.i)}" alt="" loading="lazy">` : ''}${esc(ps.n)}</span>` : ''}
            ${ps && ss ? '<span class="rune-plus">＋</span>' : ''}
            ${ss ? `<span class="rune-style rune-style--sub">${ss.i ? `<img src="${ddRuneIcon(ss.i)}" alt="" loading="lazy">` : ''}${esc(ss.n)}</span>` : ''}
          </div>
          <div class="rune-chips">${chips}</div>
        </div>`;
      }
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
      const buildHtml = (m.starter || m.boots || m.core) ? `<div class="setup-sub"><div class="setup-subhead">出装路线</div>
        ${itemRow('出门装', m.starter, m.starter ? `登场率 ${pctTxt(m.starter.pick)} · 胜率 ${pctTxt(m.starter.win)}` : '')}
        ${itemRow('鞋子', m.boots, m.boots ? `登场率 ${pctTxt(m.boots.pick)} · 胜率 ${pctTxt(m.boots.win)}` : '')}
        ${m.core && m.core[0] ? itemRow('核心三件套', m.core[0], `登场率 ${pctTxt(m.core[0].pick)} · 胜率 ${pctTxt(m.core[0].win)}`) : ''}
        ${m.fourth && m.fourth.length ? `<div class="item-line"><span class="item-k">第四件备选</span><div class="item-icons">${m.fourth.map(id => itemChip(id)).join('')}</div></div>` : ''}
      </div>` : '';
      return `<div class="${cls}">${headBase}${runesHtml}${spellsHtml}${skillHtml}${buildHtml}</div>`;
    };
    const setupSection = `<section class="setup reveal">
      <div class="sec-bar"><span class="step-tag">03</span><div><b>本局配置 · 直接照抄</b><span>双方已按当前分路匹配 OP.GG 主流符文、召唤师技能、技能加点与出装</span></div><span class="og-badge">OP.GG</span></div>
      <div class="setup-grid">${setupCard(A, mA, false)}${setupCard(B, mB, true)}</div>
      <p class="setup-note">说明：符文、技能加点与装备为 OP.GG 当前版本同分路使用率最高的主流方案；对手配置用于预判其爆发与关键技能时间点。</p>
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
      <div class="sec-bar"><span class="step-tag">04</span><div><b>Counter 对位 · 克制关系与换人建议</b><span>数据来自 OP.GG 同分路对位统计（${esc(metaLabel)}）· 可直接点击「换我打」切换我方英雄</span></div><span class="og-badge">OP.GG</span></div>
      ${directHtml}
      <div class="og-counter-grid">
        ${counterCard(`克制 ${esc(B.name)} 的英雄`, `${esc(B.name)} 对位胜率越低，越适合拿来应对；点击「换我打」立即切换`, mB && mB.weak, 'beat-foe')}
        ${counterCard(`${esc(A.name)} 需要避开的克星`, `这些英雄对位 ${esc(A.name)} 时占优，遇到要稳线或换人`, mA && mA.weak, 'avoid-me')}
        ${counterCard(`${esc(A.name)} 好打的对手`, `${esc(A.name)} 对位这些英雄时胜率更高`, mA && mA.strong, 'good-me')}
        ${counterCard(`${esc(B.name)} 好打的英雄`, `${esc(B.name)} 对位这些英雄时占优，需留意对面换人与阵容搭配`, mB && mB.strong, 'foe-good')}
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
            <div class="odds-note">* 对位倾向由 1/2/3/6/11/16 级强度曲线、英雄原型克制与精选对位笔记综合推演，仅供对线参考</div>
          </div>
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
          <div class="spike-card-n">${esc(A.item.n)}</div>
          <div class="spike-card-d">${esc(A.item.d)}</div>
        </div>
        <div class="spike-card spike-card--foe">
          <div class="spike-card-k">对手的装备质变点 · 他出完这件要小心</div>
          <div class="spike-card-n">${esc(B.item.n)}</div>
          <div class="spike-card-d">${esc(B.item.d)}${r.foeBuild ? `<br><span style="color:var(--muted);font-size:12.5px">对手全套：出门 ${esc(r.foeBuild.start.n)} → 回家 ${esc(r.foeBuild.recall.n)} → 核心 ${esc(r.foeBuild.core.map(x => x.n).join(' / '))}</span>` : ''}</div>
        </div>
      </div>
      ${r.itemNote ? `<div class="item-note"><b>对位装备笔记：</b>${esc(r.itemNote.text)}</div>` : ''}
      <div class="build-grid">
        <div class="build-col">
          <div class="build-col-title"><span>Ⅰ</span>出门装 & 第一次回家小件</div>
          <div class="build-item"><div class="build-item-n">${esc(b.start.n)}</div><div class="build-item-d">${esc(b.start.d)}</div></div>
          <div class="build-item"><div class="build-item-n">${esc(b.recall.n)}</div><div class="build-item-d">${esc(b.recall.d)}</div></div>
          <div class="boots-line"><b>鞋子选择：</b>${esc(b.boots)}</div>
        </div>
        <div class="build-col">
          <div class="build-col-title"><span>★</span>成装顺序 ${A.curated ? '<small style="font-family:var(--font-sans);font-size:11.5px;color:var(--gold-3);font-weight:400">· 精选画像</small>' : ''}</div>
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
          <div class="panel-title">⚠ 对线期必须警惕的 ${esc(B.name)}</div>
          <ul class="tips-list">${watchList}</ul>
        </div>
        ${foeTips}
      </div>`;

    const folds = [
      fold('01', '综合判定与对局解读', `${esc(r.laneName)}${esc(r.laneFormat)} · 胜率倾向 · 等级对比`, verdictHtml),
      fold('02', `分路说明与射程拉扯 · ${esc(r.laneName)}${esc(r.laneFormat)}`, `这条路怎么打 + ${A.name} ${A.range} 码 vs ${B.name} ${B.range} 码`, laneBanner),
      fold('03', r.lane === 'jungle' ? '野区 1v1 逐级强度' : (r.duo ? '逐级强弱对比 · 双人路 2v2' : '逐级强弱对比'), `1 级 · 2 级 · 3 级 · 6 级 · 11 级 · 16 级 —— 谁强、强在哪、${r.lane === 'jungle' ? '几级抓人 / 入侵' : (r.duo ? '2 级怎么抢、双招怎么打' : '怎么打')}`, `<div class="lvl-list">${lvRows}</div>`),
      fold('04', '三阶段走势', r.lane === 'jungle' ? '前期野区 · 节奏期 · 决胜期' : (r.duo ? '对线期 2v2 · 节奏期 · 决胜期' : '对线期 · 节奏期 · 决胜期'), `<div class="phase-grid">${phaseCards}</div>`),
      laneExtra ? fold('05', r.jungle ? '野区对位与节奏' : '双人路组合与 2v2 打法', r.jungle ? '双方开局路线 · 3 级窗口 · 控龙节奏' : '最佳搭档 · 组合克制 · 2v2 五件事', laneExtra) : '',
      fold(laneExtra ? '06' : '05', '装备与小件选择', '出门装 · 第一次回家小件 · 成装顺序 · 出完哪件开始强 · 针对装', buildInner),
      fold(laneExtra ? '07' : '06', r.lane === 'jungle' ? '打野教科书' : (r.duo ? '双人路教科书' : '对线教科书'), `${esc(r.laneInfo.name)}打法 · 换血 · 兵线 / 野区 · 视野 · 召唤师技能 · 越塔 / 控龙 · 回城 · ${esc(A.name)} 细节`, tbInner),
      fold(laneExtra ? '08' : '07', '英雄档案', '双方质变点 · 装备质变 · 分等级强度 · 连招', `<div class="profiles">${profileHtml(A, aCls, false)}${profileHtml(B, bCls, true)}</div>`)
    ].filter(Boolean).join('');

    reportBody.innerHTML = `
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

      <p class="report-note reveal"><b>说明：</b>本报告结合英雄机制、等级强度曲线、装备质变点与对位笔记推演结论，并接入 OP.GG（${META ? esc(META.region) + ' · ' + esc(META.tier) + ' · 版本 ' + esc(META.patch) : '暂未接入'}）的梯度、胜率、符文、召唤师技能、加点、出装与克制数据；胜率数字为统计参考，不代表绝对强度，具体以当前版本（英雄数据 ${VERSION}${E.patchList().patch ? ' · 版本 ' + esc(E.patchList().patch) : ''}）和实战为准，共收录 ${E.champions.length} 位英雄。</p>`;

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
    state.me = pool[0]; state.foe = pool[1]; state.laneOverride = null;
    pushRecent(state.me.id); pushRecent(state.foe.id);
    renderStage(); updateUrl();
    runAnalysis({ scroll: true });
    toast(`随机对位：${state.me.name} vs ${state.foe.name}（${K.lanes[lane]}）`);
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

  $('#lane-opts').addEventListener('click', e => {
    const b = e.target.closest('[data-lane]');
    if (!b) return;
    state.laneOverride = b.dataset.lane;
    renderStage(); updateUrl();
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
    const uc = e.target.closest('[data-use-counter]');
    if (uc) {
      const ch = E.champMap[uc.dataset.useCounter];
      if (!ch || !state.me || !state.foe) return;
      const cur = analyzeNow();
      if (cur) state.laneOverride = cur.lane;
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
      pickerState.lane = v;
      if (v !== 'all') { state.laneOverride = v; renderStage(); updateUrl(); }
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
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { resize(); make(); }, 180); });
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
    const lnParam = params.get('lane');
    if (lnParam && LANE_ORDER.includes(lnParam)) state.laneOverride = lnParam;
    if (meId && vsId && E.champMap[meId] && E.champMap[vsId] && meId !== vsId) {
      state.me = E.champMap[meId];
      state.foe = E.champMap[vsId];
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
