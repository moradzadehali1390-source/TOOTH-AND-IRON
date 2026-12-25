/* =========================================================================
   TOOTH & IRON — HUD, menus, tooltips, manual and end-of-match screens
   ========================================================================= */
(function (global) {
  'use strict';
  const TI = global.TI, G = TI.Game, W = TI.World, S = global.Sprites, C = TI.CORE, VC = TI.COMMANDER;
  const $ = (id) => document.getElementById(id);
  const UI = TI.UI = {};
  let app = null;
  const el = {};
  const cards = { units: {}, builds: {} };
  const cardList = [];
  let hoverKey = null;
  let tipIdx = 0, tipTimer = 0;
  let pipEls = [];
  let endData = null;
  let prev = {};

  const TIPS = [
    'Left-click the ground to move your Flag-Bearer around the battlefield.',
    'Right-click the ground to replant your Rally Flag — new troops march to it.',
    'Furnaces pay for themselves in ~14s. Build them early, behind your Core.',
    'Left-click an enemy Core to focus your nearby troops on it.',
    'SPACE: Overclock Surge heals and supercharges allies near your Flag-Bearer.',
    'Glowing scrap caches give +18 scrap when smashed by any of your units.',
    'Bulwarks soak 40% of ranged damage. Put them in front of your gunners.',
    'Phantoms are invisible while cloaked and ambush for 1.6× damage.',
    'Click a slot in the training queue to cancel it for a full refund.',
    'Arc Turrets out-range every unit (180). Screen with Bulwarks and let Panzers and Titans crack them.',
    'Stick close to your Flag-Bearer: its aura gives +18% attack speed and +12% damage.',
    'A fallen Flag-Bearer redeploys from your Core after 7 seconds. No scrap cost.',
  ];

  /* ------------------------------ helpers ------------------------------ */
  function mk(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function setText(node, val) {
    if (!node) return;
    if (node._t !== val) { node._t = val; node.textContent = val; }
  }
  function setHTML(node, val) {
    if (!node) return;
    if (node._h !== val) { node._h = val; node.innerHTML = val; }
  }
  function toggleCls(node, cls, on) {
    if (!node) return;
    const key = '_c_' + cls;
    on = !!on;
    if (node[key] === on) return;
    node[key] = on;
    node.classList.toggle(cls, on);
  }
  function fmtTime(t) {
    t = Math.max(0, t);
    const m = Math.floor(t / 60), s = Math.floor(t % 60);
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function fmtSupply(v) {
    const r = Math.round(v * 10) / 10;
    return (Math.abs(r - Math.round(r)) < 0.05) ? String(Math.round(r)) : r.toFixed(1);
  }
  function fmtBig(n) {
    if (n >= 10000) return (n / 1000).toFixed(1) + 'k';
    if (n >= 1000) return (n / 1000).toFixed(2) + 'k';
    return String(Math.round(n));
  }
  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  /* ------------------------------ best times ------------------------------ */
  function bestKey(diff) { return 'ti_best_' + diff; }
  function getBest(diff) {
    try { const v = parseFloat(localStorage.getItem(bestKey(diff))); return isFinite(v) && v > 0 ? v : null; } catch (e) { return null; }
  }
  function setBest(diff, t) {
    try { localStorage.setItem(bestKey(diff), String(t)); } catch (e) { /* ignore */ }
  }
  UI.getBest = getBest;

  /* ================================ INIT ================================ */
  UI.init = function (application) {
    app = application;
    const ids = ['stage', 'screen-menu', 'hud', 'hud-top', 'hud-bottom', 'core0-hp-txt', 'core0-bar', 'core1-hp-txt', 'core1-bar',
      'match-timer', 'hud-diff', 'wave-intel', 'objective-txt', 'placement-banner', 'toasts', 'scrap-val', 'scrap-inc', 'supply-val',
      'supply-pips', 'hero-icon', 'hero-status', 'hero-hp', 'hero-sub', 'surge-btn', 'surge-cd', 'surge-cd-txt', 'queue-slots',
      'cards-units', 'cards-buildings', 'tip-text', 'minimap', 'tooltip', 'manual-modal', 'manual-roster', 'manual-buildings',
      'pause-modal', 'end-modal', 'end-stamp', 'end-title', 'end-sub', 'end-stats', 'end-best', 'end-panel',
      'best-time-menu', 'diff-desc', 'sound-menu-label', 'sound-pause-label', 'btn-sound-hud', 'toasts', 'btn-deploy'];
    for (const id of ids) el[id] = $(id);
    el.objective = document.querySelector('.objective');
    el.core0Wrap = el['core0-bar'] ? el['core0-bar'].parentElement : null;
    el.core1Wrap = el['core1-bar'] ? el['core1-bar'].parentElement : null;
    el.endPanel = document.querySelector('.end-panel');

    buildSupplyPips();
    buildCards();
    buildManual();
    paintHeroIcon();
    bindEvents();
    UI.setSoundState(TI.Audio ? TI.Audio.isMuted() : false);
  };

  /* ------------------------------ supply pips ------------------------------ */
  function buildSupplyPips() {
    const wrap = el['supply-pips'];
    if (!wrap) return;
    wrap.innerHTML = '';
    pipEls = [];
    for (let i = 0; i < C.supplyCap; i++) {
      const p = document.createElement('i');
      p.className = 'pip';
      wrap.appendChild(p);
      pipEls.push(p);
    }
  }

  /* ------------------------------ hero icon ------------------------------ */
  function paintHeroIcon() {
    const c = el['hero-icon'];
    if (!c) return;
    c.width = 80; c.height = 80;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 80, 80);
    const ic = S.icon('commander', 0, 80, 80);
    ctx.drawImage(ic, 0, 0);
  }

  /* ================================ CARDS ================================ */
  function unitCardStats(D) {
    const out = [];
    out.push(`<span>HP <b>${D.hp}</b></span>`);
    out.push(`<span>DMG <b>${D.dmg}${D.count ? ' ×' + D.count : ''}</b></span>`);
    if (D.count) out.push(`<span>UNITS <b>${D.count}</b></span>`);
    out.push(`<span>RATE <b>${D.cooldown.toFixed(2)}s</b></span>`);
    out.push(D.range >= 40 ? `<span>RANGE <b>${D.range}</b></span>` : `<span>RANGE <b>MELEE</b></span>`);
    out.push(`<span>SPEED <b>${D.speed}</b></span>`);
    if (D.rangedResist) out.push(`<span>RANGED RESIST <b>${Math.round((1 - D.rangedResist) * 100)}%</b></span>`);
    if (D.structureBonus) out.push(`<span>VS STRUCTURES <b>+${Math.round((D.structureBonus - 1) * 100)}%</b></span>`);
    if (D.splash) out.push(`<span>SPLASH <b>${D.splash}</b></span>`);
    if (D.flying) out.push(`<span>AIR <b>FLYING</b></span>`);
    if (D.healer) out.push(`<span>HEAL <b>${D.healAmt} / ${D.healCooldown}s</b></span>`);
    if (D.healer) out.push(`<span>REPAIR <b>${D.repairAmt} / ${D.healCooldown}s</b></span>`);
    if (D.cloak) out.push(`<span>CLOAK <b>STEALTH</b></span>`);
    if (D.maxAlive) out.push(`<span>FIELD LIMIT <b>${D.maxAlive}</b></span>`);
    return out.join('');
  }
  function buildingCardStats(B) {
    const out = [];
    out.push(`<span>HP <b>${B.hp}</b></span>`);
    if (B.income) out.push(`<span>INCOME <b>+${B.income} scrap/s</b></span>`);
    if (B.dmg) { out.push(`<span>DMG <b>${B.dmg}</b></span>`); out.push(`<span>RATE <b>${B.cooldown.toFixed(2)}s</b></span>`); out.push(`<span>RANGE <b>${B.range}</b></span>`); }
    if (B.healUnit) out.push(`<span>HEALS UNITS <b>${B.healUnit} HP/s</b></span>`);
    if (B.healStruct) out.push(`<span>REPAIRS STRUCTURES <b>${B.healStruct} HP/s</b></span>`);
    if (B.healRadius) out.push(`<span>RADIUS <b>${B.healRadius}</b></span>`);
    out.push(`<span>TIME <b>${B.buildTime.toFixed(1)}s</b></span>`);
    out.push(`<span>LIMIT <b>${B.limit}</b></span>`);
    return out.join('');
  }
  function tooltipHTML(kind, key) {
    if (kind === 'unit') {
      const D = TI.UNITS[key];
      return `<div class="tt-head"><span class="tt-name">${D.name}</span><span class="tt-role">${D.role} · [${D.hotkey}]</span></div>` +
        `<div class="tt-cost"><span>COST <b>${D.cost}</b> SCRAP</span><span>SUPPLY <b>${D.supply}</b></span><span>BUILD <b>${D.buildTime.toFixed(1)}s</b></span></div>` +
        `<div class="tt-stats">${unitCardStats(D)}</div>` +
        `<div class="tt-desc">${D.desc}</div>`;
    }
    const B = TI.BUILDINGS[key];
    return `<div class="tt-head"><span class="tt-name">${B.name}</span><span class="tt-role">${B.role} · [${B.hotkey}]</span></div>` +
      `<div class="tt-cost"><span>COST <b>${B.cost}</b> SCRAP</span><span>BUILD <b>${B.buildTime.toFixed(1)}s</b></span></div>` +
      `<div class="tt-stats">${buildingCardStats(B)}</div>` +
      `<div class="tt-desc">${B.desc}</div>`;
  }
  function tipForCard(kind, key) {
    const D = kind === 'unit' ? TI.UNITS[key] : TI.BUILDINGS[key];
    return `<b style="color:#ffe0a8">${D.name}</b> — ${D.role} · ${D.cost} scrap${kind === 'unit' ? ' · ' + D.supply + ' supply' : ' · limit ' + D.limit}`;
  }

  function buildCards() {
    const uWrap = el['cards-units'], bWrap = el['cards-buildings'];
    uWrap.innerHTML = ''; bWrap.innerHTML = '';
    for (const key of TI.UNIT_ORDER) {
      const D = TI.UNITS[key];
      const btn = mk('button', 'card');
      btn.dataset.kind = 'unit'; btn.dataset.key = key;
      const icon = S.icon(D.sprite, 0, 124, 80);
      icon.className = 'icon';
      btn.appendChild(icon);
      btn.appendChild(mk('span', 'hk', D.hotkey));
      btn.appendChild(mk('span', 'nm', D.name));
      const cost = mk('span', 'cost'); cost.innerHTML = '<i class="sc"></i>' + D.cost; btn.appendChild(cost);
      const sup = mk('span', 'sup'); sup.innerHTML = '<i></i>' + D.supply; btn.appendChild(sup);
      if (D.maxAlive) { const lim = mk('span', 'lim', '0/' + D.maxAlive); btn.appendChild(lim); }
      const aff = mk('i', 'aff'); btn.appendChild(aff);
      uWrap.appendChild(btn);
      cards.units[key] = { btn, aff, lim: btn.querySelector('.lim'), sig: null, lastP: -1 };
      cardList.push({ kind: 'unit', key, btn });
    }
    for (const key of TI.BUILDING_ORDER) {
      const B = TI.BUILDINGS[key];
      const btn = mk('button', 'card');
      btn.dataset.kind = 'build'; btn.dataset.key = key;
      const icon = S.icon(B.sprite, 0, 80, 80);
      icon.className = 'icon';
      btn.appendChild(icon);
      const txt = mk('div', 'b-txt');
      txt.appendChild(mk('div', 'nm', B.name));
      const sub = mk('div', 'b-sub');
      const subTxt = key === 'furnace' ? '+' + B.income + '/s' : key === 'turret' ? B.range + ' rng' : 'heal aura';
      sub.innerHTML = `<i class="sc"></i>${B.cost}<small>${subTxt}</small>`;
      txt.appendChild(sub);
      btn.appendChild(txt);
      btn.appendChild(mk('span', 'hk', B.hotkey));
      const cnt = mk('span', 'cnt', '0/' + B.limit);
      btn.appendChild(cnt);
      bWrap.appendChild(btn);
      cards.builds[key] = { btn, cnt, sig: null };
      cardList.push({ kind: 'build', key, btn });
    }
  }

  function onCardEnter(c) {
    hoverKey = c.key + ':' + c.kind;
    const tip = el['tip-text'];
    if (tip) { tip._h = null; tip.innerHTML = tipForCard(c.kind, c.key); }
    showTooltip(c.btn, tooltipHTML(c.kind, c.key));
  }
  function onCardLeave(c) {
    if (hoverKey === c.key + ':' + c.kind) hoverKey = null;
    hideTooltip();
    const tip = el['tip-text'];
    if (tip) { tip._h = null; tip.innerHTML = TIPS[tipIdx]; }
  }
  function stagePos(node) {
    let x = 0, y = 0, n = node;
    while (n && n !== el.stage) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x, y };
  }
  function showTooltip(cardEl, html) {
    const tt = el.tooltip;
    if (!tt) return;
    tt.innerHTML = html;
    tt.classList.remove('hidden');
    const p = stagePos(cardEl);
    const w = tt.offsetWidth, h = tt.offsetHeight;
    const cx = p.x + cardEl.offsetWidth / 2;
    const left = Math.max(8, Math.min(1280 - w - 8, Math.round(cx - w / 2)));
    const top = Math.max(56, Math.round(p.y - h - 12));
    tt.style.left = left + 'px';
    tt.style.top = top + 'px';
  }
  function hideTooltip() {
    if (el.tooltip) el.tooltip.classList.add('hidden');
  }

  /* ================================ MANUAL ================================ */
  function buildManual() {
    const roster = el['manual-roster'];
    if (roster) {
      roster.innerHTML = '';
      for (const key of TI.UNIT_ORDER) {
        const D = TI.UNITS[key];
        const row = mk('div', 'r-row');
        const ic = S.icon(D.sprite, 0, 84, 72); row.appendChild(ic);
        const txt = mk('div', 'r-txt');
        const line = mk('div', 'r-line');
        line.innerHTML = `<span class="r-name">${D.hotkey} · ${D.name}<small>${D.role}</small></span>` +
          `<span class="r-stats">${D.cost} SCRAP · ${D.supply} SUP${D.count ? ' · ×' + D.count : ''}</span>`;
        txt.appendChild(line);
        txt.appendChild(mk('div', 'r-desc', D.desc));
        row.appendChild(txt);
        roster.appendChild(row);
      }
    }
    const bl = el['manual-buildings'];
    if (bl) {
      bl.innerHTML = '';
      for (const key of TI.BUILDING_ORDER) {
        const B = TI.BUILDINGS[key];
        const row = mk('div', 'r-row');
        const ic = S.icon(B.sprite, 0, 84, 72); row.appendChild(ic);
        const txt = mk('div', 'r-txt');
        const line = mk('div', 'r-line');
        const eff = key === 'furnace' ? `+${B.income}/s` : key === 'turret' ? `${B.dmg} DMG · ${B.range} RANGE` : `${B.healUnit} HP/s · ${B.healRadius} RADIUS`;
        line.innerHTML = `<span class="r-name">${B.hotkey} · ${B.name}<small>${B.role}</small></span>` +
          `<span class="r-stats">${B.cost} SCRAP · ${eff}</span>`;
        txt.appendChild(line);
        txt.appendChild(mk('div', 'r-desc', B.desc));
        row.appendChild(txt);
        bl.appendChild(row);
      }
    }
  }

  /* ================================ EVENTS ================================ */
  function bindEvents() {
    // cards
    for (const c of cardList) {
      const rec = c.kind === 'unit' ? cards.units[c.key] : cards.builds[c.key];
      c.btn.addEventListener('mouseenter', () => onCardEnter(c));
      c.btn.addEventListener('mouseleave', () => onCardLeave(c));
      c.btn.addEventListener('focus', () => onCardEnter(c));
      c.btn.addEventListener('blur', () => onCardLeave(c));
      c.btn.addEventListener('click', (e) => {
        e.preventDefault();
        c.btn.blur();
        if (!app || !app.isPlaying()) return;
        if (c.kind === 'unit') G.enqueueUnit(0, c.key);
        else G.startPlacement(c.key);
      });
      rec.el = c.btn;
    }
    // queue slots (delegation)
    if (el['queue-slots']) {
      el['queue-slots'].addEventListener('mousedown', (e) => {
        e.preventDefault();
        const slot = e.target.closest ? e.target.closest('.q-slot') : null;
        if (!slot || slot.dataset.idx === undefined) return;
        if (!app || !app.isPlaying()) return;
        const idx = parseInt(slot.dataset.idx, 10);
        if (slot.classList.contains('filled')) G.cancelQueue(0, idx);
      });
    }
    // surge
    if (el['surge-btn']) el['surge-btn'].addEventListener('click', (e) => {
      e.preventDefault(); el['surge-btn'].blur();
      if (app) app.trySurge();
    });
    // minimap
    if (el.minimap) {
      el.minimap.addEventListener('mousedown', (e) => {
        e.preventDefault(); e.stopPropagation();
        if (!app || !app.isPlaying()) return;
        const r = el.minimap.getBoundingClientRect();
        const wx = (e.clientX - r.left) / r.width * W.w;
        const wy = (e.clientY - r.top) / r.height * W.h;
        app.minimapOrder(Math.max(0, Math.min(W.w, wx)), Math.max(0, Math.min(W.h, wy)), e.button);
      });
      el.minimap.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    // menu buttons
    const click = (id, fn) => { const n = $(id); if (n) n.addEventListener('click', (e) => { e.preventDefault(); if (n.blur) n.blur(); fn(e); }); };
    click('btn-deploy', () => app.deploy());
    document.querySelectorAll('.diff-pill').forEach((p) => {
      p.addEventListener('click', (e) => { e.preventDefault(); p.blur(); app.setDifficulty(p.dataset.diff); });
    });
    click('btn-manual-menu', () => app.openManual('menu'));
    click('btn-sound-menu', () => app.toggleSound());
    click('btn-sound-pause', () => app.toggleSound());
    click('btn-sound-hud', () => app.toggleSound());
    click('btn-manual-hud', () => app.openManual('playing'));
    click('btn-manual-pause', () => app.openManual('paused'));
    click('btn-pause-hud', () => app.pause());
    click('btn-resume', () => app.resume());
    click('btn-restart', () => app.restart());
    click('btn-quit', () => app.quitToMenu());
    click('btn-again', () => app.playAgain());
    click('btn-end-menu', () => app.quitToMenu());
    document.querySelectorAll('[data-close="manual"]').forEach((b) => {
      b.addEventListener('click', (e) => { e.preventDefault(); app.closeManual(); });
    });
  }

  /* ================================ TOASTS ================================ */
  UI.toast = function (msg, type) {
    const wrap = el.toasts;
    if (!wrap) return;
    while (wrap.children.length >= 4) wrap.removeChild(wrap.firstChild);
    const d = mk('div', 'toast' + (type && type !== 'info' ? ' ' + type : ''), msg);
    wrap.appendChild(d);
    setTimeout(() => { d.classList.add('out'); }, 2900);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 3380);
  };
  UI.clearToasts = function () {
    if (el.toasts) el.toasts.innerHTML = '';
  };

  /* ================================ SCREENS ================================ */
  UI.showMenu = function () {
    el['screen-menu'].classList.remove('hidden');
    el.hud.classList.add('hidden');
    hideTooltip();
    UI.clearToasts();
  };
  UI.showHud = function () {
    el['screen-menu'].classList.add('hidden');
    el.hud.classList.remove('hidden');
  };
  UI.showModal = function (name) {
    const m = $(name + '-modal');
    if (m) m.classList.remove('hidden');
  };
  UI.hideModal = function (name) {
    const m = $(name + '-modal');
    if (m) m.classList.add('hidden');
  };
  UI.isModalOpen = function (name) {
    const m = $(name + '-modal');
    return !!(m && !m.classList.contains('hidden'));
  };
  UI.hideAllModals = function () {
    UI.hideModal('manual'); UI.hideModal('pause'); UI.hideModal('end');
  };

  UI.setDifficultyUI = function (key) {
    const d = TI.DIFFICULTIES[key] || TI.DIFFICULTIES.veteran;
    document.querySelectorAll('.diff-pill').forEach((p) => p.classList.toggle('active', p.dataset.diff === d.key));
    if (el['diff-desc']) el['diff-desc'].textContent = d.blurb;
    UI.updateBestLabel(d.key);
    if (el['hud-diff']) el['hud-diff'].textContent = d.name;
  };
  UI.updateBestLabel = function (diff) {
    const n = el['best-time-menu'];
    if (!n) return;
    const b = getBest(diff);
    n.textContent = b ? 'BEST VICTORY — ' + fmtTime(b) : 'BEST VICTORY — NONE YET';
  };
  UI.setSoundState = function (muted) {
    const label = 'SOUND: ' + (muted ? 'OFF' : 'ON');
    for (const id of ['sound-menu-label', 'sound-pause-label']) { const n = $(id); if (n) n.textContent = label; }
    const b = el['btn-sound-hud'];
    if (b) b.classList.toggle('off', !!muted);
  };

  /* ================================ MATCH START ================================ */
  UI.onMatchStart = function (diffKey) {
    prev = {};
    hoverKey = null;
    tipIdx = 0; tipTimer = 9;
    endData = null;
    UI.hideAllModals();
    UI.clearToasts();
    hideTooltip();
    UI.showHud();
    UI.setDifficultyUI(diffKey);
    if (el['tip-text']) { el['tip-text']._h = null; el['tip-text'].innerHTML = TIPS[0]; }
    // reset caches
    for (const k in cards.units) { cards.units[k].sig = null; cards.units[k].lastP = -1; }
    for (const k in cards.builds) { cards.builds[k].sig = null; }
    for (const p of pipEls) { p.className = 'pip'; p._s = 0; }
    if (el['supply-pips']) el['supply-pips']._c_full = false;
    el['queue-slots'].innerHTML = '';
    prev.qSig = null;
    prev.banner = null;
    for (const id of ['scrap-val', 'scrap-inc', 'supply-val', 'match-timer', 'wave-intel', 'core0-hp-txt', 'core1-hp-txt', 'hero-status', 'hero-sub']) {
      const n = $(id); if (n) n._t = null;
    }
    for (const id of ['core0-bar', 'core1-bar', 'hero-hp', 'surge-cd', 'surge-cd-txt']) {
      const n = $(id); if (n) { n._v = null; n._s = null; }
    }
    if (el['placement-banner']) { el['placement-banner'].classList.add('hidden'); }
    if (el.toasts) el.toasts.classList.remove('shifted');
  };

  /* ================================ PER-FRAME HUD ================================ */
  UI.update = function (dt) {
    const team = G.teams[0], enemy = G.teams[1];
    if (!team || !enemy) return;
    const t = G.matchTime;

    /* ---- resources ---- */
    setText(el['scrap-val'], String(Math.floor(team.scrap + 0.0001)));
    const inc = team.income !== undefined ? team.income : G.incomeRate(0);
    setText(el['scrap-inc'], '+' + inc.toFixed(1) + '/s');
    setText(el['supply-val'], fmtSupply(team.supplyUsed) + ' / ' + C.supplyCap);
    // supply pips
    const used = team.supplyUsed, cap = C.supplyCap;
    const whole = Math.floor(used + 0.001), frac = used - whole;
    const partIdx = frac > 0.2 && whole < cap ? whole : -1;
    const full = used >= cap - 0.01;
    for (let i = 0; i < pipEls.length; i++) {
      const st = i < whole ? 1 : (i === partIdx ? 2 : 0);
      if (pipEls[i]._s !== st) { pipEls[i]._s = st; pipEls[i].className = 'pip' + (st === 1 ? ' on' : st === 2 ? ' part' : ''); }
    }
    toggleCls(el['supply-pips'], 'full', full);

    /* ---- hero ---- */
    const cmd = team.commander;
    if (cmd && cmd.alive) {
      const hpPct = (cmd.hp / cmd.maxHp * 100).toFixed(1) + '%';
      if (el['hero-hp']._v !== hpPct) { el['hero-hp']._v = hpPct; el['hero-hp'].style.width = hpPct; }
      if (cmd.surgeTimer > 0) {
        setText(el['hero-status'], 'OVERCLOCKED');
        el['hero-status'].className = 'surge';
        setText(el['hero-sub'], 'SURGE +45% SPD · +22% MOV');
      } else {
        setText(el['hero-status'], 'READY');
        el['hero-status'].className = '';
        setText(el['hero-sub'], 'AURA +18% SPD · +12% DMG');
      }
    } else {
      if (el['hero-hp']._v !== '0%') { el['hero-hp']._v = '0%'; el['hero-hp'].style.width = '0%'; }
      setText(el['hero-status'], 'DOWN ' + Math.max(0, Math.ceil(team.respawnTimer)) + 's');
      el['hero-status'].className = 'down';
      setText(el['hero-sub'], 'REDEPLOYING FROM COMMAND CORE');
    }

    /* ---- surge button ---- */
    const cd = team.surgeCooldown, cdMax = VC.surgeCooldown;
    let sCls, cdH = '0%', cdTxt = '';
    if (!cmd || !cmd.alive) { sCls = 'disabled'; cdH = '100%'; cdTxt = ''; }
    else if (cd > 0) { sCls = 'disabled'; cdH = Math.max(0, Math.min(100, cd / cdMax * 100)).toFixed(1) + '%'; cdTxt = String(Math.ceil(cd)); }
    else if (cmd.surgeTimer > 0) { sCls = 'active'; }
    else { sCls = 'ready'; }
    const sb = el['surge-btn'];
    if (sb._s !== sCls) {
      sb._s = sCls;
      sb.className = 'surge-btn' + (sCls ? ' ' + sCls : '');
      sb.title = sCls === 'disabled' ? 'Overclock Surge recharging…' : 'Overclock Surge (Space)';
    }
    const cdEl = el['surge-cd'];
    if (cdEl && cdEl._v !== cdH) { cdEl._v = cdH; cdEl.style.height = cdH; }
    setText(el['surge-cd-txt'], cdTxt);

    /* ---- core bars ---- */
    for (let i = 0; i < 2; i++) {
      const core = G.teams[i].core;
      const bar = el['core' + i + '-bar'], wrap = i === 0 ? el.core0Wrap : el.core1Wrap;
      const txt = el['core' + i + '-hp-txt'];
      if (!core) continue;
      const frac = Math.max(0, core.hp) / core.maxHp;
      const pct = (frac * 100).toFixed(1) + '%';
      if (bar && bar._v !== pct) { bar._v = pct; bar.style.width = pct; }
      toggleCls(wrap, 'low', frac < 0.3 && core.alive);
      setText(txt, Math.max(0, Math.ceil(core.hp)) + ' / ' + core.maxHp);
    }

    /* ---- timer + intel ---- */
    setText(el['match-timer'], fmtTime(t));
    const ai = enemy.ai;
    let wTxt = '', wCls = '';
    if (G.ending) { wTxt = 'COMMAND CORE DESTROYED'; }
    else if (!ai) { wTxt = ''; }
    else if (ai.attacking) { wTxt = 'LEGION ASSAULT IN PROGRESS — WAVE ' + ai.waves; wCls = 'danger'; }
    else if (ai.defending) { wTxt = 'LEGION FALLING BACK TO DEFEND'; wCls = ''; }
    else if (ai.waveTimer > 0) { wTxt = 'LEGION MUSTERING — ASSAULT ~' + Math.ceil(ai.waveTimer) + 's'; wCls = ai.waveTimer < 3.5 ? 'danger' : ''; }
    else { wTxt = 'LEGION ASSAULT IMMINENT…'; wCls = 'danger'; }
    setText(el['wave-intel'], wTxt);
    if (el['wave-intel']._cls !== wCls) { el['wave-intel']._cls = wCls; el['wave-intel'].className = 'wave-intel' + (wCls ? ' ' + wCls : ''); }

    if (el.objective) {
      let oTxt = 'DESTROY THE CHROME CORE';
      if (G.focus && G.focus.target && G.focus.target.alive) {
        const ft = G.focus.target;
        const nm = ft.kind === 'unit' ? ft.def.name : ft.kind === 'crate' ? 'Scrap Cache' : ft.isCore ? 'Chrome Core' : ft.name;
        oTxt = 'FOCUS FIRE — ' + nm.toUpperCase();
      }
      setText(el.objective, oTxt);
    }

    /* ---- placement banner ---- */
    const pl = G.placement;
    const banner = el['placement-banner'];
    const bSig = pl ? pl.type : '';
    if (prev.banner !== bSig) {
      prev.banner = bSig;
      if (pl) {
        const B = TI.BUILDINGS[pl.type];
        banner.innerHTML = `PLACING <b>${B.name.toUpperCase()}</b> (${B.cost} SCRAP) — LEFT-CLICK TO BUILD · RIGHT-CLICK / ESC TO CANCEL`;
        banner.classList.remove('hidden');
        el.toasts.classList.add('shifted');
      } else {
        banner.classList.add('hidden');
        el.toasts.classList.remove('shifted');
      }
    }

    /* ---- cards: units ---- */
    const q = team.queue;
    const q0 = q[0];
    let titanAlive = 0;
    for (let i = 0; i < G.units.length; i++) if (G.units[i].alive && G.units[i].team === 0 && G.units[i].type === 'titan') titanAlive++;
    for (const key of TI.UNIT_ORDER) {
      const D = TI.UNITS[key], c = cards.units[key];
      const res = G.canEnqueue(0, key);
      const afford = team.scrap + 0.001 >= D.cost;
      const sig = (res.ok ? 1 : 0) + '|' + (afford ? 1 : 0) + '|' + (res.ok ? '' : res.reason);
      if (c.sig !== sig) {
        c.sig = sig;
        c.btn.classList.toggle('disabled', !res.ok);
        c.btn.classList.toggle('cant-afford', !afford);
        c.btn.title = res.ok ? '' : res.reason;
      }
      if (c.lim) {
        const n = titanAlive + G.reservedOf(0, 'titan');
        setText(c.lim, n + '/' + D.maxAlive);
        toggleCls(c.lim, 'max', n >= D.maxAlive);
      }
      let p = 0;
      if (q0 && q0.type === key) p = Math.min(1, q0.time / q0.total);
      const pi = Math.round(p * 100);
      if (c.lastP !== pi) { c.lastP = pi; c.aff.style.width = pi + '%'; }
    }
    /* ---- cards: buildings ---- */
    for (const key of TI.BUILDING_ORDER) {
      const B = TI.BUILDINGS[key], c = cards.builds[key];
      const cnt = G.countType(0, key);
      const atLimit = cnt >= B.limit;
      const afford = team.scrap + 0.001 >= B.cost;
      const placing = !!(pl && pl.type === key);
      const disabled = atLimit || !afford;
      const sig = cnt + '|' + (atLimit ? 1 : 0) + '|' + (afford ? 1 : 0) + '|' + (placing ? 1 : 0);
      if (c.sig !== sig) {
        c.sig = sig;
        c.btn.classList.toggle('disabled', disabled);
        c.btn.classList.toggle('cant-afford', !afford);
        c.btn.classList.toggle('active', placing);
        c.cnt.textContent = cnt + '/' + B.limit;
        c.cnt.classList.toggle('max', atLimit);
        c.btn.title = atLimit ? B.name + ' limit reached' : (!afford ? 'Not enough scrap' : '');
      }
    }

    /* ---- queue strip ---- */
    updateQueueStrip(team, dt);

    /* ---- tip rotation ---- */
    if (!hoverKey) {
      tipTimer -= dt;
      if (tipTimer <= 0) {
        tipTimer = 9;
        tipIdx = (tipIdx + 1) % TIPS.length;
        if (el['tip-text']) { el['tip-text']._h = null; el['tip-text'].innerHTML = TIPS[tipIdx]; }
      }
    }
  };

  function updateQueueStrip(team, dt) {
    const wrap = el['queue-slots'];
    if (!wrap) return;
    const q = team.queue, limit = team.queueLimit;
    const sig = limit + '|' + q.map((x) => x.type).join(',');
    if (prev.qSig !== sig) {
      prev.qSig = sig;
      wrap.innerHTML = '';
      prev.qProgEl = null;
      for (let i = 0; i < limit; i++) {
        const item = q[i];
        const slot = mk('button', 'q-slot ' + (item ? 'filled' : 'empty') + (i === 0 && item ? ' first' : ''));
        slot.dataset.idx = String(i);
        slot.type = 'button';
        if (item) {
          const D = TI.UNITS[item.type];
          slot.title = 'Cancel ' + D.name + ' (+' + item.cost + ' scrap refund)';
          const ic = S.icon(D.sprite, 0, 44, 44);
          const ctx = ic.getContext('2d');
          slot.appendChild(ic);
          if (i === 0) { const pr = mk('i', 'qp'); slot.appendChild(pr); prev.qProgEl = pr; }
        }
        wrap.appendChild(slot);
      }
    }
    if (prev.qProgEl && q[0]) {
      const pct = (Math.min(1, q[0].time / q[0].total) * 100).toFixed(0) + '%';
      if (prev.qProgEl._p !== pct) { prev.qProgEl._p = pct; prev.qProgEl.style.width = pct; }
    }
  }

  /* ================================ END SCREEN ================================ */
  UI.showEnd = function (data) {
    endData = data;
    const win = data.result === 'victory';
    const diff = TI.DIFFICULTIES[data.difficulty] || TI.DIFFICULTIES.veteran;
    const st = data.teams[0].stats, es = data.teams[1].stats;
    el['end-stamp'].textContent = win ? 'VICTORY' : 'DEFEAT';
    if (el.endPanel) el.endPanel.classList.toggle('defeat', !win);
    el['end-title'].textContent = win ? 'THE LEGION FALLS SILENT' : 'THE EMBER GOES DARK';
    el['end-sub'].textContent = win
      ? 'The Chrome Core is scrap. The Rustworks Basin belongs to the Ember Union.'
      : 'Your Command Core has been reduced to rubble. The Chrome Legion holds the basin — for now.';
    const stats = [
      ['TIME', fmtTime(data.time)],
      ['DIFFICULTY', diff.name],
      ['UNITS BUILT', String(st.unitsBuilt)],
      ['LEGION DESTROYED', String(st.unitsKilled)],
      ['SCRAP EARNED', fmtBig(st.scrapEarned)],
      ['DAMAGE DEALT', fmtBig(st.dmgDealt)],
      ['BUILDINGS RAISED', String(st.buildingsBuilt)],
      ['UNITS LOST', String(st.unitsLost)],
    ];
    el['end-stats'].innerHTML = stats.map(([k, v]) => `<div class="stat"><div class="v">${v}</div><div class="k">${k}</div></div>`).join('');
    const bestEl = el['end-best'];
    const oldBest = getBest(diff.key);
    if (win) {
      if (oldBest === null || data.time < oldBest) {
        setBest(diff.key, data.time);
        bestEl.textContent = '★ NEW BEST TIME ON ' + diff.name + ' — ' + fmtTime(data.time) + ' ★';
        bestEl.classList.remove('dim');
      } else {
        bestEl.textContent = 'BEST TIME ON ' + diff.name + ': ' + fmtTime(oldBest);
        bestEl.classList.remove('dim');
      }
    } else {
      bestEl.textContent = oldBest !== null ? 'BEST TIME ON ' + diff.name + ': ' + fmtTime(oldBest) : 'NO VICTORY RECORDED ON ' + diff.name + ' YET';
      bestEl.classList.add('dim');
    }
    UI.updateBestLabel(app && app.difficulty ? app.difficulty : diff.key);
    UI.showModal('end');
  };
})(typeof window !== 'undefined' ? window : globalThis);
