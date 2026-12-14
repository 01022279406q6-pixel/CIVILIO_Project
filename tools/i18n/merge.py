"""기계 번역(mt_<언어>.json) + 사람이 정한 용어(src/lang/glossary.tsv) + 손본 번역(fix_<언어>.tsv) → src/lang/<언어>.json
우선순위: fix > glossary > 기계 번역. 숫자 자리({0}{1}…) 수가 원문 '#' 수와 다르면 버림(게임은 단어 단위로 대신 번역)."""
import json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
LANGS = ['en', 'zh', 'ja', 'de', 'fr', 'ru']
keys = [e['k'] for e in json.load(open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'keys.json')))]
def tsv(p):
    rows = {}
    if not os.path.exists(p): return rows
    for line in open(p, encoding='utf-8'):
        if not line.strip() or line.startswith('%%'): continue   # '%%'로 시작하면 설명 줄 (원문 조각은 한글·숫자·#로만 시작)
        c = line.rstrip('\n').split('\t'); rows[c[0]] = c[1:]
    return rows
gl = tsv(os.path.join(ROOT, 'src', 'lang', 'glossary.tsv'))
EMPTY = {k for k, v in tsv(os.path.join(HERE, 'fix_en.tsv')).items() if v and v[0] == '∅'}   # 조사 조각 — 어느 언어든 비움
def norm(v):
    if v.strip() == '∅': return '\u200b'   # 조사처럼 번역하면 사라지는 조각
    v = v.replace('｛', '{').replace('｝', '}')
    v = re.sub(r'\{\s*([0-9０-９])\s*\}', lambda m: '{%d}' % int(m.group(1).translate(str.maketrans('０１２３４５６７８９', '0123456789'))), v)
    return v.strip() or v
for li, l in enumerate(LANGS):
    mtp = os.path.join(HERE, f'mt_{l}.json'); mt = json.load(open(mtp, encoding='utf-8')) if os.path.exists(mtp) else {}
    mep = os.path.join(HERE, f'mten_{l}.json')   # 영어를 거친 번역이 있으면 그쪽을 먼저
    if os.path.exists(mep): mt = {**mt, **json.load(open(mep, encoding='utf-8'))}
    fx = {k: v[0] for k, v in tsv(os.path.join(HERE, f'fix_{l}.tsv')).items() if v}
    out, bad = {}, 0
    for k in keys:
        n = k.count('#')
        v = fx.get(k) or ('∅' if k in EMPTY else None) or (gl[k][li] if k in gl and len(gl[k]) > li and gl[k][li] else None) or mt.get(k)
        if not v: continue
        v = norm(v)
        if sorted(set(re.findall(r'\{(\d)\}', v))) != [str(i) for i in range(n)]: bad += 1; continue
        if re.search(r'[가-힣]', v): bad += 1; continue
        out[k] = v
    for k, v in gl.items():   # 용어집은 소스에 없는 조각(이름이 끼워지는 자리)도 넣어 둠
        if k not in out and len(v) > li and v[li]: out[k] = norm(v[li])
    json.dump(out, open(os.path.join(ROOT, 'src', 'lang', f'{l}.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
    print(l, 'entries', len(out), 'dropped', bad, 'missing', sum(1 for k in keys if k not in out))
