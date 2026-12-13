
// ── 자동 도로 (도로망 기술) ────────────────────────────
let autoRoadSource = null;
let autoRoadPlanKey = '', autoRoadPlan = null;
function planAutoRoad(src, dst) {
  const key = `${gridVersion}|${src.c},${src.r}|${dst.c},${dst.r}`;
  if (key === autoRoadPlanKey) return autoRoadPlan;
  const sb = grid[src.r]?.[src.c];
  if (!sb) return null;
  const ss = buildingFootprint(sb.type);
  const passable = (x, y) => isUnlockedTile(x, y) && (!occ[y][x] || occ[y][x].building.type === 'belt');
  const dist = new Map(), prev = new Map(), dq = [];
  const K = (x, y) => y * COLS + x;
  for (let y = src.r - 1; y <= src.r + ss.h; y++) for (let x = src.c - 1; x <= src.c + ss.w; x++) {
    const edge = ((x === src.c - 1 || x === src.c + ss.w) && y >= src.r && y < src.r + ss.h) || ((y === src.r - 1 || y === src.r + ss.h) && x >= src.c && x < src.c + ss.w);
    if (!edge || !passable(x, y)) continue;
    const w = occ[y][x] ? 0 : 1;
    if (!dist.has(K(x, y)) || dist.get(K(x, y)) > w) { dist.set(K(x, y), w); prev.set(K(x, y), -1); w ? dq.push([x, y]) : dq.unshift([x, y]); }
  }
  let goal = null;
  const done = new Set();
  while (dq.length) {
    const [x, y] = dq.shift();
    const k = K(x, y);
    if (done.has(k)) continue;
    done.add(k);
    if (DIRS.some(d => { const o = getBuildingAt(x + d.dx, y + d.dy); return o && o.building === dst.building; })) { goal = k; break; }
    for (const d of DIRS) {
      const nx = x + d.dx, ny = y + d.dy;
      if (!passable(nx, ny)) continue;
      const nk = K(nx, ny), nd = dist.get(k) + (occ[ny][nx] ? 0 : 1);
      if (!dist.has(nk) || nd < dist.get(nk)) { dist.set(nk, nd); prev.set(nk, k); occ[ny][nx] ? dq.unshift([nx, ny]) : dq.push([nx, ny]); }
    }
  }
  let plan = null;
  if (goal !== null) {
    const newTiles = [];
    for (let k = goal; k !== -1; k = prev.get(k)) { const x = k % COLS, y = Math.floor(k / COLS); if (!occ[y][x]) newTiles.push({ c: x, r: y }); }
    plan = { newTiles };
  }
  autoRoadPlanKey = key; autoRoadPlan = plan;
  return plan;
}
function handleAutoRoadClick(c, r) {
  const h = getBuildingAt(c, r);
  if (!h || h.building.type === 'belt') { toast('시설을 클릭하세요. (길은 출발/도착점이 될 수 없습니다)'); return; }
  if (!autoRoadSource) { autoRoadSource = { c: h.c, r: h.r }; toast(`출발: ${BUILDINGS[h.building.type]?.name || '영주성'} → 도착 시설을 클릭하세요`); refreshModeHud(); return; }
  const sb = grid[autoRoadSource.r]?.[autoRoadSource.c];
  if (!sb || h.building === sb) { autoRoadSource = { c: h.c, r: h.r }; return; }
  const plan = planAutoRoad(autoRoadSource, h);
  if (!plan) { notify('두 시설을 잇는 빈 경로가 없습니다. (잠긴 땅·다른 건물로 막힘)', 'warn', true); return; }
  const tier = ROAD_TIERS[autoRoadTier], cost = plan.newTiles.length * tier.cost, rock = plan.newTiles.length * (tier.rock || 0);
  if (state.gold < cost) { notify(`금화가 부족합니다. (필요 💰${cost})`, 'warn', true); return; }
  if ((state.stone || 0) < rock) { notify(`돌이 부족합니다. (${tier.name} ${plan.newTiles.length}칸 = 돌 ${rock} · 채석장에서 캠)`, 'warn', true); return; }   // v3.11
  for (const p of plan.newTiles) {
    if (!placeBuilding(p.c, p.r, 'belt', 0, true, true)) continue;
    grid[p.r][p.c].road = autoRoadTier; state.gold -= tier.cost; state.counters.consumed.gold += tier.cost;
    if (tier.rock) { state.stone -= tier.rock; state.counters.consumed.stone += tier.rock; }
  }
  notify(plan.newTiles.length ? `🛣️ 자동 도로 부설: ${tier.name} ${plan.newTiles.length}칸 (💰${cost}${rock ? ` · 돌 ${rock}` : ''})` : '이미 도로로 연결되어 있습니다.', 'good', true);
  autoRoadSource = null; refreshModeHud();
}

// ── 선택 · 도구 ────────────────────────────────────────
function setTool(key) {
  if (key && BUILDINGS[key] && BUILDINGS[key].tech && !hasTech(BUILDINGS[key].tech)) { toast(`🔒 ${TECH_BY_ID[BUILDINGS[key].tech].name} 연구가 필요합니다.`, 'warn'); return; }
  if (key && BUILDINGS[key] && !buildingUnlocked(key)) { const T = tierOf(key); toast(`🔒 아직 열리지 않은 시설입니다 — 해금 조건: ${tierLockText(T)}`, 'warn'); return; }   // v3.13
  if (key === 'autoroad' && !hasTech('roads')) { toast('🔒 도로망 연구가 필요합니다.', 'warn'); return; }
  state.selectedTool = key || null;
  autoRoadSource = null;
  document.querySelectorAll('.bbtn').forEach(b => b.classList.toggle('active', b.dataset.tool === state.selectedTool));
  refreshModeHud();
  touch.ghost = null;
  if (key && isCompact()) setDrawer(false);
  const tc = document.getElementById('touch-cancel');
  if (tc) { tc.style.display = key && isTouchUI() ? 'block' : 'none'; tc.textContent = key ? `✖ ${key === 'belt' ? '길' : BUILDINGS[key]?.name || '도구'} 해제` : ''; }
}
function selectTool(key) { setTool(state.selectedTool === key ? null : key); }
function deselectTool() { setTool(null); selectBuilding(null); }
function selectBuilding(pos) {
  state.selectedBuilding = pos ? { c: pos.c, r: pos.r } : null;
  renderInspector();
  if (pos && isCompact() && !state.selectedTool) setDrawer(true);
}
function roadTierButtons(auto) {
  const cur = auto ? autoRoadTier : roadTier, fn = auto ? 'setAutoRoadTier' : 'setRoadTier';
  return `<span class="tiers">${ROAD_ORDER.map(k => `<button class="tierbtn${k === cur ? ' on' : ''}" onclick="${fn}('${k}', true)" title="${ROAD_TIERS[k].desc}"><img src="${ART['t_' + k].src}" alt="">${ROAD_TIERS[k].name} <small>${roadCostText(k)}</small></button>`).join('')}</span>`;
}
function refreshModeHud() {
  const t = state.selectedTool, el = document.getElementById('mode-text');
  let html;
  if (!t) html = '🔍 <b>조사 모드</b> — 시설을 클릭해 정보 확인 · 숫자키로 건설 · <kbd>H</kbd> 도움말';
  else if (t === 'belt') html = `🛤️ <b>${ROAD_TIERS[roadTier].name}</b> ${roadCostText(roadTier)}/칸 — 드래그로 연속 설치 · 기존 길 위로 끌면 업그레이드 · <kbd>1</kbd> 등급 전환 ${roadTierButtons()}`;
  else if (t === 'demolish') html = '🧨 <b>철거</b> — 클릭: 시설 철거(50% 환급) · 드래그: 길만 철거';
  else if (t === 'move-building') html = '↔️ <b>이동</b> — 새 위치를 클릭 · 우클릭 취소';
  else if (t === 'autoroad') html = (autoRoadSource ? '🛣️ <b>자동 도로</b> — 도착 시설을 클릭' : '🛣️ <b>자동 도로</b> — 출발 시설을 클릭') + ` · 까는 길 <kbd>1</kbd> ${roadTierButtons(true)}`;
  else html = `${BUILDINGS[t].icon} <b>${BUILDINGS[t].name} 건설</b> — 💰${BUILDINGS[t].cost} · 클릭으로 배치 · 우클릭/<kbd>Q</kbd> 취소`;
  el.innerHTML = html;
}

// ── 마우스 입력 ────────────────────────────────────────
const hoverTile = { c: -1, r: -1 };
const mouse = { x: 0, y: 0, down: null, startX: 0, startY: 0, camX: 0, camY: 0, panning: false, paint: null, inCanvas: false };
function tileFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const w = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
  return { c: Math.floor(w.x / TILE_SIZE), r: Math.floor(w.y / TILE_SIZE) };
}
function paintAt(c, r) {
  if (mouse.paint === 'belt') {
    const ex = getBuildingAt(c, r);
    if (!ex && isUnlockedTile(c, r)) {
      if (state.gold < BUILDINGS.belt.cost) { if (!mouse.warnedGold) { notify('금화가 부족합니다!', 'warn', true); mouse.warnedGold = true; } return; }
      placeBuilding(c, r, 'belt', 0, false, true);
    } else if (ex && ex.building.type === 'belt' && ROAD_ORDER.indexOf(roadTier) > ROAD_ORDER.indexOf(roadOf(ex.building))) {
      if (!upgradeRoad(c, r, roadTier, true) && !mouse.warnedGold) { notify('금화가 부족합니다!', 'warn', true); mouse.warnedGold = true; }
    }
  } else if (mouse.paint === 'demolish') {
    const h = getBuildingAt(c, r);
    if (h && h.building.type === 'belt') removeBuilding(c, r, true);
  }
}
function paintLine(a, b) {
  let { c, r } = a;
  while (c !== b.c) { c += Math.sign(b.c - c); paintAt(c, r); }
  while (r !== b.r) { r += Math.sign(b.r - r); paintAt(c, r); }
}
canvas.addEventListener('mousedown', e => {
  if (!gameStarted || state.gameOver) return;
  e.preventDefault();
  hideTip();
  mouse.down = e.button; mouse.startX = e.clientX; mouse.startY = e.clientY;
  mouse.camX = camera.x; mouse.camY = camera.y; mouse.panning = false; mouse.warnedGold = false;
  const t = tileFromEvent(e);
  if (e.button === 0 && (state.selectedTool === 'belt' || state.selectedTool === 'demolish')) {
    mouse.paint = state.selectedTool; mouse.lastTile = t;
    if (state.selectedTool === 'belt') paintAt(t.c, t.r);
    else removeBuilding(t.c, t.r); // 첫 클릭은 어떤 시설이든 철거
    updateUI(true);
  }
});
window.addEventListener('mousemove', e => {
  mouse.x = e.clientX; mouse.y = e.clientY;
  if (mouse.down !== null && !mouse.paint) {
    const dx = e.clientX - mouse.startX, dy = e.clientY - mouse.startY;
    if (!mouse.panning && Math.hypot(dx, dy) >= 4) { mouse.panning = true; canvas.style.cursor = 'grabbing'; }
    if (mouse.panning) { camera.x = mouse.camX + dx; camera.y = mouse.camY + dy; }
  }
  if (e.target === canvas) {
    const t = tileFromEvent(e);
    hoverTile.c = t.c; hoverTile.r = t.r; mouse.inCanvas = true;
    if (mouse.paint && (t.c !== mouse.lastTile.c || t.r !== mouse.lastTile.r)) { paintLine(mouse.lastTile, t); mouse.lastTile = t; updateUI(true); }
    if (mouse.down === null) updateTip(); else hideTip();
  } else if (mouse.inCanvas) { mouse.inCanvas = false; hoverTile.c = hoverTile.r = -1; hideTip(); }
});
window.addEventListener('mouseup', e => {
  if (mouse.down === null || e.button !== mouse.down) return;
  const wasPan = mouse.panning, wasPaint = mouse.paint, button = mouse.down;
  mouse.down = null; mouse.panning = false; mouse.paint = null; canvas.style.cursor = 'crosshair';
  if (wasPaint || wasPan || e.target !== canvas || state.gameOver) return;
  const { c, r } = tileFromEvent(e);
  if (button === 2) { // 우클릭: 도구 취소 → 선택 해제
    if (state.selectedTool) setTool(null); else selectBuilding(null);
    return;
  }
  if (button !== 0) return;
  handleClick(c, r);
  updateUI(true);
});
function handleClick(c, r) {
  const tool = state.selectedTool;
  if (tool === 'move-building') { moveSelectedBuilding(c, r); return; }
  if (tool === 'autoroad') { handleAutoRoadClick(c, r); return; }
  const found = getBuildingAt(c, r);
  if (tool && BUILDINGS[tool]) {
    if (found && !footprintValid(c, r, tool)) { selectBuilding(found); return; }
    if (tool === 'lumber' && isUnlockedTile(c, r) && !nearForest(c, r, tool)) { addFloatingText(c, r, '숲 가장자리에만 지을 수 있습니다', '#ff7777'); toast(`${WOOD_ICON} 벌목장은 숲(잠긴 땅)에서 2칸 이내에만 지을 수 있습니다.`, 'warn'); return; }
    placeBuilding(c, r, tool, 0, false);
    return;
  }
  if (found) selectBuilding(found);
  else selectBuilding(null);
}
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  zoomAtPoint(e.clientX - rect.left, e.clientY - rect.top, camera.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
}, { passive: false });
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('mouseleave', () => { hideTip(); });
let miniDrag = false;
function minimapJump(e) {
  const rect = minimap.getBoundingClientRect();
  const mx = (e.clientX - rect.left) / rect.width * minimap.width, my = (e.clientY - rect.top) / rect.height * minimap.height;
  const sc = MINI_SC();
  centerOnProj((mx - MINI_OX()) / sc - PROJ_W / 2, (my - 4) / sc);
}
minimap.addEventListener('mousedown', e => { miniDrag = true; minimapJump(e); });
// ── 터치 조작 (모바일·태블릿) ─────────────────────────
// 한 손가락: 끌어서 이동 · 탭으로 선택/건설 (시설은 탭 두 번: 위치 확인 → 확정)
// 길·철거 도구: 한 손가락으로 끌면 연속 설치 · 두 손가락: 확대/축소 + 이동
const touch = { mode: null, sx: 0, sy: 0, camX: 0, camY: 0, d0: 0, z0: 1, mx: 0, my: 0, tile: null, ghost: null, hinted: false };
function isTouchUI() { return matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window; }
function isCompact() { return window.innerWidth <= 900; }
function setDrawer(open) { document.body.classList.toggle('drawer-open', open === undefined ? !document.body.classList.contains('drawer-open') : !!open); }
function touchMid(ts) { const rect = canvas.getBoundingClientRect(); return { x: (ts[0].clientX + ts[1].clientX) / 2 - rect.left, y: (ts[0].clientY + ts[1].clientY) / 2 - rect.top, d: Math.hypot(ts[0].clientX - ts[1].clientX, ts[0].clientY - ts[1].clientY) }; }
canvas.addEventListener('touchstart', e => {
  if (!gameStarted || state.gameOver) return;
  e.preventDefault(); hideTip();
  if (e.touches.length >= 2) {
    if (touch.mode === 'paint') { mouse.paint = null; updateUI(true); }
    const m = touchMid(e.touches); touch.mode = 'pinch'; touch.d0 = m.d || 1; touch.z0 = camera.zoom; touch.mx = m.x; touch.my = m.y;
    return;
  }
  const t = e.touches[0]; touch.sx = t.clientX; touch.sy = t.clientY; touch.camX = camera.x; touch.camY = camera.y;
  touch.tile = tileFromEvent(t);
  touch.mode = (state.selectedTool === 'belt' || state.selectedTool === 'demolish') ? 'paint-wait' : 'wait';
  mouse.warnedGold = false;
}, { passive: false });
canvas.addEventListener('touchmove', e => {
  if (!touch.mode) return;
  e.preventDefault();
  if (touch.mode === 'pinch') {
    if (e.touches.length < 2) return;
    const m = touchMid(e.touches);
    camera.x += m.x - touch.mx; camera.y += m.y - touch.my; touch.mx = m.x; touch.my = m.y;
    zoomAtPoint(m.x, m.y, touch.z0 * m.d / touch.d0);
    return;
  }
  const t = e.touches[0], dx = t.clientX - touch.sx, dy = t.clientY - touch.sy, far = Math.hypot(dx, dy) >= 8;
  if (touch.mode === 'wait' && far) touch.mode = 'pan';
  if (touch.mode === 'paint-wait' && far) {
    touch.mode = 'paint'; mouse.paint = state.selectedTool; mouse.lastTile = touch.tile;
    if (mouse.paint === 'belt') paintAt(touch.tile.c, touch.tile.r);
  }
  if (touch.mode === 'pan') { camera.x = touch.camX + dx; camera.y = touch.camY + dy; }
  else if (touch.mode === 'paint') {
    const tl = tileFromEvent(t); hoverTile.c = tl.c; hoverTile.r = tl.r;
    if (tl.c !== mouse.lastTile.c || tl.r !== mouse.lastTile.r) { paintLine(mouse.lastTile, tl); mouse.lastTile = tl; updateUI(true); }
  }
}, { passive: false });
function touchEnd(e) {
  if (!touch.mode) return;
  e.preventDefault();
  const mode = touch.mode;
  if (mode === 'pinch') { if (e.touches.length === 0) touch.mode = null; return; }
  touch.mode = null;
  if (mode === 'paint') { mouse.paint = null; updateUI(true); return; }
  if (mode === 'pan' || e.type === 'touchcancel') return;
  const { c, r } = touch.tile; hoverTile.c = c; hoverTile.r = r;
  const tool = state.selectedTool;
  if (mode === 'paint-wait') {
    if (tool === 'belt') { mouse.paint = 'belt'; paintAt(c, r); mouse.paint = null; } else removeBuilding(c, r);
    updateUI(true); return;
  }
  // 시설 건설: 첫 탭은 위치 미리보기, 같은 칸을 다시 탭하면 확정
  if (tool && BUILDINGS[tool] && !getBuildingAt(c, r)) {
    if (!touch.ghost || touch.ghost.c !== c || touch.ghost.r !== r) {
      touch.ghost = { c, r };
      if (!touch.hinted) { touch.hinted = true; toast('👆 같은 자리를 한 번 더 탭하면 건설합니다.', 'good'); }
      return;
    }
  }
  touch.ghost = null;
  handleClick(c, r); updateUI(true);
}
canvas.addEventListener('touchend', touchEnd, { passive: false });
canvas.addEventListener('touchcancel', touchEnd, { passive: false });
minimap.addEventListener('touchstart', e => { e.preventDefault(); minimapJump(e.touches[0]); }, { passive: false });
minimap.addEventListener('touchmove', e => { e.preventDefault(); minimapJump(e.touches[0]); }, { passive: false });

window.addEventListener('mousemove', e => { if (miniDrag) minimapJump(e); });
window.addEventListener('mouseup', () => { miniDrag = false; });

// ── 툴팁 ───────────────────────────────────────────────
const tipEl = document.getElementById('tip');
function hideTip() { tipEl.style.display = 'none'; }
function showTipAt(html, x, y) {
  tipEl.innerHTML = html; tipEl.style.display = 'block';
  const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  tipEl.style.left = Math.min(window.innerWidth - w - 8, x + 16) + 'px';
  tipEl.style.top = Math.min(window.innerHeight - h - 8, y + 16) + 'px';
}
function updateTip() {
  if (!gameStarted || mouse.down !== null) return hideTip();
  const { c, r } = hoverTile;
  if (c < 0) return hideTip();
  if (!isUnlockedTile(c, r)) {
    const i = estateIndexAt(c, r);
    if (i < 0 && isSeaTile(c, r)) return showTipAt(`<b>🌊 바다</b><br>옛 대륙과 신대륙 사이의 바다 — 다리는 못 놓음<br>⚓ 항구(⇧,) → 🛳️ 여객선 항로로만 건널 수 있음${(state.voyages || []).length ? `<br>항해 중인 배 ${state.voyages.length}척` : ''}`, mouse.x, mouse.y);   // v3.10
    if (i < 0) { const bb = grid[r] && grid[r][c]; if (bb && bb.bridge) { const B = BRIDGES[bb.bridge]; return showTipAt(`<b>${B.icon} ${B.name}</b><br>${bb.buildLeft > 0 ? `🚧 공사 중 — ${Math.ceil(bb.buildLeft)}초 남음` : '완공 — 양쪽 길이 이어짐'}${B.speed < 1 ? '<br>건널 때 운송 속도 -50%' : ''}`, mouse.x, mouse.y); } return isRiverTile(c, r) ? showTipAt('<b>🌊 강</b><br>영지 사이를 흐르는 강 — 🌉 교량(⇧;)·🛶 가교(⇧\') 로 길을 이을 수 있음', mouse.x, mouse.y) : hideTip(); }
    if (isNewWorld(i)) return showTipAt(`<b>🌎 ${ESTATE_NAMES[i]}</b><br>${i === state.estates ? '다음 <b>신대륙 개척</b> 대상 — 항구에서 여객선을 보내 얻는 땅입니다.' : '바다 건너 아직 개척되지 않은 신대륙입니다.'}`, mouse.x, mouse.y);   // v3.10
    return showTipAt(`<b>🌲 ${ESTATE_NAMES[i]}</b><br>${i === state.estates ? '다음 영지전으로 획득할 수 있는 땅입니다.<br><span class="muted">조건: ${warCondText()}</span>' : '아직 개척되지 않은 땅입니다.'}`, mouse.x, mouse.y);
  }
  const h = getBuildingAt(c, r);
  if (!h || (state.selectedTool && state.selectedTool !== 'demolish')) return hideTip();
  showTipAt(buildingSummaryHTML(h), mouse.x, mouse.y);
}
function buildingSummaryHTML(h) {
  const b = h.building;
  if (b.type === 'lordCastle') return `<b>🏰 영주성</b><br>영지의 중심 · 중앙 저장소<br><span class="muted">생산품이 도로를 따라 이곳에 모입니다.</span>`;
  const info = BUILDINGS[b.type];
  let s = `<b>${info.icon} ${bName(b)}</b>`;
  const st = facilityStatus.get(b);
  if (WORKER_BUILDING_TYPES.has(b.type) && st) s += ` · <span style="color:${STATUS_META[st].color}">${STATUS_META[st].label}</span>`;
  s += `<br><span class="muted">${info.desc}</span>`;
  if (b.type === 'farm' || b.type === 'mine') s += `<br>보관 스택: ${Math.floor(+b[(b.type === 'farm' ? 'wheat' : 'ore') + 'Stack'] || 0)}개`;
  if (b.type === 'bakery') s += `<br>밀가루 ${Math.floor(b.altBuf || 0)}`;   // v3.11
  if (b.type === 'bakery' || b.type === 'smithy') s += `<br>원료 ${Math.floor(b.buffer || 0)} · 보관 ${Math.floor(+b[(b.type === 'bakery' ? 'bread' : 'gear') + 'Stack'] || 0)}`;
  if (WORKER_BUILDING_TYPES.has(b.type)) s += `<br><span class="muted">우선순위 ${PRIO_LABEL[prioOf(b)]} · <kbd>Z</kbd>/<kbd>C</kbd> 조정 · <kbd>X</kbd> 철거</span>`;
  return s;
}
document.getElementById('resources').addEventListener('mousemove', e => {
  const chip = e.target.closest('.chip');
  if (!chip) return hideTip();
  showTipAt(resourceTipHTML(chip.dataset.tip), e.clientX, e.clientY);
});
document.getElementById('resources').addEventListener('mouseleave', hideTip);
function resourceTipHTML(k) {
  const R = rates();
  if (RES[k]) {
    const x = R[k];
    let s = `<b>${RES[k].icon} ${RES[k].name}</b> ${Math.floor(state[k])}`;
    if (x) s += `<br>생산 +${x.prod.toFixed(1)}/분 · 소비 −${x.cons.toFixed(1)}/분<br>순변화 ${x.net >= 0 ? '+' : ''}${x.net.toFixed(1)}/분 <span class="muted">(최근 1분)</span>`;
    else s += '<br><span class="muted">통계 수집 중…</span>';
    if (FOOD_VALUE[k]) s += `<br>식량 가치 ${FOOD_VALUE[k]} · 보유 식량 합계 ${foodTotal().toFixed(1)}<br><span class="muted">15초마다 식량 ${foodNeed().toFixed(1)} 소비 (달걀 → 빵 → 고기 순)</span>`;
    if (BUY_PRICE[k]) s += `<br><span class="muted">시장 구매 💰${BUY_PRICE[k]} · ${HIRE_COST[k]}개 → 영지민 1명</span>`;
    if (SELL_PRICE[k]) s += `<br><span class="muted">시장 단가 💰${sellPrice(k)}</span>`;
    if (k === 'gold') s += `<br>🌾 장원 지대: 웨이브마다 생산물 가치의 ${Math.round(RENT_RATE * 100)}%${state.lastRent ? ` · 지난 웨이브 +${state.lastRent}` : ''}<br>💧 방앗간 사용료: 밀가루 2개 빻을 때마다 +1`;   // v3.11
    if (k === 'stone') s += `<br><span class="muted">채석장(G)에서 캠 · 돌길 1 · 포장도로 2 · 성벽 수리 ${REPAIR_STONE} · 석공술 · 수도원·풍차</span>`;
    const sub = k === 'wheat' ? 'flour' : isEarlyModern() && { wood: 'plank', gear: 'powder' }[k];   // v3.11 밀 칸 아래 밀가루
    if (sub) { const y = rates()[sub]; s += `<hr style="border-color:#4a3a28;margin:5px 0">${RES[sub].icon} <b>${RES[sub].name}</b> ${Math.floor(state[sub])}${y ? ` · 순변화 ${y.net >= 0 ? '+' : ''}${y.net.toFixed(1)}/분` : ''}<br><span class="muted">${sub === 'flour' ? '물레방아·풍차: 밀 2 → 밀가루 2 · 빵집은 밀가루 1로 빵 1 (밀만 쓰면 밀 2)' : sub === 'plank' ? '풍차 제재소: 목재 2 → 판자 3 · 근대 시설·요새 재료' : '화약 공방: 목재 2 → 화약 1 · 화승총병 징집 3 · 싸울 때 1인당 1'} · 단가 💰${sellPrice(sub)}</span>`; }
    return s;
  }
  if (k === 'food') {
    const R = rates(), line = f => { const x = R[f]; return `<tr><td>${RES[f].icon} ${RES[f].name}</td><td><b>${Math.floor(state[f])}</b></td><td class="muted">×${FOOD_VALUE[f]}</td><td class="${x && x.net < 0 ? 'warn' : 'good'}">${x ? `${x.net >= 0 ? '+' : ''}${x.net.toFixed(1)}/분` : '—'}</td></tr>`; };
    return `<b>🍽️ 식량</b> 합계 ${foodTotal().toFixed(1)} <span class="muted">(식량 가치 기준)</span>
      <table class="tip-tbl">${['bread', 'egg', 'meat'].map(line).join('')}</table>
      15초마다 식량 <b>${foodNeed().toFixed(1)}</b> 소비 · 값싼 것부터 (달걀 → 빵 → 고기)${state.starving ? '<br><span class="warn">⚠️ 기아 진행 중</span>' : ''}
      <br><span class="muted">시장 단가 🍞${SELL_PRICE.bread} 🥚${SELL_PRICE.egg} 🍖${SELL_PRICE.meat}</span>`;
  }
  if (k === 'pop') return `<b>👥 인구</b> ${state.pop} / ${state.popCap} (최대 ${getMaxPopCap()})<br>병사 ${state.army} · 노동 가능 ${availableWorkers()}<br>시설 필요 인력 ${workerDemand()} · 유휴 ${unassignedWorkers()}<br><span class="muted">인력이 모자라면 식량 → 채취 → 공방 → 시장 순으로 배정</span>`;
  if (k === 'army') return `<b>🛡️ 병사</b> ${state.army} (${armyMixText()})<br>전투력 <b>${fmtPow(armyPower())}</b> — 기병 2배${hasTech('pike_shot') ? ' · 화승총병 2.5배 (창병 1명당 2명 엄호 · 화약 필요)' : ''}<br>성벽이 무너진 뒤 습격을 막습니다.<br><span class="muted">${inGrace() ? `초반 유예 중 — Wave ${GRACE_WAVES + 1}부터 습격` : `다음 적 전투력 ≈ ${raidInfo().power}${raidInfo().notes.length ? ' (' + raidInfo().notes.join(' · ') + ')' : ''}`}</span>`;
  if (k === 'wall') return `<b>🧱 성벽</b> ${state.wallHp}/${wallMax()}<br>성벽이 있으면 습격 피해를 성벽이 받습니다.<br>수리: 💰${REPAIR_COST} → HP +${repairAmount()}`;
  return '';
}
