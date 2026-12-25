/* =========================================================================
   TOOTH & IRON — World renderer (1280x720 pixel-art view)
   ========================================================================= */
(function (global) {
  'use strict';
  const TI = global.TI, G = TI.Game, W = TI.World, S = global.Sprites;
  const VW = 1280, VH = 720;
  let canvas, ctx, terrain = null;
  let camX = 0, camY = 0, shakeX = 0, shakeY = 0;
  let sceneT = 0;
  const R = TI.Render = {};

  /* ------------------------------ small utils ------------------------------ */
  function hexA(hex, a) {
    if (hex[0] !== '#') return hex;
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  const SX = (wx) => wx - camX;
  const SY = (wy) => wy - camY;
  function ellipse(cx, cy, rx, ry, fill) {
    ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
  }
  function ringEllipse(cx, cy, rx, ry, stroke, width) {
    ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
    ctx.strokeStyle = stroke; ctx.lineWidth = width || 2; ctx.stroke();
  }

  R.init = function (cv) {
    canvas = cv;
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    if (!terrain) terrain = W.buildTerrain();
  };
  R.getTerrain = function () { if (!terrain) terrain = W.buildTerrain(); return terrain; };
  R.screenToWorld = function (sx, sy) {
    const cam = G.camera;
    return { x: sx + cam.x, y: sy + cam.y };
  };

  /* ------------------------------ terrain blit ------------------------------ */
  function blitTerrain(cx, cy) {
    const x0 = Math.max(0, cx), y0 = Math.max(0, cy);
    const x1 = Math.min(W.w, cx + VW), y1 = Math.min(W.h, cy + VH);
    if (x1 <= x0 || y1 <= y0) return;
    ctx.drawImage(terrain, x0 / 2, y0 / 2, (x1 - x0) / 2, (y1 - y0) / 2, x0 - cx, y0 - cy, x1 - x0, y1 - y0);
  }

  /* ------------------------------ sprite blit ------------------------------ */
  function blitSprite(s, sx, sy, flip, alpha, scale) {
    scale = scale || 1;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (alpha !== undefined && alpha !== null) ctx.globalAlpha = alpha;
    sx = Math.round(sx); sy = Math.round(sy);
    if (flip) {
      ctx.translate(sx, 0); ctx.scale(-1, 1);
      ctx.drawImage(s.canvas, -s.anchorX * scale, sy - s.anchorY * scale, s.cw * scale, s.ch * scale);
    } else {
      ctx.drawImage(s.canvas, sx - s.anchorX * scale, sy - s.anchorY * scale, s.cw * scale, s.ch * scale);
    }
    ctx.restore();
  }
  function blitFlash(s, sx, sy, flip, flash) {
    if (flash <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    blitSprite(s, sx, sy, flip, Math.min(0.85, flash * 6.5));
    ctx.restore();
  }

  /* ============================== MAIN MATCH DRAW ============================== */
  R.drawMatch = function (dt) {
    if (!ctx) return;
    sceneT += dt;
    const cam = G.camera;
    camX = Math.round((cam.x + (cam.shakeX || 0)) / 2) * 2;
    camY = Math.round((cam.y + (cam.shakeY || 0)) / 2) * 2;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#2b211b';
    ctx.fillRect(0, 0, VW, VH);
    blitTerrain(camX, camY);

    // ambient obstacle timers (heap smoke)
    updateAmbient(dt);

    drawGroundLayer();
    drawPlacementRings();

    // collect drawables for y-sorting
    const list = [];
    for (const o of W.obstacles) {
      const fy = o.y + 2 * (o.gh - o.cgy);
      if (o.x - camX < -160 || o.x - camX > VW + 160 || fy - camY < -200 || fy - camY > VH + 200) continue;
      list.push({ sortY: fy, kind: 'obs', o });
    }
    for (const st of G.structures) {
      if (!st.alive) continue;
      const fy = st.y + G.structInfo(st).h;
      if (st.x - camX < -180 || st.x - camX > VW + 180 || fy - camY < -220 || fy - camY > VH + 160) continue;
      list.push({ sortY: fy, kind: 'struct', st });
    }
    for (const c of G.crates) {
      if (!c.alive) continue;
      const fy = c.y + 12;
      if (c.x - camX < -60 || c.x - camX > VW + 60) continue;
      list.push({ sortY: fy, kind: 'crate', c });
    }
    for (const u of G.units) {
      if (!u.alive) continue;
      const fy = u.y + 2 + (u.flying ? 0 : 0);
      if (u.x - camX < -80 || u.x - camX > VW + 80 || fy - camY < -100 || fy - camY > VH + 90) continue;
      list.push({ sortY: fy, kind: 'unit', u });
    }
    list.sort((a, b) => a.sortY - b.sortY);
    for (const it of list) {
      if (it.kind === 'obs') drawObstacle(it.o);
      else if (it.kind === 'struct') drawStructure(it.st);
      else if (it.kind === 'crate') drawCrate(it.c);
      else drawUnit(it.u);
    }

    drawPlacementGhost();
    drawTopFx();
    drawTexts();
    drawVignette();
  };

  /* ============================== GROUND LAYER ============================== */
  function updateAmbient(dt) {
    for (const o of W.obstacles) {
      if (o.type !== 'heap') continue;
      o._smokeT = (o._smokeT === undefined ? Math.random() * 0.4 : o._smokeT) - dt;
      if (o._smokeT <= 0) {
        o._smokeT = 0.34 + Math.random() * 0.3;
        const gy = o.gh - o.cgy;
        const wx = o.x + (49 - o.gw / 2) * 2, wy = o.y + 2 * (18 - o.cgy);
        // feed into the particle system (world positions)
        const life = 1.0 + Math.random() * 0.8;
        G.particles.push({ x: wx + (Math.random() - 0.5) * 6, y: wy, vx: 8 + Math.random() * 8, vy: -16 - Math.random() * 10, life, maxLife: life, size: 4 + Math.random() * 3, color: 'rgba(92,78,68,0.42)', drag: 0.25, shape: 'smoke', grow: 2.4 });
        if (Math.random() < 0.35) {
          const life2 = 0.5 + Math.random() * 0.4;
          G.particles.push({ x: wx + (Math.random() - 0.5) * 8, y: wy + 20, vx: (Math.random() - 0.5) * 10, vy: -22 - Math.random() * 14, life: life2, maxLife: life2, size: 2, color: '#ffb347', shape: 'spark', glow: true, drag: 0.4 });
        }
      }
    }
  }

  function drawGroundLayer() {
    // scorch marks & ground rings from fx
    for (const f of G.fx) {
      if (f.kind === 'scorch') {
        const a = clamp(f.life / f.maxLife, 0, 1);
        ctx.save();
        const g = ctx.createRadialGradient(SX(f.x), SY(f.y), 0, SX(f.x), SY(f.y), f.r);
        g.addColorStop(0, `rgba(28,20,16,${0.42 * a})`);
        g.addColorStop(0.7, `rgba(34,24,18,${0.24 * a})`);
        g.addColorStop(1, 'rgba(34,24,18,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(SX(f.x), SY(f.y), f.r, f.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    // persistent auras
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const t of [0, 1]) {
      const team = G.teams[t];
      if (!team) continue;
      const cmd = team.commander;
      if (cmd && cmd.alive) {
        const sx = SX(cmd.x), sy = SY(cmd.y + 4);
        const pulse = 0.5 + 0.5 * Math.sin(sceneT * 2.4 + t);
        const col = t === 0 ? '#ffb347' : '#7ef2ff';
        if (cmd.surgeTimer > 0) {
          const k = cmd.surgeTimer / TI.COMMANDER.surgeDuration;
          ctx.globalAlpha = 0.35 + 0.3 * Math.sin(sceneT * 14);
          ringEllipse(sx, sy, TI.COMMANDER.surgeRadius, TI.COMMANDER.surgeRadius * 0.46, col, 4);
          ctx.globalAlpha = 0.28;
          ringEllipse(sx, sy, TI.COMMANDER.surgeRadius * 0.66, TI.COMMANDER.surgeRadius * 0.3, '#fff2c8', 2);
        } else if (G.isPlayerControlled(t)) {
          ctx.globalAlpha = 0.10 + 0.05 * pulse;
          ringEllipse(sx, sy, TI.COMMANDER.auraRadius, TI.COMMANDER.auraRadius * 0.46, col, 2);
        }
      }
      // depot auras
      for (const st of G.structures) {
        if (!st.alive || st.team !== t || st.type !== 'depot' || !st.constructed) continue;
        const r = TI.BUILDINGS.depot.healRadius;
        ctx.globalAlpha = 0.085 + 0.035 * Math.sin(sceneT * 2 + st.id);
        ringEllipse(SX(st.x), SY(st.y), r, r * 0.46, '#9df2a8', 2);
        ctx.globalAlpha = 0.05;
        ellipse(SX(st.x), SY(st.y), r * 0.95, r * 0.43, '#4fae6d');
      }
    }
    // rings from fx
    for (const f of G.fx) {
      if (f.kind !== 'ring') continue;
      const k = 1 - clamp(f.life / f.maxLife, 0, 1);
      const r = lerp(f.r0, f.r1, 1 - Math.pow(1 - k, 2.2));
      const sx = SX(f.x), sy = SY(f.y);
      ctx.globalAlpha = (f.soft ? 0.5 : 0.9) * (1 - k);
      ringEllipse(sx, sy, r, r * 0.46, f.color, f.width);
      if (!f.soft && f.width >= 3) {
        ctx.globalAlpha = 0.4 * (1 - k);
        ringEllipse(sx, sy, r * 0.86, r * 0.86 * 0.46, '#fff2c8', 1.5);
      }
    }
    ctx.restore();

    // commander respawn / dead marker at core: handled in structure draw
    // enemy + player rally flags
    for (const t of [0, 1]) {
      const team = G.teams[t];
      if (!team) continue;
      if (t === 1) continue; // only the player's rally flag is displayed
      drawRallyFlag(t, team);
    }
    // pings
    if (G.ping) drawPing(G.ping);
  }

  function drawRallyFlag(t, team) {
    const x = SX(team.rally.x), y = SY(team.rally.y);
    if (x < -60 || x > VW + 60 || y < -60 || y > VH + 60) return;
    const col = t === 0 ? '#ffb347' : '#7ef2ff';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.5 + 0.5 * Math.sin(sceneT * 3);
    ctx.globalAlpha = 0.22 + 0.12 * pulse;
    ringEllipse(x, y, 22 + pulse * 3, 10 + pulse * 1.5, col, 2);
    ctx.globalAlpha = 0.14;
    ellipse(x, y, 16, 7, col);
    ctx.restore();
    // pole
    const poleH = 30;
    ctx.fillStyle = '#241b18';
    ctx.fillRect(Math.round(x) - 2, Math.round(y) - poleH - 1, 4, poleH + 2);
    ctx.fillStyle = '#c3aa82';
    ctx.fillRect(Math.round(x) - 1, Math.round(y) - poleH, 2, poleH);
    ctx.fillStyle = '#fff6df'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - poleH, 1, 7);
    // banner (waving)
    const fw = 20, fh = 12;
    for (let i = 0; i < fw; i++) {
      const wave = Math.round(Math.sin(sceneT * 6 - i * 0.45) * 2.2 * (i / fw));
      const hh = fh - Math.round(i / fw * 5);
      ctx.fillStyle = '#241b18';
      ctx.fillRect(Math.round(x) + 1 + i, Math.round(y) - poleH - 1 - wave, 1, hh + 2);
    }
    for (let i = 0; i < fw; i++) {
      const wave = Math.round(Math.sin(sceneT * 6 - i * 0.45) * 2.2 * (i / fw));
      const hh = fh - Math.round(i / fw * 5);
      for (let j = 0; j < hh; j++) {
        let c = (t === 0 ? '#e3813c' : '#3d7b81');
        if (j === 0) c = (t === 0 ? '#f0a35c' : '#63aeb4');
        else if (j >= hh - 2) c = (t === 0 ? '#b8542b' : '#28545c');
        if (i > 5 && i < 13 && j > 1 && j < 6) c = (t === 0 ? '#c93a26' : '#2e7f8d');
        if (i > 7 && i < 11 && j > 2 && j < 5) c = '#ffd27a';
        ctx.fillStyle = c;
        ctx.fillRect(Math.round(x) + 1 + i, Math.round(y) - poleH - 1 - wave + 1 + j, 1, 1);
      }
    }
    // base sparkle
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.7; ctx.fillStyle = col;
    ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
    ctx.restore();
  }

  function drawPing(p) {
    const k = 1 - clamp(p.timer / p.maxTimer, 0, 1);
    const x = SX(p.x), y = SY(p.y + 12);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (p.kind === 'rally') {
      ctx.globalAlpha = (1 - k) * 0.9;
      const r = 12 + k * 46;
      ringEllipse(x, y, r, r * 0.46, p.color, 3);
      ctx.globalAlpha = (1 - k) * 0.5;
      ringEllipse(x, y, r * 0.55, r * 0.55 * 0.46, '#fff2c8', 2);
      // tiny flag
      ctx.globalAlpha = 1 - k * 0.6;
      ctx.fillStyle = '#fff2c8';
      ctx.fillRect(Math.round(x) - 1, Math.round(y) - 26, 2, 20);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(x) + 1, Math.round(y) - 26, 11, 7);
    } else {
      // focus reticle: four brackets closing in
      const r = 34 - k * 12;
      ctx.globalAlpha = Math.min(1, (1 - k) * 1.6);
      ctx.strokeStyle = p.color; ctx.lineWidth = 3; ctx.globalCompositeOperation = 'source-over';
      const bx = x, by = SY(p.y);
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (const [cx, cy] of corners) {
        ctx.beginPath();
        ctx.moveTo(bx + cx * r, by + cy * (r * 0.8) - cy * 7);
        ctx.lineTo(bx + cx * r, by + cy * (r * 0.8));
        ctx.lineTo(bx + cx * (r - 8), by + cy * (r * 0.8));
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (1 - k) * 0.6;
      ringEllipse(x, SY(p.y + 14), 14 + k * 30, (14 + k * 30) * 0.46, p.color, 2);
    }
    ctx.restore();
  }

  /* ============================== OBSTACLES ============================== */
  function drawObstacle(o) {
    const s = S.get(o.sprite, 2, 2);
    const fy = o.y + 2 * (o.gh - o.cgy);
    const sx = SX(o.x), sy = SY(fy);
    // soft contact shadow
    ctx.save();
    ellipse(sx, SY(o.y) + 8, o.r * 1.02, o.r * 0.38, 'rgba(24,17,13,0.34)');
    ctx.restore();
    blitSprite(s, sx, sy, false, 1, 1);
    if (o.type === 'pool') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const cx = SX(o.x), cy = SY(o.y);
      // shimmering glints & bubbles
      for (let i = 0; i < 6; i++) {
        const ph = sceneT * (0.35 + i * 0.06) + i * 1.7 + o.id;
        const gx = cx + Math.sin(ph) * (s.w * 0.9);
        const gy = cy + Math.cos(ph * 0.7 + i) * 10 + (i - 2.5) * 2;
        const a = (0.25 + 0.35 * Math.abs(Math.sin(ph * 2.3))) * (1 - Math.abs(gx - cx) / (s.w * 1.4));
        ctx.globalAlpha = Math.max(0, a);
        ctx.fillStyle = i % 2 ? '#bff4ff' : '#7ef2ff';
        const sz = i % 3 === 0 ? 3 : 2;
        ctx.fillRect(Math.round(gx), Math.round(gy), sz, 2);
      }
      // rising bubbles
      for (let i = 0; i < 4; i++) {
        const period = 2.2 + i * 0.7;
        const k = ((sceneT + i * 0.83 + o.id * 0.31) % period) / period;
        const bx = cx + Math.sin(i * 2.1 + o.id) * 26 + Math.sin(k * 9 + i) * 3;
        const by = cy + 8 - k * 16;
        ctx.globalAlpha = (1 - k) * 0.6;
        ctx.strokeStyle = '#bff4ff'; ctx.lineWidth = 1.5;
        ctx.strokeRect(Math.round(bx), Math.round(by), 3 + (i % 2), 3 + (i % 2));
      }
      ctx.restore();
    }
  }

  /* ============================== CRATES ============================== */
  function drawCrate(c) {
    const s = S.get('crate', 0, 2);
    const sx = SX(c.x), sy = SY(c.y + 12);
    const bobY = Math.round(Math.sin(c.bob * 2) * 1);
    // shadow
    ellipse(sx, SY(c.y) + 7, 15, 5, 'rgba(24,17,13,0.35)');
    // ground glow to signal loot
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const p = 0.5 + 0.5 * Math.sin(sceneT * 2.6 + c.id);
    ctx.globalAlpha = 0.13 + 0.08 * p;
    ellipse(sx, SY(c.y) + 5, 24, 10, '#ffd27a');
    // rising motes
    for (let i = 0; i < 3; i++) {
      const k = ((sceneT * 0.5 + i * 0.37 + c.id * 0.21) % 1);
      ctx.globalAlpha = (1 - k) * 0.75;
      ctx.fillStyle = i % 2 ? '#ffe6a8' : '#ffd27a';
      const px = sx + Math.sin(k * 6 + i * 2.2 + c.id) * 12;
      const py = sy - 16 - k * 26;
      ctx.fillRect(Math.round(px), Math.round(py), 2, 2);
    }
    ctx.restore();
    blitSprite(s, sx, sy + bobY, false, 1, 1);
    blitFlash(s, sx, sy + bobY, false, c.flash || 0);
    // scrap tag
    if (c.hp < c.maxHp) {
      drawBar(sx, sy - 36, 24, 3, c.hp / c.maxHp, '#ffd27a');
    }
  }

  /* ============================== STRUCTURES ============================== */
  function drawBar(x, y, w, h, frac, color, bg) {
    x = Math.round(x - w / 2); y = Math.round(y);
    ctx.fillStyle = '#1b1311';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = bg || '#3a2c25';
    ctx.fillRect(x, y, w, h);
    const fw = Math.max(0, Math.round(w * clamp(frac, 0, 1)));
    if (fw > 0) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, fw, h);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(x, y, fw, 1);
    }
    // ticks at quarters
    ctx.fillStyle = 'rgba(20,14,12,0.55)';
    for (let i = 1; i < 4; i++) ctx.fillRect(x + Math.round(w * i / 4), y, 1, h);
  }
  R.drawBar = drawBar;

  function drawStructure(st) {
    const info = G.structInfo(st);
    const s = S.get(st.isCore ? 'core' : st.type, st.team, 2);
    const foot = G.structFoot(st);
    const sx = SX(st.x), sy = SY(foot.y);
    const col = st.team === 0 ? '#ffb347' : '#7ef2ff';
    // shadow
    ellipse(sx, SY(st.y) + st.r * 0.30, st.r * 1.06, st.r * 0.40, 'rgba(24,17,13,0.38)');
    // under construction ground ring
    if (!st.constructed) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55;
      ringEllipse(sx, SY(st.y) + 4, st.r + 8, (st.r + 8) * 0.46, col, 2);
      ctx.restore();
    }
    const alpha = st.constructed ? 1 : 0.62;
    blitSprite(s, sx, sy, false, alpha, 1);
    if (!st.constructed) {
      // hologram scan shimmer
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.25 + 0.12 * Math.sin(sceneT * 10 + st.id);
      ctx.fillStyle = col;
      const w = info.w * 2 * 0.8;
      const topY = sy - info.h * 2;
      const scanY = topY + ((sceneT * 46 + st.id * 13) % (info.h * 2));
      ctx.fillRect(sx - w / 2, scanY, w, 2);
      ctx.restore();
    }
    if (st.constructed) blitFlash(s, sx, sy, false, st.flash || 0);

    // type specific glow bits
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (st.isCore) {
      const cp = G.structPoint(st, info.meta.core[0], info.meta.core[1]);
      const cx = SX(cp.x), cy = SY(cp.y);
      const pulse = 0.5 + 0.5 * Math.sin(st.sceneT * 2.6);
      const hurt = st.hp / st.maxHp < 0.45 ? 0.65 + 0.35 * Math.sin(st.sceneT * 19) : 1;
      const rad = 30 + pulse * 6;
      const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      gr.addColorStop(0, hexA(col, 0.42 * hurt));
      gr.addColorStop(0.5, hexA(col, 0.16 * hurt));
      gr.addColorStop(1, hexA(col, 0));
      ctx.fillStyle = gr; ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      // beacon blink
      const bp = G.structPoint(st, info.meta.beacon[0], info.meta.beacon[1]);
      const blink = (st.sceneT * 1.1) % 1;
      if (blink < 0.35) {
        ctx.globalAlpha = 0.8 * (1 - blink / 0.35);
        ctx.fillStyle = '#fff2c8';
        ellipse(SX(bp.x), SY(bp.y), 6, 6, '#fff2c8');
        ellipse(SX(bp.x), SY(bp.y), 12, 12, hexA(col, 0.35));
      }
    } else if (st.type === 'furnace') {
      const fp = StructPointMeta(st, info.meta.fire[0], info.meta.fire[1]);
      const fx = SX(fp.x), fy = SY(fp.y);
      const fl = 0.5 + 0.5 * Math.sin(st.sceneT * 11 + Math.sin(st.sceneT * 17));
      const rad = 16 + fl * 5;
      const gr = ctx.createRadialGradient(fx, fy, 0, fx, fy, rad);
      gr.addColorStop(0, `rgba(255,210,122,${0.5 + fl * 0.25})`);
      gr.addColorStop(0.5, `rgba(255,140,50,${0.28})`);
      gr.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = gr; ctx.fillRect(fx - rad, fy - rad, rad * 2, rad * 2);
    } else if (st.type === 'turret') {
      const cp = StructPointMeta(st, info.meta.coil[0], info.meta.coil[1]);
      const cx = SX(cp.x), cy = SY(cp.y);
      const fl = 0.5 + 0.5 * Math.sin(st.sceneT * 6 + st.id);
      const rad = 9 + fl * 3 + (st.attackAnim > 0 ? 8 : 0);
      const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      gr.addColorStop(0, hexA(col, 0.55)); gr.addColorStop(1, hexA(col, 0));
      ctx.fillStyle = gr; ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      // idle orbiting sparks
      for (let i = 0; i < 2; i++) {
        const a = st.sceneT * 3.4 + i * Math.PI + st.id;
        ctx.globalAlpha = 0.75;
        ctx.fillStyle = '#fff2c8';
        ctx.fillRect(Math.round(cx + Math.cos(a) * 7), Math.round(cy + Math.sin(a) * 5 - 1), 2, 2);
      }
    } else if (st.type === 'depot') {
      const hp = StructPointMeta(st, info.meta.heal[0], info.meta.heal[1]);
      const hx = SX(hp.x), hy = SY(hp.y) - 2 + Math.round(Math.sin(st.sceneT * 2.4 + st.id) * 1.5);
      const fl = 0.5 + 0.5 * Math.sin(st.sceneT * 3);
      const rad = 16 + fl * 4;
      const gr = ctx.createRadialGradient(hx, hy, 0, hx, hy, rad);
      gr.addColorStop(0, 'rgba(157,242,168,0.40)'); gr.addColorStop(1, 'rgba(157,242,168,0)');
      ctx.fillStyle = gr; ctx.fillRect(hx - rad, hy - rad, rad * 2, rad * 2);
      // floating heal cross
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#9df2a8';
      ctx.fillRect(hx - 1, hy - 6, 2, 10); ctx.fillRect(hx - 4, hy - 3, 8, 2);
      ctx.fillStyle = '#f0fff0'; ctx.fillRect(hx - 1, hy - 5, 1, 3);
    }
    ctx.restore();

    // deconstruction smoke when badly damaged
    if (st.constructed && st.hp < st.maxHp * 0.35 && Math.random() < 0.15) {
      G.smoke(st.x + (Math.random() - 0.5) * st.r, st.y - st.r * 0.3, 1, 5, 'rgba(56,44,40,0.55)', -26);
    }

    // label / bars
    const topY = sy - info.h * 2 - 8;
    if (st.isCore) {
      // core HP bar + name tag
      const w = 86;
      drawBar(sx, topY - 2, w, 5, st.hp / st.maxHp, col);
      ctx.font = 'bold 11px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(20,14,12,0.8)';
      ctx.fillText(st.team === 0 ? 'EMBER CORE' : 'CHROME CORE', sx + 1, topY - 9);
      ctx.fillStyle = st.team === 0 ? '#ffe0a8' : '#bff4ff';
      ctx.fillText(st.team === 0 ? 'EMBER CORE' : 'CHROME CORE', sx, topY - 10);
      ctx.textAlign = 'left';
      // respawn timer for commander
      const team = G.teams[st.team];
      if (team.respawnTimer > 0) {
        const txt = 'FLAG-BEARER ' + Math.ceil(team.respawnTimer) + 's';
        ctx.font = 'bold 11px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(20,14,12,0.8)'; ctx.fillText(txt, sx + 1, topY - 25);
        ctx.fillStyle = '#ffd27a'; ctx.fillText(txt, sx, topY - 26);
        ctx.textAlign = 'left';
      }
    } else if (!st.constructed) {
      const b = TI.BUILDINGS[st.type];
      drawBar(sx, topY - 4, 40, 4, st.buildTimer / st.buildTotal, '#ffd27a');
      ctx.font = 'bold 10px "Silkscreen", monospace'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(20,14,12,0.85)'; ctx.fillText('BUILDING ' + Math.ceil(st.buildTotal - st.buildTimer) + 's', sx + 1, topY - 10);
      ctx.fillStyle = '#ffe6a8'; ctx.fillText('BUILDING ' + Math.ceil(st.buildTotal - st.buildTimer) + 's', sx, topY - 11);
      ctx.textAlign = 'left';
    } else if (st.hp < st.maxHp - 0.5) {
      drawBar(sx, topY, 38, 4, st.hp / st.maxHp, col);
    }
  }
  function StructPointMeta(st, gx, gy) {
    const info = G.structInfo(st);
    return { x: st.x + (gx - info.w / 2) * 2, y: st.y + (gy - info.h / 2) * 2 };
  }

  /* ============================== UNITS ============================== */
  function drawUnit(u) {
    const s = S.get(u.sprite, u.team, 2);
    const sx = Math.round(SX(u.x)), sy = Math.round(SY(u.y));
    const flip = u.facing < 0;
    const D = u.def;
    const teamCol = u.team === 0 ? '#ffb347' : '#7ef2ff';
    const stealth = !u.isCommander && D.cloak && u.revealedTimer <= 0;
    // spawn teleport beam: units fade in for their first 0.4s
    let alpha = 1;
    if (u.spawnT > 0) {
      const k = 1 - u.spawnT / 0.4;
      alpha = 0.35 + 0.65 * k;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (1 - k) * 0.6 + 0.2;
      const grad = ctx.createLinearGradient(sx, sy - 70, sx, sy + 4);
      grad.addColorStop(0, hexA(teamCol, 0)); grad.addColorStop(0.6, hexA(teamCol, 0.55)); grad.addColorStop(1, hexA(teamCol, 0.1));
      ctx.fillStyle = grad;
      ctx.fillRect(sx - u.r - 4, sy - 76, (u.r + 4) * 2, 82);
      ctx.restore();
    }
    // shadow
    if (u.flying) {
      const hover = 18 + Math.sin(sceneT * 3 + u.bob) * 3;
      ellipse(sx, sy + 9, u.r * 0.95, u.r * 0.34, 'rgba(24,17,13,0.24)');
      drawUnitSprite(u, s, sx, sy, flip, alpha, hover, stealth, teamCol);
    } else {
      ellipse(sx, sy + 1, u.r * 1.06 + 1, u.r * 0.40 + 1, stealth ? 'rgba(24,17,13,0.16)' : 'rgba(24,17,13,0.34)');
      drawUnitSprite(u, s, sx, sy, flip, alpha, 0, stealth, teamCol);
    }
  }

  function drawUnitSprite(u, s, sx, sy, flip, alpha, hover, stealth, teamCol) {
    const D = u.def;
    // commander hero marker
    if (u.isCommander) {
      const p = 0.5 + 0.5 * Math.sin(sceneT * 4);
      const my = sy - s.h * 2 - 20 - Math.round(p * 3);
      ctx.save();
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = '#1b1311';
      for (let i = 0; i < 5; i++) { ctx.fillRect(sx - 5 + i, my + i, 11 - i * 2, 2); }
      ctx.fillStyle = u.team === 0 ? '#ffd27a' : '#8ff0ff';
      for (let i = 0; i < 4; i++) { ctx.fillRect(sx - 4 + i, my + i, 9 - i * 2, 1); }
      ctx.restore();
    }
    const bob = u.moving ? Math.round(Math.sin(u.legT * 1.9 + u.bob) * 1.2) : 0;
    // toggle walking flip bones
    const flipEff = flip;
    const feetY = sy + 2 - (hover ? Math.round(hover + Math.sin(sceneT * 2.7 + u.bob) * 2.5) : Math.abs(bob));
    // surge aura glow under sprite
    if (u.surgeTimer > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.30 + 0.18 * Math.sin(sceneT * 13 + u.id);
      const rad = u.r + 16;
      const gr = ctx.createRadialGradient(sx, feetY - 16, 0, sx, feetY - 16, rad);
      gr.addColorStop(0, hexA(teamCol, 0.5)); gr.addColorStop(1, hexA(teamCol, 0));
      ctx.fillStyle = gr; ctx.fillRect(sx - rad, feetY - 16 - rad, rad * 2, rad * 2);
      ctx.restore();
    }
    ctx.save();
    if (stealth) {
      ctx.globalCompositeOperation = 'source-over';
      const wob = 0.24 + 0.08 * Math.sin(sceneT * 5 + u.id);
      blitSprite(s, sx, feetY, flipEff, wob, 1);
      // cloak shimmer outline
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.22 + 0.1 * Math.sin(sceneT * 7 + u.id);
      blitSprite(s, sx + 1, feetY, flipEff, 1, 1);
    } else {
      blitSprite(s, sx, feetY, flipEff, alpha, 1);
      if (u.flash > 0) blitFlash(s, sx, feetY, flipEff, u.flash);
    }
    ctx.restore();

    // Rotor blades
    if (u.type === 'rotor') {
      const meta = s.meta;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const [gx, gy] of meta.rotors) {
        const offX = (gx - s.w / 2) * 2, offY = (gy - s.h) * 2;
        const bx = sx + (flipEff ? -offX : offX) + (flipEff ? -2 : 2);
        const by = feetY + offY + 1;
        const spin = sceneT * 26 + u.id + gx;
        const rr = meta.rotorR * 2;
        ctx.save();
        ctx.translate(Math.round(bx), Math.round(by));
        ctx.rotate(spin);
        ctx.globalAlpha = 0.42;
        ctx.fillStyle = '#fff6df';
        ctx.fillRect(-rr, -1, rr * 2, 3);
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = u.team === 0 ? '#ffd27a' : '#bff4ff';
        ctx.fillRect(-rr, 0, rr * 2, 1);
        ctx.rotate(Math.PI / 2);
        ctx.globalAlpha = 0.3; ctx.fillStyle = '#fff6df';
        ctx.fillRect(-rr, -1, rr * 2, 2);
        ctx.restore();
      }
      ctx.restore();
    }

    // weapons status glints
    if (u.surgeTimer > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = '#fff2c8';
      const yy = feetY - s.h * 2 - 4 + Math.round(Math.sin(sceneT * 12 + u.id) * 2);
      ctx.fillRect(sx - 1, yy - 4, 2, 4); ctx.fillRect(sx - 1, yy - 4, 2, 4);
      ctx.fillRect(sx - 4, yy - 2, 8, 2);
      ctx.restore();
    }

    // health bar
    if (!stealth && u.hp < u.maxHp - 0.5) {
      const w = u.isCommander ? 30 : clamp(Math.round(u.maxHp / 8), 12, 30);
      const barY = feetY - s.h * 2 - (u.isCommander ? 31 : 9);
      const frac = u.hp / u.maxHp;
      const col = frac < 0.3 ? '#ff6b4a' : (u.team === 0 ? '#ffc35c' : '#7ef2ff');
      drawBar(sx, barY, w, u.isCommander ? 4 : 3, frac, col, u.team === 0 ? '#5a2c1c' : '#1c3d44');
    }
    // heal priority pip
    if (u.healFxT > 0) {
      // (reserved for future use)
    }
  }

  /* ============================== TOP FX ============================== */
  function drawTopFx() {
    // beams, slashes, blasts
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of G.fx) {
      if (f.kind === 'beam') {
        const k = 1 - clamp(f.life / f.maxLife, 0, 1);
        const x0 = SX(f.x0), y0 = SY(f.y0), x1 = SX(f.x1), y1 = SY(f.y1);
        const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        const segs = Math.max(3, Math.min(8, Math.floor(len / 22)));
        const seed = Math.abs(f.x0 * 0.13 + f.y0 * 0.71 + f.x1 * 0.37);
        ctx.globalAlpha = Math.min(1, (1 - k) * 1.5);
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        const path = () => {
          ctx.beginPath(); ctx.moveTo(x0, y0);
          for (let i = 1; i < segs; i++) {
            const t = i / segs, env = Math.sin(t * Math.PI);
            const j = (hash(seed + i * 3.7) - 0.5) * 2 * env * Math.min(18, len * 0.16);
            ctx.lineTo(x0 + dx * t + nx * j, y0 + dy * t + ny * j);
          }
          ctx.lineTo(x1, y1);
        };
        ctx.strokeStyle = f.color; ctx.lineWidth = f.width + 4; ctx.globalAlpha *= 0.42; path(); ctx.stroke();
        ctx.globalAlpha = Math.min(1, (1 - k) * 1.7);
        ctx.strokeStyle = f.color; ctx.lineWidth = f.width; path(); ctx.stroke();
        ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = Math.max(1, f.width - 1.5); path(); ctx.stroke();
      } else if (f.kind === 'slash') {
        const k = 1 - clamp(f.life / f.maxLife, 0, 1);
        const sx = SX(f.x), sy = SY(f.y);
        const sweep = k * 1.5;
        const a0 = f.angle - 1.05 + sweep * 0.8, a1 = f.angle + 1.05;
        ctx.globalAlpha = (1 - k) * 0.95;
        ctx.lineCap = 'round';
        ctx.strokeStyle = f.color; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(sx, sy, f.range, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(sx, sy, f.range, Math.min(a0, a1) + 0.25, Math.max(a0, a1)); ctx.stroke();
      } else if (f.kind === 'blast') {
        const k = 1 - clamp(f.life / f.maxLife, 0, 1);
        const r = f.r * (0.35 + 0.65 * Math.sqrt(k));
        const a = 1 - k;
        const bx = SX(f.x), by = SY(f.y);
        const gr = ctx.createRadialGradient(bx, by, 0, bx, by, r);
        gr.addColorStop(0, `rgba(255,250,225,${0.95 * a})`);
        gr.addColorStop(0.3, hexA(f.color, 0.78 * a));
        gr.addColorStop(0.65, hexA(f.color, 0.3 * a));
        gr.addColorStop(1, hexA(f.color, 0));
        ctx.globalAlpha = 1;
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.55 * a;
        ringEllipse(bx, by + 3, r * 0.95, r * 0.5, '#fff0c8', 2.5);
        // flying pixel flecks
        ctx.globalAlpha = a;
        ctx.fillStyle = '#fff2c8';
        for (let i = 0; i < 6; i++) {
          const an = i * 1.047 + f.x * 0.1;
          const rr = r * (0.55 + 0.4 * k);
          ctx.fillRect(Math.round(bx + Math.cos(an) * rr), Math.round(by + Math.sin(an) * rr * 0.6), 3, 3);
        }
      }
    }
    ctx.restore();

    // projectiles
    for (const p of G.projectiles) {
      if (!p.alive) continue;
      drawProjectile(p);
    }
    // particles: smoke first, then sparks/debris
    ctx.save();
    for (const p of G.particles) {
      if (p.shape !== 'smoke') continue;
      const sx = SX(p.x), sy = SY(p.y);
      if (sx < -40 || sx > VW + 40 || sy < -40 || sy > VH + 40) continue;
      const lifeK = p.life / p.maxLife;
      ctx.globalAlpha = Math.min(1, lifeK * 1.1);
      ctx.fillStyle = p.color;
      const r = p.size * (p.grow ? 1 + (1 - lifeK) * p.grow : 1);
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of G.particles) {
      if (p.shape === 'smoke') continue;
      const sx = SX(p.x), sy = SY(p.y);
      if (sx < -40 || sx > VW + 40 || sy < -40 || sy > VH + 40) continue;
      const lifeK = p.life / p.maxLife;
      ctx.globalAlpha = Math.min(1, lifeK * 1.4);
      ctx.fillStyle = p.color;
      const sz = Math.max(1, Math.round(p.size * (p.shape === 'debris' ? 1 : (0.5 + lifeK * 0.5))));
      ctx.fillRect(Math.round(sx - sz / 2), Math.round(sy - sz / 2), sz, sz);
    }
    ctx.restore();
  }

  function drawProjectile(p) {
    const sx = SX(p.x), sy = SY(p.y);
    if (p.ptype === 'shell') {
      const prog = clamp(p.traveled / (p.totalDist || 1), 0, 1);
      const arcH = Math.sin(prog * Math.PI) * (Math.min(120, (p.totalDist || 100) * 0.24) + 18);
      // ground shadow
      ellipse(sx, sy + 8, 7 - prog * 2, 3, 'rgba(24,17,13,0.3)');
      const bx = sx, by = sy - arcH;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createRadialGradient(bx, by, 0, bx, by, 16);
      gr.addColorStop(0, hexA(p.color, 0.7)); gr.addColorStop(1, hexA(p.color, 0));
      ctx.fillStyle = gr; ctx.fillRect(bx - 16, by - 16, 32, 32);
      ctx.restore();
      ctx.fillStyle = '#1b1311'; ctx.fillRect(Math.round(bx) - 4, Math.round(by) - 4, 8, 8);
      ctx.fillStyle = '#564842'; ctx.fillRect(Math.round(bx) - 3, Math.round(by) - 3, 6, 6);
      ctx.fillStyle = p.color; ctx.fillRect(Math.round(bx) - 2, Math.round(by) - 2, 2, 2);
      ctx.fillStyle = '#fff2c8'; ctx.fillRect(Math.round(bx), Math.round(by) - 3, 2, 1);
      return;
    }
    // bolt / spark tracer
    const ang = p.angle || 0;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const len = p.ptype === 'spark' ? 14 : 12;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.strokeStyle = p.color; ctx.globalAlpha = 0.55; ctx.lineWidth = p.small ? 4 : 5;
    ctx.beginPath(); ctx.moveTo(sx - dx * len, sy - dy * len); ctx.lineTo(sx, sy); ctx.stroke();
    ctx.globalAlpha = 1; ctx.strokeStyle = p.color; ctx.lineWidth = p.small ? 2 : 3;
    ctx.beginPath(); ctx.moveTo(sx - dx * len * 0.8, sy - dy * len * 0.8); ctx.lineTo(sx, sy); ctx.stroke();
    ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(sx - dx * len * 0.45, sy - dy * len * 0.45); ctx.lineTo(sx, sy); ctx.stroke();
    const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, 10);
    gr.addColorStop(0, hexA(p.color, 0.85)); gr.addColorStop(1, hexA(p.color, 0));
    ctx.fillStyle = gr; ctx.fillRect(sx - 10, sy - 10, 20, 20);
    ctx.restore();
  }

  /* ============================== FLOATING TEXT ============================== */
  function drawTexts() {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    for (const t of G.texts) {
      const k = clamp(t.life / t.maxLife, 0, 1);
      const sx = SX(t.x), sy = SY(t.y);
      const px = Math.round(t.size + 5);
      ctx.font = `bold ${px}px "Jersey 15", "Silkscreen", monospace`;
      ctx.globalAlpha = Math.min(1, k * 2.2);
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(22,15,12,0.92)'; ctx.lineJoin = 'round';
      ctx.strokeText(t.text, sx, sy);
      ctx.fillStyle = t.color; ctx.fillText(t.text, sx, sy);
    }
    ctx.restore();
  }

  /* ============================== PLACEMENT ============================== */
  function drawPlacementRings() {
    const pl = G.placement;
    if (!pl) return;
    const team = G.teams[0];
    // build-range circles around own structures
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.setLineDash([8, 8]);
    for (const st of G.structures) {
      if (!st.alive || st.team !== 0) continue;
      ctx.globalAlpha = 0.20;
      ringEllipse(SX(st.x), SY(st.y), TI.CORE.buildRange + 14, (TI.CORE.buildRange + 14) * 0.5, '#ffd27a', 2);
    }
    ctx.setLineDash([]);
    ctx.restore();
  }
  function drawPlacementGhost() {
    const pl = G.placement;
    if (!pl) return;
    const B = TI.BUILDINGS[pl.type];
    const p = G.snapPlacement(G.mouse.wx, G.mouse.wy);
    const chk = G.canPlace(0, pl.type, p.x, p.y);
    const sx = SX(p.x), sy = SY(p.y);
    const col = chk.ok ? '#9df2a8' : '#ff6b5a';
    ctx.save();
    // footprint ring
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55;
    ringEllipse(sx, sy + 4, B.radius + 6, (B.radius + 6) * 0.48, col, 3);
    ctx.globalAlpha = 0.14;
    ellipse(sx, sy + 4, B.radius + 4, (B.radius + 4) * 0.45, col);
    // range preview
    if (pl.type === 'turret') {
      ctx.globalAlpha = 0.26;
      ringEllipse(sx, sy, B.range, B.range * 0.48, '#ffd27a', 2);
    } else if (pl.type === 'depot') {
      ctx.globalAlpha = 0.26;
      ringEllipse(sx, sy, B.healRadius, B.healRadius * 0.48, '#9df2a8', 2);
    }
    ctx.restore();
    // ghost sprite (centered at p.x,p.y)
    const s = S.get(B.sprite, 0, 2);
    const hover = 0.5 + 0.5 * Math.sin(sceneT * 5);
    ctx.save();
    ctx.globalAlpha = 0.72 + hover * 0.12;
    blitSprite(s, sx, sy + G.spriteH(B.sprite, 0), false, 1, 1);
    ctx.restore();
    if (!chk.ok) {
      // red cross
      ctx.save();
      ctx.strokeStyle = '#ff6b5a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(sx - 10, sy - 10); ctx.lineTo(sx + 10, sy + 10); ctx.moveTo(sx + 10, sy - 10); ctx.lineTo(sx - 10, sy + 10); ctx.stroke();
      ctx.restore();
    }
    // tooltip near cursor
    if (!chk.ok) {
      ctx.save();
      ctx.font = 'bold 11px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      const tw = ctx.measureText(chk.reason).width + 16;
      const tx = clamp(sx, tw / 2 + 8, VW - tw / 2 - 8), ty = clamp(sy - 60, 20, VH - 20);
      ctx.fillStyle = 'rgba(22,15,12,0.88)'; ctx.fillRect(tx - tw / 2, ty - 14, tw, 20);
      ctx.strokeStyle = 'rgba(255,107,90,0.8)'; ctx.lineWidth = 1; ctx.strokeRect(tx - tw / 2 + 0.5, ty - 13.5, tw - 1, 19);
      ctx.fillStyle = '#ffd9c8'; ctx.fillText(chk.reason, tx, ty);
      ctx.restore();
    }
  }

  function drawVignette() {
    if (!R._vig) {
      const c = document.createElement('canvas'); c.width = VW; c.height = VH;
      const g = c.getContext('2d');
      const gr = g.createRadialGradient(VW / 2, VH / 2, VH * 0.42, VW / 2, VH / 2, VH * 0.86);
      gr.addColorStop(0, 'rgba(20,14,10,0)');
      gr.addColorStop(1, 'rgba(20,14,10,0.42)');
      g.fillStyle = gr; g.fillRect(0, 0, VW, VH);
      // warm top light
      const g2 = g.createLinearGradient(0, 0, 0, 120);
      g2.addColorStop(0, 'rgba(255,214,150,0.09)'); g2.addColorStop(1, 'rgba(255,214,150,0)');
      g.fillStyle = g2; g.fillRect(0, 0, VW, 120);
      R._vig = c;
    }
    ctx.drawImage(R._vig, 0, 0);
  }

  /* ============================== MAIN MENU DIORAMA ============================== */
  R.drawBackdrop = function (t) {
    if (!ctx) return;
    sceneT = t;
    const bx = Math.round((-332 + Math.sin(t * 0.13) * 16) / 2) * 2;
    const by = Math.round((772 + Math.sin(t * 0.09) * 8) / 2) * 2;
    camX = bx; camY = by;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#2b211b'; ctx.fillRect(0, 0, VW, VH);
    blitTerrain(camX, camY);

    // ambient particles for the diorama (emitted into a private array)
    if (!R._menuParts) R._menuParts = [];
    const parts = R._menuParts;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= 1 / 60;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.x += p.vx / 60; p.y += p.vy / 60; if (p.drag) { p.vx *= 0.985; p.vy *= 0.985; }
    }
    if (!R._menuEmit || t - R._menuEmit > 0.11) {
      R._menuEmit = t;
      const emitSmoke = (wx, wy, rise, size, col) => {
        const life = 1.2 + Math.random() * 1.2;
        parts.push({ x: wx + (Math.random() - 0.5) * 8, y: wy, vx: 8 + Math.random() * 10, vy: -rise - Math.random() * 12, life, maxLife: life, size: size + Math.random() * 3, color: col, drag: 0.2, grow: 2.6 });
      };
      emitSmoke(330 - 26, 1210 - 48, 18, 4, 'rgba(96,82,72,0.38)');
      emitSmoke(330 + 18, 1210 - 44, 20, 4, 'rgba(84,72,64,0.34)');
      parts.push({ x: 330 + (Math.random() - 0.5) * 30 + 8, y: 1210 - 70, vx: (Math.random() - 0.5) * 22, vy: -30 - Math.random() * 30, life: 1.4 + Math.random(), maxLife: 2.2, size: 2, color: Math.random() < 0.5 ? '#ffd27a' : '#ff9d3c', glow: true, drag: 0.3 });
    }

    // ---- decorative base scene ----
    drawMenuBase(t);

    // ---- roster line-up (world coordinates mapped through cam) ----
    const cast = [
      { type: 'strider', wx: 452, wy: 1140, flip: true },
      { type: 'bulwark', wx: 590, wy: 1310, flip: true },
      { type: 'commander', wx: 612, wy: 1206, flip: true },
      { type: 'fixer', wx: 760, wy: 1252, flip: true },
      { type: 'panzer', wx: 712, wy: 1336, flip: true },
      { type: 'rotor', wx: 772, wy: 1086, flip: true, fly: true },
      { type: 'phantom', wx: 856, wy: 1236, flip: true },
    ];
    // sort by wy
    cast.sort((a, b) => a.wy - b.wy);
    for (const c of cast) drawMenuUnit(c, t);

    // foreground particles
    ctx.save();
    for (const p of parts) {
      const sx = SX(p.x), sy = SY(p.y);
      const k = p.life / p.maxLife;
      if (p.glow) {
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, k * 1.3); ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
      } else {
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = Math.min(1, k * 1.1); ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(sx, sy, p.size * (1 + (1 - k) * (p.grow || 1)), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();

    // left readability gradient + bottom fade + warm rim
    if (!R._menuGrad) {
      const c = document.createElement('canvas'); c.width = VW; c.height = VH;
      const g = c.getContext('2d');
      let gr = g.createLinearGradient(0, 0, 820, 0);
      gr.addColorStop(0, 'rgba(18,13,11,0.97)'); gr.addColorStop(0.40, 'rgba(18,13,11,0.93)'); gr.addColorStop(0.62, 'rgba(18,13,11,0.72)'); gr.addColorStop(0.84, 'rgba(18,13,11,0.26)'); gr.addColorStop(1, 'rgba(18,13,11,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 860, VH);
      gr = g.createLinearGradient(0, VH - 190, 0, VH);
      gr.addColorStop(0, 'rgba(16,11,9,0)'); gr.addColorStop(1, 'rgba(16,11,9,0.86)');
      g.fillStyle = gr; g.fillRect(0, VH - 190, VW, 190);
      gr = g.createLinearGradient(0, 0, 0, 110);
      gr.addColorStop(0, 'rgba(16,11,9,0.72)'); gr.addColorStop(1, 'rgba(16,11,9,0)');
      g.fillStyle = gr; g.fillRect(0, 0, VW, 110);
      // warm spotlight from top-right
      const rg = g.createRadialGradient(900, 420, 40, 900, 420, 620);
      rg.addColorStop(0, 'rgba(255,196,110,0.13)'); rg.addColorStop(1, 'rgba(255,196,110,0)');
      g.fillStyle = rg; g.fillRect(0, 0, VW, VH);
      R._menuGrad = c;
    }
    ctx.drawImage(R._menuGrad, 0, 0);
  };

  function drawMenuBase(t) {
    // obstacles in view
    for (const o of W.obstacles) {
      const fy = o.y + 2 * (o.gh - o.cgy);
      if (o.x - camX < -160 || o.x - camX > VW + 160 || fy - camY < -200 || fy - camY > VH + 200) continue;
      const s = S.get(o.sprite, 2, 2);
      ellipse(SX(o.x), SY(o.y) + 8, o.r * 1.02, o.r * 0.38, 'rgba(24,17,13,0.34)');
      blitSprite(s, SX(o.x), SY(fy), false, 1, 1);
    }
    // crates near base
    const crates = [{ x: 190, y: 1226, bob: 0.3 }, { x: 232, y: 1262, bob: 1.4 }];
    for (const c of crates) {
      const s = S.get('crate', 0, 2);
      const sx = SX(c.x), sy = SY(c.y + 12) + Math.round(Math.sin(t * 2 + c.bob) * 1);
      ellipse(SX(c.x), SY(c.y) + 7, 15, 5, 'rgba(24,17,13,0.35)');
      blitSprite(s, sx, sy, false, 1, 1);
    }
    // player's core (fake structure object so drawStructure works)
    const fake = {
      id: 1, kind: 'structure', type: 'core', isCore: true, team: 0, x: 330, y: 1210, r: TI.CORE.radius,
      hp: TI.CORE.hp, maxHp: TI.CORE.hp, alive: true, constructed: true, flash: 0, sceneT: t, attackAnim: 0,
    };
    const info = G.structInfo(fake);
    const s = S.get('core', 0, 2);
    const foot = G.structFoot(fake);
    const sx = SX(fake.x), sy = SY(foot.y);
    ellipse(sx, SY(fake.y) + 14, 52, 20, 'rgba(24,17,13,0.4)');
    // build-ring paint
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.28;
    ringEllipse(sx, SY(fake.y) + 6, 96, 44, '#ffb347', 2);
    ctx.restore();
    blitSprite(s, sx, sy, false, 1, 1);
    // reactor glow
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cp = StructPointMeta(fake, info.meta.core[0], info.meta.core[1]);
    const cx = SX(cp.x), cy = SY(cp.y);
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.6);
    const rad = 44 + pulse * 10;
    const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    gr.addColorStop(0, 'rgba(126,242,255,0.34)'); gr.addColorStop(0.45, 'rgba(255,170,80,0.16)'); gr.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = gr; ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    ctx.restore();
    // furnace beside core
    const fur = { id: 2, type: 'furnace', isCore: false, team: 0, x: 216, y: 1168, r: 25, hp: 290, maxHp: 290, constructed: true, flash: 0, sceneT: t + 2 };
    const finfo = G.structInfo(fur), fs = S.get('furnace', 0, 2), ffoot = G.structFoot(fur);
    ellipse(SX(fur.x), SY(fur.y) + 8, 27, 10, 'rgba(24,17,13,0.36)');
    blitSprite(fs, SX(fur.x), SY(ffoot.y), false, 1, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fp = StructPointMeta(fur, finfo.meta.fire[0], finfo.meta.fire[1]);
    const fpx = SX(fp.x), fpy = SY(fp.y);
    const fl = 0.5 + 0.5 * Math.sin(t * 11 + Math.sin(t * 17));
    const fr = 18 + fl * 6;
    const fg = ctx.createRadialGradient(fpx, fpy, 0, fpx, fpy, fr);
    fg.addColorStop(0, `rgba(255,214,130,${0.52 + fl * 0.25})`); fg.addColorStop(0.55, 'rgba(255,135,50,0.26)'); fg.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = fg; ctx.fillRect(fpx - fr, fpy - fr, fr * 2, fr * 2);
    ctx.restore();
  }

  function drawMenuUnit(c, t) {
    const D = c.type === 'commander' ? TI.COMMANDER : TI.UNITS[c.type];
    const sprite = D.sprite;
    const s = S.get(sprite, 0, 2);
    const sx = Math.round(SX(c.wx)), sy = Math.round(SY(c.wy));
    const bob = Math.sin(t * 1.6 + c.wx * 0.01) * 1.0;
    if (c.fly) {
      ellipse(sx, sy + 10, s.w * 0.55, 6, 'rgba(24,17,13,0.25)');
      const fy = sy + 2 - 20 + Math.sin(t * 2.6 + 1) * 3;
      blitSprite(s, sx, fy, c.flip, 1, 1);
      // rotors
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const [gx, gy] of s.meta.rotors) {
        const offX = (gx - s.w / 2) * 2, offY = (gy - s.h) * 2;
        const bx = sx + (c.flip ? -offX : offX) + (c.flip ? -2 : 2), by = fy + offY + 1;
        const rr = s.meta.rotorR * 2;
        ctx.save(); ctx.translate(Math.round(bx), Math.round(by)); ctx.rotate(t * 26 + gx);
        ctx.globalAlpha = 0.42; ctx.fillStyle = '#fff6df'; ctx.fillRect(-rr, -1, rr * 2, 3);
        ctx.globalAlpha = 0.85; ctx.fillStyle = '#ffd27a'; ctx.fillRect(-rr, 0, rr * 2, 1);
        ctx.restore();
      }
      ctx.restore();
      return;
    }
    ellipse(sx, sy + 1, D.radius * 1.15 + 3, D.radius * 0.44 + 2, 'rgba(24,17,13,0.36)');
    if (c.type === 'phantom') {
      // phantom semi-cloaked for the poster look
      blitSprite(s, sx, sy + 2 - bob, c.flip, 0.58, 1);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.22 + 0.08 * Math.sin(t * 4);
      blitSprite(s, sx + 1, sy + 2 - bob, c.flip, 1, 1); ctx.restore();
    } else {
      blitSprite(s, sx, sy + 2 - bob, c.flip, 1, 1);
    }
    if (c.type === 'commander') {
      // ground aura ring + banner backdrop glow
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
      ctx.globalAlpha = 0.24 + 0.1 * pulse;
      ringEllipse(sx, sy + 4, 86 + pulse * 6, (86 + pulse * 6) * 0.44, '#ffb347', 3);
      ctx.globalAlpha = 0.12;
      ellipse(sx, sy + 4, 80, 34, '#ffb347');
      ctx.restore();
      // hero arrow
      const my = sy - s.h * 2 - 16 - Math.round(pulse * 4);
      ctx.fillStyle = '#1b1311';
      for (let i = 0; i < 5; i++) ctx.fillRect(sx - 5 + i, my + i, 11 - i * 2, 2);
      ctx.fillStyle = '#ffd27a';
      for (let i = 0; i < 4; i++) ctx.fillRect(sx - 4 + i, my + i, 9 - i * 2, 1);
    }
  }

  /* ============================== MINIMAP ============================== */
  R.drawMinimap = function (mcv) {
    const c = mcv.getContext('2d');
    const mw = mcv.width, mh = mcv.height;
    if (!terrain) terrain = W.buildTerrain();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingEnabled = true;
    c.clearRect(0, 0, mw, mh);
    c.drawImage(terrain, 0, 0, mw, mh);
    c.imageSmoothingEnabled = false;
    c.fillStyle = 'rgba(22,15,12,0.22)'; c.fillRect(0, 0, mw, mh);
    const kx = mw / W.w, ky = mh / W.h;
    // obstacles
    c.fillStyle = 'rgba(44,34,28,0.72)';
    for (const o of W.obstacles) {
      c.beginPath(); c.ellipse(o.x * kx, o.y * ky, Math.max(1.5, o.r * kx), Math.max(1.2, o.r * ky * 0.8), 0, 0, Math.PI * 2); c.fill();
    }
    // crates
    for (const cr of G.crates) {
      if (!cr.alive) continue;
      c.fillStyle = '#1d1512'; c.fillRect(Math.round(cr.x * kx) - 2, Math.round(cr.y * ky) - 2, 4, 4);
      c.fillStyle = '#ffd27a'; c.fillRect(Math.round(cr.x * kx) - 1, Math.round(cr.y * ky) - 1, 2, 2);
    }
    // structures
    for (const st of G.structures) {
      if (!st.alive) continue;
      const x = st.x * kx, y = st.y * ky;
      const col = st.team === 0 ? '#ffb347' : '#7ef2ff';
      const dark = st.team === 0 ? '#7f381f' : '#214952';
      if (st.isCore) {
        const sz = 5;
        c.fillStyle = '#1b1311'; c.fillRect(Math.round(x) - sz - 1, Math.round(y) - sz - 1, sz * 2 + 2, sz * 2 + 2);
        c.fillStyle = col; c.fillRect(Math.round(x) - sz, Math.round(y) - sz, sz * 2, sz * 2);
        c.fillStyle = '#fff6df'; c.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
      } else {
        c.fillStyle = '#1b1311'; c.fillRect(Math.round(x) - 2, Math.round(y) - 2, 5, 5);
        c.fillStyle = col; c.fillRect(Math.round(x) - 2, Math.round(y) - 2, 3, 3);
      }
    }
    // units
    for (const u of G.units) {
      if (!u.alive) continue;
      const x = Math.round(u.x * kx), y = Math.round(u.y * ky);
      if (u.isCommander) {
        c.fillStyle = '#1b1311'; c.fillRect(x - 2, y - 2, 5, 5);
        c.fillStyle = u.team === 0 ? '#fff2c8' : '#ffb554'; c.fillRect(x - 1, y - 1, 3, 3);
      } else {
        c.fillStyle = u.team === 0 ? '#ffb347' : '#7ef2ff';
        c.fillRect(x - 1, y - 1, 2, 2);
      }
    }
    // rally flag
    const rl = G.teams[0] && G.teams[0].rally;
    if (rl) {
      c.fillStyle = '#fff2c8'; c.fillRect(Math.round(rl.x * kx), Math.round(rl.y * ky) - 1, 2, 5);
      c.fillStyle = '#e3813c'; c.fillRect(Math.round(rl.x * kx), Math.round(rl.y * ky) - 4, 5, 3);
    }
    // pings
    if (G.ping) {
      const k = 1 - G.ping.timer / G.ping.maxTimer;
      c.strokeStyle = G.ping.color; c.lineWidth = 1.5; c.globalAlpha = 1 - k;
      c.beginPath(); c.arc(G.ping.x * kx, G.ping.y * ky, 3 + k * 9, 0, Math.PI * 2); c.stroke();
      c.globalAlpha = 1;
    }
    // camera rect
    const cam = G.camera;
    const vx = cam.x * kx, vy = cam.y * ky, vw = VW * kx, vh = VH * ky;
    c.strokeStyle = 'rgba(20,14,12,0.8)'; c.lineWidth = 2; c.strokeRect(vx + 1, vy + 1, vw - 2, vh - 2);
    c.strokeStyle = 'rgba(255,240,210,0.8)'; c.lineWidth = 1; c.strokeRect(vx + 1.5, vy + 1.5, vw - 3, vh - 3);
  };
})(typeof window !== 'undefined' ? window : globalThis);
