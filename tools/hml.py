#!/usr/bin/env python3
"""Ambiente de testes (HML) ⇄ site real (LIVE).

O HML (/hml/) tem a sua própria cópia das páginas e dos ficheiros (hml/assets/),
para se poder alterar e rever sem afetar o site real.

    python3 tools/hml.py sync      # LIVE → HML: copia o site real para o HML (apaga alterações por promover!)
    python3 tools/hml.py promote   # HML → LIVE: publica no site real o que foi aprovado no HML
    python3 tools/hml.py status    # mostra que ficheiros diferem entre HML e LIVE

O HML usa sempre a base de dados simulada no browser (assets/demo.js) — nunca o Supabase real.
"""
import datetime, filecmp, pathlib, re, shutil, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
HML = ROOT / 'hml'
PAGES = ('index.html', 'admin.html')
SUPABASE_CDN = '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/dist/umd/supabase.js"></script>'
GEN_NOTE = '<!-- HML: ambiente de testes. Alterar aqui, rever em /hml/ e publicar com: python3 tools/hml.py promote -->'


def live_value(key):
    m = re.search(key + r"\s*:\s*'([^']*)'", (ROOT / 'config.js').read_text(encoding='utf-8'))
    return m.group(1) if m else ''


def stamp():
    return datetime.datetime.now().strftime('%Y%m%d-%H%M')


def live_to_hml(html):
    html = re.sub(r'(href|src)="(favicon\.ico[^"]*)"', r'\1="../\2"', html)              # favicon fica na raiz
    html = re.sub(r'\n[ \t]*<script src="https://cdn\.jsdelivr\.net/npm/@supabase/[^"]+"></script>', '', html)
    ver = (re.search(r'assets/api\.js\?v=([\w-]+)', html) or [None, 'hml'])[1]
    html = html.replace('<script src="assets/api.js', f'<script src="assets/demo.js?v={ver}"></script>\n  <script src="assets/api.js', 1)
    html = html.replace('<head>', '<head>\n  <meta name="robots" content="noindex, nofollow">', 1)
    return html.replace('<!DOCTYPE html>', '<!DOCTYPE html>\n' + GEN_NOTE, 1)


def hml_to_live(html, ver):
    html = html.replace(GEN_NOTE + '\n', '')
    html = re.sub(r'<!-- GERADO[^>]*-->\n?', '', html)
    html = html.replace('  <meta name="robots" content="noindex, nofollow">\n', '')
    html = re.sub(r'\n[ \t]*<script src="assets/demo\.js[^"]*"></script>', '', html)
    html = html.replace('  <script src="config.js', '  ' + SUPABASE_CDN + '\n  <script src="config.js', 1)
    html = re.sub(r'(href|src)="\.\./(favicon\.ico[^"]*)"', r'\1="\2"', html)
    return re.sub(r'\?v=[\w-]+', f'?v={ver}', html)


def write_hml_config():
    (HML / 'config.js').write_text(f"""// Ambiente de testes (HML) — gerado por tools/hml.py.
// DEMO: base de dados simulada neste browser (assets/demo.js). Nada é escrito no Supabase real.
// LIVE_*: usados apenas para LER a configuração pública atual (prémios, preço, contactos) como ponto de partida.
window.RIFA_CONFIG = {{
  DEMO: true,
  LIVE_SUPABASE_URL: '{live_value('SUPABASE_URL')}',
  LIVE_SUPABASE_ANON_KEY: '{live_value('SUPABASE_ANON_KEY')}',
  ADMIN_EMAIL: 'teste@hml.pt',
}};
""", encoding='utf-8')


def sync():
    HML.mkdir(exist_ok=True)
    if (HML / 'assets').exists():
        shutil.rmtree(HML / 'assets')
    shutil.copytree(ROOT / 'assets', HML / 'assets')
    for p in PAGES:
        (HML / p).write_text(live_to_hml((ROOT / p).read_text(encoding='utf-8')), encoding='utf-8')
    write_hml_config()
    print('LIVE → HML: páginas e assets copiados para hml/')


def promote():
    ver = stamp()
    for f in (HML / 'assets').rglob('*'):
        if f.is_file():
            dest = ROOT / 'assets' / f.relative_to(HML / 'assets')
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(f, dest)
    for p in PAGES:
        (ROOT / p).write_text(hml_to_live((HML / p).read_text(encoding='utf-8'), ver), encoding='utf-8')
    # o HML fica igual ao LIVE, com a mesma versão
    for p in PAGES:
        (HML / p).write_text(live_to_hml((ROOT / p).read_text(encoding='utf-8')), encoding='utf-8')
    print(f'HML → LIVE: publicado (versão {ver}). Faça commit e push.')


def status():
    diffs = []
    for p in PAGES:
        a = (ROOT / p).read_text(encoding='utf-8')
        b = hml_to_live((HML / p).read_text(encoding='utf-8'), 'x')
        if re.sub(r'\?v=[\w-]+', '', a) != re.sub(r'\?v=[\w-]+', '', b):
            diffs.append(p)
    for f in (HML / 'assets').rglob('*'):
        if f.is_file():
            live = ROOT / 'assets' / f.relative_to(HML / 'assets')
            if not live.exists() or not filecmp.cmp(f, live, shallow=False):
                diffs.append('assets/' + str(f.relative_to(HML / 'assets')))
    print('Por promover (HML ≠ LIVE):' if diffs else 'HML igual ao LIVE.')
    for d in diffs:
        print('  -', d)


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'status'
    {'sync': sync, 'promote': promote, 'status': status}.get(cmd, lambda: print(__doc__))()
