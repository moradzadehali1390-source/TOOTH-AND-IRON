/* =========================================================================
   TOOTH & IRON — Procedural pixel-art terrain painter (Rustworks Basin)
   Renders the ground once into a 1200x780 canvas (2 world px per texel).
   ========================================================================= */
(function (global) {
  'use strict';
  const TI = global.TI;
  const World = TI.World;

  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  function h2(ix, iy) {
    let n = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    n = n ^ (n >>> 16);
    return (n >>> 0) / 4294967295;
  }
  function vnoise(x, y, cell, seed) {
    const fx = x / cell + seed * 17.13, fy = y / cell - seed * 9.71;
    const ix = Math.floor(fx), iy = Math.floor(fy);
    const tx = fx - ix, ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = h2(ix + seed * 131, iy + seed * 57), b = h2(ix + 1 + seed * 131, iy + seed * 57);
    const c = h2(ix + seed * 131, iy + 1 + seed * 57), d = h2(ix + 1 + seed * 131, iy + 1 + seed * 57);
    return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const hex = (r, g, b) => `rgb(${r},${g},${b})`;

  // Curated ramps (dark -> light)
  const RAMP = {
    sand: [[135, 119, 100], [146, 129, 109], [156, 140, 119], [166, 149, 127], [175, 158, 135], [184, 167, 143], [193, 176, 151]],
    olive: [[109, 111, 78], [122, 122, 85], [135, 133, 94], [148, 144, 104], [160, 153, 114]],
    grey: [[124, 118, 108], [139, 132, 121], [153, 146, 134], [166, 158, 145], [178, 170, 156]],
    trail: [[158, 140, 118], [169, 151, 128], [179, 161, 137], [188, 170, 145], [196, 179, 154]],
    cliff: [[58, 48, 42], [72, 60, 53], [89, 75, 65], [108, 92, 79], [131, 113, 95]],
    padWarm: [[145, 130, 115], [156, 140, 123], [167, 149, 131], [177, 159, 139], [186, 168, 147]],
    padCold: [[128, 129, 123], [139, 139, 131], [150, 148, 138], [161, 158, 146], [171, 167, 153]],
  };
  const ramp = (pal, t) => pal[Math.max(0, Math.min(pal.length - 1, Math.round(t * (pal.length - 1))))];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  const TRAILS = [
    { w: 12, pts: [[330, 1210], [560, 1110], [700, 1010], [880, 970], [1040, 900], [1150, 890], [1300, 700], [1480, 610], [1660, 520], [1900, 450], [2070, 350]] },
    { w: 9, pts: [[330, 1210], [260, 1080], [280, 900], [380, 740], [520, 620], [700, 520], [900, 440], [1000, 330], [1200, 295], [1450, 275], [1750, 295], [2070, 350]] },
    { w: 9, pts: [[330, 1210], [600, 1250], [820, 1220], [1000, 1150], [1200, 1110], [1310, 1240], [1500, 1290], [1740, 1250], [1950, 1120], [2070, 900], [2090, 640], [2070, 350]] },
  ];
  const SEGS = [];
  for (const tr of TRAILS) {
    for (let i = 0; i < tr.pts.length - 1; i++) {
      SEGS.push({ ax: tr.pts[i][0], ay: tr.pts[i][1], bx: tr.pts[i + 1][0], by: tr.pts[i + 1][1], w: tr.w * 4 });
    }
  }
  function trailField(wx, wy) {
    let best = 1e9, bw = 44;
    for (let i = 0; i < SEGS.length; i++) {
      const s = SEGS[i];
      const dx = s.bx - s.ax, dy = s.by - s.ay;
      const l2 = dx * dx + dy * dy;
      let t = ((wx - s.ax) * dx + (wy - s.ay) * dy) / l2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = s.ax + dx * t, py = s.ay + dy * t;
      const d = Math.hypot(wx - px, wy - py) - s.w * 0.5;
      if (d < best) { best = d; bw = s.w; }
    }
    return best;
  }

  World.buildTerrain = function () {
    const MW = 600, MH = 390;
    const terrain = document.createElement('canvas');
    terrain.width = 1200; terrain.height = 780;
    const tctx = terrain.getContext('2d');
    tctx.imageSmoothingEnabled = false;

    // ---------- micro ground (4 world px per texel) ----------
    const mc = document.createElement('canvas'); mc.width = MW; mc.height = MH;
    const mctx = mc.getContext('2d');
    const img = mctx.createImageData(MW, MH);
    const data = img.data;
    const bases = World.bases, center = World.center;
    let p = 0;
    for (let my = 0; my < MH; my++) {
      for (let mx = 0; mx < MW; mx++) {
        const wx = mx * 4 + 2, wy = my * 4 + 2;
        const n1 = vnoise(wx, wy, 190, 3);
        const n2 = vnoise(wx, wy, 62, 11);
        const n3 = vnoise(wx, wy, 18, 29);
        const n4 = vnoise(wx, wy, 7, 41);
        const jitter = h2(mx, my);
        let tone = 0.5 + (n1 - 0.5) * 0.85 + (n2 - 0.5) * 0.55 + (n3 - 0.5) * 0.28 + (jitter - 0.5) * 0.2;
        let col = ramp(RAMP.sand, clamp(tone));
        // olive scrub fields
        const o = vnoise(wx + 900, wy + 140, 150, 21) * 0.68 + n3 * 0.32;
        if (o > 0.585) {
          const ot = clamp((o - 0.585) * 4.4 + (n4 - 0.5) * 0.55);
          if (h2(mx * 3 + 7, my * 5 + 1) < 0.35 + ot * 0.65) col = ramp(RAMP.olive, clamp(0.25 + ot * 0.65 + (n4 - 0.5) * 0.5));
          else col = mix(col, ramp(RAMP.olive, 0.45), 0.45);
        }
        // grey gravel patches
        const gp = vnoise(wx - 500, wy + 700, 130, 37) * 0.7 + n2 * 0.3;
        if (gp > 0.62) {
          const gt = clamp((gp - 0.62) * 4.2 + (jitter - 0.5) * 0.4);
          col = ramp(RAMP.grey, clamp(0.35 + gt * 0.55 + (n4 - 0.5) * 0.35));
        }
        // trails
        const td = trailField(wx, wy);
        if (td < 10) {
          const tt = clamp(1 - Math.max(0, td) / 10);
          const streak = 0.5 + 0.5 * vnoise(wx * 0.35, wy * 0.35, 9, 53);
          if (h2(mx * 2 + 3, my) < 0.3 + tt * 0.7) {
            col = ramp(RAMP.trail, clamp(0.28 + tt * 0.42 + (streak - 0.5) * 0.3 + (jitter - 0.5) * 0.16));
          }
          if (Math.abs(td + 1) < 2.2 && h2(my * 3 + 1, mx * 5 + 2) < 0.5) {
            col = ramp(RAMP.trail, clamp(0.05 + streak * 0.25));
          }
        }
        // base foundation pads
        for (let b = 0; b < 2; b++) {
          const dx = Math.abs(wx - bases[b].x), dy = Math.abs(wy - bases[b].y);
          const oct = Math.max(dx, dy, (dx + dy) / 1.34);
          if (oct < 236) {
            const f = smoothstep(236, 204, oct);
            const pal = RAMP[b === 0 ? 'padWarm' : 'padCold'];
            const pc = ramp(pal, clamp(0.35 + (n2 - 0.5) * 0.4 + (n4 - 0.5) * 0.25 + (jitter - 0.5) * 0.16));
            col = mix(col, pc, f * 0.9);
            // seams
            if (oct < 205) {
              const sx = Math.abs(((wx - bases[b].x) % 72 + 72) % 72 - 36);
              const sy = Math.abs(((wy - bases[b].y) % 72 + 72) % 72 - 36);
              if (sx < 2 || sy < 2) col = mix(col, [100, 88, 77], 0.42);
              // outer rim ring
              if (oct > 196 && oct < 203) col = mix(col, b === 0 ? [120, 82, 63] : [74, 104, 108], 0.5);
            }
          }
        }
        // map border cliffs
        const edge = Math.min(mx, my, MW - 1 - mx, MH - 1 - my);
        const ew = 2.2 + h2(mx * 5 + 11, my * 7 + 3) * 2.6 + vnoise(wx, wy, 24, 61) * 1.4;
        if (edge < ew) {
          const t = clamp(1 - edge / (ew + 0.01));
          col = ramp(RAMP.cliff, clamp(0.15 + t * 0.7 + (n4 - 0.5) * 0.3));
          if (edge > ew - 1.2 && h2(mx, my) > 0.35) col = ramp(RAMP.cliff, 0.82);
        }
        data[p++] = col[0]; data[p++] = col[1]; data[p++] = col[2]; data[p++] = 255;
      }
    }
    mctx.putImageData(img, 0, 0);
    tctx.drawImage(mc, 0, 0, 1200, 780);

    // ---------- detail overlays at 2px / texel ----------
    const rnd = mulberry32(90210);
    const H = (wx) => wx / 2, V = (wy) => wy / 2;

    // subtle large blotches (dust, soot) for depth
    for (let i = 0; i < 70; i++) {
      const x = 20 + rnd() * 1160, y = 12 + rnd() * 756, rx = 10 + rnd() * 30, ry = 4 + rnd() * 12;
      tctx.fillStyle = rnd() < 0.5 ? 'rgba(92,74,58,0.055)' : 'rgba(230,212,184,0.055)';
      tctx.beginPath(); tctx.ellipse(x, y, rx, ry, rnd() * 3, 0, Math.PI * 2); tctx.fill();
    }

    // base emblems & painted markings
    for (let b = 0; b < 2; b++) {
      const bx = H(bases[b].x), by = V(bases[b].y);
      const teamCol = b === 0 ? '#a8552f' : '#2f707a';
      const teamCol2 = b === 0 ? '#d07a3e' : '#59a3ac';
      // rivets around perimeter
      for (let i = 0; i < 36; i++) {
        const a = i / 36 * Math.PI * 2;
        const r = 88;
        const x = Math.round(bx + Math.cos(a) * r), y = Math.round(by + Math.sin(a) * r);
        tctx.fillStyle = 'rgba(70,58,50,0.8)'; tctx.fillRect(x - 1, y - 1, 2, 2);
        tctx.fillStyle = 'rgba(205,184,154,0.75)'; tctx.fillRect(x - 1, y - 1, 1, 1);
      }
      // painted dashed ring
      tctx.save();
      tctx.strokeStyle = teamCol; tctx.globalAlpha = 0.55; tctx.lineWidth = 2.4;
      tctx.setLineDash([12, 7]);
      tctx.beginPath(); tctx.arc(bx, by, 98, 0, Math.PI * 2); tctx.stroke();
      tctx.globalAlpha = 0.38; tctx.lineWidth = 2; tctx.setLineDash([4, 12]);
      tctx.strokeStyle = '#e7d5ae';
      tctx.beginPath(); tctx.arc(bx, by, 105, 0, Math.PI * 2); tctx.stroke();
      tctx.restore();
      // radial hazard ticks
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * Math.PI * 2 + 0.1;
        const r0 = 78, r1 = 86;
        tctx.strokeStyle = i % 2 ? teamCol : '#56483f';
        tctx.globalAlpha = 0.5; tctx.lineWidth = 3;
        tctx.beginPath();
        tctx.moveTo(bx + Math.cos(a) * r0, by + Math.sin(a) * r0);
        tctx.lineTo(bx + Math.cos(a) * r1, by + Math.sin(a) * r1);
        tctx.stroke();
        tctx.globalAlpha = 1;
      }
      // gear emblem around the core
      tctx.save();
      tctx.globalAlpha = 0.28; tctx.strokeStyle = teamCol2; tctx.lineWidth = 3;
      tctx.beginPath(); tctx.arc(bx, by, 65, 0, Math.PI * 2); tctx.stroke();
      tctx.fillStyle = teamCol2;
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2;
        tctx.fillRect(Math.round(bx + Math.cos(a) * 69) - 2, Math.round(by + Math.sin(a) * 69) - 2, 4, 4);
      }
      tctx.restore();
      // inward painted chevrons
      const dirX = center.x - bases[b].x, dirY = center.y - bases[b].y;
      const len = Math.hypot(dirX, dirY), ux = dirX / len, uy = dirY / len;
      const px = bx + ux * 58, py = by + uy * 58;
      tctx.save();
      tctx.translate(px, py); tctx.rotate(Math.atan2(uy, ux));
      tctx.globalAlpha = 0.5; tctx.strokeStyle = teamCol; tctx.lineWidth = 3.5;
      for (let k = 0; k < 3; k++) {
        tctx.beginPath(); tctx.moveTo(-8 + k * 7 - 4, -8); tctx.lineTo(k * 7, 0); tctx.lineTo(-8 + k * 7 - 4, 8); tctx.stroke();
      }
      tctx.restore();
    }

    // central arena markings
    const cx = H(center.x), cy = V(center.y);
    tctx.save();
    tctx.globalAlpha = 0.35; tctx.strokeStyle = '#d8b46a'; tctx.lineWidth = 2;
    tctx.setLineDash([10, 9]);
    tctx.beginPath(); tctx.arc(cx, cy, 101, 0, Math.PI * 2); tctx.stroke();
    tctx.globalAlpha = 0.25; tctx.lineWidth = 3; tctx.strokeStyle = '#a8613a';
    tctx.setLineDash([3, 17]);
    tctx.beginPath(); tctx.arc(cx, cy, 112, 0, Math.PI * 2); tctx.stroke();
    tctx.setLineDash([]);
    tctx.globalAlpha = 0.3; tctx.strokeStyle = '#e7d5ae'; tctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2;
      tctx.beginPath();
      tctx.moveTo(cx + Math.cos(a) * 95, cy + Math.sin(a) * 95);
      tctx.lineTo(cx + Math.cos(a) * 100, cy + Math.sin(a) * 100);
      tctx.stroke();
    }
    tctx.restore();

    // pebbles
    for (let i = 0; i < 620; i++) {
      const x = Math.floor(rnd() * 1180) + 10, y = Math.floor(rnd() * 760) + 10;
      const s = rnd() < 0.3 ? 3 : 2;
      tctx.fillStyle = 'rgba(104,88,72,0.85)'; tctx.fillRect(x, y, s, s - (s === 3 ? 1 : 0));
      tctx.fillStyle = 'rgba(214,194,162,0.8)'; tctx.fillRect(x, y - 1, s - 1, 1);
    }
    // dry grass tufts
    for (let i = 0; i < 260; i++) {
      const x = Math.floor(rnd() * 1160) + 24, y = Math.floor(rnd() * 744) + 18;
      const cols = ['#77784f', '#88855a', '#6b6c47', '#9a9263'];
      const c = cols[Math.floor(rnd() * cols.length)];
      tctx.fillStyle = c;
      const blades = 2 + Math.floor(rnd() * 3);
      for (let b = 0; b < blades; b++) {
        const dx = Math.floor((rnd() - 0.5) * 6), h = 2 + Math.floor(rnd() * 4);
        tctx.fillRect(x + dx, y - h, 1, h + 1);
        if (rnd() < 0.5) tctx.fillRect(x + dx + (dx >= 0 ? 1 : -1), y - h + 1, 1, 1);
      }
    }
    // cracks
    for (let i = 0; i < 74; i++) {
      let x = 20 + rnd() * 1160, y = 14 + rnd() * 750;
      tctx.fillStyle = 'rgba(92,76,62,0.75)';
      let ang = rnd() * Math.PI * 2;
      const steps = 3 + Math.floor(rnd() * 6);
      for (let s = 0; s < steps; s++) {
        tctx.fillRect(Math.round(x), Math.round(y), 1, 1);
        ang += (rnd() - 0.5) * 1.3;
        x += Math.cos(ang) * 3; y += Math.sin(ang) * 3;
        if (rnd() < 0.22) tctx.fillRect(Math.round(x), Math.round(y) + 1, 1, 1);
      }
    }
    // oil stains
    for (let i = 0; i < 36; i++) {
      const x = 30 + rnd() * 1140, y = 20 + rnd() * 740;
      tctx.fillStyle = 'rgba(48,38,33,0.09)';
      tctx.beginPath(); tctx.ellipse(x, y, 8 + rnd() * 18, 3 + rnd() * 7, rnd() * 3, 0, Math.PI * 2); tctx.fill();
    }
    // scattered scrap cogs & plates
    for (let i = 0; i < 34; i++) {
      let x, y;
      if (i < 12) { const a = rnd() * 6.28, r = 70 + rnd() * 60; x = cx + Math.cos(a) * r; y = cy + Math.sin(a) * r; }
      else { x = 40 + rnd() * 1120; y = 24 + rnd() * 732; }
      const r = 3 + Math.floor(rnd() * 3);
      const col = rnd() < 0.5 ? '#807064' : '#8a6548';
      tctx.fillStyle = col;
      tctx.beginPath(); tctx.arc(Math.round(x), Math.round(y), r, 0, Math.PI * 2); tctx.fill();
      for (let k = 0; k < 4; k++) { const a = k / 4 * 6.28 + 0.4; tctx.fillRect(Math.round(x + Math.cos(a) * (r + 1)), Math.round(y + Math.sin(a) * (r + 1)), 2, 2); }
      tctx.fillStyle = 'rgba(170,152,128,0.65)'; tctx.fillRect(Math.round(x - r * 0.5), Math.round(y - r * 0.6), 2, 1);
      tctx.fillStyle = '#4e4139'; tctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
    }
    // loose bricks and hull plates
    for (let i = 0; i < 40; i++) {
      const x = Math.floor(30 + rnd() * 1130), y = Math.floor(24 + rnd() * 730);
      const w = 4 + Math.floor(rnd() * 4);
      tctx.fillStyle = 'rgba(94,77,64,0.8)'; tctx.fillRect(x, y, w, 3);
      tctx.fillStyle = rnd() < 0.5 ? '#9a7b5c' : '#8a8478'; tctx.fillRect(x, y, w - 1, 1);
      tctx.fillStyle = 'rgba(50,40,34,0.5)'; tctx.fillRect(x + 1, y + 3, w, 1);
    }
    // skid marks near trails
    tctx.strokeStyle = 'rgba(77,61,50,0.22)'; tctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      const tr = TRAILS[k];
      tctx.setLineDash([5, 9]);
      tctx.beginPath();
      for (let i = 0; i < tr.pts.length; i++) {
        const x = H(tr.pts[i][0]), y = V(tr.pts[i][1]);
        if (i === 0) tctx.moveTo(x, y); else tctx.lineTo(x, y);
      }
      tctx.stroke();
    }
    tctx.setLineDash([]);
    // inner frame shadow
    tctx.strokeStyle = 'rgba(40,30,24,0.35)'; tctx.lineWidth = 6; tctx.strokeRect(3, 3, 1194, 774);
    return terrain;
  };
})(typeof window !== 'undefined' ? window : globalThis);
