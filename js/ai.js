/* =========================================================================
   TOOTH & IRON — Legion AI tactician
   Economy planning, base building, attack waves, defense recall & commander
   ========================================================================= */
(function (global) {
  'use strict';
  const TI = global.TI, G = TI.Game, W = TI.World, C = TI.CORE, VC = TI.COMMANDER;

  function norm(x, y) { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; }

  TI.initAI = function (game, teamIdx, difficultyKey) {
    const diff = TI.DIFFICULTIES[difficultyKey] || TI.DIFFICULTIES.veteran;
    const team = G.teams[teamIdx];
    team.isAI = true;
    team.ai = {
      diff, thinkT: 0.35, buildCD: 0.8 + (teamIdx === 1 ? 0.6 : 0),
      planIdx: 0, plan: diff.plan.slice(),
      waves: 0, waveTimer: diff.firstWave, waitT: 0,
      attacking: false, launchedArmy: 0, waveStartT: 0, attackPoint: null,
      defending: false, defendUntil: 0, defendPoint: null,
      goal: null, goalT: 0, surgeTryT: 0, fallbackSaves: 0, lastCmdOrder: '',
    };
    return team.ai;
  };

  function homePoint(t) {
    const core = G.teams[t].core;
    const base = W.bases[t];
    const dir = norm(W.center.x - base.x, W.center.y - base.y);
    return { x: core.x + dir.x * 165, y: core.y + dir.y * 165 };
  }

  function countArmy(t) {
    let n = 0, power = 0;
    for (const u of G.units) {
      if (!u.alive || u.team !== t || u.isCommander) continue;
      n++; power += TI.POWER(u.type);
    }
    return { n, power };
  }

  function findThreats(t, radius) {
    const core = G.teams[t].core;
    const list = [];
    for (const u of G.units) {
      if (!u.alive || u.team === t) continue;
      if (G.isStealthed(u)) continue;
      if (Math.hypot(u.x - core.x, u.y - core.y) <= radius) list.push(u);
    }
    return list;
  }

  function tryBuild(t, type, preferAngle, radiusStart) {
    const B = TI.BUILDINGS[type];
    const core = G.teams[t].core;
    const base = W.bases[t];
    const dirC = Math.atan2(W.center.y - base.y, W.center.x - base.x);
    const opts = [];
    // ring around core
    for (let ring = 0; ring < 4; ring++) {
      const rad = (radiusStart || 84) + ring * 34;
      const steps = 10 + ring * 4;
      for (let i = 0; i < steps; i++) {
        const a = preferAngle + (i / steps) * Math.PI * 2;
        opts.push({ x: Math.round((core.x + Math.cos(a) * rad) / 8) * 8, y: Math.round((core.y + Math.sin(a) * rad) / 8) * 8 });
      }
    }
    // around other own structures
    for (const st of G.structures) {
      if (!st.alive || st.team !== t || st === core) continue;
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2 + 0.4;
        const rad = st.r + B.radius + 26;
        opts.push({ x: Math.round((st.x + Math.cos(a) * rad) / 8) * 8, y: Math.round((st.y + Math.sin(a) * rad) / 8) * 8 });
      }
    }
    // slight noise on order of outer candidates for variety
    for (const p of opts) {
      if (G.canPlace(t, type, p.x, p.y).ok) return p;
    }
    return null;
  }

  function buildStructure(t, type, ai) {
    const B = TI.BUILDINGS[type];
    const team = G.teams[t];
    const core = team.core;
    if (G.countType(t, type) >= B.limit) return false;
    if (team.scrap + 0.001 < B.cost) return false;
    const base = W.bases[t];
    const toCenter = Math.atan2(W.center.y - base.y, W.center.x - base.x);
    // furnace away from the front (behind/side of core), turret toward front, depot to the side
    let pref = toCenter;
    if (type === 'furnace') pref = toCenter + Math.PI + (Math.random() - 0.5) * 1.2;
    else if (type === 'turret') pref = toCenter + (Math.random() - 0.5) * 1.1;
    else pref = toCenter + (Math.random() < 0.5 ? -1 : 1) * 1.15;
    const p = tryBuild(t, type, pref, type === 'turret' ? 92 : 82);
    if (!p) return false;
    team.scrap -= B.cost;
    G.createStructure(t, type, p.x, p.y, false);
    team.stats.buildingsBuilt++;
    G.ringFx(p.x, p.y, 8, B.radius + 18, t === 0 ? '#ffd27a' : '#8ff0ff', 0.3, 2);
    G.sfx('build', p.x, p.y);
    return true;
  }

  function think(t, ai) {
    const team = G.teams[t], core = team.core, diff = ai.diff;
    if (!core || !core.alive) return;
    if (ai.buildCD > 0) return; // just built something recently; keep saving
    const mins = G.matchTime / 60;

    // --- desired building counts ---
    let wantFurnace = 1 + Math.floor(mins * 0.9) + (ai.waves >= 1 ? 1 : 0) + (ai.waves >= 4 ? 1 : 0);
    wantFurnace = Math.min(diff.maxFurnace, Math.max(1, wantFurnace));
    const hurt = core.hp < core.maxHp * 0.8;
    let wantTurret = (ai.waves >= 1 || mins > 0.7 || hurt ? 1 : 0) + Math.floor(ai.waves / 2) + (hurt ? 1 : 0) + (diff.key === 'warlord' ? 1 : 0);
    wantTurret = Math.min(diff.maxTurret, wantTurret);
    const army = countArmy(t);
    let wantDepot = (army.n >= 8 || ai.waves >= 2) ? 1 : 0;
    if ((army.n >= 15 || ai.waves >= 4) && diff.key !== 'rookie') wantDepot = 2;

    // --- build priority: furnace first, then turrets/depots ---
    const order = [];
    if (G.countType(t, 'furnace') < wantFurnace) order.push(['furnace', 4]);
    if (G.countType(t, 'turret') < wantTurret && hurt) order.push(['turret', 6]);
    if (G.countType(t, 'depot') < wantDepot) order.push(['depot', 14]);
    if (G.countType(t, 'turret') < wantTurret) order.push(['turret', 16]);
    let savingFor = null;
    for (const [type, reserve] of order) {
      const B = TI.BUILDINGS[type];
      if (team.scrap >= B.cost + reserve) {
        if (buildStructure(t, type, ai)) { ai.buildCD = 0.9 + diff.think * 1.2; return; }
      } else if (!savingFor) {
        savingFor = { type, need: B.cost + reserve };
      }
    }

    // --- training queue ---
    // While saving up for a wanted structure, throttle training so scrap is not
    // drained by a deep queue: keep a token unit in production and bank the rest.
    const queueCap = savingFor ? Math.min(team.queueLimit, diff.key === 'warlord' ? 2 : 1) : team.queueLimit;
    let guard = 0;
    while (team.queue.length < queueCap && guard++ < 6) {
      const entry = ai.plan[ai.planIdx % ai.plan.length];
      // building entries inside the plan
      if (TI.BUILDINGS[entry]) {
        ai.planIdx++;
        if (entry === 'furnace' && G.countType(t, 'furnace') < wantFurnace && team.scrap >= TI.BUILDINGS.furnace.cost + 4) {
          if (buildStructure(t, 'furnace', ai)) { ai.buildCD = 1.2 + diff.think; return; }
        }
        continue;
      }
      const D = TI.UNITS[entry];
      if (savingFor && team.scrap - D.cost < savingFor.need * 0.5) {
        // keep at least half of the structure's price banked: skip training until the
        // leftover scrap can pay for the unit without stalling the build-up
        break;
      }
      const res = G.canEnqueue(t, entry);
      if (res.ok) {
        G.enqueueUnit(t, entry, true);
        ai.planIdx++;
        continue;
      }
      if (res.reason && res.reason.indexOf('scrap') >= 0) {
        // saving up for the planned unit; if the plan is stuck on something very expensive
        // while the queue is empty, fall through to the next plan entry we can afford now
        if (team.queue.length === 0 && D.cost >= 38) {
          let found = false;
          for (let look = 1; look <= 4 && !found; look++) {
            const e2 = ai.plan[(ai.planIdx + look) % ai.plan.length];
            if (TI.BUILDINGS[e2]) continue;
            const D2 = TI.UNITS[e2];
            if (D2.cost <= 34 && G.canEnqueue(t, e2).ok && team.scrap >= D2.cost) {
              G.enqueueUnit(t, e2, true); ai.planIdx = (ai.planIdx + look + 1) % ai.plan.length; found = true;
            }
          }
        }
        break;
      }
      if (res.reason && (res.reason.indexOf('limit') >= 0 || res.reason.indexOf('Unknown') >= 0)) { ai.planIdx++; continue; }
      // supply capped — skip to something smaller or stop
      if (res.reason && res.reason.indexOf('Supply') >= 0) {
        if (entry === 'titan' || entry === 'bulwark' || entry === 'panzer' || entry === 'phantom') { ai.planIdx++; continue; }
        break;
      }
      break;
    }
  }

  function pickAttackPoint(t) {
    const et = 1 - t;
    const enemyTeam = G.teams[et];
    const ownCore = G.teams[t].core;
    let target = enemyTeam.core && enemyTeam.core.alive ? enemyTeam.core : null;
    if (!target) {
      for (const s of G.structures) if (s.alive && s.team === et) { target = s; break; }
    }
    if (!target) return null;
    const toOwn = norm(ownCore.x - target.x, ownCore.y - target.y);
    const flank = (Math.random() - 0.5) * 0.55;
    const ca = Math.cos(flank), sa = Math.sin(flank);
    const fx = toOwn.x * ca - toOwn.y * sa, fy = toOwn.x * sa + toOwn.y * ca;
    const lead = target.r + 42;
    let px = target.x + fx * lead, py = target.y + fy * lead;
    const free = W.findFreeSpot(px, py, 18, null);
    return { x: free.x, y: free.y, target };
  }

  function recall(t, ai) {
    const core = G.teams[t].core;
    const threats = findThreats(t, 440);
    let px = core.x, py = core.y;
    if (threats.length) {
      let cx = 0, cy = 0;
      for (const u of threats) { cx += u.x; cy += u.y; }
      cx /= threats.length; cy /= threats.length;
      const dir = norm(cx - core.x, cy - core.y);
      px = core.x + dir.x * 120; py = core.y + dir.y * 120;
    } else {
      const h = homePoint(t);
      px = h.x; py = h.y;
    }
    const sp = W.findFreeSpot(px, py, 24, null);
    ai.defendPoint = sp;
    G.setRally(t, sp.x, sp.y, true);
  }

  function endAttack(t, ai, gap) {
    ai.attacking = false;
    ai.waitT = 0;
    ai.waveTimer = Math.max(3, gap);
    const h = homePoint(t);
    const sp = W.findFreeSpot(h.x, h.y, 24, null);
    G.setRally(t, sp.x, sp.y, true);
  }

  TI.updateAI = function (game, t, dt) {
    const team = G.teams[t], ai = team.ai, core = team.core;
    if (!ai || !core || !core.alive) return;
    const diff = ai.diff;
    ai.thinkT -= dt;
    ai.surgeTryT -= dt;
    ai.goalT -= dt;
    if (ai.buildCD > 0) ai.buildCD -= dt;
    if (ai.thinkT <= 0) {
      ai.thinkT = diff.think * (0.85 + Math.random() * 0.3);
      think(t, ai);
    }

    // ---------- defense check ----------
    const threats = findThreats(t, 430);
    let threatened = threats.length > 0;
    const coreHpFrac = core.hp / core.maxHp;
    if (threatened) {
      if (ai.attacking) {
        // recall if the base is in real danger
        const danger = threats.length >= 2 || coreHpFrac < 0.8 || threats.some(u => u.type === 'titan' || u.type === 'panzer' || u.isCommander);
        if (danger) {
          ai.attacking = false; ai.waitT = 0; ai.waveTimer = Math.max(ai.waveTimer, 4 + diff.waveStep * 0.6);
          if (t === 1 && !G.sim) G.toast('Legion forces are pulling back to defend!', 'good');
        }
      }
      if (!ai.defending || ai.goalT <= 0) {
        ai.defending = true;
        ai.defendUntil = G.time + 3.2;
        recall(t, ai);
      }
    } else if (ai.defending) {
      if (G.time > ai.defendUntil) {
        ai.defending = false;
        if (!ai.attacking) {
          const h = homePoint(t);
          const sp = W.findFreeSpot(h.x, h.y, 24, null);
          G.setRally(t, sp.x, sp.y, true);
        }
      }
    }

    // ---------- wave logic ----------
    const army = countArmy(t);
    if (!ai.attacking) {
      if (!ai.defending) {
        if (ai.waveTimer > 0) ai.waveTimer -= dt;
        if (ai.waveTimer <= 0) {
          ai.waitT += dt;
          const need = 5.2 + ai.waves * 2.3 + (diff.key === 'warlord' ? 0 : diff.key === 'rookie' ? -0.8 : 0.3);
          if (army.power >= need || ai.waitT >= diff.waitMax) {
            if (army.n >= 2) {
              const pt = pickAttackPoint(t);
              if (pt) {
                ai.attacking = true;
                ai.waves++;
                ai.launchedArmy = army.n;
                ai.waveStartT = G.time;
                ai.attackPoint = pt;
                ai.waitT = 0;
                G.setRally(t, pt.x, pt.y, true);
                if (t === 1 && !G.sim) {
                  G.alert('wave', 'CHROME LEGION ASSAULT — WAVE ' + ai.waves + '!', 2, 'danger');
                  G.sfx('horn', pt.target.x, pt.target.y);
                }
                // a fresh recruit push right as the wave begins
                if (team.queue.length < team.queueLimit) {
                  const entry = ai.plan[ai.planIdx % ai.plan.length];
                  if (!TI.BUILDINGS[entry] && G.canEnqueue(t, entry).ok) { G.enqueueUnit(t, entry, true); ai.planIdx++; }
                }
              }
            }
          }
        }
      }
    } else {
      // attacking: validate rally target
      const target = ai.attackPoint && ai.attackPoint.target;
      if (!target || !target.alive) {
        const pt = pickAttackPoint(t);
        if (pt) { ai.attackPoint = pt; G.setRally(t, pt.x, pt.y, true); }
        else endAttack(t, ai, 6);
      } else {
        // re-issue rally every so often in case of unit-level resets (cheap)
      }
      const elapsed = G.time - ai.waveStartT;
      const alive = army.n;
      const wiped = alive < Math.max(2, Math.ceil(ai.launchedArmy * 0.32));
      const timeout = elapsed > 55;
      if ((wiped && elapsed > 2.5) || timeout) {
        const gap = Math.max(6, (14 + diff.waveStep - ai.waves * 0.95) * (diff.key === 'warlord' ? 0.74 : diff.key === 'rookie' ? 1.3 : 1.0));
        endAttack(t, ai, gap);
      } else if (elapsed < 3 && army.n > ai.launchedArmy) {
        ai.launchedArmy = army.n;
      }
    }

    // ---------- commander ----------
    const cmd = team.commander;
    if (cmd && cmd.alive) {
      if (ai.goalT <= 0 || !ai.goal) {
        ai.goalT = 0.45;
        let gx, gy;
        const h = homePoint(t);
        if (ai.defending && ai.defendPoint) {
          gx = ai.defendPoint.x; gy = ai.defendPoint.y;
        } else if (ai.attacking) {
          // escort the thickest part of the wave
          let cx = 0, cy = 0, n = 0;
          for (const u of G.units) {
            if (!u.alive || u.team !== t || u.isCommander) continue;
            const d = Math.hypot(u.x - ai.attackPoint.x, u.y - ai.attackPoint.y);
            if (d < 340) { cx += u.x; cy += u.y; n++; }
          }
          if (n > 0) {
            cx /= n; cy /= n;
            // stay a little behind the front line toward own base
            const back = norm(core.x - ai.attackPoint.x, core.y - ai.attackPoint.y);
            gx = cx + back.x * 26; gy = cy + back.y * 26;
          } else { gx = ai.attackPoint.x; gy = ai.attackPoint.y; }
        } else {
          gx = h.x; gy = h.y;
        }
        if (cmd.hp < cmd.maxHp * 0.35 && (ai.attacking || ai.defending || findThreats(t, 520).length)) {
          // retreat toward core
          const dir = norm(h.x - core.x, h.y - core.y);
          gx = core.x + dir.x * 70; gy = core.y + dir.y * 70;
          ai.lastCmdOrder = 'retreat';
        }
        const sp = W.findFreeSpot(gx, gy, cmd.r + 2, null);
        cmd.aiGoal = { x: sp.x, y: sp.y };
      }
      // use Overclock Surge when it matters
      if (team.surgeCooldown <= 0 && ai.surgeTryT <= 0) {
        ai.surgeTryT = 0.35;
        let allies = 0, enemies = 0, cmdHurt = cmd.hp < cmd.maxHp * 0.62;
        for (const u of G.units) {
          if (!u.alive) continue;
          const d = Math.hypot(u.x - cmd.x, u.y - cmd.y);
          if (u.team === t && d <= VC.surgeRadius) allies++;
          else if (u.team !== t && d <= VC.surgeRadius + 60) enemies++;
        }
        for (const c of G.crates) if (c.alive && Math.hypot(c.x - cmd.x, c.y - cmd.y) <= VC.surgeRadius) enemies += 0.5;
        const want = (enemies >= 1 && (allies >= 3 || (cmdHurt && allies >= 1))) || (allies >= 6 && (ai.attacking || ai.defending)) || (cmdHurt && enemies >= 1 && allies >= 1);
        if (want) G.castSurge(t);
      }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
