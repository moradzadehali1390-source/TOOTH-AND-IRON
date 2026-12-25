/* =========================================================================
   TOOTH & IRON — Game data & balance tables
   ========================================================================= */
(function (global) {
  'use strict';
  const TI = global.TI = global.TI || {};

  TI.VIEW = { w: 1280, h: 720 };
  TI.WORLD = { w: 2400, h: 1560 };
  TI.DEFAULT_DIFFICULTY = 'veteran';

  TI.TEAM_INFO = [
    {
      id: 0, name: 'Ember Union', short: 'EMBER UNION', tag: 'THE FORGEBORN',
      color: '#e3813c', accent: '#c93a26', dark: '#7f381f', glow: '#7ef2ff', css: '#e3813c',
    },
    {
      id: 1, name: 'Chrome Legion', short: 'CHROME LEGION', tag: 'THE COLD ORDER',
      color: '#5fa6af', accent: '#2e7f8d', dark: '#214952', glow: '#ffb554', css: '#5fa6af',
    },
  ];

  TI.DIFFICULTIES = {
    rookie: {
      key: 'rookie', name: 'ROOKIE', blurb: 'A relaxed shakedown. Slow Legion build-up, fewer factories.',
      income: 0.82, think: 1.15, maxFurnace: 3, maxTurret: 2, firstWave: 11, waveStep: 4,
      startScrap: 0, queueMax: 2, plan: ['scout', 'strider', 'swarm', 'bulwark', 'strider', 'fixer', 'rotor', 'scout', 'panzer', 'bulwark', 'strider', 'phantom', 'titan', 'rotor', 'scout', 'fixer', 'panzer', 'strider'],
      commanderJoins: false, waitMax: 12,
    },
    veteran: {
      key: 'veteran', name: 'VETERAN', blurb: 'A fair stand-up fight against a capable Legion tactician.',
      income: 1.0, think: 0.65, maxFurnace: 5, maxTurret: 3, firstWave: 12, waveStep: 5,
      startScrap: 5, queueMax: 3, plan: ['furnace', 'strider', 'scout', 'bulwark', 'swarm', 'rotor', 'fixer', 'strider', 'panzer', 'bulwark', 'phantom', 'titan', 'strider', 'rotor', 'fixer', 'swarm', 'panzer', 'bulwark', 'phantom', 'titan'],
      commanderJoins: true, waitMax: 8,
    },
    warlord: {
      key: 'warlord', name: 'WARLORD', blurb: 'Ruthless economy, sharp timing and relentless multi-wave pressure.',
      income: 1.3, think: 0.4, maxFurnace: 5, maxTurret: 4, firstWave: 12, waveStep: 5,
      startScrap: 25, queueMax: 4, plan: ['scout', 'strider', 'bulwark', 'scout', 'panzer', 'rotor', 'fixer', 'phantom', 'strider', 'swarm', 'bulwark', 'titan', 'panzer', 'rotor', 'phantom', 'fixer', 'strider', 'bulwark', 'titan', 'panzer'],
      commanderJoins: true, waitMax: 6,
    },
  };

  TI.CORE = {
    hp: 2400, radius: 46, baseIncome: 1.8, regen: 3.0, regenRadius: 215,
    supplyCap: 24, queueMax: 8, startScrap: 65, buildRange: 195,
  };

  TI.COMMANDER = {
    name: 'Flag-Bearer', role: 'Commander', sprite: 'commander',
    hp: 280, speed: 138, dmg: 11, cooldown: 0.42, range: 110, radius: 12,
    auraRadius: 170, auraHaste: 0.18, auraDmg: 0.12,
    surgeCooldown: 20, surgeDuration: 4.0, surgeRadius: 180, surgeHaste: 0.45, surgeSpeed: 0.22, surgeHeal: 0.22,
    respawn: 7,
    desc: 'You. Aura: nearby allies attack 18% faster. [SPACE] Overclock Surge: heal and supercharge allies.',
  };

  // Order here defines hotkeys 1..9 and the unit bar layout.
  TI.UNIT_ORDER = ['scout', 'swarm', 'strider', 'bulwark', 'fixer', 'rotor', 'phantom', 'panzer', 'titan'];

  TI.UNITS = {
    scout: {
      key: 'scout', name: 'Rambler', role: 'Vanguard', sprite: 'scout', hotkey: '1',
      cost: 16, supply: 1, buildTime: 1.1, hp: 62, speed: 130, dmg: 9, cooldown: 0.5,
      range: 7, aggro: 178, radius: 12, melee: true,
      desc: 'Fast wheeled brawler. Cheap, expendable and always first into the scrap.',
    },
    swarm: {
      key: 'swarm', name: 'Mite Pod', role: 'Swarm', sprite: 'mite', hotkey: '2',
      cost: 22, supply: 1, buildTime: 1.5, hp: 25, speed: 136, dmg: 4, cooldown: 0.45,
      range: 4, aggro: 176, radius: 8, melee: true, count: 4, scale: 1,
      desc: 'Deploys four tiny Tickers. They surround and shred lone targets, but fear splash.',
    },
    strider: {
      key: 'strider', name: 'Strider', role: 'Gunner', sprite: 'strider', hotkey: '3',
      cost: 28, supply: 1, buildTime: 2.0, hp: 70, speed: 85, dmg: 10, cooldown: 0.55,
      range: 104, aggro: 182, radius: 12, projectile: 'bolt',
      desc: 'Reliable quad-leg rifle bot. The backbone of every firing line.',
    },
    bulwark: {
      key: 'bulwark', name: 'Bulwark', role: 'Shield', sprite: 'bulwark', hotkey: '4',
      cost: 38, supply: 2, buildTime: 3.0, hp: 220, speed: 68, dmg: 13, cooldown: 0.75,
      range: 8, aggro: 172, radius: 15, melee: true, rangedResist: 0.6,
      desc: 'Frontline riot shield. Takes 40% less damage from bullets, bolts and shells.',
    },
    fixer: {
      key: 'fixer', name: 'Fixer', role: 'Support', sprite: 'fixer', hotkey: '5',
      cost: 32, supply: 1, buildTime: 2.4, hp: 84, speed: 92, dmg: 6, cooldown: 0.65,
      range: 94, aggro: 160, radius: 12, projectile: 'bolt', healer: true,
      healAmt: 3.4, healCooldown: 0.5, healRange: 98, repairAmt: 4.0,
      desc: 'Claw-armed mechanic. Welds nearby units and structures (not Cores); zaps enemies when idle.',
    },
    rotor: {
      key: 'rotor', name: 'Rotor', role: 'Air', sprite: 'rotor', hotkey: '6',
      cost: 32, supply: 1, buildTime: 2.2, hp: 58, speed: 114, dmg: 7, cooldown: 0.36,
      range: 90, aggro: 178, radius: 12, projectile: 'bolt', flying: true,
      desc: 'Twin-rotor strafer. Flies over rocks, vats and walls to shred light targets.',
    },
    phantom: {
      key: 'phantom', name: 'Phantom', role: 'Assassin', sprite: 'phantom', hotkey: '7',
      cost: 48, supply: 2, buildTime: 4.0, hp: 90, speed: 114, dmg: 34, cooldown: 0.8,
      range: 8, aggro: 172, radius: 12, melee: true, cloak: true,
      desc: 'Cloaked blade bot. Untargetable while hidden; its first strike deals 1.6x damage.',
    },
    panzer: {
      key: 'panzer', name: 'Panzer', role: 'Artillery', sprite: 'panzer', hotkey: '8',
      cost: 58, supply: 3, buildTime: 5.0, hp: 250, speed: 49, dmg: 38, cooldown: 2.2,
      range: 164, aggro: 215, radius: 17, projectile: 'shell', shellSpeed: 340, splash: 54,
      structureBonus: 1.5,
      desc: 'Tracked mortar tank. Long-range splash damage that flattens packs and structures.',
    },
    titan: {
      key: 'titan', name: 'Titan', role: 'Heavy', sprite: 'titan', hotkey: '9',
      cost: 95, supply: 5, buildTime: 8.0, hp: 580, speed: 47, dmg: 30, cooldown: 0.9,
      range: 64, aggro: 190, radius: 21, projectile: 'shell', shellSpeed: 420, splash: 32,
      structureBonus: 1.25, maxAlive: 2,
      desc: 'Walking siege engine. Crushing splash cannon, towering armor. Field limit: 2.',
    },
  };

  // Buildings invented here define hotkeys Z / X / C
  TI.BUILDING_ORDER = ['furnace', 'turret', 'depot'];
  TI.BUILDINGS = {
    furnace: {
      key: 'furnace', name: 'Scrap Furnace', role: 'Economy', sprite: 'furnace', hotkey: 'Z',
      cost: 30, buildTime: 2.4, hp: 290, radius: 25, limit: 5, income: 2.2,
      desc: 'Smelts scrap into +2.2 scrap/sec. Build up to five to fuel a war machine.',
    },
    turret: {
      key: 'turret', name: 'Arc Turret', role: 'Defense', sprite: 'turret', hotkey: 'X',
      cost: 55, buildTime: 3.0, hp: 260, radius: 22, limit: 4, dmg: 13, cooldown: 0.6,
      range: 180, projectile: 'spark',
      desc: 'Automated tesla cannon. Arcs at ground and air threats at long range.',
    },
    depot: {
      key: 'depot', name: 'Repair Depot', role: 'Support', sprite: 'depot', hotkey: 'C',
      cost: 45, buildTime: 2.6, hp: 270, radius: 26, limit: 2,
      healUnit: 4, healStruct: 2, healRadius: 185,
      desc: 'Mends nearby robots (4 HP/s) and structures (2 HP/s). Auras do not stack.',
    },
  };

  TI.AI_HOME = { x: 0, y: 0 }; // filled by world/game

  TI.START_UNITS = ['scout', 'scout', 'strider'];

  TI.POWER = (type) => {
    const d = TI.UNITS[type];
    return d ? d.cost / 9 + d.supply * 0.9 + (d.count || 1) * 0.25 : 0;
  };
})(typeof window !== 'undefined' ? window : globalThis);
