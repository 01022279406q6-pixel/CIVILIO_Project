// ══ v3.11 봉건 시대 개편 ══════════════════════════════════════
// 고증 메모
//  · 채석장: 중세 성·성당·포장길은 돌 — 성벽 수리·돌길·석공술에 돌을 씀
//  · 방앗간: 영주가 방앗간을 독점하고 농민에게 사용료를 받음(방앗간 독점권, banalité).
//    물레방아는 강물로 돌리므로 영지 사이 강가에만 · 풍차는 12세기 말부터 유럽에 퍼짐 (어디든, 대신 느림)
//    밀을 빻아 밀가루로 구우면 같은 밀로 빵을 두 배 굽는다 (손절구 밀 2 → 빵 1 / 밀가루 1 → 빵 1)
//  · 수도원: 필사실·약초밭·구호 — 성당(교구)의 전 단계. 영지마다 1곳
//  · 장원 지대: 농민은 영주의 땅을 부치는 대가로 수확의 일부를 바침 — 웨이브마다 생산물 가치의 10%를 금화로
//  · 말 목사리(10~12세기): 말이 숨막히지 않고 무거운 수레·쟁기를 끌게 된 중세의 혁신 (연구 이름 변경)
//  주의: 이 파일은 맨 마지막에 이어 붙음 — 시작할 때 다른 파일이 부르는 상태는 var 로 둠

// ── 길 비용 글자 (금화 + 돌) ──
function roadCostText(t, from, diff) {
  const T = ROAD_TIERS[t], F = from ? ROAD_TIERS[from] : null;
  const g = T.cost - (diff && F ? F.cost : 0), k = (T.rock || 0) - (diff && F ? (F.rock || 0) : 0);
  return `💰${g}${k > 0 ? ` · 돌 ${k}` : ''}`;
}
{ const el = document.getElementById('ico-stone'); if (el) el.innerHTML = STONE_ICON; }

// ── 물레방아: 2×2 중 한 줄(세로 강이면 한 열, 가로 강이면 한 행)은 강 위, 나머지는 내 영지 땅 ──
function watermillTiles(c, r) { return [[c, r], [c + 1, r], [c, r + 1], [c + 1, r + 1]]; }
function watermillValid(c, r, ignore = null) {
  let river = 0, land = 0;
  for (const [x, y] of watermillTiles(c, r)) {
    const o = getBuildingAt(x, y);
    if (o && o.building !== ignore) return false;
    if (isUnlockedTile(x, y)) land++;
    else if (isRiverTile(x, y)) river++;
    else return false;   // 잠긴 땅·바다·판 밖
  }
  if (river !== 2 || land !== 2) return false;
  // 강 두 칸이 한 줄(같은 열 또는 같은 행)이어야 함 — 강이 만나는 모퉁이는 안 됨
  const rv = watermillTiles(c, r).filter(([x, y]) => isRiverTile(x, y));
  return rv[0][0] === rv[1][0] || rv[0][1] === rv[1][1];
}
// 강이 왼쪽 열이면 그림을 좌우로 뒤집음 (그림은 오른쪽에 물길)
function watermillFlip(c, r) { return isRiverTile(c, r) && isRiverTile(c, r + 1); }
function nearRiverHint(c, r) {
  for (let y = r - 2; y <= r + 3; y++) for (let x = c - 2; x <= c + 3; x++) if (isRiverTile(x, y)) return true;
  return false;
}

// ── 수도원: 영지마다 1곳 ──
function monasteryTaken(c, r, ignore = null) {
  const est = estateIndexAt(c, r); if (est < 0) return false;
  return buildingsList.some(e => e.b.type === 'monastery' && e.b !== ignore && estateIndexAt(e.c, e.r) === est);
}
function monasteryCount() { return staffedCount('monastery'); }
function monasteryMult() { return 1 + 0.05 * monasteryCount(); }
// 연구 속도: 인쇄소 · 도서관 · 수도원 (game8 의 researchMult 를 덮어씀)
function researchMult() { return (1 + 0.25 * Math.min(3, staffedCount('printshop'))) * libraryMult() * monasteryMult(); }

// 지을 수 없는 까닭 (클릭해서 실패할 때 알림)
function placeHint(c, r, type) {
  let why = '';
  if (type === 'watermill') why = nearRiverHint(c, r) ? '물레방아는 2×2 중 한 줄이 강 위, 한 줄이 내 영지 땅이어야 합니다' : '물레방아는 영지 사이 강가에만 지을 수 있습니다';
  else if (type === 'monastery' && monasteryTaken(c, r)) why = '수도원은 영지마다 1곳만 지을 수 있습니다';
  if (why) { notify(`${BUILDINGS[type].name} 건설 불가: ${why}`, 'warn'); addFloatingText(c, r, why.length > 22 ? why.slice(0, 22) + '…' : why, '#ff7777'); }
}

// ── 밀가루 운반: 밀가루가 모자란 빵집으로 먼저, 없으면 저장소 ──
const SET_BAKERY_ONLY = new Set(['bakery']);
function flourRoute(b, c, r) {
  const all = findAllRoutes(c, r, b, SET_BAKERY_ONLY).filter(t => prioOf(t.b) >= 0 && (+t.b.altBuf || 0) < FEED_CAP);
  all.sort((a, z) => feedPrioOf(z.b) - feedPrioOf(a.b));
  return all.length ? all[0].path : null;
}

// ── 장원 지대: 웨이브마다 그 사이 생산물 가치(시장가)의 10% ──
var RENT_RATE = 0.10;
function producedValue() { let v = 0; for (const k of GOODS) v += (+state.counters.produced[k] || 0) * (SELL_PRICE[k] || 0); return v; }
function collectRent() {
  if (state.gameOver) return 0;
  const now = producedValue(), base = Number.isFinite(state.rentSnap) ? state.rentSnap : now;
  state.rentSnap = now;
  const rent = Math.max(0, Math.floor((now - base) * RENT_RATE));
  state.lastRent = rent;
  if (rent > 0) { state.gold += rent; state.counters.produced.gold += rent; notify(`🌾 장원 지대 — 이번 웨이브 생산물 가치 ${Math.round(now - base).toLocaleString()}의 ${Math.round(RENT_RATE * 100)}% → 금화 +${rent}`, 'good'); }
  return rent;
}

// ── 건설 탭 검색 (/) ── 이름 일부 또는 초성 (ㅊㅅㅈ → 채석장) · Enter = 첫 결과 선택 · Esc / 빈칸 Backspace = 닫기
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
function choseong(s) { return [...s].map(ch => { const k = ch.charCodeAt(0) - 0xAC00; return k >= 0 && k < 11172 ? CHO[Math.floor(k / 588)] : ch; }).join(''); }
const SEARCH_ALIAS = { watermill: ' 방앗간 물방아', windmill: ' 방앗간', quarry: ' 돌 석재', monastery: ' 교회', bakery: ' 빵', smithy: ' 무구 무기', market: ' 교역 판매', house: ' 집', townhouse: ' 집', coop: ' 닭 달걀', pigsty: ' 돼지 고기', stable: ' 말', lumber: ' 나무 목재', farm: ' 밀', mine: ' 철 광석' };   // 다른 이름으로도 찾기
function buildMatches(q, key) {
  const b = BUILDINGS[key]; if (!b) return false;
  q = q.replace(/\s+/g, '').toLowerCase(); if (!q) return true;
  const nm = ((key === 'belt' ? '길 흙길 돌길 포장도로 도로' : b.name) + (SEARCH_ALIAS[key] || '')).replace(/\s+/g, '').toLowerCase();
  if (nm.includes(q) || choseong(nm).includes(q) || key.toLowerCase().includes(q)) return true;
  // 다른 언어로 볼 때는 화면에 보이는 번역 이름(과 별칭 낱말)으로도 찾음
  if (typeof I18N === 'undefined' || I18N.lang === 'ko') return false;
  const words = (key === 'belt' ? ['흙길', '돌길', '포장도로', '도로'] : [b.name]).concat((SEARCH_ALIAS[key] || '').trim().split(/\s+/).filter(Boolean));
  return words.some(w => tr(w).replace(/\s+/g, '').toLowerCase().includes(q));
}
function applyBuildSearch() {
  const inp = document.getElementById('build-search'); if (!inp) return;
  const on = inp.style.display !== 'none', q = on ? inp.value : '';
  let n = 0; const btns = document.querySelectorAll('#build-buttons .bbtn');
  btns.forEach(btn => { const hit = !q.trim() || (!btn.classList.contains('slot-empty') && buildMatches(q, btn.dataset.tool)); btn.classList.toggle('sfound', !hit); if (hit) n++; });
  const nEl = document.getElementById('bsearch-n'); if (nEl) nEl.textContent = on && q.trim() ? (n ? `${n}곳` : '없음') : '';
}
function openBuildSearch() {
  const inp = document.getElementById('build-search'), box = document.getElementById('bsearch'); if (!inp) return;
  if (typeof setTab === 'function') setTab('build');
  if (window.innerWidth < 900) setDrawer(true);   // 좁은 화면: 사이드 메뉴 열기
  inp.style.display = ''; box.classList.add('on'); inp.focus(); inp.select(); applyBuildSearch();
}
function closeBuildSearch() {
  const inp = document.getElementById('build-search'), box = document.getElementById('bsearch'); if (!inp) return;
  inp.value = ''; inp.style.display = 'none'; box.classList.remove('on'); inp.blur(); applyBuildSearch();
}
{
  const inp = document.getElementById('build-search');
  if (inp) {
    inp.addEventListener('input', applyBuildSearch);
    inp.addEventListener('keydown', e => {
      if (e.key === 'Escape' || (e.key === 'Backspace' && !inp.value)) { e.preventDefault(); e.stopPropagation(); closeBuildSearch(); return; }
      if (e.key === 'Enter') {
        e.preventDefault();
        const first = [...document.querySelectorAll('#build-buttons .bbtn')].find(b => !b.classList.contains('sfound') && !b.classList.contains('locked'));
        if (first) { selectTool(first.dataset.tool); closeBuildSearch(); }
      }
    });
  }
}
// 건설 메뉴를 다시 그려도 검색 결과 유지
{ const _init = initBuildMenu; initBuildMenu = function () { _init(); applyBuildSearch(); }; }
