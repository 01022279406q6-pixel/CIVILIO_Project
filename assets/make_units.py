"""습격 유닛 스프라이트 추출: assets/src/raid_bandits.webp · raid_soldiers.webp (사용자 제공 픽셀 아트)
→ assets/units.js (Object.assign(ART, {...}))
각 캐릭터 박스를 잘라 검은 배경과 발밑 땅(풀·흙·돌)을 테두리에서부터 지웁니다.
사용: python3 assets/make_units.py [미리보기 폴더]"""
import base64, io, json, sys, os
from collections import deque
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = lambda f: os.path.join(HERE, 'src', f)
H_OUT = 72  # 저장 높이(px) — 게임에서는 약 30px로 그림

# box: 원본 좌표 (x0, y0, x1, y1), feet: 발바닥 y(원본), ground: 이 y 아래만 땅 제거, wipe: 지울 직사각형
UNITS = {
    'u_bandit':   dict(src='raid_bandits.webp', box=(720, 575, 1165, 1215), ground=1170),
    'u_bandit2':  dict(src='raid_bandits.webp', box=(1116, 1020, 1640, 1640), ground=1575),
    'u_bandit3':  dict(src='raid_bandits.webp', box=(210, 1070, 760, 1625), ground=1545),
    'u_archer':   dict(src='raid_bandits.webp', box=(1200, 305, 1725, 930), ground=875),
    'u_soldier':  dict(src='raid_soldiers.webp', box=(560, 305, 945, 835), ground=780),
    'u_soldier2': dict(src='raid_soldiers.webp', box=(960, 205, 1495, 735), ground=690),
    'u_soldier3': dict(src='raid_soldiers.webp', box=(1400, 375, 1785, 895), ground=850),
    'u_knight':   dict(src='raid_soldiers.webp', box=(400, 905, 1045, 1690), ground=1580),
    'u_rider':    dict(src='raid_soldiers.webp', box=(960, 855, 1590, 1610), ground=1540, wipe_gray=(1480, 1220, 1590, 1500)),
    # 초기 근대 병사 (raid_pikeshot.webp): 창병 3 · 화승총병 3
    'u_pike':     dict(src='raid_pikeshot.webp', box=(250, 140, 670, 930), ground=840),
    'u_pike2':    dict(src='raid_pikeshot.webp', box=(670, 360, 1440, 890), ground=800),
    'u_pike3':    dict(src='raid_pikeshot.webp', box=(1170, 185, 1860, 935), ground=840),
    'u_musket':   dict(src='raid_pikeshot.webp', box=(300, 1060, 812, 1650), ground=1560, wipe=[(640, 1350, 830, 1535)]),
    'u_musket2':  dict(src='raid_pikeshot.webp', box=(840, 1100, 1150, 1665), ground=1590),
    'u_musket3':  dict(src='raid_pikeshot.webp', box=(1385, 1100, 1880, 1650), ground=1560, wipe=[(1655, 1345, 1880, 1600)]),
    # 초기 근대 습격 (top_set7.webp): 반란군 2 · 용병 2
    'u_rebel':    dict(src='top_set7.webp', box=(785, 420, 1020, 720), ground=690, wipe=[(785, 490, 818, 600)]),
    'u_rebel2':   dict(src='top_set7.webp', box=(1012, 425, 1282, 720), ground=690, wipe=[(1180, 400, 1282, 497), (1182, 518, 1282, 545), (1170, 545, 1282, 720), (1143, 575, 1282, 720)], wipe_green=(1100, 500, 1190, 720)),
    'u_merc':     dict(src='top_set7.webp', box=(1428, 412, 1656, 720), ground=690),
    'u_merc2':    dict(src='top_set7.webp', box=(1632, 412, 1925, 720), ground=690),
    # 초기 근대 아군 (top_set8.webp, 흙·풀 바탕 → 외곽선 방식): 보병 2 · 흉갑 기병 2 · 용기병 2
    'u_inf':      dict(src='top_set8.webp', box=(258, 322, 502, 678), outline=True),
    'u_inf2':     dict(src='top_set8.webp', box=(538, 332, 873, 678), outline=True),
    'u_cuir':     dict(src='top_set8.webp', box=(1128, 262, 1442, 712), outline=True),
    'u_cuir2':    dict(src='top_set8.webp', box=(1453, 252, 1827, 702), outline=True),
    'u_drag':     dict(src='top_set8.webp', box=(203, 1207, 512, 1652), outline=True),
    'u_drag2':    dict(src='top_set8.webp', box=(518, 1237, 878, 1652), outline=True),
    # v3.12 라이벌 영주 (top_set14.webp): 창병 · 검병 · 깃발 기사 · 돌격 기사
    'u_rinf':     dict(src='top_set14.webp', box=(1126, 478, 1247, 668), outline=True, wipe=[(1126, 478, 1131, 668), (1145, 478, 1205, 506)]),
    'u_rinf2':    dict(src='top_set14.webp', box=(1247, 556, 1368, 716), outline=True),
    'u_rcav':     dict(src='top_set14.webp', box=(1543, 296, 1718, 612), outline=True, bg=29),
    'u_rcav2':    dict(src='top_set14.webp', box=(1706, 481, 1925, 684), outline=True, bg=29),
}

def is_bg(p): r, g, b = p; return 18 <= min(p) and max(p) <= 36 and max(p) - min(p) <= 5
def is_ground(p, low):
    r, g, b = p
    if is_bg(p): return True
    if g >= r - 6 and g > b + 14: return True                              # 풀
    if r > g > b and 75 <= r <= 205 and r - b >= 28 and r - g <= 46: return True  # 흙 (그늘 포함)
    if low and abs(r - g) < 14 and abs(g - b) < 18 and 70 < r < 190: return True  # 돌 (발밑만)
    return False

def cut_outline(u):
    """바탕이 흙·풀이라 색으로 못 가를 때: 테두리에서 어두운 외곽선(1px 두껍게)에 막힐 때까지 채워 바탕으로 봄"""
    import numpy as np
    from scipy import ndimage
    a = np.array(Image.open(SRC(u['src'])).convert('RGB').crop(u['box'])).astype(int)
    passable = ~ndimage.binary_dilation(a.max(axis=2) <= 60, iterations=1)
    if u.get('bg') is not None:   # 검은 배경(정해진 색)은 테두리에서 이어진 것만 지나갈 수 있게
        bgm = (np.abs(a - u['bg']).max(axis=2) <= 3) & (a.max(axis=2) - a.min(axis=2) <= 2)
        lb, _ = ndimage.label(bgm); eb = set(np.unique(np.concatenate([lb[0], lb[-1], lb[:, 0], lb[:, -1]]))) - {0}
        passable |= np.isin(lb, list(eb))
    lab, n = ndimage.label(passable)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    obj = ~np.isin(lab, list(edge))
    lab2, n2 = ndimage.label(obj); sz = ndimage.sum(obj, lab2, range(1, n2 + 1))
    obj = ndimage.binary_fill_holes(lab2 == 1 + int(np.argmax(sz)))
    x0, y0 = u['box'][:2]
    for p, q, r_, s_ in u.get('wipe', []): obj[max(0, q - y0):max(0, s_ - y0), max(0, p - x0):max(0, r_ - x0)] = False
    return Image.fromarray(np.dstack([a, obj * 255]).astype(np.uint8), 'RGBA')

def cut(name, u, prev=None):
    if u.get('outline'): return finish(name, cut_outline(u), prev)
    im = Image.open(SRC(u['src'])).convert('RGBA').crop(u['box'])
    W, H = im.size; px = im.load(); x0, y0 = u['box'][:2]; gy = u['ground'] - y0
    seen = bytearray(W * H); dq = deque()
    for x in range(W): dq.append((x, 0)); dq.append((x, H - 1))
    for y in range(H): dq.append((0, y)); dq.append((W - 1, y))
    while dq:
        x, y = dq.popleft()
        if not (0 <= x < W and 0 <= y < H) or seen[y * W + x]: continue
        p = px[x, y][:3]
        if not is_ground(p, y >= gy): continue
        seen[y * W + x] = 1; px[x, y] = (0, 0, 0, 0)
        dq.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    # 활시위 안쪽처럼 갇힌 배경 덩어리 제거
    for sy in range(H):
        for sx in range(W):
            if seen[sy * W + sx] or not is_bg(px[sx, sy][:3]): continue
            comp = []; st = [(sx, sy)]; seen[sy * W + sx] = 1
            while st:
                x, y = st.pop(); comp.append((x, y))
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < W and 0 <= ny < H and not seen[ny * W + nx] and is_bg(px[nx, ny][:3]): seen[ny * W + nx] = 1; st.append((nx, ny))
            if len(comp) >= 80:
                for x, y in comp: px[x, y] = (0, 0, 0, 0)
    for a, b_, c, d in u.get('wipe', []):
        for y in range(max(0, b_ - y0), min(H, d - y0)):
            for x in range(max(0, a - x0), min(W, c - x0)): px[x, y] = (0, 0, 0, 0)
    if 'wipe_gray' in u:
        a, b_, c, d = u['wipe_gray']
        for y in range(b_ - y0, d - y0):
            for x in range(a - x0, c - x0):
                r, g, b = px[x, y][:3]
                if abs(r - g) < 18 and abs(g - b) < 20 and r > 60: px[x, y] = (0, 0, 0, 0)
    if 'wipe_green' in u:   # 풀·흙빛 덩어리(받침대 뒤 땅) 제거
        a, b_, c, d = u['wipe_green']
        for y in range(max(0, b_ - y0), min(H, d - y0)):
            for x in range(max(0, a - x0), min(W, c - x0)):
                r, g, b = px[x, y][:3]
                if g >= r - 10 and g > b + 10: px[x, y] = (0, 0, 0, 0)
    # 작은 고립 조각 제거 (땅 잔여물)
    alpha = [px[x, y][3] > 0 for y in range(H) for x in range(W)]
    lab = [0] * (W * H); sizes = {}; n = 0
    for i in range(W * H):
        if alpha[i] and not lab[i]:
            n += 1; st = [i]; lab[i] = n; cnt = 0
            while st:
                j = st.pop(); cnt += 1; x, y = j % W, j // W
                for k in ((j + 1) if x + 1 < W else -1, (j - 1) if x > 0 else -1, j + W if y + 1 < H else -1, j - W if y > 0 else -1):
                    if k >= 0 and alpha[k] and not lab[k]: lab[k] = n; st.append(k)
            sizes[n] = cnt
    big = max(sizes.values())
    for i in range(W * H):
        if lab[i] and sizes[lab[i]] < big * 0.25: px[i % W, i // W] = (0, 0, 0, 0)
    return finish(name, im, prev)

def finish(name, im, prev):
    bb = im.getbbox(); im = im.crop(bb)
    k = H_OUT / im.height; im = im.resize((max(1, round(im.width * k)), H_OUT), Image.LANCZOS)
    # 발 기준점: 아래쪽 10% 불투명 픽셀의 가로 중심
    ip = im.load(); xs = [x for y in range(int(im.height * 0.9), im.height) for x in range(im.width) if ip[x, y][3] > 40]
    ax = round(sum(xs) / len(xs)) if xs else im.width // 2
    if prev: im.save(os.path.join(prev, name + '.png'))
    buf = io.BytesIO(); im.save(buf, 'WEBP', quality=90, method=6)
    return dict(src='data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode(), ax=ax, ay=im.height, span=1)

if __name__ == '__main__':
    prev = sys.argv[1] if len(sys.argv) > 1 else None
    out = {k: cut(k, u, prev) for k, u in UNITS.items()}
    js = '// 자동 생성: assets/make_units.py — 습격 유닛 (사용자 제공 픽셀 아트)\nObject.assign(ART, ' + json.dumps(out, separators=(',', ':')) + ');\n'
    open(os.path.join(HERE, 'units.js'), 'w', encoding='utf-8').write(js)
    print('units.js', len(js) // 1024, 'KB', {k: (v['ax'], v['ay']) for k, v in out.items()})
