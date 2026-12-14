
// ── 모달 ───────────────────────────────────────────────
let openModalId = null;
function openModal(id) {
  document.querySelectorAll('#veil .modal').forEach(m => m.style.display = 'none');
  const m = document.getElementById('modal-' + id);
  if (!m) return;
  openModalId = id;
  ({ overview: renderOverview, report: renderReport, tech: renderTech, help: renderHelp, settings: renderSettings, patch: renderPatchModal })[id]?.();
  m.style.display = 'block';
  document.getElementById('veil').classList.add('show');
  hideTip();
}
function closeModal() {
  openModalId = null;
  document.getElementById('veil').classList.remove('show');
  document.querySelectorAll('#veil .modal').forEach(m => m.style.display = 'none');
}
function toggleModal(id) { if (openModalId === id) closeModal(); else openModal(id); }
const xBtn = '<button class="x" onclick="closeModal()">닫기 Esc</button>';

function renderOverview() {
  const counts = Array.from({ length: MAX_ESTATES }, () => ({ fac: 0, run: 0, house: 0, road: 0, wh: 0 }));
  for (const e of buildingsList) {
    const i = estateIndexAt(e.c, e.r); if (i < 0) continue;
    const t = e.b.type, k = counts[i];
    if (WORKER_BUILDING_TYPES.has(t)) { k.fac++; if (facilityStatus.get(e.b) === 'ok' || facilityStatus.get(e.b) === 'wait') k.run++; }
    else if (t === 'house') k.house++; else if (t === 'belt') k.road++; else if (t === 'warehouse') k.wh++;
  }
  const cells = [];
  for (let gy = 0; gy < WORLD_N; gy++) for (let gx = 0; gx < WORLD_N; gx++) {
    const i = ESTATE_POSITIONS.findIndex(([a, b]) => a === gx && b === gy);
    const k = counts[i];
    if (i < 0) { cells.push('<div></div>'); continue; }
    if (i < state.estates) cells.push(`<div class="estate" onclick="closeModal();focusEstate(${i})"><h5>${isNewWorld(i) ? '🌎' : '🏰'} ${ESTATE_NAMES[i]}</h5>
      <div>🏭 생산 시설 ${k.fac} (가동 ${k.run})<br>🏠 주택 ${k.house} · 📦 창고 ${k.wh}<br>🛤️ 길 ${k.road}칸</div>
      <div class="muted" style="margin-top:4px">클릭: 이 영지로 이동</div></div>`);
    else if (rivalAlive() && rival().idx === i) cells.push(`<div class="estate locked ${i === state.estates ? 'next' : ''}" style="border-color:#a3473b"><h5>🏴 ${ESTATE_NAMES[i]}</h5><div><b class="bad">라이벌 ${rivalDef().name}</b><br>전투력 ${rivalPow()} · 우리 ${fmtPow(armyPower())}<br>${i === state.estates ? '<b class="amber">다음 영지전 = 결전</b>' : `다음 침공 Wave ${nextRivalWave() ?? '—'}`}</div></div>`);
    else cells.push(`<div class="estate locked ${i === state.estates ? 'next' : ''}"><h5>${isNewWorld(i) ? '🌊' : '🌲'} ${ESTATE_NAMES[i]}</h5><div>${i === state.estates ? (isNewWorld(i) ? '<b class="amber">다음 신대륙 개척 대상</b><br>여객선이 도착하면 이 땅을 얻습니다.' : '<b class="amber">다음 영지전 대상</b><br>승리 시 이 땅을 얻습니다.') : isNewWorld(i) ? '바다 건너 신대륙 (항로로만)' : `미개척 (${i + 1}번째 영지)`}</div></div>`);
  }
  const req = warReq(), reqRows = Object.entries(req).map(([k, v]) => {
    const have = Math.floor(state[k] || 0), lab = k === 'pop' ? '👥 인구' : `${RES[k].icon} ${RES[k].name}`;
    return `<span>${lab}</span><div class="pbar"><i style="width:${Math.min(1, have / v) * 100}%;background:${k === 'pop' ? '#8cc4ff' : '#f0c45c'}"></i></div><span>${have.toLocaleString()} / ${v.toLocaleString()}</span>`; }).join('');
  document.getElementById('modal-overview').innerHTML = `<h2>🗺️ 영지 지도 ${xBtn}</h2>
    <div class="sub">상위 지도 — 영지를 클릭하면 해당 영지(하위 지도)로 이동합니다. 보유 ${state.estates}/${MAX_ESTATES}</div>
    <div class="grid3" style="grid-template-columns:repeat(${WORLD_N},1fr)">${cells.join('')}</div>
    ${colonyNext() ? colonyCardHTML() : `<div class="card" style="margin-top:14px"><h4 style="color:var(--gold);margin-bottom:8px">⚔️ 영지전 조건 <small class="muted">(${currentEra().name} — 시대가 바뀔수록 늘어남 · 금화 외 자원은 출정 때 소모)</small></h4>
      <div style="display:grid;grid-template-columns:90px 1fr 110px;gap:6px 10px;align-items:center;font-size:12px">
        ${reqRows}
      </div>
      <button class="btn2 red" style="width:100%;margin-top:10px" ${warEligible() ? '' : 'disabled'} onclick="openWarModal()">${rivalFinalNext() ? `⚔️ 결전 — ${rivalDef().name} (승리 가능성 약 ${Math.round(rivalBattleChance() * 100)}%)` : `⚔️ 영지전 시작 (승리 확률 ${(warWinChance() * 100).toFixed(2)}%)`}</button>
    </div>`}`;
}

function sparkline(cv, data, color, label) {
  const w = cv.clientWidth || 220, h = cv.clientHeight || 90;
  cv.width = w * DPR; cv.height = h * DPR;
  const g = cv.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.clearRect(0, 0, w, h);
  g.font = '11px sans-serif'; g.fillStyle = '#a99d8a'; g.textBaseline = 'top';
  g.fillText(label, 8, 6);
  if (data.length < 2) { g.fillText('데이터 수집 중… (5초마다 기록)', 8, 40); return; }
  const min = Math.min(...data), max = Math.max(...data), span = Math.max(1, max - min);
  const px = i => 8 + i / (data.length - 1) * (w - 16), py = v => h - 10 - (v - min) / span * (h - 34);
  g.strokeStyle = color; g.lineWidth = 2; g.lineJoin = 'round';
  g.beginPath(); data.forEach((v, i) => i ? g.lineTo(px(i), py(v)) : g.moveTo(px(i), py(v))); g.stroke();
  g.fillStyle = color; g.beginPath(); g.arc(px(data.length - 1), py(data[data.length - 1]), 3, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f1e7d3'; g.textAlign = 'right'; g.font = 'bold 12px sans-serif';
  g.fillText(Math.floor(data[data.length - 1]).toLocaleString(), w - 8, 5);
  g.textAlign = 'left'; g.font = '10px sans-serif'; g.fillStyle = '#7d7265';
  g.fillText(`최소 ${Math.floor(min)} · 최대 ${Math.floor(max)}`, 8, 20);
}
let reportBuiltAt = 0;
function renderReport() {
  const el = document.getElementById('modal-report');
  if (openModalId === 'report' && el.dataset.built && performance.now() - reportBuiltAt < 900) return;
  reportBuiltAt = performance.now();
  const R = rates();
  const f = v => v == null ? '—' : v.toFixed(1);
  const rows = ['wheat', 'bread', 'egg', 'meat', 'ore', 'gear', 'horse', 'gold'].map(k => {
    const x = R[k];
    const net = x ? x.net : null;
    return `<tr><td>${RES[k].icon} ${RES[k].name}</td><td>${Math.floor(state[k]).toLocaleString()}</td><td class="good">${x ? '+' + f(x.prod) : '—'}</td><td class="warn">${x ? '−' + f(x.cons) : '—'}</td><td class="${net > 0 ? 'good' : net < 0 ? 'warn' : ''}">${net == null ? '—' : (net >= 0 ? '+' : '') + f(net)}</td></tr>`;
  }).join('');
  const types = ['farm', 'watermill', 'windmill', 'bakery', 'coop', 'pigsty', 'mine', 'smithy', 'stable', 'market', 'lumber', 'quarry', 'monastery', ...(isEarlyModern() ? ['sawmill', 'powdermill', 'printshop', 'drillground', 'foundry'] : [])];
  const fac = types.map(t => {
    const c = { n: 0, ok: 0, nostaff: 0, paused: 0, wait: 0, noroute: 0 };
    for (const e of buildingsList) if (e.b.type === t) { c.n++; const s = facilityStatus.get(e.b); if (c[s] !== undefined) c[s]++; }
    return `<tr><td>${BUILDINGS[t].icon} ${BUILDINGS[t].name}</td><td>${c.n}</td><td class="good">${c.ok}</td><td>${c.wait || ''}</td><td class="${c.noroute ? 'amber' : ''}">${c.noroute || ''}</td><td class="${c.nostaff ? 'warn' : ''}">${c.nostaff || ''}</td><td>${c.paused || ''}</td></tr>`;
  }).join('');
  const inTransit = items.length;
  let stacked = 0; for (const e of buildingsList) for (const k of GOODS) stacked += +e.b[k + 'Stack'] || 0;
  el.innerHTML = `<h2>📊 생산 통계 ${xBtn}</h2>
    <div class="sub">최근 1분 기준 분당 수치 · 게임 시간 ${fmtTime(state.time)} · 운송 중 ${inTransit}개 · 시설 보관 ${Math.floor(stacked)}개</div>
    <table><tr><th>자원</th><th>보유</th><th>생산/분</th><th>소비/분</th><th>순변화/분</th></tr>${rows}</table>
    <div class="charts"><canvas id="ch-gold"></canvas><canvas id="ch-bread"></canvas><canvas id="ch-pop"></canvas></div>
    <h4 style="color:var(--gold);margin:16px 0 6px">👥 인구와 식량</h4>
    <table><tr><th>항목</th><th>값</th></tr>
      <tr><td>인구 / 한도</td><td>${state.pop} / ${state.popCap} (최대 ${getMaxPopCap()})</td></tr>
      <tr><td>병사 · 노동 가능</td><td>${state.army} · ${availableWorkers()}</td></tr>
      <tr><td>시대</td><td>${currentEra().icon} ${currentEra().name}</td></tr>
      <tr><td>병종 · 전투력</td><td>${armyMixText()} · ${fmtPow(armyPower())}</td></tr>
      <tr><td>시설 필요 인력 · 유휴</td><td>${workerDemand()} · ${unassignedWorkers()}</td></tr>
      <tr><td>식량 소비</td><td>15초마다 식량 ${foodNeed().toFixed(1)} (분당 ${(foodNeed() * 4).toFixed(1)}) · 달걀 → 빵 → 고기 순</td></tr>
      <tr><td>보유 식량</td><td>${foodTotal().toFixed(1)} <span class="muted">(🥚×0.5 · 🍞×1.5 · 🍖×2 · 약 ${Math.floor(foodTotal() / foodNeed() * 15)}초분)</span></td></tr>
      <tr><td>기아 상태</td><td class="${state.starving ? 'warn' : 'good'}">${state.starving ? `기아 ${Math.floor(state.starveTimer)}/${STARVE_LIMIT}초` : '정상'}</td></tr></table>
    <h4 style="color:var(--gold);margin:16px 0 6px">🏭 시설 가동 현황</h4>
    <table><tr><th>시설</th><th>수</th><th>가동</th><th>원료 대기</th><th>경로 없음</th><th>인력 부족</th><th>중지</th></tr>${fac}</table>`;
  el.dataset.built = '1';
  const S = stats.samples;
  requestAnimationFrame(() => {
    const g = document.getElementById('ch-gold'); if (!g) return;
    sparkline(g, S.map(s => s.gold).concat([state.gold]), '#f0c45c', '💰 금화 (최근 10분)');
    sparkline(document.getElementById('ch-bread'), S.map(s => s.bread).concat([state.bread]), '#e39b5a', '🍞 빵');
    sparkline(document.getElementById('ch-pop'), S.map(s => s.pop).concat([state.pop]), '#8cc4ff', '👥 인구');
  });
}

function renderTech() { renderTechTree(); }   // v3.9 스킬 트리 (game12)
function refreshTechProgress() {
  const p = document.getElementById('tech-prog');
  if (p && state.research) p.style.width = `${state.research.progress / TECH_BY_ID[state.research.id].time * 100}%`;
}

function renderHelp() {
  const K = [
    ['1 – 8', '시설 선택 (길·농장·빵집·광산·대장간·시장·주택·창고)'], ['Shift + 1 – 9 · 0 · - · =', '양계장 · 돼지 농장 · 마구간 · 벌목장 · (초기 근대) 풍차 제재소 · 화약 공방 · 인쇄소 · 감자 농장 · 양 목장 · 직조 공방 · 군사 훈련장 · 대포 주조소'], ['9 / 0', '자동 도로 / 철거 도구'], ['G · U · I · O', '채석장 · 물레방아 · 풍차 · 수도원 (v3.11)'], ['/', '건설 탭 시설 검색 (이름·초성 · Enter 선택 · Esc / 빈칸 Backspace 닫기)'],
    ['Q', '선택·건설 모드 해제 → 조사 모드'], ['1 (길 선택 중)', '길 등급 전환: 흙길 → 돌길 → 포장도로 (속도 ×1.0 / ×1.4 / ×1.8) · 기존 길 위로 끌면 업그레이드'], ['1 (자동 도로 중)', '자동 도로가 까는 길 등급 전환 (기본 흙길)'], ['Esc', '창 닫기 · 건설 모드 해제'], ['B', '전체 소리 켜기/끄기 (설정에서 배경음·환경음 따로 조절)'],
    ['E', '영지 지도 (상위 지도)'], ['R', '생산 통계'], ['T', '기술 발전도'], ['H / F1', '도움말'],
    ['Z / C', '커서 위치 시설 배정 우선순위 ▲ / ▼ (최저 = 가동 중지)'], ['Shift + Z / C', '가공·축산 시설의 원료(밀·철광석) 받는 우선순위 ▲ / ▼'], ['X', '커서 위치 시설 철거'],
    ['Shift + [ · ] · \\', '(계몽 시대) 성당 · 격납고 · 도서관'], ['Shift + ; · \'', '교량 · 가교 (강 위)'], ['Shift + ,', '(계몽 시대) 항구 — 바닷가'],
    ['M', '선택한 시설 이동'], ['L', '물류 경로 표시'], ['F / Home', '선택 시설로 / 처음 화면으로'],
    ['W A S D · 방향키', '지도 이동'], ['마우스 휠', '확대 / 축소'], ['📱 터치', '한 손가락 이동·탭 선택 · 두 손가락 확대 · 시설은 같은 자리 두 번 탭 · ☰ 메뉴'], ['좌클릭 드래그', '지도 이동 (길·철거 도구는 연속 설치)'],
    ['우클릭', '도구 취소 → 선택 해제'], ['Space / P', '일시정지'], ['N', '즉시 습격'], ['Ctrl + S', '빠른 저장 (브라우저)']
  ];
  document.getElementById('modal-help').innerHTML = `<h2>❔ 조작법 <button class="btn2" style="flex:0 0 auto;width:auto;padding:4px 10px;margin-left:auto;font-size:13px" onclick="openModal('patch')">📜 패치노트</button>${xBtn.replace('class="x"', 'class="x" style="margin-left:0"')}</h2>
    <div class="sub">단축키는 Civilio v0.1.12.1 배치(Q/E/R/T/Z/C/X/WASD)를 따릅니다. 원본의 R(회전)은 길이 방향과 무관하게 연결되므로 통계 키로 바뀌었습니다.</div>
    <div class="help-grid">${K.map(([k, d]) => `<div><kbd>${k}</kbd><span>${d}</span></div>`).join('')}</div>
    <h4 style="color:var(--gold);margin:16px 0 6px">게임 규칙 요약</h4>
    <div class="controls-tip">• 농장 → 빵집, 광산 → 대장간을 <b>길</b>로 잇고, 빵집·대장간 → <b>영주성/창고</b>를 이으면 생산품이 중앙 재고로 모입니다.<br>
    • 시설은 영지민 1명씩 필요합니다. 인력이 모자라면 <b>식량(농장·빵집) → 광산 → 대장간 → 시장</b> 순으로 배정됩니다. <kbd>Z</kbd>/<kbd>C</kbd>로 시설별 우선순위를 조정하세요.<br>
    • 15초마다 인구 10명당 <b>식량 1</b>을 먹습니다. 식량 가치: 🥚 달걀 0.5 · 🥔 감자 1.2 · 🍞 빵 1.5 · 🍖 고기 2 (달걀부터 소비). 부족하면 <b>기아</b> 상태가 되고, 60초 동안 회복되지 않으면 영지민 1명이 떠납니다 (최소 ${MIN_POP}명 보장). 식량이 다시 충분해지면 기아 타이머가 초기화됩니다.<br>
    • <b>시장</b>은 시장을 짓고 영지민 1명이 배정되면 활성화됩니다(길 연결 불필요). 판매 외에 🥚🍖🐴 축산물을 <b>금화로 구매</b>하거나 <b>영지민과 교환</b>할 수 있습니다.<br>
    • <b>${WOOD_ICON} 목재</b>: <b>벌목장</b>은 숲(잠긴 땅)에서 2칸 이내에만 지을 수 있고 4초마다 목재 1을 영주성·창고로 보냅니다. 주택·대장간·시장·창고·축산 시설을 지을 때 목재가 듭니다.<br>
    • <b>${STONE_ICON} 돌</b>: <b>채석장</b>(G)이 5초마다 돌 1을 캡니다. 성벽 수리(💰${REPAIR_COST} + 돌 ${REPAIR_STONE}) · 돌길(칸마다 돌 1) · 포장도로(돌 2) · 석공술 · 수도원 · 풍차에 씁니다.<br>
    • <b>${FLOUR_ICON} 방앗간</b>: <b>물레방아</b>(U)는 영지 사이 <b>강가에만</b>(2×2 중 한 줄이 강 위) 짓고 밀 2 → 밀가루 2 (3초), <b>풍차</b>(I)는 어디든 짓지만 5초. 빵집은 밀가루 1로 빵 1을 굽고(4초), 밀가루가 없으면 예전처럼 밀 2로 빵 1. 빻을 때마다 <b>영주 사용료</b> 금화 +1.<br>
    • <b>✝️ 수도원</b>(O, 영지마다 1곳): 연구 속도 +5% · 초기 근대부터 민심 +0.5. 계몽 시대 <b>성당</b>은 수도원이 있어야 지을 수 있습니다.<br>
    • <b>🌾 장원 지대</b>: 웨이브마다 그동안 만든 생산물 가치(시장가)의 10%를 금화로 거둡니다. 민심에는 영향이 없습니다.<br>
    • <b>사료</b>: 양계장(밀 1 → 달걀 2) · 돼지 농장(밀 2 → 고기 1) · 마구간(밀 2 → 말 1)은 밀을 먹습니다. 밀 농장의 밀은 길로 닿는 가공 시설 중 원료가 덜 쌓인 가까운 곳으로 갑니다.<br>
    • 45초마다 도적단이 습격합니다. 단, 시작 후 Wave 1~${GRACE_WAVES}은 <b>초반 유예</b>로 습격이 없습니다. 성벽이 먼저 피해를 받고, 성벽이 무너지면 병사가 싸웁니다. 서 있는 성벽은 석공이 조금씩 저절로 보수합니다(초당 0.4). <b>10웨이브마다 대습격</b>(전투력 ×2, 그중 40%는 성벽을 넘어 병사와 직접 싸움, 전리품 2배)이 오며 한 웨이브 전부터 예고됩니다. 눈 오는 날엔 습격이 약해지고(×0.7), 비 오는 날도 조금 약해집니다(×0.85). 습격 직전부터 잠시 영주성이 불타는 공성 모습으로 바뀝니다. (설정에서 평화 모드 가능)<br>
    • <b>계절</b>: 하루 30초, 계절 5일. 밀 농장은 🌸봄 ×1.0 · 🌞여름 ×1.1 · 🍂가을 ×1.25 · ⛄겨울 ×0.8 (겨울엔 식량 소비도 +20%). <b>날씨</b>: 기본은 ☀️ 맑음, 가끔 🌧️ 비(밀 농장 +20% · 흙길 운반 ×0.8)나 겨울엔 ❄️ 눈(밀 농장 −25% · 운반 ×0.85, 흙길 ×0.7)이 잠시 내립니다. 돌길·포장도로는 궂은 날씨에 강합니다. 설정에서 끌 수 있습니다.<br>
    • <b>🐎 기병</b>: 말 1 · 무구 3 · 식량 6 · 금화(기본 200, <b>마구간·철광산·대장간 1곳마다 -10</b>, 최저 40)로 징집하는 병사로, 습격 방어와 영지전에서 <b>전투력 2배</b>로 계산됩니다. 모집·징집 비용의 식량은 달걀·빵·고기 아무거나 식량 가치로 냅니다.<br>
    • <b>⚓ 초기 근대</b>: 판자·화약·화승총병·세금·국채, <b>⭐ 별 모양 요새</b>(능보식 요새 연구 후 <b>영주성 클릭 → ⬆️ 업그레이드</b>)에 더해 🥔 <b>감자 농장</b>(겨울에 강한 식량) · 🐑 <b>양 목장</b>과 🧶 <b>선대제</b>(유휴 영지민이 양모 → 직물, 겨울 2배) · <b>직조 공방</b> · <b>고급 주택</b>(인구 +25, 직물 10) · 🚢 <b>중상주의</b>(교역 탭: 수출 계약 · 수입 관세). <b>😊 민심</b>(높을수록 좋음 · 세금·빚·굶주림↓ · 인쇄소·성당↑)이 50 이하면 <b>반란군</b>, 75를 넘으면 <b>용병단</b>이 화승총을 들고 오며, 🎯 <b>군사 훈련장</b>(전투력 +10%/곳) · 💣 <b>대포 주조소</b>(영주성 포대가 먼저 쏨) · 🎩 <b>용병 고용</b> · 🧥 <b>군복</b>(직물)으로 맞섭니다. 별 모양 요새가 없으면 성벽 피해가 1.5배입니다. 적의 약 25%는 기병이라 창병 1명이 적 기병 전투력 0.5를 막습니다.<br>
    • <b>🔓 단계 해금</b> (v3.13, 봉건 시대): 처음엔 기본 시설(길·밀 농장·빵집·철광산·대장간·시장·주택·벌목장·물레방아·풍차)만 건설 칸에 보이고, 나머지는 빈칸(？)입니다. <b>🐖 축산</b>(양계장·돼지 농장·마구간): 밀 농장 3 · 방앗간 1 · 빵집 1 / <b>🪨 석재</b>(채석장): 벌목장 1 · 주택 4 / <b>✝️ 신앙</b>(수도원): 저장시설 · 문자와 장부 연구. 창고 등은 연구로 열립니다. 한 번 열린 단계는 닫히지 않고, 초기 근대부터는 모두 열려 있습니다. 건설 칸 위 '🔓 다음 해금' 카드에서 진행을 봅니다.<br>
    • <b>🏴 라이벌 영주</b> (v3.12): 봉건 시대엔 <b>남동 영지</b>에 흑기사 볼드윈 경, 초기 근대엔 <b>남동 변경</b>에 철혈 백작 레오폴트가 있습니다. 시대 초반엔 나보다 강하지만 교차점(봉건 Wave 22) 뒤로는 내 성장의 65%만큼만 자랍니다. <b>15·25·35… 웨이브</b>(대습격과 엇갈려 10웨이브마다)엔 도적단 대신 라이벌이 쳐들어오고(봉건 기사단은 보병이 많을수록 유리), 막으면 라이벌 -6% · 못 막으면 +5%. <b>기습 원정</b>(시대 시작 + 20웨이브부터, 5웨이브마다)은 무작위 없이 우리 전투력 ≥ 상대 출격 병력(라이벌 ×0.8)이면 승리합니다. 그 시대 <b>마지막 영지전은 결전</b> — 전투력 대결(라이벌 ×1.1 성 방어, 전장 변수 ±15%)과 전투 장면으로 치릅니다. 영지 탭의 '라이벌 영주' 칸에서 상황을 봅니다.<br>
    • <b>시장 단가</b>는 일하는 시장이 2곳 이상이면 1곳당 +5% (최대 +15%) 오릅니다.<br>
    • ${warCondText()}을 모으면 <b>영지전</b>으로 새 영지를 얻습니다. 그 시대 영지를 모두 얻으면 <b>시대 연구</b> → <b>모든 시설 개량</b> → 다음 시대로 넘어갑니다 (봉건 3×3 → 초기 근대 4×4 → 계몽 5×5).<br>
    • <b>🌉 강과 다리</b>: 영지 사이의 강에는 🛶 가교(흙길 가능·느림)나 🌉 교량(포장도로·토목 공학)을 놓아 길을 이을 수 있습니다.<br>
    • <b>🌎 신대륙 (계몽 시대)</b>: 바다 건너 신대륙 9곳은 영지전이 아니라 <b>신대륙 개척</b>으로 얻습니다 — 옛 대륙 바닷가에 ⚓ 항구 → 🛳️ 여객선 건조 → 영지 지도(E)에서 출항. 신대륙 물자는 식민지 창고에 쌓였다가 여객선이 본국으로 실어 옵니다. 신대륙까지 모두 차지하면 왕국이 완성됩니다.</div>`;
}

function renderSettings() {
  document.getElementById('modal-settings').innerHTML = `<h2>⚙️ 설정 ${xBtn}</h2><div class="sub">게임 진행 방식과 편의 기능 · ⏸ 설정창이 열려 있는 동안 게임이 멈춥니다</div>
    <div class="toggle lang-row"><div><b><span data-noi18n>🌐 Language</span>${I18N.lang === 'en' ? '' : ' · 언어'}</b><small>메뉴·툴팁·연구·건물 이름 등 화면의 글자를 이 언어로 보여줍니다.</small></div>${langPickerHTML()}</div>
    <label class="toggle"><input type="checkbox" ${state.raidsEnabled ? 'checked' : ''} onchange="setRaids(this.checked)"><div>⚔️ 도적단 습격<small>끄면 평화 모드 — Civilio 방향처럼 위협 없이 생산·물류 설계에 집중합니다.</small></div></label>
    <label class="toggle"><input type="checkbox" ${settings.autosave ? 'checked' : ''} onchange="settings.autosave=this.checked;saveSettings()"><div>💾 자동 저장 (30초마다, 브라우저)<small>${storageOK ? '시작 화면의 "이어하기"로 복구할 수 있습니다.' : '<span class="warn">이 환경에서는 브라우저 저장소를 쓸 수 없습니다.</span>'}</small></div></label>
    <label class="toggle"><input type="checkbox" ${settings.toasts ? 'checked' : ''} onchange="settings.toasts=this.checked;saveSettings()"><div>🔔 화면 알림<small>습격·기아·연구 완료 등 중요한 사건을 화면 위쪽에 띄웁니다.</small></div></label>
    <label class="toggle"><input type="checkbox" ${settings.weatherOn !== false ? 'checked' : ''} onchange="setWeatherOn(this.checked)"><div>🌦️ 날씨·계절 변화<small>🌸봄 → 🌞여름 → 🍂가을 → ⛄겨울이 순환하고(하루 30초 · 계절 5일), 맑음이 기본에 가끔 🌧️ 비(밀 +20%, 흙길 진흙) · ❄️ 눈(겨울만, 밀 −25%, 운반 느려짐)이 내립니다. 끄면 항상 맑음·보정 없음.</small></div></label>
    <label class="toggle"><input type="checkbox" ${unlockCardMode() !== 'hide' ? 'checked' : ''} onchange="setUnlockCard(this.checked ? 'open' : 'hide')"><div>🔓 다음 해금 안내 카드<small>건설 탭 위에 다음 단계 해금 조건을 보여줍니다. 카드의 ▾로 한 줄로 접고, ✕로 옆으로 치울 수 있어요(오른쪽 🔓 탭으로 다시 열기).</small></div></label>
    <h4 style="color:var(--gold);margin:14px 0 6px">🎚️ 소리 <span class="muted" style="font-weight:normal;font-size:11px">— <kbd>B</kbd> 전체 켜기/끄기</span></h4>
    ${soundRow('soundOn', 'masterVol', '🔊', '전체 소리', '모든 소리의 최종 음량')}
    ${soundRow('bgmOn', 'bgmVol', '🎵', '배경음', `지금: ${({ early_modern: 'The New Era (초기 근대)', enlightenment: 'Steam and Light (계몽 시대)' })[currentEra().bgm] || 'CIVILIO — Kingdom Building (봉건 시대)'} · 시대가 바뀌면 곡도 바뀜 (기본 30%)`)}
    ${soundRow('ambOn', 'ambVol', '🌾', '환경음', '일하는 대장간 망치질 · 밀 농장 낫질 · 빵집 오븐 · 광산 광차 — 화면 가운데·확대할수록 크게 · 빗소리·눈바람')}
    ${soundRow('uiOn', 'uiVol', '🔔', '효과음', '버튼 클릭 · 시설 건설/철거 등 조작음')}
    <h4 style="color:var(--gold);margin:14px 0 6px">🧪 테스트</h4>
    <button class="btn2" style="width:100%;margin:4px 0 8px" onclick="closeModal();clearTutGlow();startTutorial()" ${gameStarted ? '' : 'disabled'}>📘 튜토리얼 다시 보기 <small class="muted">(이미 해 둔 단계는 바로 넘어감)</small></button>
    <label class="toggle"><input type="checkbox" ${cheatOn() ? 'checked' : ''} onchange="setCheat(this.checked)"><div>🧪 치트 모드<small>새 시대 테스트용 — 자원이 줄지 않음(소모량 0) · 성벽 고정 · 습격 무적. 켜면 자원 99,999로 채움.</small></div></label>
    ${cheatOn() ? `<div class="cheat-btns">
      <button class="btn2" onclick="cheatFill()">💰 자원 가득</button>
      <button class="btn2" onclick="cheatAllTech()">🔬 모든 연구 완료</button>
      <button class="btn2" onclick="cheatAllEstates();renderSettings()">🗺️ 모든 영지 해금</button>
      <button class="btn2" onclick="cheatUpgradeAll()">⬆️ 모든 시설 개량</button>
      <button class="btn2 blue" onclick="closeModal();cheatNextEra()">⏭️ 다음 시대로</button>
      <button class="btn2" onclick="cheatNextWave()">⚔️ 다음 웨이브 즉시</button>
      <button class="btn2" onclick="setGameSpeed(30)">⏩ 속도 ×30</button>
    </div><div class="muted" style="font-size:11px">현재: ${currentEra().icon} ${currentEra().name} · 영지 ${state.estates}/${MAX_ESTATES} · 판 ${WORLD_N}×${WORLD_N}</div>` : ''}
    <div class="row-btns" style="margin-top:14px"><button class="btn2" onclick="openModal('patch')">📜 패치노트</button><button class="btn2" onclick="closeModal();startTutorial()">📘 튜토리얼 다시 보기</button><button class="btn2 red" onclick="confirmRestartGame()">🔄 처음부터 다시하기</button></div>`;
}
// ── 사운드 (전체 · 배경음 · 환경음 · 효과음 믹서) ─────────────
//  배경음: 사용자 제공 BGM, 게임이 끝날 때까지 무한 반복 (다른 탭에서도 계속 재생 — 시대가 바뀌면 곡을 서서히 교체)
//  효과음: 버튼 클릭 · 시설 건설/철거 등 조작음
//  환경음: 일하는 대장간(망치질)·밀 농장(낫질)·빵집(오븐)·광산(광차) 소리 — 화면 중앙에 가까울수록, 확대할수록 크게 · 좌우 위치에 따라 패닝
const AMBIENT = { smithy: 'anvil', farm: 'scythe', bakery: 'oven', mine: 'orecart' };          // 시설 종류 → 환경음
const AMB_GAIN = { anvil: 0.55, scythe: 1.0, oven: 0.9, orecart: 0.6 };               // 소리별 기본 균형
const snd = { ctx: null, master: null, bgmBus: null, ambBus: null, bgm: { tracks: {}, cur: null, src: null, gain: null, playing: false }, amb: {} };
function sndCtx() {
  if (snd.ctx) return snd.ctx;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  const ctx = snd.ctx = new AC();
  snd.master = ctx.createGain(); snd.master.connect(ctx.destination);
  snd.bgmBus = ctx.createGain(); snd.bgmBus.connect(snd.master);
  snd.ambBus = ctx.createGain(); snd.ambBus.connect(snd.master);
  snd.uiBus = ctx.createGain(); snd.uiBus.connect(snd.master);
  applyVolumes(true);
  ui.loading.click = true; decodeData(SFX_SRC.click).then(x => { ui.buf.click = x; }).catch(() => {});   // 클릭음 미리 준비
  return ctx;
}
// 소리 데이터: 단일 파일판은 data: URI, 웹 배포판은 assets/*.mp3 파일 (캐시됨)
function decodeData(uri) {
  if (!uri.startsWith('data:')) return fetch(uri).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => snd.ctx.decodeAudioData(b));
  const bin = atob(uri.slice(uri.indexOf(',') + 1)), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return snd.ctx.decodeAudioData(u8.buffer);
}
function applyVolumes(instant) {
  if (!snd.ctx) return;
  const t = snd.ctx.currentTime, set = (g, v) => { g.gain.cancelScheduledValues(t); instant ? g.gain.setValueAtTime(v, t) : g.gain.setTargetAtTime(v, t, 0.06); };
  set(snd.master, settings.soundOn ? settings.masterVol : 0);
  set(snd.bgmBus, settings.bgmOn ? settings.bgmVol : 0);
  set(snd.ambBus, settings.ambOn ? settings.ambVol : 0);
  set(snd.uiBus, settings.uiOn ? settings.uiVol : 0);
}
// 효과음 (단발) — 너무 잦으면 건너뜀 (길 드래그 설치 때 '틱틱' 정도로)
const ui = { buf: {}, loading: {}, last: 0 };
function playSfx(key = 'click', vol = 1) {
  if (!settings.soundOn || !settings.uiOn) return;
  if (!SFX_SRC[key]) key = 'click';   // 없는 효과음 이름은 클릭음으로 (v3.8: 'build' 오류 수정)
  if (!sndCtx()) return;
  const now = performance.now(); if (now - ui.last < 45) return; ui.last = now;
  if (snd.ctx.state === 'suspended') snd.ctx.resume().catch(() => {});
  const b = ui.buf[key];
  if (!b) { if (!ui.loading[key]) { ui.loading[key] = true; decodeData(SFX_SRC[key]).then(x => { ui.buf[key] = x; }).catch(() => {}); } return; }
  const s = snd.ctx.createBufferSource(), g = snd.ctx.createGain(); s.buffer = b; s.playbackRate.value = 0.94 + Math.random() * 0.12;
  g.gain.value = vol; s.connect(g); g.connect(snd.uiBus); s.start();
}
// 버튼·메뉴 클릭음 (캔버스 위 건설/철거는 placeBuilding·removeBuilding 에서)
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('button, .bbtn, .icon-btn, .tierbtn, [onclick]') && !e.target.closest('input[type=range]')) playSfx('click', 0.8); }, true);
function soundWanted() { return gameStarted && !state.gameOver; }
// ── 시대 (Era) · 시대별 배경음 ──────────────────────────
//  시대가 바뀌면 배경음이 2.5초 동안 교차 전환된다. 새 시대 추가 방법:
//    1) 곡을 assets/src/bgm_<id>.mp3 로 넣고 python3 assets/make_bgm.py 실행
//    2) 아래 ERAS 에 { id, name, icon, bgm: '<id>', reached: () => 조건 } 을 순서대로 추가
//  조건(reached)은 앞 시대부터 차례로 검사하며, 한 번 오른 시대는 내려가지 않는다.
// v2.7: 시대는 조건 자동 달성이 아니라 "시대 과제"로 바뀐다
//   그 시대 영지 모두 차지 → 시대 연구 3종 등장 (TECHS 의 era 필드) → 3종 완료 → 과제: 모든 시설 개량 → 시대 전환
//   시대가 바뀌면 영지 판이 worldN×worldN 으로 넓어지고 영지전 요구량(WAR_REQ)이 커진다. 곡이 없으면 첫 곡을 재생.
const ERAS = [
  { id: 'feudal', name: '봉건 시대', icon: '🏰', bgm: 'kingdom_building', worldN: 3, desc: '영주성과 장원 — 농장·빵집·광산·대장간으로 영지를 일군다' },
  { id: 'early_modern', name: '초기 근대', icon: '⚓', bgm: 'early_modern', worldN: 4, desc: '화약·인쇄술·항해술 — 영지 판이 4×4로 넓어진다' },
  { id: 'enlightenment', name: '계몽 시대', icon: '🔭', bgm: 'enlightenment', worldN: 5, desc: '(구상 중) 영지 판이 5×5로 넓어진다' }
];
function eraIndex(id = state.era) { return Math.max(0, ERAS.findIndex(e => e.id === id)); }
function currentEra() { return ERAS[eraIndex()]; }
function checkEra() { eraQuestTick(); }
function allEstatesOwned() { return state.estates >= MAX_ESTATES; }
function eraTechs(era = state.era) { return TECHS.filter(t => t.era === era); }
// 시대 과제 단계: 'last'(마지막 시대) · 'estates'(영지 정복 중) · 'research'(시대 연구 중) · 'upgrade'(시설 개량 중) · 'ready'(전환 가능)
function eraStage() {
  if (eraIndex() >= ERAS.length - 1) return 'last';
  if (!allEstatesOwned()) return 'estates';
  if (eraTechs().some(t => !hasTech(t.id))) return 'research';
  return upgradeTargets().length ? 'upgrade' : 'ready';
}
const UPGRADE_SKIP = new Set(['belt']);
function targetLvl() { return eraIndex() + 1; }
function upgradeTargets() { const L = targetLvl(); return buildingsList.filter(e => !UPGRADE_SKIP.has(e.b.type) && (e.b.lvl || 0) < L); }
function upgradeCost(b) {
  const L = (b.lvl || 0) + 1, info = BUILDINGS[b.type] || {};
  if (b.type === 'lordCastle') return { gold: 1500 * L, wood: 120 * L };
  return { gold: Math.round(Math.max(60, info.cost || 60) * 2 * L), wood: Math.round(10 * L + (info.wood || 0) * 2) };
}
function upgradeBuilding(b, quiet = false) {
  if (!canUpgradeNow(b)) return false;   // v3.8 계몽 시대엔 ★3 개축 가능
  { const m = upgradeTechMissing(b); if (m) { if (!quiet) toast(`🔒 ${m.icon} ${m.name} 연구를 마쳐야 ★${(b.lvl || 0) + 1} 개축할 수 있습니다.`, 'warn'); return false; } }   // v3.9
  const cost = upgradeCost(b);
  if (!canAfford(cost)) { if (!quiet) toast(`개량 비용이 부족합니다. (${costText(cost)})`, 'warn'); return false; }
  for (const [k, v] of Object.entries(cost)) { state[k] -= v; state.counters.consumed[k] += v; }
  b.lvl = (b.lvl || 0) + 1;
  if (b.type === 'house' || b.type === 'townhouse') recalcPopCap();   // v3.9 최고급 주택
  if (!quiet) { playSfx('build', 0.8); notify(`${b.lvl >= 3 ? '🏛️' : '⬆️'} ${b.lvl >= 3 && b.type === 'townhouse' ? '고급 주택 → 최고급 주택' : bName(b)} ${b.lvl >= 3 ? '개축' : '개량'} ★${b.lvl} — 생산 속도 +${b.lvl * 15}%${b.lvl >= 3 && remodelArt(b.type) ? ' · 벽돌 건물로 새로 지음' : ''}`, 'good'); }
  updateUI(true); renderInspector(); renderEraQuest(true);
  return true;
}
function upgradeAll() {
  let n = 0;
  for (const e of upgradeTargets()) if (upgradeBuilding(e.b, true)) n++;
  const left = upgradeTargets().length;
  notify(n ? `⬆️ 시설 ${n}곳 개량 완료${left ? ` · 남은 시설 ${left}곳 (자원·연구 부족)` : ' · 모든 시설 개량 완료!'}` : '개량할 자원이 부족합니다.', n ? 'good' : 'warn', true);
  renderInspector(); renderEraQuest(true);
}
function eraQuestTick() {
  const st = eraStage();
  if (st === 'upgrade' || st === 'ready') {
    if (state.eraQuest !== state.era) { state.eraQuest = state.era; notify(`📜 <b>시대 과제</b>가 내려왔습니다 — 모든 시설을 ★${targetLvl()}로 개량하면 <b>${ERAS[eraIndex() + 1].name}</b>로 넘어갈 수 있습니다. (👑 영지 탭)`, 'good', true); setTab('estate'); }
  }
  renderEraQuest();
}
function advanceEra(force = false) {
  if (!force && eraStage() !== 'ready') return;
  const next = ERAS[eraIndex() + 1]; if (!next) return;
  state.era = next.id; state.eraQuest = null;
  applyWorldN(next.worldN); markGridChanged(); recalcPopCap();
  state.kingdomEnded = false;
  refreshEraUI(); renderEraQuest(true); initBuildMenu(); renderSellList(); renderPolicies(); renderTech(); emSig = '';
  if (snd.ctx) soundSync();
  if (next.id === 'early_modern') { state.emStartWave = state.wave; state.unrest = 20; if (!cheatOn()) setTimeout(showEraIntro, 600); }
  notify(`${next.icon} 새 시대 — <b>${next.name}</b>! ${next.desc} · 영지 ${state.estates}/${MAX_ESTATES} · ${colonyNext() ? '⛵ 신대륙 개척: ⚓ 항구(⇧,) → 🛳️ 여객선 → 영지 지도(E)에서 출항' : `영지전 조건: ${warCondText()}`}`, 'good', true);
  toast(`${next.icon} ${next.name}가 열렸습니다! 영지 판이 ${WORLD_N}×${WORLD_N}으로 넓어졌습니다.`, 'good');
  fitAllEstates();
}
let eraQuestSig = '';
function renderEraQuest(force = false) {
  const el = document.getElementById('era-quest'); if (!el) return;
  const st = eraStage(), next = ERAS[eraIndex() + 1], techs = eraTechs(), left = upgradeTargets();
  const sig = [st, state.era, state.estates, MAX_ESTATES, techs.map(t => techState(t)).join(), left.length, Math.floor(state.gold / 500), Math.floor(state.wood / 50), Object.keys(state.tech || {}).length, typeof colonyQuestSig === 'function' ? colonyQuestSig() : ''].join('|');
  if (!force && sig === eraQuestSig) return; eraQuestSig = sig;
  const cur = currentEra();
  let body;
  if (st === 'last') { const tot = buildingsList.filter(e => !UPGRADE_SKIP.has(e.b.type)).length; body = colonyQuestHTML() + `<div class="eq-step ${left.length ? 'on' : 'ok'}">${left.length ? '▶' : '✔'} 🏛️ 계몽 시대 개축 ★3 (${tot - left.length}/${tot}) — 밀·감자 농장·창고는 벽돌 건물로, 고급 주택은 <b>최고급 주택</b>으로</div>` + (() => { const lk = [...new Set(left.map(e => upgradeTechMissing(e.b)).filter(Boolean))]; return lk.length ? `<div class="muted" style="margin-top:4px">🔒 연구가 필요한 시설: ${lk.map(t => `${t.icon}${t.name}`).join(' · ')}</div>` : ''; })() + (left.length ? `<button class="btn2" style="width:100%;margin-top:6px" onclick="upgradeAll()">🏛️ 가능한 시설 모두 개축</button>` : ''); }
  else {
    const step = (ok, on, t) => `<div class="eq-step ${ok ? 'ok' : on ? 'on' : ''}">${ok ? '✔' : on ? '▶' : '·'} ${t}</div>`;
    const tDone = techs.filter(t => hasTech(t.id)).length, total = buildingsList.filter(e => !UPGRADE_SKIP.has(e.b.type)).length;
    body = step(allEstatesOwned(), st === 'estates', `영지 모두 차지 (${state.estates}/${MAX_ESTATES})`)
      + step(st === 'upgrade' || st === 'ready', st === 'research', `시대 연구 3종 (${tDone}/3) — ${techs.map(t => `${t.icon}${t.name}`).join(' · ')}`)
      + step(st === 'ready', st === 'upgrade', `모든 시설 ★${targetLvl()} 개량 (${total - left.length}/${total}) — 개량한 시설은 생산 +15%`);
    { const lk = [...new Set(left.map(e => upgradeTechMissing(e.b)).filter(Boolean))]; if (st === 'upgrade' && lk.length) body += `<div class="muted" style="margin-top:4px">🔒 연구가 필요한 시설이 있습니다: ${lk.map(t => `${t.icon}${t.name}`).join(' · ')}</div>`; }
    if (st === 'upgrade') body += `<button class="btn2" style="width:100%;margin-top:6px" onclick="upgradeAll()">⬆️ 가능한 시설 모두 개량</button><div class="muted" style="margin-top:4px">시설을 클릭해 하나씩 개량할 수도 있습니다.</div>`;
    if (st === 'ready') body += `<button class="btn2 blue" style="width:100%;margin-top:6px" onclick="advanceEra()">${next.icon} ${next.name}로 전환 (영지 판 ${next.worldN}×${next.worldN})</button>`;
  }
  el.innerHTML = `<h4>${cur.icon} ${cur.name}${next ? ` → ${next.icon} ${next.name}` : ''}</h4>${body}`;
}

// ── 치트 모드 (테스트용) ──────────────────────────────
//  소모량 0: 자원(금화·물자)은 줄어들지 않음 · 성벽 HP 고정 · 습격 무적 · 아래 버튼으로 연구/영지/개량/시대 건너뛰기
const CHEAT_KEYS = () => ['gold', ...GOODS];
const cheatFloor = {};
function cheatOn() { return !!settings.cheat; }
function cheatTick() {
  if (!cheatOn()) return;
  for (const k of CHEAT_KEYS()) { if (state[k] < (cheatFloor[k] || 0)) state[k] = cheatFloor[k]; else cheatFloor[k] = state[k]; }
  state.wallHp = wallMax(); state.starving = false; state.starveTimer = 0;
}
function setCheat(on) {
  settings.cheat = !!on; saveSettings();
  if (on) cheatFill();
  else for (const k in cheatFloor) delete cheatFloor[k];
  refreshCheatBadge(); renderSettings();
}
function cheatFill() { for (const k of CHEAT_KEYS()) { state[k] = Math.max(state[k] || 0, 99999); cheatFloor[k] = state[k]; } updateUI(true); }
function cheatAllTech() {
  for (const t of TECHS) if ((!t.era || eraIndex(t.era) <= eraIndex()) && (!t.minEra || eraIndex(t.minEra) <= eraIndex())) state.tech[t.id] = true;
  state.research = null; renderTech(); initBuildMenu(); renderPolicies(); notify('🧪 치트: 연구 완료 (현재 시대까지)', 'good', true);
}
function cheatAllEstates() {
  while (state.estates < MAX_ESTATES) { const i = state.estates; state.estates++; setupInitialFactory(i); }
  recalcPopCap(); markGridChanged(); notify(`🧪 치트: 영지 ${state.estates}/${MAX_ESTATES} 모두 해금`, 'good', true);
}
function cheatUpgradeAll() { const L = targetLvl(); for (const e of buildingsList) if (!UPGRADE_SKIP.has(e.b.type)) e.b.lvl = Math.max(e.b.lvl || 0, L); renderEraQuest(true); renderInspector(); notify(`🧪 치트: 모든 시설 ★${L} 개량`, 'good', true); }
function cheatNextEra() {
  if (eraIndex() >= ERAS.length - 1) { toast('마지막 시대입니다.', 'warn'); return; }
  cheatAllEstates(); for (const t of eraTechs()) state.tech[t.id] = true; cheatUpgradeAll(); advanceEra(true);
}
function cheatNextWave() { state.waveTimer = 0.01; }
function refreshCheatBadge() { const el = document.getElementById('cheat-badge'); if (el) el.style.display = cheatOn() ? '' : 'none'; }
function refreshEraUI() {
  const el = document.getElementById('era-label'); if (el) el.textContent = `${GAME_VERSION} · ${currentEra().icon} ${currentEra().name}`;
}
function eraTrack() { const e = currentEra(); return BGM_TRACKS[e.bgm] ? e.bgm : Object.keys(BGM_TRACKS)[0]; }
// 배경음 — 곡마다 버퍼를 따로 두고, 바꿀 때는 옛 곡을 줄이며 새 곡을 키운다
function bgmLoad(id) {
  const tr = snd.bgm.tracks[id] = snd.bgm.tracks[id] || { buf: null, loading: false, failed: false };
  if (tr.buf || tr.loading || tr.failed) return;
  tr.loading = true;
  decodeData(BGM_TRACKS[id]).then(buf => {
    const d = buf.getChannelData(0), th = 0.0015; let a = 0, b = d.length - 1;   // 디코더가 붙이는 앞뒤 무음 건너뛰기
    while (a < b && Math.abs(d[a]) < th) a++;
    while (b > a && Math.abs(d[b]) < th) b--;
    tr.loopStart = a / buf.sampleRate; tr.loopEnd = (b + 1) / buf.sampleRate; tr.buf = buf; tr.loading = false;
  }).catch(() => { tr.loading = false; tr.failed = true; });
}
function bgmStart(id) {
  const m = snd.bgm, tr = m.tracks[id]; if ((m.playing && m.cur === id) || !tr || !tr.buf) return;
  if (m.playing) bgmStop(2.5);
  const s = snd.ctx.createBufferSource(), g = snd.ctx.createGain();
  s.buffer = tr.buf; s.loop = true; s.loopStart = tr.loopStart; s.loopEnd = tr.loopEnd;
  s.connect(g); g.connect(snd.bgmBus); s.start(0, tr.loopStart);
  const t = snd.ctx.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 2.5);
  Object.assign(m, { src: s, gain: g, cur: id, playing: true });
}
function bgmStop(fade = 2.5) {
  const m = snd.bgm; if (!m.playing) return;
  const s = m.src, g = m.gain.gain, t = snd.ctx.currentTime; m.playing = false; m.src = null; m.gain = null; m.cur = null;
  g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + fade);
  try { s.stop(t + fade + 0.05); } catch {}
}
// 환경음: 소리마다 루프 하나를 계속 돌리고, 일하는 시설의 위치로 음량·패닝만 조절
function ambLoad(key) {
  if (snd.amb[key]) return;
  const a = snd.amb[key] = { buf: null, src: null, gain: snd.ctx.createGain(), pan: snd.ctx.createStereoPanner ? snd.ctx.createStereoPanner() : null };
  a.gain.gain.value = 0;
  if (a.pan) { a.gain.connect(a.pan); a.pan.connect(snd.ambBus); } else a.gain.connect(snd.ambBus);
  decodeData(SFX_SRC[key]).then(buf => {
    a.buf = buf; const s = snd.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(a.gain);
    s.start(0, Math.random() * buf.duration); a.src = s;
  }).catch(() => {});
}
let ambTimer = 0;
function ambUpdate() {
  const want = soundWanted() && !paused && settings.ambOn;
  const lv = {}, px = {};
  if (want) {
    const R = Math.max(260, Math.min(viewW, viewH) * 0.7), zf = Math.max(0.2, Math.min(1, camera.zoom / 1.3));
    for (const e of buildingsList) {
      const key = AMBIENT[e.b.type]; const fs = facilityStatus.get(e.b); if (!key || (fs !== 'ok' && fs !== 'noroute')) continue;   // 실제로 작업 중일 때만
      const s = buildingFootprint(e.b.type), q = iso(e.c + s.w / 2, e.r + s.h / 2);
      const sx = camera.x + q.x * camera.zoom, sy = camera.y + q.y * camera.zoom;
      const d = Math.hypot(sx - viewW / 2, (sy - viewH / 2) * 1.3) / R;
      if (d >= 1) continue;
      const w = Math.pow(1 - d, 1.6) * zf;
      lv[key] = 1 - (1 - (lv[key] || 0)) * (1 - w * 0.75);           // 여러 곳이면 조금씩 커지되 1을 넘지 않음
      px[key] = px[key] || [0, 0]; px[key][0] += w * (sx - viewW / 2) / (viewW / 2); px[key][1] += w;
    }
  }
  const t = snd.ctx.currentTime;
  weatherSound(want);
  for (const key of new Set(Object.values(AMBIENT))) {
    const v = (lv[key] || 0) * AMB_GAIN[key];
    if (v > 0) ambLoad(key);
    const a = snd.amb[key]; if (!a) continue;
    a.gain.gain.setTargetAtTime(v, t, 0.35);
    if (a.pan && px[key]) a.pan.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, px[key][0] / px[key][1])), t, 0.3);
  }
}
// 날씨 소리 (합성): 비 — 띠 대역 잡음 · 눈 — 낮게 부는 바람. 환경음 채널을 따름
function weatherSound(want) {
  const ctx = snd.ctx; if (!ctx) return;
  if (!snd.wx) {
    const len = ctx.sampleRate * 3, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let b = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = 0.97 * b + 0.03 * w; d[i] = w * 0.6 + b * 2; }
    const mk = (type, f, q) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(snd.ambBus); s.start(0, Math.random() * 2); return { g, fl }; };
    snd.wx = { rain: mk('bandpass', 1800, 0.5), wind: mk('lowpass', 420, 0.9) };
  }
  const t = ctx.currentTime, k = want ? wx.k : 0;
  snd.wx.rain.g.gain.setTargetAtTime(wx.kind === 'rain' ? 0.22 * k : 0, t, 0.5);
  snd.wx.wind.g.gain.setTargetAtTime(wx.kind === 'snow' ? 0.16 * k * (0.7 + 0.3 * Math.sin(t * 0.4)) : 0, t, 0.8);
  snd.wx.wind.fl.frequency.setTargetAtTime(380 + 120 * Math.sin(t * 0.27), t, 1);
}
// 매 프레임 호출 — 시작/게임 오버/설정에 맞춰 재생·정지 (탭이 숨겨져도 계속 재생)
function soundSync(dt = 0) {
  if (!soundWanted()) { if (snd.bgm.playing) bgmStop(state.gameOver ? 4 : 0.8); if (snd.ctx) ambUpdate(); return; }
  if (!sndCtx()) return;
  if (snd.ctx.state === 'suspended') snd.ctx.resume().catch(() => {});
  if (settings.bgmOn) { const id = eraTrack(); bgmLoad(id); bgmStart(id); }   // 시대가 바뀌면 곡도 바뀜
  else if (snd.bgm.playing) bgmStop(0.8);
  ambTimer -= dt;
  if (ambTimer <= 0) { ambTimer = 0.15; ambUpdate(); }
}
function setSound(key, val) {
  settings[key] = typeof settings[key] === 'boolean' ? !!val : Math.max(0, Math.min(1, +val));
  saveSettings(); applyVolumes(); soundSync();
  const l = document.getElementById('vol-' + key); if (l) l.textContent = Math.round(settings[key] * 100) + '%';
  refreshSoundBtn();
}
function toggleSound() { setSound('soundOn', !settings.soundOn); toast(settings.soundOn ? '🔊 소리 켬' : '🔇 소리 끔 (전체)'); if (openModalId === 'settings') renderSettings(); }
function refreshSoundBtn() { const b = document.getElementById('btn-bgm'); if (b) { b.textContent = settings.soundOn ? '🔊' : '🔇'; b.title = `전체 소리 ${settings.soundOn ? '끄기' : '켜기'} (B)`; } }
function soundRow(onKey, volKey, icon, name, desc) {
  return `<div class="snd-row"><label><input type="checkbox" ${settings[onKey] ? 'checked' : ''} onchange="setSound('${onKey}', this.checked)"> ${icon} <b>${name}</b></label>
    <input type="range" min="0" max="1" step="0.05" value="${settings[volKey]}" oninput="setSound('${volKey}', this.value)">
    <span id="vol-${volKey}">${Math.round(settings[volKey] * 100)}%</span><small>${desc}</small></div>`;
}
// 브라우저 자동재생 정책: 첫 클릭·키 입력 때 오디오를 깨움
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => { if (snd.ctx && snd.ctx.state === 'suspended' && soundWanted()) snd.ctx.resume().catch(() => {}); }, true));

function setRaids(on) {
  state.raidsEnabled = on;
  if (on && state.waveTimer <= 0) state.waveTimer = WAVE_INTERVAL;
  notify(on ? '⚔️ 도적단 습격이 다시 활성화되었습니다.' : '🕊️ 평화 모드: 습격이 중지됩니다.', '', true);
  updateUI(true);
}
function uiConfirm(title, msg, okText, onOk) {
  const el = document.getElementById('modal-confirm');
  el.innerHTML = `<h2>${title}</h2><p style="line-height:1.7;margin:10px 0 16px;color:#e8dcc8">${msg}</p>
    <div class="row-btns"><button class="btn2 grey" onclick="closeModal()">취소</button><button class="btn2 red" id="confirm-ok">${okText}</button></div>`;
  openModal('confirm');
  document.getElementById('confirm-ok').onclick = () => { closeModal(); onOk(); };
}
function confirmRestartGame() { uiConfirm('🔄 다시하기', '현재 진행 상황을 초기화하고 처음부터 시작할까요?<br><span class="muted">자동 저장 데이터도 새 게임으로 덮어씁니다.</span>', '다시 시작', restartGame); }

// ── 저장 · 불러오기 ────────────────────────────────────
const storageOK = (() => { try { localStorage.setItem('__kb', '1'); localStorage.removeItem('__kb'); return true; } catch { return false; } })();
const settings = { autosave: true, toasts: true, soundOn: true, masterVol: 1, bgmOn: true, bgmVol: 0.3, ambOn: true, ambVol: 0.6, uiOn: true, uiVol: 0.5, audioVer: 2, weatherOn: true };
function loadSettings() {
  if (!storageOK) return;
  try { const s = JSON.parse(localStorage.getItem('kingdomBuilder.settings') || '{}'); if (!s.audioVer) { delete s.bgmVol; s.audioVer = 2; } Object.assign(settings, s); } catch {}   // 이전 기본 음량(50%) → 새 기본 30%
}
function saveSettings() { if (storageOK) try { localStorage.setItem('kingdomBuilder.settings', JSON.stringify(settings)); } catch {} }
const _toast = toast;
toast = function (msg, type) { if (settings.toasts) _toast(msg, type); };

function createSavePayload() {
  return {
    version: 2, game: 'kingdom-builder', gameVersion: GAME_VERSION, savedAt: new Date().toISOString(),
    state: { ...state, selectedTool: null, selectedBuilding: null },
    grid: grid.map(row => row.map(cell => cell ? { ...cell } : null)),
    items: items.map(it => ({ ...it })),
    camera: { x: camera.x, y: camera.y, zoom: camera.zoom, proj: 'top' },
    logs: Array.from(document.getElementById('log-box').children).slice(0, 40).map(el => ({ text: el.textContent, className: el.className }))
  };
}
function summaryOf(p) { const s = p.state || {}; return `영지 ${s.estates || 1} · 인구 ${s.pop} · 💰${Math.floor(s.gold || 0).toLocaleString()} · Wave ${s.wave}`; }
function writeSlot(key) {
  if (!storageOK) { toast('이 환경에서는 브라우저 저장소를 쓸 수 없습니다. 파일로 내보내세요.', 'warn'); return false; }
  try { localStorage.setItem(key, JSON.stringify(createSavePayload())); return true; }
  catch (err) { console.error(err); toast('저장 공간이 부족합니다.', 'warn'); return false; }
}
function readSlot(key) { if (!storageOK) return null; try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch { return null; } }
function quickSave() { if (writeSlot(SAVE_KEY_SLOT(1))) { notify('💾 빠른 저장 완료 (슬롯 1)', 'good', true); if (openModalId === 'saveload') openSaveLoad(saveMode); } }
function autosave() { if (gameStarted && settings.autosave && !state.gameOver) writeSlot(SAVE_KEY_AUTO); }
let saveMode = 'save';
function openSaveLoad(mode) {
  saveMode = mode;
  const el = document.getElementById('modal-saveload');
  const slots = [[SAVE_KEY_AUTO, '자동 저장'], [SAVE_KEY_SLOT(1), '슬롯 1 (Ctrl+S)'], [SAVE_KEY_SLOT(2), '슬롯 2'], [SAVE_KEY_SLOT(3), '슬롯 3']];
  const rows = storageOK ? slots.map(([key, name]) => {
    const p = readSlot(key);
    const info = p ? `<small>${new Date(p.savedAt).toLocaleString()} · ${summaryOf(p)}</small>` : '<small>비어 있음</small>';
    let btn = '';
    if (mode === 'save' && key !== SAVE_KEY_AUTO) btn = `<button class="btn2" style="flex:0 0 auto;padding:6px 14px" onclick="saveToSlot('${key}')">${p ? '덮어쓰기' : '저장'}</button>`;
    if (mode === 'load' && p) btn = `<button class="btn2 blue" style="flex:0 0 auto;padding:6px 14px" onclick="loadFromSlot('${key}')">불러오기</button>`;
    return `<div class="slot"><div class="nm"><b>${name}</b>${info}</div>${btn}</div>`;
  }).join('') : '<div class="card warn">이 환경에서는 브라우저 저장소를 쓸 수 없습니다. 파일 저장을 이용하세요.</div>';
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const fileRow = mode === 'save'
    ? `<div class="slot"><div class="nm"><b>📄 파일로 내보내기</b><small>JSON 파일로 내려받아 다른 기기에서 이어할 수 있습니다.</small></div></div>
       <div style="display:flex;gap:8px"><input type="text" id="save-name" value="kingdom_save_${stamp}"><button class="btn2 gold" style="flex:0 0 auto;padding:6px 14px" onclick="exportFile()">내보내기</button></div>`
    : `<div class="slot"><div class="nm"><b>📄 파일에서 불러오기</b><small>v2.1 ~ v3.15 저장 파일(.json) 모두 지원합니다.</small></div><button class="btn2 gold" style="flex:0 0 auto;padding:6px 14px" onclick="document.getElementById('save-file-input').click()">파일 선택</button></div>`;
  el.innerHTML = `<h2>${mode === 'save' ? '💾 저장' : '📂 불러오기'} ${xBtn}</h2><div class="sub">브라우저 슬롯은 이 기기·브라우저에만 남습니다.</div>${rows}<div style="margin-top:12px">${fileRow}</div>`;
  openModal('saveload');
}
function saveToSlot(key) { if (writeSlot(key)) { notify('💾 저장 완료', 'good', true); openSaveLoad('save'); } }
function loadFromSlot(key) { const p = readSlot(key); if (p && applyPayload(p, '브라우저 저장')) closeModal(); }
let claudeDownloads;
if (window.claude && typeof window.claude.use === 'function') {
  window.claude.use('downloads').then(d => { claudeDownloads = d; }).catch(() => { claudeDownloads = null; });
}
async function exportFile() {
  try {
    const raw = (document.getElementById('save-name').value || '').trim().replace(/[\\/:*?"<>|]/g, '_').replace(/\.json$/i, '');
    if (!raw) { toast('파일 이름을 입력하세요.', 'warn'); return; }
    const text = JSON.stringify(createSavePayload(), null, 1);
    const filename = raw + '.json';
    if (claudeDownloads) {
      try { await claudeDownloads.save({ filename, data: text }); }
      catch (e) { toast('파일 저장이 취소되었거나 허용되지 않았습니다.', 'warn'); return; }
    } else {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    notify(`'${filename}' 파일로 저장했습니다.`, 'good', true);
    closeModal();
  } catch (err) { console.error(err); toast('파일 저장에 실패했습니다.', 'warn'); }
}
async function handleSaveFile(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  try { const p = JSON.parse(await file.text()); if (applyPayload(p, file.name)) closeModal(); }
  catch (err) { console.error(err); toast('불러오기에 실패했습니다. 올바른 저장 파일인지 확인하세요.', 'warn'); }
  event.target.value = '';
}
function applyPayload(payload, sourceName) {
  const prevN = WORLD_N;
  const era = ERAS.find(e => e.id === payload?.state?.era) || ERAS[0];
  applyWorldN(era.worldN);
  migrateSeaGap(payload);   // v3.10 이전 5×5 저장: 신대륙 쪽을 바다 폭만큼 밀어냄
  try {
    if (!payload || (payload.version !== 1 && payload.version !== 2) || !payload.state || !Array.isArray(payload.grid) || payload.grid.length !== ROWS ||
        payload.grid.some(row => !Array.isArray(row) || row.length !== COLS)) throw new Error('형식 오류');
    for (const key of ['gold', 'wheat', 'bread', 'ore', 'gear', 'pop', 'popCap', 'army', 'wave', 'waveTimer', 'foodConsumeTimer'])
      if (!Number.isFinite(payload.state[key])) throw new Error('자원 정보 손상');
    for (const row of payload.grid) for (const cell of row)
      if (cell && ((!BUILDINGS[cell.type] && cell.type !== 'wall' && cell.type !== 'lordCastle') || !Number.isInteger(cell.dir))) throw new Error('건물 정보 손상');
  } catch (err) {
    console.error('Load failed:', err);
    applyWorldN(prevN);
    toast('불러오기에 실패했습니다. 올바른 영지 저장 파일인지 확인하세요.', 'warn');
    return false;
  }
  const d = defaultState();
  const s = payload.state;
  Object.assign(state, d, s);
  state.policy = Object.assign(d.policy, s.policy || {});
  state.policy.autoSell = Object.assign(defaultState().policy.autoSell, (s.policy || {}).autoSell || {});
  state.policy.reserve = Object.assign(defaultState().policy.reserve, (s.policy || {}).reserve || {});
  state.counters = { produced: Object.assign(d.counters.produced, s.counters?.produced || {}), consumed: Object.assign(d.counters.consumed, s.counters?.consumed || {}) };
  state.tech = Object.assign({}, s.tech || {});
  state.research = s.research && TECH_BY_ID[s.research.id] ? { id: s.research.id, progress: +s.research.progress || 0 } : null;
  state.wallHp = Math.max(0, Math.min(wallMax(), Number.isFinite(state.wallHp) ? state.wallHp : wallMax()));
  state.cavalry = Number.isFinite(state.cavalry) ? state.cavalry : 0; clampCavalry();
  state.canals = Array.isArray(s.canals) ? s.canals.filter(k => k && Number.isInteger(k.c) && Number.isInteger(k.r)) : [];   // v3.7
  state.fleet = { liner: Math.max(0, +(s.fleet && s.fleet.liner) || 0), warship: Math.max(0, +(s.fleet && s.fleet.warship) || 0) };   // v3.10
  state.shipyard = Array.isArray(s.shipyard) ? s.shipyard.filter(q => q && SHIPS[q.kind] && Number.isFinite(q.left)) : [];
  state.voyages = Array.isArray(s.voyages) ? s.voyages.filter(v => v && SHIPS[v.ship] && Array.isArray(v.pts) && v.pts.length >= 2 && Number.isFinite(v.T)) : [];
  state.wrecks = Array.isArray(s.wrecks) ? s.wrecks.filter(w => w && SHIPS[w.ship]) : [];
  state.colonyStock = s.colonyStock && typeof s.colonyStock === 'object' ? Object.fromEntries(Object.entries(s.colonyStock).filter(([k, v]) => RES[k] && Number.isFinite(v))) : {};
  lastSeasonIdx = -1;
  if (!ERAS.some(e => e.id === state.era)) state.era = ERAS[0].id;
  refreshEraUI();
  state.estates = Math.max(1, Math.min(MAX_ESTATES, Number(state.estates) || 1));
  state.gameOver = Boolean(state.gameOver); state.kingdomEnded = Boolean(state.kingdomEnded);
  // v2.6 이전: 9개 영지를 모두 차지하면 엔딩 → 이제는 시대 연구로 이어짐
  if (state.kingdomEnded && eraIndex() < ERAS.length - 1) { state.kingdomEnded = false; state.gameOver = false; }
  state.raidsEnabled = s.raidsEnabled !== false;
  state.time = +state.time || 0;
  state.selectedTool = null; state.selectedBuilding = null;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const cell = payload.grid[r][c];
    grid[r][c] = cell && cell.type !== 'wall' ? { ...cell } : null;
  }
  markGridChanged();
  ensureCastles();
  recalcPopCap();
  state.popCap = Math.min(getMaxPopCap(), Math.max(10, state.popCap));
  items.splice(0, items.length, ...(Array.isArray(payload.items) ? payload.items.filter(it => it && Number.isFinite(it.x) && Number.isFinite(it.y) && RES[it.kind]).map(it => ({ ...it })) : []));
  stats.samples.length = 0;
  if (payload.version === 2 && payload.camera && payload.camera.proj === 'top' && Number.isFinite(payload.camera.x) && Number.isFinite(payload.camera.y) && Number.isFinite(payload.camera.zoom)) {
    const z0 = payload.camera.zoom;
    const pcx = (viewW / 2 - payload.camera.x) / z0, pcy = (viewH / 2 - payload.camera.y) / z0;
    camera.zoom = Math.max(camera.minZoom, Math.min(camera.maxZoom, z0));
    centerOnProj(pcx, pcy);
  } else resetCamera();
  updateZoomUI();
  const logBox = document.getElementById('log-box');
  logBox.replaceChildren();
  (Array.isArray(payload.logs) ? payload.logs.slice(0, 40) : []).forEach(en => {
    const div = document.createElement('div');
    div.textContent = typeof en.text === 'string' ? en.text : '';
    if (['log-warn', 'log-good'].includes(en.className)) div.className = en.className;
    logBox.appendChild(div);
  });
  document.getElementById('kingdom-ending').style.display = state.kingdomEnded ? 'flex' : 'none';
  document.getElementById('game-over').style.display = state.gameOver && !state.kingdomEnded ? 'flex' : 'none';
  setTool(null); selectBuilding(null);
  initBuildMenu(); renderPolicies(); renderSellList(); emSig = "";
  lastShortCount = 0;
  if (!gameStarted) beginSession();
  notify(`저장 데이터(${sourceName})를 불러왔습니다. ${payload.version === 1 ? '(v2.1 저장 파일 → 현재 버전으로 변환)' : ''}`, 'good', true);
  updateUI(true);
  return true;
}
function migrateSeaGap(payload) {   // v3.10: 5×5 판에 바다(SEA_EXTRA칸)가 생김 — 예전 저장은 신대륙 쪽 줄·칸을 밀고 바다 칸은 비움
  const g = payload && payload.grid; if (!seaOn() || !Array.isArray(g) || g.length !== ROWS - SEA_EXTRA) return;
  const cut = NEW_WORLD_G * ESTATE_STRIDE_X, TS = TILE_SIZE, gap = SEA_EXTRA;
  for (const row of g) if (Array.isArray(row) && row.length === COLS - gap) row.splice(cut, 0, ...Array(gap).fill(null));
  g.splice(cut, 0, ...Array.from({ length: gap }, () => Array(COLS).fill(null)));
  for (let r = 0; r < g.length; r++) for (let c = 0; c < (g[r] || []).length; c++) if (isSeaBand(c, r)) g[r][c] = null;   // 바다가 된 길목 위 다리
  if (Array.isArray(payload.items)) payload.items = payload.items.filter(it => it && it.x < (cut - 1) * TS && it.y < (cut - 1) * TS);
  const st = payload.state || {};
  if (Array.isArray(st.canals)) st.canals = st.canals.map(k => ({ c: k.c >= cut ? k.c + gap : k.c, r: k.r >= cut ? k.r + gap : k.r }));
}
function ensureCastles() { for (let i = 0; i < state.estates; i++) createLordCastle(i); }

// ── 시작 · 재시작 · 루프 ───────────────────────────────
let gameStarted = false;
function beginSession() {
  gameStarted = true;
  soundSync();   // 시작 버튼 클릭(사용자 동작) 안에서 오디오를 깨움
  document.getElementById('start-screen').style.display = 'none';
  lastTime = performance.now();
  refreshSpeedUI();
}
function startNewGame() {
  if (gameStarted) return;
  newWorld();
  beginSession();
  notify('새로운 영지 운영을 시작합니다. 💡 왼쪽 위 안내와 오른쪽 "다음에 할 일"을 참고하세요.', 'good');
  toast('🏰 영지 운영 시작! H 키로 조작법을 볼 수 있습니다.', 'good');
  if (!settings.tutorialDone) startTutorial();
  mobileNotice(); markVersionSeen();
}
function continueGame() { const p = readSlot(SAVE_KEY_AUTO); if (p) { applyPayload(p, '자동 저장'); mobileNotice(); markVersionSeen(); } }
function mobileNotice() {
  if (isCompact()) requestAnimationFrame(() => { resizeCanvas(); resetCamera(); });
  if (!isTouchUI()) return;
  notify('📱 터치 조작: 한 손가락으로 끌어 이동 · 두 손가락으로 확대/축소 · 탭으로 선택 · 시설은 같은 자리 두 번 탭으로 건설 · ☰ 메뉴에서 건설/영지 탭을 엽니다.', 'good');
}
function newWorld() {
  lastSeasonIdx = -1;
  applyWorldN(ERAS[0].worldN);
  stopAutoRecruit();
  const keepRaids = state.raidsEnabled;
  Object.assign(state, defaultState());
  refreshEraUI();
  state.raidsEnabled = keepRaids;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) grid[r][c] = null;
  markGridChanged();
  items.length = 0; floatingTexts.length = 0; stats.samples.length = 0;
  document.getElementById('log-box').innerHTML = '';
  document.getElementById('game-over').style.display = 'none';
  document.getElementById('kingdom-ending').style.display = 'none';
  document.getElementById('war-modal').classList.remove('show');
  setupInitialFactory(0);
  resetCamera();
  initBuildMenu(); renderPolicies(); renderSellList(); setTool(null); selectBuilding(null);
  lastShortCount = 0; paused = false; gameSpeed = 1;
  takeSample();
  updateUI(true);
}
function restartGame() {
  newWorld();
  if (!gameStarted) beginSession();
  refreshSpeedUI();
  notify('새로운 영지 운영을 시작합니다.', 'good', true);
  autosave();
}

let lastTime = performance.now(), uiTimer = 0, miniTimer = 0, saveTimer = 0;
// v3.10.1: 한 프레임에서 오류가 나도 게임 루프가 멈추지 않게 (다음 프레임을 먼저 예약하고, 같은 오류는 한 번만 기록)
let loopErrMsg = '';
function loop(now) {
  requestAnimationFrame(loop);
  try { loopFrame(now); }
  catch (err) {
    try { ctx.restore(); } catch (e2) {}
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.filter = 'none';
    if (err && err.message !== loopErrMsg) { loopErrMsg = err && err.message; console.error('프레임 오류 (게임은 계속 진행):', err); }
  }
}
function loopFrame(now) {
  soundSync(Math.min(0.25, (now - lastTime) / 1000));
  const realDt = Math.min(0.25, (now - lastTime) / 1000);
  lastTime = now;
  if (gameStarted) {
    panCamera(realDt);
    for (let i = floatingTexts.length - 1; i >= 0; i--) { floatingTexts[i].y -= 20 * realDt; floatingTexts[i].life -= realDt; if (floatingTexts[i].life <= 0) floatingTexts.splice(i, 1); }
    if (!paused && !openModalIsBlocking()) {
      let total = realDt * gameSpeed;
      while (total > 0) { const step = Math.min(0.1, total); update(step); total -= step; }
    }
    uiTimer += realDt; miniTimer += realDt; saveTimer += realDt;
    if (uiTimer >= 0.2) { uiTimer = 0; updateUI(); unlockTick(); tutorialTick(); sparkleTick(); if (mouse.inCanvas && mouse.down === null) updateTip(); }
    if (miniTimer >= 0.25) { miniTimer = 0; drawMinimap(); }
    if (saveTimer >= 30) { saveTimer = 0; autosave(); }
  }
  draw();
}
// 확인 창·저장 창이 열려 있는 동안만 시간 정지 (통계·기술·지도 창은 실시간 진행)
function openModalIsBlocking() { return battleOn || openModalId === 'confirm' || openModalId === 'saveload' || openModalId === 'help' || openModalId === 'settings' || openModalId === 'eraintro'; }   // 설정창이 열려 있는 동안 게임 일시정지
window.addEventListener('beforeunload', autosave);
document.addEventListener('visibilitychange', () => { if (document.hidden) autosave(); });

// ── 초기화 ─────────────────────────────────────────────
loadSettings();
resizeCanvas();
setRoadTier(ROAD_TIERS[settings.roadTier] ? settings.roadTier : 'dirt', true);
setAutoRoadTier(ROAD_TIERS[settings.autoRoadTier] ? settings.autoRoadTier : 'dirt', true);
refreshSoundBtn();
document.getElementById('start-screen').style.backgroundImage = `url(${ART.hero.src})`;
document.getElementById('start-hero').src = ART.bakery.src;
refreshEraUI();
if (document.fonts) document.fonts.load('12px "Galmuri11"').catch(() => {});
newWorld();
(() => {
  const p = readSlot(SAVE_KEY_AUTO);
  if (p && p.state) {
    document.getElementById('btn-continue').style.display = '';
    const info = document.getElementById('continue-info');
    info.style.display = ''; info.textContent = `자동 저장: ${new Date(p.savedAt).toLocaleString()} · ${summaryOf(p)}`;
  }
})();
refreshSpeedUI();
requestAnimationFrame(loop);

// ── 첫 플레이 튜토리얼 (조건을 채우면 자동으로 다음 단계) ──────────
//  v3.13: 지을 시설은 건설 칸 버튼이 반짝이고(✦), 지도에는 '여기에 짓기' 자리가 깜빡임
const tutBtn = k => state.selectedTool === k ? null : document.getElementById('tool-' + k);
const TUT_STEPS = [
  { title: '길 도구 고르기', text: '영지를 위에서 내려다봅니다 (휠로 확대, 끌어서 이동). 물자는 길을 따라 옮겨집니다. 오른쪽 건설 칸에서 반짝이는 <b>흙길</b> 버튼을 누르거나 <kbd>1</kbd> 키를 누르세요.',
    el: () => document.getElementById('tool-belt'), done: () => state.selectedTool === 'belt' || anyBakeryLinked() },
  { title: '빵집 → 영주성 잇기', text: '빛나는 <b>빵집</b>에서 <b>영주성</b>까지 마우스로 끌어 길을 까세요. 빵이 영주성 창고로 모이면 영지민이 먹을 수 있습니다.',
    world: () => ['bakery', 'lordCastle'], done: () => anyBakeryLinked() },
  { title: '영지민 모집', text: '<b>👑 영지</b> 탭에서 <b>영지민 모집</b>을 누르세요. 영지민은 시설에서 일하고, 식량 3과 금화 10이 듭니다.',
    el: () => document.querySelector('.tabs button[data-tab="estate"]').classList.contains('active') ? document.getElementById('btn-peasant') : document.querySelector('.tabs button[data-tab="estate"]'),
    done: () => state.pop > tut.pop0 },
  { title: '밀 농장 늘리기', text: () => `처음엔 건설 칸에 <b>기본 시설만</b> 보입니다. 반짝이는 <b>🌾 밀 농장</b>(<kbd>2</kbd>)을 골라 지도에서 <b>깜빡이는 자리</b>에 지으세요. 밀 농장 <b>3곳</b>이 필요합니다 — 지금 <b>${tierCount('farm')}/3</b>`,
    tab: 'build', el: () => tutBtn('farm'), spot: 'farm', done: () => tierCount('farm') >= 3 },
  { title: '방앗간 짓기', text: () => `밀은 방앗간에서 <b>밀가루</b>가 되고, 빵집은 밀가루 1로 빵 1을 굽습니다 (밀을 그대로 쓰면 밀 2 → 빵 1). <b>💧 물레방아</b>(<kbd>U</kbd> · 영지 사이 <b>강가에만</b> · 빠름)나 <b>🌬️ 풍차</b>(<kbd>I</kbd> · 어디든 · 느림)를 1곳 지으세요. 깜빡이는 강가 자리를 추천합니다.`,
    tab: 'build', el: () => [tutBtn('watermill'), tutBtn('windmill')], spot: 'watermill', done: () => tierCount('mill') >= 1 },
  { title: '밀 → 방앗간 → 빵집 잇기', text: '흙길로 <b>밀 농장 → 방앗간</b>, <b>방앗간 → 빵집</b>을 이으세요 (빛나는 시설들). 첫 밀가루가 나오면 다음으로 넘어갑니다.',
    world: () => ['farm', 'watermill', 'windmill', 'bakery'], el: () => tutBtn('belt'), done: () => (state.counters.produced.flour || 0) >= 1 },
  { title: '새 시설 해금!', text: () => `밀 농장 3 · 방앗간 1 · 빵집 1을 갖추면 <b>🐖 축산</b> 단계(양계장 · 돼지 농장 · 마구간)가 열립니다${tierOpen(UNLOCK_TIERS[0]) ? ' — <b class="good">열렸습니다!</b> 건설 칸에서 반짝이는 새 시설을 확인하세요' : ''}. 건설 칸 맨 위 <b>🔓 다음 해금</b> 카드에서 다음 조건을 볼 수 있습니다 (🪨 석재: 벌목장 1 · 주택 4 → 채석장).`,
    tab: 'build', el: () => unlockCardMode() === 'hide' ? document.getElementById('unlock-tab') : document.getElementById('unlock-card'), ack: true, done: () => tut.ack && tierOpen(UNLOCK_TIERS[0]) },
  { title: '기술 연구', text: '위쪽 <b>🔬 연구</b> 칸(또는 <kbd>T</kbd>)에서 기술을 하나 연구하세요. 기술은 창고·수레·자동화를 열어 줍니다. <b>저장시설</b>과 <b>문자와 장부</b>를 모두 마치면 <b>✝️ 수도원</b>이 열립니다.',
    el: () => document.getElementById('research-pill'), done: () => !!state.research || Object.keys(state.tech).length > 0 }
];
const tut = { step: -1, pop0: 0, glow: [], ack: false, spotAt: null, spotKey: '' };
function anyBakeryLinked() { return buildingsList.some(e => e.b.type === 'bakery' && storageRoute(e.b, e.c, e.r)); }
function startTutorial() {
  tut.step = 0; tut.pop0 = state.pop;
  let box = document.getElementById('tutorial');
  if (!box) { box = document.createElement('div'); box.id = 'tutorial'; document.body.appendChild(box); }
  renderTutorial();
}
function clearTutGlow() { for (const el of tut.glow) el.classList.remove('tut-glow', 'sparkle'); tut.glow = []; }
function endTutorial(done) {
  tut.step = -1; settings.tutorialDone = true; saveSettings();
  clearTutGlow();
  const box = document.getElementById('tutorial'); if (box) box.remove();
  if (done) toast('📘 튜토리얼 완료! 이제 "다음에 할 일"과 "🔓 다음 해금"을 따라 영지를 키워 보세요.', 'good');
}
var tutTextSig = '';
function renderTutorial() {
  const box = document.getElementById('tutorial'), s = TUT_STEPS[tut.step]; if (!box || !s) return;
  const txt = typeof s.text === 'function' ? s.text() : s.text; tutTextSig = tut.step + txt;
  box.innerHTML = `<div class="tut-h">📘 튜토리얼 <b>${tut.step + 1}/${TUT_STEPS.length}</b> · ${s.title}</div><div class="tut-t">${txt}</div>
    <div class="tut-b"><span class="tut-dots">${TUT_STEPS.map((_, i) => `<i class="${i < tut.step ? 'ok' : i === tut.step ? 'on' : ''}"></i>`).join('')}</span><span>${s.ack ? `<button class="btn2 gold" onclick="tut.ack=true;tutorialTick()" ${tierOpen(UNLOCK_TIERS[0]) ? '' : 'disabled'}>다음 ▶</button> ` : ''}<button class="btn2" onclick="endTutorial(false)">건너뛰기</button></span></div>`;
}
function tutorialTick() {
  if (tut.step < 0 || !gameStarted) return;
  const s = TUT_STEPS[tut.step];
  if (s.done()) {
    tut.step++; tut.ack = false; tut.spotAt = null;
    if (tut.step >= TUT_STEPS.length) { endTutorial(true); return; }
    if (TUT_STEPS[tut.step].title === '영지민 모집') tut.pop0 = state.pop;
    renderTutorial(); playSfx('click', 0.6);
    return tutorialTick();
  }
  if (typeof s.text === 'function' && tutTextSig !== tut.step + s.text()) renderTutorial();   // 진행 숫자 갱신
  if (s.tab && typeof setTab === 'function' && !document.getElementById('tab-' + s.tab).classList.contains('active') && !tut.tabbed) { tut.tabbed = true; setTab(s.tab); }
  if (!s.tab) tut.tabbed = false;
  const want = [].concat(s.el ? s.el() : []).filter(Boolean);
  if (want.length !== tut.glow.length || want.some((e, i) => e !== tut.glow[i])) { clearTutGlow(); tut.glow = want; for (const el of want) el.classList.add('tut-glow', ...(el.classList.contains('bbtn') ? ['sparkle'] : [])); }
}
// 지을 자리 추천: 영주성에서 가까운 빈자리 (물레방아는 강가)
function tutSpot(type) {
  const key = type + ':' + buildingsList.length;
  if (tut.spotKey === key) return tut.spotAt;
  tut.spotKey = key; tut.spotAt = null;
  const cs = buildingsList.find(e => e.b.type === 'lordCastle' && (e.b.estateIndex || 0) === 0); if (!cs) return null;
  const o = getEstateOrigin(0), cand = [];
  if (type === 'watermill') { for (let r = o.r; r < o.r + FIELD_ROWS - 1; r++) for (const c of [o.c - 1, o.c + FIELD_COLS - 1]) if (footprintValid(c, r, 'watermill')) cand.push({ c, r }); }
  else for (let r = o.r; r < o.r + FIELD_ROWS - 1; r++) for (let c = o.c; c < o.c + FIELD_COLS - 1; c++) if (footprintValid(c, r, type)) {
    const s = buildingFootprint(type); let gap = true;   // 둘레 1칸은 비워 둠 (길 낼 자리)
    for (let dy = -1; dy <= s.h && gap; dy++) for (let dx = -1; dx <= s.w && gap; dx++) { const g = grid[r + dy] && grid[r + dy][c + dx]; if (g && g.type !== 'belt') gap = false; }
    if (gap) cand.push({ c, r });
  }
  let best = null, bd = 1e9;
  for (const p of cand) { const d = Math.hypot(p.c - cs.c - 2, p.r - cs.r - 2) + (type === 'farm' ? Math.abs(p.r - cs.r) * 0.3 : 0); if (d < bd) { bd = d; best = p; } }
  return tut.spotAt = best;
}
// 캔버스 위 강조 (시설 테두리 · 추천 자리)
function drawTutorialMarks() {
  if (tut.step < 0) return;
  const s = TUT_STEPS[tut.step], now = performance.now(), pulse = 2 + Math.sin(now / 180) * 1.2;
  if (s.world) { const types = s.world(); for (const e of buildingsList) if (types.includes(e.b.type) && estateIndexAt(e.c, e.r) === 0) outlineDiamond(e.c, e.r, buildingFootprint(e.b.type), null, '#ffe27a', pulse); }
  if (s.spot) {
    const p = tutSpot(s.spot); if (!p) return;
    const fp = buildingFootprint(s.spot), a = 0.12 + 0.1 * (1 + Math.sin(now / 220));
    outlineDiamond(p.c, p.r, fp, `rgba(255,226,122,${a})`, '#ffe27a', pulse + 0.5);
    const q = iso(p.c + fp.w / 2, p.r); drawBadgeW(q.x, q.y - 10 - Math.abs(Math.sin(now / 260)) * 6, `✨ 여기에 ${BUILDINGS[s.spot].name}`, '#ffd98a');
  }
}

// ── 패치노트 (시작 화면) ─────────────────────────────
const PATCH_TR = 3;   // 번역하는 최근 패치노트 수 (tools/i18n 추출기도 같은 수를 씀)
const PATCH_NOTES = [
  { v: 'v3.15', date: '2026-12-14', title: '다국어 지원', groups: [
    ['🌐 언어', [
      '한국어 · English · 简体中文 · 日本語 · Deutsch · Français · Русский 중에서 고를 수 있음',
      '설정 맨 위와 시작 화면 오른쪽 위에서 바꿀 수 있고, 처음 실행할 때는 브라우저 언어를 따라감',
      '메뉴 · 툴팁 · 연구 · 건물 이름 · 튜토리얼 · 지도 위 글씨까지 번역',
      '언어마다 줄바꿈 규칙과 글꼴을 맞춤 (영어·독일어·프랑스어·러시아어는 단어 단위 줄바꿈과 하이픈, 중국어·일본어는 문장부호 규칙)']]]},
  { v: 'v3.14', date: '2026-12-14', title: '해금 안내 카드 접기 · 치우기', groups: [
    ['🔓 다음 해금 카드', [
      '카드 오른쪽 <b>▾</b>로 한 줄로 접기 (접으면 남은 단계 아이콘만 표시, 누르면 다시 펼침)',
      '<b>✕</b>로 옆으로 치우기 — 화면 오른쪽 가장자리에 작은 <b>🔓</b> 탭만 남고, 누르면 다시 열림',
      '설정 → <b>🔓 다음 해금 안내 카드</b>에서 켜고 끌 수 있고, 고른 상태는 다음 판에도 유지']]]},
  { v: 'v3.13', date: '2026-12-13', title: '단계 해금 · 보이는 튜토리얼', groups: [
    ['🔓 봉건 시대 단계 해금', [
      '처음 건설 칸에는 <b>기본 시설만</b>: 길 · 밀 농장 · 빵집 · 철광산 · 대장간 · 시장 · 주택 · 벌목장 · 물레방아 · 풍차. 아직 열리지 않은 시설은 이름·그림 없는 <b>빈칸(？)</b>',
      '<b>🐖 축산</b> (양계장 · 돼지 농장 · 마구간): 밀 농장 3 · 방앗간(물레방아 또는 풍차) 1 · 빵집 1',
      '<b>🪨 석재</b> (채석장): 벌목장 1 · 주택 4',
      '<b>✝️ 신앙</b> (수도원): 첫 기초 연구 <b>저장시설 · 문자와 장부</b>를 모두 마치면',
      '건설 칸 위 <b>🔓 다음 해금</b> 카드에 진행 표시 · 새로 열린 시설은 건설 칸에서 <b>반짝임(✦)</b>',
      '한 번 열린 단계는 시설을 헐어도 닫히지 않음 · 예전 저장 파일은 이미 지은 시설의 단계가 열린 채로 · 초기 근대부터는 모두 열림']],
    ['📘 튜토리얼', [
      '4단계 → <b>8단계</b>: 길 → 빵집 잇기 → 영지민 모집 → <b>밀 농장 3곳</b> → <b>방앗간</b> → <b>밀 → 방앗간 → 빵집 길</b> → <b>새 시설 해금</b> → 연구',
      '지을 시설의 <b>건설 칸 버튼이 반짝이고</b>, 지도에는 <b>"✨ 여기에 ○○" 추천 자리</b>가 깜빡임 (물레방아는 강가 자리)',
      '이미 튜토리얼을 마친 분은 설정 → 튜토리얼 다시 보기로 볼 수 있음']]]},
  { v: 'v3.12', date: '2026-12-13', title: '라이벌 영주 — 침공 · 기습 원정 · 결전', groups: [
    ['🏴 라이벌 영주', [
      '시대마다 <b>마지막으로 열리는 영지</b>에 라이벌이 자리 잡음: 봉건 <b>흑기사 볼드윈 경</b>(남동 영지) · 초기 근대 <b>철혈 백작 레오폴트</b>(남동 변경)',
      '잠긴 라이벌 영지에 <b>라이벌 성 · 깃발 · 보초</b>가 보이고, 시간이 갈수록 마을 시설이 늘어남',
      '성장: 시대 초반엔 보통 플레이어의 <b>1.5배</b> → 교차점(봉건 Wave 22)에서 1배 → 그 뒤로는 <b>내 성장의 65%</b>만 성장 (최소 성장 보장). 시대가 바뀌면 새 라이벌이 다시 1.5배로 시작',
      '영지 탭에 <b>라이벌 영주</b> 칸: 라이벌·우리 전투력 비교 막대 · 다음 침공 웨이브 · 결전 안내']],
    ['⚔️ 침공 · 기습 · 결전', [
      '<b>침공</b>: 봉건 Wave 15부터 <b>10웨이브마다</b>(15·25·35… — 대습격 10·20·30과 엇갈림) 도적단 대신 라이벌이 옴. 대습격처럼 일부가 성벽을 넘어옴 · 한 웨이브 전 예고',
      '봉건 라이벌은 <b>기사단</b> — 보병(창병) 1명이 기사 돌격 0.5를 꺾음 (넘어온 적의 30%까지). 초기 근대 라이벌은 화승총 위주라 별 모양 요새가 유리',
      '침공을 막으면 라이벌 전투력 -6%, 못 막으면 +5%',
      '<b>기습 원정</b>: 시대 시작 + 20웨이브부터 버튼이 켜짐 · 5웨이브마다 1번 · <b>무작위 없이 전투력만으로</b> 승패 (상대 출격 병력 = 라이벌 ×0.8). 승리 시 전리품 · 라이벌 -15%',
      '<b>결전</b>: 시대의 마지막 영지전은 동전 대신 라이벌과의 <b>전투력 대결</b>(라이벌 ×1.1 성 방어 · 전장 변수 ±15%) — 약 11초 <b>전투 장면</b> 뒤 승패. 승리 시 영지 + 전리품, 패배 시 금화·병사 30% 손실 · 라이벌 +10%']],
    ['💰 시작 금화', [
      '새 게임 <b>시작 금화 300 → 600</b> — 봉건 초반에 지을 시설이 늘어난 만큼 (자동 플레이 시험: 300은 첫 10분 건설 순서를 다 못 채움, 600은 약 5분 반에 완료 · 예전 저장 파일은 그대로)']]]},
  { v: 'v3.11', date: '2026-12-13', title: '봉건 시대 개편 — 돌 · 방앗간 · 수도원 · 장원 지대', groups: [
    ['🪨 채석장과 돌', [
      '<b>채석장</b> (G · 2×2): 5초마다 <b>돌</b> 1 → 영주성·창고. 새 게임은 돌 40으로 시작 (예전 저장도 40)',
      '<b>성벽 수리</b>: 금화 350 + 목재 25 → <b>금화 300 + 돌 20</b>',
      '<b>돌길</b> 금화 10 + 돌 1 · <b>포장도로</b> 금화 20 + 돌 2 (칸마다) · 업그레이드·자동 도로도 돌을 씀',
      '<b>석공술</b> 연구: 금화 600 → 금화 400 + 돌 60']],
    ['💧 방앗간', [
      '<b>물레방아</b> (U · 2×2): 영지 사이 <b>강가에만</b> — 2×2 중 한 줄은 강 위. 밀 2 → <b>밀가루</b> 2 (3초)',
      '<b>풍차</b> (I · 2×2): 어디든 · 밀 2 → 밀가루 2 (5초)',
      '<b>빵집</b>: 밀가루 1 → 빵 1 (4초). 밀가루가 없으면 예전처럼 밀 2 → 빵 1 — 같은 밀로 빵을 두 배 굽게 됨',
      '빻을 때마다 <b>영주 사용료</b> 금화 +1 (중세 영주의 방앗간 독점권)',
      '밀가루는 길로 닿는 빵집으로 먼저 가고, 없으면 영주성·창고로']],
    ['✝️ 수도원', [
      '<b>수도원</b> (O · 3×3, 영지마다 1곳): 연구 속도 +5% · 민심 +0.5 (15초마다, 초기 근대부터 — 성당의 1/4)',
      '계몽 시대 <b>성당</b>은 수도원이 1곳 이상 있어야 지을 수 있음 (수도원 → 성당)']],
    ['🌾 장원 지대 · 🐎 기병', [
      '<b>장원 지대</b>: 웨이브마다 그동안 만든 생산물 가치(시장가)의 <b>10%</b>를 금화로 거둠 · 민심 영향 없음 · 평화 모드에서도 45초마다',
      '<b>기병</b> 징집: 말 1 · 무구 1 · 식량 3 → <b>말 1 · 무구 3 · 식량 6 · 금화 200</b> (보병보다 비쌈)',
      '기병 금화는 <b>마구간·철광산·대장간 1곳마다 -10</b> (최저 40) — 말과 쇠를 다루는 기반이 클수록 싸짐']],
    ['🔎 편의 · 고증', [
      '<b>건설 탭 검색</b> (/ 또는 🔍): 이름 일부나 초성(ㅊㅅㅈ → 채석장), 다른 이름(방앗간 → 물레방아·풍차)으로 찾기 · Enter 첫 결과 선택 · Esc 또는 빈칸에서 Backspace로 닫기',
      '연구 <b>말 수레 → 말 목사리</b>: 10~12세기 말 목사리 덕분에 말이 숨막히지 않고 무거운 수레를 끌게 됨',
      '상단에 <b>돌</b> 칸 · 밀 칸 툴팁에 밀가루 · 금화 툴팁에 지난 웨이브 지대']]] },
  { v: 'v3.10.3', date: '2026-12-13', title: '민심 눈금 뒤집기 — 높을수록 좋음', groups: [
    ['😊 민심', [
      '민심이 이제 <b>높을수록 좋은 0~100</b>입니다 (100 평온 · 0 봉기 직전). 예전 화면의 20은 이제 80으로 보임',
      '⛪ 성당 <b>민심 +2</b> · 📰 인쇄소 +1.5 · 📜 사회계약론 +1.5 · 🧥 군복 +0.5 — 세금·국채·굶주림·방어 실패는 민심을 깎음',
      '<b>75 초과 → 용병단 · 50 이하 → 반란군</b>(낮을수록 셈) · 25 이하면 모든 시설 생산 -10%',
      '민심 패널 아이콘이 상태에 따라 바뀜 (😊 평온 · 😐 술렁임 · 😠 불온 · 🔥 폭동 직전) · 막대도 높을수록 길게',
      '규칙과 저장 파일은 그대로 — 표시만 바뀌어 예전 저장도 똑같이 이어짐']]] },
  { v: 'v3.10.2', date: '2026-12-13', title: '플레이 테스트 수정 · 밸런스 조정', groups: [
    ['⚖️ 밸런스', [
      '<b>고급 주택 · 최고급 주택</b>이 후반에도 쓸모 있게 — 이제 영지 인구 상한(300×영지 수) 자체를 고급 주택 +15 · 최고급 주택 +40 늘림 (예전엔 주택 한도가 300에서 멈춰 영지가 늘면 효과가 없었음) · 상한이 꽉 차도 고급 주택은 지을 수 있음',
      '신대륙 개척 인구 조건 450 → <b>600</b> (계몽 시대 영지전 조건과 맞춤 — 450은 계몽 시대 진입 때 이미 넘어 있어 의미가 없었음)',
      '항로 교역 침몰 위험 왕복 3% → <b>1%</b> (여객선 4척이면 몇 분마다 한 척씩 가라앉던 것)']],
    ['🧭 안내', [
      '계몽 시대 과제 칸: "아직 만드는 중" 문구 대신 ⚓ 항구 → 🛳️ 여객선 → ⛵ 신대륙 개척 (n/9) 단계 표시',
      '도움말: 계몽 시대 단축키(⇧[ ⇧] ⇧\\ 성당·격납고·도서관 · ⇧; ⇧\' 교량·가교 · ⇧, 항구)와 시대 진행 · 강과 다리 · 신대륙 규칙 추가 (예전 "아홉 영지를 얻으면 완성" 문구 정정)',
      '고급 주택 정보창에 인구 효과 표시']]
  ] },
  { v: 'v3.10.1', date: '2026-12-13', title: '가교 설치 중 게임 멈춤 수정', groups: [
    ['🐞 버그 수정', [
      '<b>가교·교량</b>을 고른 채 놓을 수 없는 칸(이미 다리가 있는 칸·길이 없는 칸 등) 위에 마우스를 올리면 화면이 멈추던 문제 수정 — 가교를 놓은 직후 같은 칸을 가리키면 바로 멈췄음',
      '한 프레임에서 그리기 오류가 나도 게임이 멈추지 않고 계속 진행되도록 안전장치 추가']]
  ] },
  { v: 'v3.10', date: '2026-12-09', title: '신대륙 개척 · 바다와 항로 · 연구명 고증', groups: [
    ['🌊 바다와 신대륙', [
      '계몽 시대 5×5 판의 동쪽·남쪽 영지 9곳이 <b>신대륙 영지 1~9</b>로 바뀜 — 옛 대륙과 <b>바다(폭 5칸)</b>로 떨어져 있음 (예전 영지 사이 1칸 → 5칸)',
      '바다에는 교량·가교를 못 놓음 — 옛 대륙 ↔ 신대륙은 <b>배로만</b> 오감 (신대륙 영지끼리는 강으로 나뉜 한 대륙이라 다리 가능)',
      '모래 해안 · 얕은 물 · 깊은 바다 · 움직이는 물결 · 미니맵에도 바다 표시']],
    ['⚓ 항구 · 선박', [
      '<b>항구</b> (⇧, · 장거리 항해술 운용 필요) — 바다와 맞닿은 칸에만 지음. 항구를 누르면 배 건조',
      '🛳️ <b>여객선</b> (최대 4척) — 신대륙 개척 · 항로 교역 / ⚓ <b>함선</b> (최대 3척) — 개척선 호위(침몰 위험 절반) · 항로 순찰 · 습격 때 함포 지원',
      '배가 바다 위를 실제로 오가고, 쉬는 배는 본국 항구 앞에 정박 · 침몰하면 난파선 그림이 잠시 남음']],
    ['⛵ 신대륙 개척 (영지전 대신)', [
      '영지 지도(E)의 ⛵ 신대륙 개척 — 인구 450 · 💰10,000 · 판자 200 · 빵 150 · 개척민 40명 · 쉬는 여객선 1척으로 출항',
      '항해 시간은 항구에서 목적지까지 거리에 비례 (가까운 바닷가에 항구를 지을수록 빠름) · 항해 중 침몰 위험 15% (함선 호위 · 크로노미터로 줄어듦) — 도착하면 영지를 얻고 <b>식민지 항구</b>가 자동으로 서며 <b>항로</b>가 열림',
      '신대륙에서 만든 물자는 <b>식민지 창고</b>에 쌓이고, 쉬는 여객선이 항로를 오가며 본국으로 실어 옴 (교역 중 작은 침몰 위험)',
      '신대륙 9곳을 모두 개척하면 왕국 완성']],
    ['📜 연구명 고증', [
      '<b>전기 운용 → 증기 기관 보급</b> (1712 뉴커먼 — 전기는 19세기) · <b>종교 개혁 → 종교 관용</b> (종교 개혁 1517은 초기 근대의 시작이라, 계몽 시대 직전엔 1648 베스트팔렌 · 1689 관용법)',
      '봉건 시대 <b>노동 분업 → 길드 제도</b> (분업론은 1776 애덤 스미스) · <b>상비군 제도 → 봉건 징집</b> (상비군은 17세기) — 효과는 그대로']],
    ['🔭 계몽 시대 새 연구', [
      '⏱️ <b>경도 측정 (크로노미터)</b> — 항해 -15% · 침몰 위험 절반 / 🟫 <b>동판 선체</b> — 항해 -25% · 적재 +50%',
      '⚙️ <b>와트 증기 기관</b> — 공업 시설 생산 +15% / 📜 <b>사회계약론</b> — 15초마다 민심 +1.5']],
    ['💾 저장', ['v3.9 이전 계몽 시대 저장도 그대로 불러옴 — 신대륙 쪽 건물은 바다 폭만큼 밀려서 옮겨짐']]
  ] },
  { v: 'v3.9', date: '2026-12-09', title: 'Civilio · 기술 스킬 트리 · 계몽 시대로 가는 길', groups: [
    ['🏷️ 이름', ['게임 이름을 <b>Civilio</b>로 바꿈 (시작 화면 금빛 로고 · 상단 표시 · 탭 제목)']],
    ['🌳 기술 발전도 → 스킬 트리', [
      '시대 탭(봉건 · 초기 근대 · 계몽)마다 선행 관계를 선으로 이은 나무 모양으로 한눈에 봄 — 각 칸에 효과 · 선행 · 비용(가진 양/필요량) · 연구 버튼',
      '색: 완료 녹색 · 연구 가능 금색 · 자원 부족 주황 · 선행 미충족 회색 · 👑 = 다음 시대로 가는 시대 연구 (맨 아래 줄)']],
    ['🛳️ 계몽 시대로 가는 시대 연구 (초기 근대)', [
      '<b>장거리 항해술 운용</b> (선행: 은행과 신용 + 중상주의) — 선박(여객선·함선) 운용·건조 해금 (바다 영지에서)',
      '<b>전기 운용</b> (선행: 매뉴팩처 + 과학 혁명) · <b>종교 개혁</b> (선행: 과학 혁명) — 성당 건설 해금',
      '예전 시대 연구였던 은행과 신용 · 매뉴팩처 · 과학 혁명은 그 앞 단계 연구가 됨 (각각 재정 국가 · 선대제 · 인쇄소 뒤)']],
    ['🔭 계몽 시대 연구', [
      '🌉 <b>토목 공학</b> → <b>교량</b> 해금 (가교는 봉건 시대부터 그대로) · 📚 <b>백과전서</b> → 도서관 · 🐎 <b>역마차 운송</b> → 격납고 · 🌾 <b>농업 혁명</b>']],
    ['🔒 개축에 연구 조건', [
      '앞 단계 연구를 마치지 않으면 다음 시대 개축이 안 됨 — ★2: 농장·축산 = 신대륙 작물 · 공업 = 풍차 제재소 · 시장·창고·주택 = 인쇄소 / ★3: 농업 혁명 · 전기 운용 · 토목 공학',
      '시설 정보창과 시대 과제 칸에 필요한 연구를 🔒로 표시']],
    ['🏠 최고급 주택', ['<b>고급 주택</b>을 계몽 시대에 ★3 개축하면 <b>최고급 주택</b>으로 이름과 그림(붉은 벽돌 2층집)이 바뀌고 인구 한도가 주택 2.5채 → 4채 몫으로 늘어남 · 영지 주택은 원래 그림 유지']]
  ]},
  { v: 'v3.8', date: '2026-12-09', title: '강을 잇는 다리 · 계몽 시대 개축', groups: [
    ['🌉 교량 · 가교 (영지 사이 강)', [
      '<b>교량</b> (⇧;): 양쪽 끝 칸이 <b>포장도로</b>일 때만 · 💰1200 · 철광석 60 · 공사 120초 · <b>완공하면 알림</b> · 건너는 속도 그대로',
      '<b>가교</b> (⇧\'): 흙길도 가능 · 💰200 · 목재 30 · 공사 15초 · 배를 엮은 다리라 건널 때 운송 속도 -50%',
      '다 지으면 양쪽 영지의 길이 이어져 물자가 강을 건너감 · 공사 중엔 진행 막대와 남은 시간 표시 · 강에 마우스를 올리면 안내']],
    ['🏛️ 계몽 시대 개축 (2차 업그레이드)', [
      '계몽 시대에 들어서면 모든 시설을 <b>★3</b>까지 개축할 수 있음 (생산 +45%)',
      '<b>밀 농장 · 감자 농장 · 주택 · 창고</b>는 ★3에서 붉은 벽돌 건물로 그림이 바뀜 · 시대 과제 칸에 「가능한 시설 모두 개축」 버튼']],
    ['🆕 계몽 시대 시설', [
      '⛪ <b>성당</b> (⇧[ · 3×3): 영지민 1 · 곳마다 15초에 민심 +2 (최대 3곳)',
      '🐎 <b>격납고</b> (⇧] · 2×2): 영지민 1 · 곳마다 운송 속도 +10% (최대 3곳)',
      '📚 <b>도서관</b> (⇧\\ · 3×3): 영지민 1 · 곳마다 연구 속도 +20% (최대 3곳, 인쇄소와 함께 적용)']],
    ['⚓ 선박 (준비만)', [
      '<b>여객선 · 함선</b> 그림(평소 · 침몰)을 받아 두었고, <b>바다로 떨어진 영지에서만</b> 쓸 수 있게 규칙을 걸어 둠 — 바다 영지는 아직 구상 중이라 지금은 나오지 않음']]
  ]},
  { v: 'v3.7', date: '2026-12-08', title: '영지 사이를 흐르는 강', groups: [
    ['🌊 강', [
      '영지와 영지 사이 잠긴 길목이 이제 <b>강</b>으로 보임 — 흔들리는 모래 기슭, 갈대·돌, 얕은 물과 깊은 물길',
      '물결이 실제로 흐름 (세로 강은 남쪽, 가로 강은 동쪽으로) · 미니맵에도 파란 물줄기 표시',
      '길목에 흩어져 있던 통나무·덤불은 치움']],
    ['🎵 배경음악', [
      '계몽 시대에 들어서면 배경음악이 <b>Steam and Light</b>로 바뀌도록 미리 넣어 둠 (설정창 곡 이름도 표시)']],
    ['🛠️ 앞으로를 위한 준비', [
      '계몽 시대 <b>운하</b>를 위한 자리 마련 — 강과 맞닿은 칸에만 팔 수 있고, 저장 파일에 운하 목록이 함께 저장됨 (아직 지을 수는 없음)']]
  ]},
  { v: 'v3.6', date: '2026-12-08', title: '새 시대의 음악 · 민심과 군비', groups: [
    ['🎵 배경음악', [
      '초기 근대에 들어서면 배경음악이 <b>The New Era</b>로 서서히 바뀜 (설정창에 지금 곡 표시)']],
    ['🎨 새 픽셀 아트', [
      '<b>아군 화승총병</b>(파란 옷 · 모리온 투구) · <b>흉갑 기병</b> · <b>용기병</b> — 초기 근대 습격 때 성문에서 나와 싸움, 맞붙으면 조준 사격·돌격 자세',
      '수비병이 성 앞 반원에 두 줄로 늘어서고, 기병은 양 날개에 섬',
      '<b>풍차 제재소</b> 바탕을 날개 없는 그림으로 교체 — 날개를 걷어낸 자리가 번져 보이던 문제 해결',
      '<b>군사 훈련장</b>(일제 사격 연기) · <b>대포 주조소</b>(용광로 불빛·불똥) 그림']],
    ['🆕 새 시설 · 기술', [
      '🎯 <b>네덜란드식 훈련</b> → <b>군사 훈련장</b> (⇧-): 일하는 곳마다 전체 전투력 +10% (최대 3곳)',
      '💣 <b>대포 주조</b> → <b>대포 주조소</b> (⇧=): 30초마다 철광석 8 + 판자 4 → 대포 1. 영주성 포대(옛 성 2문 · <b>별 모양 요새 6문</b>)에 올라가 습격 때 먼저 쏨 — 1문당 적 전투력 -3 (10웨이브마다 +1), 한 발에 화약 2. 별 모양 요새의 대포 불꽃은 실제로 올린 대포 수만큼만 보임',
      '🎩 <b>용병 고용</b> (재정 국가): 금화로 3웨이브 동안 전투력을 빌림',
      '🧥 <b>군복</b> (선대제): 15초마다 병사 25명당 직물 1 → 전투력 ×1.1 · 민심 +0.5']],
    ['😊 민심', [
      '영지 탭 <b>민심 · 군비</b> 패널: 0~100 (v3.10.3부터 높을수록 좋음), 15초마다 세금·국채·높은 관세·굶주림이 깎고 <b>인쇄소</b>(곳당 +1.5)·군복이 올림 · 방어 실패 -8',
      '<b>75 초과 → 용병단, 50 이하 → 반란군</b> (민심이 낮을수록 반란군이 셈) · 25 이하면 모든 시설 생산 -10%',
      '상단 습격 막대에 다음 적(🎩 용병단 / ✊ 반란군) 표시']],
    ['🛠️ 조정', [
      '초기 근대 <b>첫 안내 창</b> — 시대가 바뀔 때 새로 생긴 것들을 한눈에 (영지 탭에서 다시 보기)',
      '<b>적응 기간</b>: 초기 근대에 들어선 뒤 4웨이브에 걸쳐 적의 화승총(×1.2)·능보 없음(성벽 피해 ×1.5) 보정이 서서히 붙음 — 시대가 바뀌자마자 난이도가 튀던 문제 완화',
      '배경음악 압축(96k → 72k)으로 단일 파일 크기 축소']]]},
  { v: 'v3.5', date: '2026-12-08', title: '인쇄소 그림 · 용병단과 반란군', groups: [
    ['🎨 새 픽셀 아트', [
      '<b>인쇄소</b>를 받은 그림으로 교체 — 굴뚝 연기, 일할 때 인쇄기에서 찍은 종이가 건조대로 날아감',
      '초기 근대 습격의 <b>용병단</b>(깃털 모자·보라 옷)과 <b>반란군</b>(두건·누더기) 전용 그림 — 이전에는 화승총병·도적 그림을 빌려 썼음',
      '행군할 때는 총을 든 자세, 성 앞에서 맞붙으면 <b>조준 사격 자세</b>로 바뀌고 총구에서 불꽃과 연기']]]},
  { v: 'v3.4', date: '2026-12-08', title: '풍차 제재소 · 화약 공방 그림', groups: [
    ['🎨 새 탑 뷰 픽셀 아트', [
      '<b>풍차 제재소</b>를 받은 그림으로 교체 — 풍차 날개가 천천히 돌아가고, 톱질하는 통나무에서 톱밥이 튐',
      '<b>화약 공방</b>을 받은 그림으로 교체 — 굴뚝 연기, 화덕 불빛과 검은 연기']]]},
  { v: 'v3.3', date: '2026-12-08', title: '별 모양 요새 그림 · 설정창 정리', groups: [
    ['🎨 새 탑 뷰 픽셀 아트', [
      '<b>별 모양 요새</b>(능보식 요새로 개축한 영주성)를 받은 그림으로 교체 — 파란 깃발이 펄럭이고, 습격 때 능보의 대포 여섯 문이 번갈아 불을 뿜음']],
    ['🛠️ 개선', [
      '상단 바의 🧪 치트 모드 표시를 없애고 <b>설정창에서만</b> 켜고 끔',
      '<b>설정창이 열려 있는 동안 게임이 멈춤</b> — 닫으면 다시 흐름']]]},
  { v: 'v3.2', date: '2026-12-08', title: '탑 뷰 그림 7종 추가', groups: [
    ['🎨 새 탑 뷰 픽셀 아트', [
      '창고 · 양계장 · 마구간 · 벌목장 · 양 목장 · 직조 공방 · 고급 주택을 받은 그림으로 교체',
      '고급 주택은 그림에 맞춰 2×2로 넓힘 (인구 한도 +25 그대로)']],
    ['✨ 애니메이션', [
      '창고·마구간·벌목장·양 목장·직조 공방·고급 주택 굴뚝 연기',
      '벌목장 도끼질마다 나뭇조각 · 직조 공방 물레 회전과 베틀 북 · 고급 주택 분수 물줄기',
      '양계장 닭이 모이를 쪼며 돌아다님 · 양 목장 새끼 양 · 마구간 말 꼬리 흔들기 (일할 때만 활발)']]]},
  { v: 'v3.1', date: '2026-12-08', title: '탑 뷰 그림 적용과 다듬기', groups: [
    ['🎨 새 탑 뷰 픽셀 아트', [
      '시장 · 철광산 · 빵집 · 대장간 · 영지 주택 · 영주성 · 기습당한 성 · 돼지 농장을 받은 그림으로 교체 (주택은 좌우 반전으로 변화)',
      '감자 · 양모 · 직물 전용 운반꾼']],
    ['✨ 탑 뷰 애니메이션', [
      '굴뚝 연기 · 빵집 화덕 불빛 · 대장간 망치 불똥 · 철광산 광차 오가기 · 영주성 깃발 펄럭임',
      '습격 때 기습당한 성의 화톳불·불길·검은 연기',
      '풍차 제재소 날개 회전 · 양계장·양 목장·마구간 가축이 돌아다님 (일할 때만 활발)',
      '시설 그림자 · 길에 이어진 방향으로 바퀴 자국']],
    ['🏗️ 새 시설', [
      '<b>직조 공방</b> (⇧0) — 양모 2 → 직물 2 (5초)',
      '<b>고급 주택</b> — 인구 한도 +25, 판자 15 · <b>직물 10</b> (직물의 새 쓰임새)']],
    ['⚖️ 밸런스', [
      '<b>금화 수입</b>: 빵 12→14 · 무구 25→30 · 달걀 4→5 · 고기 16→18 · 말 60→70, 일하는 시장 2곳부터 1곳당 단가 +5% (최대 +15%)',
      '<b>성벽 석공</b>: 서 있는 성벽이 초당 0.4씩 저절로 보수 (별 모양 요새 1.5배) — 24웨이브 무렵 누적 피해로 갑자기 무너지던 구간 완화',
      '<b>창병 방진</b> (초기 근대): 적의 약 25%가 기병, 창병 1명이 적 기병 전투력 0.5를 막음']],
    ['🛠️ 확인 · 정리', [
      '풍차 제재소 · 화약 공방이 길로 영주성에 이어졌을 때 실제 생산 확인 (60초에 판자 +37 · 화약 +9)',
      '도움말과 튜토리얼을 탑 뷰 · 새 시스템에 맞게 갱신']]]},
  { v: 'v3.0', date: '2026-12-08', title: '탑 뷰 — 위에서 내려다보는 영지', groups: [
    ['🗺️ 탑 뷰로 시점 변경', [
      '마름모(아이소메트릭) 대신 <b>정사각 칸을 위에서 내려다보는 시점</b> — 땅·길·숲·미니맵·클릭 위치 모두 새 시점으로',
      '모든 시설을 탑 뷰 <b>밑그림</b>으로 다시 그림 (울타리 부지 + 지붕 + 시설별 소품). 받은 그림부터 차례로 교체',
      '밀 농장 · 감자 농장은 새 탑 뷰 픽셀 아트로 교체',
      '이전 버전 저장 파일은 그대로 불러올 수 있음 (카메라 위치만 초기화)']],
    ['⚓ 초기 근대 ② — 새 기술 3종', [
      '<b>신대륙 작물</b> — <b>감자 농장</b> (⇧8): 4초마다 감자 1, 빵집 없이 바로 먹는 식량 1.2. 겨울 감소 5%(밀은 20%), 눈 오는 날 −10%(밀은 −25%)',
      '<b>선대제</b> — <b>양 목장</b> (⇧9): 6초마다 양모 1. 유휴 영지민이 15초마다 1명당 양모 0.2 → <b>직물</b> (최대 40명, 겨울엔 농한기라 2배). 직물 단가 💰30',
      '<b>중상주의</b> — 교역 탭에 <b>수출 계약</b> (정해진 물량을 기한 안에 넘기면 시장가의 1.8배, 어기면 위약금 15%)과 <b>수입 관세</b> (일하는 시장마다 15초에 💰15/35, 대신 축산물 구매가 ×1.2/×1.45)']],
    ['⚔️ 용병단 · 반란군', [
      '초기 근대의 습격은 도적단 대신 <b>용병단</b>과 <b>반란군</b> — 화승총을 써서 전투력 ×1.2',
      '<b>별 모양 요새가 없으면</b> 성벽 피해 ×1.5, 평소 습격에도 10%가 성벽 너머로 사격해 병사와 싸움',
      '세금을 "높음"으로 두거나 빚이 많으면 <b>반란군</b>이 일어나고, 무거운 세금 때문에 ×1.15 더 강해짐']]]},
  { v: 'v2.8', date: '2026-12-08', title: '초기 근대 — 창과 총, 별 모양 요새', groups: [
    ['⚓ 초기 근대 기술 6종 (초기 근대에 들어서면 바로 연구)', [
      '<b>풍차 제재소</b> (⇧5, 3×3) — 목재 2 → <b>판자</b> 3 (4초). 1594년 네덜란드 풍력 제재소, 손톱질보다 약 30배 빠름',
      '<b>화약 공방</b> (⇧6) — 목재(숯) 2 → <b>화약</b> 1 (6초)',
      '<b>창과 총 (파이크 앤 샷)</b> — <b>화승총병</b> 징집 (무구 1 · 화약 3 · 식량 4.5). 전투력 2.5, 단 창병 1명이 총병 2명까지만 엄호하고 싸울 때마다 화약 1 소모',
      '<b>인쇄소</b> (⇧7) — 가동 1곳당 연구 속도 +25% (최대 3곳 +75%)',
      '<b>능보식 요새</b> — 영주성을 <b>별 모양 요새</b>로 개축 (금화 3,000 · 판자 200 · 철광석 300): 성벽 최대 2,000, 대습격 때 성벽을 넘는 적 절반',
      '<b>재정 국가</b> — 세금 4단계 (높음은 생산 -10%) · <b>국채</b> 발행 (즉시 금화 3,000 → 15초마다 75씩 총 3,600 상환, 연체 시 이자)']],
    ['🎨 새 픽셀 아트', [
      '풍차 제재소 · 화약 공방 · 별 모양 요새(개축한 영주성) · 창병 3종 · 화승총병 3종 — 초기 근대 습격 때 창병과 총병이 성문에서 나옴']],
    ['🛠️ 개선', [
      '초기 근대에는 목재 칸 아래에 판자, 무구 칸 아래에 화약을 표시 (마우스를 올리면 순변화)',
      '영지 탭에 <b>⚓ 초기 근대</b> 패널 — 화승총병 · 요새 개축 · 세금 · 국채',
      '좁은 화면(1366~1800px)에서도 상단 바가 한 줄에 들어가도록 정리']]]},
  { v: 'v2.7.1', date: '2026-12-08', title: '정리와 다듬기', groups: [
    ['✨ 새 기능', [
      '<b>게임 안에서 패치노트 보기</b> — 설정(⚙️)과 도움말(H)에 📜 패치노트 버튼']],
    ['🛠️ 개선', [
      '<b>상단 바 정리</b> — 빵·달걀·고기를 🍽️ 식량 칸 하나로 묶어 한 줄에 들어감. 마우스를 올리면 종류별 개수·순증가·판매가를 표로 보여줌',
      '대습격 15초 전 경고에 <b>성벽을 넘어올 적 수와 우리 군 전투력</b>을 함께 표시']],
    ['⚖️ 밸런스', [
      '시작 목재 40 → <b>60</b> — 시뮬레이션 결과 초반 주택·시장·대장간을 연달아 지으면 목재가 약 1분 막히던 구간을 없앰',
      '<b>첫 대습격(Wave 10)</b>만 성벽 우회 40% → <b>30%</b> — 필요 병력 26 → 20. 이후 대습격(20·30…)은 그대로 40%']]]},
  { v: 'v2.7', date: '2026-12-08', title: '시대의 문', groups: [
    ['🆕 새 기능', [
      '<b>시대 과제</b> — 그 시대의 영지를 모두 차지하면 <b>시대 연구 3종</b>(💥화약 무기 · 📰인쇄술 · 🧭항해술)이 나타나고, 모두 마치면 과제가 내려옴',
      '<b>시설 개량 ★</b> — 과제 동안 모든 시설을 개량 (시설 클릭 또는 👑 영지 탭 "모두 개량"). 개량한 시설은 생산 +15%',
      '<b>⚓ 초기 근대</b> — 과제를 마치면 시대가 바뀌고 영지 판이 3×3 → <b>4×4</b>로 넓어짐 (다음 시대 5×5)',
      '<b>🧪 치트 모드</b> (설정 › 테스트) — 소모량 0 · 성벽 고정 · 습격 무적 · 연구/영지/개량/시대 건너뛰기 · 속도 ×30']],
    ['⚖️ 밸런스', [
      '영지전 요구량이 시대마다 증가 — 초기 근대: 인구 420 · 💰15,000 · ⚔️80 · 목재 300 (금화 외 자원은 출정 때 소모)',
      '영지전 패배 시 잃는 금화도 시대에 따라 증가']],
    ['🛠️ 개선', [
      '9개 영지를 모두 차지해도 게임이 끝나지 않고 다음 시대로 이어짐 (예전 엔딩 저장도 이어서 진행 가능)',
      '영지 지도·미니맵이 4×4·5×5 판에 맞게 표시됨']]] },
  { v: 'v2.6', date: '2026-12-08', title: '첫걸음과 전장', groups: [
    ['🆕 새 기능', [
      '<b>튜토리얼</b> — 첫 게임에서 길 깔기 → 빵집 연결 → 영지민 모집 → 연구를 4단계로 안내 (설정에서 다시 보기)',
      '<b>모바일·터치</b> — 한 손가락 이동·탭 선택, 두 손가락 확대, 시설은 같은 자리 두 번 탭으로 건설, ☰ 메뉴 서랍',
      '<b>목재 · 벌목장</b> — 숲 가장자리(2칸 이내)에 짓는 새 시설. 주택·대장간·시장·창고·축사·마구간 건설과 성벽 수리에 목재 필요',
      '<b>말 수레</b> 연구 — 돌길·포장도로에서 운송 속도 ×1.35 (흙길 ×1.1), 수레 앞에 말이 보임',
      '<b>밀 사료 우선순위</b> — 빵집·양계장·돼지 농장 중 어디에 먼저 밀을 보낼지 높음/보통/낮음 지정 (Shift+Z/C)',
      '<b>보이는 습격</b> — 도적단이 숲에서 몰려오고 병사·기병이 성문에서 나와 맞섬. 새 픽셀 아트: 도적 4종·보병 3종·기병 2종']],
    ['⚖️ 밸런스', [
      '돼지 농장: 밀 2 → 고기 1 (7초)',
      '강한 습격(10웨이브마다)은 성벽이 있어도 40%가 우회해 군대와 싸움',
      '겨울 식량 소비 ×1.2 · 가을에 미리 경고']],
    ['🛠️ 개선', [
      '목재 아이콘이 오래된 글꼴에서 네모(□)로 보이던 문제 수정',
      '알림·기록에 굵은 글씨가 태그 그대로 보이던 문제 수정',
      '업데이트마다 자동 점검(스모크 테스트) 실행']]] },
  { v: 'v2.5', date: '2026-12-08', title: '강한 습격', groups: [
    ['🆕 새 기능', ['<b>강한 습격</b> — 10웨이브마다 2배 규모, 15초 전 예고, 눈 오는 날 ×0.7 · 비 ×0.85로 약화', '양계장·돼지 농장이 <b>밀을 사료로 소비</b>']],
    ['⚖️ 밸런스', ['기병 비용 인하: 말 1 · 무구 1 · 식량 3', '마구간 건설비 💰70']]] },
  { v: 'v2.4', date: '2026-12-08', title: '계절과 시대', groups: [
    ['🆕 새 기능', ['<b>기병</b> — 말과 무구로 모집, 보병보다 강함', '<b>계절</b> — 봄·여름·가을·겨울에 따라 농장 생산과 비/눈 확률이 바뀜', '<b>시대 · 배경음악</b> — 시대 표시와 시대별 BGM']],
    ['🛠️ 개선', ['모집 비용을 식량 가치로 계산 (빵·달걀·고기 모두 사용) · 식량 툴팁', 'Shift+1~4 축사 단축키', '그림·소리 파일 분리로 첫 로딩 빨라짐']]] },
  { v: '이전', date: '', title: '초기 업데이트', groups: [
    ['', ['날씨(맑음·비·눈)', '시작 영지 위치 무작위(기본 건물 근처)', '"다음에 할 일" 카드 정리']]] },
];
function patchNotesHTML(openFirst = 1) {
  const block = (n, open) => `<details class="pn"${open ? ' open' : ''}><summary><b>${n.v}</b> ${n.title}${n.date ? ` <small>${n.date}</small>` : ''}</summary>
    ${n.groups.map(([h, li]) => `${h ? `<div class="pn-h">${h}</div>` : ''}<ul>${li.map(x => `<li>${x}</li>`).join('')}</ul>`).join('')}</details>`;
  // v3.15 다국어: 번역해 둔 최근 3개만, 그 이전 기록은 한국어로만 있다고 안내
  if (typeof I18N !== 'undefined' && I18N.lang !== 'ko') return PATCH_NOTES.slice(0, PATCH_TR).map((n, i) => block(n, i < openFirst)).join('') + `<div class="pn-h" style="opacity:.7">이전 패치노트는 한국어로만 제공됩니다</div>`;
  return PATCH_NOTES.map((n, i) => block(n, i < openFirst)).join('');
}
function renderPatchNotes() {
  const el = document.getElementById('patch-panel'); if (!el) return;
  const prev = settings.lastSeenVersion, played = !!readSlot(SAVE_KEY_AUTO);
  const fresh = prev !== GAME_VERSION && (prev || played);
  el.innerHTML = `<div class="pn-title">📜 패치노트 ${fresh ? `<span class="pn-new">NEW${prev ? ` · ${prev} → ${GAME_VERSION}` : ` · ${GAME_VERSION}`}</span>` : ''}</div>${patchNotesHTML()}`;
}
function renderPatchModal() {
  document.getElementById('modal-patch').innerHTML = `<h2>📜 패치노트 ${xBtn}</h2><div class="sub">현재 버전 ${GAME_VERSION} · 버전을 눌러 펼치기</div><div class="patch-panel in-modal">${patchNotesHTML()}</div>`;
}
function markVersionSeen() { if (settings.lastSeenVersion !== GAME_VERSION) { settings.lastSeenVersion = GAME_VERSION; saveSettings(); } }
renderPatchNotes();
refreshCheatBadge();
