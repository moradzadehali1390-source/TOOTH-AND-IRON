/* =========================================================================
   TOOTH & IRON — Terrain obstacles (rocks, ruins, coolant vats, scrap heap)
   ========================================================================= */
(function () {
  'use strict';
  const S = window.Sprites;
  const def = (n, w, h, fn, meta) => S.def(n, w, h, fn, meta);

  // shaded ellipse: light from top-left
  function shadeE(g, cx, cy, rx, ry, base, hi, hi2, shade) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
        if (nx * nx + ny * ny > 1) continue;
        const s = nx * 0.55 + ny * 0.85;
        let c = base;
        if (s < -0.58) c = hi2; else if (s < -0.2) c = hi; else if (s > 0.45) c = shade;
        g.px(x, y, c);
      }
    }
  }

  /* --------------------------------- ROCK A --------------------------------- */
  def('rock_a', 42, 30, (g) => {
    // back-right boulder
    shadeE(g, 29, 12, 8.5, 7.5, 'd', 'S', 's', 'D');
    // main boulder
    shadeE(g, 15, 15, 12.5, 10, 'd', 'S', 's', 'D');
    // moss patches
    g.ellipse(18, 8, 4.5, 2, 'a'); g.px(17, 7, 'A'); g.px(19, 7, 'A'); g.px(22, 9, 'A'); g.px(20, 8, 'a');
    g.px(10, 11, 'a'); g.px(11, 11, 'A');
    // cracks
    g.line(11, 12, 14, 17, 'X'); g.line(14, 17, 13, 21, 'D'); g.line(14, 17, 18, 18, 'D');
    g.line(29, 10, 31, 14, 'D'); g.px(31, 14, 'X');
    // right-front boulder
    shadeE(g, 29, 20, 8.5, 7, 'D', 'd', 'S', 'X');
    g.px(26, 18, 'a'); g.px(27, 18, 'A'); g.px(27, 19, 'a');
    // front stones
    shadeE(g, 11, 24, 6, 4, 'd', 'S', 's', 'D');
    shadeE(g, 22, 25, 5.5, 3.5, 'D', 'd', 'S', 'X');
    shadeE(g, 36, 25, 4, 3, 'd', 'S', 's', 'D');
    // rusted gear scrap leaning at base
    g.disc(8, 20, 2.4, 'K'); g.px(8, 18, 'K'); g.px(6, 20, 'K'); g.px(10, 20, 'K'); g.px(8, 22, 'K');
    g.px(8, 20, 'X'); g.px(7, 19, 'p');
    // pebbles
    g.px(38, 21, 'D'); g.px(39, 21, 'd'); g.px(5, 26, 'D'); g.px(6, 26, 'd'); g.px(34, 14, 'S');
  }, { centerGrid: [21, 15] });

  /* --------------------------------- ROCK B --------------------------------- */
  def('rock_b', 30, 22, (g) => {
    shadeE(g, 22, 9, 6, 5.5, 'D', 'd', 'S', 'X');
    shadeE(g, 13, 12, 10, 8.5, 'd', 'S', 's', 'D');
    g.ellipse(16, 6.5, 4.5, 1.8, 'a'); g.px(15, 6, 'A'); g.px(18, 6, 'A'); g.px(20, 7, 'A');
    g.line(10, 10, 12, 14, 'X'); g.line(12, 14, 11, 17, 'D');
    g.px(9, 8, 's'); g.px(8, 9, 's');
    shadeE(g, 8, 18, 5, 3.5, 'D', 'd', 'S', 'X');
    shadeE(g, 20, 18, 5.5, 3.5, 'd', 'S', 's', 'D');
    g.px(24, 15, 'K'); g.px(25, 15, 'p'); g.px(3, 15, 'D');
  }, { centerGrid: [15, 11] });

  /* ---------------------------------- RUIN ---------------------------------- */
  def('ruin', 46, 29, (g) => {
    // back pipes
    g.line(34, 10, 34, 5, 'T', 2); g.line(34, 5, 40, 5, 'T', 2); g.line(40, 5, 40, 16, 'T', 2);
    g.px(35, 5, 'B'); g.px(40, 8, 'B'); g.px(41, 12, 't'); g.px(34, 8, 't');
    g.line(37, 5, 37, 9, 't', 1);
    // brick wall (broken)
    g.rr(4, 10, 15, 14, 1, 'k');
    // jagged top
    g.clear(4, 10, 3, 2); g.clear(9, 10, 2, 1); g.clear(14, 10, 2, 2);
    // bricks
    for (let row = 0; row < 5; row++) {
      const y = 11 + row * 3;
      const off = row % 2 ? 2 : 0;
      for (let bx = -2; bx < 16; bx += 5) {
        const x = 5 + bx + off;
        const col = (row + bx) % 3 === 0 ? 'K' : (row % 2 ? 'k' : 'd');
        for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) {
          const px = x + i, py = y + j;
          if (px >= 5 && px <= 17 && g.get(px, py) !== '.' && py <= 22) g.px(px, py, col);
        }
      }
    }
    // leftover cream plating on wall
    g.rr(14, 12, 4, 4, 1, 'C'); g.px(15, 12, 'W'); g.px(17, 15, 'c'); g.px(16, 14, 'D');
    // boiler tank
    g.rr(18, 8, 16, 15, 4, 'd');
    // shading
    g.rect(20, 8, 6, 1, 'S'); g.px(19, 9, 'S'); g.rect(31, 13, 3, 8, 'D'); g.rect(21, 21, 11, 2, 'D');
    g.rect(21, 10, 2, 5, 'S'); g.px(21, 10, 's');
    // team-less cream band + rivets
    g.rect(23, 8, 3, 15, 'C'); g.rect(23, 8, 3, 2, 'W'); g.rect(23, 19, 3, 4, 'c');
    g.rect(29, 8, 2, 15, 'C'); g.px(29, 9, 'W'); g.rect(29, 19, 2, 4, 'c');
    for (const y of [10, 12, 15, 17, 20]) { g.px(24, y, 'S'); g.px(30, y, 'S'); }
    // turbine port
    g.disc(34, 16, 4.6, 'D'); g.disc(34, 16, 3.5, 'X');
    g.line(31, 13, 37, 19, 'S'); g.line(37, 13, 31, 19, 'D');
    g.disc(34, 16, 1.8, 'S'); g.px(34, 16, 'D'); g.px(32, 14, 's');
    // hazard plate
    g.rr(20, 18, 3, 3, 1, 'p'); g.px(21, 19, 'P'); g.px(21, 20, 'X');
    // girder leaning
    g.line(38, 8, 43, 23, 'S', 2); g.px(39, 10, 's'); g.px(41, 16, 'D'); g.px(43, 22, 'D');
    g.line(40, 12, 42, 8, 'd', 1);
    // rubble base
    shadeE(g, 8, 25, 5, 3, 'd', 'S', 's', 'D');
    shadeE(g, 17, 25, 4.5, 2.8, 'D', 'd', 'S', 'X');
    g.rr(24, 24, 5, 3, 1, 'K'); g.px(25, 24, 'd'); g.px(27, 26, 'k');
    g.rr(35, 24, 5, 4, 1, 'd'); g.px(36, 24, 'S'); g.px(38, 26, 'D');
    shadeE(g, 42, 25, 3.5, 2.6, 'd', 'S', 's', 'D');
    g.px(20, 26, 'K'); g.px(21, 26, 'k'); g.px(31, 26, 'D'); g.px(12, 27, 'D');
  }, { centerGrid: [23, 14] });

  /* ------------------------------- COOLANT VAT ------------------------------- */
  def('pool', 56, 42, (g) => {
    // outer metal ring with shading
    shadeE(g, 28, 22, 26, 17, 'd', 'S', 's', 'D');
    // inner rim
    g.ellipse(28, 22, 23, 14.4, 'D');
    g.ellipse(28, 22, 21.6, 13.2, 'X');
    // liquid
    g.ellipse(28, 22, 20.4, 12.1, 't');
    // glow gradient layers
    g.ellipse(26, 20.5, 15.5, 9, 't');
    g.ellipse(25, 19.5, 11.5, 6.6, 'T');
    g.ellipse(23, 18, 6.8, 3.8, 'T');
    g.ellipse(22, 17.4, 4.2, 2.3, 'B');
    // dark deep patches
    g.ellipse(36, 26.5, 6.5, 3.2, 't'); g.px(34, 26, 'X'); g.px(38, 27, 'X'); g.px(39, 26, 't');
    g.ellipse(17, 26, 5, 2.4, 't');
    // chemical swirls
    g.ellipse(30, 21, 9, 1.1, 't'); g.px(25, 20, 'B'); g.px(26, 20, 'B');
    g.ellipse(22, 25, 7, 1.6, 'B'); g.px(19, 24, 'B'); g.px(20, 24, 'T'); g.px(23, 25, 't');
    // bubbles baked
    for (const [x, y, r] of [[19, 16, 1.6], [33, 19, 2], [39, 23, 1.4], [15, 21, 1.2], [28, 28, 1.5], [31, 14, 1.1]]) {
      g.disc(x, y, r, 'B'); g.disc(x, y, r - 1, 'T'); g.px(x - 1, y - 1, 'Q');
    }
    // green toxin specks
    for (const [x, y] of [[14, 18], [17, 27], [26, 24], [37, 20], [40, 26], [29, 15]]) g.px(x, y, 'N');
    // rim bolts and hazard blocks
    for (let i = 0; i < 12; i++) {
      const a = (i + 0.5) / 12 * Math.PI * 2;
      const x = Math.round(28 + Math.cos(a) * 24.5), y = Math.round(22 + Math.sin(a) * 15.8);
      if (i % 3 === 0) { g.rect(x - 1, y - 1, 2, 2, 'P'); } else g.px(x, y, 'S');
    }
    // inlet pipe top-right + valve
    g.line(42, 5, 49, 5, 'T', 2); g.line(49, 5, 49, 14, 'T', 2);
    g.px(43, 5, 'B'); g.px(49, 9, 'B'); g.px(50, 13, 't'); g.px(47, 6, 't');
    g.rect(43, 3, 3, 3, 'D'); g.px(44, 4, 'S'); g.px(42, 2, 'S'); g.px(46, 2, 'S');
    // warning marker left
    g.rr(2, 21, 3, 4, 1, 'C'); g.px(3, 22, 'P'); g.px(3, 23, 'X'); g.px(3, 24, 'P');
    // spill stains
    g.px(5, 31, 't'); g.px(6, 32, 'T'); g.px(50, 30, 't');
  }, { centerGrid: [28, 22] });

  /* ----------------------------- SCRAP GEAR HEAP ----------------------------- */
  def('heap', 70, 54, (g) => {
    // tilted boiler stack left-back
    g.rr(12, 7, 8, 20, 2, 'd');
    g.rect(13, 8, 2, 16, 'S'); g.rect(18, 10, 1, 14, 'D');
    g.rr(11, 5, 10, 3, 1, 'S'); g.rect(13, 5, 6, 1, 's'); g.rect(14, 6, 4, 1, 'X');
    g.rect(12, 14, 8, 2, 'p'); g.px(13, 14, 'P');
    // vertical vent stack right-back
    g.rr(45, 21, 8, 16, 2, 'd');
    g.rect(46, 22, 2, 12, 'S'); g.rect(51, 24, 1, 11, 'D');
    g.rr(44, 19, 10, 3, 2, 'S'); g.rect(46, 20, 6, 1, 'X'); g.rect(44, 19, 5, 1, 's');
    g.rect(45, 29, 8, 2, 't'); g.px(46, 29, 'B');
    g.line(53, 31, 59, 28, 'T', 2); g.line(59, 28, 61, 22, 'T', 2); g.px(60, 25, 'B'); g.px(54, 30, 't');
    // mound base
    shadeE(g, 35, 42, 31, 9.5, 'd', 'S', 's', 'D');
    // big gear
    const gx = 29, gy = 25;
    // teeth
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2 + 0.13;
      const tx = Math.round(gx + Math.cos(a) * 16.5), ty = Math.round(gy + Math.sin(a) * 16.5);
      const upper = (Math.cos(a) + Math.sin(a)) < 0;
      g.rr(tx - 1, ty - 1, 3, 3, 1, upper ? 'S' : 'd');
      if (upper) g.px(tx - 1, ty - 1, 's'); else g.px(tx + 1, ty + 1, 'D');
    }
    // main disc
    shadeE(g, gx, gy, 15.5, 15.5, 'S', 's', 'W', 'D');
    g.ring(gx, gy, 10.8, 'D', 1);
    // rust patches
    g.ellipse(36, 33, 4, 2.2, 'K'); g.px(34, 32, 'k'); g.px(38, 33, 'k'); g.px(35, 31, 'p');
    g.ellipse(20, 19, 3, 1.8, 'K'); g.px(19, 18, 'p');
    // cutout
    g.disc(gx, gy, 10.4, 'D');
    g.disc(gx, gy, 9.6, 'X');
    // spokes
    g.rect(gx - 1, gy - 10, 2, 20, 'S'); g.rect(gx - 10, gy - 1, 20, 2, 'S');
    g.rect(gx + 1, gy - 9, 1, 8, 'D'); g.rect(gx + 1, gy + 1, 9, 1, 'D');
    g.px(gx - 1, gy - 8, 's'); g.px(gx - 7, gy - 1, 's');
    // hub
    g.disc(gx, gy, 4.4, 'S'); g.disc(gx, gy, 3.4, 'd'); g.disc(gx, gy, 1.8, 'C'); g.px(gx - 1, gy - 1, 'W');
    g.px(gx, gy, 'D'); g.px(gx - 2, gy - 2, 's');
    // ring bolts
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) / 8 * Math.PI * 2;
      g.px(Math.round(gx + Math.cos(a) * 12.6), Math.round(gy + Math.sin(a) * 12.6), 'P');
    }
    // small gear right
    const sx = 50, sy = 34;
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + 0.2;
      const tx = Math.round(sx + Math.cos(a) * 9.2), ty = Math.round(sy + Math.sin(a) * 9.2);
      g.rect(tx - 1, ty - 1, 2, 2, (Math.cos(a) + Math.sin(a)) < 0 ? 'S' : 'd');
    }
    shadeE(g, sx, sy, 8.2, 8.2, 'd', 'S', 's', 'D');
    g.disc(sx, sy, 3.8, 'X'); g.disc(sx, sy, 2, 'S'); g.px(sx, sy, 'D');
    g.line(sx - 7, sy, sx - 3, sy, 'S', 1); g.line(sx + 3, sy, sx + 7, sy, 'd', 1);
    // scrap panels & plates around base
    g.rr(8, 39, 11, 6, 2, 'C');
    g.rect(9, 39, 6, 1, 'W'); g.rect(16, 42, 3, 3, 'c'); g.px(11, 41, 'S'); g.px(14, 41, 'S'); g.px(17, 40, 'D');
    g.poly([[48, 42], [58, 39], [61, 44], [51, 47]], 'C');
    g.poly([[52, 42], [57, 40], [58, 43], [53, 45]], 'c'); g.px(55, 42, 'S');
    // hazard plate
    g.rr(37, 42, 8, 5, 1, 'p'); g.px(38, 43, 'X'); g.px(39, 44, 'P'); g.px(41, 43, 'X'); g.px(42, 44, 'P'); g.px(43, 43, 'X');
    // bricks, bolts, rubble
    g.rr(22, 44, 6, 4, 1, 'K'); g.px(23, 44, 'k'); g.px(26, 46, 'd'); g.px(24, 47, 'k');
    shadeE(g, 18, 46, 4.5, 3, 'd', 'S', 's', 'D');
    shadeE(g, 64, 44, 4.5, 3.5, 'd', 'S', 's', 'D');
    g.disc(33, 49, 2.4, 'D'); g.px(33, 49, 'S');
    g.px(29, 46, 'P'); g.px(46, 48, 'S'); g.px(62, 37, 'S'); g.px(44, 22, 'S'); g.px(16, 34, 'S');
    g.line(4, 36, 8, 33, 'D', 1); g.px(8, 33, 'S');
  }, { centerGrid: [35, 27], smoke: [49, 18], vent: [50, 29] });
})();
