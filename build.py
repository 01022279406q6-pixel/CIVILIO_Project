"""Builds the single-file game: src/*.html + src/game1..7.js + assets/*.js -> public/index.html"""
import os, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
P = lambda *a: os.path.join(ROOT, *a)
rd = lambda p: open(p, encoding='utf-8').read()
head = rd(P('src', 'head.html'))
body = rd(P('src', 'body.html'))
sprites = ''.join(rd(P('assets', f)) for f in ('sprites.js', 'bgm.js', 'sfx.js'))
js = ''.join(rd(P('src', f'game{i}.js')) for i in range(1, 8))
mark = "// ── 스프라이트 (사용자 제공 픽셀 아트) ─────────────────\n"
assert mark in js, 'sprite marker missing'
js = js.replace(mark, mark + sprites, 1)
os.makedirs(P('public'), exist_ok=True)
with open(P('public', 'index.html'), 'w', encoding='utf-8') as f:
    f.write(head + body + '<script>\n' + js + '\n</script>\n</body>\n</html>\n')
if len(sys.argv) > 1:  # optional: dump combined JS for `node --check`
    open(sys.argv[1], 'w', encoding='utf-8').write(js)
print('built public/index.html', os.path.getsize(P('public', 'index.html')), 'bytes')
