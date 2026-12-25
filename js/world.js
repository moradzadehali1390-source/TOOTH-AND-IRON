/* =========================================================================
   TOOTH & IRON — World layout, collision and A* pathfinding
   ========================================================================= */
(function (global) {
  'use strict';
  const TI = global.TI = global.TI || {};
  const W = 2400, H = 1560, CELL = 40, COLS = 60, ROWS = 39;
  const CENTER = { x: 1200, y: 780 };
  const BASES = [{ x: 330, y: 1210 }, { x: 2070, y: 350 }];

  const SPRITE_DIMS = {
    pool: [56, 42, 22], ruin: [46, 29, 14], rock_a: [42, 30, 15], rock_b: [30, 22, 11], heap: [70, 54, 27],
  };

  function mkObs(type, x, y, r, pair = true) {
    const dims = SPRITE_DIMS[type];
    const o = { type, x, y, r, sprite: type, gw: dims[0], gh: dims[1], cgy: dims[2] };
    const out = [o];
    if (pair) out.push(Object.assign({}, o, { x: W - x, y: H - y }));
    return out;
  }

  const obstacles = [];
  function add(...arr) { for (const o of arr) obstacles.push(o); }
  add(...mkObs('heap', 1200, 780, 64, false));
  add(...mkObs('pool', 520, 770, 48));
  add(...mkObs('pool', 1360, 1150, 48));
  add(...mkObs('ruin', 620, 1035, 38));
  add(...mkObs('ruin', 860, 560, 38));
  add(...mkObs('rock_a', 225, 905, 40));
  add(...mkObs('rock_a', 945, 1415, 40));
  add(...mkObs('rock_a', 230, 330, 40));
  add(...mkObs('rock_b', 1680, 1225, 31));
  add(...mkObs('rock_b', 1180, 1030, 30));
  add(...mkObs('rock_b', 330, 620, 31));
  obstacles.forEach((o, i) => { o.id = i; });

  // Neutral scrap crates (5 symmetric pairs)
  const CRATE_SPOTS = [
    [1070, 900], [700, 700], [1530, 1120], [540, 480], [990, 760],
  ];
  const crateSpots = [];
  for (const [x, y] of CRATE_SPOTS) {
    crateSpots.push({ x, y });
    crateSpots.push({ x: W - x, y: H - y });
  }

  // ---------- Grid ----------
  const staticBlocked = new Uint8Array(COLS * ROWS);
  const dynCount = new Int16Array(COLS * ROWS);
  const gridBlocked = new Uint8Array(COLS * ROWS);

  (function buildStaticGrid() {
    for (let cy = 0; cy < ROWS; cy++) {
      for (let cx = 0; cx < COLS; cx++) {
        const x = cx * CELL + CELL / 2, y = cy * CELL + CELL / 2;
        let b = 0;
        if (x < 34 || x > W - 34 || y < 34 || y > H - 34) b = 1;
        for (const o of obstacles) {
          const rr = o.r + 15;
          const dx = x - o.x, dy = y - o.y;
          if (dx * dx + dy * dy < rr * rr) { b = 1; break; }
        }
        staticBlocked[cy * COLS + cx] = b;
        gridBlocked[cy * COLS + cx] = b;
      }
    }
  })();

  const cellOf = (x, y) => {
    const cx = Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL)));
    const cy = Math.max(0, Math.min(ROWS - 1, Math.floor(y / CELL)));
    return [cx, cy];
  };

  function refreshCell(cx, cy) {
    if (cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS) return;
    const i = cy * COLS + cx;
    gridBlocked[i] = (staticBlocked[i] || dynCount[i] > 0) ? 1 : 0;
  }

  function markStructure(st) {
    const r = (st.r || st.radius) + 8;
    const x0 = Math.max(0, Math.floor((st.x - r) / CELL)), x1 = Math.min(COLS - 1, Math.floor((st.x + r) / CELL));
    const y0 = Math.max(0, Math.floor((st.y - r) / CELL)), y1 = Math.min(ROWS - 1, Math.floor((st.y + r) / CELL));
    st._cells = [];
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const px = cx * CELL + CELL / 2, py = cy * CELL + CELL / 2;
      const dx = px - st.x, dy = py - st.y;
      if (dx * dx + dy * dy <= r * r) {
        dynCount[cy * COLS + cx]++;
        st._cells.push(cy * COLS + cx);
        refreshCell(cx, cy);
      }
    }
  }
  function unmarkStructure(st) {
    if (!st._cells) return;
    for (const i of st._cells) {
      dynCount[i] = Math.max(0, dynCount[i] - 1);
      const cx = i % COLS, cy = (i / COLS) | 0;
      refreshCell(cx, cy);
    }
    st._cells = null;
  }
  function clearDynamicGrid() {
    dynCount.fill(0); gridBlocked.set(staticBlocked);
  }

  // ---------- Geometry helpers ----------
  function insideBounds(x, y, margin = 26) {
    return x >= margin && y >= margin && x <= W - margin && y <= H - margin;
  }
  function hitObstacle(x, y, r) {
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      const dx = x - o.x, dy = y - o.y, rr = r + o.r;
      if (dx * dx + dy * dy < rr * rr) return o;
    }
    return null;
  }
  function circleFreeOfObstacles(x, y, r, margin = 26) {
    if (!insideBounds(x, y, margin)) return false;
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      const dx = x - o.x, dy = y - o.y, rr = r + o.r + 2;
      if (dx * dx + dy * dy < rr * rr) return false;
    }
    return true;
  }
  function blockObstacleCircle(u) {
    // hard resolve map bounds + obstacles; returns true if collided
    let hit = false;
    if (u.x < 24 + u.r) { u.x = 24 + u.r; hit = true; }
    if (u.x > W - 24 - u.r) { u.x = W - 24 - u.r; hit = true; }
    if (u.y < 24 + u.r) { u.y = 24 + u.r; hit = true; }
    if (u.y > H - 24 - u.r) { u.y = H - 24 - u.r; hit = true; }
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      const dx = u.x - o.x, dy = u.y - o.y, rr = u.r + o.r + 1;
      const d2 = dx * dx + dy * dy;
      if (d2 < rr * rr) {
        const d = Math.sqrt(d2) || 0.001;
        u.x = o.x + dx / d * rr; u.y = o.y + dy / d * rr;
        hit = true;
      }
    }
    return hit;
  }

  // Greedy line-of-walk check used for path smoothing & direct movement
  function lineWalkable(x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return true;
    const steps = Math.ceil(dist / 16);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = x0 + dx * t, y = y0 + dy * t;
      if (!insideBounds(x, y, 38)) return false;
      const [cx, cy] = cellOf(x, y);
      if (gridBlocked[cy * COLS + cx]) {
        // allow near start/goal only
        if (t > 0.12 && t < 0.88) return false;
      }
      if (hitObstacle(x, y, 9)) return false;
    }
    return true;
  }

  // ---------- A* ----------
  const openHeap = []; // reused arrays with generation stamped nodes
  const gScore = new Float32Array(COLS * ROWS);
  const fScore = new Float32Array(COLS * ROWS);
  const cameFrom = new Int32Array(COLS * ROWS);
  const stamp = new Int32Array(COLS * ROWS);
  const closed = new Int32Array(COLS * ROWS);
  let gen = 0;

  function heapPush(node, f) {
    let i = openHeap.length;
    openHeap.push(node);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (fScore[openHeap[p]] <= f) break;
      openHeap[i] = openHeap[p]; i = p;
    }
    openHeap[i] = node;
  }
  function heapPop() {
    const top = openHeap[0];
    const last = openHeap.pop();
    if (openHeap.length) {
      let i = 0;
      const n = openHeap.length;
      const lf = fScore[last];
      while (true) {
        let l = i * 2 + 1, r = l + 1, m = i, bestF = lf;
        if (l < n && fScore[openHeap[l]] < bestF) { m = l; bestF = fScore[openHeap[l]]; }
        if (r < n && fScore[openHeap[r]] < bestF) { m = r; }
        if (m === i) break;
        openHeap[i] = openHeap[m]; i = m;
      }
      openHeap[i] = last;
    }
    return top;
  }

  function nearestOpenCell(cx, cy, allowGoal) {
    if (!gridBlocked[cy * COLS + cx]) return [cx, cy];
    for (let rad = 1; rad <= 6; rad++) {
      let best = null, bestD = 1e9;
      for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
        if (!gridBlocked[ny * COLS + nx]) {
          const d = dx * dx + dy * dy;
          if (d < bestD) { bestD = d; best = [nx, ny]; }
        }
      }
      if (best) return best;
    }
    return [cx, cy];
  }

  function findPath(sx, sy, tx, ty) {
    tx = Math.max(36, Math.min(W - 36, tx)); ty = Math.max(36, Math.min(H - 36, ty));
    if (lineWalkable(sx, sy, tx, ty)) return [{ x: tx, y: ty }];
    let [scx, scy] = cellOf(sx, sy);
    let [gcx, gcy] = cellOf(tx, ty);
    const startI = scy * COLS + scx;
    [gcx, gcy] = nearestOpenCell(gcx, gcy, true);
    const goalI = gcy * COLS + gcx;
    if (startI === goalI) return [{ x: tx, y: ty }];
    gen++;
    openHeap.length = 0;
    gScore[startI] = 0;
    const h = (i) => {
      const cx = i % COLS, cy = (i / COLS) | 0;
      const dx = Math.abs(cx - gcx), dy = Math.abs(cy - gcy);
      return (dx + dy) + (1.4142 - 2) * Math.min(dx, dy);
    };
    fScore[startI] = h(startI);
    stamp[startI] = gen; closed[startI] = 0; cameFrom[startI] = -1;
    heapPush(startI, fScore[startI]);
    let found = false;
    let iter = 0;
    const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
    while (openHeap.length && iter++ < 4000) {
      const cur = heapPop();
      if (closed[cur] === gen) continue;
      closed[cur] = gen;
      if (cur === goalI) { found = true; break; }
      const cx = cur % COLS, cy = (cur / COLS) | 0;
      for (const [dx, dy, cost] of DIRS) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
        const ni = ny * COLS + nx;
        if (ni !== goalI && gridBlocked[ni]) continue;
        if (ni === goalI && gridBlocked[ni] && false) continue;
        if (dx && dy) {
          // prevent corner cutting
          if (gridBlocked[cy * COLS + nx] || gridBlocked[ny * COLS + cx]) continue;
        }
        if (closed[ni] === gen) continue;
        const tentative = gScore[cur] + cost;
        if (stamp[ni] !== gen || tentative < gScore[ni]) {
          stamp[ni] = gen; gScore[ni] = tentative; cameFrom[ni] = cur;
          fScore[ni] = tentative + h(ni);
          heapPush(ni, fScore[ni]);
        }
      }
    }
    if (!found) {
      // fallback: nearest open cell path failed -> limited direct line
      return [{ x: tx, y: ty }];
    }
    const cells = [];
    let cur = goalI, guard = 0;
    while (cur !== -1 && guard++ < 3000) {
      cells.push(cur);
      if (cur === startI) break;
      cur = cameFrom[cur];
    }
    cells.reverse();
    const pts = cells.map(i => ({ x: (i % COLS) * CELL + CELL / 2, y: ((i / COLS) | 0) * CELL + CELL / 2 }));
    // replace final point with real goal if accessible from previous waypoint
    pts[0] = { x: sx, y: sy };
    if (pts.length > 1) {
      const last = pts[pts.length - 1];
      if (Math.hypot(last.x - tx, last.y - ty) < 46) pts[pts.length - 1] = { x: tx, y: ty };
    }
    // string pulling
    const smooth = [pts[0]];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && !lineWalkable(pts[i].x, pts[i].y, pts[j].x, pts[j].y)) j--;
      smooth.push(pts[j]);
      i = j;
    }
    smooth.shift();
    return smooth;
  }

  function findFreeSpot(x, y, r, extraCheck) {
    if (circleFreeOfObstacles(x, y, r, 34) && (!extraCheck || extraCheck(x, y))) return { x, y };
    for (let rad = 18; rad <= 260; rad += 16) {
      const steps = Math.max(8, Math.floor(rad / 10));
      const off = Math.random() * Math.PI * 2;
      for (let k = 0; k < steps; k++) {
        const a = off + k / steps * Math.PI * 2;
        const nx = x + Math.cos(a) * rad, ny = y + Math.sin(a) * rad;
        if (circleFreeOfObstacles(nx, ny, r, 34) && (!extraCheck || extraCheck(nx, ny))) return { x: nx, y: ny };
      }
    }
    return { x, y };
  }

  TI.World = {
    w: W, h: H, cell: CELL, cols: COLS, rows: ROWS, center: CENTER, bases: BASES,
    obstacles, crateSpots, staticBlocked, dynCount, gridBlocked,
    cellOf, markStructure, unmarkStructure, clearDynamicGrid,
    insideBounds, hitObstacle, circleFreeOfObstacles, blockObstacleCircle,
    lineWalkable, findPath, findFreeSpot, nearestOpenCell,
  };
})(typeof window !== 'undefined' ? window : globalThis);
