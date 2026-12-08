# CIVILIO — 왕국건설 (픽셀 영지)

브라우저에서 바로 실행되는 아이소메트릭 픽셀 아트 왕국 건설 게임.

## 구조
- `src/` — 게임 소스 (`head.html`, `body.html`, `game1.js` … `game7.js`)
- `assets/` — 생성된 스프라이트·배경음·효과음 묶음(`sprites.js`, `bgm.js`, `sfx.js`), 원본 미디어(`assets/src/`), 생성 스크립트(`make_sprites.py`, `make_sfx.py`, `make_bgm.py`)
- `build.py` — 빌드 스크립트

## 빌드
```bash
python3 build.py
```
- `public/index.html` + `public/assets/*` — 웹 배포판. 이미지·소리를 해시 이름의 별도 파일로 분리해 브라우저가 캐시합니다.
- `build/kingdom_single.html` — 모든 자원을 담은 단일 HTML (Claude 아티팩트용).

## 시대별 배경음 추가
1. 곡을 `assets/src/bgm_<id>.mp3`로 저장
2. `python3 assets/make_bgm.py`
3. `src/game7.js`의 `ERAS`에 `{ id, name, icon, bgm: '<id>', reached: () => 조건 }` 추가

## 배포
`main` 브랜치에 push하면 Vercel이 자동으로 `python3 build.py`를 실행해 `public/`을 배포합니다.
