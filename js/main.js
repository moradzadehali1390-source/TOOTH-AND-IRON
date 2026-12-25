/* =========================================================================
   TOOTH & IRON — Bootstrap, input, main loop and app state machine
   ========================================================================= */
(function (global) {
  'use strict';
  const TI = global.TI, G = TI.Game, W = TI.World, UI = TI.UI, R = TI.Render, A = TI.Audio;
  const $ = (id) => document.getElementById(id);
  const STAGE_W = 1280, STAGE_H = 720;

  let canvas, stage, minimap;
  let menuT = 0, lastTs = 0, audioUnlocked = false;
  let pendingAuto = null;

  const app = TI.app = {
    state: 'menu',          // 'menu' | 'playing' | 'paused' | 'ended'
    difficulty: TI.DEFAULT_DIFFICULTY,
    manualReturn: null,
  };

  /* ------------------------------ stage fit ------------------------------ */
  function fitStage() {
    const iw = window.innerWidth || STAGE_W, ih = window.innerHeight || STAGE_H;
    const s = Math.min(iw / STAGE_W, ih / STAGE_H);
    const ox = Math.round((iw - STAGE_W * s) / 2), oy = Math.round((ih - STAGE_H * s) / 2);
    stage.style.transform = `translate(${ox}px, ${oy}px) scale(${s})`;
  }
  function stageCoords(e) {
    const r = stage.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * STAGE_W, y: (e.clientY - r.top) / r.height * STAGE_H };
  }

  /* ------------------------------ audio unlock ------------------------------ */
  function unlockAudio() {
    if (!A) return;
    if (!audioUnlocked) {
      audioUnlocked = true;
      A.init();
      A.setMuted(A.isMuted());
      A.startMusic();
    } else if (A.init) {
      A.init(); // resumes context if suspended
    }
  }

  /* ------------------------------ app actions ------------------------------ */
  app.isPlaying = function () {
    return app.state === 'playing' && !UI.isModalOpen('manual');
  };

  app.deploy = function () {
    if (app.state !== 'menu') return;
    unlockAudio();
    if (A) A.play('deploy');
    app.startMatch(app.difficulty);
  };

  app.startMatch = function (diffKey, demo) {
    app.difficulty = TI.DIFFICULTIES[diffKey] ? diffKey : TI.DEFAULT_DIFFICULTY;
    app.manualReturn = null;
    G.reset({ difficulty: app.difficulty });
    if (demo) TI.initAI(G, 0, app.difficulty);
    UI.onMatchStart(app.difficulty);
    app.state = 'playing';
    resetInput();
    if (A) { A.duckMusic(false); A.startMusic(); }
    if (!demo) UI.toast('SKIRMISH STARTED — ' + TI.DIFFICULTIES[app.difficulty].name + ' LEGION', 'warn');
  };

  app.pause = function () {
    if (app.state !== 'playing' || UI.isModalOpen('manual')) return;
    app.state = 'paused';
    resetInput();
    UI.showModal('pause');
    if (A) A.play('click');
  };
  app.resume = function () {
    if (app.state !== 'paused') return;
    UI.hideModal('pause');
    app.state = 'playing';
    if (A) A.play('click');
  };
  app.restart = function () {
    UI.hideAllModals();
    if (A) A.play('deploy');
    app.startMatch(app.difficulty);
  };
  app.playAgain = function () {
    UI.hideAllModals();
    if (A) A.play('deploy');
    app.startMatch(app.difficulty);
  };
  app.quitToMenu = function () {
    UI.hideAllModals();
    G.state = 'menu';
    G.placement = null;
    app.state = 'menu';
    app.manualReturn = null;
    resetInput();
    if (A) { A.duckMusic(false); A.play('cancel'); }
    UI.showMenu();
    UI.setDifficultyUI(app.difficulty);
  };
  app.openManual = function (from) {
    if (UI.isModalOpen('manual')) return;
    app.manualReturn = from;
    UI.showModal('manual');
    const mb = document.querySelector('.manual-body');
    if (mb) mb.scrollTop = 0;
    hideTooltipSafe();
    if (A) A.play('click');
  };
  app.closeManual = function () {
    if (!UI.isModalOpen('manual')) return;
    UI.hideModal('manual');
    app.manualReturn = null;
    if (A) A.play('click');
  };
  app.toggleSound = function () {
    unlockAudio();
    if (!A) return;
    const m = A.toggleMute();
    UI.setSoundState(m);
    if (!m) A.play('click');
  };
  app.setDifficulty = function (key) {
    if (!TI.DIFFICULTIES[key]) return;
    app.difficulty = key;
    UI.setDifficultyUI(key);
    if (A) { unlockAudio(); A.play('click'); }
  };
  app.trySurge = function () {
    if (!app.isPlaying() || G.ending) return;
    const ok = G.castSurge(0);
    if (!ok) {
      const team = G.teams[0];
      if (A) A.play('error');
      if (!team.commander) UI.toast('Flag-Bearer is down — surge unavailable', 'warn');
    }
  };
  app.minimapOrder = function (wx, wy, button) {
    if (!app.isPlaying() || G.ending) return;
    if (button === 2) {
      G.setRally(0, wx, wy);
    } else if (button === 0) {
      moveCommanderTo(wx, wy, true);
    }
  };
  app.onEnd = function (data) {
    app.state = 'ended';
    resetInput();
    UI.showEnd(data);
    if (A) A.duckMusic(true);
  };

  function hideTooltipSafe() { /* tooltip lives in HUD; hidden when cards blur */ }

  /* ------------------------------ world orders ------------------------------ */
  function clampWorld(v, min, max) { return v < min ? min : v > max ? max : v; }
  function moveCommanderTo(wx, wy, ping) {
    const cmd = G.teams[0].commander;
    if (!cmd || !cmd.alive) return;
    wx = clampWorld(wx, 30, W.w - 30); wy = clampWorld(wy, 30, W.h - 30);
    const sp = W.findFreeSpot(wx, wy, 14, null);
    cmd.clickGoal = { x: sp.x, y: sp.y };
    cmd.path = null;
    if (ping) {
      G.ringFx(sp.x, sp.y, 4, 24, '#ffd27a', 0.34, 2);
      G.burst(sp.x, sp.y - 2, 4, ['#ffd27a', '#fff2c8'], 45);
      if (A) A.play('order');
    }
  }
  function pickEntity(wx, wy) {
    let best = null, bestD = 1e9;
    for (let i = 0; i < G.crates.length; i++) {
      const c = G.crates[i];
      if (!c.alive) continue;
      const d = Math.hypot(wx - c.x, wy - (c.y - 5));
      if (d < 20 && d < bestD) { bestD = d; best = c; }
    }
    for (let i = 0; i < G.units.length; i++) {
      const u = G.units[i];
      if (!u.alive) continue;
      if (u.team !== 0 && G.isStealthed(u)) continue;
      const cy = u.y - (u.flying ? 22 : 12);
      const d = Math.hypot(wx - u.x, wy - cy);
      const rr = u.r + 13;
      if (d < rr && d < bestD) { bestD = d; best = u; }
    }
    if (best) return best;
    for (let i = 0; i < G.structures.length; i++) {
      const st = G.structures[i];
      if (!st.alive) continue;
      const rx = st.r + 12, ry = st.r + 24;
      const nx = (wx - st.x) / rx, ny = (wy - (st.y - st.r * 0.45)) / ry;
      const dd = nx * nx + ny * ny;
      if (dd < 1) {
        const d = Math.hypot(wx - st.x, wy - st.y) + dd * 10;
        if (d < bestD) { bestD = d; best = st; }
      }
    }
    return best;
  }
  function isHostileTarget(t) { return t && (t.kind === 'crate' || t.team === 1); }
  function targetLabel(t) {
    if (t.kind === 'unit') return t.def.name;
    if (t.kind === 'crate') return 'Scrap Cache';
    return t.isCore ? 'Chrome Core' : t.name;
  }

  /* ------------------------------ canvas mouse ------------------------------ */
  function updateMouseFromEvent(e) {
    const p = stageCoords(e);
    G.mouse.sx = p.x; G.mouse.sy = p.y;
    G.mouse.wx = p.x + (G.camera ? G.camera.x : 0);
    G.mouse.wy = p.y + (G.camera ? G.camera.y : 0);
  }
  function onCanvasMove(e) { updateMouseFromEvent(e); }
  function onCanvasDown(e) {
    e.preventDefault();
    unlockAudio();
    updateMouseFromEvent(e);
    if (!app.isPlaying() || G.ending) return;
    const wx = G.mouse.wx, wy = G.mouse.wy;
    // ---- placement mode ----
    if (G.placement) {
      if (e.button === 0) G.tryPlaceAt(wx, wy);
      else if (e.button === 2) { G.placement = null; if (A) A.play('cancel'); }
      return;
    }
    if (e.button === 0) {
      const t = pickEntity(wx, wy);
      if (t) {
        if (isHostileTarget(t)) {
          G.setFocus(0, t);
          const cmd = G.teams[0].commander;
          if (cmd && cmd.alive) UI.toast('Focus fire: ' + targetLabel(t), 'info');
          else G.addText(t.x, t.y - 34, 'FOCUS FIRE', '#ffd27a', 0.8, 12);
        }
        // clicking own units/structures does nothing
        return;
      }
      moveCommanderTo(wx, wy, true);
    } else if (e.button === 2) {
      const t = pickEntity(wx, wy);
      if (isHostileTarget(t)) G.setFocus(0, t);
      else G.setRally(0, wx, wy);
    }
  }

  /* ------------------------------ keyboard ------------------------------ */
  function resetInput() {
    if (G.input) { G.input.up = G.input.down = G.input.left = G.input.right = false; }
  }
  const MOVE_CODES = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  };
  function onKeyDown(e) {
    unlockAudio();
    const code = e.code || '';
    const key = e.key || '';
    const lower = key.length === 1 ? key.toLowerCase() : key;

    // manual overlay takes priority
    if (UI.isModalOpen('manual')) {
      if (key === 'Escape' || lower === 'h') { e.preventDefault(); app.closeManual(); }
      return;
    }
    // menu
    if (app.state === 'menu') {
      if (key === 'Enter') { e.preventDefault(); app.deploy(); }
      else if (lower === 'h') app.openManual('menu');
      else if (lower === 'm') app.toggleSound();
      else if (key === 'ArrowLeft' || key === 'ArrowRight') {
        const order = ['rookie', 'veteran', 'warlord'];
        let i = order.indexOf(app.difficulty) + (key === 'ArrowRight' ? 1 : -1);
        i = (i + order.length) % order.length;
        app.setDifficulty(order[i]);
      }
      return;
    }
    // end screen
    if (app.state === 'ended') {
      if (key === 'Enter') { e.preventDefault(); app.playAgain(); }
      else if (key === 'Escape') app.quitToMenu();
      else if (lower === 'm') app.toggleSound();
      return;
    }
    // paused
    if (app.state === 'paused') {
      if (key === 'Escape' || lower === 'p' || code === 'Space') { e.preventDefault(); app.resume(); }
      else if (lower === 'h') app.openManual('paused');
      else if (lower === 'm') app.toggleSound();
      return;
    }
    // ---- playing ----
    if (key === 'Escape') {
      e.preventDefault();
      if (G.placement) { G.placement = null; if (A) A.play('cancel'); }
      else app.pause();
      return;
    }
    if (lower === 'p' && !e.repeat) { e.preventDefault(); app.pause(); return; }
    if (lower === 'm' && !e.repeat) { app.toggleSound(); return; }
    if (lower === 'h' && !e.repeat) { e.preventDefault(); app.openManual('playing'); return; }
    if (MOVE_CODES[code]) {
      e.preventDefault();
      if (app.isPlaying() && !G.ending) G.input[MOVE_CODES[code]] = true;
      return;
    }
    if (e.repeat) return;
    if (!app.isPlaying() || G.ending) return;
    if (code === 'Space') {
      e.preventDefault();
      app.trySurge();
      return;
    }
    if (key >= '1' && key <= '9') {
      const type = TI.UNIT_ORDER[parseInt(key, 10) - 1];
      if (type) G.enqueueUnit(0, type);
      return;
    }
    if (lower === 'z') G.startPlacement('furnace');
    else if (lower === 'x') G.startPlacement('turret');
    else if (lower === 'c') G.startPlacement('depot');
  }
  function onKeyUp(e) {
    const code = e.code || '';
    if (MOVE_CODES[code] && G.input) G.input[MOVE_CODES[code]] = false;
  }

  /* ------------------------------ main loop ------------------------------ */
  function frame(ts) {
    global.requestAnimationFrame(frame);
    let dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (!isFinite(dt) || dt < 0) dt = 1 / 60;
    if (dt > 0.05) dt = 0.05;

    if (app.state === 'menu') {
      menuT += dt;
      R.drawBackdrop(menuT);
      return;
    }
    const manual = UI.isModalOpen('manual');
    const running = app.state === 'playing' && !manual;
    if (running) {
      G.mouse.wx = G.mouse.sx + G.camera.x;
      G.mouse.wy = G.mouse.sy + G.camera.y;
      G.update(dt);
    }
    const rdt = running ? dt : 0;
    R.drawMatch(rdt);
    UI.update(running ? dt : 0.00001);
    if (minimap) R.drawMinimap(minimap);
    // safety sync in case the end event fired outside of G.update (never expected)
    if ((G.state === 'victory' || G.state === 'defeat') && app.state === 'playing') {
      app.onEnd({ result: G.state, time: G.matchTime, teams: G.teams, difficulty: G.difficulty });
    }
  }

  /* ------------------------------ boot ------------------------------ */
  function boot() {
    stage = $('stage');
    canvas = $('game');
    minimap = $('minimap');
    fitStage();
    window.addEventListener('resize', fitStage);

    R.init(canvas);
    UI.init(app);

    // hooks
    G.onToast = function (msg, type) { UI.toast(msg, type); };
    G.onEnd = function (data) { app.onEnd(data); };
    G.onSurge = function () { /* visual feedback handled by canvas FX + HUD state */ };

    // menu defaults
    app.difficulty = TI.DEFAULT_DIFFICULTY;
    UI.setDifficultyUI(app.difficulty);
    UI.showMenu();
    if (A) UI.setSoundState(A.isMuted());

    // listeners
    canvas.addEventListener('mousemove', onCanvasMove);
    canvas.addEventListener('mousedown', onCanvasDown);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('contextmenu', (e) => { if (e.target === canvas || (e.target.closest && e.target.closest('#hud'))) e.preventDefault(); });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', resetInput);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { resetInput(); } });
    window.addEventListener('pointerdown', unlockAudio, { passive: true });

    // URL params for quick testing / demo: ?play=veteran  or  ?demo=1&diff=warlord
    try {
      const q = new URLSearchParams(global.location.search || '');
      const play = q.get('play'), demo = q.get('demo');
      const diffKey = q.get('diff') || q.get('difficulty');
      if (play || demo) {
        pendingAuto = { demo: !!demo, diff: (diffKey && TI.DIFFICULTIES[diffKey]) ? diffKey : (TI.DIFFICULTIES[play] ? play : app.difficulty) };
      }
    } catch (e) { /* ignore */ }

    // debug / automation hooks
    global.__game = { G, TI, app, R, UI };

    lastTs = performance.now();
    global.requestAnimationFrame(frame);

    if (pendingAuto) {
      app.startMatch(pendingAuto.diff, pendingAuto.demo);
      pendingAuto = null;
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);
