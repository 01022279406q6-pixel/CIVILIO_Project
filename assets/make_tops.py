"""탑 뷰 건물 그림: assets/src/top_*.webp (사용자 제공, 검은 배경 · 정사각 부지)
→ assets/tops.js (Object.assign(ART, {top_<종류>: {src, ax, ay, span}}))
부지 정사각형(box)을 잘라 검은 배경을 투명하게 하고, 기준점 = 부지 아래쪽 가운데, span = 부지 너비.
새 그림 추가: TOPS 에 한 줄 (box 는 부지 테두리 좌표; 생략하면 자동으로 찾음)"""
import base64, io, json, os
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
OUT_W = 384   # 저장 너비(px)
TOPS = {
    'top_farm':       dict(file='top_farm.webp'),
    'top_potatofarm': dict(file='top_potato.webp'),
}
def auto_box(im):
    px = im.load(); W, H = im.size
    pts = [(x, y) for x in range(0, int(W * .9), 2) for y in range(0, int(H * .9), 2) if max(px[x, y][:3]) > 45]
    return min(p[0] for p in pts), min(p[1] for p in pts), max(p[0] for p in pts) + 1, max(p[1] for p in pts) + 1
def make(t):
    im = Image.open(os.path.join(HERE, 'src', t['file'])).convert('RGBA')
    x0, y0, x1, y1 = t.get('box') or auto_box(im)
    im = im.crop((x0, y0, x1, y1)); px = im.load(); W, H = im.size
    for y in range(H):
        for x in range(W):
            r, g, b, a = px[x, y]
            if max(r, g, b) < 30: px[x, y] = (0, 0, 0, 0)
    k = OUT_W / W; im = im.resize((OUT_W, round(H * k)), Image.LANCZOS)
    buf = io.BytesIO(); im.save(buf, 'WEBP', quality=88, method=6)
    return dict(src='data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode(), ax=OUT_W // 2, ay=im.height, span=OUT_W)
out = {k: make(t) for k, t in TOPS.items()}
js = '// 자동 생성: assets/make_tops.py — 탑 뷰 건물 (사용자 제공 픽셀 아트)\nObject.assign(ART, ' + json.dumps(out, separators=(',', ':')) + ');\n'
open(os.path.join(HERE, 'tops.js'), 'w', encoding='utf-8').write(js)
print('tops.js', len(js) // 1024, 'KB', {k: (v['ax'], v['ay']) for k, v in out.items()})
