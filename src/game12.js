// ══ 계몽 시대 ① (v3.8) — 시설 개축 · 성당 · 격납고 · 도서관 · 교량/가교 · 선박(자리만) ══════
// 고증 메모
//  · 18세기 영국: 붉은 벽돌 · 슬레이트 지붕 · 조지 양식 건물 (주택·창고·도서관)
//  · 성당: 교구가 마을 생활의 중심 — 위로와 구호로 민심을 다독임
//  · 격납고(마차 차고): 역마차·짐마차를 모아 두는 차고 — 운송망을 빠르게 굴림
//  · 도서관: 백과사전(디드로, 1751~)과 공공 장서 — 지식이 쌓이는 곳
//  · 석조 아치교 · 배다리(가교): 배를 줄로 엮고 판자를 깐 임시 다리 — 빨리 놓지만 출렁여서 느림
const CHURCH = { per: 2, max: 3 };      // 일하는 성당 1곳당 민심 +2 (내부 불만 -2) · 15초마다, 최대 3곳
const HANGAR = { per: 0.1, max: 3 };    // 일하는 격납고 1곳당 운송 속도 +10% (최대 3곳)
const LIBRARY = { per: 0.2, max: 3 };   // 일하는 도서관 1곳당 연구 속도 +20% (최대 3곳)

Object.assign(BUILDINGS, {
  church:  { name: '성당',   cost: 900,  plank: 60, color: '#8a8478', icon: '⛪', key: '⇧[', era: 'enlightenment', fp: 3,
    desc: `영지민 1 · 곳마다 15초에 민심 +${CHURCH.per} (최대 ${CHURCH.max}곳) · 교구 성당 — 위로와 구호 · 수도원이 1곳 이상 있어야 함 (v3.11)` },
  hangar:  { name: '격납고', cost: 700,  plank: 50, color: '#6b5a3a', icon: '🐎', key: '⇧]', era: 'enlightenment', fp: 2,
    desc: `영지민 1 · 곳마다 운송 속도 +${HANGAR.per * 100}% (최대 ${HANGAR.max}곳) · 역마차·짐마차 차고` },
  library: { name: '도서관', cost: 1200, plank: 40, color: '#b8a07a', icon: '📚', key: '⇧\\', era: 'enlightenment', fp: 3,
    desc: `영지민 1 · 곳마다 연구 속도 +${LIBRARY.per * 100}% (최대 ${LIBRARY.max}곳, 인쇄소와 합산) · 백과사전과 공공 장서` }
});
BUILD_ORDER.push('church', 'hangar', 'library');
for (const t of ['church', 'hangar', 'library']) WORKER_BUILDING_TYPES.add(t);
Object.assign(STAFF_RANK, { church: 3, hangar: 3, library: 3 });
function churchCount() { return Math.min(CHURCH.max, staffedCount('church')); }
function hangarMult() { return 1 + HANGAR.per * Math.min(HANGAR.max, staffedCount('hangar')); }
function libraryMult() { return 1 + LIBRARY.per * Math.min(LIBRARY.max, staffedCount('library')); }

// ── 계몽 시대 개축 (2차 업그레이드) ──
//  계몽 시대에 들어서면 모든 시설을 ★3 까지 개량할 수 있고, 새 그림이 있는 시설(밀·감자 농장 · 주택 · 창고)은 ★3 에서 벽돌 건물로 바뀜
function isEnlightenment() { return state.era === 'enlightenment'; }
function canUpgradeNow(b) { return !!b && !UPGRADE_SKIP.has(b.type) && (b.lvl || 0) < targetLvl() && (eraStage() === 'upgrade' || isEnlightenment()); }
function upgradeReady(b) { return canUpgradeNow(b) && !upgradeTechMissing(b); }   // v3.9 연구 조건까지
function remodelArt(type) { return ART['top_' + type + '_e'] ? 'top_' + type + '_e' : null; }
function upgradeLabel(b) {
  const L = (b.lvl || 0) + 1;
  return L >= 3 ? `🏛️ ★${L} 계몽 시대 개축${b.type === 'townhouse' ? ' → 최고급 주택' : remodelArt(b.type) ? ' (새 건물)' : ''}` : `⬆️ ★${L} 개량`;
}

// ── 선박 (자리만) — 바다로 떨어진 영지에서만 운용 (바다 영지는 아직 구상 중) ──
const SHIPS = {
  liner:   { name: '여객선', icon: '🛳️', art: 'ship_liner', sunk: 'ship_liner_sunk', desc: '이민·교역 — 바다 영지로 영지민과 물자를 실어 나름' },
  warship: { name: '함선',   icon: '⚓', art: 'ship_war', sunk: 'ship_war_sunk', desc: '해상 습격을 막는 증기 범선 전함' }
};
function seaEstates() { return []; }                          // 바다 영지 목록 (계몽 시대 확장 때 채움)
function canOperateShip(kind, estate) { return !!SHIPS[kind] && hasTech('longnav') && seaEstates().includes(estate); }   // v3.9 장거리 항해술 운용 필요

// ── 교량 · 가교 ──
//  영지 사이 강(1칸)에 놓는 다리. 양쪽 끝 칸이 길이어야 하고, 다 지으면 길처럼 이어져 물자가 건너감.
//  교량: 양쪽 끝이 포장도로일 때만 · 오래 걸림 · 완공 알림 / 가교: 흙길도 가능 · 빨리 놓음 · 건널 때 느림
const BRIDGES = {
  stone:   { name: '교량', icon: '🌉', tool: 'bridge_stone', tech: 'civil_eng',   cost: { gold: 1200, ore: 60 },  time: 120, speed: 1.0, needTier: 'paved', art: 'br_stone' },
  pontoon: { name: '가교', icon: '🛶', tool: 'bridge_pontoon', cost: { gold: 200, wood: 30 }, time: 15,  speed: 0.5, needTier: null,    art: 'br_pontoon' }
};
Object.assign(BUILDINGS, {
  bridge_stone:   { name: '교량', cost: 1200, color: '#8a8478', icon: '🌉', key: '⇧;', bridge: 'stone', noSnap: true,
    desc: `강 위 · 양쪽 끝이 포장도로일 때만 · 💰1200 · 철광석 60 · ${BRIDGES.stone.time}초 공사 (완공 알림) · 건너는 속도 그대로` },
  bridge_pontoon: { name: '가교', cost: 200, color: '#7a5a34', icon: '🛶', key: "⇧'", bridge: 'pontoon', noSnap: true,
    desc: `강 위 · 흙길도 가능 · 💰200 · 목재 30 · ${BRIDGES.pontoon.time}초 공사 · 건널 때 속도 -50%` }
});
BUILD_ORDER.push('bridge_pontoon', 'bridge_stone');   // 맨 뒤 (숫자 단축키 1~8 은 BUILD_ORDER 순서라 앞에 끼우면 안 됨)
function isRoadCell(cell) { return !!cell && cell.type === 'belt' && !(cell.buildLeft > 0); }
function bridgeAxis(c, r) {   // 'v': 세로로 흐르는 강(다리는 가로) · 'h': 가로 강(다리는 세로) · null: 강 아님/교차점
  if (!isRiverTile(c, r)) return null;
  const f = riverFlow(c, r); if (!f || (f.du && f.dv)) return null;
  return f.dv ? 'v' : 'h';
}
function bridgeEnds(c, r) { const ax = bridgeAxis(c, r); return !ax ? null : ax === 'v' ? [[c - 1, r], [c + 1, r]] : [[c, r - 1], [c, r + 1]]; }
function bridgeBlockReason(kind, c, r) {
  const B = BRIDGES[kind];
  if (B.tech && !hasTech(B.tech)) return `🔒 ${TECH_BY_ID[B.tech].name} 연구 필요`;
  if (!isRiverTile(c, r)) return '강 위에만';
  const ends = bridgeEnds(c, r); if (!ends) return '강이 만나는 곳엔 못 놓음';
  if (grid[r][c]) return '이미 다리가 있음';
  if (ends.some(([x, y]) => !isUnlockedTile(x, y))) return '양쪽이 모두 내 영지여야 함';
  const cells = ends.map(([x, y]) => grid[y][x]);
  if (cells.some(b => !b || b.type !== 'belt' || b.bridge)) return '양쪽 끝에 길이 있어야 함';
  if (B.needTier && cells.some(b => roadOf(b) !== B.needTier)) return `양쪽 끝이 ${ROAD_TIERS[B.needTier].name}여야 함`;
  if (!canAfford(B.cost)) return `자원 부족 (${costText(B.cost)})`;
  return '';
}
function placeBridge(c, r, kind, quiet = false) {
  const B = BRIDGES[kind], why = bridgeBlockReason(kind, c, r);
  if (why) { if (!quiet) { addFloatingText(c, r, why, '#ff7777'); toast(`${B.icon} ${B.name} 건설 불가: ${why}`, 'warn'); } return false; }
  for (const [k, v] of Object.entries(B.cost)) { state[k] -= v; state.counters.consumed[k] += v; }
  grid[r][c] = { type: 'belt', road: kind === 'stone' ? 'paved' : 'dirt', bridge: kind, axis: bridgeAxis(c, r), buildLeft: B.time, footprintW: 1, footprintH: 1, dir: 0, progress: 0, buffer: 0, cycle: 0 };
  markGridChanged(); playSfx('build', 0.8);
  if (!quiet) notify(`${B.icon} ${B.name} 공사 시작 — ${B.time}초 뒤 완공`, 'good');
  return true;
}
function bridgeTick(dt) {
  for (const e of buildingsList) {
    const b = e.b; if (!b.bridge || !(b.buildLeft > 0)) continue;
    b.buildLeft = Math.max(0, b.buildLeft - dt);
    if (b.buildLeft === 0) {
      const B = BRIDGES[b.bridge]; markGridChanged();
      notify(`${B.icon} <b>${B.name} 완공!</b> ${ESTATE_NAMES[estateIndexAt(e.c - 1, e.r)] || ''} 쪽 길과 이어져 물자가 강을 건넙니다.`, 'good', true);
      toast(`${B.icon} ${B.name}가 완공되었습니다!`, 'good'); playSfx('build', 1);
    }
  }
}
function bridgeSpeed(b) { return b && b.bridge ? BRIDGES[b.bridge].speed : 1; }
function drawBridges(visible) {
  for (const e of buildingsList) {
    const b = e.b; if (!b.bridge || !visible(e.c, e.r)) continue;
    const B = BRIDGES[b.bridge], img = sprites[B.art], ctr = iso(e.c + 0.5, e.r + 0.5);
    ctx.save(); ctx.translate(ctr.x, ctr.y); if (b.axis === 'h') ctx.rotate(Math.PI / 2);
    if (b.buildLeft > 0) ctx.globalAlpha = 0.35 + 0.4 * (1 - b.buildLeft / B.time);
    if (img) { const w = TILE_P * 2, h = w * img.height / img.width; ctx.imageSmoothingEnabled = true; ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.imageSmoothingEnabled = false; }
    else { ctx.fillStyle = B === BRIDGES.stone ? '#8a8478' : '#7a5a34'; ctx.fillRect(-TILE_P, -TILE_P * 0.4, TILE_P * 2, TILE_P * 0.8); }
    ctx.restore();
    if (b.buildLeft > 0) {   // 공사 중: 진행 막대 + 남은 시간
      const t = 1 - b.buildLeft / B.time, x = ctr.x - TILE_P * 0.6, y = ctr.y + TILE_P * 0.5;
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(x, y, TILE_P * 1.2, 6); ctx.fillStyle = '#ffd166'; ctx.fillRect(x + 1, y + 1, (TILE_P * 1.2 - 2) * t, 4);
      ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(`🚧 ${Math.ceil(b.buildLeft)}초`, ctr.x, y - 3); ctx.textAlign = 'left';
    }
  }
}
function drawBridgeGhost(tool, c, r) {
  const kind = BUILDINGS[tool].bridge, why = bridgeBlockReason(kind, c, r), ctr = iso(c + 0.5, r + 0.5), img = sprites[BRIDGES[kind].art];
  if (img && bridgeAxis(c, r)) {
    ctx.save(); ctx.translate(ctr.x, ctr.y); if (bridgeAxis(c, r) === 'h') ctx.rotate(Math.PI / 2); ctx.globalAlpha = 0.6;
    const w = TILE_P * 2, h = w * img.height / img.width; ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore();
  }
  outlineDiamond(c, r, { w: 1, h: 1 }, why ? 'rgba(255,60,50,.25)' : 'rgba(120,220,140,.25)', why ? '#ff5d4d' : '#7be08a', 2.5);
  if (why) { const p = iso(c + 0.5, r); drawBadgeW(p.x, p.y - 40, why, '#ff6b5e'); }   // v3.10.1: game4 의 지역 함수 badgeAt 을 부르다 그리기가 멈추던 버그
}

// ══ v3.9 — 계몽 시대로 가는 연구 · 계몽 시대 연구 · 개축 연구 조건 · 최고급 주택 ══════
//  초기 근대의 시대 연구(계몽 시대 진입) = 장거리 항해술 운용 · 증기 기관 보급 · 종교 관용 (v3.10 고증: 전기·종교 개혁은 시기가 맞지 않아 바꿈)
//  예전 시대 연구(은행과 신용 · 매뉴팩처 · 과학 혁명)는 그 앞 단계 연구가 됨
Object.assign(TECH_BY_ID.banking, { era: undefined, minEra: 'early_modern', req: ['fiscal'], cost: { gold: 5000, plank: 120 }, time: 90,
  gives: '장거리 항해술 운용의 바탕 — 원양 항해에 돈을 대는 신용', automates: '금화 보관 → 신용과 투자' });
Object.assign(TECH_BY_ID.manufactory, { era: undefined, minEra: 'early_modern', req: ['putting_out'], cost: { gold: 5000, gear: 150, wood: 400 }, time: 90,
  gives: '증기 기관 보급의 바탕 — 한 지붕 아래 분업하는 공장', automates: '공방 → 분업 공장' });
Object.assign(TECH_BY_ID.science, { era: undefined, minEra: 'early_modern', req: ['press'], cost: { gold: 5000, bread: 300 }, time: 90,
  gives: '증기 기관 보급·종교 관용의 바탕 — 관찰과 실험', automates: '경험 → 관찰과 실험' });
TECHS.push(
  { id: 'longnav', era: 'early_modern', icon: '🛳️', name: '장거리 항해술 운용', cost: { gold: 9000, plank: 300, cloth: 60 }, time: 120, req: ['banking', 'mercantile'],
    gives: '시대 전환 준비 ① — <b>항구 · 선박(여객선·함선) 건조</b> (계몽 시대 신대륙 개척)', automates: '연안 항해 → 대양을 건너는 정기 항로' },
  { id: 'electricity', era: 'early_modern', icon: '♨️', name: '증기 기관 보급', cost: { gold: 8500, ore: 400, gear: 200 }, time: 120, req: ['manufactory', 'science'],
    gives: '시대 전환 준비 ② — 공업 시설 ★3 개축의 바탕', automates: '말·물레방아 → 뉴커먼 증기 기관 (1712 탄광 배수 펌프)' },
  { id: 'reformation', era: 'early_modern', icon: '🕊️', name: '종교 관용', cost: { gold: 8000, plank: 150, bread: 300 }, time: 120, req: ['science'],
    gives: '시대 전환 준비 ③ — 계몽 시대 <b>성당</b> 건설 (민심 안정)', automates: '종교 전쟁 → 베스트팔렌 조약(1648)·관용법(1689)으로 교파 공존' },
  // 계몽 시대 기술 (계몽 시대에 들어서면 연구 가능)
  { id: 'civil_eng', minEra: 'enlightenment', icon: '🌉', name: '토목 공학', cost: { gold: 6000, ore: 300, plank: 150 }, time: 90,
    gives: '<b>교량</b> 건설 · 시장·창고·주택류 ★3 개축', automates: '나무 다리 → 측량한 석조 아치교' },
  { id: 'agri_rev', minEra: 'enlightenment', icon: '🌾', name: '농업 혁명', cost: { gold: 5000, wheat: 300, potato: 150 }, time: 90,
    gives: '농장·축산 시설 ★3 개축 (밀·감자 농장은 벽돌 농가로)', automates: '삼포식 → 노퍽 4포식 윤작' },
  { id: 'encyclopedia', minEra: 'enlightenment', icon: '📚', name: '백과전서', cost: { gold: 5500, plank: 120, bread: 200 }, time: 90, req: ['civil_eng'],
    gives: '<b>도서관</b> 건설 — 연구 속도 +20%/곳', automates: '흩어진 지식 → 한데 엮은 백과사전 (1751 디드로)' },
  { id: 'coaching', minEra: 'enlightenment', icon: '🐎', name: '역마차 운송', cost: { gold: 4500, horse: 30, plank: 100 }, time: 75, req: ['civil_eng'],
    gives: '<b>격납고</b> 건설 — 운송 속도 +10%/곳', automates: '짐을 지고 걷기 → 정기 역마차 노선' }
);
for (const t of TECHS) TECH_BY_ID[t.id] = t;
BUILDINGS.church.tech = 'reformation'; BUILDINGS.library.tech = 'encyclopedia'; BUILDINGS.hangar.tech = 'coaching';
Object.assign(BUILDINGS.bridge_stone, { tech: 'civil_eng', era: 'enlightenment' });
const TECH_EN = { storage: 'Storage', cart: 'Cart', horsecart: 'Horse Collar', roads: 'Road Network', writing: 'Writing & Ledgers', labor: 'Guilds', masonry: 'Masonry',
  conscription: 'Feudal Levy', gunpowder: 'Gunpowder', printing: 'Printing', navigation: 'Navigation', banking: 'Banking & Credit', manufactory: 'Manufactory', science: 'Scientific Revolution',
  windsaw: 'Wind Sawmill', powder_works: 'Powder Works', pike_shot: 'Pike & Shot', press: 'Printing House', bastion: 'Bastion Fort', fiscal: 'Fiscal State', potato: 'New World Crops',
  putting_out: 'Putting-out System', mercantile: 'Mercantilism', drill: 'Dutch Drill', artillery: 'Cannon Founding', longnav: 'Ocean Navigation', electricity: 'Steam Engine',
  reformation: 'Religious Toleration', civil_eng: 'Civil Engineering', agri_rev: 'Agricultural Revolution', encyclopedia: 'Encyclopédie', coaching: 'Stagecoach' };

// 선박: 장거리 항해술 운용을 마쳐야 운용·건조 가능 (그리고 바다 영지에서만)
function canBuildShip() { return hasTech('longnav'); }

// ── 개축에 필요한 연구 (일부 시설) — 앞 단계 연구를 마치지 않으면 다음 시대 개축 불가 ──
const UP_GROUP = {
  food: ['farm', 'bakery', 'coop', 'pigsty', 'stable', 'potatofarm', 'sheepfarm'],
  industry: ['mine', 'smithy', 'lumber', 'sawmill', 'powdermill', 'weaver', 'foundry'],
  town: ['market', 'warehouse', 'house', 'townhouse', 'printshop']
};
const UP_TECH = { 2: { food: 'potato', industry: 'windsaw', town: 'press' }, 3: { food: 'agri_rev', industry: 'electricity', town: 'civil_eng' } };
function upgradeTechReq(b) {
  const L = (b.lvl || 0) + 1, row = UP_TECH[L]; if (!row) return null;
  for (const [g, types] of Object.entries(UP_GROUP)) if (types.includes(b.type)) return row[g] || null;
  return null;
}
function upgradeTechMissing(b) { const t = upgradeTechReq(b); return t && !hasTech(t) ? TECH_BY_ID[t] : null; }

// ── 최고급 주택: 고급 주택을 계몽 시대에 ★3 개축하면 이름·그림이 바뀌고 인구 한도가 늘어남 ──
function isGrandHouse(b) { return b && b.type === 'townhouse' && (b.lvl || 0) >= 3; }
function bName(b) { return isGrandHouse(b) ? '최고급 주택' : b.type === 'lordCastle' ? '영주성' : (BUILDINGS[b.type] || { name: b.type }).name; }

// ══ 기술 발전도 — 시대별 스킬 트리 (v3.9) ══════════════════════════
//  시대 탭마다 선행 관계를 위→아래로 잇는 나무 모양. 완료 녹색 · 연구 가능 금색 · 자원 부족 주황 · 선행 미충족 회색
let techTab = null;   // techSig 는 game6
const TECH_TABS = [
  { id: 'feudal', icon: '🏰', name: '봉건 시대', has: t => (!t.era && !t.minEra) || t.era === 'feudal' },
  { id: 'early_modern', icon: '⚓', name: '초기 근대', has: t => t.minEra === 'early_modern' || t.era === 'early_modern' },
  { id: 'enlightenment', icon: '🔭', name: '계몽 시대', has: t => t.minEra === 'enlightenment' || t.era === 'enlightenment' }
];
function setTechTab(id) { techTab = id; techSig = ''; renderTechTree(); }
function techLayout(list) {   // 깊이(선행 사슬 길이)로 줄을 나누고, 부모 평균 위치로 줄 안 순서를 정함
  const inTab = new Set(list.map(t => t.id)), depth = {};
  const d = t => depth[t.id] ?? (depth[t.id] = Math.max(0, ...(t.req || []).filter(r => inTab.has(r)).map(r => d(TECH_BY_ID[r]) + 1)));
  list.forEach(d);
  const normalMax = Math.max(0, ...list.filter(t => !t.era).map(t => depth[t.id]));
  for (const t of list) if (t.era) depth[t.id] = Math.max(depth[t.id], list.some(x => !x.era) ? normalMax + 1 : 0);   // 시대 연구는 맨 아래 줄
  const rows = [], pos = {};
  for (const t of list) (rows[depth[t.id]] = rows[depth[t.id]] || []).push(t);
  rows.forEach((row, ri) => {
    if (ri) row.sort((a, b) => avg(a) - avg(b));
    row.forEach((t, i) => { pos[t.id] = { row: ri, col: i, n: row.length }; });
  });
  function avg(t) { const ps = (t.req || []).filter(r => pos[r]).map(r => pos[r].col - (pos[r].n - 1) / 2); return ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : 99; }
  return { rows, pos };
}
function techNodeState(t, tab) {
  const st = techState(t);
  if (st === 'done' || st === 'active') return st;
  if (eraIndex() < eraIndex(tab)) return 'future';
  if (st === 'hidden') return t.era ? 'estates' : 'future';
  if (st === 'locked') return 'locked';
  return canAfford(t.cost) ? 'available' : 'poor';
}
function techCostHTML(t) {
  return Object.entries(t.cost).map(([k, v]) => { const have = Math.floor(state[k] || 0), ok = have >= v; return `<span class="${ok ? 'ok' : 'no'}">${RES_ICON(k)} ${Math.min(have, v)}/${v}</span>`; }).join(' · ');
}
function RES_ICON(k) { return (RES[k] && RES[k].icon) || k; }
function renderTechTree() {
  const el = document.getElementById('modal-tech'); if (!el) return;
  if (!techTab) techTab = state.era;
  const tab = TECH_TABS.find(x => x.id === techTab) || TECH_TABS[0], list = TECHS.filter(tab.has);
  const { rows, pos } = techLayout(list);
  const W = 214, H = 192, GX = 22, GY = 46, maxN = Math.max(1, ...rows.map(r => r.length)), totalW = maxN * W + (maxN - 1) * GX;
  const xy = id => { const p = pos[id], rowW = p.n * W + (p.n - 1) * GX; return { x: (totalW - rowW) / 2 + p.col * (W + GX), y: p.row * (H + GY) }; };
  const totalH = rows.length * H + (rows.length - 1) * GY;
  // 연결선: 부모 아래 가운데 → 중간 높이 → 자식 위 가운데 (꺾은 선)
  let lines = '';
  for (const t of list) for (const r of (t.req || [])) {
    if (!pos[r]) continue;
    const a = xy(r), b = xy(t.id), x1 = a.x + W / 2, y1 = a.y + H, x2 = b.x + W / 2, y2 = b.y, my = y2 - GY / 2;
    const on = hasTech(r);
    lines += `<path d="M${x1},${y1} V${my} H${x2} V${y2 - 6}" class="${on ? 'on' : ''}"/><path d="M${x2 - 5},${y2 - 7} L${x2},${y2} L${x2 + 5},${y2 - 7}" class="arr ${on ? 'on' : ''}"/>`;
  }
  const doneN = list.filter(t => hasTech(t.id)).length;
  const nodes = list.map(t => {
    const st = techNodeState(t, tab.id), p = xy(t.id);
    const req = (t.req || []).map(r => TECH_BY_ID[r]);
    const reqTxt = req.length ? req.map(r => `<span class="${hasTech(r.id) ? 'ok' : 'no'}">${r.name}</span>`).join(' + ') : '없음';
    let btn;
    if (st === 'done') btn = `<div class="tbtn done">✔ 연구 완료</div>`;
    else if (st === 'active') btn = `<div class="pbar"><i id="tech-prog" style="width:0%"></i></div><button class="tbtn grey" onclick="cancelResearch()">연구 취소 (환급)</button>`;
    else if (st === 'future') btn = `<div class="tbtn off">🔒 ${tab.name} 진입 후</div>`;
    else if (st === 'estates') btn = `<div class="tbtn off">👑 영지 ${state.estates}/${MAX_ESTATES} 차지 후</div>`;
    else if (st === 'locked') btn = `<div class="tbtn off">선행 미충족</div>`;
    else if (st === 'poor') btn = `<div class="tbtn off">자원 부족</div>`;
    else btn = `<button class="tbtn go" ${state.research ? 'disabled title="이미 연구 중"' : ''} onclick="startResearch('${t.id}')">연구 시작 · ${t.time}초</button>`;
    return `<div class="tnode ${st}${t.era ? ' era' : ''}" style="left:${p.x}px;top:${p.y}px;width:${W}px;height:${H}px">
      <h5>${t.icon} ${t.name}${t.era ? ' <i>👑</i>' : ''}</h5><div class="en">${TECH_EN[t.id] || ''}</div>
      <div class="gv">${t.gives}</div><div class="rq">선행: ${reqTxt}</div><div class="cs">${techCostHTML(t)}</div>${btn}</div>`;
  }).join('');
  const nxt = ERAS[eraIndex(tab.id) + 1];
  el.innerHTML = `<h2>🔬 기술 발전도 ${xBtn}</h2>
    <div class="ttabs">${TECH_TABS.map(x => `<button class="${x.id === tab.id ? 'on' : ''}" onclick="setTechTab('${x.id}')">${x.icon} ${x.name} <small>${TECHS.filter(x.has).filter(t => hasTech(t.id)).length}/${TECHS.filter(x.has).length}</small></button>`).join('')}</div>
    <div class="tlegend">완료: <b class="c-done">녹색</b> · 연구 가능: <b class="c-av">금색</b> · 자원 부족: <b class="c-poor">주황색</b> · 선행 미충족: <b class="c-lock">회색</b>${nxt ? ` · 👑 = 시대 연구 (모두 마치면 ${nxt.icon} ${nxt.name}로 가는 시대 과제)` : ''} · 연구 완료 ${doneN}/${list.length}${state.research ? ` · 🔬 연구 중: <b>${TECH_BY_ID[state.research.id].name}</b>` : ''}</div>
    <div class="ttree-wrap"><div class="ttree" style="width:${totalW}px;height:${totalH}px"><svg width="${totalW}" height="${totalH}">${lines}</svg>${nodes}</div></div>`;
  techSig = TECHS.map(t => techState(t) + canAfford(t.cost)).join() + !!state.research + techTab;
  refreshTechProgress();
}
