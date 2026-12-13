
// ── 키보드 (Civilio v0.1.12.1 단축키 체계 준용) ─────────
function hoverOrSelected() {
  const h = getBuildingAt(hoverTile.c, hoverTile.r);
  if (h && mouse.inCanvas) return h;
  const s = state.selectedBuilding;
  return s && grid[s.r]?.[s.c] ? { building: grid[s.r][s.c], c: s.c, r: s.r } : null;
}
window.addEventListener('keydown', e => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) { if (e.key === 'Escape') e.target.blur(); return; }
  if (!gameStarted) { if (e.key === 'Enter') startNewGame(); return; }
  const code = e.code;
  if ((e.ctrlKey || e.metaKey) && code === 'KeyS') { e.preventDefault(); quickSave(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  keysPressed[code] = true;
  if (code === 'Escape') { if (openModalId) closeModal(); else if (document.getElementById('war-modal').classList.contains('show')) dismissWarOffer(); else deselectTool(); return; }
  if (code === 'KeyE') { toggleModal('overview'); return; }
  if (code === 'KeyR') { toggleModal('report'); return; }
  if (code === 'KeyT') { toggleModal('tech'); return; }
  if (code === 'KeyH' || code === 'F1' || (code === 'Slash' && e.shiftKey)) { e.preventDefault(); toggleModal('help'); return; }
  if (openModalId) return;
  if (code === 'Space' || code === 'KeyP') { e.preventDefault(); togglePause(); return; }
  if (state.gameOver) return;
  if (code === 'KeyQ') { deselectTool(); toast('🔍 조사 모드'); return; }
  if (e.shiftKey && code === 'Digit0') { if (isEarlyModern()) selectTool('weaver'); return; }
  if (e.shiftKey && (code === 'BracketLeft' || code === 'BracketRight' || code === 'Backslash')) { if (isEnlightenment()) selectTool({ BracketLeft: 'church', BracketRight: 'hangar', Backslash: 'library' }[code]); return; }   // v3.8 ⇧[ 성당 · ⇧] 격납고 · ⇧\ 도서관
  if (e.shiftKey && code === 'Comma') { if (isEnlightenment()) selectTool('port'); return; }   // v3.10 ⇧, 항구
  if (e.shiftKey && (code === 'Semicolon' || code === 'Quote')) { selectTool(code === 'Semicolon' ? 'bridge_stone' : 'bridge_pontoon'); return; }   // ⇧; 교량 · ⇧' 가교
  if (e.shiftKey && (code === 'Minus' || code === 'Equal')) { if (isEarlyModern()) selectTool(code === 'Minus' ? 'drillground' : 'foundry'); return; }   // ⇧- 훈련장 · ⇧= 주조소
  if (e.shiftKey && /^Digit[1-9]$/.test(code)) { const t = ['coop', 'pigsty', 'stable', 'lumber', 'sawmill', 'powdermill', 'printshop', 'potatofarm', 'sheepfarm'][+code.slice(5) - 1]; if (!BUILDINGS[t].era || isEarlyModern()) selectTool(t); return; }   // Shift+1~7: 양계장·돼지 농장·마구간·벌목장·(초기 근대) 제재소·화약 공방·인쇄소
  if (code === 'Digit1' && state.selectedTool === 'belt') { cycleRoadTier(); return; }
  if (code === 'Digit1' && state.selectedTool === 'autoroad') { cycleAutoRoadTier(); return; }
  if (/^Digit[1-8]$/.test(code)) { selectTool(BUILD_ORDER[+code.slice(5) - 1]); return; }
  if (code === 'Digit9') { selectTool('autoroad'); return; }
  if (code === 'Digit0') { selectTool('demolish'); return; }
  if (!e.shiftKey && ({ KeyG: 'quarry', KeyU: 'watermill', KeyI: 'windmill', KeyO: 'monastery' })[code]) { selectTool({ KeyG: 'quarry', KeyU: 'watermill', KeyI: 'windmill', KeyO: 'monastery' }[code]); return; }   // v3.11 봉건 시설
  if (code === 'Slash' && !e.shiftKey) { e.preventDefault(); openBuildSearch(); return; }   // v3.11 건설 검색
  if (e.shiftKey && (code === 'KeyZ' || code === 'KeyC')) { const h = hoverOrSelected(); if (h && setFeedPrio(h.c, h.r, feedPrioOf(h.building) + (code === 'KeyZ' ? 1 : -1))) renderInspector(); return; }
  if (code === 'KeyZ' || code === 'KeyC') { const h = hoverOrSelected(); if (changePriority(h, code === 'KeyZ' ? 1 : -1)) { renderInspector(); updateUI(true); } return; }
  if (code === 'KeyX') { const h = getBuildingAt(hoverTile.c, hoverTile.r); if (h && mouse.inCanvas) { removeBuilding(h.c, h.r); updateUI(true); } return; }
  if (code === 'KeyM') { if (state.selectedBuilding) startMove(); return; }
  if (code === 'KeyL') { toggleOverlay(); return; }
  if (code === 'KeyN') { skipWave(); return; }
  if (code === 'KeyB') { toggleSound(); return; }
  if (code === 'KeyF') { if (state.selectedBuilding) centerOnWorld((state.selectedBuilding.c + 1) * TILE_SIZE, (state.selectedBuilding.r + 1) * TILE_SIZE); else resetCamera(); return; }
  if (code === 'Home') { resetCamera(); return; }
});
window.addEventListener('keyup', e => { keysPressed[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keysPressed) keysPressed[k] = false; });
function panCamera(realDt) {
  if (openModalId) return;
  const sp = 520 * realDt;
  if (keysPressed.KeyW || keysPressed.ArrowUp) camera.y += sp;
  if (keysPressed.KeyS || keysPressed.ArrowDown) camera.y -= sp;
  if (keysPressed.KeyA || keysPressed.ArrowLeft) camera.x += sp;
  if (keysPressed.KeyD || keysPressed.ArrowRight) camera.x -= sp;
}

// ── 사이드바 UI ────────────────────────────────────────
function setTab(t) {
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === t));
  document.querySelectorAll('.tab-body').forEach(b => b.classList.toggle('active', b.id === 'tab-' + t));
}
function initBuildMenu() {
  const box = document.getElementById('build-buttons');
  box.replaceChildren();
  for (const key of BUILD_ORDER) {
    const b = BUILDINGS[key], s = buildingFootprint(key);
    if (b.era && eraIndex() < eraIndex(b.era)) continue;   // 다음 시대 시설은 그 시대가 되면 나타남
    const btn = document.createElement('button');
    btn.className = 'bbtn'; btn.dataset.tool = key; btn.id = 'tool-' + key;
    const locked = b.tech && !hasTech(b.tech);
    if (locked) btn.classList.add('locked');
    if (locked || !buildingUnlocked(key)) {   // v3.13 아직 열리지 않은 시설: 이름·그림 없이 빈칸
      const T = tierOf(key);
      btn.classList.add('locked', 'slot-empty');
      btn.innerHTML = `<span class="q">？</span><span class="d">🔒 ${T && !tierOpen(T) ? `${T.icon} ${T.name} 단계` : TECH_BY_ID[b.tech].name + ' 연구'}</span>`;
      btn.title = T && !tierOpen(T) ? `해금 조건: ${tierLockText(T)}` : `${TECH_BY_ID[b.tech].name} 연구를 마치면 나타납니다`;
      btn.onclick = () => toast(`🔒 ${btn.title}`, 'warn');
      box.appendChild(btn); continue;
    }
    const ic = key === 'belt' ? ART['t_' + roadTier].src : buildIcon(key); const icon = ic ? `<img src="${ic}" alt="">` : `<span>${b.icon}</span>`;
    btn.innerHTML = `<kbd>${b.key}</kbd><span class="t">${icon}${b.name}</span><span class="cost">${locked ? '🔒 ' + TECH_BY_ID[b.tech].name : '💰 ' + b.cost + (b.wood ? ' · ' + WOOD_ICON + b.wood : '') + (b.plank ? ' · ' + PLANK_ICON + b.plank : '') + (b.cloth ? ' · 🧶' + b.cloth : '') + (b.stone ? ' · ' + STONE_ICON + b.stone : '') + (key === 'belt' && ROAD_TIERS[roadTier].rock ? ' · ' + STONE_ICON + ROAD_TIERS[roadTier].rock : '')}</span><span class="d">${b.desc}</span><span class="fp">${s.w}×${s.h}</span>`;
    btn.onclick = () => selectTool(key);
    box.appendChild(btn);
  }
  const tools = document.getElementById('tool-buttons');
  tools.replaceChildren();
  const T = [
    { key: 'demolish', k: '0', t: '🧨 철거', d: '클릭: 시설 철거 (50% 환급, 보관품 회수) · 드래그: 길 철거' },
    { key: 'autoroad', k: '9', t: '🛣️ 자동 도로', d: '두 시설을 클릭하면 최단 도로를 자동 부설', tech: 'roads' }
  ];
  for (const x of T) {
    const btn = document.createElement('button');
    btn.className = 'bbtn'; btn.dataset.tool = x.key;
    const locked = x.tech && !hasTech(x.tech);
    if (locked) btn.classList.add('locked');
    btn.innerHTML = `<kbd>${x.k}</kbd><span class="t">${x.t}</span><span class="d">${locked ? '🔒 ' + TECH_BY_ID[x.tech].name + ' 연구 필요' : x.d}</span>`;
    btn.onclick = () => selectTool(x.key);
    tools.appendChild(btn);
  }
  document.querySelectorAll('.bbtn').forEach(b => b.classList.toggle('active', b.dataset.tool === state.selectedTool));
}
function renderSellList() {
  const lv = document.getElementById('livestock-list');
  if (lv) lv.innerHTML = LIVESTOCK.map(k => `
    <div class="line-item"><span style="font-size:18px">${RES[k].icon}</span>
      <div class="nm">${RES[k].name} <b id="lv-have-${k}" class="amber"></b><small>구매 💰${buyPrice(k)} · ${HIRE_COST[k]}개 → 👤1</small></div>
      <button class="btn2" style="flex:0 0 auto;padding:5px 8px" id="buy-${k}" onclick="buyGood('${k}',${k === 'horse' ? 1 : 5})" title="금화로 구매">구매 ${k === 'horse' ? 1 : 5}</button>
      <button class="btn2 blue" style="flex:0 0 auto;padding:5px 8px" id="hire-${k}" onclick="hireWith('${k}')" title="${RES[k].name} ${HIRE_COST[k]}개를 내주고 영지민 1명을 데려옵니다 (주택 여유 필요)">👤 교환</button>
    </div>`).join('') + '<div class="muted" style="font-size:11px;margin-top:4px">인력 교환: 축산물을 이웃 마을에 내주고 영지민을 데려옵니다. 주택 여유가 있어야 합니다.</div>';
  const box = document.getElementById('sell-list');
  box.innerHTML = tradeGoods().map(k => `
    <div class="line-item"><span style="font-size:18px">${RES[k].icon}</span>
      <div class="nm">${RES[k].name} <b id="sell-have-${k}" class="amber"></b><small>단가 💰<span class="sp-${k}">${sellPrice(k)}</span></small></div>
      <button class="btn2 gold" style="flex:0 0 auto;padding:5px 8px" id="sell5-${k}" onclick="sellManual('${k}',5)">5개</button>
      <button class="btn2 gold" style="flex:0 0 auto;padding:5px 8px" id="sellS-${k}" onclick="sellManual('${k}','surplus')" title="보호량(자동 판매 정책의 값)을 남기고 판매">초과분</button>
    </div>`).join('');
}
function renderPolicies() {
  const p = state.policy;
  const lock = id => `<div class="lock">🔒 ${TECH_BY_ID[id].icon} ${TECH_BY_ID[id].name} 연구 필요</div>`;
  const trade = document.getElementById('policy-trade');
  trade.innerHTML = hasTech('writing') ? tradeGoods().map(k => `
      <label><input type="checkbox" data-pol="autoSell.${k}" ${p.autoSell[k] ? 'checked' : ''}> ${RES[k].icon} ${RES[k].name} 자동 판매 · 보호량
      <input type="number" min="0" step="5" data-pol="reserve.${k}" value="${p.reserve[k]}"></label>`).join('') +
      '<div class="muted" style="font-size:11px">인력이 배정된 시장이 있으면 매초 최대 5개씩 판매합니다.</div>' : lock('writing');
  const est = document.getElementById('policy-estate');
  est.innerHTML =
    (hasTech('labor') ? `<label><input type="checkbox" data-pol="autoRecruit" ${p.autoRecruit ? 'checked' : ''}> 👨‍🌾 자동 모집 · 식량 보호량 <input type="number" min="0" step="5" data-pol="recruitBreadReserve" value="${p.recruitBreadReserve}"></label>` : lock('labor')) +
    (hasTech('conscription') ? `<label><input type="checkbox" data-pol="autoConscript" ${p.autoConscript ? 'checked' : ''}> 🛡️ 자동 징집 · 목표 병력 <input type="number" min="0" step="5" data-pol="armyTarget" value="${p.armyTarget}"></label>` : lock('conscription')) +
    (hasTech('masonry') ? `<label><input type="checkbox" data-pol="autoRepair" ${p.autoRepair ? 'checked' : ''}> 🧱 자동 수리 · 금화 보호량 <input type="number" min="0" step="100" data-pol="repairGoldReserve" value="${p.repairGoldReserve}"></label>` : lock('masonry'));
}
document.addEventListener('change', e => {
  const path = e.target.dataset && e.target.dataset.pol;
  if (!path) return;
  const parts = path.split('.');
  let obj = state.policy;
  for (let i = 0; i < parts.length - 1; i++) obj = obj[parts[i]];
  const last = parts[parts.length - 1];
  obj[last] = e.target.type === 'checkbox' ? e.target.checked : Math.max(0, Math.floor(+e.target.value || 0));
});

// 선택 시설 정보 패널: 구조는 선택이 바뀔 때만 만들고, 수치는 주기적으로 갱신 (원본의 매 프레임 재생성 버그 수정)
let inspectorFor = null;
let fortSig = '';
function renderInspector() {
  const panel = document.getElementById('inspector');
  const sel = state.selectedBuilding;
  const b = sel && grid[sel.r]?.[sel.c];
  inspectorFor = b || null;
  if (!b) { panel.style.display = 'none'; panel.innerHTML = ''; return; }
  panel.style.display = 'block';
  const isCastle = b.type === 'lordCastle';
  const info = isCastle ? { icon: '🏰', name: '영주성' } : { ...BUILDINGS[b.type], name: bName(b) };
  const ei = estateIndexAt(sel.c, sel.r);
  const worker = WORKER_BUILDING_TYPES.has(b.type);
  let html = `<div class="insp-head"><span class="big">${info.icon}</span><div><h3>${info.name}</h3><small>${ESTATE_NAMES[ei] || ''} · (${sel.c}, ${sel.r})</small></div><button class="x" onclick="selectBuilding(null)" title="닫기 (Q)">✕</button></div>`;
  if (worker) html += `<span class="status" id="insp-status"><i></i><span></span></span>`;
  html += `<dl class="kv" id="insp-kv"></dl>`;
  if (worker && b.type !== 'market') html += `<div class="pbar"><i id="insp-prog"></i></div>`;
  if (worker) html += `<div class="prio"><button class="btn2 grey" style="flex:0 0 auto;padding:4px 10px" onclick="inspPrio(-1)" title="우선순위 낮춤 (C)">▼ <kbd>C</kbd></button><div class="lvl" id="insp-prio"></div><button class="btn2 grey" style="flex:0 0 auto;padding:4px 10px" onclick="inspPrio(1)" title="우선순위 높임 (Z)"><kbd>Z</kbd> ▲</button></div>`;
  if (isCastle) html += `<div class="muted" style="font-size:12px;line-height:1.6">영지의 중심 시설이자 중앙 저장소입니다. 빵집·대장간을 도로로 연결하면 생산품이 이곳으로 모입니다.${hasTech('storage') ? '<br>저장시설 기술: 연결된 공방은 여기서 원료를 꺼내 씁니다.' : ''}</div>`;
  if (isCastle) { fortSig = fortUpgradeSig(); html += `<div id="insp-fort">${fortUpgradeHtml()}</div>`; }
  else html += `<div class="row-btns"><button class="btn2 blue" onclick="startMove()">↔️ 이동 <kbd>M</kbd></button><button class="btn2 red" onclick="inspDemolish()">🧨 철거 +💰${Math.floor((BUILDINGS[b.type]?.cost || 0) * .5)}</button></div>`;
  if (b.type !== 'belt') {
    const L = b.lvl || 0, canUp = canUpgradeNow(b);
    html += `<div class="insp-lvl">개량 ${L ? '<b class="star">' + '★'.repeat(L) + '</b>' : '<span class="muted">없음</span>'}${L ? ` <span class="muted">생산 +${L * 15}%</span>` : ''}
      ${canUp ? (upgradeTechMissing(b) ? `<button class="btn2 grey" disabled>🔒 ${upgradeTechMissing(b).icon} ${upgradeTechMissing(b).name} 연구 필요 (${upgradeLabel(b)})</button>` : `<button class="btn2 blue" onclick="upgradeBuilding(grid[${sel.r}][${sel.c}])">${upgradeLabel(b)} · ${costText(upgradeCost(b))}</button>`) : ''}</div>`;
  }
  panel.innerHTML = html;
  refreshInspector();
}
function refreshInspector() {
  const sel = state.selectedBuilding;
  const b = sel && grid[sel.r]?.[sel.c];
  if (!b || b !== inspectorFor) { if (inspectorFor || b) renderInspector(); return; }
  const kv = [];
  const st = facilityStatus.get(b);
  const stEl = document.getElementById('insp-status');
  if (stEl) { const m = STATUS_META[st] || { color: '#888', label: '대기' }; stEl.querySelector('i').style.background = m.color; stEl.querySelector('span').textContent = m.label; }
  const routeTxt = (route, label) => route ? `${label}까지 ${route.length - 1}칸` : '<span class="warn">연결 없음</span>';
  if (b.type === 'farm' || b.type === 'mine') {
    const kind = b.type === 'farm' ? 'wheat' : 'ore';
    const rr = rawRoute(b, sel.c, sel.r);
    kv.push(['생산', `${RES[kind].icon} 3초당 1개`], ['보관 스택', `${Math.floor(+b[kind + 'Stack'] || 0)}개`],
      ['운송', rr.route ? routeTxt(rr.route, rr.toStorage ? '저장소' : (b.type === 'farm' ? '빵집·사료 시설' : '대장간')) : routeTxt(null)]);
    if (!rr.route) kv.push(['도움말', `<span class="muted">${b.type === 'farm' ? '빵집' : '대장간'}까지 길을 이으세요</span>`]);
  } else if (RAW_TO_STORAGE[b.type]) {
    const sr = storageRoute(b, sel.c, sel.r), [kind, T, mult] = RAW_TO_STORAGE[b.type];
    kv.push(['생산', `${RES[kind].icon} ${T}초당 1개${mult ? ` · 지금 ×${mult().toFixed(2)}` : ''}`], ['보관 스택', `${Math.floor(+b[kind + 'Stack'] || 0)}개`], ['운송', routeTxt(sr, '저장소')]);
    if (!sr) kv.push(['도움말', '<span class="muted">영주성·창고까지 길을 이으세요</span>']);
  } else if (PROCESSORS[b.type]) {
    const { input: inp, output: out, t: pt, need, n } = PROCESSORS[b.type];
    const sr = storageRoute(b, sel.c, sel.r);
    kv.push(['공정', `${RES[inp].icon}${need} → ${RES[out].icon}${n} (${pt}초)${FOOD_VALUE[out] ? ` · 식량 가치 ${FOOD_VALUE[out]}/개` : ''}`], [inp === 'wheat' && b.type !== 'bakery' ? '사료(밀)' : '원료', `${RES[inp].icon} ${Math.floor(b.buffer || 0)} / ${need}`], ['보관 스택', `${RES[out].icon} ${Math.floor(+b[out + 'Stack'] || 0)}개`],
      ['누적 생산', `${b.cycle || 0}개`], ['저장소 연결', routeTxt(sr, '저장소')],
      ['원료 우선순위', [1, 0, -1].map(v => `<button class="btn2${feedPrioOf(b) === v ? ' gold' : ''}" style="padding:2px 7px;margin:1px 2px" onclick="setFeedPrio(${sel.c},${sel.r},${v});renderInspector()">${FEED_LABEL[v]}</button>`).join('') + '<br><span class="muted">여러 시설이 같은 농장·광산과 이어져 있을 때 원료를 먼저 받는 순서 · <kbd>Shift</kbd>+<kbd>Z</kbd>/<kbd>C</kbd></span>']);
    if (hasTech('storage')) kv.push(['원료 반출', sr ? '<span class="good">창고 재고 사용 가능</span>' : '<span class="muted">저장소 연결 시 가능</span>']);
    if (PROCESSORS[b.type].alt) { const A = PROCESSORS[b.type].alt; kv.push(['밀가루', `${RES[A.input].icon} ${Math.floor(b.altBuf || 0)} — 있으면 밀가루 ${A.need} → 빵 1 (${A.t}초)`]); }   // v3.11
    if (PROCESSORS[b.type].fee) { const fr = flourRoute(b, sel.c, sel.r); kv.push(['밀가루 운반', fr ? routeTxt(fr, '빵집') : routeTxt(sr, '저장소')], ['사용료', `빻을 때마다 금화 +${PROCESSORS[b.type].fee} (영주의 방앗간 독점권)`]); }
  } else if (b.type === 'market') {
    const m = marketConditions(), ck = v => v ? '<span class="good">✔</span>' : '<span class="warn">✖</span>';
    kv.push(['활성화', hasMarket() ? '<span class="good">거래 가능</span>' : '<span class="warn">비활성</span>'], ['① 시장 건설', ck(m.built)], ['② 영지민 배정', ck(m.staffed) + (m.staffed ? '' : ' <span class="muted">유휴 인력·우선순위</span>')],
      ['③ 자동 판매', m.writing ? '<span class="good">✔ 교역 탭에서 설정</span>' : '🔒 문자와 장부 연구'], ['거래', '판매 · 축산물 구매 · 인력 교환']);
  } else if (b.type === 'monastery') {   // v3.11
    kv.push(['효과', `연구 속도 +5% · 민심 +0.5 (15초마다, 초기 근대부터)`], ['지금', `수도원 ${monasteryCount()}곳 → 연구 ×${monasteryMult().toFixed(2)}`], ['제한', '영지마다 1곳 · 성당의 전 단계']);
  } else if (b.type === 'house') {
    kv.push(['효과', '인구 한도 +10'], ['현재 한도', `${state.popCap} / ${getMaxPopCap()}`]);
  } else if (b.type === 'townhouse') {
    kv.push(['효과', `인구 한도 +${isGrandHouse(b) ? 40 : 25} · 영지 인구 상한 +${isGrandHouse(b) ? TOWN_BONUS.grand : TOWN_BONUS.town}`], ['현재 한도', `${state.popCap} / ${getMaxPopCap()}`]);   // v3.10.2
  } else if (b.type === 'port') {
    kv.push(...portInspectorRows(sel));   // v3.10
  } else if ((b.type === 'warehouse' || b.type === 'lordCastle') && isNewWorldTile(sel.c, sel.r)) {
    kv.push(['식민지 창고', colonyStockText() || '<span class="muted">비어 있음</span>'], ['도움말', '<span class="muted">신대륙 물자는 여기 쌓였다가 🛳️ 여객선이 항로로 본국에 실어 갑니다</span>']);
  } else if (b.type === 'warehouse' || b.type === 'lordCastle') {
    kv.push(['중앙 재고', GOODS.map(k => `${RES[k].icon}${Math.floor(state[k])}`).join(' ')]);
  } else if (b.type === 'belt') {
    const cur = roadOf(b), sp = state.selectedBuilding;
    const ups = ROAD_ORDER.filter(k => ROAD_ORDER.indexOf(k) > ROAD_ORDER.indexOf(cur));
    kv.push(['종류', ROAD_TIERS[cur].name], ['운반 속도', `×${ROAD_TIERS[cur].speed.toFixed(1)}`], ['역할', '운송 경로 (방향 무관)']);
    if (ups.length && sp) kv.push(['업그레이드', ups.map(k => `<button class="btn2 gold" style="padding:2px 8px;margin:2px 0 2px 4px" onclick="upgradeRoad(${sp.c},${sp.r},'${k}')">${ROAD_TIERS[k].name} ${roadCostText(k, cur, true)}</button>`).join('')]);
  }
  const fe = document.getElementById('insp-fort');
  if (fe) { const sg = fortUpgradeSig(); if (sg !== fortSig) { fortSig = sg; fe.innerHTML = fortUpgradeHtml(); } }
  const kvEl = document.getElementById('insp-kv');
  if (kvEl) kvEl.innerHTML = kv.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  const pg = document.getElementById('insp-prog');
  if (pg) pg.style.width = `${Math.round(Math.max(0, Math.min(1, b.progress || 0)) * 100)}%`;
  const pr = document.getElementById('insp-prio');
  if (pr) { const p = prioOf(b); pr.textContent = `배정 우선순위: ${PRIO_LABEL[p]}`; pr.style.color = p < 0 ? '#ff9f8f' : p === 2 ? '#9fe0ff' : ''; }
}
function inspPrio(d) { const s = state.selectedBuilding; if (!s) return; if (changePriority({ building: grid[s.r][s.c], c: s.c, r: s.r }, d)) { refreshInspector(); updateUI(true); } }
function inspDemolish() { const s = state.selectedBuilding; if (s) { removeBuilding(s.c, s.r); updateUI(true); } }
function startMove() {
  const s = state.selectedBuilding;
  const b = s && grid[s.r]?.[s.c];
  if (!b || b.type === 'lordCastle') return;
  state.selectedTool = 'move-building';
  document.querySelectorAll('.bbtn').forEach(x => x.classList.remove('active'));
  refreshModeHud();
}

function computeAdvice() {
  const out = [];
  { const st = eraStage();
    if (st === 'research') out.push(`👑 영지를 모두 차지했습니다! 🔬 <b>시대 연구 3종</b>을 마치면 시대 과제가 내려옵니다. <kbd>T</kbd>`);
    else if (st === 'upgrade') out.push(`📜 <b>시대 과제</b>: 시설 ${upgradeTargets().length}곳 더 개량 (👑 영지 탭 · 시설 클릭)`);
    else if (st === 'ready') out.push(`<span class="good">✨ 시대 과제 완료! 👑 영지 탭에서 <b>${ERAS[eraIndex() + 1].name}</b>로 전환하세요.</span>`); }
  if (state.starving) out.push(`<span class="warn">⚠️ 기아 진행 중 — ${Math.ceil(STARVE_LIMIT - state.starveTimer)}초 후 인구 감소. 식량(달걀·빵·고기)을 확보하세요.</span>`);
  let bakeryNoRoute = false, smithyNoRoute = false, rawNoRoute = false, animalNoRoute = false, feedWait = false, nostaff = 0, paused = 0;
  for (const e of buildingsList) {
    const st = facilityStatus.get(e.b);
    if (st === 'nostaff') nostaff++;
    if (st === 'paused') paused++;
    if (st === 'noroute') { if (e.b.type === 'bakery') bakeryNoRoute = true; else if (e.b.type === 'smithy') smithyNoRoute = true; else if (PROCESSORS[e.b.type]) animalNoRoute = true; else rawNoRoute = true; }
    if (st === 'wait' && (e.b.type === 'coop' || e.b.type === 'pigsty' || e.b.type === 'stable')) feedWait = true;
  }
  if (state.wood < 15 && buildingsList.every(e => e.b.type !== 'lumber')) out.push(WOOD_ICON + ' 목재가 부족합니다. 숲 가장자리에 <b>벌목장</b>(<kbd>Shift</kbd>+<kbd>4</kbd>)을 지으세요.');
  if (feedWait) out.push('🌾 양계장·돼지 농장·마구간에 <b>사료(밀)</b>가 없습니다. 밀 농장과 길로 잇거나, 저장시설 기술로 창고의 밀을 쓰세요.');
  if (animalNoRoute) out.push('🐔 축산 시설 → 영주성(또는 창고)까지 길을 이으면 달걀·고기·말이 모입니다.');
  if (bakeryNoRoute) out.push('🍞 빵집 → 영주성(또는 창고)까지 <b>길</b>을 이으세요. 빵이 빵집에 쌓이고 있습니다.');
  if (smithyNoRoute) out.push('⚔️ 대장간 → 영주성까지 길을 이으면 무구가 창고로 모입니다.');
  if (rawNoRoute) out.push('🌾 농장·광산이 가공 시설과 연결되지 않았습니다.');
  if (nostaff) out.push(`👤 인력이 부족한 시설 ${nostaff}곳 — 영지민을 모집하거나 시설을 <kbd>C</kbd>로 중지하세요.`);
  if (state.pop >= state.popCap && state.popCap < getMaxPopCap()) out.push('🏠 인구가 한도에 찼습니다. 주택을 지으세요.');
  if (state.raidsEnabled && state.wallHp < 400) out.push('🧱 성벽이 약합니다. 수리하거나 병사를 늘리세요.');
  if ((state.stone || 0) < REPAIR_STONE && !buildingsList.some(e => e.b.type === 'quarry') && (state.wave >= 3 || state.wallHp < wallMax())) out.push(`${STONE_ICON} 돌이 모자랍니다. <b>채석장</b>(G)을 지으세요 — 성벽 수리·돌길에 돌이 듭니다.`);   // v3.11
  if (!hasMarket()) out.push(marketConditions().built ? '💰 시장에 영지민이 배정되지 않아 교역할 수 없습니다.' : '💰 시장이 없습니다. 시장을 지어야 교역할 수 있습니다.');
  if (!state.starving && foodTotal() < foodNeed() * 4 && buildingsList.every(e => e.b.type !== 'coop' && e.b.type !== 'pigsty')) out.push('🐔 식량이 빠듯합니다. <b>양계장</b>·<b>돼지 농장</b>을 지어 달걀·고기를 보태세요.');
  if (!state.research && TECHS.some(t => techState(t) === 'available' && canAfford(t.cost))) out.push('🔬 연구할 수 있는 기술이 있습니다. <kbd>T</kbd>');
  if (warEligible()) out.push(rivalFinalNext() ? `⚔️ <b>결전</b>을 치를 수 있습니다 — ${rivalDef().name}의 영지 (승리 가능성 약 ${Math.round(rivalBattleChance() * 100)}%)` : '⚔️ <b>영지전</b>을 시작할 수 있습니다!');
  if (rivalAlive() && !expBlock() && armyPower() >= expTarget()) out.push(`🗡️ <b>기습 원정</b>으로 ${rivalDef().short}을 약하게 만들 수 있습니다 (영지 탭 · 승리 확정)`);   // v3.12
  if (colonizeEligible()) out.push('⛵ <b>신대륙 개척</b>을 떠날 수 있습니다! (영지 지도 E)');
  else if (colonyNext() && hasTech('longnav') && !hubPort()) out.push('⚓ 신대륙으로 가려면 옛 대륙 바닷가에 <b>항구</b>(<kbd>Shift</kbd>+<kbd>,</kbd>)를 지으세요.');
  else if (colonyNext() && hubPort() && fleet().liner < 1 && !(state.shipyard || []).length) out.push('🛳️ 항구를 눌러 <b>여객선</b>을 건조하세요 — 신대륙 개척에 필요합니다.');
  if (!out.length) out.push(`<span class="good">✔ 영지가 안정적으로 운영 중입니다.</span> 생산을 늘려 ${warCondText()}을 모으세요.`);
  return out.slice(0, 5);
}

let lastAdvice = '';
let techSig = '';
function updateUI(force) {
  const $ = id => document.getElementById(id);
  const R = rates();
  for (const k of ['gold', ...GOODS]) {
    if (FOOD_VALUE[k] || !$('res-' + k)) continue;   // 빵·달걀·고기는 식량 칸 하나로 묶음 · 판자·화약은 목재·무구 칸 아래 줄
    $('res-' + k).textContent = Math.floor(state[k]).toLocaleString();
    const el = $('rate-' + k), x = R[k];
    if (!x) { el.textContent = '—'; el.className = 's'; }
    else { const n = Math.round(x.net); el.textContent = `${n >= 0 ? '+' : ''}${n}/분`; el.className = 's ' + (n > 0 ? 'up' : n < 0 ? 'down' : ''); }
  }
  if (isEarlyModern()) {   // 초기 근대: 목재 칸 아래 판자, 무구 칸 아래 화약
    $('rate-wood').innerHTML = `${PLANK_ICON}판자 ${Math.floor(state.plank)}`; $('rate-wood').className = 's';
    $('rate-gear').innerHTML = `${POWDER_ICON}화약 ${Math.floor(state.powder)}`; $('rate-gear').className = 's';
  }
  renderEarlyModern();
  renderEM2(); renderEM3(); renderRivalPanel();
  $('res-pop').textContent = state.pop;
  $('res-pop-cap').textContent = ` / ${state.popCap}`;
  $('res-workers').textContent = `유휴 ${unassignedWorkers()} · 필요 ${workerDemand()}`;
  $('res-army').textContent = state.musket ? `${state.army}·🔫${state.musket}` : state.cavalry ? `${state.army}·🐎${state.cavalry}` : state.army;
  $('res-wall-hp').textContent = Math.max(0, state.wallHp);
  $('wall-bar').style.width = `${state.wallHp / wallMax() * 100}%`;
  const canRepair = state.wallHp < wallMax() && state.gold >= REPAIR_COST && (state.stone || 0) >= REPAIR_STONE && !state.gameOver;
  $('btn-repair-wall').disabled = !canRepair; $('btn-repair-wall').title = `금화 ${REPAIR_COST} · 돌 ${REPAIR_STONE} → HP +${repairAmount()}`;
  $('btn-repair-wall2').disabled = !canRepair;
  $('wall-sub').innerHTML = `💰 ${REPAIR_COST} ${STONE_ICON}${REPAIR_STONE} → HP +${repairAmount()}`;
  $('res-food').textContent = Math.floor(foodTotal()).toLocaleString();
  $('food-mix').textContent = FOOD_ORDER.slice().sort((a, b) => ['bread', 'egg', 'meat'].indexOf(a) - ['bread', 'egg', 'meat'].indexOf(b)).map(k => `${RES[k].icon}${Math.floor(state[k])}`).join(' ');
  $('chip-food').classList.toggle('alert', state.starving);
  $('chip-wall').classList.toggle('alert', state.raidsEnabled && state.wallHp > 0 && state.wallHp < 250);

  // 상태 줄
  if (state.raidsEnabled) {
    const ri = raidInfo();
    $('wave-info').textContent = inGrace() ? `🕊️ 유예 Wave ${state.wave}/${GRACE_WAVES} · ${Math.ceil(state.waveTimer)}초` : `${ri.rival ? '🏴 라이벌 침공' : ri.strong ? '⚠️ 대습격' : '⚔️'} Wave ${state.wave}${ri.icon ? ` · ${ri.icon} ${ri.name}` : ''} · ${Math.ceil(state.waveTimer)}초`;
    $('wave-pill').classList.toggle('strong', !inGrace() && ri.strong);
    $('wave-pill').title = inGrace() ? `초반 유예 — Wave ${GRACE_WAVES + 1}부터 습격` : `다음 습격 전투력 약 ${ri.power} (기본 ${ri.base}${ri.notes.length ? ' · ' + ri.notes.join(' · ') : ''})\n우리 전투력 ${armyPower()} · 성벽 ${Math.max(0, state.wallHp)}/${wallMax()}\n${STRONG_EVERY}웨이브마다 대습격(×${STRONG_MULT}, ${STRONG_BYPASS * 100}%는 성벽을 넘어옴, 전리품 2배) · 눈 오는 날 ×0.7 · 비 오는 날 ×0.85`;
    $('wave-bar').style.width = `${(1 - state.waveTimer / WAVE_INTERVAL) * 100}%`;
  } else { $('wave-info').textContent = '🕊️ 평화 모드 (습격 없음)'; $('wave-bar').style.width = '0%'; }
  $('starve-pill').style.display = state.starving ? 'flex' : 'none';
  if (state.starving) { $('starve-text').textContent = `기아 ${Math.floor(state.starveTimer)}/${STARVE_LIMIT}초`; $('starve-bar').style.width = `${state.starveTimer / STARVE_LIMIT * 100}%`; }
  updateWeatherUI();
  $('food-text').textContent = `식량 ${foodNeed().toFixed(1)}${seasonsOn() && calendar().season.id === 'winter' ? '⛄' : ''}/15초 · 다음 소비 ${Math.ceil(FOOD_INTERVAL - state.foodConsumeTimer)}초`;
  if (state.research) {
    const t = TECH_BY_ID[state.research.id];
    $('research-text').textContent = `${t.icon} ${t.name} ${Math.ceil(t.time - state.research.progress)}초`;
    $('research-bar').style.width = `${state.research.progress / t.time * 100}%`;
  } else { $('research-text').textContent = Object.keys(state.tech).length >= TECHS.length ? '모든 기술 완료' : '연구 없음 (T)'; $('research-bar').style.width = '0%'; }
  $('btn-war').style.display = warEligible() || colonizeEligible() ? 'flex' : 'none';
  { const t = colonyNext() ? '⛵ 신대륙 개척' : rivalFinalNext() ? '⚔️ 결전' : '⚔️ 영지전'; if ($('btn-war').textContent !== t) $('btn-war').textContent = t; }   // v3.10

  // 건설 버튼 상태
  for (const key of BUILD_ORDER) {
    const btn = $('tool-' + key);
    if (!btn) continue;
    const reason = buildBlockReason(key);
    btn.classList.toggle('cant', !!reason && !btn.classList.contains('locked'));
    btn.title = reason ? `건설 불가: ${reason}` : `${BUILDINGS[key].name} — 단축키 ${BUILDINGS[key].key}`;
  }
  // 영지 탭
  $('st-pop').textContent = `${state.pop} / ${state.popCap}`;
  $('st-army').textContent = state.cavalry || state.musket ? `${state.army} (${armyMixText()})` : state.army;
  if ($('btn-cav')) { const cc = canRecruitCavalry() && unassignedWorkers() >= 1; $('btn-cav').disabled = !cc; $('btn-cav5').disabled = !cc; $('cav-power').textContent = fmtPow(armyPower()); if ($('cav-cost')) $('cav-cost').textContent = `🐴 ${CAVALRY.horse} · ⚔️ ${CAVALRY.gear} · 🍽️ ${CAVALRY.food} · 💰 ${cavGold()} / 명`; }
  $('st-staff').textContent = `${Math.min(availableWorkers(), workerDemand())} / ${workerDemand()}`;
  $('st-idle').textContent = unassignedWorkers();
  const cp = canRecruitPeasant(), cs = canRecruitSoldier();
  $('btn-peasant').disabled = !cp; $('btn-peasant5').disabled = !cp; $('btn-peasantmax').disabled = !cp;
  $('btn-soldier').disabled = !cs; $('btn-soldier5').disabled = !cs || unassignedWorkers() < 1; $('btn-soldiermax').disabled = !cs || unassignedWorkers() < 1;
  // 교역 탭
  const mk = hasMarket();
  $('market-state').innerHTML = mk ? '<span class="good">시장 운영 중</span>' : '<span class="warn">비활성</span>';
  const mc = marketConditions(), ck = (v, t) => `<span class="${v ? 'good' : 'warn'}">${v ? '✔' : '✖'} ${t}</span>`;
  const mcHtml = `<b>시장 활성화 조건</b> ${ck(mc.built, '시장 건설')} · ${ck(mc.staffed, '시장에 영지민 1명 배정')} <span class="muted">(길 연결 불필요 — 중앙 재고로 거래)</span><br>
    <b>자동 판매</b> ${ck(mc.writing, '문자와 장부 연구')} <span class="muted">· 보호량 초과분만 매초 최대 5개</span>`;
  if ($('market-cond').innerHTML !== mcHtml) $('market-cond').innerHTML = mcHtml;
  for (const k of LIVESTOCK) {
    const h = $('lv-have-' + k); if (!h) continue;
    h.textContent = Math.floor(state[k]);
    $('buy-' + k).disabled = !mk || state.gold < buyPrice(k) * (k === 'horse' ? 1 : 5);
    $('hire-' + k).disabled = !canHire(k);
  }
  for (const k of GOODS) {
    const have = $('sell-have-' + k); if (!have) continue;
    have.textContent = Math.floor(state[k]);
    $('sell5-' + k).disabled = !mk || state[k] < 5;
    $('sellS-' + k).disabled = !mk || state[k] - (+state.policy.reserve[k] || 0) < 1;
  }
  const adv = computeAdvice().map(x => `<li>${x}</li>`).join('');
  if (adv !== lastAdvice) { $('advice-list').innerHTML = adv; lastAdvice = adv; }
  refreshInspector();
  if (openModalId === 'report') renderReport();
  if (openModalId === 'tech') { const sig = TECHS.map(t => techState(t) + canAfford(t.cost)).join() + !!state.research + techTab; if (sig !== techSig) renderTech(); else refreshTechProgress(); }
}
