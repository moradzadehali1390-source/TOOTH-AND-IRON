// Headless balance & AI simulation harness (Node): node tools/sim.js [difficulty] [runs]
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const files = ['js/data.js', 'js/world.js', 'js/game.js', 'js/combat.js', 'js/structures.js', 'js/ai.js'];
const ctx = { console, Math, Date, Set, Map, Float32Array, Int32Array, Int16Array, Uint8Array, Object, Array, Infinity, NaN, isNaN, parseInt, parseFloat };
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of files) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const TI = ctx.TI, G = TI.Game;

const diffA = process.argv[2] || 'veteran';
const runs = parseInt(process.argv[3] || '1', 10);
let finished = 0;
for (let run = 0; run < runs; run++) {
  G.onEnd = (info) => {
    const a = info.teams[0], b = info.teams[1];
    const fmt = (t) => `scrapEarned=${t.stats.scrapEarned.toFixed(0)} built=${t.stats.unitsBuilt} lost=${t.stats.unitsLost} killed=${t.stats.unitsKilled} bld=${t.stats.buildingsBuilt} dmg=${t.stats.dmgDealt.toFixed(0)}`;
    console.log(`DONE ${info.result} in ${info.time.toFixed(1)}s | P0: ${fmt(a)} | P1: ${fmt(b)}`);
  };
  const idleP0 = process.argv[4] === 'idle';
  G.reset({ difficulty: diffA, sim: !idleP0, simDifficulty: diffA });
  if (idleP0) { G.teams[0].isAI = false; G.teams[0].ai = null; }
  let lastLog = 0;
  let steps = 0;
  const dt = 1 / 30;
  let maxUnits = 0, maxProj = 0;
  while (G.state === 'playing' && steps < 30 * 60 * 14) {
    G.update(dt);
    steps++;
    maxUnits = Math.max(maxUnits, G.units.length);
    maxProj = Math.max(maxProj, G.projectiles.length);
    if (G.matchTime - lastLog >= 30) {
      lastLog = G.matchTime;
      const s = (t) => {
        const team = G.teams[t], ai = team.ai;
        const CH = { scout: 'r', strider: 'g', swarm: 'm', bulwark: 'b', fixer: 'f', rotor: 'o', phantom: 'p', panzer: 'z', titan: 'T' };
        const units = G.units.filter(u => u.alive && u.team === t && !u.isCommander).map(u => CH[u.type] || '?').join('');
        const cnt = {};
        for (const st of G.structures) if (st.alive && st.team === t) cnt[st.type] = (cnt[st.type] || 0) + 1;
        return `P${t} core=${team.core ? (team.core.hp / team.core.maxHp * 100).toFixed(0) + '%' : 'DEAD'} scrap=${team.scrap.toFixed(0)} inc=${(team.income || 0).toFixed(1)} q=${team.queue.length} sup=${team.supplyUsed} [${units}] bld=${JSON.stringify(cnt)} wave=${ai ? ai.waves : '-'} att=${ai ? (ai.attacking ? 'A' : ai.defending ? 'D' : 'H') : '-'} wT=${ai ? ai.waveTimer.toFixed(1) : '-'}`;
      };
      console.log(`t=${G.matchTime.toFixed(0).padStart(3)}s ${s(0)} || ${s(1)}`);
    }
  }
  if (G.state === 'playing') console.log(`TIMEOUT at ${G.matchTime.toFixed(1)}s core HP: ${G.teams[0].core.hp.toFixed(0)} vs ${G.teams[1].core.hp.toFixed(0)} | units=${G.units.length} maxUnits=${maxUnits} maxProj=${maxProj}`);
  else finished++;
}
