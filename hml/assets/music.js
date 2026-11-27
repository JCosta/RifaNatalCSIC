'use strict';
/* «Noite Feliz» (Stille Nacht — Franz X. Gruber, 1818; domínio público), tocada pelo
   próprio browser com Web Audio, com som de caixinha de música. Não há ficheiro de áudio
   e só começa quando a pessoa carrega no botão (os browsers não deixam tocar sozinha). */
window.RifaMusic = (() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  const EIGHTH = 0.34;                       // duração de uma colcheia (s) — andamento calmo
  const N = (name) => {                      // 'G4' -> Hz
    const m = name.match(/^([A-G])(#?)(\d)$/);
    const semis = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0);
    return 440 * Math.pow(2, (semis + (Number(m[3]) - 4) * 12 - 9) / 12);
  };
  // melodia (nota, duração em colcheias) — compasso 6/8, Dó maior
  const MELODY = [
    ['G4', 3], ['A4', 1], ['G4', 2], ['E4', 6],
    ['G4', 3], ['A4', 1], ['G4', 2], ['E4', 6],
    ['D5', 4], ['D5', 2], ['B4', 6],
    ['C5', 4], ['C5', 2], ['G4', 6],
    ['A4', 4], ['A4', 2], ['C5', 3], ['B4', 1], ['A4', 2],
    ['G4', 3], ['A4', 1], ['G4', 2], ['E4', 6],
    ['A4', 4], ['A4', 2], ['C5', 3], ['B4', 1], ['A4', 2],
    ['G4', 3], ['A4', 1], ['G4', 2], ['E4', 6],
    ['D5', 4], ['D5', 2], ['F5', 3], ['D5', 1], ['B4', 2],
    ['C5', 6], ['E5', 6],
    ['C5', 3], ['G4', 1], ['E4', 2], ['G4', 3], ['F4', 1], ['D4', 2],
    ['C4', 12],
  ];
  // acordes por compasso (6 colcheias): baixo suave
  const CHORDS = ['C', 'C', 'C', 'C', 'G', 'G', 'C', 'C', 'F', 'F', 'C', 'C', 'F', 'F', 'C', 'C', 'G', 'G', 'C', 'C', 'C', 'G', 'C', 'C']; // 24 compassos
  const BASS = { C: ['C3', 'G3'], G: ['G2', 'D3'], F: ['F2', 'C3'] };

  let ctx = null, master = null, playing = false, timer = null;

  function bell(freq, t, dur, vol) {
    // caixinha de música: fundamental + harmónico, ataque rápido, decaimento exponencial
    for (const [mult, v] of [[1, 1], [2, 0.18], [3, 0.06]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = mult === 1 ? 'triangle' : 'sine';
      o.frequency.value = freq * mult;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * v, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.6, dur * 1.6));
      o.connect(g).connect(master);
      o.start(t); o.stop(t + Math.max(0.7, dur * 1.7));
    }
  }

  function schedulePass(start) {
    let t = start;
    for (const [note, len] of MELODY) { bell(N(note), t, len * EIGHTH, 0.22); t += len * EIGHTH; }
    CHORDS.forEach((ch, i) => {
      const bt = start + i * 6 * EIGHTH;
      BASS[ch].forEach((n, k) => bell(N(n), bt + k * 3 * EIGHTH, 3 * EIGHTH, 0.09));
    });
    return t - start;
  }

  function loop() {
    if (!playing) return;
    const len = schedulePass(ctx.currentTime + 0.08);
    timer = setTimeout(loop, (len + 2.2) * 1000);   // pausa breve entre repetições
  }

  function start() {
    if (!AC) return false;
    if (!ctx) { ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(0.55, ctx.currentTime);
    playing = true; loop();
    return true;
  }

  function stop() {
    playing = false; clearTimeout(timer);
    if (ctx) {
      const t = ctx.currentTime;
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(0.0001, t + 0.4);
      setTimeout(() => { if (!playing && ctx) { ctx.close(); ctx = null; } }, 600);
    }
    if (api.onStop) api.onStop();
    return false;
  }

  // parar quando a página fica escondida (ex.: muda de separador ou bloqueia o telemóvel)
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing) stop(); });

  const api = {
    supported: !!AC,
    get playing() { return playing; },
    toggle() { return playing ? stop() : start(); },
    stop,
    onStop: null,
  };
  return api;
})();
