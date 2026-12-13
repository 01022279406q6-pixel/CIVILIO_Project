
// ══ 초기 근대 ③ (v3.6) — 군사 훈련장 · 대포 주조소 · 요새 포대 · 민심 · 아군 용병 · 군복 ══════
// 고증 메모
//  · 네덜란드식 훈련: 1590년대 마우리츠 판 나사우 — 줄마다 번갈아 쏘는 교대 일제 사격, 반복 훈련으로 대열 유지
//  · 대포 주조: 16~17세기 청동·주철 대포 — 능보 위 포대가 다가오는 적을 먼저 쏨 (별 모양 요새의 핵심)
//  · 용병 계약: 30년 전쟁(1618~48) — 돈을 받는 동안만 싸우는 용병 부대 (발렌슈타인)
//  · 군복: 17세기 후반 상비군과 함께 통일된 제복 보급 — 사기와 소속감
//  · 민심: 무거운 세금·빚·굶주림이 쌓이면 농민 봉기 — 인쇄물(소책자·공고문)이 여론을 다독임
const DRILL = { per: 0.1, max: 3 };                       // 일하는 훈련장 1곳당 전체 전투력 +10% (최대 3곳)
const FOUNDRY = { t: 30, ore: 8, plank: 4 };              // 30초마다 철광석 8 + 판자 4 → 대포 1
const CANNON = { powder: 2 };                             // 습격 때 한 발 쏠 때 화약 2
function cannonSlots() { return state.starFort ? 6 : 2; } // 별 모양 요새: 능보 6곳 포대 · 옛 성: 성문 위 2문
function cannonPow() { return 3 + Math.floor(state.wave / 10); }   // 대포 1문이 깎는 적 전투력 (웨이브가 갈수록 큰 대포)
const HIRE = { waves: 3 };
function hireCost() { return 300 + state.wave * 30; }
function hirePow() { return Math.round(8 + state.wave * 0.6); }
const UNIFORM = { t: 15, per: 25, mult: 1.1 };            // 15초마다 병사 25명당 직물 1 → 전투력 ×1.1
const UNREST_T = 15;

Object.assign(BUILDINGS, {
  drillground: { name: '군사 훈련장', cost: 260, plank: 30, color: '#7a6a4a', icon: '🎯', key: '⇧-', era: 'early_modern', tech: 'drill',
    desc: '영지민 1 · 곳마다 전체 전투력 +10% (최대 3곳 +30%) · 네덜란드식 훈련 — 줄마다 번갈아 쏘는 교대 일제 사격' },
  foundry: { name: '대포 주조소', cost: 400, plank: 40, color: '#5a4a3a', icon: '💣', key: '⇧=', era: 'early_modern', tech: 'artillery',
    desc: `영지민 1 · ${FOUNDRY.t}초마다 철광석 ${FOUNDRY.ore} + 판자 ${FOUNDRY.plank} → 대포 1 (영주성 포대로) · 저장소와 길로 이어야 함` }
});
BUILD_ORDER.push('drillground', 'foundry');
WORKER_BUILDING_TYPES.add('drillground'); WORKER_BUILDING_TYPES.add('foundry');
Object.assign(STAFF_RANK, { drillground: 3, foundry: 2 });
TECHS.push(
  { id: 'drill', minEra: 'early_modern', icon: '🎯', name: '네덜란드식 훈련', cost: { gold: 2200, plank: 60, powder: 20 }, time: 60, req: ['pike_shot'],
    gives: '군사 훈련장 건설 (⇧-) — 곳마다 전체 전투력 +10% (최대 +30%)', automates: '모아 놓은 병사 → 훈련으로 대열을 지키는 군대 (1590년대 마우리츠)' },
  { id: 'artillery', minEra: 'early_modern', icon: '💣', name: '대포 주조', cost: { gold: 3000, ore: 200, powder: 30 }, time: 75, req: ['bastion'],
    gives: `대포 주조소 건설 (⇧=) — 영주성 포대에 대포 배치 (옛 성 2문 · 별 모양 요새 6문). 습격 때 먼저 쏴서 대포 1문당 적 전투력을 깎음 (한 발에 화약 ${CANNON.powder})`, automates: '성벽에 기대는 방어 → 능보 위 포대가 먼저 쏘는 방어' }
);
for (const t of TECHS.slice(-2)) TECH_BY_ID[t.id] = t;

// ── 전투력 보정 ──
function drillCount() { return Math.min(DRILL.max, staffedCount('drillground')); }
function uniformActive() { return isEarlyModern() && hasTech('putting_out') && state.policy.uniform && state.uniformOk; }
function armyMult() { return (1 + DRILL.per * drillCount()) * (uniformActive() ? UNIFORM.mult : 1); }
function hiredPower() { return state.hired ? state.hired.pow : 0; }
// 습격 때 쏠 수 있는 대포 수 (배치된 대포 · 포대 자리 · 화약)
function cannonShots() { return Math.max(0, Math.min(state.cannon || 0, cannonSlots(), Math.floor((state.powder || 0) / CANNON.powder))); }
function fireCannons() { const n = cannonShots(); if (n) { state.powder -= n * CANNON.powder; state.counters.consumed.powder += n * CANNON.powder; } return n; }

// ── 대포 주조소 (productionTick 에서 부름) ──
function foundryTick(b, c, r, dt) {
  const sr = storageRoute(b, c, r);
  if (!sr) { setStatus(b, 'noroute'); return; }
  if (!(b.progress > 0) && (state.ore < FOUNDRY.ore || state.plank < FOUNDRY.plank)) { setStatus(b, 'wait'); return; }
  if ((state.cannon || 0) >= cannonSlots() + 2) { setStatus(b, 'wait'); return; }   // 포대가 꽉 차면(예비 2문까지) 멈춤
  if (!(b.progress > 0)) { state.ore -= FOUNDRY.ore; state.plank -= FOUNDRY.plank; state.counters.consumed.ore += FOUNDRY.ore; state.counters.consumed.plank += FOUNDRY.plank; b.progress = 0.0001; }
  b.progress += dt / FOUNDRY.t * lvlMult(b);
  if (b.progress >= 1) {
    b.progress = 0; b.cycle = (b.cycle || 0) + 1; state.cannon = (state.cannon || 0) + 1;
    notify(`💣 대포 1문 주조 — 포대 ${Math.min(state.cannon, cannonSlots())}/${cannonSlots()}${state.cannon > cannonSlots() ? ` (예비 ${state.cannon - cannonSlots()})` : ''}`, 'good');
  }
  setStatus(b, 'ok');
}

// ── 민심 ──
//  v3.10.3: 화면의 민심은 높을수록 좋음 (100 평온 ~ 0 봉기 직전). 내부 값 state.unrest 는 예전 그대로 '불만'(0 평온 ~ 100 봉기 직전)이라
//  저장 파일·계산은 바뀌지 않고, 보여 줄 때만 mood() = 100 - 불만 · 변화량은 부호를 뒤집어 표시함
function mood(u = state.unrest ?? 20) { return Math.round(100 - u); }
function moodIcon(u = state.unrest ?? 20) { return u >= 75 ? '🔥' : u >= 50 ? '😠' : u >= 25 ? '😐' : '😊'; }
const moodSign = v => `${-v > 0 ? '+' : ''}${+(-v).toFixed(1)}`;   // 불만 변화량 → 민심 변화량 글자
function unrestFactors() {
  const f = [], tax = state.policy.tax || 0;
  f.push([`🏛️ 세금 ${TAX[tax].name}`, [-2, -0.5, 1, 4][tax]]);
  const b = typeof bondsOut === 'function' ? bondsOut() : 0; if (b >= 2) f.push([`🏦 국채 ${b}장`, b - 1]);
  if ((state.policy.tariff || 0) >= 2) f.push(['🚢 높은 관세 (물가)', 1]);
  if (state.starving) f.push(['🍞 굶주림', 5]);
  const pr = Math.min(3, staffedCount('printshop')); if (pr) f.push([`📰 인쇄소 ${pr}곳 (소책자·공고문)`, -1.5 * pr]);
  if (uniformActive()) f.push(['🧥 군복 지급', -0.5]);
  if (hasTech('social_contract')) f.push(['📜 사회계약론', -1.5]);   // v3.10
  const ch = churchCount(); if (ch) f.push([`⛪ 성당 ${ch}곳 (위로·구호)`, -CHURCH.per * ch]);   // v3.8
  const mo = monasteryCount(); if (mo) f.push([`✝️ 수도원 ${mo}곳 (기도·구호)`, -0.5 * mo]);   // v3.11 성당의 1/4
  return f;
}
function unrestDelta() { return unrestFactors().reduce((s, [, v]) => s + v, 0); }
function unrestBump(v, why) {
  if (!isEarlyModern()) return;
  state.unrest = Math.max(0, Math.min(100, (state.unrest ?? 20) + v));
  if (why && v > 0) notify(`😠 민심 악화 (-${v}) — ${why} · 민심 ${mood()}/100`, 'warn');
}
function unrestLabel(u = state.unrest ?? 20) { return u >= 75 ? ['폭동 직전', 'bad'] : u >= 50 ? ['불온', 'bad'] : u >= 25 ? ['술렁임', 'warn'] : ['평온', 'good']; }

// ── 적응 기간: 초기 근대에 들어선 뒤 4웨이브에 걸쳐 화승총·성벽 피해 보정이 서서히 붙음 ──
function emRamp(w = state.wave) { if (!state.emStartWave) return 1; return Math.max(0.25, Math.min(1, (w - state.emStartWave + 1) / 4)); }

// ── 매 틱 ──
function earlyModern3Tick(dt) {
  if (!isEarlyModern()) return;
  if (!state.emStartWave) state.emStartWave = state.wave;
  // 민심
  state.unrestT = (state.unrestT || 0) + dt;
  if (state.unrestT >= UNREST_T) {
    state.unrestT -= UNREST_T;
    const before = state.unrest ?? 20;
    state.unrest = Math.max(0, Math.min(100, before + unrestDelta()));
    if (before < 75 && state.unrest >= 75) notify('🔥 민심이 폭동 직전입니다! 모든 시설 생산 -10% · 다음 습격은 반란군 — 세금을 낮추거나 인쇄소를 돌리세요.', 'warn', true);
    else if (before < 50 && state.unrest >= 50) notify('😠 민심이 불온합니다 — 다음 습격은 반란군이 됩니다.', 'warn', true);
  }
  // 군복: 15초마다 직물로 지급
  state.uniformT = (state.uniformT || 0) + dt;
  if (state.uniformT >= UNIFORM.t) {
    state.uniformT -= UNIFORM.t;
    if (hasTech('putting_out') && state.policy.uniform && state.army > 0) {
      const need = Math.max(1, Math.ceil(state.army / UNIFORM.per));
      if (state.cloth >= need) { state.cloth -= need; state.counters.consumed.cloth += need; state.uniformOk = true; }
      else { if (state.uniformOk) notify(`🧥 직물이 모자라 군복을 지급하지 못했습니다 (필요 ${need}) — 전투력 보너스 중단`, 'warn'); state.uniformOk = false; }
    } else state.uniformOk = false;
  }
}
// 웨이브가 끝날 때 (습격 처리 뒤)
function afterRaidEM() {
  if (!state.hired) return;
  state.hired.waves -= 1;
  if (state.hired.waves <= 0) { state.hired = null; notify('🎩 용병 계약이 끝나 용병대가 떠났습니다.', ''); }
}

// ── 아군 용병 고용 ──
function hireMercs() {
  if (!hasTech('fiscal')) { notify('🔒 재정 국가 연구가 필요합니다.', 'warn'); return; }
  if (state.hired) { notify('이미 용병대와 계약 중입니다.', 'warn'); return; }
  const cost = hireCost(); if (state.gold < cost) { notify(`금화가 모자랍니다 (💰${cost})`, 'warn'); return; }
  state.gold -= cost; state.counters.consumed.gold += cost;
  state.hired = { pow: hirePow(), waves: HIRE.waves };
  notify(`🎩 용병대 고용 — 💰${cost} · 전투력 +${state.hired.pow} (${HIRE.waves}웨이브)`, 'good');
  updateUI(true);
}
function setUniform(on) { state.policy.uniform = !!on; if (!on) state.uniformOk = false; else state.uniformT = UNIFORM.t; emSig = ''; updateUI(true); }

// ── 영지 탭: 군사 · 민심 패널 ──
let em3Sig = '';
function renderEM3() {
  const el = document.getElementById('em3-panel'); if (!el) return;
  if (!isEarlyModern()) { el.style.display = 'none'; return; }
  el.style.display = '';
  const u = state.unrest ?? 20, d = unrestDelta(), [ul, uc] = unrestLabel(u);
  const sig = [Math.round(u), d.toFixed(1), hasTech('drill'), hasTech('artillery'), hasTech('fiscal'), hasTech('putting_out'), drillCount(), state.cannon, cannonShots(), state.starFort,
    state.hired ? state.hired.waves : 0, state.gold >= hireCost(), state.wave, state.policy.uniform, state.uniformOk, Math.floor(state.cloth)].join('|');
  if (sig === em3Sig) return; em3Sig = sig;
  const lock = t => `<div class="muted" style="font-size:11px">🔒 ${TECH_BY_ID[t].icon} ${TECH_BY_ID[t].name} 연구 필요</div>`;
  let h = `<h4>${moodIcon(u)} 민심 · 🎯 군비 <span>반란 · 훈련 · 포대 · 용병 · 군복</span></h4>`;
  // 민심
  h += `<div class="card" style="margin-bottom:8px"><b>${moodIcon(u)} 민심</b> <span class="${uc}">${ul}</span> <small class="muted">${mood(u)}/100 · 15초마다 ${d ? moodSign(d) : '±0'}</small>
    <div class="pbar" style="margin:5px 0"><i style="width:${100 - u}%;background:${u >= 75 ? '#e0533d' : u >= 50 ? '#e08a3d' : u >= 25 ? '#d8c04a' : '#6bc46b'}"></i></div>
    <div class="muted" style="font-size:11px">${unrestFactors().map(([k, v]) => `${k} <b class="${v > 0 ? 'bad' : 'good'}">${moodSign(v)}</b>`).join(' · ') || '변화 없음'}<br>
    민심이 높을수록 좋음 · 75 넘으면 습격은 용병단, <b>50 이하면 반란군</b>(민심이 낮을수록 세짐) · 25 이하면 모든 시설 생산 -10% · 방어에 실패하면 -8</div></div>`;
  // 훈련장 · 포대
  h += `<div class="card" style="margin-bottom:8px"><b>🎯 군사 훈련장</b> `;
  h += hasTech('drill') ? `<small class="muted">일하는 ${drillCount()}/${DRILL.max}곳 · 전체 전투력 ×${(1 + DRILL.per * drillCount()).toFixed(1)}</small>` : lock('drill');
  h += `<div style="margin-top:6px"><b>💣 영주성 포대</b> `;
  if (hasTech('artillery')) {
    const n = state.cannon || 0, sl = cannonSlots(), sh = cannonShots();
    h += `<small class="muted">대포 ${Math.min(n, sl)}/${sl}문${n > sl ? ` (예비 ${n - sl})` : ''}${state.starFort ? '' : ' · 별 모양 요새면 6문'}</small>
      <div class="muted" style="font-size:11px">습격 때 먼저 ${sh}문 발사 → 적 전투력 <b>-${sh * cannonPow()}</b> (1문당 ${cannonPow()} · 화약 ${CANNON.powder}씩)${sh < Math.min(n, sl) ? ' <span class="bad">화약 부족</span>' : ''}</div>`;
  } else h += lock('artillery');
  h += `</div></div>`;
  // 용병 · 군복
  h += `<div class="card"><b>🎩 용병 고용</b> `;
  if (hasTech('fiscal')) {
    h += state.hired ? `<span class="good">계약 중</span> <small class="muted">전투력 +${state.hired.pow} · 남은 ${state.hired.waves}웨이브</small>`
      : `<small class="muted">${HIRE.waves}웨이브 동안 전투력 +${hirePow()}</small><div class="btn-row" style="margin-top:4px"><button class="btn2 gold" ${state.gold >= hireCost() ? '' : 'disabled'} onclick="hireMercs()">🎩 고용 · 💰${hireCost()}</button></div>`;
  } else h += lock('fiscal');
  h += `<div style="margin-top:6px"><b>🧥 군복</b> `;
  if (hasTech('putting_out')) {
    const need = Math.max(1, Math.ceil(state.army / UNIFORM.per));
    h += `<label class="toggle" style="margin:4px 0"><input type="checkbox" ${state.policy.uniform ? 'checked' : ''} onchange="setUniform(this.checked)"><div>병사에게 군복 지급<small>15초마다 직물 ${need} (병사 ${UNIFORM.per}명당 1) → 전투력 ×${UNIFORM.mult} · 민심 +0.5 ${state.policy.uniform ? (state.uniformOk ? '<span class="good">✔ 지급 중</span>' : '<span class="bad">직물 대기</span>') : ''}</small></div></label>`;
  } else h += lock('putting_out');
  h += `</div></div><div class="btn-row" style="margin-top:6px"><button class="btn2" onclick="showEraIntro()">⚓ 초기 근대 안내 다시 보기</button></div>`;
  el.innerHTML = h;
}

// ── 초기 근대 첫 안내 ──
const EM_INTRO = [
  ['⚓', '새 시대', '영지 판이 4×4로 넓어지고, 배경음악이 <b>The New Era</b>로 바뀝니다.'],
  ['🌬️', '새 자원 — 판자 · 화약', '풍차 제재소(목재 → 판자) · 화약 공방(목재 → 화약). 판자는 근대 시설과 요새의 재료입니다.'],
  ['🔫', '창과 총', '화승총병은 강하지만 창병의 엄호와 화약이 필요합니다. 훈련장·군복·용병으로 군대를 키우세요.'],
  ['⭐', '별 모양 요새', '능보식 요새 연구 뒤 <b>영주성을 클릭 → ⬆️ 업그레이드</b>. 대포 주조 연구로 포대에 대포를 올립니다.'],
  ['😊', '민심', '민심은 높을수록 좋습니다 (100 평온 ~ 0 봉기 직전). 무거운 세금·빚·굶주림은 민심을 깎고, 50 이하로 떨어지면 <b>반란군</b>이 쳐들어옵니다. 인쇄소가 여론을 다독입니다.'],
  ['🚢', '돈 버는 법', '세금·국채(재정 국가) · 수출 계약·관세(중상주의) · 선대제(유휴 영지민이 양모 → 직물).'],
  ['🛡️', '적응 기간', `처음 4웨이브 동안은 적의 화승총·성벽 피해 보정이 서서히 붙습니다. 그 사이 요새와 총병을 준비하세요.`]
];
function showEraIntro() {
  const m = document.getElementById('modal-eraintro'); if (!m) return;
  m.innerHTML = `<h2>⚓ 초기 근대에 들어섰습니다 ${xBtn}</h2><div class="sub">새로 바뀌는 것 — 영지 탭의 <b>😊 민심 · 🎯 군비</b> 패널에서 다시 열 수 있습니다</div>
    <div class="era-intro">${EM_INTRO.map(([i, t, d]) => `<div class="ei"><span>${i}</span><div><b>${t}</b><small>${d}</small></div></div>`).join('')}</div>
    <div class="btn-row" style="margin-top:12px"><button class="btn2 gold" onclick="closeModal()">시작하기</button></div>`;
  openModal('eraintro');
}
