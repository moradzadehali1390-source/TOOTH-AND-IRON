/* =========================================================================
   TOOTH & IRON — Match state, economy, entities, damage and commands
   (Pure logic: runs in the browser and headless in Node for simulations)
   ========================================================================= */
(function (global) {
  'use strict';
  const TI = global.TI = global.TI || {};
  const C = TI.CORE, VC = TI.COMMANDER, W = TI.World;

  const G = TI.Game = {};
  const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  G.rand = rand; G.clamp = clamp; G.dist = dist;

  G.state = 'menu';
  G.time = 0; G.matchTime = 0;
  G.nextId = 1;
  G.units = []; G.structures = []; G.crates = [];
  G.projectiles = []; G.particles = []; G.fx = []; G.texts = [];
  G.teams = [];
  G.focus = null; G.ping = null; G.placement = null;
  G.camera = { x: 0, y: 0, shake: 0, shakeX: 0, shakeY: 0, snap: true };
  G.input = { up: false, down: false, left: false, right: false };
  G.mouse = { sx: 640, sy: 360, wx: 0, wy: 0 };
  G.keys = {};
  G.ending = false; G.pendingEnd = null; G.endTimer = 0;
  G.sim = false; G.playerTeam = 0;
  G.alertTimes = {};
  G.onToast = null; G.onEnd = null; G.onAlert = null;

  /* ------------------------------- Helpers ------------------------------- */
  G.sfx = function (name, x, y) {
    if (TI.Audio && TI.Audio.play) TI.Audio.play(name, x, y);
  };
  G.toast = function (msg, type = 'info') {
    if (G.onToast) G.onToast(msg, type);
  };
  G.alert = function (key, msg, cooldown, type) {
    const t = G.time;
    if (G.alertTimes[key] !== undefined && t - G.alertTimes[key] < cooldown) return;
    G.alertTimes[key] = t;
    G.toast(msg, type || 'warn');
    if (G.onAlert) G.onAlert(key, msg, type || 'warn');
  };
  G.shake = function (amt) { G.camera.shake = Math.min(18, Math.max(G.camera.shake, amt)); };
  G.isStealthed = function (u) { return !!(u && u.def && u.def.cloak && u.revealedTimer <= 0); };
  G.incomeRate = function (teamIdx) {
    const team = G.teams[teamIdx];
    let inc = C.baseIncome;
    for (const st of G.structures) if (st.alive && st.team === teamIdx && st.type === 'furnace' && st.constructed) inc += TI.BUILDINGS.furnace.income;
    if (team && team.ai) inc *= team.ai.diff.income;
    return inc;
  };

  /* ------------------------------- Setup ------------------------------- */
  G.reset = function (opts = {}) {
    G.difficulty = opts.difficulty || TI.DEFAULT_DIFFICULTY;
    G.sim = !!opts.sim;
    TI.World.clearDynamicGrid();
    G.time = 0; G.matchTime = 0; G.nextId = 1;
    G.units = []; G.structures = []; G.crates = [];
    G.projectiles = []; G.particles = []; G.fx = []; G.texts = [];
    G.focus = null; G.ping = null; G.placement = null; G.ending = false; G.pendingEnd = null; G.endTimer = 0;
    G.alertTimes = {};
    G.camera = { x: 0, y: 0, shake: 0, shakeX: 0, shakeY: 0, snap: true };
    G.input = { up: false, down: false, left: false, right: false };
    G.keys = {};
    const diff = TI.DIFFICULTIES[G.difficulty] || TI.DIFFICULTIES.veteran;

    G.teams = [0, 1].map((t) => {
      const base = W.bases[t];
      const toC = { x: W.center.x - base.x, y: W.center.y - base.y };
      const l = Math.hypot(toC.x, toC.y); toC.x /= l; toC.y /= l;
      return {
        team: t, info: TI.TEAM_INFO[t], scrap: C.startScrap + (t === 1 ? diff.startScrap : 0),
        supplyUsed: 0, core: null, commander: null,
        queue: [], queueLimit: t === 1 ? diff.queueMax : C.queueMax,
        rally: { x: base.x + toC.x * 155, y: base.y + toC.y * 155 },
        surgeCooldown: 0, respawnTimer: 0,
        counts: { furnace: 0, turret: 0, depot: 0 },
        stats: { unitsBuilt: 0, unitsLost: 0, scrapEarned: 0, dmgDealt: 0, buildingsBuilt: 0, unitsKilled: 0 },
        isAI: t === 1 || !!opts.sim, ai: null,
      };
    });

    // Cores
    G.createCore(0, W.bases[0].x, W.bases[0].y);
    G.createCore(1, W.bases[1].x, W.bases[1].y);
    // Starting armies
    for (const t of [0, 1]) {
      const base = W.bases[t];
      for (const type of TI.START_UNITS) {
        const D = TI.UNITS[type];
        const p = G.findSpawnSpot(t, D.radius);
        const u = G.spawnUnit(t, type, p.x, p.y, { free: true });
        G.teams[t].supplyUsed += u.supply;
      }
      G.spawnCommander(t, true);
    }
    // Neutral scrap crates
    for (const s of W.crateSpots) {
      G.crates.push({
        id: G.nextId++, kind: 'crate', type: 'crate', team: 2, x: s.x, y: s.y, r: 11,
        hp: 72, maxHp: 72, alive: true, reward: 18, flash: 0, bob: rand(6.28),
      });
    }
    // AI controllers
    if (TI.initAI) {
      TI.initAI(G, 1, G.difficulty);
      if (opts.sim) TI.initAI(G, 0, opts.simDifficulty || G.difficulty);
    }
    G.state = 'playing';
    G.updateCamera(0, true);
  };

  G.createCore = function (team, x, y) {
    const st = {
      id: G.nextId++, kind: 'structure', type: 'core', name: 'Command Core', team,
      x, y, r: C.radius, hp: C.hp, maxHp: C.hp, alive: true, constructed: true, isCore: true,
      buildTimer: 0, buildTotal: 0, angle: team === 0 ? -0.7 : 2.4, attackTimer: 0,
      flash: 0, sceneT: rand(6.28), smokeT: rand(0.8), pulseT: 0, _cells: null,
    };
    G.structures.push(st);
    W.markStructure(st);
    G.teams[team].core = st;
    return st;
  };

  G.findSpawnSpot = function (team, radius) {
    const core = G.teams[team].core;
    const rally = G.teams[team].rally;
    const baseAng = Math.atan2(rally.y - core.y, rally.x - core.x);
    const check = (x, y) => {
      for (const st of G.structures) {
        if (!st.alive || st === core) continue;
        if (Math.hypot(x - st.x, y - st.y) < st.r + radius + 5) return false;
      }
      return true;
    };
    for (let i = 0; i < 24; i++) {
      const a = baseAng + (i % 2 ? 1 : -1) * ((i + 1) >> 1) * 0.28 + rand(-0.08, 0.08);
      const off = core.r + radius + 12 + rand(0, 22);
      const x = core.x + Math.cos(a) * off, y = core.y + Math.sin(a) * off;
      if (W.circleFreeOfObstacles(x, y, radius + 2, 34) && check(x, y)) return { x, y };
    }
    return W.findFreeSpot(core.x + Math.cos(baseAng) * 85, core.y + Math.sin(baseAng) * 85, radius + 2, check);
  };

  G.spawnUnit = function (team, type, x, y, opts = {}) {
    const isCmd = type === 'commander';
    const D = isCmd ? VC : TI.UNITS[type];
    const teamObj = G.teams[team];
    let supply = isCmd ? 0 : D.supply;
    if (type === 'swarm') supply = D.supply / D.count;
    if (opts.supply !== undefined) supply = opts.supply;
    const u = {
      id: G.nextId++, kind: 'unit', type, team, x, y, r: D.radius, radius: D.radius,
      hp: opts.hp || D.hp, maxHp: D.hp, alive: true, supply,
      sprite: D.sprite, def: D, isCommander: isCmd, flying: !!D.flying, melee: !!D.melee,
      facing: team === 0 ? 1 : -1, mode: 'advance', target: null, forcedTarget: null,
      anchor: { x, y }, attackTimer: rand(0.05, 0.35), scanTimer: rand(0.05, 0.3),
      attackAnim: 0, recoil: 0, flash: 0, spawnT: 0.4, bob: rand(6.28), legT: 0, dustT: rand(0.3),
      path: null, pathIdx: 0, destX: x, destY: y, repathTimer: rand(0.1, 0.4),
      stuckT: 0, lastX: x, lastY: y, moving: false, arrived: false,
      revealedTimer: 0, surgeTimer: 0, auraBuff: false,
      healTimer: rand(0.1, 0.3), healTarget: null, healFxT: 0,
      aiGoal: null, clickGoal: null, kx: 0, ky: 0,
    };
    G.units.push(u);
    if (isCmd) teamObj.commander = u;
    else if (!opts.free) { /* supply was already reserved in queue */ }
    return u;
  };

  G.spawnCommander = function (team, initial = false) {
    const D = VC;
    const p = G.findSpawnSpot(team, D.radius);
    const u = G.spawnUnit(team, 'commander', p.x, p.y);
    const teamObj = G.teams[team];
    teamObj.commander = u;
    teamObj.respawnTimer = 0;
    u.facing = team === 0 ? 1 : -1;
    if (!initial) {
      G.ringFx(p.x, p.y - 18, 8, 70, team === 0 ? '#ffd27a' : '#8ff0ff', 0.55, 4);
      G.burst(p.x, p.y - 18, 14, ['#ffd27a', '#fff2c8', '#e3813c'], 90);
      G.sfx('deploy', p.x, p.y);
      if (team === 0) G.toast('Flag-Bearer redeployed!', 'good');
    }
    return u;
  };

  G.createStructure = function (team, type, x, y, constructed = false) {
    const B = TI.BUILDINGS[type];
    const st = {
      id: G.nextId++, kind: 'structure', type, name: B.name, team, x, y, r: B.radius,
      hp: constructed ? B.hp : Math.ceil(B.hp * 0.35), maxHp: B.hp, alive: true,
      constructed, isCore: false, buildTimer: 0, buildTotal: B.buildTime,
      angle: team === 0 ? -0.8 : 2.4, attackTimer: rand(0.1, 0.4), scanTimer: rand(0, 0.2),
      target: null, flash: 0, sceneT: rand(6.28), smokeT: rand(0.4, 1.2), pulseT: rand(0.3),
      _cells: null,
    };
    G.structures.push(st);
    G.teams[team].counts[type] = (G.teams[team].counts[type] || 0) + 1;
    W.markStructure(st);
    return st;
  };

  /* ------------------------------- Queue ------------------------------- */
  G.countType = function (team, type) {
    let n = 0;
    for (const st of G.structures) if (st.alive && st.team === team && st.type === type) n++;
    return n;
  };
  G.reservedOf = function (team, type) {
    let n = 0;
    for (const q of G.teams[team].queue) if (q.type === type) n++;
    return n;
  };
  G.canEnqueue = function (teamIdx, type) {
    const team = G.teams[teamIdx], D = TI.UNITS[type];
    if (!D) return { ok: false, reason: 'Unknown unit' };
    if (G.ending) return { ok: false, reason: '' };
    if (team.queue.length >= team.queueLimit) return { ok: false, reason: 'Training queue is full' };
    if (team.scrap + 0.001 < D.cost) return { ok: false, reason: 'Not enough scrap' };
    if (team.supplyUsed + D.supply > C.supplyCap) return { ok: false, reason: 'Supply cap reached' };
    if (D.maxAlive) {
      const alive = G.units.filter(u => u.alive && u.team === teamIdx && u.type === type).length;
      if (alive + G.reservedOf(teamIdx, type) >= D.maxAlive) return { ok: false, reason: D.name + ' limit reached (' + D.maxAlive + ')' };
    }
    return { ok: true };
  };
  G.enqueueUnit = function (teamIdx, type, silent = false) {
    const res = G.canEnqueue(teamIdx, type);
    const team = G.teams[teamIdx], D = TI.UNITS[type];
    if (!res.ok) {
      if (!silent && teamIdx === 0) { G.toast(res.reason, 'warn'); G.sfx('error'); }
      return false;
    }
    team.scrap -= D.cost;
    team.supplyUsed += D.supply;
    team.queue.push({ type, time: 0, total: D.buildTime, cost: D.cost, supply: D.supply });
    if (!silent && teamIdx === 0) G.sfx('order');
    return true;
  };
  G.cancelQueue = function (teamIdx, idx) {
    const team = G.teams[teamIdx];
    const q = team.queue[idx];
    if (!q) return false;
    team.queue.splice(idx, 1);
    team.scrap = Math.min(999, team.scrap + q.cost);
    team.supplyUsed = Math.max(0, team.supplyUsed - q.supply);
    if (teamIdx === 0) G.sfx('cancel');
    return true;
  };
  G.updateQueue = function (teamIdx, dt) {
    const team = G.teams[teamIdx];
    if (!team.queue.length) return;
    const q = team.queue[0];
    q.time += dt;
    let guard = 0;
    while (team.queue.length && team.queue[0].time >= team.queue[0].total && guard++ < 4) {
      const done = team.queue.shift();
      G.deployFromQueue(teamIdx, done.type);
      if (team.queue.length) team.queue[0].time += done.time - done.total;
    }
  };
  G.deployFromQueue = function (teamIdx, type) {
    const D = TI.UNITS[type], team = G.teams[teamIdx];
    if (G.ending) return;
    const p = G.findSpawnSpot(teamIdx, D.radius);
    if (type === 'swarm') {
      const n = D.count;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + rand(0.3);
        const sp = W.findFreeSpot(p.x + Math.cos(a) * 15, p.y + Math.sin(a) * 15, D.radius + 2, (x, y) => {
          for (const st of G.structures) if (st.alive && Math.hypot(x - st.x, y - st.y) < st.r + D.radius + 4) return false;
          return true;
        });
        G.spawnUnit(teamIdx, type, sp.x, sp.y);
      }
      team.stats.unitsBuilt += n;
    } else {
      G.spawnUnit(teamIdx, type, p.x, p.y);
      team.stats.unitsBuilt += 1;
    }
    G.ringFx(p.x, p.y - 12, 6, 38, teamIdx === 0 ? '#ffd27a' : '#8ff0ff', 0.35, 3);
    G.burst(p.x, p.y - 14, 8, ['#e8d8b8', '#a3917f', '#ffd27a'], 70);
    G.sfx('deploy', p.x, p.y);
  };

  /* ------------------------------- Placement ------------------------------- */
  G.startPlacement = function (type) {
    const B = TI.BUILDINGS[type];
    if (!B || G.ending) return;
    if (G.placement && G.placement.type === type) { G.placement = null; return; }
    const team = G.teams[0];
    if (team.scrap + 0.001 < B.cost) { G.toast('Not enough scrap for ' + B.name, 'warn'); G.sfx('error'); return; }
    if (G.countType(0, type) >= B.limit) { G.toast(B.name + ' limit reached (' + B.limit + ')', 'warn'); G.sfx('error'); return; }
    G.placement = { type };
    G.focus = null;
    G.sfx('click');
  };
  G.snapPlacement = function (wx, wy) {
    return { x: Math.round(wx / 8) * 8, y: Math.round(wy / 8) * 8 };
  };
  G.canPlace = function (teamIdx, type, x, y) {
    const B = TI.BUILDINGS[type];
    const team = G.teams[teamIdx];
    if (!B) return { ok: false, reason: 'Invalid' };
    if (!W.insideBounds(x, y, 52)) return { ok: false, reason: 'Too close to the map edge' };
    if (!W.circleFreeOfObstacles(x, y, B.radius + 4, 48)) return { ok: false, reason: 'Blocked by terrain' };
    let nearFriendly = false, nearestEnemy = 1e9;
    for (const st of G.structures) {
      if (!st.alive) continue;
      const d = Math.hypot(x - st.x, y - st.y);
      if (st.team === teamIdx) {
        if (d < st.r + B.radius + 14) return { ok: false, reason: 'Too close to another structure' };
        if (d <= C.buildRange + 14) nearFriendly = true;
      } else {
        nearestEnemy = Math.min(nearestEnemy, d - st.r);
        if (d < st.r + B.radius + 26) return { ok: false, reason: 'Too close to enemy structure' };
      }
    }
    for (const c of G.crates) {
      if (c.alive && Math.hypot(x - c.x, y - c.y) < B.radius + 16) return { ok: false, reason: 'Scrap cache in the way' };
    }
    if (nearestEnemy < 195) return { ok: false, reason: 'Too close to the enemy' };
    if (!nearFriendly) return { ok: false, reason: 'Must be built near your structures' };
    return { ok: true };
  };
  G.tryPlaceAt = function (wx, wy) {
    if (!G.placement || G.ending) return false;
    const type = G.placement.type, B = TI.BUILDINGS[type], team = G.teams[0];
    const p = G.snapPlacement(wx, wy);
    if (team.scrap + 0.001 < B.cost) { G.toast('Not enough scrap', 'warn'); G.sfx('error'); return false; }
    if (G.countType(0, type) >= B.limit) { G.toast(B.name + ' limit reached', 'warn'); G.sfx('error'); return false; }
    const chk = G.canPlace(0, type, p.x, p.y);
    if (!chk.ok) { G.toast(chk.reason, 'warn'); G.sfx('error'); return false; }
    team.scrap -= B.cost;
    const st = G.createStructure(0, type, p.x, p.y, false);
    team.stats.buildingsBuilt++;
    G.ringFx(p.x, p.y, 10, B.radius + 20, '#ffd27a', 0.35, 3);
    G.burst(p.x, p.y - 6, 10, ['#e8d8b8', '#a3917f', '#ffd27a'], 60);
    G.sfx('build', p.x, p.y);
    G.placement = null;
    return true;
  };

  /* ------------------------------- Commands ------------------------------- */
  G.setRally = function (teamIdx, x, y, silent = false) {
    const team = G.teams[teamIdx];
    if (!team) return;
    x = clamp(x, 40, W.w - 40); y = clamp(y, 40, W.h - 40);
    if (W.hitObstacle(x, y, 22)) {
      const p = W.findFreeSpot(x, y, 22, null);
      x = p.x; y = p.y;
    }
    team.rally.x = x; team.rally.y = y;
    if (G.focus && G.focus.team === teamIdx) G.focus = null;
    for (const u of G.units) {
      if (!u.alive || u.team !== teamIdx || u.isCommander) continue;
      u.forcedTarget = null;
      if (!u.target || !u.target.alive || u.mode === 'attack') {
        u.target = null; u.mode = 'advance'; u.path = null; u.repathTimer = 0;
      }
    }
    G.ping = { x, y, timer: 0.6, maxTimer: 0.6, kind: 'rally', color: TI.TEAM_INFO[teamIdx].color };
    if (!silent) G.sfx('rally', x, y);
  };
  G.setFocus = function (teamIdx, target) {
    if (!target || !target.alive || target.team === teamIdx) return;
    G.focus = { team: teamIdx, target, timer: 7 };
    for (const u of G.units) {
      if (!u.alive || u.team !== teamIdx || u.isCommander) continue;
      if (Math.hypot(u.x - target.x, u.y - target.y) > 720) continue;
      if (target.flying && u.melee) continue;
      if (G.isStealthed(target)) continue;
      u.forcedTarget = target; u.target = target; u.mode = 'attack'; u.path = null; u.repathTimer = 0;
    }
    const team = G.teams[teamIdx];
    if (team.commander && team.commander.alive && G.isPlayerControlled(teamIdx)) {
      // click sound only, commander auto-fires when in range
    }
    G.ping = { x: target.x, y: target.y - (target.kind === 'unit' ? 20 : 10), timer: 0.8, maxTimer: 0.8, kind: 'focus', color: TI.TEAM_INFO[teamIdx].color };
    G.sfx('ping', target.x, target.y);
  };
  G.isPlayerControlled = function (teamIdx) { return teamIdx === 0 && !G.sim && !G.teams[0].isAI; };

  G.castSurge = function (teamIdx) {
    const team = G.teams[teamIdx], cmd = team.commander;
    if (!cmd || !cmd.alive || team.surgeCooldown > 0 || G.ending) return false;
    team.surgeCooldown = VC.surgeCooldown;
    G.ringFx(cmd.x, cmd.y - 20, 12, VC.surgeRadius, teamIdx === 0 ? '#ffd27a' : '#8ff0ff', 0.55, 5);
    G.ringFx(cmd.x, cmd.y - 20, 6, VC.surgeRadius * 0.7, '#fff2c8', 0.4, 3);
    G.burst(cmd.x, cmd.y - 24, 26, ['#ffd27a', '#fff2c8', teamIdx === 0 ? '#e3813c' : '#5fa6af', '#7ef2ff'], 170);
    let healed = 0;
    for (const u of G.units) {
      if (!u.alive || u.team !== teamIdx) continue;
      const d = Math.hypot(u.x - cmd.x, u.y - cmd.y);
      if (u.isCommander || d <= VC.surgeRadius + u.r) {
        const heal = u.isCommander ? Math.min(u.maxHp - u.hp, u.maxHp * 0.18 + 12) : Math.min(u.maxHp - u.hp, u.maxHp * VC.surgeHeal + 8);
        if (heal > 0.5) {
          u.hp += heal; healed += heal;
          G.addText(u.x, u.y - 24, '+' + Math.round(heal), '#9df2a8', 0.7);
          G.burst(u.x, u.y - 14, 4, ['#9df2a8', '#fff2c8'], 45);
        }
        u.surgeTimer = VC.surgeDuration;
      }
    }
    G.addText(cmd.x, cmd.y - 54, 'OVERCLOCK!', '#ffe6a8', 1.0, 15);
    G.shake(7);
    G.sfx('surge', cmd.x, cmd.y);
    if (G.isPlayerControlled(teamIdx)) G.onSurge && G.onSurge();
    return true;
  };

  /* ------------------------------- Damage / death ------------------------------- */
  G.applyDamage = function (target, amount, source, opts = {}) {
    if (!target || !target.alive || amount <= 0) return 0;
    const teamIdx = source ? source.team : -1;
    if (target.kind !== 'crate' && teamIdx === target.team) return 0; // no friendly fire
    let dmg = amount;
    if (opts.ranged || opts.splash) {
      if (target.def && target.def.rangedResist) dmg *= target.def.rangedResist;
    }
    if (opts.structureBonus && target.kind === 'structure') dmg *= opts.structureBonus;
    if (target.team === 2 && opts.splash) { /* crates take reduced splash */ dmg *= 0.6; }
    dmg = Math.max(0.1, dmg);
    target.hp -= dmg;
    target.flash = 0.12;
    if (target.kind === 'unit') {
      if (G.isStealthed(target)) target.revealedTimer = Math.max(target.revealedTimer, 1.8);
      else target.revealedTimer = Math.max(target.revealedTimer, 1.4);
    }
    if (teamIdx === 0 || teamIdx === 1) {
      if (source && source.team !== undefined && G.teams[teamIdx]) G.teams[teamIdx].stats.dmgDealt += dmg;
    }
    // alerts & retaliation
    if (target.team === 0 && source && source.team !== 0) {
      if (target.isCore) G.alert('core', 'COMMAND CORE UNDER ATTACK!', 8, 'danger');
      else if (target.kind === 'structure') G.alert('base', 'Base structures under attack!', 11, 'warn');
    }
    if (target.kind === 'unit' && !target.isCommander && target.mode !== 'attack' && source && source.alive && source.team !== target.team && source.kind !== 'crate') {
      if (!(source.flying && target.melee) && !G.isStealthed(source)) {
        target.target = source; target.mode = 'attack'; target.anchor = { x: target.x, y: target.y };
        target.path = null; target.repathTimer = 0;
      }
    }
    if (target.hp <= 0) G.killEntity(target, source);
    return dmg;
  };

  G.healEntity = function (target, amount) {
    if (!target || !target.alive || amount <= 0) return 0;
    const h = Math.min(amount, target.maxHp - target.hp);
    if (h > 0) target.hp += h;
    return h;
  };

  G.killEntity = function (target, source) {
    if (!target.alive) return;
    target.alive = false; target.hp = 0;
    const srcTeam = source && (source.team === 0 || source.team === 1) ? source.team : -1;
    if (target.kind === 'crate') {
      G.explode(target.x, target.y - 6, 30, '#ffd27a', 0.6);
      G.burst(target.x, target.y - 8, 12, ['#e8d8b8', '#c9b38c', '#ffd27a', '#b8542b'], 120, true);
      G.sfx('crate', target.x, target.y);
      if (srcTeam >= 0) {
        const team = G.teams[srcTeam];
        team.scrap = Math.min(999, team.scrap + target.reward);
        team.stats.scrapEarned += target.reward;
        G.addText(target.x, target.y - 22, '+' + target.reward + ' SCRAP', '#ffd27a', 1.15, 14);
        if (srcTeam === 0) G.sfx('scrap', target.x, target.y);
      }
      return;
    }
    if (target.kind === 'unit') {
      const team = G.teams[target.team];
      team.supplyUsed = Math.max(0, team.supplyUsed - (target.supply || 0));
      team.stats.unitsLost += 1;
      if (srcTeam >= 0 && srcTeam !== target.team) G.teams[srcTeam].stats.unitsKilled += 1;
      if (target.isCommander) {
        team.commander = null; team.respawnTimer = VC.respawn;
        G.explode(target.x, target.y - 14, 46, target.team === 0 ? '#ffd27a' : '#8ff0ff', 1.5);
        G.shake(11);
        G.sfx('cmdDown', target.x, target.y);
        if (target.team === 0) G.toast('Flag-Bearer destroyed! Redeploying in ' + VC.respawn + 's', 'danger');
        else G.toast('Enemy Flag-Bearer destroyed!', 'good');
      } else {
        const big = target.type === 'titan' || target.type === 'panzer';
        G.explode(target.x, target.y - 10, big ? 38 : 18, target.team === 0 ? '#ffb347' : '#7ef2ff', big ? 1.25 : 0.75);
        if (big) G.shake(6);
        // little flying scrap shell pieces
        G.burst(target.x, target.y - 10, big ? 14 : 6, ['#564842', '#7d6d61', '#ead7b2', target.team === 0 ? '#e3813c' : '#5fa6af'], 110, true);
        G.sfx(big ? 'bigDown' : 'down', target.x, target.y);
      }
      return;
    }
    if (target.kind === 'structure') {
      W.unmarkStructure(target);
      if (target.isCore) {
        G.explodeSeries(target.x, target.y - 24, 6, 1.0);
        G.shake(18);
        G.sfx('coreDown', target.x, target.y);
        G.beginEnd(target.team === 1 ? 'victory' : 'defeat');
      } else {
        const team = G.teams[target.team];
        team.counts[target.type] = Math.max(0, team.counts[target.type] - 1);
        G.explode(target.x, target.y - 12, 44, target.team === 0 ? '#ffb347' : '#7ef2ff', 1.3);
        G.burst(target.x, target.y - 14, 16, ['#564842', '#7d6d61', '#ead7b2', '#ffb347'], 130, true);
        G.shake(7);
        G.sfx('buildingDown', target.x, target.y);
        if (target.team === 0) G.toast(target.name + ' destroyed!', 'warn');
      }
    }
  };

  G.beginEnd = function (result) {
    if (G.ending) return;
    G.ending = true; G.pendingEnd = result; G.endTimer = 2.0;
    G.placement = null; G.focus = null;
    for (const st of G.structures) {
      if (st.alive && st.team === (result === 'victory' ? 1 : 0) && !st.isCore) {
        G.explodeSeries(st.x, st.y - 10, 2, 0.35);
      }
    }
  };
  G.finishMatch = function () {
    G.state = G.pendingEnd || 'defeat';
    G.sfx(G.pendingEnd === 'victory' ? 'victory' : 'defeat');
    if (G.onEnd) G.onEnd({ result: G.state, time: G.matchTime, teams: G.teams, difficulty: G.difficulty });
  };

  /* ------------------------------- Economy / per-frame ------------------------------- */
  G.updateEconomy = function (dt) {
    for (let t = 0; t < 2; t++) {
      const team = G.teams[t];
      const inc = G.incomeRate(t);
      team.income = inc;
      const before = team.scrap;
      team.scrap = Math.min(999, team.scrap + inc * dt);
      team.stats.scrapEarned += team.scrap - before;
      if (team.surgeCooldown > 0) team.surgeCooldown = Math.max(0, team.surgeCooldown - dt);
      if (team.respawnTimer > 0) {
        team.respawnTimer -= dt;
        if (team.respawnTimer <= 0 && !team.commander && team.core && team.core.alive && !G.ending) {
          G.spawnCommander(t);
        }
      }
      G.updateQueue(t, dt);
    }
    if (G.focus) {
      G.focus.timer -= dt;
      if (G.focus.timer <= 0 || !G.focus.target || !G.focus.target.alive) G.focus = null;
    }
    if (G.ping) { G.ping.timer -= dt; if (G.ping.timer <= 0) G.ping = null; }
  };

  G.update = function (dt) {
    if (G.state !== 'playing') return;
    dt = Math.min(dt, 0.05);
    G.time += dt;
    if (!G.ending) G.matchTime += dt;
    G.updateEconomy(dt);
    // AI
    if (TI.updateAI) {
      for (let t = 0; t < 2; t++) if (G.teams[t].isAI && G.teams[t].ai) TI.updateAI(G, t, dt);
    }
    G.updateStructures(dt);
    G.updateUnits(dt);
    G.updateProjectiles(dt);
    G.updateFx(dt);
    G.resolveCollisions();
    G.cleanup();
    if (G.ending) {
      G.endTimer -= dt;
      if (G.endTimer <= 0) G.finishMatch();
    }
    G.updateCamera(dt);
  };

  G.cleanup = function () {
    if (G.units.some(u => !u.alive)) G.units = G.units.filter(u => u.alive);
    if (G.structures.some(s => !s.alive)) G.structures = G.structures.filter(s => s.alive);
    if (G.crates.some(c => !c.alive)) G.crates = G.crates.filter(c => c.alive);
    if (G.units.length) {
      // barrier to keep ids alive, no-op
    }
  };

  G.updateCamera = function (dt, force = false) {
    const V = TI.VIEW, Wd = TI.World;
    const team = G.teams[0];
    let focus = team && team.commander && team.commander.alive ? team.commander : (team && team.core);
    if (!focus) return;
    let tx = focus.x - V.w / 2, ty = focus.y - V.h / 2 - 26;
    if (focus.isCommander && G.isPlayerControlled(0) && !force) {
      tx += clamp((G.mouse.wx - focus.x) * 0.10, -64, 64);
      ty += clamp((G.mouse.wy - focus.y) * 0.10, -40, 40);
    }
    tx = clamp(tx, 0, Wd.w - V.w); ty = clamp(ty, 0, Wd.h - V.h);
    if (force || G.camera.snap) { G.camera.x = tx; G.camera.y = ty; G.camera.snap = false; }
    else {
      const k = 1 - Math.exp(-5.5 * dt);
      G.camera.x += (tx - G.camera.x) * k; G.camera.y += (ty - G.camera.y) * k;
    }
    G.camera.shake *= Math.exp(-7 * dt);
    if (G.camera.shake < 0.15) G.camera.shake = 0;
    G.camera.shakeX = (Math.random() - 0.5) * 2 * G.camera.shake;
    G.camera.shakeY = (Math.random() - 0.5) * 2 * G.camera.shake;
  };

  /* ------------------------------- FX creation ------------------------------- */
  G.ringFx = function (x, y, r0, r1, color, life, width) {
    G.fx.push({ kind: 'ring', x, y, r0, r1, color, life, maxLife: life, width: width || 3 });
  };
  G.beamFx = function (x0, y0, x1, y1, color, life, width) {
    G.fx.push({ kind: 'beam', x0, y0, x1, y1, color, life: life || 0.14, maxLife: life || 0.14, width: width || 3 });
  };
  G.slashFx = function (x, y, angle, color, range) {
    G.fx.push({ kind: 'slash', x, y, angle, color, range: range || 18, life: 0.16, maxLife: 0.16 });
  };
  G.burst = function (x, y, n, colors, speed = 100, debris = false) {
    for (let i = 0; i < n; i++) {
      const a = rand(Math.PI * 2), s = rand(0.25, 1) * speed;
      G.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (debris ? rand(10, 80) : rand(0, 30)),
        life: rand(0.25, 0.65), maxLife: 0.65, size: debris ? rand(2, 4) : rand(2, 4),
        color: colors[(Math.random() * colors.length) | 0], gravity: debris ? 220 : 40, drag: 1.4, shape: debris ? 'debris' : 'spark', glow: !debris,
      });
      G.particles[G.particles.length - 1].maxLife = G.particles[G.particles.length - 1].life;
    }
    if (G.particles.length > 700) G.particles.splice(0, G.particles.length - 700);
  };
  G.smoke = function (x, y, n = 1, size = 5, color = 'rgba(70,58,52,0.6)', rise = -22) {
    for (let i = 0; i < n; i++) {
      const life = rand(0.6, 1.3);
      G.particles.push({
        x: x + rand(-3, 3), y: y + rand(-2, 2), vx: rand(-8, 8), vy: rise + rand(-10, 6),
        life, maxLife: life, size: rand(size * 0.7, size * 1.3), color, drag: 0.4, shape: 'smoke', grow: 1.6,
      });
    }
    if (G.particles.length > 700) G.particles.splice(0, G.particles.length - 700);
  };
  G.dust = function (x, y, color = 'rgba(196,176,146,0.5)') {
    const life = rand(0.25, 0.5);
    G.particles.push({ x: x + rand(-4, 4), y: y - 2 + rand(-2, 2), vx: rand(-14, 14), vy: rand(-20, -4), life, maxLife: life, size: rand(3, 5), color, drag: 1.2, shape: 'smoke', grow: 1.5 });
  };
  G.addText = function (x, y, text, color = '#fff2d6', life = 0.9, size = 12) {
    G.texts.push({ x: x + rand(-4, 4), y, text, color, life, maxLife: life, size, vy: -26 });
    if (G.texts.length > 40) G.texts.shift();
  };
  G.explode = function (x, y, radius, color = '#ffb347', scale = 1) {
    G.fx.push({ kind: 'blast', x, y, r: radius, color, life: 0.38, maxLife: 0.38, scale });
    G.burst(x, y, Math.round(10 * scale), ['#fff2c8', '#ffd27a', color, '#b8542b'], 150 * Math.min(1.4, scale));
    G.smoke(x, y - 4, Math.round(3 * scale), 6 * Math.min(1.3, scale), 'rgba(64,52,46,0.65)', -30);
    G.shake(2.2 * scale);
    G.sfx(scale > 1.1 ? 'explodeBig' : 'explode', x, y);
  };
  G.explodeSeries = function (x, y, n, scale) {
    for (let i = 0; i < n; i++) {
      const a = rand(Math.PI * 2), d = rand(0, 46);
      const xx = x + Math.cos(a) * d, yy = y + Math.sin(a) * d * 0.75;
      const life = 0.25 + i * 0.11;
      G.fx.push({ kind: 'delayedBlast', x: xx, y: yy, r: rand(34, 62) * scale, color: i % 2 ? '#ffb347' : '#7ef2ff', life, maxLife: life, delay: i * 0.1, scale: 1.2 * Math.max(0.5, scale) });
    }
    G.shake(14);
  };
})(typeof window !== 'undefined' ? window : globalThis);
