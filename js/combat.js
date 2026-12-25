/* =========================================================================
   TOOTH & IRON — Unit combat, movement, commander & healer logic
   ========================================================================= */
(function (global) {
  'use strict';
  const TI = global.TI, G = TI.Game, W = TI.World, C = TI.CORE, VC = TI.COMMANDER;
  const rand = G.rand, clamp = G.clamp;
  const dist2 = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

  /* ------------------------------- Targeting ------------------------------- */
  G.canTarget = function (attacker, t, ignoreStealth = false) {
    if (!t || !t.alive) return false;
    if (t.team === attacker.team) return false;
    if (t.kind === 'unit') {
      if (!ignoreStealth && G.isStealthed(t)) return false;
      if (t.flying && attacker.melee) return false;
    }
    return true;
  };

  G.acquireTarget = function (u, R, opts = {}) {
    // 1. Player/AI focus target
    if (!opts.noFocus && G.focus && G.focus.team === u.team && G.focus.timer > 0 && G.focus.target && G.focus.target.alive) {
      const ft = G.focus.target;
      if (G.canTarget(u, ft) && dist2(u.x, u.y, ft.x, ft.y) <= 700) return ft;
    }
    if (u.forcedTarget) {
      const ft = u.forcedTarget;
      if (ft.alive && G.canTarget(u, ft) && dist2(u.x, u.y, ft.x, ft.y) <= 800) return ft;
      u.forcedTarget = null;
    }
    let best = null, bestScore = 1e9;
    // enemy units
    for (let i = 0; i < G.units.length; i++) {
      const t = G.units[i];
      if (!G.canTarget(u, t)) continue;
      const d = dist2(u.x, u.y, t.x, t.y) - t.r;
      if (d <= R + 4) {
        let sc = d + (t.isCommander ? 10 : 0) - (t.hp / t.maxHp < 0.35 ? 14 : 0);
        if (u.type === 'phantom' && (t.def && (t.def.healer || t.def.projectile))) sc -= 24;
        if (sc < bestScore) { bestScore = sc; best = t; }
      }
    }
    // enemy structures
    for (let i = 0; i < G.structures.length; i++) {
      const st = G.structures[i];
      if (!st.alive || st.team === u.team) continue;
      const d = dist2(u.x, u.y, st.x, st.y) - st.r;
      if (d <= R + 16) {
        let sc = d + 58 + (st.isCore ? 26 : 0);
        if (sc < bestScore) { bestScore = sc; best = st; }
      }
    }
    // neutral scrap crates (only close by, and less tempting than enemies)
    for (let i = 0; i < G.crates.length; i++) {
      const c = G.crates[i];
      if (!c.alive) continue;
      const d = dist2(u.x, u.y, c.x, c.y) - c.r;
      if (d <= R * 0.62 + 6) {
        const sc = d + 74;
        if (sc < bestScore) { bestScore = sc; best = c; }
      }
    }
    return best;
  };

  G.unitSpeed = function (u) {
    const D = u.def;
    return D.speed * (1 + (u.surgeTimer > 0 ? 1 : 0) * VC.surgeSpeed);
  };

  /* ------------------------------- Navigation ------------------------------- */
  G.lastMoved = false;
  G.navigate = function (u, tx, ty, dt, speed, arrive = 10) {
    G.lastMoved = false;
    u.arrived = false;
    const dx0 = tx - u.x, dy0 = ty - u.y;
    const d0 = Math.hypot(dx0, dy0);
    if (d0 <= arrive) { u.moving = false; u.arrived = true; return true; }
    if (u.flying) {
      const step = Math.min(d0, speed * dt);
      u.x += dx0 / d0 * step; u.y += dy0 / d0 * step;
      if (Math.abs(dx0) > 1) u.facing = dx0 >= 0 ? 1 : -1;
      u.moving = true; G.lastMoved = true;
      if (d0 - step <= arrive) { u.arrived = true; u.moving = false; }
      return u.arrived;
    }
    const changed = Math.hypot(tx - u.destX, ty - u.destY);
    if (!u.path || changed > 26) {
      u.path = W.findPath(u.x, u.y, tx, ty);
      u.pathIdx = 0; u.destX = tx; u.destY = ty;
    }
    if (!u.path || u.pathIdx >= u.path.length) { u.moving = false; u.arrived = true; return true; }
    let step = speed * dt;
    let guard = 0;
    while (step > 0 && guard++ < 8) {
      const wp = u.path[u.pathIdx];
      if (!wp) break;
      const dx = wp.x - u.x, dy = wp.y - u.y;
      const d = Math.hypot(dx, dy);
      if (d <= step || d < 2.5) {
        u.x = wp.x; u.y = wp.y; step -= d; u.pathIdx++;
        if (step <= 0.0001) break;
      } else {
        u.x += dx / d * step; u.y += dy / d * step;
        if (Math.abs(dx) > 1.2) u.facing = dx >= 0 ? 1 : -1;
        u.moving = true; G.lastMoved = true;
        step = 0;
        break;
      }
    }
    if (u.pathIdx >= u.path.length) {
      u.path = null; u.moving = false; u.arrived = true;
    } else {
      u.moving = true; G.lastMoved = true;
    }
    if (u.moving) {
      u.arrived = false;
      u.dustT -= dt;
      if (u.dustT <= 0) {
        u.dustT = rand(0.16, 0.3);
        G.dust(u.x - u.facing * (u.r * 0.7), u.y, u.type === 'titan' || u.type === 'panzer' ? 'rgba(186,166,138,0.62)' : 'rgba(196,176,146,0.46)');
      }
    }
    return false;
  };

  /* ------------------------------- Timers & regen ------------------------------- */
  function tickTimers(u, dt) {
    u.attackTimer = Math.max(0, u.attackTimer - dt);
    u.attackAnim = Math.max(0, u.attackAnim - dt);
    u.recoil = Math.max(0, u.recoil - dt);
    u.flash = Math.max(0, u.flash - dt);
    u.spawnT = Math.max(0, u.spawnT - dt);
    if (u.revealedTimer > 0) u.revealedTimer = Math.max(0, u.revealedTimer - dt);
    if (u.surgeTimer > 0) u.surgeTimer = Math.max(0, u.surgeTimer - dt);
    if (u.forcedTarget) {
      const f = G.focus;
      if (!f || f.team !== u.team || f.target !== u.forcedTarget || f.timer <= 0 || !f.target.alive) {
        u.forcedTarget = null;
        if (u.mode === 'attack') { u.mode = 'advance'; u.target = null; u.path = null; }
      }
    }
  }

  G.applyUnitRegen = function (u, dt) {
    if (u.hp >= u.maxHp) return;
    const team = G.teams[u.team];
    let h = 0;
    const core = team.core;
    if (core && core.alive && dist2(u.x, u.y, core.x, core.y) <= C.regenRadius + u.r) h += C.regen * dt;
    const dep = TI.BUILDINGS.depot;
    for (let i = 0; i < G.structures.length; i++) {
      const st = G.structures[i];
      if (st.alive && st.team === u.team && st.type === 'depot' && st.constructed && dist2(u.x, u.y, st.x, st.y) <= dep.healRadius + u.r) {
        h += dep.healUnit * dt; break;
      }
    }
    if (h > 0) {
      G.healEntity(u, h);
      u.regenFxT = (u.regenFxT || 0) - dt;
      if (u.regenFxT <= 0) {
        u.regenFxT = rand(0.55, 0.95);
        G.particles.push({ x: u.x + rand(-8, 8), y: u.y - rand(8, 24), vx: rand(-4, 4), vy: rand(-28, -14), life: 0.5, maxLife: 0.5, size: 2, color: '#9df2a8', shape: 'spark', glow: true, drag: 0, gravity: 0 });
      }
    }
  };

  function computeAura(u) {
    const cmd = G.teams[u.team].commander;
    u.auraBuff = !!(cmd && cmd.alive && cmd !== u && dist2(cmd.x, cmd.y, u.x, u.y) <= VC.auraRadius + u.r * 0.5);
  }

  /* ------------------------------- Attacks ------------------------------- */
  G.unitAttack = function (u, t) {
    const D = u.def;
    const haste = 1 + (u.auraBuff ? VC.auraHaste : 0) + (u.surgeTimer > 0 ? VC.surgeHaste : 0);
    const dmgMult = (u.auraBuff ? 1 + VC.auraDmg : 1) * (u.surgeTimer > 0 ? 1.15 : 1);
    u.attackTimer = D.cooldown / haste;
    u.attackAnim = 0.16;
    u.facing = t.x >= u.x ? 1 : -1;
    const ang = Math.atan2(t.y - u.y, t.x - u.x);
    if (u.melee) {
      let dmg = D.dmg * dmgMult;
      if (D.cloak && G.isStealthed(u)) {
        dmg *= 1.6;
        G.addText(u.x, u.y - 36, 'AMBUSH!', '#ffe6a8', 0.8, 12);
        G.slashFx(t.x - Math.cos(ang) * t.r * 0.4, t.y - 14 - Math.sin(ang) * t.r * 0.25, ang, '#fff2c8', u.r + 24);
      } else {
        G.slashFx(t.x - Math.cos(ang) * t.r * 0.5, t.y - 14 - Math.sin(ang) * t.r * 0.25, ang, u.team === 0 ? '#ffe0a8' : '#bff4ff', u.r + 16);
      }
      if (D.cloak) u.revealedTimer = Math.max(u.revealedTimer, 2.3);
      G.applyDamage(t, dmg, u, { melee: true, structureBonus: D.structureBonus || 1 });
      G.burst(t.x - Math.cos(ang) * t.r * 0.5, t.y - 14, 3, ['#fff2c8', '#ffb347', '#fff'], 90);
      u.attackAnim = 0.2;
      G.sfx(u.type === 'titan' ? 'punchHeavy' : 'melee', u.x, u.y);
    } else {
      G.spawnProjectile(u, t, D);
      u.recoil = 0.12;
    }
  };

  G.spawnProjectile = function (source, target, D) {
    const ptype = D.projectile || 'bolt';
    const ang = Math.atan2(target.y - (source.y - 16), target.x - source.x);
    const sx = source.x + Math.cos(ang) * (source.r + 8);
    const sy = (source.isCore ? source.y : source.y - 20) + Math.sin(ang) * 4;
    const teamCol = source.team === 0 ? '#ffd27a' : '#8ff0ff';
    const p = {
      kind: 'proj', ptype, team: source.team, source,
      x: sx, y: sy, target, tx: target.x, ty: target.y,
      speed: ptype === 'shell' ? (D.shellSpeed || 340) : ptype === 'spark' ? 640 : 520,
      dmg: D.dmg * (source.auraBuff ? 1 + VC.auraDmg : 1) * (source.surgeTimer > 0 ? 1.15 : 1),
      structureBonus: D.structureBonus || 1, splash: D.splash || 0,
      color: teamCol, life: 0, totalDist: Math.max(30, dist2(sx, sy, target.x, target.y)), traveled: 0,
      arc: ptype === 'shell', trailT: 0, alive: true,
    };
    G.projectiles.push(p);
    if (ptype === 'shell') G.sfx('cannon', source.x, source.y);
    else if (ptype === 'spark') G.sfx('spark', source.x, source.y);
    else G.sfx(source.type === 'rotor' ? 'rotorShot' : 'shot', source.x, source.y);
    // muzzle flash
    G.burst(sx, sy, ptype === 'shell' ? 6 : 2, ['#fff2c8', teamCol], ptype === 'shell' ? 120 : 60);
    return p;
  };

  G.spawnCommanderBolt = function (cmd, target, dmg) {
    const ang = Math.atan2(target.y - (target.y), 1); // dummy no-op kept simple below
    const dx = target.x - cmd.x, dy = target.y - 16 - (cmd.y - 24);
    const l = Math.hypot(dx, dy) || 1;
    const sx = cmd.x + dx / l * 16, sy = cmd.y - 24 + dy / l * 8;
    const col = cmd.team === 0 ? '#ffe08a' : '#9ff3ff';
    G.projectiles.push({
      kind: 'proj', ptype: 'spark', team: cmd.team, source: cmd, x: sx, y: sy,
      target, tx: target.x, ty: target.y, speed: 720, dmg, structureBonus: 1, splash: 0,
      color: col, life: 0, totalDist: Math.max(30, l), traveled: 0, arc: false, trailT: 0, alive: true, small: true,
    });
    G.burst(sx, sy, 2, ['#fff2c8', col], 50);
  };

  /* ------------------------------- Standard unit step ------------------------------- */
  function rallySlot(u) {
    const team = G.teams[u.team];
    const ang = (u.id * 2.399963) % 6.28318;
    const rad = (u.melee ? 10 : 24) + ((u.id * 7) % 6) * 8.5;
    return { x: team.rally.x + Math.cos(ang) * rad, y: team.rally.y + Math.sin(ang) * rad };
  }
  G.rallySlot = rallySlot;

  function stepUnitCombat(u, dt) {
    const D = u.def, team = G.teams[u.team];
    let t = u.target;
    if (t && (!t.alive || !G.canTarget(u, t))) { t = null; u.target = null; }
    if (t && !u.forcedTarget && u.anchor) {
      if (dist2(u.anchor.x, u.anchor.y, t.x, t.y) > 315 + (t.r || 0)) {
        t = null; u.target = null; u.path = null; u.mode = 'advance';
      }
    }
    if (t && u.forcedTarget === t && dist2(u.x, u.y, t.x, t.y) > 820) {
      t = null; u.forcedTarget = null; u.target = null; u.path = null; u.mode = 'advance';
    }
    if (!t) {
      if (u.mode !== 'advance') { u.mode = 'advance'; u.path = null; }
      u.scanTimer -= dt;
      if (u.scanTimer <= 0) {
        u.scanTimer = rand(0.16, 0.27);
        const nt = G.acquireTarget(u, D.aggro);
        if (nt) {
          t = nt; u.target = nt; u.mode = 'attack';
          u.anchor = { x: team.rally.x, y: team.rally.y };
          u.path = null; u.repathTimer = 0; u.scanTimer = rand(0.1, 0.2);
        }
      }
      if (!t) {
        const slot = rallySlot(u);
        G.navigate(u, slot.x, slot.y, dt, G.unitSpeed(u), 9);
        return;
      }
    }
    // engage
    u.mode = 'attack';
    const tx = t.x, ty = t.y;
    const gap = Math.hypot(tx - u.x, ty - u.y) - u.r - (t.r || 0);
    const reach = D.range + 2;
    if (gap <= reach) {
      if (t.x !== u.x) u.facing = t.x >= u.x ? 1 : -1;
      u.moving = false; u.path = null;
      if (u.attackTimer <= 0) G.unitAttack(u, t);
    } else {
      const dx = u.x - tx, dy = u.y - ty;
      const len = Math.hypot(dx, dy) || 1;
      const stop = Math.max(u.r + (t.r || 0) + 1.5, D.range * 0.9 + u.r + (t.r || 0));
      const gx = tx + dx / len * stop, gy = ty + dy / len * stop;
      G.navigate(u, gx, gy, dt, G.unitSpeed(u), 6);
    }
  }

  /* ------------------------------- Fixer ------------------------------- */
  function findHealTarget(u) {
    const D = u.def;
    let best = null, bestScore = 1e9;
    const scanUnit = D.healRange + 72;
    for (let i = 0; i < G.units.length; i++) {
      const v = G.units[i];
      if (!v.alive || v === u || v.team !== u.team) continue;
      if (v.hp >= v.maxHp - 0.5) continue;
      const gap = dist2(u.x, u.y, v.x, v.y) - u.r - v.r;
      if (gap > scanUnit) continue;
      let sc = v.hp / v.maxHp * 100 + gap * 0.12;
      if (v.isCommander) sc -= 16;
      if (v === u.healTarget) sc -= 8;
      if (sc < bestScore) { bestScore = sc; best = v; }
    }
    const scanStruct = D.healRange + 42;
    for (let i = 0; i < G.structures.length; i++) {
      const st = G.structures[i];
      if (!st.alive || st.team !== u.team || !st.constructed) continue;
      if (st.isCore) continue; // Command Cores can only be mended slowly by Repair Depots
      if (st.hp >= st.maxHp - 0.5) continue;
      const gap = dist2(u.x, u.y, st.x, st.y) - u.r - st.r;
      if (gap > scanStruct) continue;
      let sc = st.hp / st.maxHp * 100 + gap * 0.1 - 6;
      if (st === u.healTarget) sc -= 8;
      if (sc < bestScore) { bestScore = sc; best = st; }
    }
    return best;
  }

  function stepFixer(u, dt) {
    const D = u.def, team = G.teams[u.team];
    u.scanTimer -= dt;
    if (u.scanTimer <= 0) {
      u.scanTimer = rand(0.16, 0.24);
      u.healTarget = findHealTarget(u);
    }
    let ht = u.healTarget;
    if (ht) {
      const full = ht.hp >= ht.maxHp - 0.5 || !ht.alive;
      const gap = dist2(u.x, u.y, ht.x, ht.y) - u.r - ht.r;
      const maxGap = ht.kind === 'structure' ? D.healRange + 42 : D.healRange + 70;
      if (full || gap > maxGap) { u.healTarget = null; ht = null; }
    }
    if (ht) {
      const gap = dist2(u.x, u.y, ht.x, ht.y) - u.r - ht.r;
      const hRange = ht.kind === 'structure' ? D.healRange : D.healRange;
      if (gap <= hRange) {
        u.moving = false; u.path = null;
        u.mode = 'heal';
        if (ht.x < u.x - 4) u.facing = -1; else if (ht.x > u.x + 4) u.facing = 1;
        if (u.attackTimer <= 0) {
          const amt = ht.kind === 'structure' ? D.repairAmt : D.healAmt;
          const healed = G.healEntity(ht, amt);
          u.attackTimer = D.healCooldown;
          u.attackAnim = 0.15;
          if (healed > 0.05) {
            const ty = ht.kind === 'structure' ? ht.y - ht.r * 0.55 : ht.y - 16;
            G.beamFx(u.x + u.facing * 8, u.y - 24, ht.x, ty, '#9df2a8', 0.18, 3);
            G.burst(ht.x, ty, 3, ['#9df2a8', '#e8ffe8', '#4fae6d'], 45);
            G.sfx('heal', u.x, u.y);
          }
        }
        return;
      } else {
        u.mode = 'heal';
        const dx = ht.x - u.x, dy = ht.y - u.y;
        const l = Math.hypot(dx, dy) || 1;
        const stop = D.healRange * 0.72 + u.r + ht.r;
        const gx = ht.x - dx / l * stop, gy = ht.y - dy / l * stop;
        G.navigate(u, gx, gy, dt, G.unitSpeed(u), 6);
        return;
      }
    }
    stepUnitCombat(u, dt);
  }

  /* ------------------------------- Commander ------------------------------- */
  function stepCommander(u, dt) {
    const D = VC, team = G.teams[u.team];
    u.auraBuff = false;
    const speed = D.speed * (1 + (u.surgeTimer > 0 ? VC.surgeSpeed : 0));
    u.moving = false;
    if (G.isPlayerControlled(u.team)) {
      const inp = G.input;
      let dx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      let dy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
      if (dx || dy) {
        const l = Math.hypot(dx, dy); dx /= l; dy /= l;
        u.x += dx * speed * dt; u.y += dy * speed * dt;
        u.clickGoal = null; u.path = null; u.moving = true;
        if (dx < -0.15) u.facing = -1; else if (dx > 0.15) u.facing = 1;
        u.dustT -= dt;
        if (u.dustT <= 0) { u.dustT = rand(0.15, 0.24); G.dust(u.x - u.facing * 8, u.y, 'rgba(200,180,150,0.5)'); }
        u.legT += dt * 9;
      } else if (u.clickGoal) {
        const arrived = G.navigate(u, u.clickGoal.x, u.clickGoal.y, dt, speed, 10);
        if (arrived) u.clickGoal = null;
        u.moving = G.lastMoved;
        if (u.moving) u.legT += dt * 9;
      }
    } else {
      const goal = u.aiGoal;
      if (goal && dist2(goal.x, goal.y, u.x, u.y) > 22) {
        const arrived = G.navigate(u, goal.x, goal.y, dt, speed, 16);
        if (arrived) u.aiGoal = null;
        u.moving = G.lastMoved;
        if (u.moving) u.legT += dt * 9;
      }
    }
    // auto-fire at threats in range (never chases)
    u.scanTimer -= dt;
    if (u.scanTimer <= 0) {
      u.scanTimer = rand(0.08, 0.16);
      let t = null;
      if (G.focus && G.focus.team === u.team && G.focus.timer > 0 && G.focus.target && G.focus.target.alive) {
        const ft = G.focus.target;
        if (G.canTarget(u, ft) && dist2(ft.x, ft.y, u.x, u.y) - ft.r - u.r <= D.range + 8) t = ft;
      }
      if (!t) t = G.acquireTarget(u, D.range + 4, { noFocus: false });
      if (t && dist2(t.x, t.y, u.x, u.y) - t.r - u.r > D.range + 10) t = null;
      u.target = t;
    }
    if (u.target && (!u.target.alive || !G.canTarget(u, u.target))) u.target = null;
    if (u.target) {
      const gap = dist2(u.target.x, u.target.y, u.x, u.y) - u.target.r - u.r;
      if (gap <= D.range + 6) {
        if (!u.moving) u.facing = u.target.x >= u.x ? 1 : -1;
        if (u.attackTimer <= 0) {
          const haste = 1 + (u.surgeTimer > 0 ? VC.surgeHaste : 0);
          u.attackTimer = D.cooldown / haste;
          u.attackAnim = 0.15; u.recoil = 0.1;
          const dmg = D.dmg * (u.surgeTimer > 0 ? 1.25 : 1);
          G.spawnCommanderBolt(u, u.target, dmg);
          G.sfx('spark', u.x, u.y);
        }
      }
    } else if (!u.moving && G.isPlayerControlled(u.team)) {
      // face the cursor while idling
      u.facing = G.mouse.wx >= u.x ? 1 : -1;
    }
    if (u.attackTimer > 0) {
      // allow holding / moving while firing
    }
  }

  /* ------------------------------- Master unit update ------------------------------- */
  G.updateUnits = function (dt) {
    for (let i = 0; i < G.units.length; i++) {
      const u = G.units[i];
      if (!u.alive) continue;
      tickTimers(u, dt);
      u.legT = (u.legT || 0) + (u.moving ? dt * 10 : 0);
      const prevX = u.x, prevY = u.y;
      u.wasMoving = false;
      G.lastMoved = false;
      if (u.isCommander) {
        stepCommander(u, dt);
      } else {
        computeAura(u);
        G.applyUnitRegen(u, dt);
        if (u.def.healer) stepFixer(u, dt); else stepUnitCombat(u, dt);
      }
      if (G.lastMoved) u.wasMoving = true;
      // stuck guard (ground units): if we wanted to move but barely did, drop path
      u.stuckT += dt;
      if (u.stuckT > 0.9) {
        if (u.moving && Math.hypot(u.x - u.lastX, u.y - u.lastY) < 5) { u.path = null; u.destX = -9999; }
        u.lastX = u.x; u.lastY = u.y; u.stuckT = 0;
      }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
