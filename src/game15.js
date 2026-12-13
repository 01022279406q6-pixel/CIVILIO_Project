// ── v3.12 라이벌 영주 ─────────────────────────────────────
//  각 시대의 마지막 영지에 라이벌 영주가 자리 잡고 있다. 실제로 시뮬레이션하지 않고 '전투력 곡선'으로 성장한다.
//  · 시대 시작 ~ 교차점(cross 웨이브): 같은 웨이브의 '보통 플레이어 전투력'(rivalE)의 1.5배 → 1.0배로 서서히 줄어듦
//  · 교차점 이후: 내 최고 전투력이 는 만큼의 65%만 성장 (최소 성장량 보장 — 손 놓으면 다시 따라옴)
//  · 시대가 바뀌면 새 라이벌이 다시 1.5배로 시작
//  · 침공: 대습격(10·20·30…)과 엇갈려 15·25·35… 웨이브에 도적단 대신 라이벌이 옴 (10웨이브 간격)
//  · 기습 원정: 시대 시작 + 20웨이브부터. 무작위 없이 전투력만으로 승패 (상대 출격 병력 = 라이벌 전투력 × 0.8)
//  · 결전: 시대의 마지막 영지전은 라이벌과의 전투 (전투력 대결 ± 15% 무작위) + 전투 장면
var battleOn = false;
function rivalDef(era = state.era) { return RIVALS.find(d => d.era === era) || null; }
function rivalEraStart() { return eraIndex() === 0 ? 0 : (state.emStartWave || 0); }
// 같은 웨이브 '보통 플레이어'의 전투력 — 대습격 때 성벽을 넘어오는 적(기본의 0.8배)을 막을 만큼
function rivalE(w = state.wave) { return 0.8 * (3 * w + Math.floor((state.pop || 0) / 15)) * (1 + 0.2 * eraIndex()); }
function rivalCurveMult(t, d) { return RIVAL.start - (RIVAL.start - 1) * Math.min(1, Math.max(0, t) / d.cross); }
function rival() {   // 현재 시대의 라이벌 (없으면 만듦 · 시대가 바뀌면 새로 만듦)
  const d = rivalDef(); if (!d) return null;
  let R = state.rival;
  if (!R || R.era !== state.era) {
    const start = rivalEraStart(), t = state.wave - start;
    R = state.rival = { era: state.era, idx: d.idx, start, adj: 1, peak: armyPower(), beaten: 0, lost: 0, expAt: -99, defeated: state.estates > d.idx,
      pow: Math.round(rivalE() * (t <= d.cross ? rivalCurveMult(t, d) : 0.85)) };   // 예전 저장으로 이미 늦은 시점이면 '뒤처진 라이벌'
  }
  return R;
}
function rivalAlive() { const R = rival(); return !!R && !R.defeated && state.estates <= R.idx; }
function rivalPow() { const R = rival(); return R ? Math.max(1, Math.round(R.pow)) : 0; }
function rivalScale(f) { const R = rival(); if (!R) return; R.pow = Math.max(1, R.pow * f); R.adj *= f; }
// 웨이브가 끝날 때마다 성장
function rivalGrow() {
  if (!rivalAlive()) return;
  const R = rival(), d = rivalDef(), t = state.wave - R.start;
  const ap = armyPower(), dp = Math.max(0, ap - R.peak); R.peak = Math.max(R.peak, ap);
  if (t <= d.cross) R.pow = rivalE() * rivalCurveMult(t, d) * R.adj;
  else R.pow += Math.max(RIVAL.minG * (rivalE(state.wave) - rivalE(state.wave - 1)), RIVAL.lateK * dp);
}
// 침공 웨이브: 시대 시작 + from 웨이브 이후, 일의 자리 5 (대습격 10·20·30과 엇갈림)
function isRivalWave(w = state.wave) {
  const d = rivalDef(); if (!d || !rivalAlive()) return false;
  return w - rivalEraStart() >= d.from && w % RIVAL.every === RIVAL.offset;
}
function nextRivalWave() { if (!rivalAlive()) return null; for (let w = state.wave; w < state.wave + 40; w++) if (isRivalWave(w)) return w; return null; }
function rivalRaidInfo(w, base, wk) {
  const d = rivalDef(), lo = base * RIVAL.raidLo, hi = base * RIVAL.raidHi;
  const raw = rivalPow() * 2, m = Math.min(hi, Math.max(lo, raw));
  const power = Math.max(1, Math.round(m * RAID_WEATHER[wk]));
  const notes = [`🏴 ${d.short}의 ${d.troop} (라이벌 전투력 ${rivalPow()})`];
  if (wk !== 'clear') notes.push(`${WEATHER[wk].icon} ${WEATHER[wk].name} ×${RAID_WEATHER[wk]}`);
  let ri = { power, base, strong: true, rival: true, notes, name: '', w };
  ri = enemyMods(ri);
  ri.name = `${d.short}의 ${d.troop}`; ri.icon = '🏴';
  if (!isEarlyModern()) ri.notes.push('🛡️ 기사 돌격 — 보병(창병)이 많을수록 유리');
  return ri;
}
// 봉건 라이벌은 기사 위주 → 보병(창병) 0.5명분이 기사 돌격을 꺾음 (넘어온 적의 30%까지)
function rivalKnightCut(enemy) { return Math.min(pikeCount() * 0.5, Math.max(0, enemy) * 0.3); }
function rivalAfterRaid(w) {
  if (!isRivalWave(w)) return;
  const R = rival(), d = rivalDef(), res = raidFx.result;
  if (res === 'lose') { rivalScale(RIVAL.lost); R.lost++; notify(`🏴 ${d.short}의 ${d.troop}이 약탈해 갔습니다 — 라이벌 전투력 +${Math.round((RIVAL.lost - 1) * 100)}%`, 'warn', true); }
  else { rivalScale(RIVAL.beat); R.beaten++; notify(`🏴 ${d.short}의 ${d.troop}을 물리쳤습니다 — 라이벌 전투력 -${Math.round((1 - RIVAL.beat) * 100)}%`, 'good', true); }
}
function rivalWaveNotes() {   // endWave 뒤 예고
  if (!state.raidsEnabled || inGrace() || state.gameOver || !rivalAlive()) return;
  const d = rivalDef();
  if (isRivalWave()) notify(`🏴 라이벌 침공 예고 — 이번 Wave ${state.wave}에는 도적단 대신 <b>${d.short}의 ${d.troop}</b>이 쳐들어옵니다! (${WAVE_INTERVAL}초 후 · 일부는 성벽을 넘어옴)`, 'warn', true);
  else if (isRivalWave(state.wave + 1)) notify(`📯 척후병 보고: 다음 Wave ${state.wave + 1}에 ${d.short}의 ${d.troop}이 움직입니다.`, 'warn', true);
  const R = rival();
  if (state.wave - R.start === RIVAL.expFrom) notify(`🗡️ 이제 <b>기습 원정</b>을 보낼 수 있습니다 — 영지 탭의 '라이벌 영주'에서. 우리 전투력이 상대 출격 병력보다 크면 반드시 이깁니다.`, 'good', true);
}
// 결전: 이번 영지전 대상이 라이벌 영지
function rivalFinalNext() { return rivalAlive() && state.estates === rival().idx; }
function rivalBattleChance(my = armyPower()) {
  const foe = rivalPow() * RIVAL.home, need = foe / Math.max(1, my);   // 이기려면 (1 ± 무작위) ≥ need
  return Math.max(0, Math.min(1, (1 + RIVAL.rnd - need) / (2 * RIVAL.rnd)));
}
// ── 기습 원정 (전투력만으로 승패 · 무작위 없음) ──
function expTarget() { return Math.round(rivalPow() * RIVAL.expShare); }
function expBlock() {
  if (!rivalAlive()) return '라이벌이 없습니다';
  const R = rival(), t = state.wave - R.start;
  if (t < RIVAL.expFrom) return `Wave ${R.start + RIVAL.expFrom}부터 (시대 시작 + ${RIVAL.expFrom}웨이브)`;
  if (state.wave - R.expAt < RIVAL.expCD) return `재정비 중 — Wave ${R.expAt + RIVAL.expCD}부터`;
  if (state.army < 5) return '병사 5명 이상 필요';
  if (state.gameOver) return '게임 오버';
  return '';
}
function launchExpedition() {
  const why = expBlock(); if (why) { toast(`🗡️ 기습 원정: ${why}`, 'warn'); return; }
  const R = rival(), d = rivalDef(), my = armyPower(), foe = expTarget(), win = my >= foe;
  R.expAt = state.wave;
  if (win) {
    const dead = loseTroops(Math.max(1, Math.round(state.army * RIVAL.expLoss))); state.pop = Math.max(MIN_POP, state.pop - dead);
    const loot = Math.round(rivalPow() * RIVAL.expLoot); state.gold += loot; state.counters.produced.gold += loot;
    rivalScale(RIVAL.expCut);
    notify(`🗡️ 기습 원정 승리! ${d.short}의 출격 병력 ${foe}을 우리 전투력 ${fmtPow(my)}로 꺾었습니다 — 전리품 💰${loot} · 라이벌 전투력 -${Math.round((1 - RIVAL.expCut) * 100)}% · 병사 ${dead}명 전사`, 'good', true);
  } else {
    const dead = loseTroops(Math.max(1, Math.round(state.army * RIVAL.expLossFail))); state.pop = Math.max(MIN_POP, state.pop - dead);
    rivalScale(RIVAL.expFail);
    notify(`🗡️ 기습 원정 실패… 상대 ${foe} > 우리 ${fmtPow(my)} — 병사 ${dead}명 전사 · 라이벌 전투력 +${Math.round((RIVAL.expFail - 1) * 100)}%`, 'warn', true);
  }
  rivalSig = ''; updateUI(true);
}
// ── 영지 탭: 라이벌 영주 칸 ──
var rivalSig = '';
function renderRivalPanel() {
  const el = document.getElementById('rival-panel'); if (!el) return;
  const R = rivalDef() ? rival() : null;
  if (!R) { el.style.display = 'none'; return; }
  el.style.display = '';
  const my = armyPower(), rp = rivalPow(), nw = nextRivalWave(), eb = expBlock();
  const sig = [state.era, R.defeated, rp, Math.round(my), nw, eb, state.estates, state.wave, warEligible()].join('|');
  if (sig === rivalSig) return; rivalSig = sig;
  const d = rivalDef();
  if (R.defeated || state.estates > R.idx) { el.innerHTML = `<h4>🏴 라이벌 영주 <span>${d.name}</span></h4><div class="card good">🏆 ${ESTATE_NAMES[R.idx]}를 차지했습니다. 이 시대의 라이벌은 더 이상 없습니다.</div>`; return; }
  const ratio = my / Math.max(1, rp), bar = Math.min(100, ratio / 2 * 100);
  const t = state.wave - R.start, phase = t <= d.cross ? `성장기 (Wave ${R.start + d.cross}까지 나보다 빠르게 성장)` : '정체기 (내 성장의 65%만큼 성장)';
  el.innerHTML = `<h4>🏴 라이벌 영주 <span>${d.name} · ${ESTATE_NAMES[R.idx]}</span></h4>
    <div class="card" style="margin-bottom:8px">
      <div style="display:flex;justify-content:space-between;font-size:12px"><span>🏴 라이벌 전투력 <b class="bad">${rp}</b></span><span>우리 전투력 <b class="${ratio >= 1 ? 'good' : 'warn'}">${fmtPow(my)}</b></span></div>
      <div class="pbar" style="margin:5px 0;position:relative"><i style="width:${bar}%;background:${ratio >= 1 ? '#6bc46b' : '#e08a3d'}"></i><b style="position:absolute;left:50%;top:-2px;bottom:-2px;width:2px;background:#ffe8a3"></b></div>
      <div class="muted" style="font-size:11px">${phase}<br>${nw ? `다음 침공: <b class="amber">Wave ${nw}</b> (도적단 대신 · 10웨이브마다)` : '침공 없음'} · 막으면 라이벌 -6%, 못 막으면 +5%<br>
      ${state.estates === R.idx ? '⚔️ <b>다음 영지전이 결전</b>입니다 — 라이벌 전투력 ×1.1(성 방어)과 겨룹니다.' : `결전: ${ESTATE_NAMES[R.idx]}(이 시대 마지막 영지)를 두고 치름`}</div>
    </div>
    <button class="btn2 red" style="width:100%" ${eb ? 'disabled' : ''} onclick="launchExpedition()" title="무작위 없음: 우리 전투력 ≥ 상대 출격 병력이면 승리">🗡️ 기습 원정 — 상대 출격 병력 ${expTarget()}${eb ? ` (${eb})` : my >= expTarget() ? ' ✅ 승리 확정' : ' ❌ 병력 부족'}</button>
    <div class="muted" style="font-size:11px;margin-top:4px">승리: 💰${Math.round(rp * RIVAL.expLoot)} · 라이벌 -15% · 병사 10% 전사 / 실패: 병사 25% 전사 · 라이벌 +5% · ${RIVAL.expCD}웨이브마다 1번</div>`;
}
// ── 결전 (시대의 마지막 영지전) ──
function openRivalBattleModal() {
  if (!warEligible()) { toast(`영지전 조건: ${warCondText()}`, 'warn'); return; }
  closeModal();
  const d = rivalDef(), my = armyPower(), foe = Math.round(rivalPow() * RIVAL.home), p = rivalBattleChance(my);
  document.getElementById('war-title').textContent = `⚔️ 결전 — ${d.name}`;
  document.getElementById('war-message').textContent = `${ESTATE_NAMES[rival().idx]}는 라이벌 ${d.name}의 영지입니다. 이번 영지전은 운이 아니라 전투력 대결입니다.\n우리 전투력 ${fmtPow(my)} (${armyMixText()}) vs ${d.short} ${foe} (성 방어 ×${RIVAL.home} 포함) · 전장의 변수 ±${RIVAL.rnd * 100}%\n승리 가능성 약 ${Math.round(p * 100)}%\n승리: 영지 획득 · 전리품 💰${Math.round(rivalPow() * RIVAL.winLoot)} · 병사 ${WAR.winLoss * 100}% 전사\n패배: 금화 ${warLoseGold().toLocaleString()} · 병사 ${RIVAL.battleLoss * 100}% 전사 · 라이벌 +10%\n결전을 치르시겠습니까?`;
  document.getElementById('war-coin').style.display = 'none';
  document.getElementById('war-result').textContent = '';
  document.getElementById('war-actions').innerHTML = '<button onclick="startRivalBattle()">⚔️ 결전</button><button class="war-cancel" onclick="dismissWarOffer()">아니오</button>';
  document.getElementById('war-modal').classList.add('show');
}
function startRivalBattle() {
  if (!warEligible() || !rivalFinalNext()) { dismissWarOffer(); return; }
  state.warOfferDismissed = true;
  for (const [k, v] of Object.entries(warSupplies())) { state[k] -= v; state.counters.consumed[k] += v; }
  const my = armyPower(), foe = rivalPow() * RIVAL.home, roll = 1 + RIVAL.rnd * (2 * Math.random() - 1), win = my * roll >= foe;
  dismissWarOffer();
  playBattle({ my, foe: Math.round(foe), roll, win }, () => resolveRivalBattle(win, my, Math.round(foe), roll));
}
function resolveRivalBattle(win, my, foe, roll) {
  const d = rivalDef(), R = rival();
  if (win) {
    const loot = Math.round(rivalPow() * RIVAL.winLoot); state.gold += loot; state.counters.produced.gold += loot;
    R.defeated = true;
    const { idx, fallen } = claimEstate();
    notify(`🏆 결전 승리! ${d.name}을 꺾고 ${ESTATE_NAMES[idx]}를 차지했습니다 — 전리품 💰${loot} · 병사 ${fallen}명 전사`, 'good', true);
    showWarResult('🏆 결전 승리!', `${d.name}의 성이 함락되었습니다. ${ESTATE_NAMES[idx]}를 획득했습니다.\n전리품 💰${loot.toLocaleString()} · 병사 ${fallen}명 전사 · 영지 ${state.estates}/${MAX_ESTATES}`,
      `우리 ${fmtPow(my)} × 전장 변수 ${roll.toFixed(2)} = ${fmtPow(my * roll)} ≥ 상대 ${foe}`);
    finishEraIfAll();
  } else {
    state.gold = Math.max(0, state.gold - warLoseGold());
    const fallen = loseTroops(Math.floor(state.army * RIVAL.battleLoss)); state.pop = Math.max(0, state.pop - fallen);
    rivalScale(1.1); state.warLosses = (state.warLosses || 0) + 1;
    notify(`💀 결전 패배… 금화 ${warLoseGold().toLocaleString()}과 병사 ${fallen}명을 잃었습니다. ${d.short}의 전투력 +10%`, 'warn', true);
    showWarResult('💀 결전 패배', `${d.short}의 성을 넘지 못했습니다. 금화 ${warLoseGold().toLocaleString()}을 잃고 병사 ${fallen}명이 전사했습니다.\n병력을 키우고 기습 원정으로 라이벌을 약하게 만든 뒤 다시 도전하세요.`,
      `우리 ${fmtPow(my)} × 전장 변수 ${roll.toFixed(2)} = ${fmtPow(my * roll)} < 상대 ${foe}`);
  }
  rivalSig = ''; updateUI(true);
}
function showWarResult(title, msg, res) {
  document.getElementById('war-title').textContent = title;
  document.getElementById('war-message').textContent = msg;
  document.getElementById('war-coin').style.display = 'none';
  document.getElementById('war-result').textContent = res;
  document.getElementById('war-actions').innerHTML = '<button onclick="dismissWarOffer()">확인</button>';
  document.getElementById('war-modal').classList.add('show');
}
// ── 전투 장면 (오버레이 캔버스 · 약 11초 · 게임은 멈춤) ──
function battleEl() {
  let el = document.getElementById('battle');
  if (el) return el;
  el = document.createElement('div'); el.id = 'battle';
  el.innerHTML = '<div class="bt-box"><div class="bt-head"><b id="bt-l">우리 군</b><span id="bt-t">결전</span><b id="bt-r">라이벌</b></div><canvas id="bt-cv" width="720" height="330"></canvas><div class="bt-foot"><span id="bt-msg"></span><button class="btn2 grey" id="bt-skip">건너뛰기 ▶▶</button></div></div>';
  document.body.appendChild(el); return el;
}
function battleUnitsMine() {
  const em = isEarlyModern(), cav = Math.min(1, (state.cavalry || 0) / Math.max(1, state.army)), mus = em ? Math.min(1, (state.musket || 0) / Math.max(1, state.army)) : 0;
  return i => { const q = ((i * 0.618) % 1); return q < cav ? (em ? 'emcav' : 'cavalry') : q < cav + mus ? 'musket' : em ? 'pike' : 'soldier'; };
}
function playBattle(o, done) {
  const el = battleEl(), cv = el.querySelector('#bt-cv'), g = cv.getContext('2d'), d = rivalDef();
  el.querySelector('#bt-l').textContent = `🛡️ 우리 군 ${fmtPow(o.my)}`; el.querySelector('#bt-r').textContent = `🏴 ${d.short} ${o.foe}`;
  el.querySelector('#bt-t').textContent = `⚔️ 결전 — ${ESTATE_NAMES[rival().idx]}`;
  el.style.display = 'flex'; battleOn = true;
  const T = 11, nL = Math.max(6, Math.min(22, Math.round(o.my / 12))), nR = Math.max(6, Math.min(22, Math.round(o.foe / 12)));
  const kindL = battleUnitsMine(), L = [], Rr = [];
  for (let i = 0; i < nL; i++) L.push({ k: kindL(i), row: i % 4, col: Math.floor(i / 4), ph: Math.random() * 6, fall: Math.random() });
  for (let i = 0; i < nR; i++) Rr.push({ k: (i * 0.618) % 1 < d.cavShare ? 'rcav' : 'rinf', v: i % 2, row: i % 4, col: Math.floor(i / 4), ph: Math.random() * 6, fall: Math.random() });
  // 남는 병력 비율: 이긴 쪽은 일부만 남고 진 쪽은 거의 다 쓰러짐
  const effL = o.my * o.roll, effR = o.foe, endL = o.win ? Math.max(0.25, 1 - effR / effL * 0.8) : 0.05, endR = o.win ? 0.05 : Math.max(0.25, 1 - effL / effR * 0.8);
  const t0 = performance.now(); let fin = false;
  const finish = () => { if (fin) return; fin = true; battleOn = false; el.style.display = 'none'; done(); };
  el.querySelector('#bt-skip').onclick = finish;
  const W = cv.width, H = cv.height;
  const frame = now => {
    if (fin) return;
    const t = (now - t0) / 1000, k = Math.min(1, t / T);
    // 땅
    g.fillStyle = '#3d4a24'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#4a5a2c'; for (let i = 0; i < 40; i++) g.fillRect((i * 97) % W, (i * 53) % H, 6, 3);
    g.fillStyle = '#5a4a30'; g.fillRect(0, H * 0.62, W, 10);
    // 라이벌 성 (오른쪽 뒤)
    const cs = sprites.top_rivalCastle; if (cs) { const h = 150, w = cs.width * h / cs.height; g.globalAlpha = 0.9; g.drawImage(cs, W - w - 6, 4, w, h); g.globalAlpha = 1; }
    const bn = sprites.top_rivalBanner; if (bn) { const h = 90, w = bn.width * h / bn.height; g.drawImage(bn, W - w - 200, 30, w, h); }
    // 병력 막대
    const fightK = Math.max(0, Math.min(1, (t - 3) / (T - 4.5)));
    const aliveL = 1 - (1 - endL) * fightK, aliveR = 1 - (1 - endR) * fightK;
    const bar = (x, frac, col, txt) => { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x, H - 26, 300, 16); g.fillStyle = col; g.fillRect(x + 2, H - 24, 296 * frac, 12); g.fillStyle = '#fff'; g.font = 'bold 11px sans-serif'; g.fillText(txt, x + 6, H - 14); };
    bar(14, aliveL, '#6bb0e8', `우리 군 ${Math.round(aliveL * 100)}%`); bar(W - 314, aliveR, '#d0554a', `${d.short} ${Math.round(aliveR * 100)}%`);
    // 병사들: 0~3초 서로 돌진 → 맞붙음
    const adv = Math.min(1, t / 3);
    const draw = (u, side, i, n) => {
      const key = side < 0 ? (UNIT_ART[u.k] || UNIT_ART.soldier)[Math.floor(u.ph * 1000) % (UNIT_ART[u.k] || UNIT_ART.soldier).length] : (UNIT_ART[u.k])[u.v % 2];
      const img = sprites[key], a = ART[key]; if (!img || !a) return;
      const cavU = u.k === 'cavalry' || u.k === 'emcav' || u.k === 'rcav', h = cavU ? 62 : 48;
      const frontX = W / 2 + side * (18 + u.col * 26), startX = side < 0 ? 40 + u.col * 26 : W - 40 - u.col * 26;
      let x = startX + (frontX - startX) * adv, y = 130 + u.row * 42 + (u.col % 2) * 10;
      const down = (side < 0 ? 1 - aliveL : 1 - aliveR) > u.fall;   // 병력이 줄면 그만큼 쓰러짐
      const dir = side < 0 ? 1 : -1, bob = adv < 1 ? Math.abs(Math.sin(t * 10 + u.ph)) * 3 : 0, lunge = adv >= 1 && !down ? Math.max(0, Math.sin(t * 9 + u.ph)) * 6 : 0;
      g.save(); g.translate(x + lunge * dir, y - bob);
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(0, 0, cavU ? 18 : 10, 4, 0, 0, Math.PI * 2); g.fill();
      if (down) { g.rotate(dir * -Math.PI / 2 * 0.9); g.translate(0, h * 0.25); g.filter = 'brightness(.6) saturate(.6)'; g.globalAlpha = 0.85; }
      g.scale(dir, 1); const k2 = h / a.ay; g.drawImage(img, -a.ax * k2, -h, img.width * k2, h); g.restore();
      if (!down && adv >= 1 && Math.sin(t * 14 + u.ph) > 0.8 && u.col === 0) { g.fillStyle = '#fff2a8'; g.fillRect(W / 2 - 4 + Math.sin(u.ph) * 8, y - 30, 3, 3); }
    };
    const all = [...L.map((u, i) => [u, -1, i]), ...Rr.map((u, i) => [u, 1, i])].sort((p, q) => p[0].row - q[0].row);
    for (const [u, s, i] of all) draw(u, s, i, s < 0 ? nL : nR);
    // 자막
    const msg = t < 3 ? '양군이 돌격합니다…' : t < T - 1.5 ? '격전 중!' : o.win ? '🏆 우리 군의 승리!' : '💀 우리 군이 물러납니다…';
    el.querySelector('#bt-msg').textContent = msg;
    if (t >= T - 1.5) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, H / 2 - 34, W, 52); g.fillStyle = o.win ? '#ffe28a' : '#ff9a8a'; g.font = 'bold 30px "Galmuri11", sans-serif'; g.textAlign = 'center'; g.fillText(o.win ? '승리!' : '패배', W / 2, H / 2 + 4); g.textAlign = 'left'; }
    if (t >= T + 0.6) return finish();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
// ── 지도: 잠긴 라이벌 영지에 라이벌 마을을 그림 (시간이 갈수록 시설이 늘어남) ──
function rivalTier() { const R = rival(); return Math.min(RIVAL_PROPS.length, 4 + Math.floor(Math.max(0, state.wave - R.start) / 4)); }
function drawArtAt(key, c, r, wTiles, dim) {
  const img = sprites[key], a = ART[key]; if (!img || !a) return null;
  const p = iso(c + wTiles / 2, r + wTiles), k = wTiles * TILE_P / a.span;
  if (dim) ctx.filter = 'brightness(.78) saturate(.75)';
  ctx.imageSmoothingEnabled = true; ctx.drawImage(img, p.x - a.ax * k, p.y - a.ay * k, img.width * k, img.height * k);
  if (dim) ctx.filter = 'none';
  return p.y - a.ay * k;
}
function drawRivalEstate(visible) {
  if (!rivalAlive() || !sprites.top_rivalCastle) return;
  const R = rival(), o = getEstateOrigin(R.idx);
  if (!visible(o.c, o.r, FIELD_COLS, FIELD_ROWS)) return;
  const list = RIVAL_PROPS.slice(0, rivalTier()).map(([k, c, r, w]) => [k, c, r, w, true]);
  list.push(['top_rivalCastle', 8, 6, 6, false], ['top_rivalBanner', 14, 10, 3, false]);
  list.sort((p, q) => (p[2] + p[3]) - (q[2] + q[3]));   // 아래(앞)에 있을수록 나중에
  let top = null;
  for (const [k, c, r, w, dim] of list) {
    const y = drawArtAt(k, o.c + c, o.r + r, w, dim);
    if (k === 'top_rivalCastle') {
      top = y;
      for (let i = 0; i < 4; i++) drawRaidUnit({ c: o.c + 9.4 + i * 1.1, r: o.r + 12.5 + (i % 2) * 0.4, kind: i % 2 ? 'rcav' : 'rinf', mode: 'stand', ph: i * 1.7 + 0.3, alpha: 1, dir: i < 2 ? 1 : -1 });   // 성문 앞 보초
    }
  }
  if (camera.zoom >= 0.42 && top != null) { const p = iso(o.c + 11, o.r + 6); drawBadgeW(p.x, top - 6, `🏴 ${rivalDef().name} · 전투력 ${rivalPow()}`, '#d0554a'); }
}
