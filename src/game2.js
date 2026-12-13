
const sprites = {};
for (const [key, a] of Object.entries(ART)) { const img = new Image(); img.onload = () => { sprites[key] = img; }; img.src = a.src; }
// 풍차 날개처럼 따로 도는 층
for (const [key, a] of Object.entries(ART)) if (a.rotor) { const img = new Image(); img.onload = () => { sprites[key + '_rotor'] = img; }; img.src = a.rotor.src; }

// ── 게임 속도 ──────────────────────────────────────────
let gameSpeed = 1;
let paused = false;
function lvlMult(b) { return (1 + 0.15 * (b.lvl || 0)) * wattMult(b) * (state.policy && state.policy.tax === 3 ? 0.9 : 1) * ((state.unrest || 0) >= 75 ? 0.9 : 1); }   // 불만 75 이상(민심 25 이하): 폭동 직전 -10%   // 시대 과제 개량: 단계당 생산 +15% · 높은 세금: 불만으로 -10%
function setGameSpeed(speed) {
  gameSpeed = [1, 3, 10, 30].includes(speed) ? speed : 1;
  paused = false;
  refreshSpeedUI();
}
function togglePause() { paused = !paused; refreshSpeedUI(); }
function refreshSpeedUI() {
  document.getElementById('spd-0').classList.toggle('active', paused);
  [1, 3, 10].forEach(s => document.getElementById('spd-' + s).classList.toggle('active', !paused && gameSpeed === s));
  document.getElementById('pause-veil').style.display = paused && gameStarted ? 'flex' : 'none';
}

// ── 상태 ───────────────────────────────────────────────
function defaultState() {
  return {
    gold: 600, wheat: 20, bread: 10, ore: 20, gear: 10, egg: 0, meat: 0, horse: 0, wood: 60, plank: 0, powder: 0, potato: 0, wool: 0, cloth: 0, stone: 40, flour: 0, foodCredit: 0, rentSnap: null, lastRent: 0, rival: null, unlocks: {},   // v3.11 돌·밀가루 · 장원 지대 · v3.12 시작 금화 300 → 600
    contract: null, contractT: 40, putoutAcc: 0, tradeT: 0,   // 중상주의 수출 계약 · 선대제 진행도
    pop: 15, popCap: 30, army: 5, wallHp: WALL_BASE,
    gameOver: false, kingdomEnded: false,
    selectedTool: null, selectedBuilding: null, buildDir: 0,
    wave: 1, waveTimer: WAVE_INTERVAL, foodConsumeTimer: 0,
    estates: 1, warOfferDismissed: false, warLosses: 0,
    cavalry: 0, musket: 0,          // 화승총병 수 (병사 army에 포함) — 초기 근대
    starFort: false, debt: 0, fiscalT: 0, unrest: 20, cannon: 0, hired: null, emStartWave: 0, canals: [], fleet: { liner: 0, warship: 0 }, shipyard: [], voyages: [], colonyStock: {}, wrecks: [],   // v3.10 선박·항해·식민지 창고 · v3.7 운하 칸 목록(계몽 시대) · v3.6 민심 · 대포 · 고용 용병 · 초기 근대 시작 웨이브
      // 능보식 요새 개축 · 국채 잔액 · 세금/상환 타이머
    era: 'feudal',   // 현재 시대 (ERAS 참고)   // 기병 수 (병사 army에 포함, 전투력 2배)
    // v2.2 추가 항목
    time: 0, starving: false, starveTimer: 0,
    raidsEnabled: true,
    weather: 'clear', weatherT: 150,   // 날씨: 처음엔 맑음, 남은 시간(초)
    tech: {}, research: null,
    policy: {
      autoSell: { wheat: false, ore: false, bread: false, gear: false, egg: false, meat: false, horse: false, wood: false, plank: false, powder: false, potato: false, wool: false, cloth: false, stone: false, flour: false },
      reserve: { wheat: 30, ore: 30, bread: 40, gear: 30, egg: 30, meat: 20, horse: 5, wood: 40, plank: 40, powder: 30, potato: 40, wool: 20, cloth: 20, stone: 40, flour: 20 },
      tariff: 0, putout: true, uniform: false,   // 수입 관세 0~2 · 선대제(유휴 영지민이 양모 → 직물)
      tax: 0,   // 세율 0 징수 안 함 · 1 낮음 · 2 보통 · 3 높음 (재정 국가 연구)
      autoRecruit: false, recruitBreadReserve: 30,
      autoConscript: false, armyTarget: 20,
      autoRepair: false, repairGoldReserve: 1000
    },
    counters: { produced: { wheat: 0, ore: 0, bread: 0, gear: 0, egg: 0, meat: 0, horse: 0, wood: 0, plank: 0, powder: 0, potato: 0, wool: 0, cloth: 0, stone: 0, flour: 0, gold: 0 }, consumed: { wheat: 0, ore: 0, bread: 0, gear: 0, egg: 0, meat: 0, horse: 0, wood: 0, plank: 0, powder: 0, potato: 0, wool: 0, cloth: 0, stone: 0, flour: 0, gold: 0 } }
  };
}
const state = defaultState();

const BUILDINGS = {
  belt:      { name: '길',       cost: 5,  color: '#9a8060', icon: '🟫', key: '1', desc: '운송 경로 · 드래그로 연속 건설 · 인구 소모 없음' },
  farm:      { name: '밀 농장',   cost: 30, color: '#8c7a36', icon: '🌾', key: '2', desc: '영지민 1 · 3초마다 밀 1 → 빵집', },
  bakery:    { name: '빵집',     cost: 50, color: '#b56533', icon: '🍞', key: '3', desc: '영지민 1 · 밀가루 1 → 빵 1 (4초) · 밀가루가 없으면 밀 2 → 빵 1 (5초, 손절구) → 영주성·창고' },
  mine:      { name: '철광산',   cost: 40, color: '#4d5661', icon: '⛏️', key: '4', desc: '영지민 1 · 3초마다 철광석 1 → 대장간' },
  smithy:    { name: '대장간',   cost: 70, wood: 10, color: '#7a3b3b', icon: '⚔️', key: '5', desc: '영지민 1 · 철광석 2 → 무구 1 (5초) → 영주성·창고' },
  market:    { name: '시장',     cost: 60, wood: 10, color: '#2e6b4e', icon: '💰', key: '6', desc: '영지민 1 · 판매 활성화 (자동 판매 거점)' },
  house:     { name: '영지 주택', cost: 40, wood: 5, color: '#5c4332', icon: '🏠', key: '7', desc: '인구 한도 +10' },
  coop:      { name: '양계장',   cost: 45, wood: 5, color: '#a88a3a', icon: '🐔', key: '⇧1', desc: '영지민 1 · 사료 밀 1 → 달걀 2 (8초) → 영주성·창고 (식량 0.5)' },
  pigsty:    { name: '돼지 농장', cost: 70, wood: 8, color: '#8a5a4a', icon: '🐖', key: '⇧2', desc: '영지민 1 · 사료 밀 2 → 고기 1 (7초) → 영주성·창고 (식량 2)' },
  lumber:    { name: '벌목장',   cost: 35, color: '#7a5a34', icon: `<img class="ri" src="${ART.lumber.src}" alt="벌목장">`, key: '⇧4', desc: '영지민 1 · 숲 가장자리(잠긴 땅 2칸 이내)에만 · 4초마다 목재 1 → 영주성·창고' },
  stable:    { name: '마구간',   cost: 70, wood: 10, color: '#6a4a30', icon: '🐴', key: '⇧3', desc: '영지민 1 · 밀 2 → 말 1 (15초) → 영주성·창고 · 기병 징집·교역용' },
  // ── v3.11 봉건 시대 추가 ──
  quarry:    { name: '채석장',   cost: 45, wood: 10, color: '#8a867b', icon: STONE_ICON, key: 'G', fp: 2, desc: '영지민 1 · 5초마다 돌 1 → 영주성·창고 · 돌길·포장도로·성벽 수리·석공술·수도원 재료' },
  watermill: { name: '물레방아', cost: 60, wood: 15, color: '#6a7a8a', icon: '💧', key: 'U', fp: 2, desc: '영지민 1 · <b>영지 사이 강가에만</b> (한 줄이 강 위) · 밀 2 → 밀가루 2 (3초) → 빵집 · 빻을 때마다 영주 사용료 금화 +1' },
  windmill:  { name: '풍차',     cost: 90, wood: 20, stone: 10, color: '#c9b98a', icon: '🌬️', key: 'I', fp: 2, desc: '영지민 1 · 어디든 · 밀 2 → 밀가루 2 (5초) → 빵집 · 빻을 때마다 영주 사용료 금화 +1 (12세기 유럽 보급)' },
  monastery: { name: '수도원',   cost: 400, wood: 30, stone: 40, color: '#8a8478', icon: '✝️', key: 'O', fp: 3, desc: '영지민 1 · <b>영지마다 1곳</b> · 연구 속도 +5% · 민심 +0.5 (15초마다, 초기 근대부터) · 필사와 기도 — 성당의 전 단계' },
  warehouse: { name: '창고',     cost: 80, wood: 15, color: '#6b5434', icon: '📦', key: '8', desc: '중앙 저장소 · 생산품 수납 · 연결된 공방에 원료 반출', tech: 'storage' },
  // ── 초기 근대 (era: 이 시대부터 건설 메뉴에 나타남) ──
  sawmill:   { name: '풍차 제재소', cost: 220, wood: 40, color: '#8a6a3a', icon: '🌬️', key: '⇧5', era: 'early_modern', tech: 'windsaw', desc: '영지민 1 · 목재 2 → 판자 3 (4초) · 1594년 네덜란드 풍력 제재소 — 손톱질보다 약 30배 빠름' },
  powdermill:{ name: '화약 공방',   cost: 260, plank: 25, color: '#5a4a3a', icon: '💥', key: '⇧6', era: 'early_modern', tech: 'powder_works', desc: '영지민 1 · 목재 2(숯) → 화약 1 (6초) · 초석·유황·숯을 섞어 화승총병·대포를 먹여 살림' },
  printshop: { name: '인쇄소',     cost: 300, plank: 30, color: '#6a5a7a', icon: '📰', key: '⇧7', era: 'early_modern', tech: 'press', desc: '영지민 1 · 연구 속도 +25% (최대 3곳 +75%) · 금속 활자 인쇄 — 지식이 빠르게 퍼짐' },
  potatofarm:{ name: '감자 농장',   cost: 120, wood: 20, color: '#6a7a3a', icon: '🥔', key: '⇧8', era: 'early_modern', tech: 'potato', desc: '영지민 1 · 4초마다 감자 1 → 영주성·창고 (가공 없이 식량 1.2) · 겨울에도 생산이 덜 줄어듦' },
  sheepfarm: { name: '양 목장',     cost: 140, plank: 15, color: '#cfcab8', icon: '🐑', key: '⇧9', era: 'early_modern', tech: 'putting_out', desc: '영지민 1 · 6초마다 양모 1 → 영주성·창고 · 선대제로 유휴 영지민이 직물로 짬' },
  weaver:    { name: '직조 공방',   cost: 180, plank: 20, color: '#8a3a2a', icon: '🧶', key: '⇧0', era: 'early_modern', tech: 'putting_out', desc: '영지민 1 · 양모 2 → 직물 2 (5초) · 선대제보다 빠르지만 일손이 붙어 있어야 함' },
  townhouse: { name: '고급 주택',   cost: 250, plank: 15, cloth: 10, color: '#a87040', icon: '🏘️', key: '·', era: 'early_modern', tech: 'putting_out', desc: '인구 한도 +25 · 영지 인구 상한도 +15 (주택이 꽉 찬 뒤에도 늘어남) · 판자 15 · 직물 10 — 커튼·침구를 갖춘 상인 집' }
};
// ── 길 등급 ── speed: 등급별 운반 속도 배율 (흙길 1.0 · 돌길 1.4 · 포장도로 1.8)
const ROAD_TIERS = {
  dirt:  { name: '흙길',     cost: 5,  speed: 1.0, short: '흙', desc: '값싸게 빨리 까는 기본 길' },
  stone: { name: '돌길',     cost: 10, rock: 1, speed: 1.4, short: '돌', desc: '자갈을 박아 넣은 튼튼한 길 · 칸마다 돌 1' },
  paved: { name: '포장도로', cost: 20, rock: 2, speed: 1.8, short: '포장', desc: '경계석을 두른 다듬은 돌 포장길 · 칸마다 돌 2' }
};
const ROAD_ORDER = ['dirt', 'stone', 'paved'];
let roadTier = 'dirt';
function roadOf(b) { return b && ROAD_TIERS[b.road] ? b.road : 'dirt'; }
function setRoadTier(t, quiet) {
  if (!ROAD_TIERS[t]) return;
  roadTier = t; BUILDINGS.belt.cost = ROAD_TIERS[t].cost;
  BUILDINGS.belt.name = ROAD_TIERS[t].name;
  if (typeof settings !== 'undefined') { settings.roadTier = t; saveSettings(); }
  if (document.getElementById('build-buttons')?.children.length) { initBuildMenu(); document.querySelectorAll('.bbtn').forEach(b => b.classList.toggle('active', b.dataset.tool === state.selectedTool)); }
  if (typeof refreshModeHud === 'function') refreshModeHud();
  if (!quiet) toast(`🛤️ ${ROAD_TIERS[t].name} 선택 · ${roadCostText(t)}/칸`);
}
// 자동 도로가 까는 길 등급 (기본 흙길 · 수동 길 등급과 별도로 저장)
let autoRoadTier = 'dirt';
function setAutoRoadTier(t, quiet) {
  if (!ROAD_TIERS[t]) return;
  autoRoadTier = t;
  if (typeof settings !== 'undefined') { settings.autoRoadTier = t; saveSettings(); }
  if (typeof refreshModeHud === 'function') refreshModeHud();
  if (!quiet) toast(`🛣️ 자동 도로: ${ROAD_TIERS[t].name} · ${roadCostText(t)}/칸`);
}
function cycleAutoRoadTier() { setAutoRoadTier(ROAD_ORDER[(ROAD_ORDER.indexOf(autoRoadTier) + 1) % ROAD_ORDER.length]); }
function cycleRoadTier() { setRoadTier(ROAD_ORDER[(ROAD_ORDER.indexOf(roadTier) + 1) % ROAD_ORDER.length]); }
// 기존 길을 더 높은 등급으로 교체 (차액만 지불)
function upgradeRoad(c, r, tier, quiet) {
  const h = getBuildingAt(c, r);
  if (!h || h.building.type !== 'belt') return false;
  const cur = roadOf(h.building);
  if (ROAD_ORDER.indexOf(tier) <= ROAD_ORDER.indexOf(cur)) return false;
  const diff = ROAD_TIERS[tier].cost - ROAD_TIERS[cur].cost, rock = (ROAD_TIERS[tier].rock || 0) - (ROAD_TIERS[cur].rock || 0);   // v3.11 돌
  if (state.gold < diff || (state.stone || 0) < rock) { if (!quiet) notify(`${state.gold < diff ? '금화' : '돌'}가 부족합니다. (필요 ${roadCostText(tier, cur)})`, 'warn', true); return false; }
  state.gold -= diff; state.counters.consumed.gold += diff;
  if (rock > 0) { state.stone -= rock; state.counters.consumed.stone += rock; }
  h.building.road = tier;
  if (!quiet) { addFloatingText(c, r, `${ROAD_TIERS[tier].name} -${diff}💰`, '#ffd166'); renderInspector(); }
  return true;
}
const BUILD_ORDER = ['belt', 'farm', 'bakery', 'mine', 'smithy', 'market', 'house', 'warehouse', 'coop', 'pigsty', 'stable', 'lumber', 'quarry', 'watermill', 'windmill', 'monastery', 'sawmill', 'powdermill', 'printshop', 'potatofarm', 'sheepfarm', 'weaver', 'townhouse'];
const WORKER_BUILDING_TYPES = new Set(['farm', 'bakery', 'mine', 'smithy', 'market', 'coop', 'pigsty', 'stable', 'lumber', 'sawmill', 'powdermill', 'printshop', 'potatofarm', 'sheepfarm', 'weaver', 'quarry', 'watermill', 'windmill', 'monastery']);
const STORAGE_TYPES = new Set(['lordCastle', 'warehouse']);
// Civilio 회의록 "인력 회수 우선순위": 유휴 → 일반 제작(공방) → 일반 채취 → 식량 생산 순으로 회수
// = 배정은 그 반대 순서. 값이 작을수록 먼저 배정(나중에 회수).
const STAFF_RANK = { farm: 0, bakery: 0, coop: 0, pigsty: 0, mine: 1, smithy: 2, stable: 2, lumber: 1, market: 3, sawmill: 2, powdermill: 2, printshop: 3, potatofarm: 0, sheepfarm: 1, weaver: 2, quarry: 1, watermill: 0, windmill: 0, monastery: 3 };
const PRIO_LABEL = { 2: '높음', 1: '보통', 0: '낮음', '-1': '가동 중지' };

const TECHS = [
  { id: 'storage', icon: '📦', name: '저장시설', cost: { gold: 200 }, time: 30,
    gives: '창고 건설 · 창고/영주성과 연결된 공방이 저장소의 원료를 꺼내 씀 · 빵집·대장간이 없으면 원료를 저장소로 운송',
    automates: '시설별 스택 관리 → 중앙 저장 체계' },
  { id: 'cart', icon: '🛒', name: '수레', cost: { gold: 300, gear: 5 }, time: 40,
    gives: '운송 속도 +60% · 스택 반출 속도 향상', automates: '도보 운반 → 수레 운반' },
  { id: 'horsecart', icon: '🐎', name: '말 목사리', cost: { gold: 450, horse: 6 }, time: 45, req: ['cart'],
    gives: '말 목사리를 채워 말이 숨막히지 않고 무거운 수레를 끎 — 돌길·포장도로 운반 속도 +35% (흙길 +10%)', automates: '사람이 끄는 수레 → 말이 끄는 수레 (10~12세기 말 목사리 보급)' },
  { id: 'roads', icon: '🛣️', name: '도로망', cost: { gold: 400 }, time: 45, req: ['cart'],
    gives: '자동 도로 연결 도구 (9) — 두 시설을 클릭하면 최단 도로 자동 부설', automates: '길을 한 칸씩 까는 작업 → 경로 자동 설정' },
  { id: 'writing', icon: '📜', name: '문자와 장부', cost: { gold: 350 }, time: 40,
    gives: '자동 판매 정책 — 보호량 초과분을 시장이 자동 판매', automates: '수동 판매 클릭 → 판매 정책' },
  { id: 'labor', icon: '👷', name: '길드 제도', cost: { gold: 500, bread: 20 }, time: 50, req: ['writing'],
    gives: '자동 모집 정책 — 식량 보호량을 지키며 주택 여유만큼 모집', automates: '모집 버튼 연타 → 길드가 도제를 받아 조건부 자동 모집 (중세 동업 조합)' },
  { id: 'masonry', icon: '🧱', name: '석공술', cost: { gold: 400, stone: 60 }, time: 50,
    gives: '성벽 수리량 2배 (HP +100) · 자동 수리 정책 (수리마다 금화와 돌)', automates: '성벽 수리 → 금화 보호량 기준 자동 수리' },
  { id: 'conscription', icon: '🛡️', name: '봉건 징집', cost: { gold: 800, gear: 20 }, time: 60, req: ['labor'],
    gives: '자동 징집 정책 — 목표 병력 자동 유지 (시설 인력은 보호)', automates: '징집 버튼 → 봉신의 군역으로 목표 병력 유지' },
  // ── 시대 연구: 그 시대의 영지를 모두 차지하면 나타남. 3종을 모두 마치면 "시대 과제(모든 시설 개량)"가 내려온다 ──
  { id: 'gunpowder', era: 'feudal', icon: '💥', name: '화약 무기', cost: { gold: 4000, gear: 120, ore: 200 }, time: 90,
    gives: '시대 전환 준비 ① — 화승총과 대포의 시작', automates: '창과 활 → 화약 무기 (다음 시대 병과의 바탕)' },
  { id: 'printing', era: 'feudal', icon: '📰', name: '인쇄술', cost: { gold: 3500, wood: 300, bread: 150 }, time: 90,
    gives: '시대 전환 준비 ② — 책과 지식이 빠르게 퍼짐', automates: '필사 → 인쇄 (다음 시대 연구의 바탕)' },
  { id: 'navigation', era: 'feudal', icon: '🧭', name: '항해술', cost: { gold: 4500, wood: 400, horse: 20 }, time: 90,
    gives: '시대 전환 준비 ③ — 나침반과 해도로 먼 땅을 잇다', automates: '육로 교역 → 원거리 교역 (다음 시대 교역의 바탕)' },
  { id: 'banking', era: 'early_modern', icon: '🏦', name: '은행과 신용', cost: { gold: 9000, wood: 500 }, time: 120,
    gives: '시대 전환 준비 ① (다음 시대 구상 중)', automates: '금화 보관 → 신용과 투자' },
  { id: 'manufactory', era: 'early_modern', icon: '🏭', name: '매뉴팩처', cost: { gold: 8000, gear: 250, wood: 600 }, time: 120,
    gives: '시대 전환 준비 ② (다음 시대 구상 중)', automates: '공방 → 분업 공장' },
  { id: 'science', era: 'early_modern', icon: '🔭', name: '과학 혁명', cost: { gold: 8500, bread: 400 }, time: 120,
    gives: '시대 전환 준비 ③ (다음 시대 구상 중)', automates: '경험 → 관찰과 실험' },
  // ── 초기 근대 기술: 초기 근대에 들어서면 바로 연구할 수 있음 (minEra) ──
  { id: 'windsaw', minEra: 'early_modern', icon: '🌬️', name: '풍차 제재소', cost: { gold: 1500, wood: 200 }, time: 60,
    gives: '풍차 제재소 건설 (⇧5) — 목재 2 → 판자 3. 판자는 근대 시설·요새 개축 재료', automates: '손톱질 → 바람이 돌리는 톱 (1594 네덜란드)' },
  { id: 'powder_works', minEra: 'early_modern', icon: '💥', name: '화약 공방', cost: { gold: 1800, wood: 150, gear: 40 }, time: 60, req: ['windsaw'],
    gives: '화약 공방 건설 (⇧6) — 목재(숯) 2 → 화약 1', automates: '대장간의 칼과 창 → 화약 보급선' },
  { id: 'pike_shot', minEra: 'early_modern', icon: '🔫', name: '창과 총 (파이크 앤 샷)', cost: { gold: 2500, gear: 80, powder: 20 }, time: 75, req: ['powder_works'],
    gives: '화승총병 징집 — 전투력 2.5. 창병 1명이 총병 2명까지 엄호해야 제 힘을 냄 · 싸울 때마다 화약 1 소모', automates: '창병만의 밀집 대형 → 창과 총의 혼성 대형 (1560~1670)' },
  { id: 'press', minEra: 'early_modern', icon: '📰', name: '인쇄소', cost: { gold: 2000, plank: 80 }, time: 60, req: ['windsaw'],
    gives: '인쇄소 건설 (⇧7) — 곳마다 연구 속도 +25% (최대 +75%)', automates: '필사본 → 인쇄본 (연구를 빠르게 하는 연구)' },
  { id: 'bastion', minEra: 'early_modern', icon: '⭐', name: '능보식 요새', cost: { gold: 3500, ore: 250, plank: 120 }, time: 90, req: ['pike_shot'],
    gives: '영주성을 별 모양 요새로 업그레이드 (영주성 클릭 → ⬆️ 업그레이드) — 성벽 내구도 2배 · 대습격 우회 절반 (능보가 서로 엄호해 사각이 없음)', automates: '높은 성벽 → 낮고 두꺼운 능보 (트라스 이탈리엔)' },
  { id: 'fiscal', minEra: 'early_modern', icon: '🏛️', name: '재정 국가', cost: { gold: 3000, plank: 60 }, time: 75, req: ['press'],
    gives: '세금 정책(영지 탭) · 국채 발행 — 금화를 먼저 빌리고 15초마다 갚음 (1693 영국 국채 · 1694 잉글랜드 은행)', automates: '영주의 금고 → 세금과 국채로 굴리는 전쟁 재정' }
];
TECHS.push(
  { id: 'potato', minEra: 'early_modern', icon: '🥔', name: '신대륙 작물', cost: { gold: 1200, wood: 150 }, time: 50,
    gives: '감자 농장 건설 (⇧8) — 가공 없이 먹는 식량(1.2) · 겨울 감소가 밀보다 작음', automates: '밀 단작 → 신대륙 작물로 흉년 대비 (16세기 말 유럽 전래)' },
  { id: 'putting_out', minEra: 'early_modern', icon: '🧶', name: '선대제', cost: { gold: 1600, wood: 150, plank: 30 }, time: 60,
    gives: '양 목장 건설 (⇧9) · 유휴 영지민이 양모 → 직물 (겨울엔 2배로 일함)', automates: '공방 직영 → 상인이 원료를 맡기고 농가가 집에서 짬' },
  { id: 'mercantile', minEra: 'early_modern', icon: '🚢', name: '중상주의', cost: { gold: 2800, plank: 60 }, time: 75, req: ['putting_out'],
    gives: '수출 계약(정해진 물량을 넘기면 보너스 금화) · 수입 관세 정책 (교역 탭)', automates: '그때그때 파는 시장 → 국가가 수출을 밀어주는 교역' }
);
const TECH_BY_ID = Object.fromEntries(TECHS.map(t => [t.id, t]));
const hasTech = id => !!state.tech[id];

const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
const occ = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
// 시대가 바뀌면 월드를 동쪽·남쪽으로 넓힘 (배열은 같은 객체를 늘리거나 줄임)
function applyWorldN(n) {
  setWorldN(n);
  for (const A of [grid, occ]) {
    A.length = Math.min(A.length, ROWS);
    while (A.length < ROWS) A.push([]);
    for (const row of A) { row.length = Math.min(row.length, COLS); while (row.length < COLS) row.push(null); }
  }
  if (typeof groundKey !== 'undefined') groundKey = '';
}
let buildingsList = [];
let gridVersion = 0;
const routeCache = new Map();
const facilityStatus = new WeakMap();
const items = [];
const floatingTexts = [];
const keysPressed = {};
const DIRS = [{ dx: 1, dy: 0 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }, { dx: 0, dy: -1 }];

function buildingFootprint(type) {
  const fp = BUILDINGS[type] && BUILDINGS[type].fp; if (fp) return { w: fp, h: fp };   // v3.8 계몽 시대 시설
  if (type === 'lordCastle') return { w: 4, h: 4 };
  if (type === 'farm' || type === 'bakery' || type === 'mine' || type === 'warehouse' || type === 'coop' || type === 'pigsty' || type === 'stable' || type === 'lumber' || type === 'powdermill' || type === 'printshop' || type === 'potatofarm' || type === 'sheepfarm' || type === 'weaver' || type === 'townhouse' || type === 'drillground' || type === 'foundry') return { w: 2, h: 2 };
  if (type === 'sawmill') return { w: 3, h: 3 };
  if (type === 'smithy' || type === 'market') return { w: 3, h: 3 };
  return { w: 1, h: 1 };
}
// 점유 지도와 건물 목록을 다시 만든다 (원본의 전체 순회 getBuildingAt를 O(1) 조회로 대체)
function markGridChanged() {
  buildingsList = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) occ[r][c] = null;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const b = grid[r][c];
      if (!b) continue;
      const entry = { building: b, c, r };
      buildingsList.push({ b, c, r });
      const s = buildingFootprint(b.type);
      for (let y = r; y < r + s.h && y < ROWS; y++) for (let x = c; x < c + s.w && x < COLS; x++) occ[y][x] = entry;
    }
  }
  gridVersion++;
  routeCache.clear();
  staffCacheKey = '';
}
function getBuildingAt(c, r) {
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
  return occ[r][c];
}
const prioOf = b => (b && Number.isFinite(b.prio)) ? b.prio : 1;

// ── 로그 · 알림 ────────────────────────────────────────
function fmtTime(sec) { sec = Math.max(0, Math.floor(sec)); return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`; }
function addLog(msg, type = '') {
  const box = document.getElementById('log-box');
  const div = document.createElement('div');
  if (type) div.className = type;
  div.innerHTML = `[W${state.wave} · ${fmtTime(state.time)}] ${msg}`;
  box.prepend(div);
  while (box.children.length > 80) box.lastChild.remove();
}
function toast(msg, type = '') {
  const box = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.innerHTML = msg;
  box.appendChild(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => { el.style.transition = 'opacity .4s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 450); }, 3600);
}
function notify(msg, type = '', showToast = false) {
  addLog(msg, type === 'warn' ? 'log-warn' : type === 'good' ? 'log-good' : '');
  if (showToast) toast(msg, type);
}
function addFloatingText(c, r, text, color = '#ffd166') {
  { const p = iso(c + 0.5, r + 0.5); floatingTexts.push({ x: p.x, y: p.y - 30, text, color, life: 1.4 }); }
}

// ── 건설 · 철거 · 이동 ─────────────────────────────────
// 벌목장: 숲(잠긴 땅)에서 2칸 이내
const LUMBER_REACH = 2;
function nearForest(c, r, type) {
  const s = buildingFootprint(type);
  for (let y = r - LUMBER_REACH; y < r + s.h + LUMBER_REACH; y++) for (let x = c - LUMBER_REACH; x < c + s.w + LUMBER_REACH; x++)
    if (!isUnlockedTile(x, y)) return true;
  return false;
}
function footprintValid(c, r, type, ignoreBuilding = null) {
  const s = buildingFootprint(type);
  if (type === 'lumber' && !nearForest(c, r, type)) return false;
  if (type === 'port' && !nearSea(c, r, type)) return false;   // v3.10 항구는 바닷가에만
  if (type === 'watermill') return watermillValid(c, r, ignoreBuilding);   // v3.11 물레방아: 강가 (한 줄은 강 위)
  if (type === 'monastery' && monasteryTaken(c, r, ignoreBuilding)) return false;   // v3.11 수도원: 영지마다 1곳
  for (let y = r; y < r + s.h; y++) for (let x = c; x < c + s.w; x++) {
    if (!isUnlockedTile(x, y)) return false;
    const o = getBuildingAt(x, y);
    if (o && o.building !== ignoreBuilding) return false;
  }
  return true;
}
function buildBlockReason(type) {
  const info = BUILDINGS[type];
  if (!info) return '';
  if (info.tech && !hasTech(info.tech)) return `🔒 ${TECH_BY_ID[info.tech].name} 연구 필요`;
  if (!buildingUnlocked(type)) return `🔒 ${tierOf(type).icon} ${tierOf(type).name} 단계 해금 필요 (${tierLockText(tierOf(type))})`;   // v3.13
  if (type === 'church' && !buildingsList.some(e => e.b.type === 'monastery')) return '수도원이 먼저 있어야 함 (성당은 수도원의 다음 단계)';   // v3.11
  if (type === 'house' && state.popCap >= getMaxPopCap()) return '인구 한도 최대치 — 고급 주택은 상한을 늘림';   // v3.10.2 고급 주택은 상한 자체를 늘리므로 막지 않음
  if (WORKER_BUILDING_TYPES.has(type) && unassignedWorkers() < 1) return '유휴 영지민 부족';
  if (state.gold < info.cost) return '금화 부족';
  if (info.wood && state.wood < info.wood) return `목재 부족 (필요 ${info.wood})`;
  if (info.plank && state.plank < info.plank) return `판자 부족 (필요 ${info.plank})`;
  if (info.cloth && state.cloth < info.cloth) return `직물 부족 (필요 ${info.cloth})`;
  if (info.stone && (state.stone || 0) < info.stone) return `돌 부족 (필요 ${info.stone})`;   // v3.11
  if (type === 'belt' && (ROAD_TIERS[roadTier].rock || 0) > (state.stone || 0)) return `돌 부족 (${ROAD_TIERS[roadTier].name} 칸마다 ${ROAD_TIERS[roadTier].rock})`;
  return '';
}
function placeBuilding(c, r, type, dir = 0, free = false, quiet = false) {
  if (BUILDINGS[type] && BUILDINGS[type].bridge) return placeBridge(c, r, BUILDINGS[type].bridge, quiet);   // v3.8 교량·가교 (강 위)
  if (!isUnlockedTile(c, r) && type !== 'watermill') return false;   // v3.11 물레방아는 왼쪽 위 칸이 강일 수 있음
  if (!footprintValid(c, r, type)) { if (!quiet && !free) placeHint(c, r, type); return false; }
  const info = BUILDINGS[type];
  if (!info) return false;
  if (!free) {
    const reason = buildBlockReason(type);
    if (reason) {
      if (!quiet) { notify(`${info.name} 건설 불가: ${reason}`, 'warn'); addFloatingText(c, r, reason, '#ff7777'); }
      return false;
    }
    state.gold -= info.cost;
    state.counters.consumed.gold += info.cost;
    if (info.wood) { state.wood -= info.wood; state.counters.consumed.wood += info.wood; }
    if (info.plank) { state.plank -= info.plank; state.counters.consumed.plank += info.plank; }
    if (info.cloth) { state.cloth -= info.cloth; state.counters.consumed.cloth += info.cloth; }
    if (info.stone) { state.stone -= info.stone; state.counters.consumed.stone += info.stone; }   // v3.11
    if (type === 'belt' && ROAD_TIERS[roadTier].rock) { state.stone -= ROAD_TIERS[roadTier].rock; state.counters.consumed.stone += ROAD_TIERS[roadTier].rock; }
  }
  if (!free && typeof playSfx === 'function') playSfx('click', type === 'belt' ? 0.55 : 1);
  grid[r][c] = { type, footprintW: buildingFootprint(type).w, footprintH: buildingFootprint(type).h, dir, progress: 0, buffer: 0, cycle: 0 };
  if (type === 'belt') grid[r][c].road = free ? 'dirt' : roadTier;
  markGridChanged();
  if (type === 'house' || type === 'townhouse') {
    recalcPopCap();
    if (!free && !quiet) notify(`주택 건설 완료! (인구 한도 ${state.popCap}/${getMaxPopCap()})`, 'good');
  }
  return true;
}
function removeBuilding(c, r, quiet = false) {
  if (!isUnlockedTile(c, r) && !(grid[r] && grid[r][c] && grid[r][c].bridge) && getBuildingAt(c, r)?.building.type !== 'watermill') return false;
  const found = getBuildingAt(c, r);
  if (!found) return false;
  const b = found.building;
  if (b.type === 'lordCastle') { if (!quiet) notify('영주성은 철거할 수 없습니다.', 'warn'); return false; }
  const refund = b.type === 'belt' ? Math.floor(ROAD_TIERS[roadOf(b)].cost * 0.5) : BUILDINGS[b.type] ? Math.floor(BUILDINGS[b.type].cost * 0.5) : 0;
  state.gold += refund;
  if (BUILDINGS[b.type]?.wood) state.wood += Math.floor(BUILDINGS[b.type].wood * 0.5);
  if (BUILDINGS[b.type]?.plank) state.plank += Math.floor(BUILDINGS[b.type].plank * 0.5);
  if (typeof playSfx === 'function') playSfx('click', 0.7);
  // 시설에 보관 중이던 스택·원료는 창고 재고로 회수 (손실 방지)
  const back = {};
  for (const k of GOODS) back[k] = +b[k + 'Stack'] || 0;
  if (PROCESSORS[b.type]) back[PROCESSORS[b.type].input] += (+b.buffer || 0);
  let recovered = 0;
  for (const k in back) { if (back[k] > 0) { state[k] += back[k]; recovered += back[k]; } }
  grid[found.r][found.c] = null;
  markGridChanged();
  if (state.selectedBuilding && state.selectedBuilding.c === found.c && state.selectedBuilding.r === found.r) selectBuilding(null);
  if (b.type === 'house' || b.type === 'townhouse') recalcPopCap();
  if (!quiet) {
    addFloatingText(found.c, found.r, `+${refund}💰`, '#ffd166');
    notify(`${BUILDINGS[b.type]?.name || b.type} 철거 (환급 💰${refund}${recovered ? `, 보관품 ${recovered}개 회수` : ''})`);
  }
  return true;
}
function moveSelectedBuilding(c, r) {
  const sel = state.selectedBuilding;
  const building = sel && grid[sel.r]?.[sel.c];
  if (!building) { selectBuilding(null); setTool(null); return; }
  if (building.type === 'lordCastle') { notify('영주성은 이동할 수 없습니다.', 'warn'); return; }
  if (!footprintValid(c, r, building.type, building)) { notify('이동할 위치가 잠겨 있거나 다른 건물이 차지하고 있습니다.', 'warn'); return; }
  grid[sel.r][sel.c] = null;
  grid[r][c] = building;
  markGridChanged();
  setTool(null);
  selectBuilding({ c, r });
  notify(`${BUILDINGS[building.type].name} 이동 완료!`, 'good');
}
function recalcPopCap() {   // v3.10.2: game13 에서 다시 정의 (고급 주택 상한 보너스) — 아래는 예전 규칙
  let houses = 0;
  for (const e of buildingsList) if (e.b.type === 'house') houses++; else if (e.b.type === 'townhouse') houses += (e.b.lvl || 0) >= 3 ? 4 : 2.5;   // 최고급 주택(★3) = 주택 4채   // 고급 주택 = 주택 2.5채
  const housingCap = Math.min(MAX_POP_CAP, 10 + Math.round(houses * 10));
  state.popCap = Math.min(getMaxPopCap(), housingCap + (Math.max(1, state.estates) - 1) * MAX_POP_CAP);
}

// ── 영지 초기 배치 (원본) ──────────────────────────────
// 시작 시설과 너무 멀지 않게: 기존 시설 묶음의 경계 상자에서 1~START_NEAR칸 떨어진 자리 중 무작위
const START_NEAR = 3;
function estateClusterBox(estateIndex) {
  const o = getEstateOrigin(estateIndex);
  let c0 = Infinity, r0 = Infinity, c1 = -Infinity, r1 = -Infinity;
  for (const e of buildingsList) {
    if (e.b.type === 'belt' || e.b.type === 'wall' || e.b.type === 'market') continue;   // 시장 위치는 기준에서 제외 (영주성이 시장 따라 멀어지지 않게)
    if (e.c < o.c || e.c >= o.c + FIELD_COLS || e.r < o.r || e.r >= o.r + FIELD_ROWS) continue;
    const s = buildingFootprint(e.b.type);
    c0 = Math.min(c0, e.c); r0 = Math.min(r0, e.r); c1 = Math.max(c1, e.c + s.w - 1); r1 = Math.max(r1, e.r + s.h - 1);
  }
  return c0 === Infinity ? null : { c0, r0, c1, r1 };
}
function findFreeSpot(estateIndex, type) {
  const o = getEstateOrigin(estateIndex);
  const s = buildingFootprint(type);
  const box = estateClusterBox(estateIndex);
  const all = [], near = [];
  for (let r = o.r; r <= o.r + FIELD_ROWS - s.h; r++) for (let c = o.c; c <= o.c + FIELD_COLS - s.w; c++) {
    if (!footprintValid(c, r, type)) continue;
    all.push({ c, r });
    if (box) {
      const gap = Math.max(box.c0 - (c + s.w - 1), c - box.c1, box.r0 - (r + s.h - 1), r - box.r1) - 1;
      if (gap >= 1 && gap <= START_NEAR) near.push({ c, r });
    }
  }
  const cand = near.length ? near : all;
  return cand.length ? cand[Math.floor(Math.random() * cand.length)] : null;
}
function createLordCastle(estateIndex) {
  if (buildingsList.some(e => e.b.type === 'lordCastle' && e.b.estateIndex === estateIndex)) return true;
  const spot = findFreeSpot(estateIndex, 'lordCastle');
  if (!spot) return false;
  grid[spot.r][spot.c] = { type: 'lordCastle', footprintW: 4, footprintH: 4, dir: 0, progress: 0, buffer: 0, cycle: 0, estateIndex };
  markGridChanged();
  return true;
}
function createEstateMarket(estateIndex) {
  if (buildingsList.some(e => e.b.type === 'market' && e.b.estateIndex === estateIndex)) return true;
  const spot = findFreeSpot(estateIndex, 'market');
  if (!spot) return false;
  const ok = placeBuilding(spot.c, spot.r, 'market', 0, true, true);
  if (ok) grid[spot.r][spot.c].estateIndex = estateIndex;
  return ok;
}
function setupInitialFactory(estateIndex = 0) {
  const o = getEstateOrigin(estateIndex);
  const P = (dc, dr, t) => placeBuilding(o.c + dc, o.r + dr, t, 0, true, true);
  P(2, 2, 'farm'); P(4, 2, 'belt'); P(5, 2, 'bakery');
  P(2, 6, 'mine'); P(4, 6, 'belt'); P(5, 6, 'smithy');
  P(2, 10, 'house'); P(3, 10, 'house');
  createEstateMarket(estateIndex);
  createLordCastle(estateIndex);
  recalcPopCap();
}

// ── 인력 배정 (우선순위 기반) ──────────────────────────
let staffCacheKey = '';
let staffCache = new Set();
let prioVersion = 0;
function availableWorkers() { return Math.max(0, state.pop - state.army); }
function workerDemand() {
  let n = 0;
  for (const e of buildingsList) if (WORKER_BUILDING_TYPES.has(e.b.type) && prioOf(e.b) >= 0) n++;
  return n;
}
function unassignedWorkers() { return Math.max(0, availableWorkers() - workerDemand()); }
function getStaffed() {
  const key = `${gridVersion}|${state.pop}|${state.army}|${prioVersion}`;
  if (key === staffCacheKey) return staffCache;
  const list = buildingsList.filter(e => WORKER_BUILDING_TYPES.has(e.b.type) && prioOf(e.b) >= 0);
  list.sort((a, b) => (prioOf(b.b) - prioOf(a.b)) || (STAFF_RANK[a.b.type] - STAFF_RANK[b.b.type]) || (a.r - b.r) || (a.c - b.c));
  let workers = availableWorkers();
  const set = new Set();
  for (const e of list) { if (workers <= 0) break; set.add(`${e.c},${e.r}`); workers--; }
  staffCacheKey = key; staffCache = set;
  return set;
}
function hasMarket() {
  const s = getStaffed();
  return buildingsList.some(e => e.b.type === 'market' && s.has(`${e.c},${e.r}`));
}
function changePriority(found, delta) {
  if (!found || !WORKER_BUILDING_TYPES.has(found.building.type)) return false;
  const b = found.building;
  const before = prioOf(b);
  const next = Math.max(-1, Math.min(2, before + delta));
  if (next === before) return false;
  if (before < 0 && next >= 0 && unassignedWorkers() < 1) {
    notify('유휴 영지민이 없어 재가동할 수 없습니다. 다른 시설을 중지하거나 인구를 늘리세요.', 'warn');
    addFloatingText(found.c, found.r, '유휴 인력 없음', '#ff7777');
    return false;
  }
  b.prio = next;
  prioVersion++;
  addFloatingText(found.c, found.r, `우선순위: ${PRIO_LABEL[next]}`, next < 0 ? '#ff9f8f' : '#9fe0ff');
  return true;
}

// ── 경로 탐색 (원본 BFS, 결과 캐시) ────────────────────
function findRoute(c, r, source, targetTypes) {
  const cacheKey = `${c},${r}>${[...targetTypes].join('/')}`;
  if (routeCache.has(cacheKey)) return routeCache.get(cacheKey);
  const size = buildingFootprint(source.type);
  const queue = [];
  const previous = new Map();
  const keyOf = (x, y) => y * COLS + x;
  for (let y = r - 1; y <= r + size.h; y++) for (let x = c - 1; x <= c + size.w; x++) {
    const edge = ((x === c - 1 || x === c + size.w) && y >= r && y < r + size.h) || ((y === r - 1 || y === r + size.h) && x >= c && x < c + size.w);
    if (!edge || x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
    if (isRoadCell(grid[y][x])) { const k = keyOf(x, y); if (!previous.has(k)) { previous.set(k, -1); queue.push({ x, y }); } }
  }
  let result = null;
  for (let qi = 0; qi < queue.length && !result; qi++) {
    const cur = queue[qi];
    for (const d of DIRS) {
      const x = cur.x + d.dx, y = cur.y + d.dy;
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      const o = occ[y][x];
      if (o && o.building !== source && targetTypes.has(o.building.type)) {
        const path = [{ c: x, r: y }];
        let k = keyOf(cur.x, cur.y);
        while (k !== -1) { path.unshift({ c: k % COLS, r: Math.floor(k / COLS) }); k = previous.get(k); }
        result = path; break;
      }
      if (!isRoadCell(grid[y][x])) continue;
      const k = keyOf(x, y);
      if (previous.has(k)) continue;
      previous.set(k, keyOf(cur.x, cur.y));
      queue.push({ x, y });
    }
  }
  routeCache.set(cacheKey, result);
  return result;
}
const SET_BAKERY = new Set(['bakery', 'stable', 'coop', 'pigsty', 'watermill', 'windmill']);   // 밀 → 빵집·마구간·양계장·돼지 농장(사료) · v3.11 방앗간
const SET_SMITHY = new Set(['smithy']);
const FEED_CAP = 6;
const FEED_LABEL = { 1: '▲ 높음', 0: '보통', '-1': '▼ 낮음' };
function feedPrioOf(b) { return b.feedPrio === 1 || b.feedPrio === -1 ? b.feedPrio : 0; }
function setFeedPrio(c, r, v) {
  const h = getBuildingAt(c, r); if (!h || !PROCESSORS[h.building.type]) return false;
  const b = h.building, nv = Math.max(-1, Math.min(1, v));
  if (feedPrioOf(b) === nv) return false;
  b.feedPrio = nv;
  addFloatingText(h.c, h.r, `원료 우선순위: ${FEED_LABEL[nv]}`, nv > 0 ? '#ffd98a' : nv < 0 ? '#c9b8a0' : '#9fe0ff');
  return true;
}   // 원료가 이만큼 쌓인 시설은 건너뛰고 다음으로 가까운 시설에 보냄
// 길로 닿는 모든 대상 시설과 그 경로 (가까운 순). 캐시는 길·건물이 바뀔 때 비워짐
function findAllRoutes(c, r, source, targetTypes) {
  const cacheKey = `${c},${r}>>${[...targetTypes].join('/')}`;
  if (routeCache.has(cacheKey)) return routeCache.get(cacheKey);
  const size = buildingFootprint(source.type), queue = [], previous = new Map(), keyOf = (x, y) => y * COLS + x;
  for (let y = r - 1; y <= r + size.h; y++) for (let x = c - 1; x <= c + size.w; x++) {
    const edge = ((x === c - 1 || x === c + size.w) && y >= r && y < r + size.h) || ((y === r - 1 || y === r + size.h) && x >= c && x < c + size.w);
    if (!edge || x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
    if (isRoadCell(grid[y][x])) { const k = keyOf(x, y); if (!previous.has(k)) { previous.set(k, -1); queue.push({ x, y }); } }
  }
  const out = [], seen = new Set();
  for (let qi = 0; qi < queue.length; qi++) {
    const cur = queue[qi];
    for (const d of DIRS) {
      const x = cur.x + d.dx, y = cur.y + d.dy;
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      const o = occ[y][x];
      if (o && o.building !== source && targetTypes.has(o.building.type) && !seen.has(o.building)) {
        seen.add(o.building);
        const path = [{ c: x, r: y }];
        let k = keyOf(cur.x, cur.y);
        while (k !== -1) { path.unshift({ c: k % COLS, r: Math.floor(k / COLS) }); k = previous.get(k); }
        out.push({ b: o.building, path });
      }
      if (!isRoadCell(grid[y][x])) continue;
      const k = keyOf(x, y);
      if (previous.has(k)) continue;
      previous.set(k, keyOf(cur.x, cur.y));
      queue.push({ x, y });
    }
  }
  routeCache.set(cacheKey, out);
  return out;
}
function rawRoute(b, c, r) {
  const all = findAllRoutes(c, r, b, b.type === 'farm' ? SET_BAKERY : SET_SMITHY);
  // 원료 우선순위(높음 1 · 보통 0 ·낮음 −1)가 높은 곳 먼저, 같으면 가까운 곳 먼저. 가득 찬(6개) 곳은 건너뜀
  const order = all.filter(t => prioOf(t.b) >= 0).sort((a, z) => feedPrioOf(z.b) - feedPrioOf(a.b));
  const want = order.find(t => (+t.b.buffer || 0) < FEED_CAP && !(t.b.type === 'bakery' && (+t.b.altBuf || 0) >= 2));   // v3.11 밀가루를 받는 빵집엔 밀을 덜 보냄
  if (want) return { route: want.path, toStorage: false };
  if (all.length && !hasTech('storage')) return { route: all[0].path, toStorage: false };
  const primary = all.length ? all[0].path : null;
  if (hasTech('storage')) {
    const s = findRoute(c, r, b, STORAGE_TYPES);
    if (s) return { route: s, toStorage: true };
  }
  return { route: primary, toStorage: false };
}
function storageRoute(b, c, r) { return findRoute(c, r, b, STORAGE_TYPES); }
function itemSpeed() { return (hasTech('cart') ? 88 : 55) * hangarMult(); }   // v3.8 격납고
const HORSECART = { dirt: 1.1, stone: 1.35, paved: 1.35 };
function horseCartMult(roadKind) { return hasTech('horsecart') ? (HORSECART[roadKind] || 1) : 1; }
function spawnRoutedItem(route, kind) {
  if (!route || !route.length) return false;
  const first = route[0];
  const px = first.c * TILE_SIZE + TILE_SIZE / 2, py = first.r * TILE_SIZE + TILE_SIZE / 2;
  for (const it of items) if (Math.abs(it.x - px) < 14 && Math.abs(it.y - py) < 14) return false;
  items.push({ x: px, y: py, kind, route: route.map(p => ({ ...p })), routeIndex: 0 });
  return true;
}
