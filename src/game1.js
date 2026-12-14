'use strict';
// =====================================================================
//  왕국건설 v2.3 — 픽셀 영지 (아이소메트릭 픽셀 아트 개편)
//  v2.2 Civilio 방향 접목판 기반
//  · 원본 v2.1의 생산/운송/습격/영지전 규칙을 유지하면서
//  · Civilio 방향(창고 중심 저장, 기아 규칙, 인력 회수 우선순위,
//    단축키 체계, 상위 지도·통계·기술 발전도, 자동화의 자동화)을 접목
// =====================================================================
const GAME_VERSION = 'v3.14';
const SAVE_KEY_AUTO = 'kingdomBuilder.autosave';
const SAVE_KEY_SLOT = n => 'kingdomBuilder.slot' + n;

const canvasWrap = document.getElementById('canvas-wrap');
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');
const mctx = minimap.getContext('2d');

const TILE_SIZE = 40;
const FIELD_COLS = 21;
const FIELD_ROWS = 21;
const FIELD_GAP = 1;
const ESTATE_STRIDE_X = FIELD_COLS + FIELD_GAP;
const ESTATE_STRIDE_Y = FIELD_ROWS + FIELD_GAP;
// 영지 배치: 봉건 3×3 → 초기 근대 4×4 → 다음 시대 5×5. 원점(0,0)은 고정이고 동쪽·남쪽으로만 넓어져
// 기존 건물 좌표와 저장 파일이 그대로 유지된다. 앞 9개는 v2.6까지와 같은 순서.
const ESTATE_POSITIONS = [[1,1],[0,1],[2,1],[1,0],[1,2],[0,0],[2,0],[0,2],[2,2],
  [3,1],[3,0],[3,2],[1,3],[0,3],[2,3],[3,3],
  [4,1],[4,2],[4,0],[4,3],[1,4],[2,4],[0,4],[3,4],[4,4]];
const ESTATE_NAMES = ['중앙 영지','서쪽 영지','동쪽 영지','북쪽 영지','남쪽 영지','북서 영지','북동 영지','남서 영지','남동 영지',
  '동부 변경','북동 변경','동남 변경','남부 변경','남서 변경','남쪽 들녘','남동 변경',
  '신대륙 영지 1','신대륙 영지 2','신대륙 영지 3','신대륙 영지 4','신대륙 영지 5','신대륙 영지 6','신대륙 영지 7','신대륙 영지 8','신대륙 영지 9'];
// ── 신대륙 (v3.10) — 계몽 시대의 동쪽·남쪽 영지 9곳(16~24번)은 바다 건너 신대륙. 옛 대륙과 SEA_EXTRA 칸 더 떨어져 있고
//  다리로는 못 건너며 항구 → 여객선(항로)으로만 오감. 신대륙 영지끼리는 강으로 나뉜 한 대륙 (교량·가교 가능)
const SEA_EXTRA = 4;            // 영지 사이 1칸 + 4칸 = 바다 폭 5칸
const NEW_WORLD_FROM = 16;      // 이 번호부터 신대륙 영지
const NEW_WORLD_G = 4;          // 영지 판 좌표 gx 또는 gy 가 4 이상이면 신대륙
const TILE_P = 48;   // 탑 뷰: 한 칸 = 투영 48px
const WORLD_MAX_N = 5;
let WORLD_N = 3, MAX_ESTATES = 9, ROWS = 0, COLS = 0, WORLD_W = 0, WORLD_H = 0, PROJ_W = 0, PROJ_H = 0;
function setWorldN(n) {   // 크기 숫자만 바꿈 — 격자 배열은 applyWorldN (game2) 에서 늘림
  WORLD_N = Math.max(3, Math.min(WORLD_MAX_N, n | 0)); MAX_ESTATES = WORLD_N * WORLD_N;
  const sea = WORLD_N > NEW_WORLD_G ? SEA_EXTRA : 0;   // 계몽 시대(5×5): 옛 대륙과 신대륙 사이에 바다
  ROWS = FIELD_ROWS * WORLD_N + FIELD_GAP * (WORLD_N - 1) + sea; COLS = FIELD_COLS * WORLD_N + FIELD_GAP * (WORLD_N - 1) + sea;
  WORLD_W = COLS * TILE_SIZE; WORLD_H = ROWS * TILE_SIZE;
  PROJ_W = COLS * TILE_P; PROJ_H = ROWS * TILE_P;
}
setWorldN(3);
// v3.12 라이벌 영주 상수 (game15 의 함수가 첫 화면 그리기 때부터 쓰므로 맨 앞 파일에 둠)
const RIVALS = [
  { era: 'feudal', idx: 8, name: '흑기사 볼드윈 경', short: '볼드윈 경', troop: '기사단', cross: 22, from: 15, units: ['rinf', 'rcav'], cavShare: 0.5 },
  { era: 'early_modern', idx: 15, name: '철혈 백작 레오폴트', short: '레오폴트 백작', troop: '용병 연대', cross: 20, from: 8, units: ['rinf', 'rcav'], cavShare: 0.3 }
];
const RIVAL = { every: 10, offset: 5, start: 1.5, lateK: 0.65, minG: 0.6, raidLo: 1.3, raidHi: 2.2, beat: 0.94, lost: 1.05, home: 1.1, rnd: 0.15,
  expFrom: 20, expCD: 5, expShare: 0.8, expCut: 0.85, expFail: 1.05, expLoss: 0.1, expLossFail: 0.25, expLoot: 8, winLoot: 25, battleLoss: 0.3 };
const RIVAL_PROPS = [   // [그림, 열, 행, 너비(칸)] — 영지 원점 기준 · 성은 (8,6) 6칸 · 깃발 (14,10) 3칸
  ['top_house', 3, 3, 2], ['top_farm', 1, 14, 4], ['top_house', 16, 3, 2], ['top_stable', 16, 14, 3], ['top_smithy', 3, 8, 3],
  ['top_house', 10, 16, 2], ['top_lumber', 17, 7, 3], ['top_house', 13, 17, 2], ['top_mine', 6, 15, 3], ['top_market', 11, 1, 3], ['top_house', 6, 2, 2], ['top_pigsty', 17, 18, 3]];
// v3.13 봉건 시대 단계 해금 — 처음엔 기본 시설만, 조건을 채우면 다음 시설이 건설 칸에 나타남 (초기 근대부터는 모두 열림)
//  need: [종류, 개수, 이름] ('mill' = 물레방아·풍차) · tech: 모두 마쳐야 하는 연구
const UNLOCK_TIERS = [
  { id: 'livestock', icon: '🐖', name: '축산', types: ['coop', 'pigsty', 'stable'], need: [['farm', 3, '밀 농장'], ['mill', 1, '방앗간(물레방아·풍차)'], ['bakery', 1, '빵집']] },
  { id: 'stonework', icon: '🪨', name: '석재', types: ['quarry'], need: [['lumber', 1, '벌목장'], ['house', 4, '주택']] },
  { id: 'monastic', icon: '✝️', name: '신앙', types: ['monastery'], tech: ['storage', 'writing'] }
];
const MAX_POP_CAP = 300;
const MIN_POP = 5;              // 최소 인구 보장 (원본 규칙 유지)
const FOOD_INTERVAL = 15;       // 15초마다 식량 소비 (원본)
const STARVE_LIMIT = 60;        // Civilio: 기아 연속 60초 → 인구 -1
const WAVE_INTERVAL = 45;
const WALL_BASE = 1000;
// 능보식 요새(별 모양 성채)로 개축하면 성벽 내구도 2배
function wallMax() { return WALL_BASE * (state.starFort ? 2 : 1); }
const REPAIR_COST = 300, REPAIR_STONE = 20;   // 성벽 수리: 금화 + 돌 (v3.11 목재 → 채석장의 돌)
const SELL_PRICE = { wheat: 6, ore: 10, bread: 14, gear: 30, egg: 5, meat: 18, horse: 70, wood: 5, plank: 8, powder: 30, potato: 7, wool: 6, cloth: 30, stone: 4, flour: 9 };
// ── 축산물 (v2.4) · 시장 교역 ──
const LIVESTOCK = ['egg', 'meat', 'horse'];                       // 양계장 · 돼지 농장 · 마구간 생산품
const GOODS = ['wheat', 'ore', 'bread', 'gear', 'egg', 'meat', 'horse', 'wood', 'plank', 'powder', 'potato', 'wool', 'cloth', 'stone', 'flour'];   // 판자·화약·감자·양모·직물: 초기 근대 · 돌·밀가루: v3.11 봉건
const BUY_PRICE = { egg: 9, meat: 32, horse: 120 };               // 시장에서 금화로 구매
const HIRE_COST = { egg: 12, meat: 5, horse: 1 };                 // 이만큼 내주면 영지민 1명 합류 (인력 교환)
// 식량 가치 — 15초마다 인구 10명당 식량 1 을 먹음. 값싼 것부터 소비 (달걀 → 빵 → 고기)
const FOOD_VALUE = { egg: 0.5, potato: 1.2, bread: 1.5, meat: 2 };
const FOOD_ORDER = ['egg', 'potato', 'bread', 'meat'];
// 목재 아이콘: 🪵 이모지는 오래된 글꼴에서 네모(□)로 보여 픽셀 SVG로 대체
const WOOD_SVG = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' shape-rendering='crispEdges'><path fill='%233b2412' d='M2 8h10v1h1v5h-1v1H2v-1H1V9h1z'/><path fill='%238b5a2b' d='M2 9h9v5H2z'/><path fill='%23a8703a' d='M2 10h9v1H2z'/><path fill='%236a4220' d='M4 12h5v1H4z'/><path fill='%23e2bb7c' d='M11 9h1v5h-1z'/><path fill='%23f3d9a4' d='M11 10h1v3h-1z'/><path fill='%23b8864a' d='M11 11h1v1h-1z'/><path fill='%233b2412' d='M5 2h9v1h1v5h-1v1H5V8H4V3h1z'/><path fill='%23935f2e' d='M5 3h8v5H5z'/><path fill='%23b27a40' d='M5 4h8v1H5z'/><path fill='%23704622' d='M7 6h4v1H7z'/><path fill='%23e2bb7c' d='M13 3h1v5h-1z'/><path fill='%23f3d9a4' d='M13 4h1v3h-1z'/><path fill='%23b8864a' d='M13 5h1v1h-1z'/><path fill='%235f8f2f' d='M7 2h2v1H7z'/></svg>";
const WOOD_ICON = `<img class="ri" src="${WOOD_SVG}" alt="목재">`;
{ const el = document.getElementById('ico-wood'); if (el) el.src = WOOD_SVG; }
// 판자(제재한 널빤지 더미) · 화약(검은 화약 통) 픽셀 아이콘
const PLANK_SVG = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' shape-rendering='crispEdges'><path fill='%233b2412' d='M1 3h14v3H1zM1 7h14v3H1zM1 11h14v3H1z'/><path fill='%23e0b878' d='M2 4h12v1H2zM2 8h12v1H2zM2 12h12v1H2z'/><path fill='%23b98a4e' d='M2 5h12v0.6H2zM2 9h12v0.6H2zM2 13h12v0.6H2z'/><path fill='%23f6dcaa' d='M3 4h3v1H3zM8 8h4v1H8zM4 12h2v1H4z'/></svg>";
const PLANK_ICON = `<img class="ri" src="${PLANK_SVG}" alt="판자">`;
const POWDER_SVG = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' shape-rendering='crispEdges'><path fill='%23241a12' d='M4 2h8v1h1v10h-1v1H4v-1H3V3h1z'/><path fill='%237a5130' d='M4 3h8v10H4z'/><path fill='%239b6a3e' d='M5 3h2v10H5z'/><path fill='%23555b63' d='M4 5h8v1H4zM4 10h8v1H4z'/><path fill='%23111' d='M6 1h4v2H6z'/><path fill='%23e8e0c8' d='M7 7h2v2H7z'/><path fill='%23ffcc55' d='M10 0h1v1h-1z'/></svg>";
const POWDER_ICON = `<img class="ri" src="${POWDER_SVG}" alt="화약">`;
// v3.11 돌(다듬은 석재 블록) · 밀가루(자루) 픽셀 아이콘 — 🪨 이모지는 오래된 글꼴에서 네모로 보여 SVG
const STONE_SVG = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' shape-rendering='crispEdges'><path fill='%232a2622' d='M1 8h7v7H1zM8 8h7v7H8zM4 2h8v6H4z'/><path fill='%23a9a397' d='M2 9h5v5H2zM9 9h5v5H9zM5 3h6v4H5z'/><path fill='%23cfc9bb' d='M2 9h5v1H2zM9 9h5v1H9zM5 3h6v1H5z'/><path fill='%23847e72' d='M2 13h5v1H2zM9 13h5v1H9zM5 6h6v1H5z'/></svg>";
const STONE_ICON = `<img class="ri" src="${STONE_SVG}" alt="돌">`;
const FLOUR_SVG = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' shape-rendering='crispEdges'><path fill='%233a2e1e' d='M5 1h6v2h1v1h1v2h1v8h-1v1H3v-1H2V6h1V4h1V3h1z'/><path fill='%23f2ead6' d='M4 5h8v9H4zM6 2h4v3H6z'/><path fill='%23d6c9a8' d='M4 12h8v2H4zM7 2h2v1H7z'/><path fill='%23c79a4a' d='M5 4h6v1H5z'/><path fill='%23e8c36a' d='M6 8h1v3H6zM8 7h1v4H8zM10 8h1v3h-1z'/></svg>";
const FLOUR_ICON = `<img class="ri" src="${FLOUR_SVG}" alt="밀가루">`;
const RES = {
  gold:  { icon: '💰', name: '금화' },
  wheat: { icon: '🌾', name: '밀' },
  bread: { icon: '🍞', name: '빵' },
  ore:   { icon: '⛏️', name: '철광석' },
  gear:  { icon: '⚔️', name: '무구' },
  egg:   { icon: '🥚', name: '달걀' },
  meat:  { icon: '🍖', name: '고기' },
  horse: { icon: '🐴', name: '말' },
  wood:  { icon: WOOD_ICON, name: '목재' },
  plank: { icon: PLANK_ICON, name: '판자' },
  powder:{ icon: POWDER_ICON, name: '화약' },
  potato:{ icon: '🥔', name: '감자' },
  wool:  { icon: '🐑', name: '양모' },
  cloth: { icon: '🧶', name: '직물' },
  stone: { icon: STONE_ICON, name: '돌' },
  flour: { icon: FLOUR_ICON, name: '밀가루' }
};
const ITEM_COLORS = { wheat: '#f2d36b', ore: '#9fb3c8', bread: '#e39b5a', gear: '#ff7b7b', egg: '#f4efe0', meat: '#d9776b', horse: '#a8744a', wood: '#9a6b3c', plank: '#d9b27a', powder: '#4a4a52', potato: '#c8a56a', wool: '#f2efe6', cloth: '#b84a3a', stone: '#a9a397', flour: '#f2ead6' };

function getEstateOrigin(index) {
  const [gx, gy] = ESTATE_POSITIONS[index] || ESTATE_POSITIONS[0];
  return { c: gx * ESTATE_STRIDE_X + (gx >= NEW_WORLD_G ? SEA_EXTRA : 0), r: gy * ESTATE_STRIDE_Y + (gy >= NEW_WORLD_G ? SEA_EXTRA : 0) };
}
function getMaxPopCap() { return MAX_POP_CAP * Math.max(1, Number(state.estates) || 1); }   // v3.10.2: game13 에서 다시 정의 (고급 주택 상한 보너스)
function estateIndexAt(c, r) {
  for (let i = 0; i < MAX_ESTATES; i++) {
    const o = getEstateOrigin(i);
    if (c >= o.c && c < o.c + FIELD_COLS && r >= o.r && r < o.r + FIELD_ROWS) return i;
  }
  return -1;
}
// ── 강 · 운하 (v3.7) ─────────────────────────────────────
//  영지 사이 1칸 길목은 강이 흐르는 땅. 건물은 못 짓고 그리기만 함.
//  세로 강은 아래(남)로, 가로 강은 오른쪽(동)으로 흐르며, 만나는 곳은 대각선으로 섞임.
//  운하(state.canals)는 계몽 시대에 열 예정 — 지금은 데이터 자리와 그리기만 마련해 둠.
function riverLines() {
  const xs = [], ys = [];
  for (let k = 1; k < Math.min(WORLD_N, NEW_WORLD_G); k++) { xs.push(k * ESTATE_STRIDE_X - FIELD_GAP); ys.push(k * ESTATE_STRIDE_Y - FIELD_GAP); }
  return { xs, ys };
}
function isRiverTile(c, r) { return r >= 0 && r < ROWS && c >= 0 && c < COLS && estateIndexAt(c, r) < 0 && !isSeaTile(c, r); }
// 바다: 옛 대륙(0~15번 영지)과 신대륙 사이 띠. SEA0 ~ SEA0+SEA_W-1 줄/칸
const SEA0 = NEW_WORLD_G * ESTATE_STRIDE_X - FIELD_GAP, SEA_W = FIELD_GAP + SEA_EXTRA;
function seaOn() { return WORLD_N > NEW_WORLD_G; }
function isSeaBand(c, r) { return seaOn() && ((c >= SEA0 && c < SEA0 + SEA_W) || (r >= SEA0 && r < SEA0 + SEA_W)); }
function isSeaTile(c, r) { return r >= 0 && r < ROWS && c >= 0 && c < COLS && isSeaBand(c, r); }
function isNewWorldTile(c, r) { return seaOn() && (c >= SEA0 + SEA_W || r >= SEA0 + SEA_W); }
function isNewWorld(i) { return i >= NEW_WORLD_FROM; }
function riverFlow(c, r) {   // 흐름 방향 (칸 단위 벡터) — 운하 연결·배 이동에 쓸 예정
  if (!isRiverTile(c, r)) return null;
  const { xs, ys } = riverLines(), v = xs.includes(c), h = ys.includes(r);
  return v && h ? { du: 0.71, dv: 0.71 } : v ? { du: 0, dv: 1 } : { du: 1, dv: 0 };
}
const CANAL = {   // 계몽 시대 운하 (아직 잠김) — 강과 이어진 칸에만 파고, 물길로 짐을 옮기게 할 계획
  era: 'enlightenment', tech: 'canal', cost: { coin: 400, plank: 20 }, buildTime: 20
};
function canalAt(c, r) { return Array.isArray(state.canals) && state.canals.some(k => k.c === c && k.r === r); }
function canalOpen() { return !!(state.tech && state.tech[CANAL.tech]) && state.era === CANAL.era; }
function canDigCanal(c, r) {   // 운하 기술 전에는 항상 false
  if (!canalOpen() || !isUnlockedTile(c, r) || canalAt(c, r) || grid[r][c]) return false;
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => isRiverTile(c + dc, r + dr) || canalAt(c + dc, r + dr));
}

function isUnlockedTile(c, r) {
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
  const i = estateIndexAt(c, r);
  return i >= 0 && i < state.estates;
}

// ── 탑 뷰 투영 · 카메라 (v3.3) ──────────────────────────
// 시뮬레이션은 격자 좌표(px = 칸 × TILE_SIZE)를 그대로 쓰고, 그리기만 위에서 내려다본 정사각 격자로 투영
// (함수 이름 iso 는 예전 아이소메트릭 시절 이름을 그대로 둠 — 모든 그리기가 이 함수를 거침)
//  x 는 지도 가운데가 0, y 는 맨 위가 0
function iso(u, v) { return { x: (u - COLS / 2) * TILE_P, y: v * TILE_P }; }   // u,v: 칸 단위
function isoW(wx, wy) { return iso(wx / TILE_SIZE, wy / TILE_SIZE); }        // 격자 픽셀 → 투영
function unIso(px, py) { return { u: px / TILE_P + COLS / 2, v: py / TILE_P }; }
const camera = { x: 0, y: 0, zoom: 1, minZoom: 0.18, maxZoom: 3.5 };
let viewW = 800, viewH = 600, DPR = 1;
function resizeCanvas() {
  const rect = canvasWrap.getBoundingClientRect();
  DPR = Math.min(2, window.devicePixelRatio || 1);
  viewW = Math.max(1, rect.width); viewH = Math.max(1, rect.height);
  canvas.width = Math.round(viewW * DPR);
  canvas.height = Math.round(viewH * DPR);
  ctx.imageSmoothingEnabled = false;
}
function resetCamera() {
  const ew = FIELD_COLS * TILE_P, eh = FIELD_ROWS * TILE_P;
  focusEstate(0, Math.max(camera.minZoom, Math.min(1.6, viewW / (ew + 60), viewH / (eh + 140))));
}
function focusEstate(i, zoom) {
  if (zoom) camera.zoom = zoom;
  const o = getEstateOrigin(i);
  centerOnWorld((o.c + FIELD_COLS / 2) * TILE_SIZE, (o.r + FIELD_ROWS / 2) * TILE_SIZE - TILE_SIZE);
  updateZoomUI();
}
function centerOnProj(px, py) { camera.x = viewW / 2 - px * camera.zoom; camera.y = viewH / 2 - py * camera.zoom; }
function centerOnWorld(wx, wy) { const p = isoW(wx, wy); centerOnProj(p.x, p.y); }
function fitAllEstates() {
  camera.zoom = Math.max(camera.minZoom, Math.min(viewW / (PROJ_W + 80), viewH / (PROJ_H + 160)));
  centerOnProj(0, PROJ_H / 2 + 20);
  updateZoomUI();
}
function adjustZoom(delta) { zoomAtPoint(viewW / 2, viewH / 2, camera.zoom * (delta > 0 ? 1.2 : 1 / 1.2)); }
function zoomAtPoint(sx, sy, nextZoom) {
  const z = Math.max(camera.minZoom, Math.min(camera.maxZoom, nextZoom));
  const wx = (sx - camera.x) / camera.zoom, wy = (sy - camera.y) / camera.zoom;
  camera.zoom = z;
  camera.x = sx - wx * z; camera.y = sy - wy * z;
  updateZoomUI();
}
function updateZoomUI() { document.getElementById('zoom-label').textContent = `${Math.round(camera.zoom * 100)}%`; }
// 화면 좌표 → 격자 픽셀 좌표 (Math.floor(x / TILE_SIZE) 로 칸)
function screenToWorld(sx, sy) { const t = unIso((sx - camera.x) / camera.zoom, (sy - camera.y) / camera.zoom); return { x: t.u * TILE_SIZE, y: t.v * TILE_SIZE }; }
window.addEventListener('resize', () => { resizeCanvas(); });

// ── 스프라이트 (사용자 제공 픽셀 아트) ─────────────────
