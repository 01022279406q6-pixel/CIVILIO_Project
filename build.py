"""Build the game.

  python3 build.py            -> public/index.html + public/assets/*  (web: images/sounds as separate cached files)
                                 build/kingdom_single.html             (single self-contained file, for the Claude artifact)
  python3 build.py --check X  -> also dump the combined JS to X for `node --check`
"""
import base64, hashlib, os, re, shutil, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
P = lambda *a: os.path.join(ROOT, *a)
rd = lambda p: open(p, encoding='utf-8').read()

head = rd(P('src', 'head.html'))
body = rd(P('src', 'body.html'))
assets_js = ''.join(rd(P('assets', f)) for f in ('sprites.js', 'units.js', 'tops.js', 'bgm.js', 'sfx.js'))
# v3.15 다국어: src/lang/<언어>.json (한국어 원문 조각 → 번역) 을 한 표로 묶어 게임 코드 맨 앞에 넣음
import json as _json
LANG_CODES = ('en', 'zh', 'ja', 'de', 'fr', 'ru')
_tables = {l: _json.load(open(P('src', 'lang', l + '.json'), encoding='utf-8')) for l in LANG_CODES if os.path.exists(P('src', 'lang', l + '.json'))}
_keys = sorted(set().union(*[t.keys() for t in _tables.values()])) if _tables else []
_data = {'keys': _keys, **{l: [_tables.get(l, {}).get(k, '') for k in _keys] for l in LANG_CODES}}
i18n_js = rd(P('src', 'i18n.js')) + 'var I18N_DATA = ' + _json.dumps(_data, ensure_ascii=False, separators=(',', ':')) + ';\nsetLang(i18nDetect(), false);\n'
js = i18n_js + ''.join(rd(P('src', f'game{i}.js')) for i in (1, 2, 11, 12, 3, 4, 5, 6, 7, 8, 9, 10, 13, 14, 15, 16))   # game15(v3.12 라이벌 영주) · game14(v3.11 봉건 개편)는 맨 마지막   # game13(v3.10 신대륙)은 맨 뒤 — 영지전·지도 일부를 신대륙 개척으로 바꿈   # game11(v3.6 시설·기술 정의)은 game2 바로 뒤 — 첫 화면 그리기 전에 상수가 있어야 함
MARK = "// ── 스프라이트 (사용자 제공 픽셀 아트) ─────────────────\n"
assert MARK in js, 'sprite marker missing'

def page(asset_code):
    code = js.replace(MARK, MARK + asset_code, 1)
    return head + body + '<script>\n' + code + '\n</script>\n</body>\n</html>\n', code

# 1) single file (data: URIs inline)
os.makedirs(P('build'), exist_ok=True)
single, code_single = page(assets_js)
open(P('build', 'kingdom_single.html'), 'w', encoding='utf-8').write(single)

# 2) web build: every data: URI becomes a content-hashed file under public/assets/
EXT = {'image/webp': 'webp', 'image/png': 'png', 'audio/mpeg': 'mp3'}
out_dir = P('public', 'assets')
shutil.rmtree(P('public'), ignore_errors=True)
os.makedirs(out_dir)
total = 0
def extract(m):
    global total
    mime, data = m.group(1), base64.b64decode(m.group(2))
    name = hashlib.sha256(data).hexdigest()[:16] + '.' + EXT.get(mime, 'bin')
    path = os.path.join(out_dir, name)
    if not os.path.exists(path):
        open(path, 'wb').write(data); total += len(data)
    return '"assets/' + name + '"'
web_assets = re.sub(r'"data:([\w/+.-]+);base64,([A-Za-z0-9+/=]+)"', extract, assets_js)
assert 'data:' not in web_assets.replace('data:image/svg', ''), 'unconverted data URI left'
web, code_web = page(web_assets)
open(P('public', 'index.html'), 'w', encoding='utf-8').write(web)

if len(sys.argv) > 2 and sys.argv[1] == '--check':
    open(sys.argv[2], 'w', encoding='utf-8').write(code_web)
n = len(os.listdir(out_dir))
print(f'web:    public/index.html {os.path.getsize(P("public", "index.html")):,} B + {n} asset files {total:,} B')
print(f'single: build/kingdom_single.html {os.path.getsize(P("build", "kingdom_single.html")):,} B')
# 3) 내려받기 파일 (Windows zip — desktop/build_exe.sh 로 만들어 downloads/ 에 둠) → public/download/
if os.path.isdir(P('downloads')):
    shutil.copytree(P('downloads'), P('public', 'download'), dirs_exist_ok=True)
    print('download:', ', '.join(f'{f} {os.path.getsize(P("downloads", f)):,} B' for f in sorted(os.listdir(P('downloads')))))
