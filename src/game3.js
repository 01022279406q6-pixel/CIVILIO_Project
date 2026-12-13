
// ── 시뮬레이션 ─────────────────────────────────────────
let policyTimer = 0, sampleTimer = 0, staffWarnTimer = 0, lastShortCount = 0;
const stats = { samples: [] };

function setStatus(b, s) { facilityStatus.set(b, s); }
function drainStack(b, stackKey, kind, route, dt) {
  if (!route || !((+b[stackKey] || 0) > 0)) { b.drainT = 0; return; }
  const interval = hasTech('cart') ? 0.3 : 0.5;
  b.drainT = Math.min(interval * 2, (b.drainT || 0) + dt);
  while (b.drainT >= interval && b[stackKey] > 0) {
    if (!spawnRoutedItem(route, kind)) break;
    b[stackKey] -= 1;
    b.drainT -= interval;
  }
}
// 가공 시설: 원료 2 → 생산품 1
const LUMBER_T = 4;
// [생산품, 주기(초), 배율 함수] — 저장소까지 길이 필요
const RAW_TO_STORAGE = { lumber: ['wood', LUMBER_T], potatofarm: ['potato', 4, () => potatoFarmMult()], sheepfarm: ['wool', 6], quarry: ['stone', 5] };   // v3.11 채석장
// 가공 시설: 원료 need개 → 생산품 n개 (t초). 양계장·돼지 농장은 밀을 사료로 쓴다
const PROCESSORS = {
  bakery: { input: 'wheat', need: 2, output: 'bread', n: 1, t: 5, alt: { input: 'flour', need: 1, t: 4 } },   // v3.11 밀가루가 있으면 밀가루 1 → 빵 1 (4초)
  watermill: { input: 'wheat', need: 2, output: 'flour', n: 2, t: 3, fee: 1 },   // v3.11 물레방아 (강가) · 빻을 때 사용료
  windmill:  { input: 'wheat', need: 2, output: 'flour', n: 2, t: 5, fee: 1 },   // v3.11 풍차
  smithy: { input: 'ore',   need: 2, output: 'gear',  n: 1, t: 5 },
  stable: { input: 'wheat', need: 2, output: 'horse', n: 1, t: 15 },
  coop:   { input: 'wheat', need: 1, output: 'egg',   n: 2, t: 8 },
  pigsty: { input: 'wheat', need: 2, output: 'meat',  n: 1, t: 7 },
  sawmill:    { input: 'wood', need: 2, output: 'plank',  n: 3, t: 4 },   // 풍차 제재소 (초기 근대)
  powdermill: { input: 'wood', need: 2, output: 'powder', n: 1, t: 6 },   // 화약 공방: 목재를 숯으로
  weaver:     { input: 'wool', need: 2, output: 'cloth',  n: 2, t: 5 }    // 직조 공방 (선대제)
};
function productionTick(b, c, r, dt, staffed) {
  if (!WORKER_BUILDING_TYPES.has(b.type)) return;
  if (prioOf(b) < 0) { setStatus(b, 'paused'); return; }
  if (!staffed.has(`${c},${r}`)) { setStatus(b, 'nostaff'); return; }
  const P = state.counters.produced, C = state.counters.consumed;
  if (b.type === 'farm' || b.type === 'mine') {
    const kind = b.type === 'farm' ? 'wheat' : 'ore';
    const stackKey = kind + 'Stack';
    b.progress += dt / 3 * (b.type === 'farm' ? weatherFarmMult() : 1) * lvlMult(b); // 3초에 1개 (원본) · 날씨 보정
    if (b.progress >= 1) { b.progress -= 1; P[kind]++; b[stackKey] = (+b[stackKey] || 0) + 1; }
    const rr = rawRoute(b, c, r);
    drainStack(b, stackKey, kind, rr.route, dt);
    setStatus(b, rr.route ? 'ok' : 'noroute');
  } else if (RAW_TO_STORAGE[b.type]) {   // 벌목장 · 감자 농장 · 양 목장: 원료를 바로 저장소로
    const [kind, T, mult] = RAW_TO_STORAGE[b.type], stackKey = kind + 'Stack';
    b.progress += dt / T * lvlMult(b) * (mult ? mult() : 1);
    if (b.progress >= 1) { b.progress -= 1; P[kind]++; b[stackKey] = (+b[stackKey] || 0) + 1; }
    const route = storageRoute(b, c, r);
    drainStack(b, stackKey, kind, route, dt);
    setStatus(b, route ? 'ok' : 'noroute');
  } else if (PROCESSORS[b.type]) {
    const P0 = PROCESSORS[b.type], { output, n, alt, fee } = P0;
    const stackKey = output + 'Stack';
    const storeRoute = storageRoute(b, c, r);
    const outRoute = output === 'flour' ? (flourRoute(b, c, r) || storeRoute) : storeRoute;   // v3.11 밀가루는 빵집으로 먼저
    // 저장시설 기술: 저장소(영주성·창고)와 도로로 연결되어 있으면 중앙 재고의 원료를 꺼내 씀
    if (alt && hasTech('storage') && (b.altBuf || 0) < Math.max(2, alt.need) && state[alt.input] >= 1 && storeRoute) {   // v3.11 빵집: 밀가루 먼저
      b.pullA = (b.pullA || 0) + dt;
      if (b.pullA >= 0.5) { b.pullA = 0; state[alt.input] -= 1; b.altBuf = (b.altBuf || 0) + 1; }
    }
    const useAlt = alt && (b.altBuf || 0) >= alt.need, R0 = useAlt ? alt : P0, { input, t: ptime, need } = R0, bufKey = useAlt ? 'altBuf' : 'buffer';
    if (!useAlt && hasTech('storage') && (b.buffer || 0) < Math.max(2, P0.need) && state[P0.input] >= 1 && storeRoute && !(alt && state[alt.input] >= 1)) {
      b.pullT = (b.pullT || 0) + dt;
      if (b.pullT >= 0.5) { b.pullT = 0; state[P0.input] -= 1; b.buffer = (b.buffer || 0) + 1; }
    }
    if ((b[bufKey] || 0) >= need) {
      b.progress += dt / ptime * lvlMult(b); // 빵·무구 5초 (원본) · 말 15초 · 달걀 8초 · 고기 7초
      if (b.progress >= 1) {
        b[bufKey] -= need; b.progress = 0; b.cycle = (b.cycle || 0) + 1;
        C[input] += need; P[output] += n;
        b[stackKey] = (+b[stackKey] || 0) + n;
        if (fee) { state.gold += fee; P.gold += fee; }   // v3.11 방앗간 사용료 (영주의 방앗간 독점권)
      }
    }
    drainStack(b, stackKey, output, outRoute, dt);
    if ((b[bufKey] || 0) < need && !(b.progress > 0)) setStatus(b, 'wait');
    else setStatus(b, outRoute ? 'ok' : 'noroute');
  } else if (b.type === 'foundry') {
    foundryTick(b, c, r, dt);
  } else if (b.type === 'market' || b.type === 'printshop' || b.type === 'drillground' || b.type === 'church' || b.type === 'hangar' || b.type === 'library' || b.type === 'monastery') {
    setStatus(b, 'ok');
  }
}
function moveItems(dt) {
  const speed = itemSpeed();
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    const c = Math.floor(it.x / TILE_SIZE), r = Math.floor(it.y / TILE_SIZE);
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) { items.splice(i, 1); continue; }
    if (it.route && it.routeIndex < it.route.length) {
      const wp = it.route[it.routeIndex];
      const tx = wp.c * TILE_SIZE + TILE_SIZE / 2, ty = wp.r * TILE_SIZE + TILE_SIZE / 2;
      const here = occ[r]?.[c]?.building, mult = here && here.type === 'belt' ? ROAD_TIERS[roadOf(here)].speed * weatherRoadMult(roadOf(here)) * horseCartMult(roadOf(here)) * bridgeSpeed(here) : weatherRoadMult('dirt');
      const dx = tx - it.x, dy = ty - it.y, dist = Math.hypot(dx, dy), step = speed * mult * dt;
      if (dist <= step + 0.5) { it.x = tx; it.y = ty; it.routeIndex++; if (it.routeIndex >= it.route.length) delete it.route; }
      else { it.x += dx / dist * step; it.y += dy / dist * step; }
      continue;
    }
    const occupied = getBuildingAt(c, r);
    const b = occupied ? occupied.building : null;
    if (b && b.type === 'belt') { // 경로 정보가 없는 (구버전 저장) 물자는 길 방향대로 이동
      const d = DIRS[b.dir] || DIRS[0];
      const cx = c * TILE_SIZE + TILE_SIZE / 2, cy = r * TILE_SIZE + TILE_SIZE / 2;
      if (d.dx !== 0) it.y += (cy - it.y) * 5 * dt;
      if (d.dy !== 0) it.x += (cx - it.x) * 5 * dt;
      it.x += d.dx * speed * dt; it.y += d.dy * speed * dt;
      continue;
    }
    if (b && PROCESSORS[b.type] && PROCESSORS[b.type].input === it.kind) b.buffer = (b.buffer || 0) + 1;
    else if (b && PROCESSORS[b.type] && PROCESSORS[b.type].alt && PROCESSORS[b.type].alt.input === it.kind) b.altBuf = (b.altBuf || 0) + 1;   // v3.11 빵집 ← 밀가루
    else if (RES[it.kind]) depositGood(it.kind, c, r); // 영주성·창고·기타 → 중앙 재고 (신대륙은 식민지 창고 → 여객선이 본국으로)
    items.splice(i, 1);
  }
}
// 식량: 15초마다 인구 10명당 식량 1 (소수 허용) · 달걀 0.5 / 빵 1.5 / 고기 2 — 남는 몫은 다음 끼니로 이월
const WINTER_FOOD = 1.2;   // 겨울엔 식량 소비 +20%
function foodNeed() { const w = seasonsOn() && calendar().season.id === 'winter' ? WINTER_FOOD : 1; return Math.round(Math.max(0.5, state.pop / 10) * w * 100) / 100; }
function foodTotal() { return FOOD_ORDER.reduce((s, k) => s + Math.floor(state[k]) * FOOD_VALUE[k], 0) + (+state.foodCredit || 0); }
function eatFood(need) {
  let credit = +state.foodCredit || 0;
  for (const k of FOOD_ORDER) while (credit < need && state[k] >= 1) { state[k] -= 1; state.counters.consumed[k] += 1; credit += FOOD_VALUE[k]; }
  if (credit >= need) { state.foodCredit = credit - need; return true; }
  state.foodCredit = 0; return false;
}
function endStarvation() {
  state.starving = false; state.starveTimer = 0;
  notify('식량 공급이 회복되어 기아 상태가 해제되었습니다.', 'good', true);
}
function updateFood(dt) {
  const need = foodNeed();
  state.foodConsumeTimer += dt;
  if (state.foodConsumeTimer >= FOOD_INTERVAL) {
    state.foodConsumeTimer -= FOOD_INTERVAL;
    if (!eatFood(need) && !state.starving) {
      state.starving = true; state.starveTimer = 0;
      notify(`기아 발생! 식량(달걀·빵·고기)이 부족합니다. ${STARVE_LIMIT}초 안에 공급이 회복되지 않으면 영지민이 떠납니다.`, 'warn', true);
    }
  }
  if (state.starving) {
    if (foodTotal() >= need) { endStarvation(); return; }
    state.starveTimer += dt;
    if (state.starveTimer >= STARVE_LIMIT) {
      state.starveTimer = 0;
      if (state.pop > MIN_POP) {
        state.pop -= 1;
        if (state.army > state.pop) { state.army = state.pop; clampCavalry(); }
        notify(`기아가 ${STARVE_LIMIT}초간 지속되어 영지민 1명이 떠났습니다. (최소 인구 ${MIN_POP}명 보장)`, 'warn', true);
      }
    }
  }
}
// 습격 직전 6초 ~ 습격 후 8초: 영주성이 공성당하는 모습으로 바뀜
const SIEGE_LEAD = 6, SIEGE_AFTER = 8;
// 초반 유예: 게임 시작 후 Wave 1~3 은 습격 없음 (타이머만 흐름)
const GRACE_WAVES = 3;
function inGrace() { return state.wave <= GRACE_WAVES; }
// 웨이브 종료 처리: 유예 기간이면 습격 대신 안내만
function endWave() {
  if (inGrace()) {
    const left = GRACE_WAVES - state.wave;
    notify(left > 0 ? `🕊️ 초반 유예 — Wave ${state.wave} 습격 없음 (유예 ${left}웨이브 남음)` : `🕊️ 초반 유예가 끝났습니다. 다음 웨이브부터 도적단이 습격합니다! 성벽과 병사를 준비하세요.`, left > 0 ? '' : 'warn', left === 0);
  } else { triggerRaid(); afterRaidEM(); rivalAfterRaid(state.wave); }
  collectRent();   // v3.11 장원 지대
  rivalGrow();     // v3.12 라이벌 영주 성장
  state.wave += 1; state.waveTimer = WAVE_INTERVAL;
  rivalWaveNotes();
  if (state.raidsEnabled && !inGrace() && !state.gameOver) {
    if (isStrongWave()) notify(`⚠️ 대습격 예고 — 이번 Wave ${state.wave}에는 도적단이 ${STRONG_MULT}배로 몰려옵니다! (${WAVE_INTERVAL}초 후)`, 'warn', true);
    else if (isStrongWave(state.wave + 1)) notify(`📯 척후병 보고: 다음 Wave ${state.wave + 1}에 대습격이 올 것입니다.`, 'warn', true);
  }
}
let lastRaidAt = -999;
function siegeActive() {
  if (!state.raidsEnabled || state.gameOver || !gameStarted) return false;
  if (inGrace()) return false;
  return state.waveTimer <= SIEGE_LEAD || (state.time >= lastRaidAt && state.time - lastRaidAt < SIEGE_AFTER);
}
// 습격 세기: 10웨이브마다 대습격(×2), 날씨 보정 — 눈 오는 날 ×0.7(눈길), 비 오는 날 ×0.85(진흙)
const STRONG_EVERY = 10, STRONG_MULT = 2, STRONG_BYPASS = 0.4;   // 대습격은 40%가 성벽을 넘어온다
const FIRST_STRONG_BYPASS = 0.3;   // 첫 대습격(Wave 10)만 30% — 필요 병력 26→20, 초반 급경사 완화
function strongBypass(w = state.wave) { return (w <= STRONG_EVERY ? FIRST_STRONG_BYPASS : STRONG_BYPASS) * (state.starFort ? 0.5 : 1); }   // 별 모양 요새: 능보가 서로 엄호 → 우회 절반
const RAID_WEATHER = { clear: 1, rain: 0.85, snow: 0.7 };
function isStrongWave(w = state.wave) { return w % STRONG_EVERY === 0; }
function raidInfo(w = state.wave) {
  if (isRivalWave(w)) return rivalRaidInfo(w, w * 3 + Math.floor(state.pop / 15), weatherKind());   // v3.12 라이벌 침공 (도적단 대신)
  const base = w * 3 + Math.floor(state.pop / 15), strong = isStrongWave(w), wk = weatherKind();
  const power = Math.max(1, Math.round(base * (strong ? STRONG_MULT : 1) * RAID_WEATHER[wk]));
  const notes = [];
  if (strong) notes.push(`⚠️ 대습격 ×${STRONG_MULT}`);
  if (wk !== 'clear') notes.push(`${WEATHER[wk].icon} ${WEATHER[wk].name} ×${RAID_WEATHER[wk]}`);
  return enemyMods({ power, base, strong, notes, name: '도적단', w });
}
// 대습격 예고: 대습격 웨이브가 시작될 때와 15초 남았을 때
let strongWarnedAt = -1;
function strongRaidWarnings() {
  if (!state.raidsEnabled || inGrace() || (!isStrongWave() && !isRivalWave())) return;
  if (state.waveTimer <= 15 && strongWarnedAt !== state.wave) {
    strongWarnedAt = state.wave;
    const ri = raidInfo();
    const over = Math.round(ri.power * strongBypass()), ap = fmtPow(armyPower() + pikeVsCav(over));
    notify(`${ri.rival ? '🏴 라이벌 침공' : '⚠️ 대습격'} 15초 전! ${ri.name} 전투력 약 ${ri.power} (${ri.notes.join(' · ')}) — 성벽을 넘어올 적 약 ${over}, 우리 군 전투력 ${ap}${ap >= over ? ' ✅' : ' ❌ 병력을 더 모으세요'}.`, 'warn', true);
  }
}
function triggerRaid() {
  if (state.gameOver) return;
  lastRaidAt = state.time;
  if (cheatOn()) { setRaidResult('win', 0); notify('🧪 치트: 습격 무적 — 도적단을 피해 없이 격퇴했습니다.', 'good'); return; }
  const ri = raidInfo(), enemyPower = ri.power, tag = ri.notes.length ? ` [${ri.notes.join(' · ')}]` : '';
  if (ri.cannons) fireCannons();   // 포대가 먼저 쏨 (전투력 감소는 raidInfo 에 반영됨)
  if (state.wallHp > 0) {
    // 대습격은 일부(첫 회 30%, 이후 40%)가 성벽을 넘어 병사와 직접 싸운다
    // 초기 근대: 화승총을 쓰는 적 — 능보 성벽이 없으면 일부가 늘 성벽 너머로 쏘고, 성벽 피해도 커짐
    const over = ri.strong ? Math.round(enemyPower * strongBypass()) : Math.round(enemyPower * (ri.shotOver || 0)), atWall = enemyPower - over;
    const hit = Math.round(atWall * (ri.wallMult || 1));
    const damage = Math.min(state.wallHp, hit);
    state.wallHp = Math.max(0, state.wallHp - hit);
    let fight = '병사 피해 없음.';
    if (over > 0) {
      const ap = armyPower() + pikeVsCav(over); fireVolley();
      if (ap >= over) { const dead = loseTroops(Math.max(1, Math.round(over / 8))); state.pop = Math.max(MIN_POP, state.pop - dead); fight = `성벽을 넘은 ${over} 격퇴 · 병사 ${dead}명 전사.`; }
      else {
        const dead = loseTroops(Math.max(1, Math.round(over / 8)) + Math.ceil((over - ap) / 2)); state.pop = Math.max(MIN_POP, state.pop - dead);
        const lossGold = Math.min(state.gold, state.wave * 25); state.gold -= lossGold; state.counters.consumed.gold += lossGold;
        fight = `성벽을 넘은 ${over}을 막지 못함 · 병사 ${dead}명 전사 · 금화 ${lossGold} 약탈.`; unrestBump(8, '방어 실패');
      }
    }
    setRaidResult(over > 0 ? (fight.startsWith('성벽을 넘은') && fight.includes('격퇴') ? 'win' : 'lose') : 'wall', damage);
    notify(`${ri.rival ? '🏴 라이벌 침공! ' : ri.strong ? '⚠️ 대습격! ' : ''}${ri.name}(전투력 ${enemyPower})${tag} 습격! 성벽 -${damage} (HP ${state.wallHp}/${wallMax()}). ${fight}`, state.wallHp > 0 && !over ? '' : 'warn', state.wallHp <= 300 || over > 0);
    if (state.wallHp <= 0) {
      notify('성벽이 파괴되었습니다! 수리 전까지 병사가 직접 피해를 받습니다.', 'warn', true);
      if (state.army <= 0) triggerGameOver();
    }
    return;
  }
  const baseCasualties = Math.round(enemyPower / 10);
  const power = armyPower() + pikeVsCav(enemyPower); fireVolley();
  if (power >= enemyPower) {
    const loot = state.wave * 30 * (ri.strong ? 2 : 1);
    state.gold += loot; state.counters.produced.gold += loot;
    const dead = loseTroops(baseCasualties);
    state.pop = Math.max(MIN_POP, state.pop - dead);
    setRaidResult('win', 0);
    notify(`${ri.rival ? '🏴 라이벌 ' : ri.strong ? '⚠️ 대습격 ' : ''}${ri.name}(전투력 ${enemyPower})${tag} 격퇴! 전리품 💰${loot}${dead ? ` · 병사 ${dead}명 전사` : ' · 피해 없음'}`, 'good', true);
  } else {
    const lossGold = Math.min(state.gold, state.wave * 25);
    state.gold -= lossGold; state.counters.consumed.gold += lossGold;
    const extraLoss = Math.ceil((enemyPower - power) / 2);
    const totalDead = loseTroops(baseCasualties + extraLoss);
    setRaidResult('lose', 0);
    state.pop = Math.max(MIN_POP, state.pop - totalDead);
    notify(`방어 실패! (적 ${enemyPower}${tag}) 금화 ${lossGold} 약탈 · 병사 ${totalDead}명 전사`, 'warn', true); unrestBump(8, '방어 실패');
  }
  if (state.wallHp <= 0 && state.army <= 0) triggerGameOver();
}
function triggerGameOver() {
  if (state.gameOver) return;
  state.gameOver = true; state.waveTimer = 0;
  document.getElementById('game-over').style.display = 'flex';
  notify('성벽이 무너지고 병사가 모두 전사했습니다. 게임 오버!', 'warn');
}
function skipWave() {
  if (state.gameOver || !gameStarted) return;
  if (!state.raidsEnabled) { toast('평화 모드에서는 습격이 없습니다. (설정에서 변경)', ''); return; }
  notify(inGrace() ? `⏩ 대기 시간(${Math.ceil(state.waveTimer)}초)을 건너뜁니다.` : `⏩ 대기 시간(${Math.ceil(state.waveTimer)}초)을 건너뛰고 즉시 습격을 맞이합니다!`);
  endWave();
  updateUI(true);
}

function update(dt) {
  if (state.gameOver) return;
  state.time += dt;
  cheatTick();
  if (state.raidsEnabled) {
    state.waveTimer -= dt;
    strongRaidWarnings();
    if (state.waveTimer <= 0) endWave();
  } else { state.rentT = (+state.rentT || 0) + dt; if (state.rentT >= WAVE_INTERVAL) { state.rentT = 0; collectRent(); } }   // v3.11 평화 모드에서도 지대는 웨이브 간격마다
  if (state.research) {
    state.research.progress += dt * researchMult();
    const t = TECH_BY_ID[state.research.id];
    if (!t) state.research = null;
    else if (state.research.progress >= t.time) completeResearch();
  }
  fiscalTick(dt);
  wallMasonTick(dt);
  earlyModern2Tick(dt); earlyModern3Tick(dt); bridgeTick(dt); seaTick(dt);
  updateFood(dt);
  updateWeather(dt);
  const staffed = getStaffed();
  for (const e of buildingsList) productionTick(e.b, e.c, e.r, dt, staffed);
  moveItems(dt);

  // 인력 부족 경고 (변화가 있을 때만)
  staffWarnTimer -= dt;
  let short = 0;
  for (const e of buildingsList) if (facilityStatus.get(e.b) === 'nostaff') short++;
  if (short > lastShortCount) notify(`영지민이 부족해 ${short}개 시설이 멈췄습니다. 식량 시설부터 우선 배정됩니다.`, 'warn', true);
  lastShortCount = short;

  policyTimer += dt;
  if (policyTimer >= 1) { policyTimer -= 1; runPolicies(); checkEra(); }
  sampleTimer += dt;
  if (sampleTimer >= 5) { sampleTimer -= 5; takeSample(); }
}

// ── 자동화 정책 (기술로 해금) ──────────────────────────
function runPolicies() {
  const p = state.policy;
  if (hasTech('writing') && hasMarket()) {
    for (const k of GOODS) {
      if (!p.autoSell[k]) continue;
      const surplus = Math.floor(state[k] - (+p.reserve[k] || 0));
      const n = Math.min(surplus, 5);
      if (n > 0) doSell(k, n, true);
    }
  }
  if (hasTech('labor') && p.autoRecruit) {
    for (let i = 0; i < 2; i++) {
      if (state.pop >= state.popCap || state.pop >= getMaxPopCap() || state.gold < 10 || foodTotal() - PEASANT_FOOD < (+p.recruitBreadReserve || 0)) break;
      recruitPeasant(true);
    }
  }
  if (hasTech('conscription') && p.autoConscript) {
    if (state.army < (+p.armyTarget || 0) && unassignedWorkers() >= 1 && canRecruitSoldier()) recruitSoldier(true);
  }
  if (hasTech('masonry') && p.autoRepair) {
    if (state.wallHp <= wallMax() - repairAmount() && state.gold - REPAIR_COST >= (+p.repairGoldReserve || 0) && (state.stone || 0) >= REPAIR_STONE) repairWall(true);
  }
}
function takeSample() {
  const s = { t: state.time, gold: state.gold, wheat: state.wheat, bread: state.bread, ore: state.ore, gear: state.gear, egg: state.egg, meat: state.meat, horse: state.horse, pop: state.pop, army: state.army,
    P: { ...state.counters.produced }, C: { ...state.counters.consumed } };
  stats.samples.push(s);
  if (stats.samples.length > 121) stats.samples.shift();
}
// 최근 60초 기준 분당 생산·소비·순변화
function rates() {
  const S = stats.samples;
  const out = {};
  const now = { t: state.time, P: state.counters.produced, C: state.counters.consumed };
  let base = null;
  for (let i = S.length - 1; i >= 0; i--) { base = S[i]; if (now.t - S[i].t >= 60) break; }
  for (const k of ['gold', ...GOODS]) {
    if (!base || now.t - base.t < 4 || base[k] === undefined) { out[k] = null; continue; }
    const f = 60 / (now.t - base.t);
    out[k] = { prod: (now.P[k] - base.P[k]) * f, cons: (now.C[k] - base.C[k]) * f, net: (state[k] - base[k]) * f };
  }
  return out;
}

// ── 기술 연구 ──────────────────────────────────────────
function techState(t) {
  if (hasTech(t.id)) return 'done';
  if (t.era && !(t.era === state.era && allEstatesOwned())) return 'hidden';
  if (t.minEra && eraIndex() < eraIndex(t.minEra)) return 'hidden';
  if (state.research && state.research.id === t.id) return 'active';
  if ((t.req || []).some(r => !hasTech(r))) return 'locked';
  return 'available';
}
function canAfford(cost) { return Object.entries(cost).every(([k, v]) => state[k] >= v); }
function costText(cost) { return Object.entries(cost).map(([k, v]) => `${RES[k].icon}${v}`).join(' '); }
function startResearch(id) {
  const t = TECH_BY_ID[id];
  if (!t || techState(t) !== 'available') return;
  if (state.research) { toast('이미 연구 중인 기술이 있습니다.', 'warn'); return; }
  if (!canAfford(t.cost)) { toast('연구 비용이 부족합니다.', 'warn'); return; }
  for (const [k, v] of Object.entries(t.cost)) { state[k] -= v; state.counters.consumed[k] += v; }
  state.research = { id, progress: 0 };
  notify(`🔬 ${t.name} 연구 시작 (${t.time}초)`, 'good');
  renderTech(); updateUI(true);
}
function cancelResearch() {
  if (!state.research) return;
  const t = TECH_BY_ID[state.research.id];
  for (const [k, v] of Object.entries(t.cost)) { state[k] += v; state.counters.consumed[k] -= v; }
  notify(`${t.name} 연구를 취소했습니다. (비용 환급)`);
  state.research = null;
  renderTech(); updateUI(true);
}
function completeResearch() {
  const t = TECH_BY_ID[state.research.id];
  state.tech[t.id] = true;
  state.research = null;
  routeCache.clear();
  notify(`🔬 연구 완료: ${t.icon} ${t.name} — ${t.gives}`, 'good', true);
  initBuildMenu(); renderPolicies(); renderTech();
  if (t.id === 'bastion' && !state.starFort) { toast('⭐ 능보식 요새 연구 완료 — 영주성을 눌러 <b>⬆️ 업그레이드</b>하세요', 'good'); if (typeof selectBuilding === 'function' && !state.selectedBuilding) focusCastle(); }
}

// ── 판매 · 모집 · 수리 ─────────────────────────────────
function doSell(kind, amount, silent = false) {
  const n = Math.min(amount, Math.floor(state[kind]));
  if (n <= 0) return 0;
  const gain = n * sellPrice(kind);
  state[kind] -= n; state.gold += gain;
  state.counters.consumed[kind] += n; state.counters.produced.gold += gain;
  if (!silent) notify(`시장 교역: ${RES[kind].name} ${n}개 판매 (+💰${gain})`, 'good');
  return n;
}
// 시장 활성화 조건: ① 시장 건설 ② 시장에 영지민 1명 배정(가동 중지 아님) — 길 연결은 필요 없음 (중앙 재고에서 바로 거래)
//   자동 판매는 추가로 ③ 문자와 장부 연구
function marketConditions() {
  const built = buildingsList.some(e => e.b.type === 'market');
  return { built, staffed: hasMarket(), writing: hasTech('writing') };
}
function needMarket() {
  if (hasMarket()) return true;
  const m = marketConditions();
  notify(!m.built ? '시장이 없습니다. 시장(💰)을 지으세요.' : '시장에 영지민이 배정되지 않았습니다. 유휴 영지민을 늘리거나 시장 우선순위를 올리세요.', 'warn', true);
  return false;
}
// 축산물 구매 (금화 → 물품)
function buyGood(kind, n) {
  if (!needMarket() || !BUY_PRICE[kind]) return;
  n = Math.min(n, Math.floor(state.gold / buyPrice(kind)));
  if (n <= 0) { notify(`금화가 부족합니다. (${RES[kind].name} 1개 💰${buyPrice(kind)})`, 'warn'); return; }
  const cost = n * buyPrice(kind);
  state.gold -= cost; state[kind] += n;
  state.counters.consumed.gold += cost; state.counters.produced[kind] += n;
  notify(`시장 교역: ${RES[kind].name} ${n}개 구매 (−💰${cost})`, 'good');
  updateUI(true);
}
// 인력 교환 (축산물 → 영지민 합류) · 주택 여유가 있어야 함
function canHire(kind) { return hasMarket() && state.pop < state.popCap && state.pop < getMaxPopCap() && state[kind] >= HIRE_COST[kind]; }
function hireWith(kind, times = 1) {
  if (!needMarket()) return;
  let done = 0;
  for (let i = 0; i < times; i++) {
    if (state.pop >= state.popCap || state.pop >= getMaxPopCap()) { if (!done) notify(`인구 한도(${state.popCap})에 도달했습니다. 주택을 더 지으세요.`, 'warn'); break; }
    if (state[kind] < HIRE_COST[kind]) { if (!done) notify(`${RES[kind].name}이(가) 부족합니다. (영지민 1명당 ${HIRE_COST[kind]}개)`, 'warn'); break; }
    state[kind] -= HIRE_COST[kind]; state.counters.consumed[kind] += HIRE_COST[kind]; state.pop += 1; done++;
  }
  if (done) notify(`시장 교역: ${RES[kind].icon} ${RES[kind].name} ${done * HIRE_COST[kind]}개 → 영지민 ${done}명 합류 (인구 ${state.pop}/${state.popCap})`, 'good');
  updateUI(true);
}
function sellManual(kind, amount) {
  if (!needMarket()) return;
  if (amount === 'all') amount = Math.floor(state[kind]);
  if (amount === 'surplus') amount = Math.floor(state[kind] - (+state.policy.reserve[kind] || 0));
  if (amount <= 0 || state[kind] < Math.min(amount, 1)) { notify('판매할 재고가 부족합니다.', 'warn'); return; }
  doSell(kind, amount);
  updateUI(true);
}
// 기병: 병사(army)의 일부. 말 1 + 무구 1 + 식량 3으로 징집, 전투력 2배
// v3.11: 기병은 보병보다 비쌈 (말·갑옷·마구) — 금화는 마구간·철광산·대장간 1곳마다 깎임 (말과 쇠를 다루는 기반이 클수록 싸짐)
const CAVALRY = { horse: 1, gear: 3, food: 6, gold: 200, per: 10, minGold: 40 };
function cavBase() { let n = 0; for (const e of buildingsList) if (e.b.type === 'stable' || e.b.type === 'mine' || e.b.type === 'smithy') n++; return n; }
function cavGold() { return Math.max(CAVALRY.minGold, CAVALRY.gold - CAVALRY.per * cavBase()); }
function cavCostText() { return `말 ${CAVALRY.horse} · 무구 ${CAVALRY.gear} · 식량 ${CAVALRY.food} · 금화 ${cavGold()}`; }
// 초기 근대: 화승총병(musket)은 전투력 2.5 — 단, 창병(보병) 1명이 총병 2명까지만 엄호하고, 쏠 화약이 있어야 함
function pikeCount() { return Math.max(0, state.army - (state.cavalry || 0) - (state.musket || 0)); }
function effMusket() { return Math.max(0, Math.min(state.musket || 0, pikeCount() * 2, Math.floor(state.powder || 0))); }
function armyPower() { return (state.army + Math.min(state.cavalry || 0, state.army) + effMusket() * 1.5) * armyMult() + hiredPower(); }   // 훈련장·군복 배율 + 고용 용병
function clampCavalry() {
  state.cavalry = Math.max(0, Math.min(state.cavalry || 0, state.army));
  state.musket = Math.max(0, Math.min(state.musket || 0, state.army - state.cavalry));
}
// 총병이 싸우면 한 사람당 화약 1을 씀
function fireVolley() { const n = effMusket(); if (n > 0) { state.powder -= n; state.counters.consumed.powder += n; } return n; }
// 병력 손실 n명을 보병·기병에 비율대로 나눔
function loseTroops(n) {
  n = Math.min(state.army, Math.max(0, n));
  const cav = state.army ? Math.round(n * (state.cavalry || 0) / state.army) : 0;
  const mus = state.army ? Math.round(n * (state.musket || 0) / state.army) : 0;
  state.army -= n; state.cavalry = (state.cavalry || 0) - cav; state.musket = (state.musket || 0) - mus; clampCavalry();
  return n;
}
function canRecruitCavalry() { return availableWorkers() >= 1 && state.horse >= CAVALRY.horse && state.gear >= CAVALRY.gear && foodTotal() >= CAVALRY.food && state.gold >= cavGold(); }
function recruitCavalry(silent = false) {
  if (availableWorkers() < 1) { if (!silent) notify('징집할 영지민이 없습니다.', 'warn'); return false; }
  if (!canRecruitCavalry()) { if (!silent) notify(`기병 징집에는 ${cavCostText()}가 필요합니다.`, 'warn'); return false; }
  const cg = cavGold(); state.gold -= cg; state.counters.consumed.gold += cg;
  spendFood(CAVALRY.food); state.horse -= CAVALRY.horse; state.gear -= CAVALRY.gear;
  state.counters.consumed.horse += CAVALRY.horse; state.counters.consumed.gear += CAVALRY.gear;
  state.army += 1; state.cavalry = (state.cavalry || 0) + 1;
  if (!silent) notify(`🐎 기병 1명 징집! (병력 ${state.army} · 기병 ${state.cavalry} · 전투력 ${armyPower()})`, 'good');
  return true;
}
function recruitCavalryMany(n) {
  let done = 0;
  for (let i = 0; i < n; i++) { if (unassignedWorkers() < 1 || !recruitCavalry(true)) break; done++; }
  if (done) notify(`🐎 기병 ${done}명 징집 (기병 ${state.cavalry} · 전투력 ${armyPower()})`, 'good');
  else notify(`기병 징집 조건이 맞지 않습니다. (유휴 영지민 · ${cavCostText()})`, 'warn');
  updateUI(true);
}
// 모집·징집 비용은 '식량 가치'로 낸다 (달걀 → 빵 → 고기 순 소비, 남는 값은 다음 식사로 이월)
const PEASANT_FOOD = 3, SOLDIER_FOOD = 4.5;
function spendFood(v) { if (foodTotal() < v) return false; eatFood(v); return true; }
function canRecruitPeasant() { return state.pop < getMaxPopCap() && state.pop < state.popCap && foodTotal() >= PEASANT_FOOD && state.gold >= 10; }
function canRecruitSoldier() { return availableWorkers() >= 1 && foodTotal() >= SOLDIER_FOOD && state.gear >= 2; }
function recruitPeasant(silent = false) {
  if (state.pop >= getMaxPopCap() || state.pop >= state.popCap) { if (!silent) notify(`인구 한도(${state.popCap}/${getMaxPopCap()})에 도달했습니다! 주택을 더 지으세요.`, 'warn'); return false; }
  if (foodTotal() < PEASANT_FOOD || state.gold < 10) { if (!silent) notify(`영지민 모집에는 식량 ${PEASANT_FOOD}과 금화 10이 필요합니다.`, 'warn'); return false; }
  spendFood(PEASANT_FOOD); state.gold -= 10;
  state.counters.consumed.gold += 10;
  state.pop = Math.min(getMaxPopCap(), state.pop + 1);
  if (!silent) notify(`영지민 1명 합류! (인구 ${state.pop}/${state.popCap})`, 'good');
  return true;
}
function recruitSoldier(silent = false) {
  if (availableWorkers() < 1) { if (!silent) notify('징집할 영지민이 없습니다.', 'warn'); return false; }
  if (foodTotal() < SOLDIER_FOOD || state.gear < 2) { if (!silent) notify(`군인 징집에는 식량 ${SOLDIER_FOOD}와 무구 2개가 필요합니다.`, 'warn'); return false; }
  spendFood(SOLDIER_FOOD); state.gear -= 2; state.army += 1;
  state.counters.consumed.gear += 2;
  if (!silent) notify(`군인 1명 징집! (병력 ${state.army} · 생산 영지민 ${availableWorkers()})`, 'good');
  return true;
}
function recruitMany(kind, n) {
  let done = 0;
  for (let i = 0; i < n; i++) {
    if (kind === 'peasant') { if (!canRecruitPeasant() || !recruitPeasant(true)) break; }
    else { if (unassignedWorkers() < 1 || !canRecruitSoldier() || !recruitSoldier(true)) break; } // 일괄 징집은 시설 인력을 건드리지 않음
    done++;
  }
  if (done) notify(kind === 'peasant' ? `영지민 ${done}명 모집 (인구 ${state.pop}/${state.popCap})` : `군인 ${done}명 징집 (병력 ${state.army})`, 'good');
  else notify(kind === 'peasant' ? `모집 조건이 맞지 않습니다. (식량 ${PEASANT_FOOD}·금화 10, 주택 여유 필요)` : `징집 조건이 맞지 않습니다. (유휴 영지민·식량 ${SOLDIER_FOOD}·무구 2 필요)`, 'warn');
  updateUI(true);
}
let autoRecruitTimer = null;
function startAutoRecruit(kind, event) {
  if (event && event.button !== 0) return;
  stopAutoRecruit();
  const action = () => kind === 'peasant' ? recruitPeasant() : recruitSoldier();
  action(); updateUI(true);
  autoRecruitTimer = setInterval(() => {
    const ok = kind === 'peasant' ? canRecruitPeasant() : canRecruitSoldier();
    if (!ok || state.gameOver) { stopAutoRecruit(); return; }
    action(); updateUI(true);
  }, 180);
}
function stopAutoRecruit() { if (autoRecruitTimer !== null) clearInterval(autoRecruitTimer); autoRecruitTimer = null; }
document.addEventListener('pointerup', stopAutoRecruit);
document.addEventListener('pointercancel', stopAutoRecruit);
window.addEventListener('blur', stopAutoRecruit);

function repairAmount() { return hasTech('masonry') ? 100 : 50; }
function repairWall(silent = false) {
  if (state.gameOver) return;
  if (state.wallHp >= wallMax()) { if (!silent) notify('성벽은 이미 최대 내구도입니다.', 'warn'); return; }
  if (state.gold < REPAIR_COST || (state.stone || 0) < REPAIR_STONE) { if (!silent) notify(`성벽 수리에는 금화 ${REPAIR_COST}과 돌 ${REPAIR_STONE}이 필요합니다. (돌은 채석장)`, 'warn'); return; }
  state.gold -= REPAIR_COST; state.counters.consumed.gold += REPAIR_COST;
  state.stone -= REPAIR_STONE; state.counters.consumed.stone += REPAIR_STONE;
  const restored = Math.min(repairAmount(), wallMax() - state.wallHp);
  state.wallHp += restored;
  notify(`성벽 ${silent ? '자동 ' : ''}수리: 💰${REPAIR_COST} ${STONE_ICON}${REPAIR_STONE} → HP +${restored} (${state.wallHp}/${wallMax()})`, 'good');
  updateUI(true);
}

// ── 영지전 (v2.4 밸런스: 원본 대비 소폭 완화) ──────────────
//  조건 인구 300→270 · 금화 10,000→8,000 / 기본 승률 50→55% · 병사 1명당 +0.012%p (최대 95%)
//  연패 보정: 패배할 때마다 다음 승률 +5%p (최대 +15%p, 승리 시 초기화)
//  승리 시 병사 25→20% 전사 / 패배 시 금화 5,000→4,000 · 병사 50→40% 전사
const WAR = { pop: 270, gold: 8000, base: 0.55, perSoldier: 0.00012, max: 0.95, lossBonus: 0.05, lossBonusMax: 0.15, winLoss: 0.20, loseGold: 4000, loseArmy: 0.40 };
// 시대마다 영지전 요구량이 커짐 (인구·금화는 조건, 나머지는 출정 때 소모하는 군수품)
const WAR_REQ = [{ pop: 270, gold: 8000 }, { pop: 420, gold: 15000, gear: 80, wood: 300 }, { pop: 600, gold: 25000, gear: 160, wood: 600, horse: 30 }];
function warReq() { return WAR_REQ[Math.min(WAR_REQ.length - 1, eraIndex())]; }
function warSupplies() { const { pop, gold, ...rest } = warReq(); return rest; }
function warLoseGold() { return Math.round(WAR.loseGold * (1 + eraIndex() * 0.75)); }
function warEligible() { if (colonyNext()) return false; const q = warReq(); return state.estates < MAX_ESTATES && Object.entries(q).every(([k, v]) => state[k] >= v); }
function warWinChance() { return Math.min(WAR.max, WAR.base + armyPower() * WAR.perSoldier + Math.min(WAR.lossBonusMax, (state.warLosses || 0) * WAR.lossBonus)); }
function warCondText() { const q = warReq(); return Object.entries(q).map(([k, v]) => k === 'pop' ? `인구 ${v}` : `${RES[k].icon}${v.toLocaleString()}`).join(' · ') + (Object.keys(warSupplies()).length ? ' (금화 외 자원은 출정 때 소모)' : ''); }
function openWarModal() {
  if (colonyNext()) return openColonyModal();   // v3.10 신대륙은 영지전 대신 신대륙 개척
  if (rivalFinalNext()) return openRivalBattleModal();   // v3.12 시대의 마지막 영지전 = 라이벌과의 결전
  if (!warEligible()) { toast(`영지전 조건: ${warCondText()}`, 'warn'); return; }
  closeModal();
  const winRate = warWinChance() * 100, bonus = Math.min(WAR.lossBonusMax, (state.warLosses || 0) * WAR.lossBonus);
  document.getElementById('war-title').textContent = '⚔️ 영지전';
  document.getElementById('war-message').textContent = `현재 병력 ${state.army}명 (${armyMixText()}) · 전투력 ${fmtPow(armyPower())} · 승리 확률 ${winRate.toFixed(2)}%${bonus ? ` (연패 보정 +${Math.round(bonus * 100)}%p 포함)` : ''}\n승리 시 새 영지를 얻고 병사 ${WAR.winLoss * 100}%가 전사합니다.\n패배 시 금화 ${warLoseGold().toLocaleString()}과 병사 ${WAR.loseArmy * 100}%를 잃습니다.\n영지전을 하시겠습니까?`;
  document.getElementById('war-coin').style.display = 'none';
  document.getElementById('war-result').textContent = '';
  document.getElementById('war-actions').innerHTML = '<button onclick="startEstateWar()">예</button><button class="war-cancel" onclick="dismissWarOffer()">아니오</button>';
  document.getElementById('war-modal').classList.add('show');
}
function dismissWarOffer() { document.getElementById('war-modal').classList.remove('show'); }
function startEstateWar() {
  if (!warEligible()) { dismissWarOffer(); return; }
  state.warOfferDismissed = true;
  for (const [k, v] of Object.entries(warSupplies())) { state[k] -= v; state.counters.consumed[k] += v; }
  const winChance = warWinChance();
  document.getElementById('war-title').textContent = '영지전의 승패를 결정합니다';
  document.getElementById('war-message').textContent = `병력 ${state.army}명 · 전투력 ${fmtPow(armyPower())} · 승리 확률 ${(winChance * 100).toFixed(2)}%\n운명의 동전을 던집니다…`;
  const coin = document.getElementById('war-coin');
  coin.style.display = 'flex'; coin.classList.remove('flipping'); void coin.offsetWidth; coin.classList.add('flipping');
  document.getElementById('war-actions').innerHTML = '<button disabled>동전 던지는 중…</button>';
  setTimeout(() => resolveEstateWar(winChance), 1400);
}
// 영지 획득 (영지전 승리 · v3.12 결전 승리 공통): 병사 20% 전사 · 새 영지 시작 시설
function claimEstate() {
  const idx = state.estates;
  const fallen = loseTroops(Math.floor(state.army * WAR.winLoss));
  state.warLosses = 0;
  state.pop = Math.max(0, state.pop - fallen);
  state.estates = Math.min(MAX_ESTATES, state.estates + 1);
  setupInitialFactory(idx);
  recalcPopCap();
  return { idx, fallen };
}
function finishEraIfAll() {
  focusEstate(state.estates - 1);
  if (state.estates >= MAX_ESTATES) {
    if (eraIndex() >= ERAS.length - 1) {
      state.kingdomEnded = true; state.gameOver = true; state.waveTimer = 0;
      document.getElementById('kingdom-ending').style.display = 'flex';
    } else notify(`👑 ${currentEra().name}의 영지를 모두 차지했습니다! 🔬 기술(T)에 <b>시대 연구 3종</b>이 나타났습니다.`, 'good', true);
  }
}
function resolveEstateWar(winChance) {
  const victory = Math.random() < winChance;
  const coin = document.getElementById('war-coin');
  coin.textContent = victory ? '앞면' : '뒷면'; coin.classList.remove('flipping');
  if (victory) {
    const { idx, fallen } = claimEstate();
    notify(`영지전 승리! ${ESTATE_NAMES[idx]} 획득. 병사 ${fallen}명 전사. 영지 ${state.estates}/${MAX_ESTATES}`, 'good', true);
    document.getElementById('war-title').textContent = '🏆 영지전 승리!';
    document.getElementById('war-message').textContent = `${ESTATE_NAMES[idx]}를 획득했습니다! 병사 ${fallen}명이 전사했고 같은 수만큼 인구가 줄었습니다.\n이제 영지 ${state.estates}/${MAX_ESTATES}개를 보유합니다.`;
    finishEraIfAll();
  } else {
    state.gold = Math.max(0, state.gold - warLoseGold());
    const fallen = loseTroops(Math.floor(state.army * WAR.loseArmy));
    state.pop = Math.max(0, state.pop - fallen);
    state.warLosses = (state.warLosses || 0) + 1;
    const nb = Math.min(WAR.lossBonusMax, state.warLosses * WAR.lossBonus);
    notify(`영지전 패배… 금화 ${warLoseGold().toLocaleString()}과 병사 ${fallen}명을 잃었습니다. 다음 영지전 승률 +${Math.round(nb * 100)}%p`, 'warn', true);
    document.getElementById('war-title').textContent = '💀 영지전 패배';
    document.getElementById('war-message').textContent = `뒷면이 나왔습니다. 금화 ${warLoseGold().toLocaleString()}을 잃고 병사 ${fallen}명이 전사했습니다.\n재정비한 군대는 다음 영지전에서 승률 +${Math.round(nb * 100)}%p 보정을 받습니다.`;
  }
  document.getElementById('war-result').textContent = `승리 확률 ${(winChance * 100).toFixed(2)}% · 결과: ${victory ? '앞면 — 승리' : '뒷면 — 패배'}`;
  document.getElementById('war-actions').innerHTML = '<button onclick="dismissWarOffer()">확인</button>';
  updateUI(true);
}
