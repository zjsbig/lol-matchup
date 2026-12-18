/* 峡谷对位 · 界面交互 */
(function () {
  'use strict';
  const E = window.LOL_ENGINE;
  const K = window.LOL_KNOWLEDGE;
  const VERSION = E.version;

  const splashUrl = id => `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${id}_0.jpg`;
  const loadingUrl = id => `https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${id}_0.jpg`;
  const iconUrl = id => `https://ddragon.leagueoflegends.com/cdn/${VERSION}/img/champion/${id}.png`;
  const fallbackAttr = id => `onerror="this.onerror=null;this.src='${iconUrl(id)}'"`;

  const DMG_TEXT = { ad: '物理伤害', ap: '魔法伤害', mix: '混合伤害' };
  const LANE_ICON = { top: '⚔', jungle: '❖', mid: '✦', bot: '➶', support: '✚' };

  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));

  const slotMe = $('#slot-me');
  const slotFoe = $('#slot-foe');
  const statusBox = $('#arena-status');
  const statusText = $('#status-text');
  const reportEmpty = $('#report-empty');
  const reportBody = $('#report-body');
  const picker = $('#picker');
  const pickerGrid = $('#picker-grid');
  const pickerSearch = $('#picker-search');
  const pickerClear = $('#picker-clear');
  const pickerFilters = $('#picker-filters');
  const pickerCount = $('#picker-count');
  const pickerTitle = $('#picker-title');
  const pickerSide = $('#picker-side');
  const toastEl = $('#toast');

  const state = { me: null, foe: null };
  const modalState = { side: 'me', lane: 'all', query: '' };
  let pickerOpen = false;
  let toastTimer = null;

  /* ---------------- 工具 ---------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2000);
  }
  function getRecent() {
    try { return JSON.parse(localStorage.getItem('laneLab.recent') || '[]').filter(id => E.champMap[id]); }
    catch (e) { return []; }
  }
  function pushRecent(id) {
    try {
      const list = [id].concat(getRecent().filter(x => x !== id)).slice(0, 8);
      localStorage.setItem('laneLab.recent', JSON.stringify(list));
    } catch (e) { /* ignore */ }
  }

  /* ---------------- 滚动显现 ---------------- */
  let revealObserver = null;
  function initReveal() {
    if (!('IntersectionObserver' in window)) {
      $$('.reveal').forEach(el => el.classList.add('in'));
      return;
    }
    revealObserver = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          revealObserver.unobserve(en.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    $$('.reveal').forEach(el => {
      if (!el.classList.contains('in')) revealObserver.observe(el);
    });
  }
  function observeNew(root) {
    if (!revealObserver) return;
    root.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));
  }

  /* ---------------- 顶部导航滚动状态 ---------------- */
  const topbar = $('#topbar');
  function onScroll() {
    if (window.scrollY > 24) topbar.classList.add('scrolled');
    else topbar.classList.remove('scrolled');
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------------- 英雄卡渲染 ---------------- */
  function renderSlot(side) {
    const el = side === 'me' ? slotMe : slotFoe;
    const champ = side === 'me' ? state.me : state.foe;
    const isFoe = side === 'foe';
    if (!champ) {
      el.className = 'fighter fighter--empty' + (isFoe ? ' fighter--foe' : '');
      el.innerHTML = `
        <div class="fighter-empty">
          <div class="hex-plus${isFoe ? ' hex-plus--foe' : ''}"><span>+</span></div>
          <div class="empty-title">${isFoe ? '选择对线英雄' : '选择你的英雄'}</div>
          <div class="empty-sub">${isFoe ? '点击挑选你要面对的对手' : '点击挑选你要上场的英雄'}</div>
        </div>`;
      el.setAttribute('aria-label', isFoe ? '选择对线英雄' : '选择你的英雄');
      return;
    }
    const cls = K.classes[champ.cls];
    const lanes = champ.lanes.map(l => `<span class="pill ${isFoe ? 'pill--red' : 'pill--teal'}">${K.lanes[l]}</span>`).join('');
    el.className = 'fighter fighter--picked ' + (isFoe ? 'fighter--foe' : 'fighter--me');
    el.setAttribute('aria-label', `${champ.name}，点击更换英雄`);
    el.innerHTML = `
      <img class="fighter-art" src="${splashUrl(champ.id)}" alt="${esc(champ.name)} 原画" loading="eager" onerror="this.onerror=null;this.src='${loadingUrl(champ.id)}'">
      <div class="fighter-shade"></div>
      <div class="fighter-top">
        <span class="side-tag ${isFoe ? 'side-tag--foe' : ''}">${isFoe ? 'ENEMY · 对线英雄' : 'YOUR PICK · 我的英雄'}</span>
      </div>
      <div class="fighter-info">
        <div class="fighter-name">${esc(champ.name)}</div>
        <div class="fighter-title">${esc(champ.title)}</div>
        <div class="fighter-pills">
          ${lanes}
          <span class="pill ${isFoe ? 'pill--red' : ''}">${cls.name}</span>
          <span class="pill pill--muted">${DMG_TEXT[champ.dmg] || ''}</span>
        </div>
        <button class="fighter-change" type="button" data-change="${side}">
          <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M4 12a8 8 0 0 1 13.6-5.6L20 8M20 4v4h-4M20 12a8 8 0 0 1-13.6 5.6L4 16M4 20v-4h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          更换英雄
        </button>
      </div>`;
  }

  /* ---------------- 英雄选择弹窗 ---------------- */
  const LANE_FILTERS = [
    { k: 'all', label: '全部英雄' },
    { k: 'top', label: '上路' },
    { k: 'jungle', label: '打野' },
    { k: 'mid', label: '中路' },
    { k: 'bot', label: '下路' },
    { k: 'support', label: '辅助' }
  ];

  function renderFilters() {
    pickerFilters.innerHTML = LANE_FILTERS.map(f =>
      `<button type="button" class="filter-btn${modalState.lane === f.k ? ' active' : ''}" data-lane="${f.k}">${f.label}</button>`
    ).join('');
  }

  function matchQuery(c, q) {
    if (!q) return true;
    const s = q.trim().toLowerCase();
    if (!s) return true;
    const clsName = K.classes[c.cls].name;
    return c.name.toLowerCase().includes(s)
      || c.title.toLowerCase().includes(s)
      || c.id.toLowerCase().includes(s)
      || clsName.includes(s)
      || c.lanes.some(l => K.lanes[l].includes(s));
  }

  function pickCardHtml(c, side, used) {
    return `
      <button type="button" class="pick-card${side === 'foe' ? ' pick-card--foe' : ''}${used ? ' pick-card--used' : ''}" data-pick="${c.id}" ${used ? 'disabled' : ''} title="${esc(c.name)} · ${esc(c.title)}">
        <img src="${loadingUrl(c.id)}" alt="${esc(c.name)}" loading="lazy" ${fallbackAttr(c.id)}>
        <span class="pick-tag">${K.classes[c.cls].short} · ${K.lanes[c.lanes[0]]}</span>
        <span class="pick-name"><strong>${esc(c.name)}</strong><small>${esc(c.title)}</small></span>
      </button>`;
  }

  function renderPicker() {
    const side = modalState.side;
    const otherId = side === 'me' ? state.foe : state.me;
    const q = modalState.query.trim();
    const lane = modalState.lane;
    const list = E.champions.filter(c => (lane === 'all' || c.lanes.includes(lane)) && matchQuery(c, q));
    let html = '';
    if (!q && lane === 'all') {
      const recent = getRecent().map(id => E.champMap[id]).filter(Boolean).filter(c => c.id !== otherId);
      if (recent.length) {
        html += `<div class="picker-section-label">最近使用</div>` + recent.map(c => pickCardHtml(c, side, false)).join('');
        html += `<div class="picker-section-label">全部英雄 · ${E.champions.length}</div>`;
        html += E.champions.map(c => pickCardHtml(c, side, c.id === otherId)).join('');
      } else {
        html += E.champions.map(c => pickCardHtml(c, side, c.id === otherId)).join('');
      }
    } else {
      html += list.length
        ? list.map(c => pickCardHtml(c, side, c.id === otherId)).join('')
        : `<div class="picker-empty">没有找到匹配「${esc(q)}」的英雄，换个关键词试试。</div>`;
    }
    pickerGrid.innerHTML = html;
    pickerGrid.scrollTop = 0;
    pickerCount.textContent = `共 ${list.length} 位英雄${lane !== 'all' ? ' · ' + K.lanes[lane] : ''}${otherId ? ' · 已选对位英雄不可重复选择' : ''}`;
    pickerClear.hidden = !q;
  }

  function openPicker(side) {
    modalState.side = side;
    modalState.lane = 'all';
    modalState.query = '';
    pickerSide.textContent = side === 'me' ? '我方视角 · YOUR PICK' : '对手视角 · ENEMY PICK';
    pickerTitle.textContent = side === 'me' ? '选择你的英雄' : '选择对线英雄';
    pickerSearch.value = '';
    renderFilters();
    renderPicker();
    picker.hidden = false;
    pickerOpen = true;
    document.body.style.overflow = 'hidden';
    setTimeout(() => pickerSearch.focus(), 40);
  }
  function closePicker() {
    picker.hidden = true;
    pickerOpen = false;
    document.body.style.overflow = '';
  }

  /* ---------------- 状态与报告 ---------------- */
  function updateUrl() {
    const url = new URL(location.href);
    if (state.me && state.foe) {
      url.searchParams.set('me', state.me.id);
      url.searchParams.set('vs', state.foe.id);
    } else {
      url.searchParams.delete('me');
      url.searchParams.delete('vs');
    }
    history.replaceState(null, '', url.toString());
  }

  function updateStatus() {
    if (state.me && state.foe) {
      statusBox.classList.add('ready');
      const lane = E.analyze(state.me.id, state.foe.id).laneName;
      statusText.textContent = `已就位 · ${lane}对位 · 对位报告已生成，下滑查看`;
    } else {
      statusBox.classList.remove('ready');
      statusText.textContent = state.me ? `已选择 ${state.me.name}，再选择对线英雄即可生成报告` : (state.foe ? `已选择对线英雄 ${state.foe.name}，再选择你的英雄` : '双方英雄就位后，将自动生成对位报告');
    }
  }

  function pickChampion(id) {
    const champ = E.champMap[id];
    if (!champ) return;
    const side = modalState.side;
    if ((side === 'me' && state.foe && state.foe.id === id) || (side === 'foe' && state.me && state.me.id === id)) {
      toast('双方不能选择同一位英雄');
      return;
    }
    state[side] = champ;
    pushRecent(id);
    closePicker();
    renderSlot(side);
    updateUrl();
    updateStatus();
    if (state.me && state.foe) {
      runAnalysis({ scroll: true });
    } else {
      showEmptyReport();
    }
  }

  function showEmptyReport() {
    reportBody.hidden = true;
    reportBody.innerHTML = '';
    reportEmpty.hidden = false;
  }

  function runAnalysis(opts) {
    opts = opts || {};
    if (!state.me || !state.foe) return;
    const r = E.analyze(state.me.id, state.foe.id);
    if (!r) return;
    renderReport(r);
    reportEmpty.hidden = true;
    reportBody.hidden = false;
    animateBars();
    observeNew(reportBody);
    if (opts.scroll) {
      setTimeout(() => {
        const top = reportBody.getBoundingClientRect().top + window.scrollY - 78;
        window.scrollTo({ top, behavior: 'smooth' });
      }, 120);
    }
  }

  function animateBars() {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        reportBody.querySelectorAll('.odds-fill').forEach(el => { el.style.width = el.dataset.w + '%'; });
        reportBody.querySelectorAll('.phase-bar-fill').forEach(el => {
          if (el.dataset.neg === '1') { el.style.left = (50 - Number(el.dataset.pct)) + '%'; el.style.width = el.dataset.pct + '%'; }
          else { el.style.left = '50%'; el.style.width = el.dataset.pct + '%'; }
        });
      });
    });
  }

  function renderReport(r) {
    const A = r.A, B = r.B;
    const aCls = K.classes[A.cls], bCls = K.classes[B.cls];

    const phaseCards = r.phases.map(p => {
      const pct = Math.min(50, Math.abs(p.score) / 3.4 * 50);
      const neg = p.score < 0;
      return `
        <article class="phase-card ${p.label.k} reveal">
          <div class="phase-head">
            <span class="phase-lv">${p.lv}</span>
            <span class="badge">${p.label.t}</span>
          </div>
          <div class="phase-name">${p.title}</div>
          <div class="phase-sub">${p.sub}</div>
          <div class="phase-bar"><div class="phase-bar-fill${neg ? ' neg' : ''}" data-pct="${pct.toFixed(1)}" data-neg="${neg ? 1 : 0}"></div></div>
          <p class="phase-text">${esc(p.text)}</p>
        </article>`;
    }).join('');

    const tlNodes = r.timeline.map(n => {
      const sideText = n.side === 'me' ? '你方占优' : (n.side === 'foe' ? '对手占优' : '双方均势');
      return `
        <div class="tl-node tl-node--${n.side}">
          <div class="tl-dot">${n.lv}</div>
          <div class="tl-card">
            <div class="tl-name"><strong>${n.name}</strong><span class="tl-badge ${n.label.k}">${sideText}</span></div>
            <p class="tl-text">${esc(n.text)}</p>
          </div>
        </div>`;
    }).join('');

    const planCards = r.plans.map(p => `
      <article class="plan-card reveal">
        <div class="plan-icon">${p.icon}</div>
        <div>
          <div class="plan-title">${p.title}</div>
          <p class="plan-text">${esc(p.text)}</p>
        </div>
      </article>`).join('');

    const tipItems = r.tips.map(t => {
      const cls = t.t === '对位注意' ? ' tip-item--note' : (t.t === '制胜细节' ? ' tip-item--mu' : '');
      return `<li class="tip-item${cls}"><span class="tip-tag">${t.t}</span><span class="tip-text">${esc(t.text)}</span></li>`;
    }).join('');

    const counterBlock = r.theirTips.length ? `
      <div class="counter-panel reveal">
        <h4>⚠ 对手的赢面 · 他可能会这样打你</h4>
        <ul>${r.theirTips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      </div>` : '';

    const profileHtml = (c, cls, isFoe) => {
      const lanes = c.lanes.map(l => `<span class="pill pill--muted">${K.lanes[l]}</span>`).join('');
      const spikes = r.spikes[isFoe ? 'B' : 'A'].map(s => `<span class="chip${isFoe ? ' chip--foe' : ''}">${s}</span>`).join('');
      return `
        <div class="profile${isFoe ? ' profile--foe' : ''}">
          <div class="profile-head">
            <img class="profile-art" src="${loadingUrl(c.id)}" alt="${esc(c.name)}" loading="lazy" ${fallbackAttr(c.id)}>
            <div>
              <div class="profile-name">${esc(c.name)}</div>
              <div class="profile-sub">${esc(c.title)}</div>
              <div class="profile-pills">
                <span class="pill">${K.classes[c.cls].name}</span>
                ${lanes}
                <span class="pill pill--muted">${DMG_TEXT[c.dmg] || ''}</span>
              </div>
            </div>
          </div>
          <div class="profile-rows">
            <div class="prow"><span class="prow-label">参考出装</span><span class="prow-val">${esc(c.core || cls.core)}</span></div>
            <div class="prow"><span class="prow-label">召唤师技能</span><span class="prow-val">${esc(c.sum || cls.sum)}</span></div>
            <div class="prow"><span class="prow-label">核心连招</span><span class="prow-val">${esc(c.combo)}</span></div>
            <div class="prow"><span class="prow-label">强势期</span><span class="prow-val">${spikes}</span></div>
          </div>
        </div>`;
    };

    const sourcePill = r.curated
      ? `<span class="pill pill--teal">✦ 精选对位笔记</span>`
      : `<span class="pill pill--muted">智能推演</span>`;

    reportBody.innerHTML = `
      <div class="report-head reveal">
        <div>
          <div class="eyebrow"><i></i>MATCHUP REPORT · 对位报告</div>
          <h2 class="report-title">${esc(A.name)}<i>VS</i>${esc(B.name)}</h2>
          <div class="report-meta">
            <span class="pill">${r.laneName}对位</span>
            ${r.sharedLane ? '' : `<span class="pill pill--muted">跨分路参考 · ${esc(A.name)} 主打${K.lanes[A.lanes[0]]}</span>`}
            ${sourcePill}
            <span class="pill pill--muted">S16 · ${VERSION}</span>
          </div>
        </div>
        <div class="report-tools">
          <button class="btn" type="button" data-act="copy">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
            复制链接
          </button>
          <button class="btn" type="button" data-act="swap">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h11l-3-3M17 17H6l3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            交换先后手
          </button>
          <button class="btn" type="button" data-act="random">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="9" r="1.3" fill="currentColor"/><circle cx="15" cy="15" r="1.3" fill="currentColor"/><circle cx="15" cy="9" r="1.3" fill="currentColor"/><circle cx="9" cy="15" r="1.3" fill="currentColor"/></svg>
            随机一组
          </button>
        </div>
      </div>

      <section class="verdict verdict--${r.verdict.k} reveal">
        <div class="verdict-main">
          <div class="verdict-kicker">综合判定 · 你的英雄视角 · ${r.verdict.en}</div>
          <div class="verdict-title">${r.verdict.t}</div>
          <div class="verdict-sub">${r.verdict.sub}</div>
          <div class="odds">
            <div class="odds-names"><span>${esc(A.name)}</span><span>${esc(B.name)}</span></div>
            <div class="odds-bar"><div class="odds-fill" data-w="${r.winRate}"></div><div class="odds-mid"></div></div>
            <div class="odds-nums"><span>${r.winRate}%</span><span>${100 - r.winRate}%</span></div>
            <div class="odds-note">* 胜率估算基于英雄原型克制、成长曲线与英雄机制推演，仅供对线参考</div>
          </div>
        </div>
        <div class="verdict-side">
          <p class="verdict-summary">${esc(r.summary)}</p>
          <div class="spike-row">
            <div class="spike-group"><span class="spike-label">你的强势期</span><div class="spike-chips">${r.spikes.A.map(s => `<span class="chip">${s}</span>`).join('')}</div></div>
            <div class="spike-group"><span class="spike-label">对手强势期</span><div class="spike-chips">${r.spikes.B.map(s => `<span class="chip chip--foe">${s}</span>`).join('')}</div></div>
          </div>
        </div>
      </section>

      <h3 class="sec-title reveal">三阶段走势 <small>对线期 · 节奏期 · 决胜期</small></h3>
      <div class="phase-grid">${phaseCards}</div>

      <h3 class="sec-title reveal">对线节奏时间轴 <small>什么时间，该干什么</small></h3>
      <div class="timeline reveal"><div class="tl-nodes">${tlNodes}</div></div>

      <h3 class="sec-title reveal">对线思路</h3>
      <div class="plans">${planCards}</div>

      <h3 class="sec-title reveal">实战技巧 <small>本命要点 · 对位注意 · 制胜细节</small></h3>
      <div class="two-col">
        <div class="panel reveal">
          <div class="panel-title">给你的对位建议</div>
          <ul class="tips-list">${tipItems}</ul>
          ${counterBlock}
        </div>
        <div class="panel reveal">
          <div class="panel-title">对位数据速览</div>
          <ul class="tips-list">
            <li class="tip-item"><span class="tip-tag">对线强度</span><span class="tip-text">${esc(A.name)}（${aCls.name}） vs ${esc(B.name)}（${bCls.name}）：${esc(aCls.strength)} 对上 ${esc(bCls.strength)}。</span></li>
            <li class="tip-item tip-item--note"><span class="tip-tag">各自短板</span><span class="tip-text">${esc(A.name)}：${esc(aCls.weakness)}；${esc(B.name)}：${esc(bCls.weakness)}。</span></li>
            <li class="tip-item tip-item--mu"><span class="tip-tag">节奏建议</span><span class="tip-text">${r.overall >= 0.45 ? `${esc(A.name)} 争取在 6-15 分钟把对线优势换成镀层与资源，别把比赛拖进对手的团战节奏。` : (r.overall > -0.45 ? '前 6 级稳住血量，6 级后配合打野打第一波人数差；谁能先动谁拿主动权。' : `${esc(A.name)} 以吃经验、保发育为主，围绕 6 级、11 级大招节点呼叫打野反打，避免单线被打穿。`)}</span></li>
          </ul>
        </div>
      </div>

      <h3 class="sec-title reveal">英雄档案 <small>参考出装 · 技能连招 · 强势节点</small></h3>
      <div class="profiles">${profileHtml(A, aCls, false)}${profileHtml(B, bCls, true)}</div>

      <p class="report-note reveal"><b>温馨提示：</b>本报告是英雄机制、对位克制与成长曲线层面的参考，胜率数字不代表绝对强度；具体数值、出装与版本强弱请以当前补丁和实战为准。当前数据基于 Riot Data Dragon ${VERSION}，共收录 ${E.champions.length} 位英雄。</p>`;
  }

  /* ---------------- 动作 ---------------- */
  function swapSides() {
    if (!state.me && !state.foe) return;
    const t = state.me; state.me = state.foe; state.foe = t;
    renderSlot('me'); renderSlot('foe');
    updateUrl(); updateStatus();
    if (state.me && state.foe) runAnalysis({ scroll: false });
    toast('已交换先后手');
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function randomMatchup() {
    const lanes = ['top', 'mid', 'bot', 'support', 'jungle'];
    const lane = lanes[Math.floor(Math.random() * lanes.length)];
    const pool = shuffle(E.champions.filter(c => c.lanes.includes(lane)));
    if (pool.length < 2) return;
    state.me = pool[0];
    state.foe = pool[1];
    pushRecent(state.me.id); pushRecent(state.foe.id);
    renderSlot('me'); renderSlot('foe');
    updateUrl(); updateStatus();
    runAnalysis({ scroll: true });
    toast(`随机对位：${state.me.name} vs ${state.foe.name}`);
  }

  function resetAll() {
    state.me = null; state.foe = null;
    renderSlot('me'); renderSlot('foe');
    updateUrl(); updateStatus();
    showEmptyReport();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function copyLink() {
    const url = location.href;
    const done = () => toast('已复制对位链接，发给队友即可查看');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(() => legacyCopy(url, done));
    } else legacyCopy(url, done);
  }
  function legacyCopy(text, cb) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); cb(); } catch (e) { toast('复制失败，请手动复制地址栏链接'); }
    document.body.removeChild(ta);
  }

  /* ---------------- 事件绑定 ---------------- */
  slotMe.addEventListener('click', e => {
    if (e.target.closest('[data-change]') || !e.target.closest('.fighter-info')) { openPicker('me'); return; }
    openPicker('me');
  });
  slotFoe.addEventListener('click', e => {
    if (e.target.closest('[data-change]') || !e.target.closest('.fighter-info')) { openPicker('foe'); return; }
    openPicker('foe');
  });
  [slotMe, slotFoe].forEach(el => {
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPicker(el.dataset.side); }
    });
  });

  $('#btn-swap').addEventListener('click', swapSides);
  $('#btn-random').addEventListener('click', randomMatchup);

  reportBody.addEventListener('click', e => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    if (act === 'copy') copyLink();
    else if (act === 'swap') swapSides();
    else if (act === 'random') randomMatchup();
  });

  picker.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) { closePicker(); return; }
    const card = e.target.closest('[data-pick]');
    if (card && !card.disabled) pickChampion(card.dataset.pick);
  });
  pickerFilters.addEventListener('click', e => {
    const btn = e.target.closest('[data-lane]');
    if (!btn) return;
    modalState.lane = btn.dataset.lane;
    renderFilters();
    renderPicker();
  });
  pickerSearch.addEventListener('input', () => {
    modalState.query = pickerSearch.value;
    renderPicker();
  });
  pickerSearch.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const first = pickerGrid.querySelector('.pick-card:not(.pick-card--used)');
      if (first) pickChampion(first.dataset.pick);
    }
  });
  pickerClear.addEventListener('click', () => {
    pickerSearch.value = ''; modalState.query = ''; renderPicker(); pickerSearch.focus();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && pickerOpen) { closePicker(); return; }
    if (!pickerOpen && e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) {
      e.preventDefault(); openPicker(state.me ? (state.foe ? 'me' : 'foe') : 'me');
    }
  });

  /* ---------------- 背景余烬粒子 ---------------- */
  function initEmbers() {
    const c = document.getElementById('embers');
    if (!c) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = c.getContext('2d');
    let w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    let parts = [];
    function resize() {
      w = window.innerWidth; h = window.innerHeight;
      c.width = Math.floor(w * dpr); c.height = Math.floor(h * dpr);
      c.style.width = w + 'px'; c.style.height = h + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function make() {
      parts = [];
      const count = Math.max(22, Math.min(54, Math.round(w / 26)));
      for (let i = 0; i < count; i++) {
        const teal = Math.random() < 0.22;
        parts.push({
          x: Math.random() * w, y: Math.random() * h,
          r: 0.6 + Math.random() * 1.8,
          vx: (Math.random() - 0.5) * 0.18,
          vy: -(0.12 + Math.random() * 0.38),
          a: 0.12 + Math.random() * 0.4,
          ph: Math.random() * Math.PI * 2,
          teal
        });
      }
    }
    function tick() {
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.x += p.vx + Math.sin(p.ph) * 0.12; p.y += p.vy; p.ph += 0.012;
        if (p.y < -12) { p.y = h + 10; p.x = Math.random() * w; }
        if (p.x < -12) p.x = w + 10;
        if (p.x > w + 12) p.x = -10;
        const alpha = p.a * (0.6 + 0.4 * Math.sin(p.ph * 1.4));
        ctx.beginPath();
        ctx.fillStyle = p.teal ? `rgba(10,200,185,${alpha})` : `rgba(214,182,116,${alpha})`;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      requestAnimationFrame(tick);
    }
    resize(); make(); tick();
    let rt;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { resize(); make(); }, 180); });
  }

  /* ---------------- 初始化 ---------------- */
  function init() {
    $('#ver-text').textContent = VERSION;
    $('#foot-ver').textContent = VERSION;
    renderSlot('me'); renderSlot('foe');

    const params = new URLSearchParams(location.search);
    const meId = params.get('me'), vsId = params.get('vs');
    if (meId && vsId && E.champMap[meId] && E.champMap[vsId] && meId !== vsId) {
      state.me = E.champMap[meId];
      state.foe = E.champMap[vsId];
      renderSlot('me'); renderSlot('foe');
      updateStatus();
      runAnalysis({ scroll: false });
    }
    initReveal();
    initEmbers();
    onScroll();
  }
  init();
})();
