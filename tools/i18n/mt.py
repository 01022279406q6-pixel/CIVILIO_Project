"""새 한국어 조각만 기계 번역해 mt_<언어>.json 에 쌓아 둠 (이미 번역한 것은 건너뜀).
쓰는 법: python3 mt.py <언어> [keys.json] [--redo 낱말 ...]
기계 번역이 헷갈리는 게임 용어는 보내기 전에 뜻이 분명한 말로 바꿔서 보냄(SUBS)."""
import json, sys, ssl, time, urllib.request, urllib.parse, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
ca = '/root/.ccr/ca-bundle.crt'
ctx = ssl.create_default_context(cafile=ca) if os.path.exists(ca) else ssl.create_default_context()
args = [a for a in sys.argv[1:] if a != '--from-en']
redo = args[args.index('--redo') + 1:] if '--redo' in args else []
if '--redo' in args: args = args[:args.index('--redo')]
lang = args[0]; tl = {'zh': 'zh-CN'}.get(lang, lang)
FROM_EN = '--from-en' in sys.argv   # 사람이 쓴 영어(fix_en.tsv)를 원문으로 번역 — 뜻이 이미 풀려 있어 더 정확함
if FROM_EN:
    EN = {}
    for line in open(os.path.join(HERE, 'fix_en.tsv'), encoding='utf-8'):
        if line.startswith('%%') or '\t' not in line: continue
        k, v = line.rstrip('\n').split('\t', 1); EN[k] = v
keys = [e['k'] for e in json.load(open(args[1] if len(args) > 1 else os.path.join(HERE, 'keys.json')))]
SUBS = [('영지민', '주민'), ('영주성', '영주의 성'), ('무구', '무기'), ('유휴', '쉬는'), ('유예', '유예 기간'), ('도적단', '도적 무리'), ('민심', '백성의 민심')]
out_f = os.path.join(HERE, f'mten_{lang}.json' if FROM_EN else f'mt_{lang}.json')
done = json.load(open(out_f, encoding='utf-8')) if os.path.exists(out_f) else {}
for k in list(done):
    if any(t in k for t in redo): del done[k]
def prep(k):
    for a, b in SUBS: k = k.replace(a, b)
    i = [0]
    def r(_): i[0] += 1; return '{%d}' % (i[0] - 1)
    return re.sub('#', r, k)
def call(lines):
    data = urllib.parse.urlencode([('client', 'gtx'), ('sl', 'en' if FROM_EN else 'ko'), ('tl', tl)] + [('q', q) for q in lines]).encode()
    err = None
    for a in range(6):
        try:
            req = urllib.request.Request('https://translate.googleapis.com/translate_a/t', data=data, headers={'User-Agent': 'Mozilla/5.0', 'Content-Type': 'application/x-www-form-urlencoded'})
            r = json.loads(urllib.request.urlopen(req, context=ctx, timeout=40).read().decode())
            if len(lines) == 1 and isinstance(r, str): r = [r]
            r = [x if isinstance(x, str) else x[0] for x in r]
            if len(r) == len(lines): return r
            err = Exception('count')
        except Exception as e:
            err = e
        time.sleep(10 * (a + 1))
    raise err
todo = [k for k in keys if k not in done and (not FROM_EN or (EN.get(k) and EN[k] != '∅'))]
B = 50
for i in range(0, len(todo), B):
    batch = todo[i:i + B]
    for k, v in zip(batch, call([EN[k] if FROM_EN else prep(k) for k in batch])): done[k] = v.strip()
    json.dump(done, open(out_f, 'w', encoding='utf-8'), ensure_ascii=False)
    time.sleep(3)
print(lang, len(done), 'redo' if redo else '')
