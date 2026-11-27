'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const grid = $('grid');
  const euro = (v) => Number(v).toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' 🎁'; // sem símbolo de moeda (requisito legal)

  // neve (desligada se o utilizador preferir menos movimento)
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce) {
    const snow = document.querySelector('.snow');
    for (let i = 0; i < 40; i++) {
      const f = document.createElement('span');
      f.textContent = Math.random() < 0.5 ? '❄' : '•';
      f.style.left = Math.random() * 100 + '%';
      f.style.fontSize = (6 + Math.random() * 12) + 'px';
      f.style.animationDuration = (7 + Math.random() * 10) + 's';
      f.style.animationDelay = (-Math.random() * 15) + 's';
      f.style.opacity = (0.35 + Math.random() * 0.6).toFixed(2);
      snow.appendChild(f);
    }
  }

  try { $('only-free').checked = localStorage.getItem('onlyFree') === '1'; } catch (_) {}
  const applyFilter = () => grid.classList.toggle('only-free', $('only-free').checked);
  $('only-free').addEventListener('change', () => {
    applyFilter();
    try { localStorage.setItem('onlyFree', $('only-free').checked ? '1' : '0'); } catch (_) {}
  });
  applyFilter();

  function parseLocal(s) {
    const m = s && s.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/);
    if (!m) return null;
    return { date: new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)), hasTime: !!m[4] };
  }
  function countdownText(d) {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const day = new Date(d); day.setHours(0, 0, 0, 0);
    const days = Math.round((day - today) / 86400000);
    if (days > 1) return `Faltam ${days} dias!`;
    if (days === 1) return 'É amanhã!';
    if (days === 0) return 'É hoje!';
    return 'Sorteio realizado.';
  }

  function renderInfo(d) {
    document.title = (window.RifaDemo ? '[TESTES] ' : '') + (d.organization ? `${d.event} · ${d.organization}` : d.event);
    $('event').textContent = d.event;
    $('org').textContent = d.organization || '';
    $('org').classList.toggle('hidden', !d.organization);
    $('footer-org').textContent = d.organization || '';
    $('footer-org').classList.toggle('hidden', !d.organization);

    $('purpose-card').classList.toggle('hidden', !d.purpose);
    $('purpose').textContent = d.purpose || '';

    const dd = parseLocal(d.draw_date);
    $('draw-card').classList.toggle('hidden', !dd && !d.draw_location);
    if (dd) {
      const opts = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
      let txt = dd.date.toLocaleDateString('pt-PT', opts);
      if (dd.hasTime) txt += ', às ' + dd.date.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
      txt = txt.charAt(0).toUpperCase() + txt.slice(1);
      $('draw-date').textContent = txt;
      $('countdown').textContent = countdownText(dd.date);
      $('hero-draw').textContent = 'Sorteio: ' + dd.date.toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' }) + ' · ' + countdownText(dd.date);
      $('hero-draw').classList.remove('hidden');
    } else {
      $('draw-date').textContent = 'Data a anunciar';
      $('countdown').textContent = '';
      $('hero-draw').classList.add('hidden');
    }
    $('draw-location').textContent = d.draw_location || '';

    const prizes = d.prizes || [];
    $('prizes-card').classList.toggle('hidden', !prizes.length);
    const frag = document.createDocumentFragment();
    const details = d.prize_details || [];
    prizes.forEach((p, i) => {
      const li = document.createElement('li');
      const o = document.createElement('span'); o.className = 'ord'; o.textContent = (i + 1) + '.º';
      const t = document.createElement('span'); t.className = 'p-text';
      const nm = document.createElement('span'); nm.className = 'p-name'; nm.textContent = p;
      t.appendChild(nm);
      if (details[i]) { const ds = document.createElement('span'); ds.className = 'p-detail'; ds.textContent = details[i]; t.appendChild(ds); }
      li.append(o, t); frag.appendChild(li);
    });
    $('prizes').replaceChildren(frag);
  }

  const publicUrl = () => location.href.split('#')[0].split('?')[0].replace(/index\.html$/, '');
  let lastData = null;
  RifaShare.wire(document, () => lastData && RifaShare.buildText(lastData, publicUrl()), (t) => {
    $('share-msg').textContent = t; $('share-msg').classList.add('show');
    setTimeout(() => $('share-msg').classList.remove('show'), 4000);
  });

  function renderBuy(d) {
    $('buy-text').textContent = d.how_to_buy || 'Para comprar, contacte um elemento da comissão de pais.';
    const frag = document.createDocumentFragment();
    for (const c of d.contacts || []) {
      const li = document.createElement('li');
      const n = document.createElement('span'); n.className = 'c-name'; n.textContent = c.name;
      li.appendChild(n);
      if (c.phone) {
        const tel = c.phone.replace(/[^\d+]/g, '');
        const a = document.createElement('a'); a.href = 'tel:' + tel; a.className = 'c-phone'; a.textContent = c.phone;
        const wa = document.createElement('a'); wa.className = 'c-wa'; wa.textContent = 'WhatsApp';
        wa.href = 'https://wa.me/' + (tel.startsWith('+') ? tel.slice(1) : (tel.length === 9 ? '351' + tel : tel)) +
          '?text=' + encodeURIComponent(`Olá! Gostava de comprar rifa(s) da ${d.event}.`);
        wa.target = '_blank'; wa.rel = 'noopener';
        li.append(a, wa);
      }
      frag.appendChild(li);
    }
    $('contacts').replaceChildren(frag);
    $('contacts').classList.toggle('hidden', !(d.contacts || []).length);
    // redes sociais para pedir rifas (as mesmas do rodapé, só as de mensagem), logo abaixo dos contactos
    const s = d.social || {};
    const links = document.createDocumentFragment();
    for (const k of ['facebook', 'instagram', 'email']) {
      if (!s[k]) continue;
      const a = document.createElement('a');
      a.className = 'social-link';
      a.href = k === 'email' ? 'mailto:' + s[k] + '?subject=' + encodeURIComponent('Rifas — ' + d.event) : s[k];
      if (k !== 'email') { a.target = '_blank'; a.rel = 'noopener'; }
      a.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor">${ICONS[k]}</svg>`;
      const t = document.createElement('span'); t.textContent = k === 'email' ? s[k] : LABELS[k];
      a.appendChild(t); links.appendChild(a);
    }
    const hasLinks = links.childNodes.length > 0;
    $('buy-social-links').replaceChildren(links);
    $('buy-social').classList.toggle('hidden', !hasLinks);
    $('buy-social-lbl').textContent = (d.contacts || []).length ? 'Ou envie-nos mensagem:' : 'Envie-nos mensagem:';
    const soldOut = d.sold.length >= d.total;
    $('buy-card').classList.toggle('hidden', soldOut);
  }

  // ---------- resultados embrulhados: desembrulhar → revelação um a um ----------
  const REVEAL_KEY = 'rifa-revealed';
  let resKey = '', revealed = false, revealing = false;
  const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise(r => setTimeout(r, reduceMotion ? Math.min(ms, 150) : ms));

  function buildResults(res) {
    const frag = document.createDocumentFragment();
    for (const r of res) {
      const li = document.createElement('li');
      if (r.position === 1) li.classList.add('first');
      const pos = document.createElement('span'); pos.className = 'r-pos';
      pos.textContent = (r.position === 1 ? '🥇 ' : '') + `${r.position}.º prémio`;
      const pr = document.createElement('span'); pr.className = 'r-prize'; pr.textContent = r.prize || '';
      const num = document.createElement('span'); num.className = 'r-num'; num.textContent = r.number;
      li.append(pos, pr, num); frag.appendChild(li);
    }
    $('results').replaceChildren(frag);
  }

  function showOpen() {
    $('gift').classList.add('hidden');
    $('drumroll').classList.add('hidden');
    $('results').classList.remove('hidden');
    $('results-note').classList.remove('hidden');
    $('results-replay').classList.remove('hidden');
    $('results').querySelectorAll('li').forEach(li => li.classList.remove('pending', 'shown'));
  }

  function showWrapped() {
    $('gift').classList.remove('hidden', 'opening');
    $('gift-btn').disabled = false;
    ['drumroll', 'results', 'results-note', 'results-replay'].forEach(id => $(id).classList.add('hidden'));
  }

  function confetti() {
    if (reduceMotion) return;
    const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
    const bits = ['⭐', '✨', '🎉', '❄️', '🎄', '🌟'];
    for (let i = 0; i < 70; i++) {
      const b = document.createElement('span');
      if (i % 3 === 0) b.textContent = bits[i % bits.length];
      else { b.className = 'bit'; b.style.background = ['#c8961a', '#a3262a', '#1d5c3a', '#f2c94c', '#ffffff'][i % 5]; }
      b.style.left = Math.random() * 100 + 'vw';
      b.style.animationDelay = (Math.random() * 0.8) + 's';
      b.style.animationDuration = (2.4 + Math.random() * 1.8) + 's';
      b.style.setProperty('--drift', (Math.random() * 160 - 80) + 'px');
      box.appendChild(b);
    }
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 5200);
  }

  async function unwrap() {
    if (revealing) return;
    revealing = true;
    $('gift-btn').disabled = true;
    $('gift').classList.add('opening');
    await wait(900);
    $('gift').classList.add('hidden');
    const items = [...$('results').querySelectorAll('li')];
    items.forEach(li => { li.classList.add('pending'); li.classList.remove('shown'); });
    $('results').classList.remove('hidden');
    const dr = $('drumroll'); dr.classList.remove('hidden');
    for (let i = items.length - 1; i >= 0; i--) {
      const li = items[i];
      dr.textContent = i === 0 ? '🥁 E o 1.º prémio vai para o número…' : `🥁 ${i + 1}.º prémio…`;
      await wait(i === 0 ? 2200 : 1100);
      li.classList.remove('pending'); li.classList.add('shown');
      if (i === 0) confetti();
      await wait(500);
    }
    dr.textContent = '🎉 Parabéns aos vencedores!';
    revealed = true; revealing = false;
    try { localStorage.setItem(REVEAL_KEY, resKey); } catch (e) {}
    $('results-note').classList.remove('hidden');
    $('results-replay').classList.remove('hidden');
    lastKey = ''; if (lastData) load();          // atualiza a grelha com os premiados
  }
  $('gift-btn').addEventListener('click', unwrap);
  $('rewrap-btn').addEventListener('click', () => {
    revealed = false;
    try { localStorage.removeItem(REVEAL_KEY); } catch (e) {}
    showWrapped(); lastKey = ''; if (lastData) load();
    $('results-card').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  });

  function renderResults(d) {
    const res = d.results || [];
    $('results-card').classList.toggle('hidden', !res.length);
    if (!res.length) { resKey = ''; revealed = false; $('legend-win').classList.add('hidden'); return; }
    const key = res.map(r => r.position + ':' + r.number + ':' + (r.prize || '')).join('|');
    if (key !== resKey) {
      resKey = key;
      buildResults(res);
      let seen = ''; try { seen = localStorage.getItem(REVEAL_KEY) || ''; } catch (e) {}
      revealed = seen === key;
      revealed ? showOpen() : showWrapped();
    }
    $('legend-win').classList.toggle('hidden', !revealed);
    // depois do sorteio: sem "Como comprar" nem a lista de prémios repetida; o topo passa a ser só informativo
    $('buy-card').classList.add('hidden');
    $('prizes-card').classList.add('hidden');
    $('hero-draw').textContent = '✦ Sorteio realizado ✦';
    $('hero-draw').classList.add('done');
    $('hero-draw').classList.remove('hidden');
    $('countdown').textContent = 'Sorteio realizado.';
    // agradecimento + música opcional
    $('thanks-card').classList.remove('hidden');
    $('thanks-text').textContent = d.thanks || 'Em nome da Associação de Pais, um enorme obrigado a todos os que compraram, venderam e divulgaram esta rifa. Cada contributo faz a diferença para as nossas crianças. Votos de um Santo e Feliz Natal! 🎄';
    const n = (d.sold || []).length;
    $('thanks-stats').textContent = n ? `Graças a vós, foram vendidas ${n} das ${d.total} rifas.` : '';
  }

  // ---------- música de Natal: arranca ao abrir (ou no 1.º toque) e pode ser desligada ----------
  const M = window.RifaMusic;
  const OFF_KEY = 'rifa-music-off';
  let musicInit = false;
  if (M && M.supported) {
    const LABEL = { on: 'Desligar música', waiting: 'Toque para ouvir', off: 'Ligar música' };
    M.onChange = (st) => {
      const b = $('music-btn');
      b.setAttribute('aria-pressed', st === 'on' ? 'true' : 'false');
      b.classList.toggle('playing', st === 'on');
      b.classList.toggle('waiting', st === 'waiting');
      $('music-label').textContent = LABEL[st];
    };
    $('music-btn').addEventListener('click', () => {
      const on = M.toggle();
      try { on ? sessionStorage.removeItem(OFF_KEY) : sessionStorage.setItem(OFF_KEY, '1'); } catch (e) {}
    });
  }
  function renderMusic(d) {
    const enabled = !!(M && M.supported) && d.music !== false;
    $('music-btn').classList.toggle('hidden', !enabled);
    if (!enabled) { if (M && M.playing) M.stop(); return; }
    if (musicInit) return;
    musicInit = true;
    let off = false; try { off = sessionStorage.getItem(OFF_KEY) === '1'; } catch (e) {}
    if (!off) M.start(); else M.onChange('off');
  }

  // ---------- logótipo (pedido uma vez) e redes sociais ----------
  let logoRequested = false;
  function renderLogo(d) {
    if (!d.has_logo || logoRequested) return;
    logoRequested = true;
    RifaAPI.publicLogo().then(src => { if (src) { $('logo').src = src; RifaAPI.setFavicon(src); } }).catch(() => {});
  }
  const ICONS = {
    website: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm6.9 6h-3a15.7 15.7 0 0 0-1.4-3.6A8 8 0 0 1 18.9 8ZM12 4c.8 1.1 1.5 2.5 1.9 4h-3.8c.4-1.5 1.1-2.9 1.9-4ZM4.3 14a8.2 8.2 0 0 1 0-4h3.3a16.5 16.5 0 0 0 0 4H4.3Zm.8 2h3a15.7 15.7 0 0 0 1.4 3.6A8 8 0 0 1 5.1 16Zm3-8h-3a8 8 0 0 1 4.4-3.6C8.9 5.5 8.4 6.7 8.1 8ZM12 20c-.8-1.1-1.5-2.5-1.9-4h3.8c-.4 1.5-1.1 2.9-1.9 4Zm2.3-6H9.7a14.7 14.7 0 0 1 0-4h4.6a14.7 14.7 0 0 1 0 4Zm.2 5.6c.6-1.1 1.1-2.3 1.4-3.6h3a8 8 0 0 1-4.4 3.6Zm1.9-5.6a16.5 16.5 0 0 0 0-4h3.3a8.2 8.2 0 0 1 0 4h-3.3Z"/>',
    facebook: '<path d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.3v7A10 10 0 0 0 22 12Z"/>',
    instagram: '<path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0 8.2a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4ZM17.3 5.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4ZM12 3.8c2.7 0 3 0 4 .1 2.7.1 4 1.4 4.1 4.1.1 1 .1 1.3.1 4s0 3-.1 4c-.1 2.7-1.4 4-4.1 4.1-1 .1-1.3.1-4 .1s-3 0-4-.1c-2.7-.1-4-1.4-4.1-4.1-.1-1-.1-1.3-.1-4s0-3 .1-4C3.9 5.3 5.2 4 8 3.9c1-.1 1.3-.1 4-.1ZM12 2c-2.7 0-3.1 0-4.1.1C4.2 2.2 2.2 4.2 2.1 7.9 2 8.9 2 9.3 2 12s0 3.1.1 4.1c.1 3.7 2.1 5.7 5.8 5.8 1 .1 1.4.1 4.1.1s3.1 0 4.1-.1c3.7-.1 5.7-2.1 5.8-5.8.1-1 .1-1.4.1-4.1s0-3.1-.1-4.1c-.1-3.7-2.1-5.7-5.8-5.8C15.1 2 14.7 2 12 2Z"/>',
    youtube: '<path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12 31 31 0 0 0 1 16.8a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8ZM9.8 15V9l5.7 3-5.7 3Z"/>',
    email: '<path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 4-8 5-8-5V6l8 5 8-5v2Z"/>',
    address: '<path d="M12 2a7 7 0 0 0-7 7c0 5.3 7 13 7 13s7-7.7 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z"/>',
    phone: '<path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2Z"/>',
  };
  const LABELS = { website: 'Site', facebook: 'Facebook', instagram: 'Instagram', youtube: 'YouTube', email: 'Email', phone: 'Telefone', address: 'Morada' };
  let lastSocial = '';
  function renderSocial(d) {
    const s = d.social || {};
    const key = JSON.stringify(s);
    if (key === lastSocial) return;
    lastSocial = key;
    const frag = document.createDocumentFragment();
    for (const k of ['address', 'website', 'facebook', 'instagram', 'youtube', 'email', 'phone']) {
      if (!s[k]) continue;
      const a = document.createElement('a');
      a.className = 'social-link' + (k === 'address' ? ' social-address' : '');
      a.href = k === 'email' ? 'mailto:' + s[k] : k === 'phone' ? 'tel:' + s[k].replace(/[^\d+]/g, '')
        : k === 'address' ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s[k]) : s[k];
      if (k !== 'email' && k !== 'phone') { a.target = '_blank'; a.rel = 'noopener'; }
      a.title = k === 'address' ? 'Abrir no mapa' : LABELS[k];
      a.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor">${ICONS[k]}</svg>`;
      const t = document.createElement('span');
      t.textContent = k === 'email' || k === 'phone' || k === 'address' ? s[k] : LABELS[k];
      a.appendChild(t);
      frag.appendChild(a);
      if (k === 'address') { const br = document.createElement('span'); br.className = 'break'; frag.appendChild(br); }
    }
    $('social').replaceChildren(frag);
    $('social').classList.toggle('hidden', !$('social').childNodes.length);
  }

  // ---------- árvore de Natal que se acende com as vendas ----------
  const LIGHT_ROWS = [[52, 2], [78, 4], [92, 4], [122, 6], [140, 4], [164, 7], [186, 8]];
  const TREE_LIGHTS = (() => {
    const pts = [];
    for (const [y, n] of LIGHT_ROWS) {
      const tier = y < 98 ? [28, 98, 60] : y < 148 ? [62, 148, 74] : [104, 204, 88];
      const half = (y - tier[0]) / (tier[1] - tier[0]) * tier[2] * 0.82;
      for (let i = 0; i < n; i++) pts.push([100 - half + (n === 1 ? half : (2 * half * i) / (n - 1)), y + (i % 2 ? 3 : -2)]);
    }
    // ordem "aleatória" fixa, para as luzes se acenderem espalhadas pela árvore
    let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    return pts.map(p => [rnd(), p]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  })();
  const LIGHT_COLORS = ['#ffd54a', '#ff5a5a', '#7fd3ff', '#ffffff', '#ffa94d', '#b9f27c'];
  (function buildTree() {
    const g = $('tree-lights'), NS = 'http://www.w3.org/2000/svg';
    TREE_LIGHTS.forEach(([x, y], i) => {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', y.toFixed(1)); c.setAttribute('r', '4.2');
      c.setAttribute('class', 'light'); c.style.setProperty('--c', LIGHT_COLORS[i % LIGHT_COLORS.length]);
      c.style.animationDelay = ((i * 0.37) % 2.4).toFixed(2) + 's';
      g.appendChild(c);
    });
  })();
  function renderTree(sold, total, drawn) {
    const all = TREE_LIGHTS.length, lit = sold >= total ? all : Math.floor(sold / total * all);
    $('tree-lights').querySelectorAll('.light').forEach((c, i) => c.classList.toggle('on', i < lit));
    $('tree-star').classList.toggle('on', sold >= total);
    const left = total - sold;
    if (drawn) {
      $('tree-title').textContent = 'A nossa árvore de Natal 🎄';
      $('tree-sub').textContent = `Com a vossa ajuda vendemos ${sold} das ${total} rifas e enchemos a árvore de luz. Obrigado a todos!`;
    } else if (left <= 0) {
      $('tree-title').textContent = 'A árvore está toda acesa! 🌟';
      $('tree-sub').textContent = 'Todas as rifas foram vendidas. Obrigado a todos!';
    } else {
      $('tree-title').textContent = 'Ajude a acender a nossa árvore! ✨';
      $('tree-sub').textContent = `Cada rifa vendida acende mais luzes. Já vendemos ${sold} de ${total} — faltam ${left} para a estrela brilhar ⭐`;
    }
  }

  // ---------- o seu número especial ----------
  function luckyCheck(n) {
    const msg = $('lucky-msg'), d = lastData;
    msg.className = 'lucky-msg'; msg.replaceChildren();
    grid.querySelectorAll('.t.lucky-hit').forEach(el => el.classList.remove('lucky-hit'));
    if (!d) return;
    if (!Number.isInteger(n) || n < 1 || n > d.total) { msg.textContent = `Os números vão de 1 a ${d.total}.`; return; }
    const sold = new Set(d.sold);
    if (!sold.has(n)) {
      msg.classList.add('ok');
      msg.textContent = `🎉 Boa escolha! O n.º ${n} ainda está disponível. Fale com a comissão de pais para o reservar.`;
      const el = grid.children[n - 1];
      if (el) { el.classList.add('lucky-hit'); el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' }); }
      return;
    }
    // sugestões: o número "ao contrário" e os vizinhos livres mais próximos
    const sug = [], add = (x) => { if (x >= 1 && x <= d.total && !sold.has(x) && !sug.includes(x)) sug.push(x); };
    add(Number(String(n).split('').reverse().join('')));
    for (let k = 1; sug.length < 3 && k < d.total; k++) { add(n + k); if (sug.length < 3) add(n - k); }
    msg.classList.add('warn');
    msg.append(`😕 O n.º ${n} já tem dono. ` + (sug.length ? 'Que tal um destes? ' : 'Já não há números livres.'));
    sug.forEach(x => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = x;
      b.addEventListener('click', () => { $('lucky-n').value = x; luckyCheck(x); });
      msg.append(b);
    });
  }
  $('lucky-form').addEventListener('submit', (e) => { e.preventDefault(); luckyCheck(Number($('lucky-n').value)); });

  let lastKey = '';
  async function load() {
    try {
      const d = await RifaAPI.publicTickets();
      $('err').classList.remove('show');
      renderInfo(d);
      lastData = d;
      renderBuy(d);
      renderResults(d);
      renderLogo(d);
      renderSocial(d);
      renderMusic(d);

      const sold = new Set(d.sold);
      $('s-sold').textContent = sold.size;
      $('s-free').textContent = d.total - sold.size;
      $('s-total').textContent = d.total;
      $('bar').style.width = (sold.size / d.total * 100) + '%';
      renderTree(sold.size, d.total, (d.results || []).length > 0);
      $('lucky').classList.toggle('hidden', (d.results || []).length > 0);
      $('price-box').classList.toggle('hidden', !d.price);
      if (d.price) $('s-price').textContent = euro(d.price);

      const wins = new Set(revealed ? (d.results || []).map(r => r.number) : []);
      const key = d.total + ':' + d.sold.join(',') + ':' + [...wins].join(',');
      if (key !== lastKey) {
        lastKey = key;
        const frag = document.createDocumentFragment();
        for (let n = 1; n <= d.total; n++) {
          const el = document.createElement('div');
          el.className = 't' + (wins.has(n) ? ' win' : sold.has(n) ? ' sold' : '');
          el.textContent = n;
          el.title = wins.has(n) ? `N.º ${n} — premiado` : sold.has(n) ? `N.º ${n} — vendida` : `N.º ${n} — disponível`;
          frag.appendChild(el);
        }
        grid.replaceChildren(frag);
      }
      $('updated').textContent = new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      $('err').textContent = RifaAPI.configured ? 'Não foi possível carregar as rifas. A tentar novamente…' : RifaAPI.notConfiguredMessage;
      $('err').classList.add('show');
    }
  }
  // ---------- presença: conta quem está a ver a página (sem dados pessoais) ----------
  // Um código aleatório fica guardado neste browser só para não contar a mesma pessoa duas vezes.
  function visitorId() {
    const make = () => (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''));
    try {
      let id = localStorage.getItem('rifa-visitor');
      if (!id || !/^[a-zA-Z0-9-]{16,64}$/.test(id)) { id = make(); localStorage.setItem('rifa-visitor', id); }
      return id;
    } catch (_) { return window.__rifaVisitor || (window.__rifaVisitor = make()); }
  }
  function heartbeat() {
    if (document.hidden || !RifaAPI.configured) return;   // separador escondido não conta como "a ver"
    RifaAPI.heartbeat(visitorId()).catch(() => {});
  }

  load();
  heartbeat();
  setInterval(load, 30000);
  setInterval(heartbeat, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { load(); heartbeat(); } });
})();
