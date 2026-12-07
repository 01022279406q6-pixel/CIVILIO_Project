#!/usr/bin/env python3
"""효과음(assets/src/sfx_*.mp3) → assets/sfx.js (base64).
환경음(loop): 모노 · 음량 평준화(loudnorm) · 끝을 처음에 교차 페이드해 이음매 없는 루프
단발음(oneshot): 앞뒤 무음 제거 · 피크 정규화"""
import base64, os, subprocess, tempfile, wave
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(HERE, 'src')
SOUNDS = {  # key: (파일, 종류, loudnorm I)
    'anvil':   ('sfx_anvil.mp3',   'loop', -22),
    'scythe':  ('sfx_scythe.mp3',  'loop', -22),
    'oven':    ('sfx_oven.mp3',    'loop', -24),
    'orecart': ('sfx_orecart.mp3', 'loop', -24),
    'click':   ('sfx_click.mp3',   'oneshot', None),
}
tmp = tempfile.mkdtemp()
def ff(*a): subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *a], check=True)
out = '// 자동 생성: assets/make_sfx.py — 사용자 제공 효과음 (pixabay 예시)\nconst SFX_SRC = {\n'
for key, (f, kind, I) in SOUNDS.items():
    w = os.path.join(tmp, key + '.wav')
    af = f'loudnorm=I={I}:TP=-2' if kind == 'loop' else 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-16:TP=-1.5'
    ff('-i', os.path.join(SRC, f), '-ac', '1', '-af', af, '-ar', '44100', w)
    r = wave.open(w); sr = r.getframerate(); a = np.frombuffer(r.readframes(r.getnframes()), np.int16).astype(np.float32); r.close()
    if kind == 'loop':
        X = int(sr * min(1.0, len(a) / sr * 0.12)); L = len(a) - X; t = np.linspace(0, 1, X)
        b = a[:L].copy(); b[:X] = a[:X] * np.sqrt(t) + a[L:] * np.sqrt(1 - t); a = b
    o = wave.open(w, 'wb'); o.setnchannels(1); o.setsampwidth(2); o.setframerate(sr); o.writeframes(np.clip(a, -32768, 32767).astype(np.int16).tobytes()); o.close()
    m = os.path.join(tmp, key + '.mp3'); ff('-i', w, '-c:a', 'libmp3lame', '-b:a', '64k', m)
    data = open(m, 'rb').read(); print(key, kind, round(len(a) / sr, 2), 's', len(data), 'B')
    out += f'  {key}: "data:audio/mpeg;base64,{base64.b64encode(data).decode()}",\n'
open(os.path.join(HERE, 'sfx.js'), 'w').write(out + '};\n')
