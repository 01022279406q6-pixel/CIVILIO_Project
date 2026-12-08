"""배경음 묶음 생성: assets/src/bgm_<id>.mp3 → assets/bgm.js (BGM_TRACKS)

새 시대 곡 추가 방법
  1) 곡을 assets/src/bgm_<id>.mp3 로 저장 (예: bgm_bronze_age.mp3 → id 'bronze_age')
  2) python3 assets/make_bgm.py
  3) src/game7.js 의 ERAS 에 { id, name, icon, bgm: '<id>', reached } 항목 추가
각 곡은 96kbps 로 재인코딩하고 앞뒤 무음을 잘라낸다 (게임 안에서 루프 지점을 다시 맞춤).
"""
import base64, glob, os, subprocess, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
tracks = {}
for src in sorted(glob.glob(os.path.join(HERE, 'src', 'bgm_*.mp3'))):
    tid = os.path.basename(src)[4:-4]
    with tempfile.TemporaryDirectory() as td:
        out = os.path.join(td, 'o.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-af',
                        'silenceremove=start_periods=1:start_threshold=-60dB,areverse,silenceremove=start_periods=1:start_threshold=-60dB,areverse',
                        '-ac', '2', '-b:a', '72k', out], check=True)
        tracks[tid] = 'data:audio/mpeg;base64,' + base64.b64encode(open(out, 'rb').read()).decode()
    print(tid, len(tracks[tid]) * 3 // 4, 'bytes')
with open(os.path.join(HERE, 'bgm.js'), 'w', encoding='utf-8') as f:
    f.write('// 자동 생성: assets/make_bgm.py — assets/src/bgm_*.mp3 (사용자 제공 BGM, 72kbps 재인코딩 · 앞뒤 무음 제거)\n')
    f.write('const BGM_TRACKS = {\n' + ''.join(f'  {k!r}: "{v}",\n' for k, v in tracks.items()) + '};\n')
