/* =========================================================================
   TOOTH & IRON — Procedural WebAudio: SFX + industrial ambient score
   ========================================================================= */
(function (global) {
  'use strict';
  const TI = global.TI;
  const A = TI.Audio = {};
  let ac = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
  let muted = false, musicOn = false, musicTimer = null, stepIdx = 0, nextStepTime = 0;
  const lastPlay = {};
  const VOL_DEFAULT = 0.85;

  A.loadMuted = function () {
    try { muted = localStorage.getItem('ti_muted') === '1'; } catch (e) { muted = false; }
    return muted;
  };
  A.isMuted = function () { return muted; };
  A.setMuted = function (m) {
    muted = !!m;
    try { localStorage.setItem('ti_muted', muted ? '1' : '0'); } catch (e) { /* ignore */ }
    if (master) master.gain.setTargetAtTime(muted ? 0 : VOL_DEFAULT, ac.currentTime, 0.03);
  };
  A.toggleMute = function () { A.setMuted(!muted); return muted; };

  A.init = function () {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac; }
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    try { ac = new AC(); } catch (e) { return null; }
    master = ac.createGain(); master.gain.value = muted ? 0 : VOL_DEFAULT;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
    master.connect(comp); comp.connect(ac.destination);
    sfxBus = ac.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
    musicBus = ac.createGain(); musicBus.gain.value = 0.34; musicBus.connect(master);
    // noise buffer
    const len = ac.sampleRate * 2;
    noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  };

  /* ------------------------------ synth helpers ------------------------------ */
  function now() { return ac.currentTime; }
  function env(g, t, a, peak, d, end = 0.0001) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, end), t + a + d);
  }
  function osc(type, f0, f1, t, dur, peak, dest, a = 0.005, detune = 0) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    if (detune) o.detune.value = detune;
    env(g, t, a, peak, Math.max(0.01, dur - a));
    o.connect(g); g.connect(dest || sfxBus);
    o.start(t); o.stop(t + dur + 0.06);
    return { o, g };
  }
  function noise(t, dur, peak, filterType, f0, f1, q, dest, a = 0.004) {
    const src = ac.createBufferSource(); src.buffer = noiseBuf;
    src.loop = true;
    const flt = ac.createBiquadFilter(); flt.type = filterType || 'lowpass';
    flt.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) flt.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    flt.Q.value = q || 0.8;
    const g = ac.createGain();
    env(g, t, a, peak, Math.max(0.01, dur - a));
    src.connect(flt); flt.connect(g); g.connect(dest || sfxBus);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }
  function midiHz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  /* ------------------------------ SFX table ------------------------------ */
  const SFX = {
    click(t) { osc('square', 780, 620, t, 0.055, 0.10); noise(t, 0.03, 0.04, 'highpass', 2500, 2500); },
    hover(t) { osc('square', 520, 520, t, 0.03, 0.035); },
    order(t) { osc('square', 460, 700, t, 0.07, 0.10); osc('square', 700, 980, t + 0.055, 0.08, 0.09); },
    cancel(t) { osc('square', 600, 360, t, 0.1, 0.09); },
    error(t) { osc('sawtooth', 150, 110, t, 0.14, 0.16); osc('square', 190, 140, t + 0.03, 0.12, 0.07); },
    deploy(t) { osc('triangle', 240, 620, t, 0.16, 0.15); noise(t, 0.16, 0.10, 'bandpass', 900, 2600, 1.2); osc('square', 880, 1180, t + 0.1, 0.07, 0.05); },
    build(t) { osc('sine', 150, 70, t, 0.16, 0.3); noise(t, 0.09, 0.12, 'bandpass', 1400, 800, 1.5); osc('square', 420, 620, t + 0.08, 0.08, 0.07); },
    weld(t) { noise(t, 0.05, 0.06, 'highpass', 3200, 5200, 1); osc('square', 1400, 1800, t, 0.03, 0.03); },
    online(t) { osc('triangle', 523, 523, t, 0.09, 0.12); osc('triangle', 659, 659, t + 0.08, 0.09, 0.12); osc('triangle', 880, 880, t + 0.16, 0.2, 0.14); },
    rally(t) { osc('sine', 170, 60, t, 0.16, 0.32); noise(t, 0.08, 0.08, 'lowpass', 700, 300); osc('sawtooth', 330, 440, t + 0.05, 0.12, 0.07); },
    ping(t) { osc('triangle', 1040, 1320, t, 0.07, 0.10); osc('triangle', 1560, 1320, t + 0.06, 0.09, 0.07); },
    shot(t) { const p = 1 + Math.random() * 0.18; osc('square', 860 * p, 240 * p, t, 0.075, 0.075); noise(t, 0.05, 0.08, 'bandpass', 2200 * p, 900, 1.5); },
    rotorShot(t) { const p = 1 + Math.random() * 0.2; osc('square', 1180 * p, 420 * p, t, 0.05, 0.05); noise(t, 0.035, 0.05, 'highpass', 2400, 1800); },
    spark(t) { const p = 1 + Math.random() * 0.25; noise(t, 0.1, 0.12, 'bandpass', 3200 * p, 1200, 2.5); osc('sawtooth', 1300 * p, 520, t, 0.09, 0.06); osc('square', 2400, 1900, t, 0.04, 0.03); },
    hit(t) { noise(t, 0.04, 0.07, 'bandpass', 1700, 900, 1.2); osc('square', 420, 250, t, 0.035, 0.04); },
    melee(t) { const p = 0.9 + Math.random() * 0.25; noise(t, 0.07, 0.12, 'bandpass', 1500 * p, 700, 1.4); osc('square', 190 * p, 110, t, 0.07, 0.09); },
    punchHeavy(t) { noise(t, 0.12, 0.2, 'lowpass', 900, 240); osc('sine', 110, 46, t, 0.2, 0.3); noise(t + 0.02, 0.06, 0.12, 'bandpass', 1400, 600, 1); },
    cannon(t) { osc('sine', 140, 38, t, 0.32, 0.38); noise(t, 0.22, 0.26, 'lowpass', 1400, 180); noise(t, 0.06, 0.14, 'highpass', 1800, 900); },
    explode(t) { noise(t, 0.42, 0.34, 'lowpass', 1500, 140); osc('sine', 120, 34, t, 0.36, 0.34); noise(t, 0.1, 0.12, 'bandpass', 2600, 800, 1.2); },
    explodeBig(t) { noise(t, 0.65, 0.42, 'lowpass', 1200, 90); osc('sine', 100, 26, t, 0.55, 0.42); noise(t, 0.14, 0.16, 'bandpass', 2200, 700, 1.1); osc('sawtooth', 72, 34, t + 0.02, 0.3, 0.12); },
    down(t) { noise(t, 0.26, 0.22, 'lowpass', 1600, 220); osc('square', 300, 70, t + 0.02, 0.2, 0.08); },
    bigDown(t) { noise(t, 0.5, 0.32, 'lowpass', 1300, 110); osc('sine', 96, 30, t, 0.45, 0.34); osc('sawtooth', 200, 60, t + 0.04, 0.3, 0.08); },
    buildingDown(t) { noise(t, 0.6, 0.36, 'lowpass', 1300, 100); osc('sine', 110, 30, t, 0.5, 0.38); noise(t, 0.16, 0.14, 'bandpass', 2400, 700, 1.2); },
    coreDown(t) { noise(t, 1.4, 0.46, 'lowpass', 1400, 70); osc('sine', 90, 24, t, 1.2, 0.44); osc('sawtooth', 130, 30, t + 0.1, 0.9, 0.14); noise(t, 0.25, 0.16, 'bandpass', 2200, 500, 1); },
    cmdDown(t) { osc('sawtooth', 420, 80, t, 0.5, 0.2); noise(t, 0.4, 0.26, 'lowpass', 1800, 200); osc('triangle', 660, 220, t + 0.05, 0.35, 0.1); },
    heal(t) { const p = 0.95 + Math.random() * 0.1; osc('sine', 720 * p, 980 * p, t, 0.12, 0.06); osc('triangle', 1080 * p, 1280 * p, t + 0.05, 0.12, 0.035); },
    surge(t) { osc('sawtooth', 120, 980, t, 0.42, 0.22); osc('triangle', 240, 1960, t, 0.42, 0.14); osc('sine', 60, 50, t, 0.5, 0.34); noise(t, 0.45, 0.2, 'bandpass', 500, 4200, 1.2); for (let i = 0; i < 3; i++) osc('triangle', midiHz(69 + i * 4), midiHz(69 + i * 4), t + 0.28 + i * 0.05, 0.42, 0.08); },
    crate(t) { noise(t, 0.16, 0.2, 'bandpass', 1100, 420, 1.2); osc('square', 220, 90, t, 0.1, 0.12); },
    scrap(t) { osc('triangle', 880, 880, t, 0.07, 0.1); osc('triangle', 1320, 1320, t + 0.06, 0.1, 0.1); },
    horn(t) { osc('sawtooth', 98, 98, t, 0.55, 0.14, sfxBus, 0.05); osc('sawtooth', 146.8, 146.8, t + 0.38, 0.65, 0.13, sfxBus, 0.05); osc('sine', 49, 49, t, 1.0, 0.2, sfxBus, 0.05); },
    victory(t) {
      const notes = [60, 64, 67, 72, 76, 79, 84];
      notes.forEach((m, i) => { const tt = t + i * 0.13; osc('sawtooth', midiHz(m), midiHz(m), tt, 0.5, 0.11, sfxBus, 0.01); osc('square', midiHz(m) / 2, midiHz(m) / 2, tt, 0.5, 0.07, sfxBus, 0.01); });
      osc('triangle', midiHz(84), midiHz(84), t + 0.95, 1.0, 0.16, sfxBus, 0.01);
      osc('sine', midiHz(48), midiHz(48), t + 0.9, 1.2, 0.22, sfxBus, 0.05);
    },
    defeat(t) {
      const notes = [67, 65, 63, 62, 58, 55, 50];
      notes.forEach((m, i) => { const tt = t + i * 0.22; osc('sawtooth', midiHz(m), midiHz(m) * 0.99, tt, 0.6, 0.1, sfxBus, 0.03); osc('triangle', midiHz(m - 12), midiHz(m - 12), tt, 0.6, 0.11, sfxBus, 0.03); });
      osc('sine', midiHz(38), midiHz(38), t + 1.5, 1.6, 0.24, sfxBus, 0.08);
    },
    select(t) { osc('triangle', 620, 820, t, 0.06, 0.08); },
  };
  // Throttle map: max one instance per interval (seconds)
  const THROTTLE = { shot: 0.045, rotorShot: 0.05, spark: 0.05, hit: 0.05, melee: 0.05, heal: 0.09, weld: 0.12, ping: 0.1, deploy: 0.06, error: 0.2 };

  A.play = function (name, x, y) {
    if (!ac || muted || ac.state !== 'running') return;
    const fn = SFX[name];
    if (!fn) return;
    const t = ac.currentTime;
    const gap = THROTTLE[name] !== undefined ? THROTTLE[name] : 0.02;
    if (lastPlay[name] !== undefined && t - lastPlay[name] < gap) return;
    lastPlay[name] = t;
    // positional volume & panning
    let vol = 1, pan = 0;
    if (x !== undefined && TI.Game && TI.Game.camera) {
      const cam = TI.Game.camera;
      const cx = cam.x + 640, cy = cam.y + 360;
      const dx = x - cx, dy = y - cy;
      const d = Math.hypot(dx, dy);
      vol = Math.max(0, Math.min(1, 1.08 - d / 1050));
      if (vol < 0.05) return;
      pan = Math.max(-0.75, Math.min(0.75, dx / 760));
    }
    const g = ac.createGain();
    g.gain.value = vol;
    let out = g;
    if (pan && ac.createStereoPanner) {
      const p = ac.createStereoPanner(); p.pan.value = pan;
      g.connect(p); out = p;
    }
    out.connect(sfxBus);
    // route synth helpers into `g` via temporary bus swap
    const prevBus = sfxBus;
    sfxRoute = g;
    try { fn(t); } catch (e) { /* ignore audio errors */ }
    sfxRoute = null;
    // sfxBus restores automatically; disconnect after sound tails
    setTimeout(() => { try { g.disconnect(); if (out !== g) out.disconnect(); } catch (e) {} }, 2600);
  };
  // route helper: synth functions use `sfxBus` by default; swap to per-call gain node
  let sfxRoute = null;
  const origOsc = osc, origNoise = noise;
  // Wrap: route to sfxRoute when set
  osc = function (type, f0, f1, t, dur, peak, dest, a, detune) { return origOsc(type, f0, f1, t, dur, peak, dest || sfxRoute || sfxBus, a, detune); };
  noise = function (t, dur, peak, filterType, f0, f1, q, dest, a) { return origNoise(t, dur, peak, filterType, f0, f1, q, dest || sfxRoute || sfxBus, a); };

  /* ------------------------------ MUSIC ------------------------------ */
  // 100 BPM, 16th-note grid. D minor-ish industrial groove.
  const STEP = 60 / 100 / 4;
  const BASS_LINE = [
    38, 0, 38, 0, 50, 0, 38, 0, 38, 0, 38, 0, 41, 0, 40, 0,
    38, 0, 38, 0, 50, 0, 38, 0, 36, 0, 36, 0, 41, 0, 43, 0,
    38, 0, 38, 0, 50, 0, 38, 0, 38, 0, 45, 0, 41, 0, 40, 0,
    38, 0, 38, 0, 50, 0, 38, 0, 36, 0, 43, 0, 41, 0, 38, 0,
  ];
  const ARP_A = [62, 0, 65, 0, 69, 0, 65, 0, 62, 0, 67, 0, 69, 0, 72, 0,
    62, 0, 65, 0, 69, 0, 65, 0, 60, 0, 64, 0, 67, 0, 64, 0,
    62, 0, 65, 0, 69, 0, 74, 0, 72, 0, 69, 0, 65, 0, 64, 0,
    62, 0, 65, 0, 69, 0, 72, 0, 67, 0, 65, 0, 62, 0, 0, 0];
  const PAD_ROOTS = [50, 48, 46, 45]; // D3, C3, Bb2, A2 per 8-bar phrase
  const KICK_PAT = [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0];
  const KICK_PAT_B = [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0];
  const HAT_PAT = [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 1];

  function kick(t, vel) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(132, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    env(g, t, 0.004, 0.55 * vel, 0.22);
    o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.32);
    noise(t, 0.03, 0.08 * vel, 'highpass', 1800, 1800, 0.7, musicBus);
  }
  function hat(t, vel) { noise(t, 0.035, 0.085 * vel, 'highpass', 6500, 7000, 0.9, musicBus); }
  function clank(t, vel) {
    noise(t, 0.09, 0.11 * vel, 'bandpass', 1900, 1100, 6, musicBus);
    noise(t, 0.05, 0.07 * vel, 'bandpass', 3300, 2600, 8, musicBus);
  }
  function bassNote(t, midi, dur, vel) {
    const f = midiHz(midi);
    const o = ac.createOscillator(), o2 = ac.createOscillator(), flt = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.value = f;
    o2.type = 'square'; o2.frequency.value = f / 2; o2.detune.value = 6;
    flt.type = 'lowpass'; flt.Q.value = 3.5;
    flt.frequency.setValueAtTime(520, t); flt.frequency.exponentialRampToValueAtTime(180, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.21 * vel, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.08 * vel, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(flt); o2.connect(flt); flt.connect(g); g.connect(musicBus);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }
  function bell(t, midi, vel) {
    const f = midiHz(midi);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.085 * vel, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.4);
    // echo
    const g2 = ac.createGain(); g2.gain.setValueAtTime(0.0001, t + 0.28);
    g2.gain.exponentialRampToValueAtTime(0.03 * vel, t + 0.29); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    const o2 = ac.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f * 1.003;
    o2.connect(g2); g2.connect(musicBus); o2.start(t + 0.28); o2.stop(t + 0.6);
  }
  function pad(t, midi, dur) {
    for (const [d, v] of [[0, 0.5], [-7, 0.35], [12, 0.25]]) {
      const o = ac.createOscillator(), flt = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.value = midiHz(midi + d); o.detune.value = (Math.random() - 0.5) * 12;
      flt.type = 'lowpass'; flt.frequency.value = 420; flt.Q.value = 1.2;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05 * v, t + dur * 0.25);
      g.gain.exponentialRampToValueAtTime(0.04 * v, t + dur * 0.75);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(flt); flt.connect(g); g.connect(musicBus);
      o.start(t); o.stop(t + dur + 0.1);
    }
  }
  function swell(t, dur) {
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const flt = ac.createBiquadFilter(); flt.type = 'bandpass'; flt.Q.value = 1.6;
    flt.frequency.setValueAtTime(300, t); flt.frequency.exponentialRampToValueAtTime(1600, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(musicBus); src.start(t); src.stop(t + dur + 0.1);
  }

  function scheduleStep(step, t) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const phrase = Math.floor(bar / 8) % 4;
    const barInPhrase = bar % 8;
    const energy = (barInPhrase >= 4) ? 1.0 : 0.82; // second half of phrase pushes a bit
    const groove = bar % 8 === 7;
    if ((groove ? KICK_PAT_B : KICK_PAT)[s]) kick(t, s === 0 ? 1.0 : 0.82);
    if (HAT_PAT[s]) hat(t, (s % 4 === 2) ? 0.75 : 0.45);
    if (s === 4 || s === 12) clank(t, barInPhrase >= 4 ? 0.7 : 0.45);
    if (s === 14 && bar % 2 === 1) hat(t, 0.6);
    // bass (32-step pattern, accents on each 16th with velocity)
    const bi = (bar % 4) * 16 + s;
    const bn = BASS_LINE[bi];
    if (bn) bassNote(t, bn, STEP * 1.75, (s % 4 === 0 ? 1.0 : 0.75) * energy);
    // arp: enters every other phrase, softer
    const an = ARP_A[(bar % 4) * 16 + s];
    if (an && (bar >= 2)) bell(t, an + (phrase === 2 ? -12 : 0), (s % 4 === 0 ? 0.95 : 0.7) * (barInPhrase >= 4 ? 1 : 0.8));
    // pads at phrase starts
    if (bar % 8 === 0) pad(t, PAD_ROOTS[phrase], STEP * 16 * 8);
    if (barInPhrase === 6 && s === 0) swell(t, STEP * 16);
  }
  function scheduler() {
    if (!ac || !musicOn) return;
    while (nextStepTime < ac.currentTime + 0.2) {
      scheduleStep(stepIdx, nextStepTime);
      nextStepTime += STEP;
      stepIdx++;
    }
  }
  A.startMusic = function () {
    if (!ac) A.init();
    if (!ac || musicOn) return;
    musicOn = true;
    stepIdx = 0;
    nextStepTime = ac.currentTime + 0.12;
    if (musicTimer) clearInterval(musicTimer);
    musicTimer = setInterval(scheduler, 55);
    scheduler();
  };
  A.stopMusic = function () {
    musicOn = false;
    if (musicTimer) clearInterval(musicTimer);
    musicTimer = null;
  };
  A.duckMusic = function (on) {
    if (!ac || !musicBus) return;
    musicBus.gain.setTargetAtTime(on ? 0.12 : 0.34, ac.currentTime, 0.25);
  };

  A.loadMuted();
})(typeof window !== 'undefined' ? window : globalThis);
