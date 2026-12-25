/* =========================================================================
   TOOTH & IRON — Pixel Sprite Engine
   Sprites are authored on small pixel grids, auto-outlined, glow-baked and
   cached to offscreen canvases. Everything is crisp, chunky, 2px pixel art.
   ========================================================================= */
(function (global) {
  'use strict';

  const BASE_PAL = {
    '.': null,
    X: '#241b18', o: '#191312',
    D: '#3a302d', d: '#564842', S: '#7d6d61', s: '#a3917f',
    C: '#ead7b2', c: '#c3aa82', W: '#fff6df',
    R: '#b8542b', r: '#7f381f', H: '#e3813c',
    T: '#3d7b81', t: '#28545c', B: '#63aeb4',
    E: '#7ef2ff', e: '#2e9db4',
    L: '#ffb347', l: '#d87a22',
    F: '#c93a26', f: '#8a241d',
    A: '#7a7d50', a: '#515636', G: '#8a8780', g: '#5f5e5c',
    K: '#7a3a22', k: '#532719', N: '#3f6e4b', n: '#294a33',
    P: '#d9a441', p: '#9c7128', Q: '#b8c4c9', q: '#7f8f95',
    V: '#9df2a8', v: '#4fae6d',
  };

  // Team accent overrides: 0 = Ember Union (player), 1 = Chrome Legion (enemy)
  const TEAM_PAL = {
    0: {},
    1: {
      R: '#34707a', r: '#214952', H: '#5fa6af',
      E: '#ffb554', e: '#c07a32',
      F: '#2e7f8d', f: '#1b4b55',
      L: '#ff9d4a', l: '#c26c25',
    },
    2: {
      R: '#8b7a3f', r: '#5b5029', H: '#c2aa5e',
      E: '#ffe08a', e: '#c9a047',
      F: '#8b7a3f', f: '#5b5029',
    },
  };

  function paletteFor(team) {
    return Object.assign({}, BASE_PAL, TEAM_PAL[team] || {});
  }

  /* ------------------------------ Pixel Grid ------------------------------ */
  class Grid {
    constructor(w, h) {
      this.w = w; this.h = h;
      this.d = new Array(w * h).fill('.');
    }
    inside(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
    px(x, y, c) {
      x = Math.round(x); y = Math.round(y);
      if (this.inside(x, y) && c) this.d[y * this.w + x] = c;
    }
    get(x, y) { return this.inside(x, y) ? this.d[y * this.w + x] : '.'; }
    rect(x, y, w, h, c) {
      x = Math.round(x); y = Math.round(y);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c);
    }
    // rounded rectangle: r = corner radius in cells
    rr(x, y, w, h, r, c) {
      x = Math.round(x); y = Math.round(y);
      if (r <= 0) return this.rect(x, y, w, h, c);
      for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
          const cx = i + 0.5, cy = j + 0.5;
          const ox = Math.max(r - cx, cx - (w - r), 0);
          const oy = Math.max(r - cy, cy - (h - r), 0);
          if (ox * ox + oy * oy <= r * r + 0.25) this.px(x + i, y + j, c);
        }
      }
    }
    disc(cx, cy, r, c) { this.ellipse(cx, cy, r, r, c); }
    ellipse(cx, cy, rx, ry, c) {
      cx = Math.round(cx); cy = Math.round(cy);
      const ix = Math.ceil(rx), iy = Math.ceil(ry);
      for (let dy = -iy; dy <= iy; dy++) {
        for (let dx = -ix; dx <= ix; dx++) {
          const nx = (dx + 0.15) / (rx + 0.3), ny = (dy + 0.15) / (ry + 0.3);
          if (nx * nx + ny * ny <= 1) this.px(cx + dx, cy + dy, c);
        }
      }
    }
    ring(cx, cy, r, c, thick = 1) {
      cx = Math.round(cx); cy = Math.round(cy);
      const ro = r + 0.35, ri = r - thick + 0.35;
      for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) {
        for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
          const d2 = dx * dx + dy * dy;
          if (d2 <= ro * ro && d2 > ri * ri) this.px(cx + dx, cy + dy, c);
        }
      }
    }
    line(x0, y0, x1, y1, c, thick = 1) {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx - dy;
      const off = Math.floor((thick - 1) / 2);
      let guard = 0;
      while (guard++ < 400) {
        for (let j = 0; j < thick; j++) for (let i = 0; i < thick; i++) this.px(x0 + i - off, y0 + j - off, c);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 > -dy) { err -= dy; x0 += sx; }
        if (e2 < dx) { err += dx; y0 += sy; }
      }
    }
    poly(points, c) {
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      for (const p of points) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
      for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
        for (let x = Math.floor(minX); x <= Math.ceil(maxX); x++) {
          if (inPoly(x + 0.5, y + 0.5, points)) this.px(x, y, c);
        }
      }
    }
    // stamp pixels of a pattern function inside rect; fn(lx,ly)->char|null
    paint(x, y, w, h, fn) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const ch = fn(i, j, x + i, y + j);
        if (ch) this.px(x + i, y + j, ch);
      }
    }
    clear(x, y, w, h) { this.rect(x, y, w, h, '.'); }
    outlined() {
      const w = this.w + 2, h = this.h + 2;
      const g = new Grid(w, h);
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        const ch = this.d[y * this.w + x];
        if (ch && ch !== '.') g.px(x + 1, y + 1, ch);
      }
      const src = g.d.slice();
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (src[y * w + x] !== '.') continue;
        let touch = false;
        for (let dy = -1; dy <= 1 && !touch; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h) {
            const ch = src[ny * w + nx];
            if (ch !== '.' && ch !== 'o') { touch = true; break; }
          }
        }
        if (touch) g.px(x, y, 'o');
      }
      return g;
    }
  }

  function inPoly(x, y, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }

  /* ------------------------------ Sprite Store ------------------------------ */
  const defs = new Map();
  const cache = new Map();
  const PAD = 4; // extra cells around sprite for glow bloom
  const OUTLINE = 1;

  function def(name, w, h, drawFn, meta) {
    defs.set(name, { name, w, h, drawFn, meta: meta || {} });
  }

  function build(name, team, cell) {
    const d = defs.get(name);
    if (!d) throw new Error('Unknown sprite: ' + name);
    const g = new Grid(d.w, d.h);
    d.drawFn(g, d.meta);
    const out = g.outlined();
    const pal = paletteFor(team);
    const cw = (out.w + PAD * 2) * cell, ch = (out.h + PAD * 2) * cell;
    const cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const glowE = [], glowL = [], glowV = [];
    for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) {
      const ch2 = out.d[y * out.w + x];
      if (!ch2 || ch2 === '.') continue;
      const col = pal[ch2];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect((x + PAD) * cell, (y + PAD) * cell, cell, cell);
      if (ch2 === 'E') glowE.push([(x + PAD + 0.5) * cell, (y + PAD + 0.5) * cell]);
      if (ch2 === 'L') glowL.push([(x + PAD + 0.5) * cell, (y + PAD + 0.5) * cell]);
      if (ch2 === 'V') glowV.push([(x + PAD + 0.5) * cell, (y + PAD + 0.5) * cell]);
    }
    // additive baked glow around eyes and lamps
    function bakeGlow(points, color, radius, strength) {
      if (!points.length) return;
      let cx = 0, cy = 0;
      for (const p of points) { cx += p[0]; cy += p[1]; }
      cx /= points.length; cy /= points.length;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      gr.addColorStop(0, hexA(color, strength));
      gr.addColorStop(0.45, hexA(color, strength * 0.35));
      gr.addColorStop(1, hexA(color, 0));
      ctx.fillStyle = gr;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
      ctx.restore();
    }
    bakeGlow(glowE, pal.E, 5.2 * cell, 0.5);
    bakeGlow(glowL, pal.L, 4.2 * cell, 0.45);
    bakeGlow(glowV, pal.V, 4.2 * cell, 0.5);
    // anchors relative to grid (content origin = PAD+OUTLINE)
    const anchorX = (PAD + OUTLINE + d.w / 2) * cell;
    const anchorY = (PAD + OUTLINE + d.h) * cell;
    return { canvas: cv, cw, ch, cell, anchorX, anchorY, w: d.w, h: d.h, meta: d.meta,
      originX: (PAD + OUTLINE) * cell, originY: (PAD + OUTLINE) * cell };
  }

  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  function get(name, team = 0, cell = 2, glow = true) {
    const key = name + '|' + team + '|' + cell + '|' + (glow ? 1 : 0);
    if (cache.has(key)) return cache.get(key);
    const s = build(name, team, cell);
    cache.set(key, s);
    return s;
  }

  // draw with feet at (x, y)
  function draw(ctx, name, team, x, y, flip = false, scale = 1) {
    const s = get(name, team, 2);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const dx = Math.round(x), dy = Math.round(y);
    if (flip) {
      ctx.translate(dx, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(s.canvas, -s.anchorX, dy - s.anchorY, s.cw * scale, s.ch * scale);
    } else {
      ctx.drawImage(s.canvas, dx - s.anchorX, dy - s.anchorY, s.cw * scale, s.ch * scale);
    }
    ctx.restore();
  }

  // convert grid-local coordinates (gx, gy) to world offset from feet anchor
  function local(name, team, gx, gy, flip = false, scale = 1) {
    const s = get(name, team, 2);
    const px = (gx - s.w / 2) * 2 * scale;
    const py = (gy - s.h) * 2 * scale;
    return [flip ? -px : px, py];
  }

  // build a square-ish icon canvas for HUD cards
  function icon(name, team, w, h, glow = true) {
    const s = get(name, team, 2, glow);
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const title = defs.get(name);
    // crop tightly around the sprite's outlined dark content by using whole canvas
    const scale = Math.min(w / s.cw, h / s.ch) * (title && title.meta.zoom ? title.meta.zoom : 1.45);
    const dw = s.cw * scale, dh = s.ch * scale;
    ctx.drawImage(s.canvas, (w - dw) / 2, (h - dh) / 2 + (title && title.meta.iconY ? title.meta.iconY : 0), dw, dh);
    return cv;
  }

  function names() { return Array.from(defs.keys()); }

  global.Sprites = { Grid, def, get, draw, local, icon, names, paletteFor, BASE_PAL, TEAM_PAL };
})(window);
