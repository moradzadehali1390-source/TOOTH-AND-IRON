/* =========================================================================
   TOOTH & IRON — Structures, projectiles, particles, collision resolution
   ========================================================================= */
(function (global) {
  'use strict';
  const TI = global.TI, G = TI.Game, W = TI.World, C = TI.CORE;
  const rand = G.rand, clamp = G.clamp;

  /* ------------------------- Sprite anchor helpers ------------------------- */
  // Minimal metadata mirror so game logic also runs headless (Node simulations)
  const FALLBACK_INFO = {
    core: { w: 46, h: 45, meta: { smokeL: [10, 2], smokeR: [33, 3], core: [23, 25], beacon: [23, 4] } },
    furnace: { w: 26, h: 27, meta: { smoke: [17, 1], fire: [12, 19] } },
    turret: { w: 22, h: 24, meta: { coil: [11, 8] } },
    depot: { w: 28, h: 25, meta: { heal: [18, 15] } },
  };
  G.structInfo = function (st) {
    const name = st.isCore ? 'core' : st.type;
    if (global.Sprites && global.Sprites.get) {
      const s = global.Sprites.get(name, st.team, 2);
      return { w: s.w, h: s.h, meta: s.meta || {} };
    }
    return FALLBACK_INFO[name] || { w: 24, h: 24, meta: {} };
  };
  G.spriteH = function (name, team) {
    if (global.Sprites && global.Sprites.get) return global.Sprites.get(name, team === undefined ? 2 : team, 2).h;
    return (FALLBACK_INFO[name] || { h: 24 }).h;
  };
  // foot anchor for structures: visual body centered on (x, y)
  G.structFoot = function (st) {
    return { x: st.x, y: st.y + G.structInfo(st).h };
  };
  // world position of a sprite grid cell (gx, gy) for a structure
  G.structPoint = function (st, gx, gy) {
    const s = G.structInfo(st);
    return { x: st.x + (gx - s.w / 2) * 2, y: st.y + (gy - s.h / 2) * 2 };
  };
  G.structAnchor = G.structInfo;

  /* ------------------------------ Structures ------------------------------ */
  function findTurretTarget(st, D) {
    let best = null, bestGap = 1e9;
    for (let i = 0; i < G.units.length; i++) {
      const u = G.units[i];
      if (!u.alive || u.team === st.team) continue;
      if (G.isStealthed(u)) continue;
      const gap = Math.hypot(u.x - st.x, u.y - st.y) - u.r;
      if (gap > D.range) continue;
      let sc = gap + (u.isCommander ? 14 : 0) - (u.flying ? 10 : 0);
      if (sc < bestGap) { bestGap = sc; best = u; }
    }
    if (!best) {
      for (let i = 0; i < G.crates.length; i++) {
        const c = G.crates[i];
        if (!c.alive) continue;
        const gap = Math.hypot(c.x - st.x, c.y - st.y) - c.r;
        // turrets do not waste charge on crates unless they are very close
        if (gap < 40 && gap < bestGap) { bestGap = gap; best = c; }
      }
    }
    return best;
  }

  G.updateStructures = function (dt) {
    const dep = TI.BUILDINGS.depot;
    const healedStructs = new Set();
    for (let i = 0; i < G.structures.length; i++) {
      const st = G.structures[i];
      if (!st.alive) continue;
      st.flash = Math.max(0, st.flash - dt);
      st.sceneT = (st.sceneT || 0) + dt;
      if (st.attackAnim > 0) st.attackAnim = Math.max(0, st.attackAnim - dt);
      if (st.aimT > 0) st.aimT = Math.max(0, st.aimT - dt);
      const meta = G.structAnchor(st).meta;
      // construction
      if (!st.constructed) {
        st.buildTimer += dt;
        const p = Math.min(1, st.buildTimer / st.buildTotal);
        st.hp = Math.min(st.maxHp, Math.max(st.hp, st.maxHp * (0.35 + 0.65 * p)));
        st.buildPulse = (st.buildPulse || 0) - dt;
        if (st.buildPulse <= 0) {
          st.buildPulse = 0.35;
          G.burst(st.x + rand(-18, 18), st.y - rand(4, 18), 2, ['#ffd27a', '#fff2c8'], 40);
          if (st.team === 0) G.sfx('weld', st.x, st.y);
        }
        if (p >= 1) {
          st.constructed = true;
          st.hp = st.maxHp;
          G.ringFx(st.x, st.y, 8, st.r + 26, st.team === 0 ? '#ffd27a' : '#8ff0ff', 0.45, 3);
          G.burst(st.x, st.y - 10, 14, ['#ffd27a', '#fff2c8', st.team === 0 ? '#e3813c' : '#5fa6af'], 90);
          G.addText(st.x, st.y - 44, 'ONLINE', st.team === 0 ? '#ffe6a8' : '#bff4ff', 1.0, 12);
          G.sfx('online', st.x, st.y);
          if (st.team === 0) G.toast(st.name + ' online', 'good');
        }
      }
      if (st.isCore) {
        st.smokeT -= dt;
        if (st.smokeT <= 0) {
          st.smokeT = st.hp / st.maxHp < 0.5 ? rand(0.07, 0.14) : rand(0.28, 0.5);
          if (meta.smokeL) {
            const sp = meta.smokeL;
            const px = st.x + (sp[0] - 23) * 2, py = st.y + (sp[1] - 22.5) * 2;
            const hurt = st.hp / st.maxHp < 0.5;
            G.smoke(px, py, 1, hurt ? 6 : 4, hurt ? 'rgba(52,40,36,0.62)' : 'rgba(120,104,92,0.42)', -20);
            if (st.hp / st.maxHp < 0.35 && Math.random() < 0.5) G.smoke(st.x + rand(-12, 12), st.y - 10, 1, 5, 'rgba(255,150,60,0.35)', -34);
          }
        }
      } else if (st.type === 'furnace' && st.constructed) {
        st.smokeT -= dt;
        if (st.smokeT <= 0) {
          st.smokeT = rand(0.32, 0.55);
          const sp = G.structPoint(st, 17, 0);
          G.smoke(sp.x, sp.y, 1, 5, 'rgba(66,54,48,0.55)', -24);
          const fp = G.structPoint(st, 12, 19);
          G.particles.push({ x: fp.x + rand(-3, 3), y: fp.y, vx: rand(-6, 6), vy: rand(-30, -14), life: rand(0.25, 0.5), maxLife: 0.5, size: rand(2, 3), color: Math.random() < 0.5 ? '#ffd27a' : '#ff9d3c', shape: 'spark', glow: true, drag: 0.5, gravity: -20 });
        }
      } else if (st.type === 'turret' && st.constructed) {
        const D = TI.BUILDINGS.turret;
        st.scanTimer -= dt;
        if (st.scanTimer <= 0) {
          st.scanTimer = rand(0.08, 0.15);
          const t = findTurretTarget(st, D);
          if (t && st.target && st.target !== t && st.target.alive) {
            // keep current target if still valid
            const gap = Math.hypot(st.target.x - st.x, st.target.y - st.y) - st.target.r;
            const ok = gap <= D.range && (st.target.kind !== 'unit' || (!G.isStealthed(st.target)));
            if (!ok) st.target = t;
          } else if (!st.target || !st.target.alive) {
            st.target = t;
          } else if (t && st.target.kind === 'crate' && t.kind === 'unit') {
            st.target = t;
          }
        }
        if (st.target && (!st.target.alive || (st.target.kind === 'unit' && G.isStealthed(st.target)))) st.target = null;
        if (st.target) {
          const gap = Math.hypot(st.target.x - st.x, st.target.y - st.y) - st.target.r;
          if (gap > D.range + 8) st.target = null;
          else {
            const coil = G.structPoint(st, meta.coil[0], meta.coil[1]);
            const tx = st.target.x, ty = st.target.y - (st.target.kind === 'unit' ? 16 : 10);
            st.angle = Math.atan2(ty - coil.y, tx - coil.x);
            if (st.attackTimer <= 0) {
              st.attackTimer = D.cooldown;
              st.attackAnim = 0.18;
              st.aim = { x: tx, y: ty };
              const dmg = D.dmg;
              const col = st.team === 0 ? '#ffe08a' : '#9ff3ff';
              G.beamFx(coil.x, coil.y, tx, ty, col, 0.17, 3);
              G.beamFx(coil.x, coil.y, tx, ty, '#ffffff', 0.1, 1);
              G.burst(tx, ty, 5, ['#fff2c8', col, '#ffb347'], 110);
              G.burst(coil.x, coil.y, 3, ['#fff2c8', col], 70);
              G.applyDamage(st.target, dmg, { team: st.team, kind: 'turret', x: st.x, y: st.y, alive: true }, { ranged: true });
              G.sfx('spark', st.x, st.y);
            }
          }
        }
      } else if (st.type === 'depot' && st.constructed) {
        st.pulseT -= dt;
        if (st.pulseT <= 0) {
          st.pulseT = rand(1.15, 1.5);
          G.fx.push({ kind: 'ring', x: st.x, y: st.y, r0: dep.healRadius * 0.5, r1: dep.healRadius, color: '#9df2a8', life: 0.75, maxLife: 0.75, width: 2, soft: true });
          G.particles.push({ x: st.x + rand(-10, 10), y: st.y - 12, vx: rand(-4, 4), vy: rand(-26, -14), life: 0.8, maxLife: 0.8, size: 2, color: '#9df2a8', shape: 'spark', glow: true, drag: 0, gravity: 0 });
        }
        for (let k = 0; k < G.structures.length; k++) {
          const f = G.structures[k];
          if (!f.alive || f.team !== st.team || !f.constructed || healedStructs.has(f.id)) continue;
          if (Math.hypot(f.x - st.x, f.y - st.y) <= dep.healRadius + f.r) {
            if (f.hp < f.maxHp) { G.healEntity(f, dep.healStruct * dt); healedStructs.add(f.id); }
          }
        }
      }
    }
  };

  /* ------------------------------ Projectiles ------------------------------ */
  G.updateProjectiles = function (dt) {
    for (let i = 0; i < G.projectiles.length; i++) {
      const p = G.projectiles[i];
      if (!p.alive) continue;
      p.life += dt;
      const t = p.target;
      const src = p.source;
      const alive = t && t.alive;
      if (p.ptype !== 'shell') {
        if (alive) {
          const oy = t.kind === 'unit' ? 16 : t.kind === 'structure' ? Math.min(18, t.r * 0.5) : 6;
          p.tx = t.x; p.ty = t.y - oy;
        } else if (!p.lastTx) { p.lastTx = p.tx; p.lastTy = p.ty; }
        const dx = p.tx - p.x, dy = p.ty - p.y;
        const d = Math.hypot(dx, dy);
        const step = p.speed * dt;
        p.angle = Math.atan2(dy, dx);
        if (d <= step + 2) {
          p.x = p.tx; p.y = p.ty; p.alive = false;
          if (alive) {
            if (p.ptype === 'spark') {
              G.burst(p.x, p.y, 4, ['#fff2c8', p.color, '#ffffff'], 100);
              if (!p.small) G.ringFx(t.x, t.y, 4, 16, p.color, 0.2, 2);
            } else {
              G.burst(p.x, p.y, 3, ['#fff2c8', p.color], 85);
            }
            const dmg = p.dmg;
            const srcObj = { team: p.team, kind: 'unit', x: p.x, y: p.y, alive: true, type: (src && src.type) || 'unit' };
            G.applyDamage(t, dmg, srcObj, { ranged: true, structureBonus: p.structureBonus || 1 });
            if (src && src.team === 0) G.sfx('hit', p.x, p.y);
          } else if (p.ptype === 'spark') {
            G.burst(p.x, p.y, 2, [p.color], 50);
          }
        } else {
          p.x += dx / d * step; p.y += dy / d * step;
          p.traveled += step;
        }
      } else {
        // ballistic shell toward fixed impact point
        const dx = p.tx - p.x, dy = p.ty - p.y;
        const d = Math.hypot(dx, dy);
        const step = p.speed * dt;
        if (d <= step + 2 || p.life > 4) {
          p.alive = false;
          G.shellImpact(p);
        } else {
          p.x += dx / d * step; p.y += dy / d * step;
          p.traveled += step;
          p.trailT -= dt;
          if (p.trailT <= 0) {
            p.trailT = 0.03;
            G.particles.push({ x: p.x + rand(-2, 2), y: p.y + rand(-2, 2), vx: rand(-8, 8), vy: rand(-16, -2), life: 0.28, maxLife: 0.28, size: 2, color: 'rgba(210,190,160,0.5)', shape: 'smoke', drag: 0.8, grow: 1.6 });
          }
        }
      }
    }
    if (G.projectiles.length && G.projectiles.some(p => !p.alive)) {
      G.projectiles = G.projectiles.filter(p => p.alive);
    }
  };

  G.shellImpact = function (p) {
    const gx = p.tx, gy = p.ty + 10; // ground-plane impact point
    const radius = p.splash || 40;
    const col = p.color;
    G.fx.push({ kind: 'blast', x: gx, y: p.ty, r: radius * 1.25, color: col, life: 0.4, maxLife: 0.4, scale: radius > 46 ? 1.25 : 1.0 });
    G.fx.push({ kind: 'scorch', x: gx, y: gy, r: radius * 0.55, life: 5.5, maxLife: 5.5 });
    G.burst(gx, p.ty, 12, ['#fff2c8', '#ffd27a', col, '#b8542b', '#564842'], 190, true);
    G.smoke(gx, p.ty, 4, 7, 'rgba(64,52,46,0.6)', -34);
    G.shake(radius > 46 ? 5 : 3);
    G.sfx('explode', gx, gy);
    const srcObj = { team: p.team, kind: 'unit', x: gx, y: gy, alive: true, type: (p.source && p.source.type) || 'panzer' };
    const list = [];
    for (const u of G.units) if (u.alive && u.team !== p.team) list.push(u);
    for (const st of G.structures) if (st.alive && st.team !== p.team) list.push(st);
    for (const c of G.crates) if (c.alive) list.push(c);
    for (const e of list) {
      const d = Math.hypot(e.x - gx, e.y - gy) - (e.r || 0) * 0.5;
      if (d > radius + (e.r || 0) * 0.5) continue;
      if (e.kind === 'unit' && G.isStealthed(e) && Math.hypot(e.x - gx, e.y - gy) > radius) continue;
      const fall = clamp(1 - Math.max(0, d) / (radius + 6) * 0.58, 0.42, 1);
      G.applyDamage(e, p.dmg * fall, srcObj, { ranged: true, splash: true, structureBonus: p.structureBonus || 1 });
      if (e.kind === 'unit') e.revealedTimer = Math.max(e.revealedTimer || 0, 1.2);
    }
  };

  /* -------------------------------- FX tick -------------------------------- */
  G.updateFx = function (dt) {
    // particles
    for (let i = G.particles.length - 1; i >= 0; i--) {
      const p = G.particles[i];
      p.life -= dt;
      if (p.life <= 0) { G.particles.splice(i, 1); continue; }
      if (p.gravity) p.vy += p.gravity * dt;
      if (p.drag) { const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy *= f; }
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    // fx
    for (let i = G.fx.length - 1; i >= 0; i--) {
      const f = G.fx[i];
      if (f.kind === 'delayedBlast') {
        if (f.delay > 0) { f.delay -= dt; continue; }
        G.explode(f.x, f.y, f.r, f.color, f.scale || 1);
        G.fx.splice(i, 1); continue;
      }
      f.life -= dt;
      if (f.life <= 0) G.fx.splice(i, 1);
    }
    // floating texts
    for (let i = G.texts.length - 1; i >= 0; i--) {
      const t = G.texts[i];
      t.life -= dt; t.y += t.vy * dt; t.vy *= Math.exp(-2.4 * dt);
      if (t.life <= 0) G.texts.splice(i, 1);
    }
    // crates bob & flash
    for (const c of G.crates) {
      c.flash = Math.max(0, (c.flash || 0) - dt);
      c.bob += dt;
    }
  };

  /* ------------------------------- Collisions ------------------------------- */
  G.resolveCollisions = function () {
    const units = G.units;
    const n = units.length;
    // unit vs unit soft separation
    for (let i = 0; i < n; i++) {
      const a = units[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < n; j++) {
        const b = units[j];
        if (!b.alive) continue;
        if (a.flying !== b.flying) continue;
        // stealthed phantoms do not push allies around as hard
        const dx = b.x - a.x, dy = b.y - a.y;
        const minD = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minD * minD || d2 < 0.0001) continue;
        const d = Math.sqrt(d2);
        const overlap = (minD - d);
        const nx = dx / d, ny = dy / d;
        let wa = 0.5, wb = 0.5;
        if (a.isCommander) { wa = 0.08; wb = 0.92; }
        else if (b.isCommander) { wa = 0.92; wb = 0.08; }
        const push = overlap * Math.min(0.85, 0.55 + 0.9 * (1 - Math.min(1, overlap / minD)));
        a.x -= nx * push * wa; a.y -= ny * push * wa;
        b.x += nx * push * wb; b.y += ny * push * wb;
      }
    }
    // obstacles, bounds, structures & crates
    for (let i = 0; i < n; i++) {
      const u = units[i];
      if (!u.alive) continue;
      if (u.flying) {
        u.x = clamp(u.x, 30, W.w - 30); u.y = clamp(u.y, 30, W.h - 30);
        continue;
      }
      W.blockObstacleCircle(u);
      // structures
      for (let k = 0; k < G.structures.length; k++) {
        const st = G.structures[k];
        if (!st.alive) continue;
        const dx = u.x - st.x, dy = u.y - st.y;
        const minD = st.r * 0.86 + u.r;
        // slightly elliptical footprint so units can walk in front of structures
        const ey = dy * 1.18;
        const d2 = dx * dx + ey * ey;
        if (d2 < minD * minD) {
          const d = Math.sqrt(d2) || 0.001;
          const ox = dx / d, oy = (ey / d) / 1.18;
          const push = minD - d;
          // don't allow pushing outside map
          u.x += ox * push; u.y += oy * push;
        }
      }
      // crates
      for (let k = 0; k < G.crates.length; k++) {
        const c = G.crates[k];
        if (!c.alive) continue;
        const dx = u.x - c.x, dy = u.y - c.y;
        const minD = c.r + u.r;
        const d2 = dx * dx + dy * dy;
        if (d2 < minD * minD && d2 > 0.0001) {
          const d = Math.sqrt(d2);
          u.x += dx / d * (minD - d); u.y += dy / d * (minD - d);
        }
      }
      u.x = clamp(u.x, 26, W.w - 26); u.y = clamp(u.y, 26, W.h - 26);
    }
    // keep stealth revealed timer tidy & phantoms not inside obstacles
  };
})(typeof window !== 'undefined' ? window : globalThis);
