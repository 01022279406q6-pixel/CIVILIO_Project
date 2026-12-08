"""탑 뷰 건물 그림: assets/src/top_*.webp (사용자 제공, 검은 배경 · 정사각 부지)
→ assets/tops.js (Object.assign(ART, {top_<종류>: {src, ax, ay, span}}))
부지 정사각형(box)을 잘라 검은 배경을 투명하게 하고, 기준점 = 부지 아래쪽 가운데, span = 부지 너비.
새 그림 추가: TOPS 에 한 줄 (box 는 부지 테두리 좌표; 생략하면 자동으로 찾음)"""
import base64, io, json, os, sys
from PIL import Image
import numpy as np
from scipy import ndimage
HERE = os.path.dirname(os.path.abspath(__file__))
OUT_W = 384   # 저장 너비(px) — 4×4 영주성은 더 크게
BIG = {'top_starFort': 640, 'top_lordCastle': 640, 'top_castleSiege': 640, 'top_market': 512, 'top_smithy': 512}
TOPS = {
    'top_farm':       dict(file='top_farm.webp'),
    'top_potatofarm': dict(file='top_potato.webp'),
    # 두 번째 묶음 (top_set1: 시장·철광산·빵집·대장간·주택 / top_set2: 영주성·기습당한 성·돼지 농장)
    'top_market':      dict(file='top_set1.webp', box=(135, 58, 944, 801)),
    'top_mine':        dict(file='top_set1.webp', box=(1081, 82, 1866, 801)),
    'top_bakery':      dict(file='top_set1.webp', box=(189, 880, 887, 1404)),
    'top_smithy':      dict(file='top_set1.webp', box=(1109, 875, 1835, 1404)),
    'top_house':       dict(file='top_set1.webp', box=(661, 1445, 1339, 1912)),
    'top_lordCastle':  dict(file='top_set2.webp', box=(95, 103, 954, 1092)),
    'top_castleSiege': dict(file='top_set2.webp', box=(1048, 103, 1907, 1091)),
    'top_pigsty':      dict(file='top_set2.webp', box=(671, 1160, 1330, 1832)),
    # 세 번째 묶음 (top_set3: 창고·양계장·마구간·벌목장 / top_set4: 양 농장·직조 작업장·고급 주택)
    'top_warehouse':   dict(file='top_set3.webp', box=(130, 120, 930, 890)),
    'top_coop':        dict(file='top_set3.webp', box=(1075, 126, 1866, 890)),
    'top_stable':      dict(file='top_set3.webp', box=(136, 1029, 928, 1840)),
    'top_lumber':      dict(file='top_set3.webp', box=(1072, 1000, 1865, 1840)),
    'top_sheepfarm':   dict(file='top_set4.webp', box=(71, 242, 654, 857)),
    'top_weaver':      dict(file='top_set4.webp', box=(711, 240, 1292, 857)),
    'top_townhouse':   dict(file='top_set4.webp', box=(1349, 248, 1930, 856)),
    # 네 번째 묶음 (top_set5: 능보식 요새 · [더미] 군사 훈련장 · [더미] 대포 주조소)
    'top_starFort':    dict(file='top_set5.webp', box=(29, 261, 678, 858)),
}
# 더미: 아직 게임 시스템이 없는 시설 — assets/tops_dummy.js 로만 만들고 빌드에는 넣지 않음
DUMMY = {
    'top_drillground': dict(file='top_set5.webp', box=(711, 319, 1291, 856)),   # 군사 훈련장
    'top_foundry':     dict(file='top_set5.webp', box=(1349, 240, 1930, 857)),  # 대포 주조소
}
def auto_box(im):
    px = im.load(); W, H = im.size
    pts = [(x, y) for x in range(0, int(W * .9), 2) for y in range(0, int(H * .9), 2) if max(px[x, y][:3]) > 45]
    return min(p[0] for p in pts), min(p[1] for p in pts), max(p[0] for p in pts) + 1, max(p[1] for p in pts) + 1
def make(t, key=''):
    im = Image.open(os.path.join(HERE, 'src', t['file'])).convert('RGBA')
    x0, y0, x1, y1 = t.get('box') or auto_box(im)
    im = im.crop((x0, y0, x1, y1)); W, H = im.size
    # 테두리에서 이어진 어두운 배경만 투명하게 (그림 안쪽 검은 외곽선은 유지)
    a = np.array(im); c = a[:, :, :3].astype(int); mx, mn = c.max(axis=2), c.min(axis=2)
    dark = (mx <= 38) & (mx - mn <= 6)   # 무채색 배경만 (그림의 갈색·청색 외곽선은 남김)
    lab, n = ndimage.label(dark)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    a[np.isin(lab, list(edge))] = 0
    im = Image.fromarray(a)
    ow = BIG.get(key, OUT_W); k = ow / W; im = im.resize((ow, round(H * k)), Image.LANCZOS)
    buf = io.BytesIO(); im.save(buf, 'WEBP', quality=82, method=6)
    return dict(src='data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode(), ax=ow // 2, ay=im.height, span=ow)
out = {k: make(t, k) for k, t in TOPS.items()}
for k, v in out.items():
    if len(sys.argv) > 1: open(os.path.join(sys.argv[1], k + '.webp'), 'wb').write(base64.b64decode(v['src'].split(',')[1]))
js = '// 자동 생성: assets/make_tops.py — 탑 뷰 건물 (사용자 제공 픽셀 아트)\nObject.assign(ART, ' + json.dumps(out, separators=(',', ':')) + ');\n'
open(os.path.join(HERE, 'tops.js'), 'w', encoding='utf-8').write(js)
dj = '// 자동 생성: assets/make_tops.py — 더미 (빌드에 포함하지 않음, 시스템 추가 전까지 보관)\nObject.assign(ART, ' + json.dumps({k: make(t, k) for k, t in DUMMY.items()}, separators=(',', ':')) + ');\n'
open(os.path.join(HERE, 'tops_dummy.js'), 'w', encoding='utf-8').write(dj)
print('tops.js', len(js) // 1024, 'KB', {k: (v['ax'], v['ay']) for k, v in out.items()})

# ── 운반꾼 (감자·양모·직물): 기존 운반꾼 그림에서 짐 부분만 다시 칠함 ──
import colorsys, re
def _art():
    s = open(os.path.join(HERE, 'sprites.js'), encoding='utf-8').read()
    return json.loads(s[s.index('{'):s.rindex('}') + 1])
def recolor(src_key, region, fn):
    a = _art()[src_key]
    im = Image.open(io.BytesIO(base64.b64decode(a['src'].split(',')[1]))).convert('RGBA'); px = im.load()
    x0, y0, x1, y1 = region
    for y in range(y0, min(y1, im.height)):
        for x in range(x0, min(x1, im.width)):
            r, g, b, al = px[x, y]
            if al < 30: continue
            n = fn(r, g, b)
            if n: px[x, y] = (*n, al)
    buf = io.BytesIO(); im.save(buf, 'WEBP', quality=90, method=6)
    return dict(src='data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode(), ax=a['ax'], ay=a['ay'], span=1)
def sackish(r, g, b):   # 자루의 황갈색 (옷의 녹갈색은 제외)
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    return 0.06 < h < 0.14 and s > 0.18 and l > 0.25
def potato(r, g, b):
    if not sackish(r, g, b): return None
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255); return tuple(round(v * 255) for v in colorsys.hls_to_rgb(0.07, l * 0.72, min(1, s * 1.1)))
def wool(r, g, b):
    if not sackish(r, g, b): return None
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255); return tuple(round(v * 255) for v in colorsys.hls_to_rgb(0.12, min(0.93, 0.45 + l * 0.6), 0.15))
def cloth(r, g, b):
    h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    if s > 0.15 or l < 0.18: return None   # 회색 돌덩이만
    return tuple(round(v * 255) for v in colorsys.hls_to_rgb(0.0, l * 0.9, 0.62))
car = {'c_potato': recolor('c_wheat', (0, 0, 30, 50), potato), 'c_wool': recolor('c_wheat', (0, 0, 24, 31), wool), 'c_cloth': recolor('c_ore', (12, 33, 48, 50), cloth)}
for k, v in car.items():
    if len(sys.argv) > 1: open(os.path.join(sys.argv[1], k + '.webp'), 'wb').write(base64.b64decode(v['src'].split(',')[1]))
js = js.rstrip('\n') + '\nObject.assign(ART, ' + json.dumps(car, separators=(',', ':')) + ');\n'
open(os.path.join(HERE, 'tops.js'), 'w', encoding='utf-8').write(js)
print('carriers', list(car))
