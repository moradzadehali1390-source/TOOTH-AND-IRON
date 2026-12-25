/* =========================================================================
   TOOTH & IRON — Unit sprites, part A
   ========================================================================= */
(function () {
  'use strict';
  const S = window.Sprites;
  const def = (n, w, h, fn, meta) => S.def(n, w, h, fn, meta);

  /* ------------------------- COMMANDER / FLAG-BEARER ------------------------- */
  def('commander', 28, 28, (g) => {
    // Banner pole
    g.line(5, 3, 5, 26, 'd');
    for (const y of [4, 9, 14, 19, 24]) g.px(5, y, 'S');
    g.rect(4, 1, 2, 3, 'R'); g.px(5, 1, 'H');
    g.rect(4, 0, 2, 1, 'L');
    // Flag (waving, tattered)
    g.poly([[6, 1], [15, 2], [17, 4], [14, 5], [16, 7], [6, 7]], 'F');
    g.rect(13, 2, 2, 1, 'f'); g.rect(14, 3, 2, 2, 'f'); g.rect(13, 5, 2, 2, 'f');
    g.rect(6, 1, 6, 1, 'H');
    // cog emblem on banner
    g.rect(10, 2, 2, 1, 'C'); g.rect(9, 3, 4, 2, 'C'); g.rect(10, 5, 2, 1, 'C');
    g.px(10, 3, 'R'); g.px(11, 4, 'R');
    g.rect(7, 7, 2, 2, 'f'); g.px(11, 7, 'f');
    // Cape (flaring left)
    g.poly([[13, 12], [10, 12], [7, 15], [4, 19], [1, 23], [3, 24], [2, 27], [5, 25], [6, 27],
      [8, 25], [10, 26], [11, 22], [13, 17], [15, 13]], 'F');
    g.line(12, 14, 6, 22, 'f', 1); g.line(10, 16, 4, 24, 'f', 1);
    g.line(11, 13, 8, 16, 'H', 1);
    g.rect(2, 24, 2, 2, 'f'); g.rect(6, 25, 2, 2, 'f'); g.rect(9, 24, 2, 2, 'f');
    // Legs
    g.rect(10, 20, 4, 3, 'c'); g.px(10, 20, 'C'); g.px(11, 20, 'C');
    g.rect(10, 22, 4, 2, 'D'); g.rect(9, 23, 4, 3, 'S'); g.rect(8, 25, 5, 2, 'd'); g.px(9, 24, 's');
    g.rect(15, 20, 4, 3, 'c'); g.px(15, 20, 'C'); g.px(16, 20, 'C');
    g.rect(15, 22, 4, 2, 'D'); g.rect(15, 23, 5, 3, 'S'); g.rect(15, 25, 6, 2, 'd'); g.px(16, 24, 's');
    g.px(10, 22, 'R'); g.px(16, 22, 'R');
    // Left arm holding pole
    g.line(11, 15, 7, 17, 'd', 2); g.rect(5, 16, 3, 2, 'S'); g.px(5, 16, 's');
    // Torso
    g.rr(9, 13, 11, 7, 2, 'C');
    g.rect(11, 13, 4, 1, 'W'); g.px(10, 14, 'W');
    g.rect(18, 15, 2, 4, 'c'); g.rect(11, 19, 8, 1, 'c');
    g.rect(11, 18, 7, 1, 'D');
    // chest cog
    g.rect(13, 15, 3, 1, 'R'); g.rect(12, 16, 5, 2, 'R'); g.rect(13, 18, 3, 1, 'R'); // clipped by belt partly
    g.px(13, 15, 'H'); g.px(14, 16, 'H'); g.px(14, 17, 'P');
    g.px(17, 16, 'S'); g.px(10, 17, 'S');
    // Shoulder pads
    g.rr(8, 12, 5, 4, 1, 'R'); g.rect(9, 12, 3, 1, 'H'); g.px(9, 15, 'r'); g.px(12, 15, 'r');
    g.rr(17, 12, 5, 4, 1, 'R'); g.rect(18, 12, 3, 1, 'H'); g.px(18, 15, 'r'); g.px(20, 14, 'S');
    // Right arm + spark lantern
    g.line(20, 15, 22, 17, 'd', 2); g.rect(21, 17, 3, 2, 'S'); g.px(21, 17, 's');
    g.rect(23, 18, 3, 3, 'R'); g.px(24, 18, 'H'); g.rect(24, 19, 2, 2, 'L'); g.px(24, 19, 'W');
    g.px(23, 20, 'r'); g.px(25, 21, 'r');
    // Head
    g.rr(9, 5, 11, 8, 3, 'C');
    g.rect(11, 5, 5, 1, 'W'); g.px(10, 6, 'W'); g.rect(11, 6, 2, 1, 'C');
    g.rect(19, 8, 1, 4, 'c'); g.rect(12, 12, 6, 1, 'c');
    g.rect(9, 8, 2, 3, 'T'); g.px(9, 8, 'B'); g.px(10, 10, 't');
    g.rr(13, 7, 7, 5, 1, 'D');
    g.rect(14, 8, 5, 3, 'X');
    g.rect(14, 8, 2, 2, 'E'); g.rect(17, 8, 2, 2, 'E');
    g.rect(14, 10, 2, 1, 'e'); g.rect(17, 10, 2, 1, 'e');
    g.px(13, 7, 'S'); g.px(14, 7, 'S'); g.px(19, 7, 'S');
    // Antenna
    g.line(17, 4, 18, 2, 'd'); g.px(18, 1, 'L'); g.px(17, 4, 'S');
  }, { zoom: 1.15 });

  /* ------------------------------ SCOUT / RAMBLER ------------------------------ */
  def('scout', 26, 21, (g) => {
    // wheels
    const wheel = (x, y, r) => {
      g.disc(x, y, r, 'X'); g.disc(x, y, r - 1.1, 'D'); g.disc(x, y, r - 2.4, 'S');
      g.px(x, y, 'X'); g.px(x - 1, y - 2, 's');
    };
    wheel(5, 14, 3.6); wheel(12, 17, 3.7); wheel(21, 14, 3.5);
    // undercarriage
    g.rr(5, 10, 17, 5, 2, 'D'); g.rect(8, 12, 12, 2, 'X');
    // body
    g.rr(7, 5, 14, 8, 3, 'C');
    g.rect(9, 5, 8, 1, 'W'); g.px(8, 6, 'W'); g.rect(8, 6, 2, 1, 'C');
    g.rect(19, 8, 2, 4, 'c'); g.rect(10, 12, 10, 1, 'c');
    // rear armor
    g.rr(5, 7, 4, 5, 1, 'R'); g.rect(6, 7, 3, 1, 'H'); g.px(7, 11, 'r'); g.px(5, 11, 'r');
    // engine block
    g.rect(9, 8, 4, 4, 'T'); g.px(9, 8, 'B'); g.rect(11, 10, 2, 2, 't'); g.px(10, 9, 'B');
    g.px(13, 9, 'D'); g.px(13, 10, 'D');
    // visor + eye
    g.rr(14, 6, 6, 6, 2, 'D');
    g.rect(15, 7, 4, 4, 'X');
    g.rect(16, 8, 2, 2, 'E'); g.rect(16, 10, 2, 1, 'e');
    g.px(14, 6, 'S'); g.px(15, 6, 'S');
    // roof plate + antenna
    g.rr(11, 3, 6, 3, 1, 'R'); g.px(12, 3, 'H'); g.px(13, 3, 'H'); g.px(16, 4, 'r');
    g.line(14, 3, 15, 1, 'd'); g.px(15, 0, 'L');
    // exhaust
    g.rect(6, 4, 2, 3, 'S'); g.px(6, 4, 's'); g.px(7, 4, 'd');
    // front bumper + lamp
    g.rr(20, 10, 3, 4, 1, 'S'); g.px(21, 10, 's');
    g.rect(23, 10, 2, 3, 'D'); g.rect(23, 11, 2, 1, 'L');
    // scratches
    g.px(10, 11, 'c'); g.px(15, 5, 'S');
  });

  /* ---------------------------------- MITE ---------------------------------- */
  def('mite', 14, 11, (g) => {
    // six little legs
    g.line(3, 4, 1, 6, 'D', 1); g.line(3, 6, 1, 8, 'd', 1); g.line(4, 8, 3, 10, 'D', 1);
    g.line(10, 4, 12, 5, 'D', 1); g.line(10, 6, 12, 8, 'd', 1); g.line(9, 8, 10, 10, 'D', 1);
    g.px(1, 6, 'S'); g.px(12, 5, 'S'); g.px(3, 10, 'S'); g.px(10, 10, 'S');
    // body
    g.rr(3, 2, 8, 7, 2, 'C');
    g.rect(4, 2, 5, 1, 'C'); g.rect(4, 8, 5, 1, 'c');
    g.rr(4, 2, 5, 3, 1, 'R'); g.rect(5, 2, 3, 1, 'H'); g.px(4, 4, 'r'); g.px(8, 3, 'r');
    // face + eye
    g.rr(7, 4, 3, 4, 1, 'D'); g.rect(7, 5, 2, 2, 'E'); g.rect(7, 7, 2, 1, 'e');
    // antenna
    g.line(6, 2, 6, 1, 'd'); g.px(6, 0, 'L');
    g.px(5, 5, 'D'); g.px(4, 6, 'D'); g.px(5, 7, 'S');
  }, { zoom: 1.3 });

  /* --------------------------------- STRIDER --------------------------------- */
  def('strider', 26, 28, (g) => {
    // far legs
    g.line(9, 17, 8, 21, 'D', 2); g.line(8, 21, 7, 25, 'D', 2); g.rect(5, 25, 4, 2, 'X');
    g.line(16, 17, 17, 21, 'D', 2); g.line(17, 21, 18, 26, 'D', 2); g.rect(17, 26, 4, 2, 'X');
    // near legs
    g.line(7, 17, 4, 20, 'd', 2); g.rect(3, 20, 3, 2, 'S'); g.line(4, 22, 3, 25, 'd', 2);
    g.rect(1, 25, 5, 2, 'd'); g.px(2, 25, 's'); g.px(1, 26, 'D');
    g.line(17, 17, 20, 20, 'd', 2); g.rect(19, 20, 3, 2, 'S'); g.line(20, 22, 21, 26, 'd', 2);
    g.rect(19, 26, 5, 2, 'd'); g.px(20, 26, 's'); g.px(23, 27, 'D');
    // hips + underbelly
    g.rr(8, 15, 10, 4, 1, 'D'); g.rect(11, 17, 4, 2, 'T'); g.px(11, 18, 'B');
    g.disc(7, 16, 1.8, 'd'); g.px(7, 15, 'S');
    g.disc(17, 16, 1.8, 'd'); g.px(17, 15, 'S');
    // main dome
    g.rr(6, 6, 13, 11, 4, 'C');
    g.rect(8, 6, 7, 1, 'W'); g.px(7, 7, 'W'); g.px(8, 7, 'W');
    g.rect(17, 10, 2, 5, 'c'); g.rect(9, 15, 9, 1, 'c'); g.px(18, 15, 'c');
    // top armor plate
    g.rr(8, 4, 8, 3, 1, 'R'); g.rect(9, 4, 4, 1, 'H'); g.px(8, 6, 'r'); g.px(14, 6, 'r');
    // teal sensor pack
    g.rr(7, 8, 3, 3, 1, 'T'); g.px(8, 8, 'B'); g.px(8, 10, 't');
    // lens
    g.disc(15, 11, 3.7, 'D'); g.px(12, 8, 'S'); g.px(13, 8, 'S');
    g.disc(15, 11, 2.7, 'X');
    g.rect(14, 10, 3, 2, 'E'); g.rect(15, 9, 1, 1, 'E'); g.rect(14, 12, 3, 1, 'e');
    // side gun
    g.rr(17, 12, 4, 4, 1, 'S'); g.px(18, 12, 's');
    g.rect(20, 13, 4, 3, 'd'); g.rect(20, 13, 4, 1, 'S');
    g.rect(23, 12, 2, 5, 'D'); g.px(24, 14, 'H');
    // antenna
    g.line(13, 4, 12, 1, 'd'); g.px(12, 0, 'L'); g.px(13, 4, 'S');
    // rivets
    g.px(10, 9, 'S'); g.px(10, 13, 'S'); g.px(12, 14, 'D'); g.px(8, 9, 'S');
  }, { zoom: 1.2 });

  /* --------------------------------- BULWARK --------------------------------- */
  def('bulwark', 28, 28, (g) => {
    // legs
    g.rr(8, 21, 5, 5, 1, 'D'); g.rr(6, 25, 7, 2, 1, 'D'); g.px(7, 25, 'S'); g.px(8, 25, 's');
    g.rr(13, 21, 5, 6, 1, 'd'); g.rr(12, 25, 8, 3, 1, 'S'); g.rect(13, 25, 4, 1, 's'); g.rect(13, 27, 6, 1, 'd');
    g.rect(13, 23, 1, 2, 'S'); g.px(14, 22, 'X'); g.px(10, 22, 'X');
    // gun poking out below shield
    g.rect(20, 20, 6, 3, 'd'); g.rect(20, 20, 6, 1, 'S'); g.rect(25, 19, 3, 4, 'D'); g.px(27, 20, 'H'); g.px(27, 21, 'L');
    // torso
    g.rr(7, 11, 12, 9, 3, 'C');
    g.rect(8, 11, 5, 1, 'W'); g.px(7, 12, 'W'); g.px(8, 12, 'C');
    g.rect(16, 15, 3, 5, 'c'); g.rect(9, 18, 8, 1, 'c');
    g.rr(8, 19, 10, 3, 1, 'D'); g.rect(12, 19, 4, 2, 'T'); g.px(13, 19, 'B');
    // chest emblem
    g.rr(10, 13, 5, 4, 1, 'R'); g.rect(11, 13, 3, 1, 'H'); g.px(12, 15, 'P'); g.px(10, 16, 'r'); g.px(14, 16, 'r');
    // left pauldron (big)
    g.rr(4, 10, 6, 5, 2, 'R'); g.rect(6, 10, 3, 1, 'H'); g.px(5, 11, 'H');
    g.rect(8, 13, 2, 2, 'r'); g.px(9, 12, 'S'); g.px(5, 14, 'r');
    // left arm
    g.line(6, 15, 5, 17, 'd', 2); g.rr(3, 17, 4, 4, 1, 'S'); g.px(4, 17, 's'); g.rect(4, 20, 3, 2, 'd');
    // head
    g.rr(10, 5, 10, 8, 3, 'C');
    g.rect(12, 5, 5, 1, 'W'); g.px(11, 6, 'W');
    g.rect(18, 8, 2, 4, 'c'); g.rect(12, 12, 6, 1, 'c');
    g.rect(10, 8, 2, 3, 'T'); g.px(10, 8, 'B'); g.px(11, 10, 't');
    g.rr(13, 7, 7, 5, 1, 'D'); g.rect(14, 8, 5, 3, 'X');
    g.rect(14, 8, 2, 2, 'E'); g.rect(17, 8, 2, 2, 'E');
    g.rect(14, 10, 2, 1, 'e'); g.rect(17, 10, 2, 1, 'e');
    g.px(13, 7, 'S'); g.px(14, 7, 'S'); g.px(19, 7, 'S');
    g.line(17, 4, 18, 2, 'd'); g.px(18, 1, 'L'); g.px(17, 4, 'S');
    // right shoulder pad (peeks behind shield)
    g.rr(16, 10, 4, 4, 1, 'R'); g.px(17, 10, 'H');
    // big shield
    g.rr(17, 8, 10, 16, 3, 'S');
    g.rr(18, 9, 8, 14, 2, 'C');
    g.rect(18, 11, 1, 4, 'W'); g.rect(19, 9, 3, 1, 'W');
    g.rect(24, 12, 2, 7, 'c'); g.rect(21, 21, 4, 1, 'c');
    // diagonal team stripe
    for (let y = 9; y <= 22; y++) {
      const cx = 22 - Math.round((y - 15) * 0.55);
      for (let dx = -1; dx <= 1; dx++) {
        const x = cx + dx;
        if (x >= 19 && x <= 25 && g.get(x, y) !== 'c') g.px(x, y, dx === -1 ? 'H' : 'R');
      }
    }
    // central boss
    g.disc(22, 16, 2.2, 'D'); g.disc(22, 16, 1.2, 'S'); g.px(22, 15, 'C');
    // rivets & rim
    for (const [x, y] of [[19, 11], [19, 21], [25, 11], [25, 21], [19, 16], [25, 16]]) g.px(x, y, 'S');
    g.px(18, 9, 's'); g.px(17, 8, 's'); g.px(26, 22, 'd');
  }, { zoom: 1.1 });
})();
