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
BIG = {'ship_liner': 320, 'ship_liner_sunk': 320, 'ship_war': 320, 'ship_war_sunk': 320, 'br_stone': 256, 'br_pontoon': 256, 'top_church': 576, 'top_library': 576, 'top_sawmill': 576, 'top_starFort': 640, 'top_lordCastle': 640, 'top_castleSiege': 640, 'top_market': 512, 'top_smithy': 512, 'top_monastery': 576, 'top_rivalCastle': 576}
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
    # 다섯 번째 묶음 (top_set6: 풍차 제재소 · 화약 작업장) — 풍차 날개는 따로 떼어 돌림 (rotor)
    'top_sawmill':     dict(file='top_set8.webp', box=(1080, 1012, 1860, 1822), rotor=dict(file='top_set6.webp', at=(1320, 1200), hub=(415, 295), R=262, exclude=[(392, 336, 442, 408)], arms=[(-185, -168), (175, -183), (-175, 180), (185, 165)])),
    'top_powdermill':  dict(file='top_set6.webp', box=(1063, 150, 1838, 953)),
    'top_drillground': dict(file='top_set5.webp', box=(711, 319, 1291, 856)),   # 군사 훈련장
    'top_foundry':     dict(file='top_set5.webp', box=(1349, 240, 1930, 857)),  # 대포 주조소
    'top_printshop':   dict(file='top_set7.webp', box=(68, 252, 660, 860)),
    # 계몽 시대 (v3.8) — top_set9: 성당 · 밀 농장(개축) · 감자 농장(개축) / top_set10: 주택(→ 최고급 주택) · 창고(개축) · 격납고 · 도서관
    'top_church':      dict(file='top_set9.webp', box=(71, 167, 653, 857)),
    'top_farm_e':      dict(file='top_set9.webp', box=(713, 282, 1286, 852)),
    'top_potatofarm_e': dict(file='top_set9.webp', box=(1352, 282, 1927, 852)),
    'top_townhouse_e': dict(file='top_set10.webp', box=(284, 47, 865, 501)),
    'top_warehouse_e': dict(file='top_set10.webp', box=(1133, 72, 1717, 502)),
    'top_hangar':      dict(file='top_set10.webp', box=(283, 596, 867, 1028)),
    'top_library':     dict(file='top_set10.webp', box=(1133, 578, 1719, 1027)),
    # v3.11 봉건 시대 — top_set11: 채석장 / top_set12: 수도원 / top_set13: 물레방아 · 풍차 (글자 아래 띠는 뺌)
    'top_quarry':      dict(file='top_set11.webp', box=(262, 277, 1740, 1723)),
    'top_monastery':   dict(file='top_set12.webp', box=(181, 261, 1824, 1720)),
    'top_watermill':   dict(file='top_set13.webp', box=(133, 109, 932, 969)),
    'top_windmill':    dict(file='top_set13.webp', box=(1070, 110, 1868, 969)),
    # v3.12 라이벌 영주 — top_set14: 라이벌 영주성 · 깃발 (글자 아래 띠는 뺌)
    'top_rivalCastle': dict(file='top_set14.webp', box=(60, 210, 552, 792), bg=29),
    'top_rivalBanner': dict(file='top_set14.webp', box=(612, 255, 985, 792), bg=29),
    # 다리 (bridges.webp) — 다리 판만 잘라 강 1칸 + 양쪽 길 반 칸씩 덮음
    'br_stone':        dict(file='bridges.webp', box=(204, 412, 829, 700)),
    'br_pontoon':      dict(file='bridges.webp', box=(1142, 460, 1827, 700)),
    # v3.10 선박 (ships.webp) — 바다 배경을 파란색 기준으로 걷어냄 (seakey)
    'ship_liner':      dict(file='ships.webp', box=(99, 99, 932, 873), seakey=True),
    'ship_liner_sunk': dict(file='ships.webp', box=(1068, 99, 1901, 873), seakey=True),
    'ship_war':        dict(file='ships.webp', box=(99, 1063, 932, 1836), seakey=True),
    'ship_war_sunk':   dict(file='ships.webp', box=(1068, 1063, 1901, 1836), seakey=True),
}
# 더미: 아직 게임 시스템이 없는 시설 — assets/tops_dummy.js 로만 만들고 빌드에는 넣지 않음
DUMMY = {}
def perp_spars(dx, dy, arms):   # 가장 가까운 날개 축까지의 거리
    d = None
    for ax_, ay_ in arms:
        L = np.hypot(ax_, ay_); p = np.abs(dx * (-ay_ / L) + dy * (ax_ / L)) + np.where(dx * ax_ + dy * ay_ < 0, 1e9, 0)
        d = p if d is None else np.minimum(d, p)
    return d
def split_rotor(im, r):
    # 풍차 날개를 떼어 낸 본 그림(빈자리는 주변 색으로 메움)과 날개 층을 돌려줌
    a = np.array(im).astype(float); H, W = a.shape[:2]; hx, hy = r['hub']; R = r['R']
    yy, xx = np.mgrid[0:H, 0:W]; dx = xx - hx; dy = yy - hy
    c = a[:, :, :3].astype(int); light = (c.min(axis=2) > 135) & (c.max(axis=2) - c.min(axis=2) < 80)
    mask = np.zeros((H, W), bool)
    for ax_, ay_ in r['arms']:
        L = np.hypot(ax_, ay_); ux, uy = ax_ / L, ay_ / L; px, py = -uy, ux
        along = dx * ux + dy * uy; perp = dx * px + dy * py; inR = (along >= 0) & (along <= R)
        pos = (light & inR & (perp > 0) & (perp < 70)).sum(); neg = (light & inR & (perp < 0) & (perp > -70)).sum(); sd = 1 if pos > neg else -1
        rect = inR & (sd * perp >= -9) & (sd * perp <= 66)
        mask |= (inR & (np.abs(perp) <= 9)) | (ndimage.binary_dilation(light & rect, iterations=6) & rect)
    mask |= (dx ** 2 + dy ** 2) <= 22 ** 2
    mask = ndimage.binary_closing(mask, iterations=2)
    for ex0, ey0, ex1, ey1 in r.get('exclude', []): mask[ey0:ey1, ex0:ex1] &= (np.hypot(dx, dy)[ey0:ey1, ex0:ex1] < 22) | (np.abs(perp_spars(dx, dy, r['arms']))[ey0:ey1, ex0:ex1] <= 9)
    hole = ndimage.binary_dilation(mask, iterations=3)   # 날개 외곽선까지 지운 뒤 메움
    # 날개 층
    rot = np.zeros((H, W, 4), np.uint8); rot[mask, :3] = c[mask]; rot[mask, 3] = 255
    rim = Image.fromarray(rot).crop((hx - R - 4, hy - R - 4, hx + R + 4, hy + R + 4))
    # 본 그림: 가려졌던 곳을 바깥에서부터 이웃 평균으로 채움
    base = a[:, :, :3].copy(); known = ~hole
    y0, y1, x0, x1 = max(0, hy - R - 10), min(H, hy + R + 10), max(0, hx - R - 10), min(W, hx + R + 10)
    B = base[y0:y1, x0:x1]; K = known[y0:y1, x0:x1].copy()
    while not K.all():
        acc = np.zeros_like(B); n = np.zeros(K.shape)
        for sy, sx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            Ks = np.roll(np.roll(K, sy, 0), sx, 1); Bs = np.roll(np.roll(B, sy, 0), sx, 1)
            acc += Bs * Ks[:, :, None]; n += Ks
        new = (~K) & (n > 0)
        B[new] = acc[new] / n[new][:, None]; K |= new
    for _ in range(40):   # 메운 곳만 살짝 부드럽게
        sm = (np.roll(B, 1, 0) + np.roll(B, -1, 0) + np.roll(B, 1, 1) + np.roll(B, -1, 1)) / 4
        m = hole[y0:y1, x0:x1]; B[m] = sm[m]
    base[y0:y1, x0:x1] = B
    alpha = a[:, :, 3:4].copy() if a.shape[2] == 4 else np.full((H, W, 1), 255.0)
    alpha[hole & (base.max(axis=2) < 70), 0] = 0   # 하늘(검은 배경)이었던 자리는 투명하게
    out = np.concatenate([base, alpha], axis=2)
    return Image.fromarray(out.clip(0, 255).astype(np.uint8)), (rim, (hx, hy), R, hole)
def auto_box(im):
    px = im.load(); W, H = im.size
    pts = [(x, y) for x in range(0, int(W * .9), 2) for y in range(0, int(H * .9), 2) if max(px[x, y][:3]) > 45]
    return min(p[0] for p in pts), min(p[1] for p in pts), max(p[0] for p in pts) + 1, max(p[1] for p in pts) + 1
def make(t, key=''):
    im = Image.open(os.path.join(HERE, 'src', t['file'])).convert('RGBA')
    x0, y0, x1, y1 = t.get('box') or auto_box(im)
    rotor = None
    if t.get('rotor'):
        r = t['rotor']
        if r.get('file'):   # 날개 없는 바탕 그림 + 다른 그림에서 떼어 낸 날개 (축 끝 at 에 붙임)
            _, rotor = split_rotor(Image.open(os.path.join(HERE, 'src', r['file'])).convert('RGBA'), r)
            rotor = (rotor[0], r['at'], rotor[2], None)
        else: im, rotor = split_rotor(im, r)
    im = im.crop((x0, y0, x1, y1)); W, H = im.size
    # 테두리에서 이어진 어두운 배경만 투명하게 (그림 안쪽 검은 외곽선은 유지)
    a = np.array(im); c = a[:, :, :3].astype(int); mx, mn = c.max(axis=2), c.min(axis=2)
    if t.get('seakey'):   # 파란 바다 배경 → 투명 (돛·연기·나무는 붉은 기가 파랑보다 커서 남음) · 작은 부스러기 점은 버림
        keep = ndimage.binary_opening(~(c[:, :, 2] > c[:, :, 0] + 18), iterations=2)
        lab, n = ndimage.label(keep); sz = ndimage.sum(keep, lab, range(1, n + 1))
        keep = ndimage.binary_fill_holes(ndimage.binary_closing(np.isin(lab, [j + 1 for j, v in enumerate(sz) if v > 400]), iterations=3))
        a[:, :, 3] = (ndimage.gaussian_filter(keep.astype(float), 1.2) * 255).clip(0, 255).astype(np.uint8)
    dark = (mx <= 38) & (mx - mn <= 6)   # 무채색 배경만 (그림의 갈색·청색 외곽선은 남김)
    if t.get('bg') is not None: dark = (np.abs(c - t['bg']).max(axis=2) <= 4) & (mx - mn <= 2)   # 배경색이 정해진 그림 (어두운 돌벽은 남김)
    lab, n = ndimage.label(dark)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    a[np.isin(lab, list(edge))] = 0
    if t.get('bg') is not None:   # 떠 있는 잡티(작은 점) 제거
        op = a[:, :, 3] > 0; lb, n = ndimage.label(op); sz = ndimage.sum(op, lb, range(1, n + 1))
        if n: a[op & ~np.isin(lb, [j + 1 for j, v in enumerate(sz) if v >= sz.max() * 0.004])] = 0
    if rotor and rotor[3] is not None:   # 날개를 걷어낸 자리 중 건물 실루엣 밖(하늘)은 투명하게
        hole = rotor[3][y0:y1, x0:x1]
        op = (a[:, :, 3] > 0) & ~hole
        core = ndimage.binary_opening(op, iterations=3)   # 남은 가는 날개 외곽선은 몸체에서 뺌
        sil = ndimage.binary_fill_holes(ndimage.binary_closing(np.pad(core, 30), iterations=24))[30:-30, 30:-30]
        a[ndimage.binary_dilation(hole, iterations=16) & ~sil] = 0
    im = Image.fromarray(a)
    ow = BIG.get(key, OUT_W); k = ow / W; im = im.resize((ow, round(H * k)), Image.LANCZOS)
    buf = io.BytesIO(); im.save(buf, 'WEBP', quality=82, method=6)
    extra = {}
    if rotor:   # 날개 층: 허브 중심 정사각형, 본 그림과 같은 배율
        rim, (hx, hy), R, _ = rotor
        rim = rim.resize((max(1, round(rim.width * k)), max(1, round(rim.height * k))), Image.LANCZOS)
        rb = io.BytesIO(); rim.save(rb, 'WEBP', quality=86, method=6)
        extra['rotor'] = dict(src='data:image/webp;base64,' + base64.b64encode(rb.getvalue()).decode(), u=(hx - x0) / W, v=(hy - y0) / H, size=rim.width)
        if len(sys.argv) > 1: rim.save(os.path.join(sys.argv[1], key + '_rotor.png'))
    return dict(**extra, src='data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode(), ax=ow // 2, ay=im.height, span=ow)
out = {k: make(t, k) for k, t in TOPS.items()}
for k, v in out.items():
    if len(sys.argv) > 1: open(os.path.join(sys.argv[1], k + '.webp'), 'wb').write(base64.b64decode(v['src'].split(',')[1]))
js = '// 자동 생성: assets/make_tops.py — 탑 뷰 건물 (사용자 제공 픽셀 아트)\nObject.assign(ART, ' + json.dumps(out, separators=(',', ':')) + ');\n'
open(os.path.join(HERE, 'tops.js'), 'w', encoding='utf-8').write(js)
dj = '// 자동 생성: assets/make_tops.py — 더미 (빌드에 포함하지 않음, 시스템 추가 전까지 보관)\nObject.assign(ART, ' + json.dumps({k: make(t, k) for k, t in DUMMY.items()}, separators=(',', ':')) + ');\n'
if DUMMY: open(os.path.join(HERE, 'tops_dummy.js'), 'w', encoding='utf-8').write(dj)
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
