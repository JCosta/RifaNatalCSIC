'use strict';
/* Música de Natal: «Adeste Fideles» («Vinde, fiéis» — hino católico ao Menino Jesus,
   atrib. John Francis Wade, séc. XVIII; domínio público), tocado pelo próprio browser com
   Web Audio — melodia de sinos, acordes suaves de órgão e baixo. Não há ficheiro de áudio
   e arranca ao abrir a página (ou no 1.º toque, se o browser bloquear o som). */
window.RifaMusic = (() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  const BEAT = 0.42;                          // semínima (s) — andamento festivo
  const N = (name) => {
    const m = name.match(/^([A-G])(#?)(\d)$/);
    const semis = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0);
    return 440 * Math.pow(2, (semis + (Number(m[3]) - 4) * 12 - 9) / 12);
  };
  // melodia (nota, tempos) — Sol maior, 4/4, com anacrusa de 1 tempo; 20 compassos
  const MELODY = [
    ['G4', 1],                                                        // Ades-
    ['G4', 2], ['D4', 1], ['G4', 1],   ['A4', 2], ['D4', 2],          // -te fideles
    ['B4', 1], ['A4', 1], ['B4', 1], ['C5', 1],   ['B4', 2], ['A4', 1], ['G4', 1],
    ['G4', 2], ['F#4', 1], ['E4', 1],  ['F#4', 1], ['G4', 1], ['A4', 1], ['B4', 1],
    ['F#4', 2], ['E4', 1.5], ['D4', 0.5],   ['D4', 3], ['D5', 1],
    ['D5', 2], ['C5', 1], ['B4', 1],   ['C5', 2], ['B4', 2],
    ['A4', 1], ['B4', 1], ['G4', 1], ['A4', 1],   ['F#4', 1.5], ['E4', 0.5], ['D4', 1], ['G4', 1],
    ['G4', 1], ['F#4', 1], ['G4', 1], ['A4', 1],  ['G4', 2], ['D4', 1], ['B4', 1],   // Venite adoremus
    ['B4', 1], ['A4', 1], ['B4', 1], ['C5', 1],   ['B4', 2], ['A4', 1], ['B4', 1],   // Venite adoremus
    ['C5', 1], ['B4', 1], ['A4', 1], ['G4', 1],   ['F#4', 2], ['G4', 1], ['C5', 1],  // Venite adoremus
    ['B4', 2], ['A4', 1.5], ['G4', 0.5],          ['G4', 3],                        // Dominum
  ];
  // um acorde por compasso (os compassos começam depois da anacrusa)
  const CHORDS = ['G', 'D', 'G', 'D', 'G', 'D', 'A', 'D', 'G', 'C', 'G', 'D', 'G', 'G', 'G', 'D', 'C', 'D', 'D', 'G'];
  const TONES = {
    G: ['G2', 'G3', 'B3', 'D4'], D: ['D3', 'F#3', 'A3', 'D4'], A: ['A2', 'A3', 'C#4', 'E4'], C: ['C3', 'G3', 'C4', 'E4'],
  };

  let ctx = null, master = null, playing = false, timer = null, waiting = false, resumeOnShow = false;

  function bell(freq, t, dur, vol) {
    for (const [mult, v, type] of [[1, 1, 'triangle'], [2, 0.25, 'sine'], [3, 0.06, 'sine']]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = freq * mult;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * v, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.5, dur * 1.4));
      o.connect(g).connect(master);
      o.start(t); o.stop(t + Math.max(0.55, dur * 1.5));
    }
  }

  function organ(freq, t, dur, vol) {           // acorde sustentado e suave
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.12);
    g.gain.setValueAtTime(vol, t + dur - 0.15);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function schedulePass(start) {
    let t = start;
    for (const [note, beats] of MELODY) { bell(N(note), t, beats * BEAT, 0.2); t += beats * BEAT; }
    CHORDS.forEach((ch, bar) => {
      const b0 = start + (1 + bar * 4) * BEAT, len = (bar === CHORDS.length - 1 ? 3 : 4) * BEAT;
      const [bass, ...upper] = TONES[ch];
      upper.forEach(n => organ(N(n), b0, len, 0.035));
      bell(N(bass), b0, BEAT * 1.6, 0.1);                       // baixo nos tempos 1 e 3
      if (len > 3 * BEAT) bell(N(bass), b0 + 2 * BEAT, BEAT * 1.6, 0.07);
    });
    return t - start;
  }

  function loop() {
    if (!playing || !ctx || ctx.state !== 'running') return;
    clearTimeout(timer);
    const len = schedulePass(ctx.currentTime + 0.08);
    timer = setTimeout(loop, (len + BEAT * 2) * 1000);
  }

  function emit() { if (api.onChange) api.onChange(api.state); }

  function ensureCtx() {
    if (!ctx) { ctx = new AC(); master = ctx.createGain(); master.connect(ctx.destination); }
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(0.4, ctx.currentTime);
  }

  // o browser só deixa tocar depois de a pessoa interagir: fica à espera do 1.º toque/tecla
  const GESTURES = ['pointerdown', 'touchend', 'keydown'];
  function onGesture(e) {
    if (e && e.target && e.target.closest && e.target.closest('[data-music-toggle]')) return; // o botão trata disso
    tryResume();
  }
  function arm(on) { GESTURES.forEach(ev => (on ? document.addEventListener : document.removeEventListener).call(document, ev, onGesture, true)); }

  function tryResume() {
    if (!playing || !ctx) return Promise.resolve();
    return ctx.resume().then(() => {
      if (ctx && ctx.state === 'running' && playing) { waiting = false; arm(false); loop(); }
      emit();
    }).catch(() => {});
  }

  function start() {
    if (!AC) return false;
    ensureCtx();
    playing = true;
    waiting = ctx.state !== 'running';
    if (waiting) arm(true);
    emit();
    tryResume();
    return true;
  }

  function stop() {
    playing = false; waiting = false; clearTimeout(timer); arm(false);
    if (ctx) {
      const c = ctx, t = c.currentTime;
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(0.0001, t + 0.3);
      ctx = null;
      setTimeout(() => c.close().catch(() => {}), 500);
    }
    emit();
    return false;
  }

  // ao mudar de separador faz pausa e retoma ao voltar
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) { resumeOnShow = true; stop(); }
    else if (!document.hidden && resumeOnShow) { resumeOnShow = false; start(); }
  });

  const api = {
    supported: !!AC,
    get playing() { return playing; },
    get state() { return !playing ? 'off' : waiting ? 'waiting' : 'on'; },
    start,
    stop() { resumeOnShow = false; return stop(); },
    // carregar no botão: se estava à espera, é este toque que a põe a tocar
    toggle() { if (playing && waiting) { tryResume(); return true; } return playing ? api.stop() : start(); },
    onChange: null,
  };
  return api;
})();
