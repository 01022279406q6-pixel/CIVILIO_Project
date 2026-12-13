
// ══ 초기 근대 ② (v3.0) — 신대륙 작물 · 선대제 · 중상주의 · 용병단과 반란군 ══════
// 고증 메모
//  · 감자: 16세기 말 유럽 전래, 18세기에 널리 퍼짐 — 같은 땅에서 밀보다 많은 열량, 추위·흉년에 강함
//  · 선대제(Putting-out): 상인이 양모를 농가에 맡기고 농한기(겨울)에 실을 잣고 천을 짜게 한 뒤 삯을 줌
//  · 중상주의: 수출을 늘려 금은을 모으고, 관세로 수입을 막음 (콜베르 · 항해법)
//  · 용병단: 30년 전쟁(1618~48) 무렵 용병 부대가 화승총·창을 들고 약탈 · 반란군: 무거운 세금에 맞선 농민 봉기
const PUTOUT = { t: 15, rate: 0.2, winter: 2, cap: 40 };   // 15초마다 유휴 영지민 1명당 양모 0.2 → 직물 0.2 (겨울 2배 · 최대 40명)
const TARIFF = [
  { name: '관세 없음', income: 0,  buy: 1 },
  { name: '낮은 관세', income: 15, buy: 1.2 },
  { name: '높은 관세', income: 35, buy: 1.45 }
];   // income: 15초마다 일하는 시장 1곳당 금화 (최대 4곳) · buy: 시장 구매가 배율
const CONTRACT_GOODS = [['cloth', 20, 60], ['plank', 40, 120], ['powder', 15, 45], ['potato', 40, 120], ['bread', 30, 90], ['gear', 15, 45], ['horse', 4, 12], ['wool', 30, 80]];
const CONTRACT_BONUS = 1.8, CONTRACT_TIME = 240, CONTRACT_GAP = 40;

function potatoFarmMult() {
  if (!seasonsOn()) return 1;
  const se = calendar().season.id, wk = weatherKind();
  return (se === 'winter' ? 0.95 : se === 'autumn' ? 1.15 : 1) * (wk === 'snow' ? 0.9 : wk === 'rain' ? 1.1 : 1);   // 밀: 겨울 0.8 × 눈 0.75
}
function buyPrice(k) { return Math.round(BUY_PRICE[k] * (hasTech('mercantile') ? TARIFF[state.policy.tariff || 0].buy : 1)); }
function isWinter() { return seasonsOn() && calendar().season.id === 'winter'; }

// ── 습격 상대: 초기 근대에는 용병단 · 반란군 (화승총) ──
function enemyMods(ri) {
  if (!isEarlyModern()) return ri;
  // 민심으로 적이 정해짐 (u = 내부 불만 값): 불만 25 미만(민심 75 초과) 용병단 · 불만 50 이상(민심 50 이하) 반란군 · 그 사이는 번갈아
  const u = state.unrest ?? 20, rebels = u >= 50 ? true : u < 25 ? false : ri.w % 2 === 0;
  ri.name = rebels ? '반란군' : '용병단'; ri.icon = rebels ? '✊' : '🎩';
  const k = emRamp(ri.w), gm = 1 + 0.2 * k;   // 적응 기간: 4웨이브에 걸쳐 보정이 서서히 붙음
  ri.power = Math.round(ri.power * gm); ri.notes.push(`🔫 화승총 ×${gm.toFixed(2)}${k < 1 ? ' (적응 기간)' : ''}`);
  if (rebels && u > 30) { const m = 1 + (u - 30) / 200; ri.power = Math.round(ri.power * m); ri.notes.push(`😠 민심 ${mood(u)} ×${m.toFixed(2)}`); }
  if (!state.starFort) { ri.wallMult = 1 + 0.5 * k; ri.shotOver = 0.1 * k; ri.notes.push(`🧱 능보 없음: 성벽 피해 ×${ri.wallMult.toFixed(2)} · ${Math.round(ri.shotOver * 100)}%가 성벽 너머로 사격`); }
  { const w = warshipCut(ri.power); if (w) { ri.power -= w; ri.notes.push(`⚓ 함선 ${Math.min(SHIPS.warship.max, fleet().warship)}척 함포 지원 -${w}`); } }   // v3.10
  const sh = cannonShots();
  if (sh) { const cut = Math.min(ri.power - 1, sh * cannonPow()); ri.power -= cut; ri.cannons = sh; ri.notes.push(`💣 포대 ${sh}문 -${cut}`); }
  return ri;
}

// ── 매 틱: 선대제 · 관세 · 수출 계약 ──
function earlyModern2Tick(dt) {
  if (!isEarlyModern()) return;
  // 선대제: 유휴 영지민이 양모를 직물로
  if (hasTech('putting_out') && state.policy.putout !== false) {
    state.putoutT = (state.putoutT || 0) + dt;
    if (state.putoutT >= PUTOUT.t) {
      state.putoutT -= PUTOUT.t;
      const n = putoutCapacity(), m = Math.min(Math.floor(state.wool), Math.floor((state.putoutAcc || 0) + n));
      state.putoutAcc = Math.min(5, (state.putoutAcc || 0) + n - m);
      if (m > 0) { state.wool -= m; state.cloth += m; state.counters.consumed.wool += m; state.counters.produced.cloth += m; }
    }
  }
  // 관세 수입
  if (hasTech('mercantile')) {
    state.tradeT = (state.tradeT || 0) + dt;
    if (state.tradeT >= 15) {
      state.tradeT -= 15;
      const g = tariffIncome(); if (g > 0) { state.gold += g; state.counters.produced.gold += g; }
    }
    // 수출 계약: 제안 → 수락 → 기한 안에 납품
    const ct = state.contract;
    if (!ct) { state.contractT = (state.contractT ?? CONTRACT_GAP) - dt; if (state.contractT <= 0) offerContract(); }
    else if (ct.accepted && state.time > ct.until) {
      const pen = Math.round(ct.reward * 0.15); state.gold = Math.max(0, state.gold - pen); state.counters.consumed.gold += pen;
      notify(`🚢 수출 계약 기한 초과 — ${RES[ct.good].name} ${ct.n}개를 넘기지 못해 위약금 💰${pen}`, 'warn', true);
      state.contract = null; state.contractT = CONTRACT_GAP;
    } else if (!ct.accepted && state.time > ct.offerUntil) { state.contract = null; state.contractT = CONTRACT_GAP / 2; }
  }
}
function putoutCapacity() { return Math.min(unassignedWorkers(), PUTOUT.cap) * PUTOUT.rate * (isWinter() ? PUTOUT.winter : 1); }
function markets() { return Math.min(4, staffedCount('market')); }
function tariffIncome() { return TARIFF[state.policy.tariff || 0].income * markets(); }
function setTariff(v) { state.policy.tariff = Math.max(0, Math.min(2, +v || 0)); notify(`🚢 수입 관세: ${TARIFF[state.policy.tariff].name} — 시장 구매가 ×${TARIFF[state.policy.tariff].buy}`, ''); renderSellList(); em2Sig = ''; updateUI(true); }
function setPutout(on) { state.policy.putout = !!on; em2Sig = ''; updateUI(true); }
function offerContract() {
  const pool = CONTRACT_GOODS.filter(([k]) => k !== 'horse' || state.horse > 0 || buildingsList.some(e => e.b.type === 'stable'));
  const [good, lo, hi] = pool[Math.floor(Math.random() * pool.length)];
  const scale = 1 + Math.min(2, state.estates * 0.15), n = Math.round((lo + Math.random() * (hi - lo)) * scale / 5) * 5 || lo;
  state.contract = { good, n, reward: Math.round(n * SELL_PRICE[good] * CONTRACT_BONUS), accepted: false, offerUntil: state.time + 60, until: 0 };
  notify(`🚢 수출 계약 제안: ${RES[good].icon} ${RES[good].name} ${n}개 → 💰${state.contract.reward} (시장가의 ${CONTRACT_BONUS}배) — 교역 탭`, 'good');
  em2Sig = '';
}
function acceptContract() {
  const ct = state.contract; if (!ct || ct.accepted) return;
  ct.accepted = true; ct.until = state.time + CONTRACT_TIME; em2Sig = ''; updateUI(true);
}
function declineContract() { state.contract = null; state.contractT = CONTRACT_GAP; em2Sig = ''; updateUI(true); }
function deliverContract() {
  const ct = state.contract; if (!ct || !ct.accepted) return;
  if (!needMarket()) return;
  if (state[ct.good] < ct.n) { notify(`${RES[ct.good].name}이(가) 모자랍니다. (${Math.floor(state[ct.good])}/${ct.n})`, 'warn'); return; }
  state[ct.good] -= ct.n; state.counters.consumed[ct.good] += ct.n;
  state.gold += ct.reward; state.counters.produced.gold += ct.reward;
  notify(`🚢 수출 계약 완료! ${RES[ct.good].icon} ${ct.n}개 선적 → 💰+${ct.reward}`, 'good', true);
  if (typeof playSfx === 'function') playSfx('anvil', 0.6);
  state.contract = null; state.contractT = CONTRACT_GAP; em2Sig = ''; updateUI(true);
}

// ── UI ──
let em2Sig = '';
function renderEM2() {
  const po = document.getElementById('putout-panel'), mp = document.getElementById('merc-panel');
  if (!po || !mp) return;
  const em = isEarlyModern();
  po.style.display = em ? '' : 'none'; mp.style.display = em ? '' : 'none';
  if (!em) return;
  const ct = state.contract;
  const sig = [hasTech('potato'), hasTech('putting_out'), hasTech('mercantile'), state.policy.putout, Math.floor(state.wool), Math.floor(state.cloth), unassignedWorkers(), isWinter(),
    state.policy.tariff, markets(), ct ? [ct.good, ct.accepted, Math.ceil(((ct.accepted ? ct.until : ct.offerUntil) - state.time) / 5), Math.floor(state[ct.good]) >= ct.n].join() : '-', state.contractT > 0 ? 1 : 0].join('|');
  if (sig === em2Sig) return; em2Sig = sig;
  const lock = t => `<div class="muted" style="font-size:11px">🔒 ${TECH_BY_ID[t].icon} ${TECH_BY_ID[t].name} 연구 필요</div>`;
  // 선대제 · 감자
  let h = `<h4>🧶 선대제 · 🥔 신대륙 작물</h4><div class="card" style="margin-bottom:8px"><b>🧶 선대제</b> `;
  if (hasTech('putting_out')) {
    const cap = putoutCapacity();
    h += `<label class="toggle" style="margin:6px 0"><input type="checkbox" ${state.policy.putout !== false ? 'checked' : ''} onchange="setPutout(this.checked)"><div>유휴 영지민에게 양모를 맡김<small>15초마다 유휴 ${Math.min(unassignedWorkers(), PUTOUT.cap)}명${unassignedWorkers() > PUTOUT.cap ? ` (최대 ${PUTOUT.cap})` : ''} × ${PUTOUT.rate}${isWinter() ? ` × 겨울 ${PUTOUT.winter}` : ''} = 양모 → 직물 <b>${cap.toFixed(1)}</b>개</small></div></label>
      <div class="muted" style="font-size:11px">🐑 양모 <b>${Math.floor(state.wool)}</b> · 🧶 직물 <b>${Math.floor(state.cloth)}</b> (단가 💰${SELL_PRICE.cloth}) · 양 목장(⇧9)에서 양모를 얻습니다. 겨울엔 농한기라 2배로 일합니다.</div>`;
  } else h += lock('putting_out');
  h += `</div><div class="card"><b>🥔 감자 농장</b> `;
  h += hasTech('potato') ? `<div class="muted" style="font-size:11px;margin-top:4px">감자 ${Math.floor(state.potato)} · 식량 가치 ${FOOD_VALUE.potato} (빵집 없이 바로 먹음) · 지금 생산 ×${potatoFarmMult().toFixed(2)} (밀 농장 ×${weatherFarmMult().toFixed(2)})</div>` : lock('potato');
  h += `</div>`;
  if (po.innerHTML !== h) po.innerHTML = h;
  // 중상주의
  let m = `<h4>🚢 중상주의 <span>수출 계약 · 수입 관세</span></h4><div class="card">`;
  if (hasTech('mercantile')) {
    const t = state.policy.tariff || 0;
    m += `<b>수출 계약</b><div style="margin:6px 0">`;
    if (!ct) m += `<span class="muted" style="font-size:11px">다음 제안까지 ${Math.max(0, Math.ceil(state.contractT || 0))}초…</span>`;
    else {
      const have = Math.floor(state[ct.good]), left = Math.max(0, Math.ceil((ct.accepted ? ct.until : ct.offerUntil) - state.time));
      m += `<div>${RES[ct.good].icon} <b>${RES[ct.good].name} ${ct.n}개</b> → 💰<b>${ct.reward}</b> <small class="muted">(보유 ${have})</small></div>
        <div class="muted" style="font-size:11px">${ct.accepted ? `납품 기한 ${left}초 · 못 넘기면 위약금 💰${Math.round(ct.reward * 0.15)}` : `제안 유효 ${left}초 · 수락하면 ${CONTRACT_TIME}초 안에 넘겨야 함`}</div>
        <div class="btn-row" style="margin-top:4px">${ct.accepted ? `<button class="btn2 gold" ${have >= ct.n && hasMarket() ? '' : 'disabled'} onclick="deliverContract()">🚢 선적 (납품)</button>` : `<button class="btn2 gold" onclick="acceptContract()">수락</button><button class="btn2" onclick="declineContract()">거절</button>`}</div>`;
    }
    m += `</div><b>수입 관세</b><div class="btn-row" style="margin:6px 0">${TARIFF.map((x, i) => `<button class="btn2 ${i === t ? 'gold' : ''}" onclick="setTariff(${i})">${x.name}</button>`).join('')}</div>
      <div class="muted" style="font-size:11px">15초마다 💰${tariffIncome()} (일하는 시장 ${markets()}곳 × ${TARIFF[t].income}) · 축산물 구매가 ×${TARIFF[t].buy}</div>`;
  } else m += lock('mercantile');
  m += `</div>`;
  if (mp.innerHTML !== m) mp.innerHTML = m;
}

// ── 개선 (v3.1) ──
// 금화: 일하는 시장이 많을수록 단가가 오름 (시장 1곳 기준, 추가 1곳당 +5%, 최대 +15%)
function sellPrice(k) { const m = typeof staffedCount === 'function' ? Math.min(4, staffedCount('market')) : 1; return Math.round(SELL_PRICE[k] * (1 + 0.05 * Math.max(0, m - 1))); }
// 창병 방진: 적의 약 25%는 기병 — 창병 1명당 적 기병 전투력 0.5를 막음 (초기 근대)
const ENEMY_CAV_SHARE = 0.25;
function pikeVsCav(enemy) { if (!isEarlyModern() && isRivalWave()) return rivalKnightCut(enemy);   // v3.12 봉건 라이벌 기사단
  return isEarlyModern() ? Math.min(pikeCount() * 0.5, Math.max(0, enemy) * ENEMY_CAV_SHARE) : 0; }
// 성벽 석공: 성벽이 서 있는 동안 저절로 조금씩 보수 (초당 0.4, 웨이브당 약 18) — 누적 피해로 갑자기 무너지는 구간 완화
const MASON_RATE = 0.4;
function wallMasonTick(dt) {
  if (state.gameOver || !(state.wallHp > 0) || state.wallHp >= wallMax()) return;
  state.masonAcc = (state.masonAcc || 0) + MASON_RATE * dt * (state.starFort ? 1.5 : 1);
  if (state.masonAcc >= 1) { const n = Math.floor(state.masonAcc); state.masonAcc -= n; state.wallHp = Math.min(wallMax(), state.wallHp + n); }
}
