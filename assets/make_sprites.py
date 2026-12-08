#!/usr/bin/env python3
"""사용자 제공 아이소메트릭 픽셀 아트(assets/src/*.webp)를 게임용 스프라이트로 가공.

- 단색 배경을 가장자리부터 flood-fill 로 제거 (내부의 비슷한 색은 보존)
- 워터마크·잔여 조각 제거 (가장 큰 덩어리 + 충분히 큰 조각만 유지)
- 디오라마 받침(흙 옆면)은 윗면 다이아몬드 아래 경계로 잘라냄
- 축소 후 webp(base64) 로 assets/sprites.js 에 기록, 앵커 메타데이터 포함
"""
import base64, io, json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'src')
PREVIEW = sys.argv[1] if len(sys.argv) > 1 else None

# 좌표는 원본(2000px) 기준.  left/right: 바닥 다이아몬드 좌우 끝 x,  front: 앞쪽(아래) 꼭짓점
BUILDINGS = {
    'farm':   dict(file='farm.webp',   left=44,  right=1890, front=(1010, 1636), cut=None, tol=16),
    'bakery': dict(file='bakery.webp', left=40,  right=1970, front=(1000, 1812),
                   cut=[(0, 1228), (1000, 1814), (2000, 1222)], tol=14),
    'mine':   dict(file='mine.webp',   left=40,  right=1960, front=(1000, 1640),
                   cut=[(0, 1196), (1000, 1642), (2000, 1100)], tol=12),
    'market': dict(file='market.webp', left=80,  right=1920, front=(960, 1790), cut=None, tol=14),
}
# 2차 이미지 (주택·대장간·창고·영주성) — 같은 구도: 윗면 다이아몬드 + 흙 받침
_PLINTH = [(0, 1268), (1000, 1786), (2000, 1250)]
for _k, _f in (('house', 'house.webp'), ('smithy', 'smithy.webp'), ('warehouse', 'warehouse.webp'), ('lordCastle', 'castle.webp'),
               ('coop', 'coop.webp'), ('stable', 'stable.webp'), ('pigsty', 'pigsty.webp')):
    BUILDINGS[_k] = dict(file=_f, left=104, right=1890, front=(1000, 1782), cut=_PLINTH, tol=12)
# 벌목장 (lumber.webp, 검은 배경) — 같은 구도, 오른쪽 아래 워터마크는 받침 경계 아래라 함께 잘림
BUILDINGS['lumber'] = dict(file='lumber.webp', left=106, right=1890, front=(1000, 1789), cut=[(0, 1290), (1000, 1792), (2000, 1290)], tol=14)
# 습격 중 영주성 (castle_siege.webp, 1932px) — 받침 경계 아래 잘라냄
BUILDINGS['castleSiege'] = dict(file='castle_siege.webp', left=98, right=1833, front=(966, 1690),
                                cut=[(0, 1282), (966, 1690), (1932, 1282)], tol=14)
# 초기 근대 (검은 배경): 화약 공방(2×2, 같은 받침 구도) · 풍차 제재소(섬 모양 받침) · 별 모양 요새(영주성 2단계, 1125px 높이)
BUILDINGS['powdermill'] = dict(file='powdermill.webp', left=104, right=1896, front=(980, 1776), cut=[(0, 1300), (980, 1776), (2000, 1260)], tol=12)
BUILDINGS['sawmill'] = dict(file='sawmill.webp', left=100, right=1900, front=(1040, 1790), cut=[(0, 1330), (1040, 1800), (1640, 1585), (1900, 1400), (2000, 1380)], tol=12, pockets=True)
BUILDINGS['starFort'] = dict(file='starfort.webp', left=80, right=1920, front=(1000, 1040), cut=[(0, 560), (1000, 1046), (2000, 540)], tol=12)
# village.webp 오른쪽 아래 캐릭터/소품 시트 (배경 60,74,35)
CHARS = {
    'c_wheat': (1205, 575, 1368, 812),
    'c_ore':   (1568, 585, 1708, 812),
    'c_gear':  (1208, 845, 1382, 1088),
    'c_bread': (1562, 852, 1688, 1088),
    'c_smith': (1388, 852, 1512, 1088),
    'c_logs':  (1395, 580, 1548, 812),
}
PROPS = {
    'p_sack':   (1712, 586, 1802, 672),
    'p_barrel': (1802, 586, 1885, 672),
    'p_logs':   (1820, 712, 1965, 812),
    'p_anvil':  (1702, 730, 1812, 812),
    'p_ore':    (1695, 985, 1802, 1082),
    'p_barrel2':(1712, 848, 1802, 945),
    'p_pot':    (1886, 836, 1968, 925),
}


def remove_bg(img, tol, bg=None, extra_tol=None):
    a = np.asarray(img.convert('RGB')).astype(np.int32)
    h, w, _ = a.shape
    if bg is None:
        corners = np.concatenate([a[:6, :6].reshape(-1, 3), a[:6, -6:].reshape(-1, 3), a[-6:, :6].reshape(-1, 3)])
        bg = np.median(corners, axis=0)
    d = np.abs(a - np.array(bg)).max(axis=2)
    cand = d <= tol
    if extra_tol is not None:          # 그림자처럼 배경보다 어두운 같은 계열 색
        darker = (a.sum(axis=2) < np.sum(bg) + 6) & (np.abs((a[..., 1] - a[..., 0]) - (bg[1] - bg[0])) < 12) & (d <= extra_tol)
        cand |= darker
    lab, n = ndimage.label(cand)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bgmask = np.isin(lab, list(border))
    fg = ~bgmask
    lab2, n2 = ndimage.label(fg)
    if n2 > 1:
        sizes = ndimage.sum(fg, lab2, range(1, n2 + 1))
        biggest = sizes.max()
        keep = [i + 1 for i, s in enumerate(sizes) if s >= biggest * 0.004]
        fg = np.isin(lab2, keep)
    return fg, bg


def cut_below(fg, poly):
    h, w = fg.shape
    m = Image.new('L', (w, h), 0)
    pts = list(poly) + [(w, h), (0, h)]
    ImageDraw.Draw(m).polygon(pts, fill=255)
    below = np.asarray(m) > 0
    return fg & ~below


def to_rgba(img, fg):
    rgb = np.asarray(img.convert('RGB'))
    alpha = (fg * 255).astype(np.uint8)
    # 가장자리 1px 살짝 부드럽게 (배경색 헤일로 줄이기: 한 픽셀 침식 후 원래 경계는 반투명)
    er = ndimage.binary_erosion(fg, iterations=1)
    alpha = np.where(er, 255, np.where(fg, 150, 0)).astype(np.uint8)
    return Image.fromarray(np.dstack([rgb, alpha]), 'RGBA')


def encode(im, q=86):
    buf = io.BytesIO()
    im.save(buf, 'WEBP', quality=q, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()


# 그려진 굴뚝 연기 지우기(회색 저채도 픽셀) + 실시간 연기 발생 위치(굴뚝 입구, 원본 좌표)
SMOKE = {
    'bakery':    dict(erase=[(1165, 20, 1345, 306), (1540, 455, 1675, 694)], chim=[(1252, 312), (1600, 702)]),
    'house':     dict(erase=[(1215, 95, 1475, 372)], chim=[(1252, 384)]),
    'smithy':    dict(erase=[(1235, 55, 1525, 402)], chim=[(1316, 414)]),
    'warehouse': dict(erase=[(915, 15, 1135, 244)], chim=[(956, 258)]),
    'mine':      dict(erase=[], chim=[(1656, 500)]),
    # 습격 성: 그려진 연기는 두고, 불타는 지붕·성벽 위 화재 지점에서 실시간 연기 + 불꽃
    'coop':      dict(erase=[(300, 960, 430, 1150), (1450, 780, 1620, 980)], chim=[]),
    'pigsty':    dict(erase=[], chim=[(1186, 330)]),
    'lumber':    dict(erase=[], erase_all=[(1080, 60, 1420, 362)], chim=[(1136, 384)]),   # 굴뚝 위 연기 영역 통째로 비움
    'castleSiege': dict(erase=[], chim=[(700, 640), (1262, 560), (1090, 880)],
                        erase_dark=[(370, 540, 580, 650), (1400, 540, 1610, 650)],
                        fire=[(1075, 940), (468, 672), (1500, 672), (690, 700), (1235, 640)]),
}
def erase_smoke(img, fg, rects):
    a = np.asarray(img.convert('RGB')).astype(np.int32)
    spread = a.max(axis=2) - a.min(axis=2); val = a.mean(axis=2)
    gray = (spread < 20) & (val > 70)
    for x0, y0, x1, y1 in rects:
        sub = np.zeros_like(fg); sub[y0:y1, x0:x1] = True
        fg = fg & ~(sub & gray)
    # 지운 뒤 남은 작은 부스러기 제거
    lab, n = ndimage.label(fg)
    if n > 1:
        sizes = ndimage.sum(fg, lab, range(1, n + 1)); big = sizes.max()
        fg = np.isin(lab, [i + 1 for i, z in enumerate(sizes) if z >= big * 0.002])
    return fg

out = {}
sizes = {}
for key, cfg in BUILDINGS.items():
    img = Image.open(os.path.join(SRC, cfg['file'])).convert('RGB')
    fg, _ = remove_bg(img, cfg['tol'])
    if cfg['cut']:
        fg = cut_below(fg, cfg['cut'])
    sm = SMOKE.get(key)
    if sm and sm.get('erase_dark'):    # 화톳불 주변 어두운 붉은 빛무리(배경) 제거
        a3 = np.asarray(img).astype(np.int32)
        for x0_, y0_, x1_, y1_ in sm['erase_dark']:
            sub = np.zeros_like(fg); sub[y0_:y1_, x0_:x1_] = True
            fg = fg & ~(sub & (a3.max(axis=2) < 92) & ((a3[..., 0] - a3[..., 2]) < 40))
        lab_, n_ = ndimage.label(fg); sz_ = ndimage.sum(fg, lab_, range(1, n_ + 1)); fg = lab_ == (np.argmax(sz_) + 1)
    if sm and sm.get('erase_all'):
        for x0_, y0_, x1_, y1_ in sm['erase_all']: fg[y0_:y1_, x0_:x1_] = False
    if sm and sm['erase']:
        fg = erase_smoke(img, fg, sm['erase'])
    if cfg.get('pockets'):   # 날개 사이처럼 갇힌 검은 배경 덩어리 제거
        a4 = np.asarray(img).astype(np.int32)
        darkbg = (np.abs(a4 - np.median(a4[:6, :6].reshape(-1, 3), axis=0)).max(axis=2) <= 14) & fg
        lab_, n_ = ndimage.label(darkbg)
        if n_:
            sz_ = ndimage.sum(darkbg, lab_, range(1, n_ + 1))
            fg = fg & ~np.isin(lab_, [i + 1 for i, z in enumerate(sz_) if z >= 2500])
    rgba = to_rgba(img, fg)
    ys, xs = np.where(fg)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    rgba = rgba.crop((x0, y0, x1, y1))
    S = 0.25
    rgba = rgba.resize((round(rgba.width * S), round(rgba.height * S)), Image.LANCZOS)
    meta = dict(ax=(cfg['front'][0] - x0) * S, ay=(cfg['front'][1] - y0) * S, span=(cfg['right'] - cfg['left']) * S)
    out[key] = dict(src=encode(rgba), **{k: round(v, 2) for k, v in meta.items()})
    rel = lambda pts: [[round((x - x0) * S - meta['ax'], 1), round((y - y0) * S - meta['ay'], 1)] for x, y in pts]
    if sm: out[key]['sm'] = rel(sm['chim'])
    if sm and sm.get('fire'): out[key]['fire'] = rel(sm['fire'])
    sizes[key] = rgba.size
    if PREVIEW: rgba.save(os.path.join(PREVIEW, key + '.png'))

vil = Image.open(os.path.join(SRC, 'village.webp')).convert('RGB')
for group, H in ((CHARS, 72), (PROPS, 44)):
    for key, box in group.items():
        crop = vil.crop(box)
        fg, _ = remove_bg(crop, 10, bg=(60, 74, 35), extra_tol=40)
        rgba = to_rgba(crop, fg)
        ys, xs = np.where(fg)
        rgba = rgba.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
        S = H / rgba.height
        rgba = rgba.resize((max(1, round(rgba.width * S)), H), Image.LANCZOS)
        out[key] = dict(src=encode(rgba, 90), ax=round(rgba.width / 2, 2), ay=H, span=rgba.width)
        sizes[key] = rgba.size
        if PREVIEW: rgba.save(os.path.join(PREVIEW, key + '.png'))

# 길 텍스처 (roads.webp): 띠 영역을 잘라 거울 반복으로 이음매 없는 타일 생성
rd = Image.open(os.path.join(SRC, 'roads.webp')).convert('RGB')
for key, box, sc in (('t_dirt', (40, 168, 700, 238), 0.5), ('t_stone', (260, 508, 980, 588), 0.5), ('t_paved', (1345, 872, 1790, 955), 0.5)):
    c = rd.crop(box); c = c.resize((round(c.width * sc), round(c.height * sc)), Image.LANCZOS)
    w, h = c.size; t = Image.new('RGB', (w * 2, h * 2))
    t.paste(c, (0, 0)); t.paste(c.transpose(Image.FLIP_LEFT_RIGHT), (w, 0))
    t.paste(c.transpose(Image.FLIP_TOP_BOTTOM), (0, h)); t.paste(c.transpose(Image.ROTATE_180), (w, h))
    out[key] = dict(src=encode(t, 82), ax=0, ay=0, span=t.width)
    if PREVIEW: t.save(os.path.join(PREVIEW, key + '.png'))
# 축사 그림 속 일꾼 → 운반 캐릭터 (검은 외곽선을 벽으로 삼아 바닥에서 분리)
FIGURES = {   # key: (파일, box, 허용 다각형[원본 좌표])
    'c_egg':   ('coop.webp',   (1225, 1225, 1395, 1512), None),
    'c_meat':  ('pigsty.webp', (1228, 1228, 1405, 1512), None),
    'c_horse': ('stable.webp', (1040, 1340, 1335, 1600), [[(1040, 1340), (1335, 1340), (1335, 1600), (1225, 1600), (1225, 1560), (1170, 1560), (1170, 1600), (1040, 1600)]]),
}
for key, (f, box, allow) in FIGURES.items():
    im = Image.open(os.path.join(SRC, f)).convert('RGB'); x0, y0, x1, y1 = box
    a = np.asarray(im).astype(np.int32)[y0:y1, x0:x1]
    it = 2 if key == 'c_horse' else 1          # 말은 외곽선 틈이 커서 더 두껍게 막은 뒤 되돌림
    barrier = ndimage.binary_dilation(a.max(axis=2) < 48, iterations=it)
    lab, n = ndimage.label(~barrier)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    fg = ~np.isin(lab, list(border))
    if key == 'c_horse':   # 말 털색(갈색)도 전경으로
        brown = (a[..., 0] - a[..., 2] > 45) & (a[..., 0] > 90) & (a[..., 1] < a[..., 0] - 15)
        fg = ndimage.binary_closing(fg | brown, iterations=2)
    if allow:
        m = Image.new('L', (x1 - x0, y1 - y0), 0); d = ImageDraw.Draw(m)
        for pp in allow: d.polygon([(x - x0, y - y0) for x, y in pp], fill=255)
        fg &= np.asarray(m) > 0
    lab, n = ndimage.label(fg)
    if n > 1: sz = ndimage.sum(fg, lab, range(1, n + 1)); fg = lab == (np.argmax(sz) + 1)
    fg = ndimage.binary_fill_holes(fg)
    rgba = Image.fromarray(np.dstack([a, fg * 255]).astype(np.uint8), 'RGBA')
    ys, xs = np.where(fg); rgba = rgba.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    H = 72; S = H / rgba.height
    rgba = rgba.resize((max(1, round(rgba.width * S)), H), Image.LANCZOS)
    out[key] = dict(src=encode(rgba, 90), ax=round(rgba.width / 2, 2), ay=H, span=rgba.width)
    sizes[key] = rgba.size
    if PREVIEW: rgba.save(os.path.join(PREVIEW, key + '.png'))

# 숲 시트 (forest.webp): 나무·바위·통나무·그루터기·덤불을 잘라 지면 베이크용 스프라이트로
#   allow[0] 안쪽은 배경(검정)만 빼고 통째로 (수관), allow[1:] 은 풀밭 분리 결과와 교집합 (줄기)
import math
def _ell(cx, cy, rx, ry, n=40): return [(cx + rx * math.cos(t * 2 * math.pi / n), cy + ry * math.sin(t * 2 * math.pi / n)) for t in range(n)]
FOREST = {   # key: (box, allow, 높이 px — 베이크 1px = 투영 2px)
    'f_pine1': ((1200, 682, 1330, 880), None, 40),
    'f_pine2': ((1160, 400, 1300, 670), [[(1232, 398), (1296, 630), (1166, 630)], [(1205, 620), (1262, 620), (1262, 672), (1205, 672)]], 52),
    'f_pine3': ((1685, 95, 1890, 565), [[(1770, 95), (1885, 500), (1700, 500)], [(1735, 480), (1815, 480), (1815, 565), (1735, 565)]], 68),
    'f_round': ((680, 480, 985, 852), [_ell(828, 632, 148, 132), [(770, 690), (890, 690), (915, 852), (745, 852)]], 56),
    'f_oak':   ((1636, 545, 1882, 882), [_ell(1760, 650, 122, 100), [(1700, 700), (1830, 700), (1840, 882), (1690, 882)]], 50),
    'f_dark':  ((218, 582, 420, 880), [_ell(318, 705, 102, 122), [(270, 780), (370, 780), (375, 880), (262, 880)]], 48),
    'f_rock':  ((395, 1198, 648, 1360), None, 18), 'f_rock2': ((88, 1212, 340, 1345), None, 15),
    'f_log':   ((680, 995, 972, 1182), None, 16), 'f_stump': ((988, 1212, 1202, 1376), None, 17),
    'f_bush':  ((1268, 988, 1570, 1150), None, 18), 'f_shrub': ((1268, 1185, 1435, 1382), None, 22),
}
fo = np.asarray(Image.open(os.path.join(SRC, 'forest.webp')).convert('RGB')).astype(np.int32)
_GR = [(99, 112, 46), (93, 112, 47), (80, 100, 40), (110, 125, 52), (70, 90, 38), (120, 130, 55)]
def _border_bg(cand):
    lab, n = ndimage.label(cand)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    return np.isin(lab, list(border))
def forest_cut(box, allow):
    x0, y0, x1, y1 = box; a = fo[y0:y1, x0:x1]
    darkbg = np.abs(a - 31).max(axis=2) <= 12
    cand = darkbg.copy()
    for g in _GR: cand |= np.abs(a - np.array(g)).max(axis=2) <= 20
    fgA = ~_border_bg(cand)                                  # 풀색 flood-fill
    barrier = ndimage.binary_dilation((a.max(axis=2) < 58) & ~darkbg, iterations=2)
    fgB = ndimage.binary_erosion(~_border_bg(~barrier), iterations=1)   # 외곽선 장벽
    fg = fgA | fgB
    if allow:
        def M(ps):
            m = Image.new('L', (x1 - x0, y1 - y0), 0); d = ImageDraw.Draw(m)
            for pp in ps: d.polygon([(x - x0, y - y0) for x, y in pp], fill=255)
            return np.asarray(m) > 0
        rest = M(allow[1:]) if len(allow) > 1 else np.zeros(fg.shape, bool)
        fg = (M(allow[:1]) & ~darkbg) | (rest & fg)
    fg = ndimage.binary_opening(fg, iterations=1)
    lab, n = ndimage.label(fg)
    if n > 1: sz = ndimage.sum(fg, lab, range(1, n + 1)); fg = lab == (np.argmax(sz) + 1)
    return ndimage.binary_fill_holes(fg), a
for key, (box, allow, H) in FOREST.items():
    fg, a = forest_cut(box, allow)
    rgba = to_rgba(Image.fromarray(a.astype(np.uint8)), fg)
    ys, xs = np.where(fg); rgba = rgba.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    S = H / rgba.height
    rgba = rgba.resize((max(1, round(rgba.width * S)), H), Image.LANCZOS)
    out[key] = dict(src=encode(rgba, 88), ax=round(rgba.width / 2, 2), ay=H, span=rgba.width)
    sizes[key] = rgba.size
    if PREVIEW: rgba.save(os.path.join(PREVIEW, key + '.png'))

# 풀밭 텍스처 (grass.webp 4×4 타일 시트): 꽃 핀 밝은 풀밭 / 짙은 풀밭 → 거울 반복 타일
gr = Image.open(os.path.join(SRC, 'grass.webp')).convert('RGB')
for key, box in (('t_grass', (496, 496, 952, 952)), ('t_grass2', (8, 8, 472, 472))):
    c = gr.crop(box).resize((128, 128), Image.LANCZOS)
    t = Image.new('RGB', (256, 256))
    t.paste(c, (0, 0)); t.paste(c.transpose(Image.FLIP_LEFT_RIGHT), (128, 0))
    t.paste(c.transpose(Image.FLIP_TOP_BOTTOM), (0, 128)); t.paste(c.transpose(Image.ROTATE_180), (128, 128))
    out[key] = dict(src=encode(t, 84), ax=0, ay=0, span=256)
    if PREVIEW: t.save(os.path.join(PREVIEW, key + '.png'))
hero = vil.crop((0, 0, 1192, 1116)).resize((900, 843), Image.LANCZOS)
out['hero'] = dict(src=encode(hero, 78), ax=0, ay=0, span=900)
js = '// 자동 생성: assets/make_sprites.py — 사용자 제공 픽셀 아트에서 추출\nconst ART = ' + json.dumps(out, separators=(',', ':')) + ';\n'
with open(os.path.join(HERE, 'sprites.js'), 'w', encoding='utf8') as f:
    f.write(js)
print('sprites.js', len(js) // 1024, 'KB')
for k, v in sizes.items(): print(k, v, {kk: out[k][kk] for kk in ('ax', 'ay', 'span')})
