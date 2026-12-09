
// ══ 초기 근대 (v2.8) ═══════════════════════════════════════
// 고증 메모
//  · 창과 총(파이크 앤 샷): 1560년 이후 화승총병 비중이 늘고, 총검(약 1670) 전까지 창병이 총병을 엄호
//  · 능보식 요새(트라스 이탈리엔): 모서리 능보가 서로 엄호해 사각이 없음 → 긴 공성전
//  · 화약: 초석·유황·숯 — 여기서는 목재를 숯으로 구워 화약 공방에서 만든다
//  · 인쇄소: 금속 활자 인쇄 → 지식 확산 (연구 속도)
//  · 재정 국가: 1693 영국 국채 · 1694 잉글랜드 은행 — 세금과 국채로 전쟁 비용을 마련
//  · 풍차 제재소: 1594 네덜란드 코르넬리스 코르넬리스존 — 손톱질보다 약 30배 빠름
const MUSKET = { gear: 1, powder: 3, food: 4.5 };          // 화승총병 1명 징집 비용
const STAR_FORT = { gold: 3000, plank: 200, ore: 300 };    // 별 모양 요새 개축 비용
const TAX = [                                                 // 15초마다 인구 1명당 금화
  { name: '징수 안 함', rate: 0,   note: '' },
  { name: '낮음',       rate: 0.4, note: '' },
  { name: '보통',       rate: 0.8, note: '' },
  { name: '높음',       rate: 1.3, note: '불만 — 모든 시설 생산 -10%' }
];
const BOND = { gold: 3000, pay: 75, total: 3600, max: 3 };   // 국채 1장: 즉시 3,000 → 15초마다 75씩 총 3,600 상환
const FISCAL_T = 15;

function isEarlyModern() { return eraIndex() >= 1; }
// 교역 목록: 판자·화약은 초기 근대부터
function tradeGoods() { return GOODS.filter(k => isEarlyModern() || !['plank', 'powder', 'potato', 'wool', 'cloth'].includes(k)); }
function staffedCount(type) {
  const st = getStaffed(); let n = 0;
  for (const e of buildingsList) if (e.b.type === type && prioOf(e.b) >= 0 && st.has(`${e.c},${e.r}`)) n++;
  return n;
}
// 인쇄소 1곳당 연구 속도 +25% (최대 3곳)
function researchMult() { return (1 + 0.25 * Math.min(3, staffedCount('printshop'))) * libraryMult(); }   // v3.8 도서관

// ── 화승총병 ──
function canRecruitMusket() {
  return hasTech('pike_shot') && availableWorkers() >= 1 && state.gear >= MUSKET.gear && state.powder >= MUSKET.powder && foodTotal() >= MUSKET.food;
}
function recruitMusket(silent = false) {
  if (!hasTech('pike_shot')) { if (!silent) notify('🔒 창과 총(파이크 앤 샷) 연구가 필요합니다.', 'warn'); return false; }
  if (!canRecruitMusket()) { if (!silent) notify(`화승총병 징집에는 유휴 영지민 · 무구 ${MUSKET.gear} · 화약 ${MUSKET.powder} · 식량 ${MUSKET.food}가 필요합니다.`, 'warn'); return false; }
  spendFood(MUSKET.food); state.gear -= MUSKET.gear; state.powder -= MUSKET.powder;
  state.counters.consumed.gear += MUSKET.gear; state.counters.consumed.powder += MUSKET.powder;
  state.army += 1; state.musket = (state.musket || 0) + 1;
  if (!silent) notify(`🔫 화승총병 1명 징집! (총병 ${state.musket} · 창병 ${pikeCount()} · 전투력 ${fmtPow(armyPower())})`, 'good');
  return true;
}
function recruitMusketMany(n) {
  let done = 0;
  for (let i = 0; i < n; i++) { if (unassignedWorkers() < 1 || !recruitMusket(true)) break; done++; }
  if (done) notify(`🔫 화승총병 ${done}명 징집 (총병 ${state.musket} · 창병 ${pikeCount()} · 전투력 ${fmtPow(armyPower())})`, 'good');
  else notify(`화승총병 징집 조건이 맞지 않습니다. (유휴 영지민 · 무구 ${MUSKET.gear} · 화약 ${MUSKET.powder} · 식량 ${MUSKET.food})`, 'warn');
  updateUI(true);
}
// 총병 → 창병으로 되돌리기 (엄호가 모자랄 때, 화약 3 환급)
function musketToPike(n = 1) {
  n = Math.min(n, state.musket || 0); if (n <= 0) return;
  state.musket -= n; state.powder += n * MUSKET.powder;
  notify(`🛡️ 화승총병 ${n}명을 창병으로 돌렸습니다. (화약 ${n * MUSKET.powder} 환급)`, '');
  updateUI(true);
}
function fmtPow(x) { return Math.round(x * 10) / 10; }
function armyMixText() {
  const pk = pikeCount(), m = state.musket || 0, c = state.cavalry || 0;
  return isEarlyModern() ? `창병 ${pk} · 총병 ${m} · 기병 ${c}` : `보병 ${pk} · 기병 ${c}`;
}

// ── 능보식 요새 ──
function canStarFort() { return hasTech('bastion') && !state.starFort && canAfford(STAR_FORT); }
function buildStarFort() {
  if (state.starFort) return;
  if (!hasTech('bastion')) { notify('🔒 능보식 요새 연구가 필요합니다.', 'warn'); return; }
  if (!canAfford(STAR_FORT)) { notify(`요새 개축 비용이 부족합니다. (${costText(STAR_FORT)})`, 'warn'); return; }
  for (const [k, v] of Object.entries(STAR_FORT)) { state[k] -= v; state.counters.consumed[k] += v; }
  state.starFort = true; state.wallHp = Math.min(wallMax(), state.wallHp + WALL_BASE);
  if (typeof playSfx === 'function') playSfx('anvil', 1);
  notify(`⭐ 영주성을 <b>별 모양 요새</b>로 개축했습니다! 성벽 ${state.wallHp}/${wallMax()} · 대습격 우회 절반`, 'good', true);
  toast('⭐ 별 모양 요새 완성 — 능보가 서로 엄호해 사각이 없습니다.', 'good');
  markGridChanged(); updateUI(true);
}

// 영주성 조사창 · 영지 탭에서 쓰는 개축 카드 (전/후 그림 · 조건 · 비용 · 업그레이드 버튼)
function fortUpgradeSig() { return [isEarlyModern(), state.starFort, techState(TECH_BY_ID.bastion), !!state.research, canAfford(TECH_BY_ID.bastion.cost), state.research?.id === 'bastion' ? Math.floor(state.research.progress / TECH_BY_ID.bastion.time * 20) : 0,
  ...Object.entries(STAR_FORT).map(([k, v]) => state[k] >= v)].join('|'); }
function fortUpgradeHtml() {
  if (state.starFort) return `<div class="fort-up done"><div class="fu-h">⭐ 별 모양 요새 <span class="good">개축 완료</span></div><div class="muted">성벽 최대 ${wallMax()} · 대습격 때 성벽을 넘는 적 절반 · 석공 수리 ×1.5</div></div>`;
  const tb = TECH_BY_ID.bastion, ts = techState(tb), ck = v => v ? '<span class="good">✔</span>' : '<span class="bad">✖</span>';
  const img = k => ART[k] ? `<img src="${ART[k].src}" alt="">` : '';
  let h = `<div class="fort-up${canStarFort() ? ' ready' : ''}"><div class="fu-h">⬆️ 영주성 업그레이드 <small>→ ⭐ 별 모양 요새</small></div>
    <div class="fu-pics">${img('top_lordCastle')}<span>➜</span>${img('top_starFort')}</div>
    <div class="fu-eff">🧱 성벽 최대 1000 → <b>2000</b> (즉시 +1000) · 🛡️ 대습격 때 성벽 넘는 적 <b>절반</b> · 🔨 석공 수리 <b>×1.5</b></div>
    <ul class="fu-req">
      <li>${ck(isEarlyModern())} ⚓ 초기 근대 시대${isEarlyModern() ? '' : ' <small class="muted">— 왕국을 통일하면 열림</small>'}</li>
      <li>${ck(ts === 'done')} ${tb.icon} ${tb.name} 연구${ts === 'done' ? '' : ts === 'active' ? ` <small class="muted">— 연구 중 ${Math.floor(state.research.progress / tb.time * 100)}%</small>` : ts === 'available' ? ` <button class="btn2 blue mini" ${canAfford(tb.cost) && !state.research ? '' : 'disabled'} onclick="startResearch('bastion');updateUI(true)">🔬 연구 시작 · ${costText(tb.cost)}</button>` : ' <small class="muted">— 🔬 기술 창(T)에서 선행 연구 필요</small>'}</li>
      <li>${ck(canAfford(STAR_FORT))} 비용 ${Object.entries(STAR_FORT).map(([k, v]) => `<span class="${state[k] >= v ? '' : 'bad'}">${RES[k].icon}${Math.floor(Math.min(state[k], v))}/${v}</span>`).join(' ')}</li>
    </ul>
    <button class="btn2 gold fu-btn" ${canStarFort() ? '' : 'disabled'} onclick="buildStarFort()">⬆️ 별 모양 요새로 업그레이드</button></div>`;
  return h;
}
function focusCastle() {   // 영주성으로 화면 이동 + 조사창 열기
  const cs = raidCastle(); if (!cs) return;
  const s = buildingFootprint('lordCastle'); centerOnWorld((cs.c + s.w / 2) * TILE_SIZE, (cs.r + s.h / 2) * TILE_SIZE);
  selectBuilding({ c: cs.c, r: cs.r });
}

// ── 재정: 세금 · 국채 ──
function setTax(v) { state.policy.tax = Math.max(0, Math.min(3, +v || 0)); notify(`🏛️ 세율: ${TAX[state.policy.tax].name}${TAX[state.policy.tax].note ? ' — ' + TAX[state.policy.tax].note : ''}`, ''); emSig = ''; updateUI(true); }
function taxIncome() { return hasTech('fiscal') ? Math.floor(state.pop * TAX[state.policy.tax || 0].rate) : 0; }
function bondsOut() { return Math.ceil((state.debt || 0) / BOND.total); }
function issueBond() {
  if (!hasTech('fiscal')) { notify('🔒 재정 국가 연구가 필요합니다.', 'warn'); return; }
  if (bondsOut() >= BOND.max) { notify(`국채는 한 번에 ${BOND.max}장까지만 발행할 수 있습니다. 먼저 갚으세요.`, 'warn'); return; }
  state.gold += BOND.gold; state.counters.produced.gold += BOND.gold; state.debt = (state.debt || 0) + BOND.total;
  notify(`🏦 국채 발행: 💰+${BOND.gold} · 15초마다 💰${BOND.pay}씩 상환 (남은 빚 ${state.debt})`, 'good', true);
  updateUI(true);
}
function fiscalTick(dt) {
  if (!hasTech('fiscal')) return;
  state.fiscalT = (state.fiscalT || 0) + dt;
  if (state.fiscalT < FISCAL_T) return;
  state.fiscalT -= FISCAL_T;
  const tax = taxIncome();
  if (tax > 0) { state.gold += tax; state.counters.produced.gold += tax; }
  if (state.debt > 0) {
    const due = Math.min(state.debt, BOND.pay * bondsOut());
    if (state.gold >= due) { state.gold -= due; state.counters.consumed.gold += due; state.debt -= due; if (state.debt <= 0) notify('🏦 국채를 모두 갚았습니다.', 'good'); }
    else {   // 연체: 낼 수 있는 만큼 내고 남은 액수의 10%가 연체 이자로 붙음
      const paid = Math.floor(state.gold); state.gold -= paid; state.counters.consumed.gold += paid;
      const late = Math.ceil((due - paid) * 0.1); state.debt += late - paid;
      notify(`🏦 국채 상환 연체! 💰${paid}/${due}만 갚음 · 연체 이자 +${late} (남은 빚 ${state.debt})`, 'warn');
    }
  }
}

// ── 영지 탭: 초기 근대 패널 ──
let emSig = '';
function renderEarlyModern(force) {
  const el = document.getElementById('em-panel'); if (!el) return;
  if (!isEarlyModern()) { if (el.innerHTML) el.innerHTML = ''; el.style.display = 'none'; return; }
  el.style.display = '';
  const sig = [hasTech('pike_shot'), hasTech('bastion'), hasTech('fiscal'), state.starFort, state.musket, pikeCount(), Math.floor(state.powder), state.policy.tax, state.debt,
    canRecruitMusket() && unassignedWorkers() >= 1, canStarFort(), staffedCount('printshop'), state.research ? 1 : 0].join('|');
  if (!force && sig === emSig) return; emSig = sig;
  const ok = '<span class="good">✔</span>', lock = t => `<div class="muted" style="font-size:11px">🔒 ${TECH_BY_ID[t].icon} ${TECH_BY_ID[t].name} 연구 필요</div>`;
  let h = `<h4>⚓ 초기 근대 <span>창과 총 · 요새 · 재정</span></h4>`;
  // 군대
  h += `<div class="card" style="margin-bottom:8px"><b>🔫 화승총병</b> <small class="muted">⚔️ ${MUSKET.gear} · ${POWDER_ICON} ${MUSKET.powder} · 🍽️ ${MUSKET.food} / 명</small>`;
  if (hasTech('pike_shot')) {
    const m = state.musket || 0, pk = pikeCount(), cover = Math.min(m, pk * 2), eff = effMusket();
    h += `<div class="muted" style="font-size:11px;margin:4px 0">창병 ${pk}명이 총병 ${pk * 2}명까지 엄호 · 총병 ${m}명 중 <b>${eff}</b>명이 제 힘(전투력 2.5)을 냄${cover > eff ? ` — <span class="bad">화약 부족 (싸울 때 1인당 1)</span>` : m > cover ? ` — <span class="bad">엄호 부족: 창병을 더 두세요</span>` : ''}<br>현재 전투력 <b>${fmtPow(armyPower())}</b> (${armyMixText()})</div>
      <div class="btn-row"><button class="btn2 blue" ${canRecruitMusket() && unassignedWorkers() >= 1 ? '' : 'disabled'} onclick="recruitMusket();updateUI(true)">+1</button><button class="btn2 blue" ${canRecruitMusket() && unassignedWorkers() >= 1 ? '' : 'disabled'} onclick="recruitMusketMany(5)">+5</button><button class="btn2 blue" onclick="recruitMusketMany(9999)">최대</button><button class="btn2" ${m ? '' : 'disabled'} onclick="musketToPike(1)" title="총병 1명을 창병으로 (화약 환급)">→창병</button></div>`;
  } else h += lock('pike_shot');
  h += `</div>`;
  // 요새
  h += `<div class="card" style="margin-bottom:8px"><b>⭐ 별 모양 요새</b> `;
  if (state.starFort) h += `${ok} <small class="muted">성벽 최대 ${wallMax()} · 대습격 우회 절반</small>`;
  else h += `<div class="muted" style="font-size:11px;margin:4px 0">영주성을 능보식 요새로 업그레이드 — 성벽 최대 1000 → 2000, 대습격 때 성벽을 넘는 적 절반${hasTech('bastion') ? '' : ' · 🔒 ' + TECH_BY_ID.bastion.icon + ' ' + TECH_BY_ID.bastion.name + ' 연구 필요'}</div><div class="btn-row"><button class="btn2 gold" ${canStarFort() ? '' : 'disabled'} onclick="buildStarFort()">⬆️ 업그레이드 · ${costText(STAR_FORT)}</button><button class="btn2" onclick="focusCastle()">🏰 영주성 보기</button></div>`;
  h += `</div>`;
  // 재정
  h += `<div class="card"><b>🏛️ 재정</b> `;
  if (hasTech('fiscal')) {
    const t = state.policy.tax || 0;
    h += `<div class="btn-row" style="margin:6px 0">${TAX.map((x, i) => `<button class="btn2 ${i === t ? 'gold' : ''}" onclick="setTax(${i})">${x.name}</button>`).join('')}</div>
      <div class="muted" style="font-size:11px">세금 15초마다 💰${taxIncome()} (인구 ${state.pop} × ${TAX[t].rate})${TAX[t].note ? ` · <span class="bad">${TAX[t].note}</span>` : ''}</div>
      <div class="btn-row" style="margin-top:6px"><button class="btn2" ${bondsOut() >= BOND.max ? 'disabled' : ''} onclick="issueBond()">🏦 국채 발행 💰+${BOND.gold}</button></div>
      <div class="muted" style="font-size:11px">1장당 15초마다 💰${BOND.pay}씩 총 💰${BOND.total} 상환 · 최대 ${BOND.max}장 · 남은 빚 <b>💰${state.debt || 0}</b> (${bondsOut()}장)</div>`;
  } else h += lock('fiscal');
  h += `</div>`;
  const pr = staffedCount('printshop');
  if (pr) h += `<div class="muted" style="font-size:11px;margin-top:6px">📰 인쇄소 ${pr}곳 가동 — 연구 속도 ×${researchMult().toFixed(2)}</div>`;
  el.innerHTML = h;
}
