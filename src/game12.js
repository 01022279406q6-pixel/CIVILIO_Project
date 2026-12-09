// ══ 계몽 시대 ① (v3.8) — 시설 개축 · 성당 · 격납고 · 도서관 · 교량/가교 · 선박(자리만) ══════
// 고증 메모
//  · 18세기 영국: 붉은 벽돌 · 슬레이트 지붕 · 조지 양식 건물 (주택·창고·도서관)
//  · 성당: 교구가 마을 생활의 중심 — 위로와 구호로 민심을 다독임
//  · 격납고(마차 차고): 역마차·짐마차를 모아 두는 차고 — 운송망을 빠르게 굴림
//  · 도서관: 백과사전(디드로, 1751~)과 공공 장서 — 지식이 쌓이는 곳
//  · 석조 아치교 · 배다리(가교): 배를 줄로 엮고 판자를 깐 임시 다리 — 빨리 놓지만 출렁여서 느림
const CHURCH = { per: 2, max: 3 };      // 일하는 성당 1곳당 민심 -2 (15초마다, 최대 3곳)
const HANGAR = { per: 0.1, max: 3 };    // 일하는 격납고 1곳당 운송 속도 +10% (최대 3곳)
const LIBRARY = { per: 0.2, max: 3 };   // 일하는 도서관 1곳당 연구 속도 +20% (최대 3곳)

Object.assign(BUILDINGS, {
  church:  { name: '성당',   cost: 900,  plank: 60, color: '#8a8478', icon: '⛪', key: '⇧[', era: 'enlightenment', fp: 3,
    desc: `영지민 1 · 곳마다 15초에 민심 -${CHURCH.per} (최대 ${CHURCH.max}곳) · 교구 성당 — 위로와 구호` },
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
function remodelArt(type) { return ART['top_' + type + '_e'] ? 'top_' + type + '_e' : null; }
function upgradeLabel(b) {
  const L = (b.lvl || 0) + 1;
  return L >= 3 ? `🏛️ ★${L} 계몽 시대 개축${remodelArt(b.type) ? ' (새 건물)' : ''}` : `⬆️ ★${L} 개량`;
}

// ── 선박 (자리만) — 바다로 떨어진 영지에서만 운용 (바다 영지는 아직 구상 중) ──
const SHIPS = {
  liner:   { name: '여객선', icon: '🛳️', art: 'ship_liner', sunk: 'ship_liner_sunk', desc: '이민·교역 — 바다 영지로 영지민과 물자를 실어 나름' },
  warship: { name: '함선',   icon: '⚓', art: 'ship_war', sunk: 'ship_war_sunk', desc: '해상 습격을 막는 증기 범선 전함' }
};
function seaEstates() { return []; }                          // 바다 영지 목록 (계몽 시대 확장 때 채움)
function canOperateShip(kind, estate) { return !!SHIPS[kind] && seaEstates().includes(estate); }

// ── 교량 · 가교 ──
//  영지 사이 강(1칸)에 놓는 다리. 양쪽 끝 칸이 길이어야 하고, 다 지으면 길처럼 이어져 물자가 건너감.
//  교량: 양쪽 끝이 포장도로일 때만 · 오래 걸림 · 완공 알림 / 가교: 흙길도 가능 · 빨리 놓음 · 건널 때 느림
const BRIDGES = {
  stone:   { name: '교량', icon: '🌉', tool: 'bridge_stone',   cost: { gold: 1200, ore: 60 },  time: 120, speed: 1.0, needTier: 'paved', art: 'br_stone' },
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
  if (why) badgeAt(c, r, 1, why, '#ff6b5e');
}
