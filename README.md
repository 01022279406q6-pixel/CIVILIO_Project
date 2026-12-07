# CIVILIO — 왕국건설 (픽셀 영지)

브라우저에서 바로 실행되는 아이소메트릭 픽셀 아트 왕국 건설 게임.

## 구조
- `src/` — 게임 소스 (`head.html`, `body.html`, `game1.js` … `game7.js`)
- `assets/` — 스프라이트·BGM·효과음 (base64 JS로 생성됨), 원본 미디어(`assets/src/`)와 생성 스크립트(`make_sprites.py`, `make_sfx.py`)
- `build.py` — 위 파일들을 하나의 `public/index.html`로 합침

## 빌드
```bash
python3 build.py
```

## 배포
`main` 브랜치에 push하면 Vercel이 자동으로 `python3 build.py`를 실행해 `public/`을 배포합니다.
