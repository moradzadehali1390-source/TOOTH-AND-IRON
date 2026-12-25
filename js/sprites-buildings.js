/* =========================================================================
   TOOTH & IRON — Structures & props
   ========================================================================= */
(function () {
  'use strict';
  const S = window.Sprites;
  const def = (n, w, h, fn, meta) => S.def(n, w, h, fn, meta);

  /* ------------------------------ COMMAND CORE ------------------------------ */
  def('core', 46, 45, (g) => {
    // side pipes
    g.line(7, 21, 4, 26, 'T', 2); g.line(4, 26, 4, 35, 'T', 2); g.px(3, 23, 'B'); g.px(4, 30, 'B'); g.px(3, 34, 't');
    g.line(38, 22, 41, 27, 'T', 2); g.line(41, 27, 41, 35, 'T', 2); g.px(42, 25, 'B'); g.px(41, 31, 'B'); g.px(42, 34, 't');
    // base pad
    g.rr(3, 36, 40, 8, 2, 'd');
    g.rect(6, 36, 14, 1, 'S'); g.rect(26, 36, 12, 1, 'S');
    for (let i = 0; i < 7; i++) {
      const x = 6 + i * 5;
      g.rect(x, 40, 3, 3, i % 2 === 0 ? 'P' : 'X');
    }
    for (const x of [4, 12, 22, 30, 38]) g.px(x, 38, 'S');
    g.rect(4, 42, 38, 1, 'D');
    // main hull
    g.rr(7, 12, 32, 26, 6, 'C');
    g.rect(11, 12, 6, 1, 'W'); g.rect(10, 13, 3, 1, 'W'); g.px(9, 14, 'W');
    g.rect(35, 18, 3, 14, 'c'); g.rect(12, 35, 24, 2, 'c'); g.px(34, 34, 'c');
    // skirt seam
    g.rect(10, 33, 26, 1, 'D'); g.px(14, 33, 'S'); g.px(23, 33, 'S'); g.px(32, 33, 'S');
    // side armor panels
    g.rr(8, 16, 7, 9, 2, 'R');
    g.rect(9, 16, 4, 1, 'H'); g.px(8, 17, 'H'); g.rect(12, 22, 3, 2, 'r'); g.px(9, 24, 'r');
    g.px(10, 19, 'S'); g.px(11, 23, 'S');
    g.rr(31, 16, 7, 9, 2, 'R');
    g.rect(32, 16, 4, 1, 'H'); g.px(31, 17, 'H'); g.rect(35, 22, 3, 2, 'r'); g.px(32, 24, 'r');
    g.px(33, 19, 'S'); g.px(34, 23, 'S');
    // vents
    for (const y of [29, 31, 33]) { g.rect(11, y, 5, 1, 'D'); g.rect(30, y, 5, 1, 'D'); }
    // dome housing
    g.rr(13, 8, 20, 9, 4, 'C');
    g.rect(16, 8, 7, 1, 'W'); g.px(15, 9, 'W');
    g.rect(30, 11, 3, 4, 'c'); g.rect(17, 16, 13, 1, 'c');
    g.rect(22, 10, 2, 2, 'D');
    // dome gear emblem
    g.rect(22, 9, 3, 1, 'R'); g.rect(21, 10, 5, 1, 'R'); g.rect(22, 11, 3, 1, 'R');
    g.px(23, 10, 'P'); g.px(22, 9, 'H'); g.px(24, 9, 'H');
    g.px(15, 11, 'S'); g.px(30, 11, 'S'); g.px(15, 15, 'S'); g.px(30, 15, 'S');
    // chimneys
    g.rr(9, 5, 5, 11, 1, 'd'); g.rect(10, 5, 1, 9, 'S'); g.rect(13, 7, 1, 8, 'D');
    g.rr(8, 3, 7, 3, 1, 'd'); g.rect(9, 3, 5, 1, 'S'); g.rect(10, 4, 3, 1, 'X');
    g.rect(9, 11, 5, 2, 'R'); g.px(10, 11, 'H');
    g.rr(32, 6, 5, 11, 1, 'd'); g.rect(33, 6, 1, 9, 'S'); g.rect(36, 8, 1, 8, 'D');
    g.rr(31, 4, 7, 3, 1, 'd'); g.rect(32, 4, 5, 1, 'S'); g.rect(33, 5, 3, 1, 'X');
    g.rect(32, 12, 5, 2, 'R'); g.px(33, 12, 'H');
    // pipes dome -> chimneys
    g.line(14, 12, 9, 13, 'T', 2); g.px(12, 12, 'B'); g.px(12, 13, 'B');
    g.line(32, 14, 36, 14, 'T', 2); g.px(34, 14, 'B');
    // antennas + beacon
    g.line(15, 8, 13, 4, 'd'); g.px(13, 3, 'L'); g.px(12, 2, 'L'); g.px(15, 8, 'S');
    g.line(31, 8, 33, 4, 'd'); g.px(33, 3, 'L'); g.px(34, 2, 'L'); g.px(31, 8, 'S');
    g.rr(21, 5, 5, 3, 1, 'D'); g.rect(22, 4, 3, 2, 'L'); g.px(22, 4, 'W'); g.px(24, 4, 'H');
    // reactor cavity
    g.disc(23, 25, 9.6, 'd');
    g.disc(23, 25, 8.7, 'S'); g.px(17, 20, 's'); g.px(16, 22, 's'); g.px(18, 19, 's');
    g.disc(23, 25, 7.8, 'D');
    g.disc(23, 25, 5.8, 'X');
    g.disc(23, 25, 4.4, 'e');
    g.disc(23, 25, 3.2, 'E');
    g.rect(21, 23, 2, 1, 'W'); g.px(22, 24, 'W'); g.px(21, 22, 'E'); g.px(25, 26, 'B');
    // reactor bolts
    for (let i = 0; i < 8; i++) {
      const a = (i + 0.5) / 8 * Math.PI * 2;
      g.px(Math.round(23 + Math.cos(a) * 6.9), Math.round(25 + Math.sin(a) * 6.9), 'P');
    }
    // clamps
    g.rr(21, 14, 5, 3, 1, 'S'); g.px(22, 14, 's');
    g.rr(21, 33, 5, 3, 1, 'S'); g.px(22, 35, 'd');
    g.rr(13, 24, 3, 5, 1, 'S'); g.px(13, 25, 's');
    g.rr(31, 24, 3, 5, 1, 'S'); g.px(32, 25, 's');
    // hazard chevrons on reactor edge
    g.px(17, 29, 'P'); g.px(18, 30, 'P'); g.px(29, 29, 'P'); g.px(28, 30, 'P');
    // scratches & rivets
    g.px(9, 30, 'c'); g.px(20, 35, 'D'); g.px(26, 35, 'D'); g.px(36, 29, 'r');
  }, { zoom: 0.92, smokeL: [10, 2], smokeR: [33, 3], core: [23, 25], beacon: [23, 4] });

  /* ------------------------------ SCRAP FURNACE ------------------------------ */
  def('furnace', 26, 27, (g) => {
    // base pad
    g.rr(2, 21, 22, 5, 2, 'd');
    g.rect(4, 21, 7, 1, 'S'); g.rect(15, 21, 6, 1, 'S');
    for (let i = 0; i < 4; i++) g.rect(5 + i * 4, 23, 3, 2, i % 2 === 0 ? 'P' : 'X');
    // pipes
    g.line(6, 13, 3, 17, 'T', 2); g.line(3, 17, 3, 22, 'T', 2); g.px(4, 14, 'B'); g.px(2, 19, 'B');
    g.line(20, 19, 23, 20, 't', 2);
    // boiler shell
    g.rr(5, 10, 15, 12, 3, 'R');
    g.rect(6, 10, 6, 1, 'H'); g.px(6, 11, 'H');
    g.rect(17, 15, 3, 6, 'r'); g.rect(7, 20, 12, 2, 'r');
    // cream face plate
    g.rr(7, 13, 10, 8, 2, 'C');
    g.rect(8, 13, 4, 1, 'W'); g.px(7, 14, 'W');
    g.rect(15, 15, 1, 4, 'c'); g.rect(9, 20, 7, 1, 'c');
    // fire door
    g.rr(9, 15, 6, 6, 2, 'D');
    g.rect(10, 16, 4, 5, 'X');
    g.rect(10, 18, 4, 3, 'l');
    g.rect(10, 17, 4, 1, 'l');
    g.rect(11, 19, 2, 2, 'L'); g.px(11, 18, 'L'); g.px(10, 20, 'L'); g.px(13, 20, 'L');
    g.px(11, 19, 'W'); g.px(12, 18, 'H');
    // grate bars
    g.px(11, 17, 'D'); g.px(13, 17, 'D'); g.px(12, 20, 'D');
    // rivets
    g.px(8, 14, 'S'); g.px(15, 14, 'S'); g.px(8, 19, 'S'); g.px(15, 19, 'S');
    // chimney
    g.rr(15, 3, 5, 11, 1, 'd'); g.rect(16, 4, 1, 8, 'S'); g.rect(19, 6, 1, 7, 'D');
    g.rr(14, 2, 7, 3, 1, 'd'); g.rect(15, 2, 5, 1, 'S'); g.rect(16, 3, 3, 1, 'X');
    g.rect(15, 8, 5, 2, 'R'); g.px(16, 8, 'H');
    // side gear
    g.disc(21, 17, 2.6, 'D'); g.px(21, 13, 'D'); g.px(25, 17, 'D'); g.px(17, 17, 'D'); g.px(21, 21, 'D');
    g.disc(21, 17, 1.5, 'S'); g.px(21, 17, 'X'); g.px(20, 16, 's');
    // scrap bucket
    g.rr(1, 18, 4, 3, 1, 'd'); g.px(2, 18, 'S'); g.px(3, 17, 'P'); g.px(2, 16, 'C');
    g.px(8, 10, 'S'); g.px(12, 12, 'c'); g.px(6, 15, 'r');
  }, { zoom: 1.15, smoke: [17, 1], fire: [12, 19] });

  /* -------------------------------- ARC TURRET -------------------------------- */
  def('turret', 22, 24, (g) => {
    // base pad
    g.rr(3, 17, 16, 6, 2, 'D');
    g.rect(5, 17, 6, 1, 'S'); g.px(14, 17, 'S');
    for (let i = 0; i < 4; i++) g.rect(6 + i * 3, 20, 2, 2, i % 2 === 0 ? 'P' : 'X');
    for (const x of [4, 17]) g.px(x, 19, 'S');
    // cable
    g.line(7, 15, 5, 18, 'T', 1); g.px(6, 17, 'B');
    // pillar
    g.rr(8, 12, 6, 6, 1, 'd');
    g.rect(9, 12, 1, 4, 'S'); g.rect(12, 14, 2, 3, 'D');
    g.rect(8, 15, 6, 2, 'R'); g.px(9, 15, 'H'); g.px(13, 16, 'r');
    // side fins
    g.rr(3, 10, 3, 4, 1, 'S'); g.px(4, 10, 's'); g.px(3, 13, 'd');
    g.rr(16, 10, 3, 4, 1, 'S'); g.px(17, 10, 's'); g.px(18, 13, 'd');
    // head housing
    g.rr(6, 7, 10, 6, 2, 'D');
    g.rect(7, 7, 4, 1, 'S');
    g.rect(6, 9, 2, 3, 'R'); g.px(6, 9, 'H');
    g.rect(14, 9, 2, 3, 'R'); g.px(15, 11, 'r');
    // coil orb
    g.disc(11, 8, 3.1, 'S'); g.px(8, 6, 's');
    g.disc(11, 8, 2.3, 'T'); g.px(10, 6, 'B');
    g.disc(11, 8, 1.5, 'E'); g.px(11, 7, 'W'); g.px(10, 9, 'e');
    // antenna
    g.line(6, 9, 4, 5, 'd'); g.px(4, 4, 'L'); g.px(5, 5, 'L'); g.px(6, 9, 'S');
    g.px(12, 12, 'S'); g.px(10, 12, 'S');
  }, { zoom: 1.2, coil: [11, 8] });

  /* ------------------------------- REPAIR DEPOT ------------------------------- */
  def('depot', 28, 25, (g) => {
    // platform
    g.ellipse(14, 19, 12, 4.4, 'd');
    g.ellipse(14, 18.4, 11, 3.4, 'D');
    g.ellipse(14, 18, 5.6, 2.4, 'T'); g.px(9, 17, 'B'); g.px(19, 17, 't');
    // heal cross on pad
    g.rect(13, 15, 2, 6, 'V'); g.rect(11, 17, 6, 2, 'V');
    g.px(13, 17, 'W'); g.px(12, 18, 'v'); g.px(15, 19, 'v');
    // hazard ticks around rim
    for (const [x, y] of [[4, 20], [8, 22], [14, 23], [20, 22], [24, 20], [17, 21], [11, 21]]) g.px(x, y, 'P');
    // gantry post
    g.rr(2, 4, 5, 15, 1, 'd');
    g.rect(3, 4, 1, 13, 'S'); g.rect(5, 8, 1, 9, 'D');
    g.rect(2, 11, 5, 2, 'R'); g.px(3, 11, 'H');
    g.rr(1, 17, 7, 3, 1, 'D'); g.px(2, 17, 'S'); g.px(6, 17, 'S');
    // top gantry arm
    g.rr(4, 3, 19, 3, 1, 'S');
    g.rect(5, 3, 15, 1, 's'); g.rect(6, 5, 14, 1, 'd');
    g.rect(14, 3, 2, 3, 'R'); g.px(14, 3, 'H');
    // hanging repair tool
    g.rect(18, 6, 2, 2, 'D'); g.px(17, 7, 'T');
    g.rr(16, 8, 5, 6, 1, 'R'); g.rect(17, 8, 2, 1, 'H'); g.px(19, 12, 'r');
    g.rect(17, 10, 3, 2, 'D'); g.px(18, 10, 'V');
    g.rect(17, 14, 3, 2, 'D'); g.rect(18, 15, 1, 2, 'V'); g.px(17, 16, 'v'); g.px(19, 16, 'v');
    g.px(16, 10, 'S'); g.px(16, 12, 'S');
    // flag pole
    g.line(24, 0, 24, 6, 'd'); g.px(23, 0, 'L');
    g.rect(25, 1, 3, 2, 'R'); g.px(25, 1, 'H'); g.px(27, 2, 'r');
    // crates
    g.rr(21, 15, 5, 4, 1, 'C'); g.rect(23, 15, 1, 4, 'S'); g.px(22, 15, 'W'); g.px(25, 18, 'c');
    g.rr(24, 18, 3, 2, 1, 'R'); g.px(24, 18, 'H');
  }, { zoom: 1.15, heal: [18, 15] });

  /* ------------------------------- SCRAP CRATE ------------------------------- */
  def('crate', 16, 16, (g) => {
    g.rr(2, 5, 12, 9, 1, 'c');
    g.rect(3, 4, 10, 2, 'C'); g.rect(4, 4, 4, 1, 'W');
    g.rect(3, 12, 10, 2, 'c'); g.px(12, 13, 'D');
    // metal bands
    g.rect(7, 4, 2, 10, 'S'); g.px(7, 4, 's'); g.px(8, 6, 's'); g.px(7, 10, 'd');
    g.rect(3, 8, 10, 1, 'd'); g.px(4, 8, 'S');
    // corners
    g.rr(2, 4, 3, 3, 1, 'd'); g.px(2, 4, 'S'); g.px(3, 4, 's');
    g.rr(11, 4, 3, 3, 1, 'd'); g.px(12, 4, 's');
    g.px(2, 13, 'D'); g.px(13, 13, 'D');
    // gear emblem
    g.disc(8, 10, 2.2, 'R'); g.px(8, 8, 'R'); g.px(6, 10, 'R'); g.px(10, 10, 'R'); g.px(8, 12, 'R');
    g.px(8, 10, 'D'); g.px(7, 9, 'H');
    // hazard strip
    g.px(4, 13, 'P'); g.px(11, 13, 'P'); g.px(5, 13, 'X'); g.px(10, 13, 'X');
  }, { zoom: 1.3 });
})();
