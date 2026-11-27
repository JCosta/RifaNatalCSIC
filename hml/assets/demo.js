'use strict';
/* =============================================================================
   AMBIENTE DE TESTES (HML)
   Um "Supabase" simulado que corre só neste browser (localStorage).
   Implementa as mesmas funções que supabase/schema.sql, para as páginas em /hml/
   funcionarem exatamente como as reais — sem nunca escrever na base de dados real.
   A única ligação ao site real é uma LEITURA da configuração pública (prémios,
   preço, contactos) para os dados de teste serem realistas.
   ============================================================================= */
window.RifaDemo = (() => {
  const KEY = 'rifa-hml-db-v1';
  const SESSION = 'rifa-hml-session';
  const ONLINE_WINDOW = 75 * 1000;

  // ---------- armazenamento ----------
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (_) { return null; } };
  const save = (db) => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (_) { /* quota */ } };
  const now = () => new Date().toISOString();
  const lisbonDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(d);
  const rid = () => Math.random().toString(16).slice(2, 10).toUpperCase();
  const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
  const err = (message, code = '22023') => ({ message, code });

  const DEFAULT_SETTINGS = {
    organization: 'Associação de Pais do Centro Social da Imaculada Conceição',
    event_name: 'Rifa de Natal', total_tickets: 250, ticket_price: 2,
    draw_date: '2026-12-07', draw_location: '', purpose: 'Angariação de fundos para as atividades de Natal das crianças.',
    prizes: ['Cabaz de Natal', 'Bicicleta infantil', 'Vale de compras'], prize_details: ['', '', ''],
    contacts: [{ name: 'Elemento da comissão (teste)', phone: '+351 912 000 000' }],
    how_to_buy: 'Para comprar, fale com um elemento da comissão de pais ou envie-nos mensagem pelas redes sociais.',
    social: {}, logo: '', results: [], results_published: false,
  };

  const FIRST = ['Ana', 'João', 'Maria', 'Pedro', 'Rita', 'Tiago', 'Inês', 'Rui', 'Sofia', 'Miguel', 'Beatriz', 'Carlos', 'Joana', 'Luís', 'Marta', 'Nuno', 'Teresa', 'Paulo'];
  const LAST = ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Oliveira', 'Costa', 'Rodrigues', 'Martins', 'Sousa', 'Fernandes', 'Gonçalves', 'Gomes', 'Lopes', 'Marques'];
  const SELLERS = ['Utilizador de testes', 'Vendedor A (teste)', 'Vendedor B (teste)'];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  // ---------- dados iniciais ----------
  async function liveSettings(cfg) {
    // Só leitura da configuração pública do site real (nunca escreve). Falha → valores por omissão.
    if (!cfg.LIVE_SUPABASE_URL || !cfg.LIVE_SUPABASE_ANON_KEY) return null;
    try {
      const r = await fetch(cfg.LIVE_SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/rpc/public_tickets', {
        method: 'POST',
        headers: { apikey: cfg.LIVE_SUPABASE_ANON_KEY, Authorization: 'Bearer ' + cfg.LIVE_SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
        body: '{}',
      });
      if (!r.ok) return null;
      const d = await r.json();
      return {
        organization: d.organization || DEFAULT_SETTINGS.organization, event_name: d.event || DEFAULT_SETTINGS.event_name,
        total_tickets: d.total || 250, ticket_price: d.price || 0, draw_date: d.draw_date || '', draw_location: d.draw_location || '',
        purpose: d.purpose || '', prizes: d.prizes || [], prize_details: d.prize_details || [], contacts: d.contacts || [],
        how_to_buy: d.how_to_buy || '', social: d.social || {},
      };
    } catch (_) { return null; }
  }

  function seedSales(db) {
    const total = db.settings.total_tickets;
    const free = Array.from({ length: total }, (_, i) => i + 1).sort(() => Math.random() - 0.5);
    const target = Math.round(total * 0.55);
    let used = 0;
    const days = 20;
    while (used < target) {
      const qty = Math.min(target - used, pick([1, 1, 1, 2, 2, 3, 5]));
      const nums = free.splice(0, qty);
      const name = `${pick(FIRST)} ${pick(LAST)}`;
      const created = new Date(Date.now() - Math.random() * days * 864e5).toISOString();
      const order = rid();
      const phone = Math.random() < 0.85 ? `+351 9${pick(['1', '2', '3', '6'])}${String(Math.floor(Math.random() * 1e7)).padStart(7, '0').replace(/(\d)(\d{3})(\d{3})/, '$1 $2 $3')}` : '';
      const email = phone && Math.random() < 0.7 ? '' : `${name.split(' ')[0].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')}@exemplo.pt`;
      const seller = pick(SELLERS), paid = Math.random() < 0.85;
      for (const n of nums) db.sales.push({ number: n, order_id: order, buyer_name: name, phone, email, seller, notes: '', paid, created_at: created, updated_at: created });
      used += qty;
    }
    // histórico de visitas fictício (14 dias)
    for (let i = 13; i >= 1; i--) {
      const day = lisbonDay(new Date(Date.now() - i * 864e5));
      const n = Math.round(8 + (13 - i) * 4 + Math.random() * 10);
      db.visits[day] = Array.from({ length: n }, (_, k) => `seed-${i}-${k}`);
    }
  }

  let seeding = null;                          // evita duas sementeiras em paralelo na 1.ª visita
  async function ensureDb(cfg) {
    const db = load();
    if (db) return db;
    if (!seeding) seeding = seedDb(cfg).finally(() => { seeding = null; });
    return seeding;
  }
  async function seedDb(cfg) {
    let db;
    const live = await liveSettings(cfg);
    const again = load(); if (again) return again;
    db = { settings: { ...DEFAULT_SETTINGS, ...(live || {}), logo: '', results: [], results_published: false }, sales: [], audit: [], visits: {}, online: {}, seededFromLive: !!live };
    seedSales(db);
    save(db);
    return db;
  }

  // ---------- regras (espelho de supabase/schema.sql) ----------
  const sold = (db) => db.sales.map(s => s.number).sort((a, b) => a - b);
  const sellerName = (session) => (session && (session.name || session.email)) || 'Utilizador de testes';

  function validateBuyer(a, seller) {
    const name = clean(a.p_buyer_name, 120);
    const ph = window.RifaAPI.normalizePhone(clean(a.p_phone, 40));
    const em = window.RifaAPI.checkEmail(clean(a.p_email, 160));
    const errs = [];
    if (!name) errs.push('O nome do comprador é obrigatório.');
    if (!ph) errs.push('Telefone inválido. Exemplos: 912 345 678 (Portugal), +55 11 98765-4321 (Brasil) ou +indicativo para outros países.');
    if (!em.ok) errs.push('Email inválido (ex.: nome@gmail.com).');
    if (ph && em.ok && !ph.value && !em.value) errs.push('Indique pelo menos um contacto (telefone ou email).');
    if (errs.length) throw err(errs.join(' '));
    return { buyer_name: name, phone: ph.value, email: em.value, seller, notes: clean(a.p_notes, 500) };
  }

  function audit(db, session, action, number, details) {
    db.audit.push({ at: now(), actor: session && session.email, action, number, details: String(details).slice(0, 500) });
  }

  const RPC = {
    public_tickets(db) {
      const s = db.settings;
      return {
        organization: s.organization, event: s.event_name || 'Rifa de Natal', purpose: s.purpose || '',
        draw_date: s.draw_date || null, draw_location: s.draw_location || null,
        prizes: s.prizes || [], prize_details: s.prize_details || [], contacts: s.contacts || [], how_to_buy: s.how_to_buy || '',
        social: s.social || {}, has_logo: !!s.logo, total: s.total_tickets, price: s.ticket_price || null, sold: sold(db),
        results: s.results_published ? (s.results || []) : [],
        thanks: s.results_published ? (s.thanks_message || null) : null,
        music: s.music !== false,
      };
    },
    public_logo(db) { return db.settings.logo || null; },
    public_heartbeat(db, a) {
      const v = String(a.p_visitor || '');
      if (!/^[a-zA-Z0-9-]{16,64}$/.test(v)) return null;
      const day = lisbonDay();
      db.visits[day] = db.visits[day] || [];
      if (!db.visits[day].includes(v)) db.visits[day].push(v);
      db.online[v] = Date.now();
      return null;
    },
    whoami(db, a, session) { return { email: session.email, name: session.name }; },
    admin_data(db) {
      const by = {};
      for (const s of db.sales) { by[s.seller] = by[s.seller] || { seller: s.seller, total: 0, paid: 0 }; by[s.seller].total++; if (s.paid) by[s.seller].paid++; }
      return {
        total: db.settings.total_tickets, price: db.settings.ticket_price || null,
        sales: [...db.sales].sort((x, y) => x.number - y.number),
        sellers: Object.values(by).sort((x, y) => y.total - x.total || x.seller.localeCompare(y.seller)),
      };
    },
    admin_stats(db) {
      const today = lisbonDay();
      const all = new Set(Object.values(db.visits).flat());
      const days = Array.from({ length: 14 }, (_, i) => {
        const d = lisbonDay(new Date(Date.now() - (13 - i) * 864e5));
        return { day: d, visitors: (db.visits[d] || []).length };
      });
      return {
        online: Object.values(db.online).filter(t => Date.now() - t < ONLINE_WINDOW).length,
        today: (db.visits[today] || []).length, total: all.size, days,
      };
    },
    create_sale(db, a, session) {
      const total = db.settings.total_tickets;
      const nums = [...new Set(a.p_numbers || [])].sort((x, y) => x - y);
      if (!nums.length || nums.some(n => !Number.isInteger(n) || n < 1 || n > total)) throw err(`Número(s) inválido(s). Use valores entre 1 e ${total}.`);
      const b = validateBuyer(a, sellerName(session));
      const taken = nums.filter(n => db.sales.some(s => s.number === n));
      if (taken.length) throw err(`Já vendido(s): ${taken.join(', ')}.`, '23505');
      const order = rid(), t = now();
      for (const n of nums) db.sales.push({ number: n, order_id: order, ...b, paid: a.p_paid !== false, created_at: t, updated_at: t });
      audit(db, session, 'venda', nums[0], `compra ${order} | ${b.buyer_name}`);
      return { ok: true, numbers: nums, order_id: order };
    },
    update_sale(db, a, session) {
      const s = db.sales.find(x => x.number === a.p_number);
      if (!s) throw err('Rifa não encontrada.', 'P0002');
      const b = validateBuyer(a, s.seller);
      const group = a.p_apply_to_order === false ? [s] : db.sales.filter(x => x.order_id === s.order_id);
      if (a.p_apply_to_order === false && db.sales.filter(x => x.order_id === s.order_id).length > 1) s.order_id = rid();
      for (const g of group) Object.assign(g, b, { seller: g.seller, paid: a.p_paid !== false, updated_at: now() });
      audit(db, session, 'edição', a.p_number, b.buyer_name);
      return { ok: true };
    },
    delete_sale(db, a, session) {
      const s = db.sales.find(x => x.number === a.p_number);
      if (!s) throw err('Rifa não encontrada.', 'P0002');
      const nums = a.p_scope === 'order' ? db.sales.filter(x => x.order_id === s.order_id).map(x => x.number) : [a.p_number];
      db.sales = db.sales.filter(x => !nums.includes(x.number));
      audit(db, session, 'anulação', a.p_number, nums.join(', '));
      return { ok: true, numbers: nums };
    },
    get_settings(db) { return db.settings; },
    save_settings(db, a, session) {
      const p = a.p_data || {}, cur = db.settings, errs = [];
      const price = Math.round(Number(String(p.ticket_price ?? '0').replace(',', '.') || 0) * 100) / 100;
      if (!Number.isFinite(price) || price < 0 || price > 10000) errs.push('Preço inválido.');
      const total = p.total_tickets === undefined || p.total_tickets === '' ? cur.total_tickets : Number(p.total_tickets);
      const maxSold = Math.max(0, ...sold(db));
      if (!Number.isInteger(total) || total < 1 || total > 10000) errs.push('Número de rifas inválido (entre 1 e 10000).');
      else if (total < maxSold) errs.push(`Não é possível reduzir para ${total} rifas: o n.º ${maxSold} já foi vendido.`);
      const dd = clean(p.draw_date, 16);
      if (dd && !/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(dd)) errs.push('Data do sorteio inválida.');
      const names = Array.isArray(p.prizes) ? p.prizes : [], dets = Array.isArray(p.prize_details) ? p.prize_details : [];
      const prizes = [], prize_details = [];
      names.forEach((n, i) => { const nm = clean(n, 200); if (nm) { prizes.push(nm); prize_details.push(clean(dets[i], 300)); } });
      const contacts = [];
      for (const c of (Array.isArray(p.contacts) ? p.contacts : [])) {
        const name = clean(c && c.name, 80), raw = clean(c && c.phone, 40);
        if (!name && !raw) continue;
        const ph = window.RifaAPI.normalizePhone(raw);
        if (!name) errs.push('Cada contacto da comissão precisa de um nome.');
        if (!ph) errs.push(`Telefone inválido: ${raw} (ex.: 912 345 678 ou +55 11 98765-4321).`);
        contacts.push({ name, phone: ph ? ph.value : raw });
      }
      let social = cur.social || {};
      if (p.social && typeof p.social === 'object') {
        social = {};
        for (const k of ['website', 'facebook', 'instagram', 'youtube']) {
          let v = clean(p.social[k], 300);
          if (!v) continue;
          if (!/^https?:\/\//i.test(v)) v = 'https://' + v;
          if (/[\s<>"]/.test(v) || !/^https?:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/.*)?$/i.test(v)) errs.push(`Link inválido em ${k[0].toUpperCase() + k.slice(1)} (ex.: facebook.com/pagina).`);
          else social[k] = v;
        }
        const em = window.RifaAPI.checkEmail(p.social.email);
        if (!em.ok) errs.push('Email da instituição inválido.'); else if (em.value) social.email = em.value;
        const ph = window.RifaAPI.normalizePhone(p.social.phone);
        if (!ph) errs.push('Telefone da instituição inválido.'); else if (ph.value) social.phone = ph.value;
        const addr = clean(p.social.address, 200); if (addr) social.address = addr;
      }
      let logo = cur.logo || '';
      if ('logo' in p) {
        logo = p.logo || '';
        if (logo && (!/^data:image\/(png|jpeg|webp);base64,/.test(logo) || logo.length > 350000)) errs.push('Imagem inválida ou demasiado grande (use PNG, JPG ou WebP).');
      }
      if (errs.length) throw err([...new Set(errs)].join(' '));
      db.settings = {
        ...cur, organization: clean(p.organization, 160), event_name: clean(p.event_name, 120) || 'Rifa de Natal',
        ticket_price: price, total_tickets: total, draw_date: dd, draw_location: clean(p.draw_location, 200),
        purpose: String(p.purpose || '').trim().slice(0, 2000), prizes, prize_details, contacts,
        how_to_buy: clean(p.how_to_buy, 300), social, logo,
      };
      audit(db, session, 'configuração', null, '');
      return db.settings;
    },
    save_results(db, a, session) {
      const total = db.settings.total_tickets;
      const rows = (Array.isArray(a.p_results) ? a.p_results : []).filter(r => String(r.number ?? '').trim() !== '');
      const bad = rows.filter(r => !/^\d+$/.test(String(r.number).trim()) || +r.number < 1 || +r.number > total).map(r => r.number);
      if (bad.length) throw err(`Número(s) sorteado(s) inválido(s): ${bad.join(', ')}. Use valores entre 1 e ${total}.`);
      const res = rows.map((r, i) => ({ position: +r.position || i + 1, prize: clean(r.prize, 200), number: +r.number })).sort((x, y) => x.position - y.position);
      if (new Set(res.map(r => r.number)).size !== res.length) throw err('O mesmo número não pode ganhar dois prémios.');
      if (a.p_published && !res.length) throw err('Indique pelo menos um número sorteado antes de publicar.');
      db.settings.results = res; db.settings.results_published = !!a.p_published;
      if (a.p_thanks !== undefined && a.p_thanks !== null) db.settings.thanks_message = String(a.p_thanks).trim().slice(0, 1000);
      if (a.p_music !== undefined && a.p_music !== null) db.settings.music = !!a.p_music;
      audit(db, session, a.p_published ? 'resultados publicados' : 'resultados guardados', null, JSON.stringify(res));
      return { results: res, results_published: !!a.p_published };
    },
  };
  const PUBLIC = new Set(['public_tickets', 'public_logo', 'public_heartbeat']);

  // ---------- cliente com a mesma interface que o supabase-js ----------
  function createClient(cfg) {
    const getSession = () => { try { return JSON.parse(localStorage.getItem(SESSION)) || null; } catch (_) { return null; } };
    return {
      async rpc(fn, args = {}) {
        try {
          const db = await ensureDb(cfg);
          const session = getSession();
          if (!RPC[fn]) return { data: null, error: err('Função desconhecida: ' + fn) };
          if (!PUBLIC.has(fn) && !session) return { data: null, error: err('Sem permissão. Faça login novamente.', '42501') };
          const data = RPC[fn](db, args, session);
          save(db);
          return { data: data === undefined ? null : JSON.parse(JSON.stringify(data)), error: null };
        } catch (e) { return { data: null, error: e && e.message ? e : err(String(e)) }; }
      },
      auth: {
        async signInWithPassword({ email, password }) {
          if (password !== 'teste') return { data: null, error: { message: 'Invalid login credentials' } };
          const name = String(email).split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) + ' (teste)';
          localStorage.setItem(SESSION, JSON.stringify({ email: String(email).toLowerCase(), name }));
          return { data: {}, error: null };
        },
        async signOut() { localStorage.removeItem(SESSION); return { error: null }; },
        async getSession() { return { data: { session: getSession() }, error: null }; },
      },
    };
  }

  function reset() {
    try { localStorage.removeItem(KEY); localStorage.removeItem(SESSION); } catch (_) {}
    location.reload();
  }

  // ---------- faixa "AMBIENTE DE TESTES" em todas as páginas HML ----------
  function banner() {
    if (!document.title.startsWith('[TESTES]')) document.title = '[TESTES] ' + document.title;
    const bar = document.createElement('div');
    bar.className = 'hml-banner';
    bar.setAttribute('role', 'note');
    const txt = document.createElement('span');
    txt.innerHTML = '<strong>🧪 AMBIENTE DE TESTES (HML)</strong> — dados fictícios, guardados só neste browser. Nada aqui aparece no site real.';
    const btn = document.createElement('button');
    btn.type = 'button'; btn.textContent = 'Repor dados de teste';
    let armed = false;
    btn.addEventListener('click', () => {
      if (!armed) { armed = true; btn.textContent = 'Confirmar: apagar tudo e recomeçar'; setTimeout(() => { armed = false; btn.textContent = 'Repor dados de teste'; }, 4000); return; }
      reset();
    });
    bar.append(txt, btn);
    document.body.prepend(bar);
    const pw = document.getElementById('password');
    if (pw && !document.getElementById('hml-login-hint')) {
      const h = document.createElement('p');
      h.id = 'hml-login-hint'; h.className = 'hml-hint';
      h.textContent = 'Testes: use qualquer email e a password "teste".';
      pw.insertAdjacentElement('afterend', h);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', banner); else banner();

  return { createClient, reset };
})();
