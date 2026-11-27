#!/usr/bin/env python3
"""Gera o ambiente de testes em /hml/ a partir das páginas reais.

Correr sempre que index.html ou admin.html mudarem:
    python3 tools/build_hml.py

As páginas de /hml/ usam os mesmos JS/CSS (../assets/), mas com uma base de dados
simulada no browser (assets/demo.js) — nunca escrevem na base de dados real.
"""
import pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'hml'
OUT.mkdir(exist_ok=True)

def live_value(key):
    m = re.search(key + r"\s*:\s*'([^']*)'", (ROOT / 'config.js').read_text(encoding='utf-8'))
    return m.group(1) if m else ''

for name in ('index.html', 'admin.html'):
    html = (ROOT / name).read_text(encoding='utf-8')
    # recursos partilhados ficam na raiz
    html = re.sub(r'(href|src)="(assets/[^"]+|favicon\.ico[^"]*)"', r'\1="../\2"', html)
    # sem cliente Supabase real; base de dados simulada antes do api.js
    html = re.sub(r'\s*<script src="https://cdn\.jsdelivr\.net/npm/@supabase/[^"]+"></script>', '', html)
    ver = (re.search(r'assets/api\.js\?v=([\w-]+)', html) or [None, 'hml'])[1]
    html = html.replace('<script src="../assets/api.js', f'<script src="../assets/demo.js?v={ver}"></script>\n  <script src="../assets/api.js', 1)
    # não indexar
    html = html.replace('<head>', '<head>\n  <meta name="robots" content="noindex, nofollow">', 1)
    html = html.replace('<!DOCTYPE html>', '<!DOCTYPE html>\n<!-- GERADO por tools/build_hml.py — não editar à mão. Ambiente de testes (HML). -->', 1)
    (OUT / name).write_text(html, encoding='utf-8')

(OUT / 'config.js').write_text(f"""// GERADO por tools/build_hml.py — ambiente de testes (HML).
// DEMO: base de dados simulada neste browser (assets/demo.js). Nada é escrito no Supabase real.
// LIVE_*: usados apenas para LER a configuração pública atual (prémios, preço, contactos) como ponto de partida.
window.RIFA_CONFIG = {{
  DEMO: true,
  LIVE_SUPABASE_URL: '{live_value('SUPABASE_URL')}',
  LIVE_SUPABASE_ANON_KEY: '{live_value('SUPABASE_ANON_KEY')}',
  ADMIN_EMAIL: 'teste@hml.pt',
}};
""", encoding='utf-8')
print('hml/ gerado:', sorted(p.name for p in OUT.iterdir()))
