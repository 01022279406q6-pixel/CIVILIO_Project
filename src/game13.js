
// ══ v3.10 신대륙 — 바다 · 항구 · 선박(여객선·함선) · 신대륙 개척 · 항로 ══════════════════
//  계몽 시대(5×5)의 16~24번 영지는 바다 건너 신대륙. 옛 대륙과 바다(폭 5칸)로 떨어져 있어 다리로는 못 건넘.
//  ① 옛 대륙 바닷가에 ⚓ 항구 → ② 항구에서 🛳️ 여객선 건조 → ③ ⛵ 신대륙 개척: 개척민·물자를 싣고 출항 (침몰 위험)
//  ④ 도착하면 신대륙 영지 획득 + 식민지 항구 자동 건설 → 두 항구 사이에 항로가 열림
//  ⑤ 신대륙에서 만든 물자는 식민지 창고에 쌓이고, 쉬는 여객선이 항로를 오가며 본국으로 실어 옴 (배로만 오감)
//  고증 메모 — 1770년대 외륜 증기선은 아직 실험 단계지만 그림은 사용자 제공(증기 범선)을 그대로 씀
//   · 크로노미터: 해리슨 H4(1761)로 바다에서 경도를 재게 됨 → 좌초·실종이 크게 줄어듦
//   · 동판 선체: 배좀벌레·따개비를 막는 구리판(1761 HMS 알람, 1779 영국 해군 전면 도입) → 배가 빨라짐
const PORT_FP = 2;
Object.assign(BUILDINGS, {
  port: { name: '항구', cost: 1500, plank: 80, color: '#7a5a34', icon: '⚓', key: '⇧,', era: 'enlightenment', tech: 'longnav', fp: PORT_FP,
    desc: '바다와 맞닿은 칸에만 · 여객선·함선 건조 · 신대륙 개척과 항로의 출발점 (신대륙 쪽 항구는 개척하면 자동으로 지어짐)' }
});
BUILD_ORDER.push('port');
Object.assign(SHIPS.liner, { cost: { gold: 3000, plank: 150, cloth: 40 }, time: 60, max: 4, desc: '개척민과 물자를 실어 나름 — 신대륙 개척 · 항로 교역' });
Object.assign(SHIPS.warship, { cost: { gold: 5000, plank: 200, ore: 120, powder: 40 }, time: 90, max: 3, desc: '개척선 호위(침몰 위험 절반) · 항로 순찰 · 습격 때 함포 지원' });
const COLONY = {
  needPop: 600,   // v3.10.2 450 → 600: 계몽 시대 영지전 조건과 맞춤 (450은 진입 시점에 이미 넘어 의미가 없었음)
  cost: { gold: 10000, plank: 200, bread: 150 },        // 출항 때 소모 (빵 = 항해 식량)
  colonists: 40,                                        // 배에 타는 개척민 (도착하면 신대륙에 정착)
  speed: 0.45, minT: 25, risk: 0.15,                    // 개척선: 초당 칸 · 최소 항해 시간(초) · 기본 침몰 위험 — 항해 시간은 항구 사이 거리에 비례
  tradeSpeed: 0.7, tradeMinT: 15, tradeRisk: 0.01,   /* v3.10.2 3% → 1%: 여객선 4척이면 3~4분마다 1척씩 가라앉던 것 */ cargo: 60, minLoad: 10   // 항로 교역: 초당 칸 · 최소 편도 시간 · 왕복 침몰 위험 · 한 번에 싣는 양
};

// ── 지리 ──
const SEA_MID = () => SEA0 + SEA_W / 2;
function nearSea(c, r, type) {   // 항구 자리: 건물 둘레 칸 중 하나라도 바다
  const s = buildingFootprint(type);
  for (let x = c - 1; x <= c + s.w; x++) for (let y = r - 1; y <= r + s.h; y++) {
    const edge = x < c || x >= c + s.w || y < r || y >= r + s.h, corner = (x < c || x >= c + s.w) && (y < r || y >= r + s.h);
    if (edge && !corner && isSeaTile(x, y)) return true;
  }
  return false;
}
function seaSideOf(c, r, w = PORT_FP) {   // 항구에서 바다 쪽 방향 (잔교를 그 쪽으로 뻗음)
  for (const [dc, dr] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    for (let k = 0; k < w; k++) {
      const x = dc > 0 ? c + w : dc < 0 ? c - 1 : c + k, y = dr > 0 ? r + w : dr < 0 ? r - 1 : r + k;
      if (isSeaTile(x, y)) return [dc, dr];
    }
  }
  return [1, 0];
}
function portsList() { return buildingsList.filter(e => e.b.type === 'port'); }
function hubPort() { return portsList().find(e => !isNewWorldTile(e.c, e.r)) || null; }      // 본국(옛 대륙) 항구
function colonyPorts() { return portsList().filter(e => isNewWorldTile(e.c, e.r)); }       // 신대륙 항구
function seaEstates() { const out = []; for (let i = NEW_WORLD_FROM; i < Math.min(state.estates, MAX_ESTATES); i++) out.push(i); return out; }
function portDock(e) {   // 배가 대는 자리: 항구 바다 쪽 끝에서 1.4칸 앞바다
  const [dc, dr] = seaSideOf(e.c, e.r);
  return { u: e.c + 1 + dc * 2.4, v: e.r + 1 + dr * 2.4 };
}
function estateCoast(i) {   // 신대륙 영지의 앞바다 (항구가 아직 없을 때 도착 지점)
  const o = getEstateOrigin(i), [gx] = ESTATE_POSITIONS[i];
  return gx >= NEW_WORLD_G ? { u: o.c - 1.2, v: o.r + FIELD_ROWS / 2 } : { u: o.c + FIELD_COLS / 2, v: o.r - 1.2 };
}
function seaAnchor(p) {   // 바다 띠 가운데 줄 위에서 가장 가까운 점
  const m = SEA_MID();
  return Math.abs(p.u - m) <= Math.abs(p.v - m) ? { u: m, v: p.v, vert: true } : { u: p.u, v: m, vert: false };
}
function seaPath(A, B) {   // 항구 → 바다 가운데 → (모퉁이) → 바다 가운데 → 도착
  const a = seaAnchor(A), b = seaAnchor(B), pts = [{ u: A.u, v: A.v }, { u: a.u, v: a.v }];
  if (a.vert !== b.vert) pts.push({ u: SEA_MID(), v: SEA_MID() });
  pts.push({ u: b.u, v: b.v }, { u: B.u, v: B.v });
  return pts;
}
function pathLen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].u - pts[i - 1].u, pts[i].v - pts[i - 1].v); return L; }
function pathAt(pts, f) {
  let left = Math.max(0, Math.min(1, f)) * pathLen(pts);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = Math.hypot(b.u - a.u, b.v - a.v);
    if (left <= d || i === pts.length - 1) { const t = d ? Math.min(1, left / d) : 0; return { u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t, du: b.u - a.u, dv: b.v - a.v }; }
    left -= d;
  }
  return { u: pts[0].u, v: pts[0].v, du: 1, dv: 0 };
}

// ── 선단 ──
function fleet() { if (!state.fleet) state.fleet = { liner: 0, warship: 0 }; return state.fleet; }
function shipsBusy(kind) { return (state.voyages || []).reduce((n, v) => n + (v.ship === kind ? 1 : 0) + (kind === 'warship' && v.escort ? 1 : 0), 0); }
function idleShips(kind) { return Math.max(0, (fleet()[kind] || 0) - shipsBusy(kind)); }
function voyageTime(pts, trade) { return Math.round(Math.max(trade ? COLONY.tradeMinT : COLONY.minT, pathLen(pts) / (trade ? COLONY.tradeSpeed : COLONY.speed)) * voyageMult()); }
function tradeRoundTrip() { const h = hubPort(), cp = colonyPorts()[0]; return h && cp ? 2 * voyageTime(seaPath(portDock(h), portDock(cp)), true) : 0; }
function voyageMult() { return (hasTech('chronometer') ? 0.85 : 1) * (hasTech('copper') ? 0.75 : 1); }
function riskMult() { return hasTech('chronometer') ? 0.5 : 1; }
function colonizeRisk(escort) { return COLONY.risk * riskMult() * (escort ? 0.5 : 1); }
function tradeRisk() { return COLONY.tradeRisk * riskMult() * (fleet().warship > 0 ? 0.5 : 1); }
function shipCargo() { return Math.round(COLONY.cargo * (hasTech('copper') ? 1.5 : 1)); }
function colonyStockTotal() { return Object.values(state.colonyStock || {}).reduce((s, v) => s + (v || 0), 0); }
function depositGood(kind, c, r) {   // 물자가 저장소에 닿음: 신대륙이면 식민지 창고로
  if (isNewWorldTile(c, r)) { const cs = state.colonyStock || (state.colonyStock = {}); cs[kind] = (cs[kind] || 0) + 1; }
  else state[kind] += 1;
}
function wattMult(b) { return b && hasTech('watt') && UP_GROUP.industry.includes(b.type) ? 1.15 : 1; }   // 와트 증기 기관: 공업 시설 +15%
function warshipCut(power) { const n = isEnlightenment() ? Math.min(SHIPS.warship.max, fleet().warship || 0) : 0; return n ? Math.min(power - 1, Math.round(n * cannonPow() * 2)) : 0; }

function shipBuildBlock(kind, e) {
  const S = SHIPS[kind];
  if (!hasTech('longnav')) return `🔒 ${TECH_BY_ID.longnav.name}`;
  if ((state.shipyard || []).some(q => q.c === e.c && q.r === e.r)) return '이 항구에서 건조 중';
  if ((fleet()[kind] || 0) + (state.shipyard || []).filter(q => q.kind === kind).length >= S.max) return `최대 ${S.max}척`;
  if (!canAfford(S.cost)) return '자원 부족';
  return '';
}
function buildShip(kind, c, r) {
  const e = portsList().find(x => x.c === c && x.r === r); if (!e) return false;
  const S = SHIPS[kind], why = shipBuildBlock(kind, e);
  if (why) { toast(`${S.icon} ${S.name} 건조 불가: ${why}`, 'warn'); return false; }
  for (const [k, v] of Object.entries(S.cost)) { state[k] -= v; state.counters.consumed[k] += v; }
  state.shipyard.push({ kind, left: S.time, c, r });
  notify(`🔨 ${S.icon} ${S.name} 건조 시작 — ${S.time}초`, 'good'); playSfx('build', 0.8);
  updateUI(true); refreshInspector();
  return true;
}

// ── 신대륙 개척 ──
function colonyNext() { return seaOn() && isNewWorld(state.estates) && state.estates < MAX_ESTATES; }
function colonyBlockers() {
  const out = [];
  if (!hasTech('longnav')) out.push(`🔒 ${TECH_BY_ID.longnav.name} 연구`);
  if (!hubPort()) out.push('⚓ 옛 대륙 바닷가에 항구');
  if ((state.voyages || []).some(v => v.kind === 'colonize')) out.push('⛵ 개척선이 이미 항해 중');
  else if (idleShips('liner') < 1) out.push('🛳️ 쉬는 여객선 1척');
  if (state.pop < COLONY.needPop) out.push(`👥 인구 ${COLONY.needPop}`);
  if (state.pop - state.army < COLONY.colonists + 5) out.push(`👥 개척민 ${COLONY.colonists}명 (병사 아닌 영지민)`);
  if (!canAfford(COLONY.cost)) out.push(`자원 ${costText(COLONY.cost)}`);
  return out;
}
function colonizeEligible() { return colonyNext() && !state.gameOver && colonyBlockers().length === 0; }
function openColonyModal() {
  closeModal();
  const idx = state.estates, esc = idleShips('warship') > 0, bl = colonyBlockers();
  document.getElementById('war-title').textContent = '⛵ 신대륙 개척';
  document.getElementById('war-message').innerHTML = `<b>${ESTATE_NAMES[idx]}</b>으로 항로를 개척합니다.<br>
    🛳️ 여객선 1척에 개척민 ${COLONY.colonists}명과 ${costText(COLONY.cost)}을 싣고 출항 · 편도 약 ${hubPort() ? voyageTime(seaPath(portDock(hubPort()), estateCoast(idx))) : '?'}초 (항구에서 멀수록 오래 걸림)<br>
    침몰 위험 <b>${Math.round(colonizeRisk(esc) * 100)}%</b>${esc ? ' (⚓ 함선 호위 — 절반)' : ' (함선이 있으면 호위해 절반으로)'}${hasTech('chronometer') ? ' · ⏱️ 크로노미터 적용' : ''}<br>
    도착하면 영지를 얻고 식민지 항구가 지어져 <b>항로</b>가 열립니다. 침몰하면 배·개척민·물자를 잃습니다.
    ${bl.length ? `<br><br><span style="color:#ff9f8f">아직 부족: ${bl.join(' · ')}</span>` : ''}`;
  document.getElementById('war-coin').style.display = 'none';
  document.getElementById('war-result').textContent = '';
  document.getElementById('war-actions').innerHTML = `<button ${bl.length ? 'disabled' : ''} onclick="startColony()">⛵ 출항</button><button class="war-cancel" onclick="dismissWarOffer()">취소</button>`;
  document.getElementById('war-modal').classList.add('show');
}
function launchVoyage(v) {
  v.id = (state.shipSeq = (state.shipSeq || 0) + 1); v.leg = 'out'; v.t = 0;
  state.voyages.push(v); return v;
}
function startColony() {
  if (!colonizeEligible()) { dismissWarOffer(); toast('신대륙 개척 조건이 부족합니다.', 'warn'); return; }
  const idx = state.estates, hub = hubPort(), esc = idleShips('warship') > 0;
  for (const [k, v] of Object.entries(COLONY.cost)) { state[k] -= v; state.counters.consumed[k] += v; }
  state.pop -= COLONY.colonists;
  const risk = colonizeRisk(esc), sink = Math.random() < risk;
  const pts = seaPath(portDock(hub), estateCoast(idx));
  launchVoyage({ kind: 'colonize', ship: 'liner', escort: esc, idx, colonists: COLONY.colonists, T: voyageTime(pts), pts, sinkLeg: sink ? 'out' : null, sinkAt: 0.25 + Math.random() * 0.6 });
  dismissWarOffer();
  notify(`⛵ <b>신대륙 개척선 출항!</b> ${ESTATE_NAMES[idx]}을 향해 개척민 ${COLONY.colonists}명이 떠났습니다${esc ? ' (⚓ 함선 호위)' : ''}.`, 'good', true);
  playSfx('build', 1); updateUI(true);
}
function placeColonyPort(i) {
  const o = getEstateOrigin(i), [gx] = ESTATE_POSITIONS[i], east = gx >= NEW_WORLD_G, mid = Math.floor(FIELD_ROWS / 2);
  for (let d = 0; d < FIELD_ROWS; d++) for (const s of [1, -1]) {
    const k = mid + s * Math.ceil(d / 2) - 1; if (k < 0 || k > FIELD_ROWS - PORT_FP) continue;
    const c = east ? o.c : o.c + k, r = east ? o.r + k : o.r;
    if (footprintValid(c, r, 'port') && placeBuilding(c, r, 'port', 0, true, true)) return { c, r };
  }
  return null;
}
function foundColony(v) {
  const idx = state.estates;
  state.estates = Math.min(MAX_ESTATES, state.estates + 1);
  setupInitialFactory(idx);
  placeColonyPort(idx);
  state.pop += v.colonists || 0;
  recalcPopCap();
  notify(`🌎 <b>신대륙 개척 성공!</b> ${ESTATE_NAMES[idx]}에 개척민 ${v.colonists}명이 정착하고 식민지 항구가 섰습니다. 항로가 열렸습니다. 영지 ${state.estates}/${MAX_ESTATES}`, 'good', true);
  toast(`🌎 ${ESTATE_NAMES[idx]} 개척!`, 'good');
  focusEstate(idx);
  if (state.estates >= MAX_ESTATES && eraIndex() >= ERAS.length - 1) {
    state.kingdomEnded = true; state.gameOver = true; state.waveTimer = 0;
    document.getElementById('kingdom-ending').style.display = 'flex';
  }
}
function sinkVoyage(v) {
  const p = pathAt(v.leg === 'out' ? v.pts : [...v.pts].reverse(), v.t / v.T), S = SHIPS[v.ship];
  fleet()[v.ship] = Math.max(0, (fleet()[v.ship] || 0) - 1);
  state.wrecks.push({ u: p.u, v: p.v, ship: v.ship, t: 45, flip: p.du < 0 });
  const lost = v.kind === 'colonize' ? ` 개척민 ${v.colonists}명과 실은 물자를 잃었습니다.` : v.cargo ? ` 싣고 오던 물자 ${Object.values(v.cargo).reduce((a, b) => a + b, 0)}개를 잃었습니다.` : '';
  notify(`🌊 <b>${S.name} 침몰!</b> 폭풍에 ${S.name} 1척이 가라앉았습니다.${lost}${hasTech('chronometer') ? '' : ' ⏱️ 크로노미터 연구로 위험을 줄일 수 있습니다.'}`, 'warn', true);
  toast(`🌊 ${S.icon} ${S.name} 침몰!`, 'warn');
}
function loadCargo() {   // 식민지 창고에서 많은 것부터 실음
  const cs = state.colonyStock || {}, cargo = {}; let room = shipCargo();
  for (const k of Object.keys(cs).sort((a, b) => cs[b] - cs[a])) {
    const n = Math.min(room, Math.floor(cs[k] || 0)); if (n <= 0) continue;
    cargo[k] = n; cs[k] -= n; room -= n; if (!room) break;
  }
  return cargo;
}
function seaTick(dt) {
  if (!Array.isArray(state.voyages)) return;
  for (let i = state.shipyard.length - 1; i >= 0; i--) {
    const q = state.shipyard[i]; q.left -= dt;
    if (q.left <= 0) {
      state.shipyard.splice(i, 1); fleet()[q.kind] = (fleet()[q.kind] || 0) + 1;
      const S = SHIPS[q.kind];
      notify(`${S.icon} <b>${S.name} 진수!</b> 선단: 여객선 ${fleet().liner} · 함선 ${fleet().warship}`, 'good', true); toast(`${S.icon} ${S.name}가 진수했습니다!`, 'good');
    }
  }
  for (let i = state.voyages.length - 1; i >= 0; i--) {
    const v = state.voyages[i]; v.t += dt;
    if (v.sinkLeg === v.leg && v.t / v.T >= v.sinkAt) { state.voyages.splice(i, 1); sinkVoyage(v); continue; }
    if (v.t < v.T) continue;
    if (v.leg === 'out') {
      if (v.kind === 'colonize') { foundColony(v); const cp = colonyPorts().find(e => estateIndexAt(e.c, e.r) === v.idx); if (cp) v.pts[v.pts.length - 1] = portDock(cp); v.T = voyageTime(v.pts, true); }
      else v.cargo = loadCargo();
      v.leg = 'back'; v.t = 0;
    } else {
      state.voyages.splice(i, 1);
      if (v.cargo) {
        const n = Object.values(v.cargo).reduce((a, b) => a + b, 0);
        for (const [k, q] of Object.entries(v.cargo)) state[k] = (state[k] || 0) + q;
        if (n) notify(`🛳️ 여객선 귀항 — 신대륙 물자 ${Object.entries(v.cargo).map(([k, q]) => `${RES[k] ? RES[k].icon : k}${q}`).join(' ')}을 본국 창고에 내렸습니다.`, 'good');
      }
    }
  }
  for (let i = state.wrecks.length - 1; i >= 0; i--) if ((state.wrecks[i].t -= dt) <= 0) state.wrecks.splice(i, 1);
  // 항로 교역: 쉬는 여객선이 식민지 창고 물자를 본국으로 (교역 탭에서 끌 수 있음)
  const hub = hubPort(), cps = colonyPorts();
  if (state.policy.seaTrade !== false && hub && cps.length && idleShips('liner') > 0 && colonyStockTotal() >= COLONY.minLoad
      && !state.voyages.some(v => v.kind === 'trade' && v.leg === 'out' && v.t < 3)) {
    const cp = cps[(state.shipSeq || 0) % cps.length], sink = Math.random() < tradeRisk(), pts = seaPath(portDock(hub), portDock(cp));
    launchVoyage({ kind: 'trade', ship: 'liner', T: voyageTime(pts, true), pts,
      sinkLeg: sink ? (Math.random() < 0.5 ? 'out' : 'back') : null, sinkAt: 0.2 + Math.random() * 0.6 });
  }
}

// ── 화면: 항로 · 배 · 난파선 · 바다 물결 ──
function shipSprite(kind, sunk) { const S = SHIPS[kind]; return sprites[sunk ? S.sunk : S.art]; }
function drawShipAt(kind, u, v, flip, opts = {}) {
  const img = shipSprite(kind, opts.sunk), p = iso(u, v), w = TILE_P * (kind === 'warship' ? 3.6 : 3.3) * (opts.scale || 1);
  ctx.save(); ctx.translate(p.x, p.y); if (flip) ctx.scale(-1, 1);
  if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
  if (img) { const h = w * img.height / img.width; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, -w / 2, -h * 0.6, w, h); ctx.imageSmoothingEnabled = false; }
  else { ctx.fillStyle = '#6b4a2a'; ctx.beginPath(); ctx.ellipse(0, 0, w * 0.4, w * 0.12, -0.5, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
function drawShips() {
  if (!seaOn()) return;
  const hub = hubPort(), T = performance.now() / 1000;
  if (hub) {   // 항로: 본국 항구 ↔ 식민지 항구 (점선이 흐름)
    ctx.save(); ctx.setLineDash([12, 10]); ctx.lineDashOffset = -T * 18; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,236,180,.55)';
    for (const cp of colonyPorts()) {
      const pts = seaPath(portDock(hub), portDock(cp)); ctx.beginPath();
      pts.forEach((q, i) => { const p = iso(q.u, q.v); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }); ctx.stroke();
    }
    ctx.restore();
    // 정박한 배 (쉬는 배)
    const d = portDock(hub), a = seaAnchor(d), idle = [...Array(idleShips('liner')).fill('liner'), ...Array(idleShips('warship')).fill('warship')];
    idle.forEach((k, i) => { const off = (i - (idle.length - 1) / 2) * 2.6; drawShipAt(k, a.vert ? a.u : d.u + off, a.vert ? d.v + off : a.v, false, { scale: 0.85 }); });
  }
  for (const q of (state.shipyard || [])) drawShipAt(q.kind, portDock({ c: q.c, r: q.r }).u, portDock({ c: q.c, r: q.r }).v, false, { alpha: 0.25 + 0.5 * (1 - q.left / SHIPS[q.kind].time), scale: 0.8 });
  for (const w of (state.wrecks || [])) drawShipAt(w.ship, w.u, w.v, w.flip, { sunk: true, alpha: Math.min(1, w.t / 10) });
  for (const v of (state.voyages || [])) {
    const pts = v.leg === 'out' ? v.pts : [...v.pts].reverse(), p = pathAt(pts, v.t / v.T), bob = Math.sin(T * 2 + v.id) * 0.05;
    if (v.escort) { const q = pathAt(pts, Math.max(0, v.t / v.T - 0.06)); drawShipAt('warship', q.u + 0.8, q.v + 0.8 + bob, q.du < 0, { scale: 0.8 }); }
    drawShipAt(v.ship, p.u, p.v + bob, p.du < -0.01 || (Math.abs(p.du) < 0.01 && p.dv > 0));
    if (v.kind === 'colonize' || v.cargo) {
      const s = iso(p.u, p.v - 1.6); ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,.55)';
      const txt = v.kind === 'colonize' ? `⛵ 개척민 ${v.colonists}` : `📦 ${Object.values(v.cargo).reduce((a, b) => a + b, 0)}`;
      ctx.fillRect(s.x - 40, s.y - 13, 80, 17); ctx.fillStyle = '#ffe9b0'; ctx.fillText(txt, s.x, s.y); ctx.textAlign = 'left';
    }
  }
}
function drawSeaWaves(vx0, vy0, vx1, vy1) {
  if (!seaOn()) return;
  const T = performance.now() / 1000, u0 = Math.floor(vx0 / TILE_P + COLS / 2) - 1, u1 = Math.ceil(vx1 / TILE_P + COLS / 2) + 1, v0 = Math.floor(vy0 / TILE_P) - 1, v1 = Math.ceil(vy1 / TILE_P) + 1;
  ctx.lineCap = 'round';
  for (let r = Math.max(0, v0); r < Math.min(ROWS, v1); r++) for (let c = Math.max(0, u0); c < Math.min(COLS, u1); c++) {
    if (!isSeaBand(c, r)) continue;
    for (let j = 0; j < 2; j++) {
      const h = hash2(c * 3 + j, r * 5, 61), ph = (T * 0.35 + h) % 1, a = Math.sin(ph * Math.PI);
      if (a < 0.15) continue;
      const p = iso(c + 0.15 + hash2(c, r + j, 62) * 0.6 + ph * 0.25, r + 0.2 + hash2(c + j, r, 63) * 0.6), L = TILE_P * (0.18 + h * 0.15);
      ctx.strokeStyle = `rgba(220,240,255,${0.35 * a})`; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(p.x - L / 2, p.y); ctx.quadraticCurveTo(p.x, p.y - 3, p.x + L / 2, p.y); ctx.stroke();
    }
  }
  ctx.lineCap = 'butt';
}
function bakeSea(g, P) {   // 바다 띠 (베이크): 모래 해안 → 얕은 물 → 깊은 바다
  if (!seaOn()) return;
  const x0 = SEA0, x1 = SEA0 + SEA_W, STEP = 0.25;
  const band = (vert, inset, sa, sb) => {
    const a = [], b = [], len = vert ? ROWS : COLS;
    for (let t = 0; t <= len + 1e-6; t += STEP) {
      const wa = inset + (inset > 0 ? riverWobble(t, sa) * 1.6 : 0), wb = inset + (inset > 0 ? riverWobble(t, sb) * 1.6 : 0);
      if (vert) { a.push(P(x0 + wa, t)); b.push(P(x1 - wb, t)); } else { a.push(P(t, x0 + wa)); b.push(P(t, x1 - wb)); }
    }
    return a.concat(b.reverse());
  };
  const layers = [[0, '#9d8752'], [0.1, '#b8a26a'], [0.24, '#5a9aa8'], [0.42, '#3f7f95'], [0.8, '#2f6a86'], [1.4, '#265c7a'], [2.0, '#1f4e6c']];
  layers.forEach(([inset, col], i) => { for (const vert of [true, false]) poly(g, band(vert, inset, 3 + i, 11 + i), col); });
  for (const vert of [true, false]) {   // 파도 거품 줄 (얕은 물 가장자리)
    const len = vert ? ROWS : COLS;
    for (let t = 0.2; t < len; t += 0.7) for (const side of [0, 1]) {
      if (hash2(Math.round(t * 10), side, vert ? 71 : 72) > 0.55) continue;
      const off = side ? x1 - 0.33 - riverWobble(t, 2) : x0 + 0.33 + riverWobble(t, 1), q = vert ? P(off, t) : P(t, off);
      g.fillStyle = 'rgba(230,245,250,.45)'; g.fillRect(Math.round(q[0]) - 3, Math.round(q[1]), 6, 1);
    }
  }
}

// ── 항구 그림 (전용 그림이 오기 전까지 코드로 그림) ──
function drawPortTop(c, r, opts = {}) {
  const p = iso(c, r), W = PORT_FP * TILE_P, [dc, dr] = seaSideOf(c, r), x = p.x, y = p.y;
  if (!opts.ghost) { ctx.fillStyle = 'rgba(10,14,4,.28)'; ctx.fillRect(x + 5, y + 5, W, W); }
  ctx.fillStyle = '#8c8270'; ctx.fillRect(x, y, W, W);                              // 돌 부두
  ctx.strokeStyle = '#5b5242'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, W - 2, W - 2);
  ctx.fillStyle = '#9b7444'; ctx.fillRect(x + 6, y + 6, W - 12, W - 12);             // 판자 바닥
  ctx.strokeStyle = 'rgba(60,38,18,.5)'; ctx.lineWidth = 1;
  for (let k = 12; k < W - 6; k += 7) { ctx.beginPath(); if (dr) { ctx.moveTo(x + k, y + 6); ctx.lineTo(x + k, y + W - 6); } else { ctx.moveTo(x + 6, y + k); ctx.lineTo(x + W - 6, y + k); } ctx.stroke(); }
  // 잔교: 바다 쪽으로 1.6칸
  const pl = TILE_P * 1.6, pw = TILE_P * 0.5, cx = x + W / 2, cy = y + W / 2;
  let px, py, pW, pH;
  if (dc) { pW = pl; pH = pw; px = dc > 0 ? x + W : x - pl; py = cy - pw / 2; } else { pW = pw; pH = pl; px = cx - pw / 2; py = dr > 0 ? y + W : y - pl; }
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(px + 3, py + 3, pW, pH);
  ctx.fillStyle = '#8b6234'; ctx.fillRect(px, py, pW, pH); ctx.strokeStyle = '#4a3018'; ctx.lineWidth = 1.5; ctx.strokeRect(px, py, pW, pH);
  ctx.fillStyle = '#3e2a14';
  for (let k = 0; k <= 3; k++) { const f = k / 3; const bx = dc ? px + f * (pW - 4) : px - 2, by = dc ? py - 2 : py + f * (pH - 4); ctx.fillRect(bx, by, 4, 4); ctx.fillRect(dc ? bx : px + pW - 2, dc ? py + pH - 2 : by, 4, 4); }
  // 창고 (붉은 기와 지붕)
  const sx = x + 8, sy = y + 8, sw = W * 0.5, sh = W * 0.42;
  ctx.fillStyle = '#6e3a26'; ctx.fillRect(sx, sy + sh * 0.25, sw, sh * 0.75);
  ctx.fillStyle = '#a5482e'; ctx.fillRect(sx - 2, sy, sw + 4, sh * 0.55); ctx.fillStyle = '#c45a38'; ctx.fillRect(sx - 2, sy, sw + 4, 4);
  ctx.fillStyle = '#3a2412'; ctx.fillRect(sx + sw * 0.4, sy + sh * 0.6, sw * 0.2, sh * 0.4);
  // 기중기 · 상자 · 통
  const kx = x + W * 0.72, ky = y + W * 0.62;
  ctx.strokeStyle = '#4a3018'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(kx, ky - 26); ctx.lineTo(kx + (dc || 0.6) * 22, ky - 30 + (dr || 0) * 8); ctx.stroke();
  ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(kx + (dc || 0.6) * 22, ky - 30 + (dr || 0) * 8); ctx.lineTo(kx + (dc || 0.6) * 22, ky - 12); ctx.stroke();
  [[0.15, 0.72, '#b08850'], [0.3, 0.8, '#9a7240'], [0.52, 0.78, '#b08850']].forEach(([u, v, col]) => { ctx.fillStyle = col; ctx.fillRect(x + u * W, y + v * W, 10, 9); ctx.strokeStyle = '#4a3018'; ctx.strokeRect(x + u * W, y + v * W, 10, 9); });
  ctx.fillStyle = '#6b4424'; ctx.beginPath(); ctx.arc(x + W * 0.86, y + W * 0.86, 5, 0, Math.PI * 2); ctx.fill();
  // 깃발
  const t = performance.now() / 1000, fx = x + W * 0.9, fy = y + 4;
  ctx.fillStyle = '#3a2412'; ctx.fillRect(fx, fy, 2, 24);
  ctx.fillStyle = isNewWorldTile(c, r) ? '#2f6fb0' : '#c0392b'; ctx.beginPath(); ctx.moveTo(fx + 2, fy); ctx.lineTo(fx + 16, fy + 4 + Math.sin(t * 4 + c) * 2); ctx.lineTo(fx + 2, fy + 9); ctx.fill();
  return y - 30;
}

// ── 패널 ──
function portInspectorRows(sel) {
  const e = { c: sel.c, r: sel.r }, f = fleet(), q = (state.shipyard || []).find(x => x.c === sel.c && x.r === sel.r);
  const rows = [['선단', `🛳️ 여객선 ${f.liner}척 (쉼 ${idleShips('liner')}) · ⚓ 함선 ${f.warship}척 (쉼 ${idleShips('warship')})`]];
  if (q) rows.push(['건조 중', `🔨 ${SHIPS[q.kind].icon} ${SHIPS[q.kind].name} — ${Math.ceil(q.left)}초 남음`]);
  else rows.push(['건조', Object.keys(SHIPS).map(k => { const S = SHIPS[k], why = shipBuildBlock(k, e);
    return `<button class="btn2 ${why ? 'grey' : 'gold'}" style="padding:3px 8px;margin:2px 0;display:block;width:100%" ${why ? `disabled title="${why}"` : ''} onclick="buildShip('${k}',${sel.c},${sel.r})">${S.icon} ${S.name} 건조 · ${costText(S.cost)} · ${S.time}초${why ? ` <small>(${why})</small>` : ''}</button>`; }).join('')]);
  if (isNewWorldTile(sel.c, sel.r)) rows.push(['식민지 창고', colonyStockText() || '<span class="muted">비어 있음</span>']);
  rows.push(['항로', colonyPorts().length && hubPort() ? `<span class="good">열림</span> · 쉬는 여객선이 식민지 물자를 ${shipCargo()}개씩 본국으로 (왕복 약 ${tradeRoundTrip()}초 · 침몰 위험 ${(tradeRisk() * 100).toFixed(1)}%)` : '<span class="muted">신대륙을 개척하면 열림</span>']);
  rows.push(['도움말', '<span class="muted">함선: 개척선 호위(침몰 위험 절반) · 항로 순찰(위험 절반) · 습격 때 함포 지원</span>']);
  return rows;
}
function colonyStockText() { const cs = state.colonyStock || {}; return Object.keys(cs).filter(k => cs[k] >= 1).map(k => `${RES[k] ? RES[k].icon : k}${Math.floor(cs[k])}`).join(' '); }
function colonyCardHTML() {
  const bl = colonyBlockers(), esc = idleShips('warship') > 0;
  const rows = [['pop', COLONY.needPop], ...Object.entries(COLONY.cost)].map(([k, v]) => {
    const have = Math.floor(state[k] || 0), lab = k === 'pop' ? '👥 인구' : `${RES[k].icon} ${RES[k].name}`;
    return `<span>${lab}</span><div class="pbar"><i style="width:${Math.min(1, have / v) * 100}%;background:${k === 'pop' ? '#8cc4ff' : '#f0c45c'}"></i></div><span>${have.toLocaleString()} / ${v.toLocaleString()}</span>`; }).join('');
  const ck = (ok, t) => `<span class="${ok ? 'good' : 'warn'}">${ok ? '✔' : '✖'} ${t}</span>`;
  const sailing = (state.voyages || []).find(v => v.kind === 'colonize');
  return `<div class="card" style="margin-top:14px"><h4 style="color:var(--gold);margin-bottom:8px">⛵ 신대륙 개척 <small class="muted">(바다 건너 신대륙은 영지전이 아니라 항로 개척으로 얻음 · 금화 외 자원도 출항 때 소모)</small></h4>
    <div style="display:grid;grid-template-columns:90px 1fr 110px;gap:6px 10px;align-items:center;font-size:12px">${rows}</div>
    <div style="font-size:12px;margin-top:8px;line-height:1.7">${ck(hasTech('longnav'), `${TECH_BY_ID.longnav.name} 연구`)} · ${ck(!!hubPort(), '⚓ 옛 대륙 항구 (⇧,)')} · ${ck(idleShips('liner') > 0, `🛳️ 쉬는 여객선 (${idleShips('liner')}/${fleet().liner})`)}
      · ⚓ 함선 ${fleet().warship}척 · 침몰 위험 ${Math.round(colonizeRisk(esc) * 100)}% · 개척민 ${COLONY.colonists}명 탑승
      ${colonyStockTotal() ? `<br>📦 식민지 창고: ${colonyStockText()}` : ''}${sailing ? `<br><b class="amber">⛵ 개척선 항해 중 — ${sailing.leg === 'out' ? `${Math.ceil(sailing.T - sailing.t)}초 뒤 ${ESTATE_NAMES[sailing.idx]} 도착` : '귀항 중'}</b>` : ''}</div>
    <button class="btn2 red" style="width:100%;margin-top:10px" ${bl.length ? 'disabled' : ''} onclick="openColonyModal()">⛵ 신대륙 개척 출항${bl.length ? ` — 부족: ${bl.join(' · ')}` : ''}</button></div>`;
}

// ── 계몽 시대 추가 연구 (v3.10) ──
TECHS.push(
  { id: 'chronometer', minEra: 'enlightenment', icon: '⏱️', name: '경도 측정 (크로노미터)', cost: { gold: 5000, ore: 150, gear: 80 }, time: 80,
    gives: '항해 시간 -15% · 배 <b>침몰 위험 절반</b>', automates: '추측 항법 → 해상 시계로 경도를 잼 (1761 해리슨 H4)' },
  { id: 'copper', minEra: 'enlightenment', icon: '🟫', name: '동판 선체', cost: { gold: 6000, ore: 300, plank: 100 }, time: 90, req: ['chronometer'],
    gives: '항해 시간 -25% · 여객선 적재량 +50%', automates: '배좀벌레에 갉히는 나무 선체 → 구리판 피복 (1761 HMS 알람 · 1779 해군 전면 도입)' },
  { id: 'watt', minEra: 'enlightenment', icon: '⚙️', name: '와트 증기 기관', cost: { gold: 7000, ore: 400, gear: 150 }, time: 100, req: ['civil_eng'],
    gives: '공업 시설(광산·대장간·벌목장·제재소·화약 공방·직조·주조소) 생산 +15%', automates: '뉴커먼 기관 → 분리 응축기로 석탄 1/4 (1776 와트·볼턴)' },
  { id: 'social_contract', minEra: 'enlightenment', icon: '📜', name: '사회계약론', cost: { gold: 5000, bread: 250, plank: 60 }, time: 80, req: ['encyclopedia'],
    gives: '15초마다 민심 +1.5 (계몽 사상 — 왕과 백성의 약속)', automates: '왕권신수설 → 사회계약 (1762 루소)' }
);
for (const t of TECHS) TECH_BY_ID[t.id] = t;
Object.assign(TECH_EN, { chronometer: 'Marine Chronometer', copper: 'Copper Sheathing', watt: 'Watt Steam Engine', social_contract: 'The Social Contract' });
ERAS[2].desc = '바다 건너 신대륙 9곳 — 항구를 짓고 여객선으로 신대륙을 개척한다 (영지 판 5×5)';

// ── v3.10.2 인구 상한 — 고급·최고급 주택이 후반에도 의미 있게 ──
//  예전: 주택으로 늘리는 한도가 300에서 멈추고(영지 1곳 분), 나머지 영지는 자동으로 +300 → 영지가 늘면 주택·고급 주택이 아무 효과 없음
//  이제: 고급 주택은 영지 인구 상한(300×영지 수) 자체를 +15, 최고급 주택은 +40 늘림 (주택 한도와 별도)
var TOWN_BONUS = { town: 15, grand: 40 };   // var: 앞 파일의 시작 코드가 recalcPopCap 을 먼저 부름 (let·const 는 아직 초기화 전)
var townBonusKey = -1, townBonusVal = 0;
function townBonus() {
  if (townBonusKey === gridVersion) return townBonusVal;
  let n = 0; for (const e of buildingsList) if (e.b.type === 'townhouse') n += isGrandHouse(e.b) ? TOWN_BONUS.grand : TOWN_BONUS.town;
  townBonusKey = gridVersion; townBonusVal = n; return n;
}
function getMaxPopCap() { return MAX_POP_CAP * Math.max(1, Number(state.estates) || 1) + townBonus(); }
function recalcPopCap() {
  let houses = 0;
  for (const e of buildingsList) if (e.b.type === 'house') houses++; else if (e.b.type === 'townhouse') houses += isGrandHouse(e.b) ? 4 : 2.5;
  townBonusKey = -1;   // 개축(★3) 직후엔 gridVersion 이 그대로라 다시 셈
  const housingCap = Math.min(MAX_POP_CAP, 10 + Math.round(houses * 10));
  state.popCap = Math.min(getMaxPopCap(), housingCap + (Math.max(1, state.estates) - 1) * MAX_POP_CAP + townBonus());
}

// ── v3.10.2 계몽 시대 과제 칸: 신대륙 개척 단계 안내 (예전엔 '아직 만드는 중' 문구만 있었음) ──
function colonyQuestSig() { return [!!hubPort(), fleet().liner, (state.voyages || []).length, (state.shipyard || []).length, state.estates].join(); }
function colonyQuestHTML() {
  const step = (ok, on, t) => `<div class="eq-step ${ok ? 'ok' : on ? 'on' : ''}">${ok ? '✔' : on ? '▶' : '·'} ${t}</div>`;
  const port = !!hubPort(), ship = fleet().liner > 0 || (state.voyages || []).length > 0, done = Math.max(0, state.estates - NEW_WORLD_FROM), all = MAX_ESTATES - NEW_WORLD_FROM;
  const sail = (state.voyages || []).find(v => v.kind === 'colonize');
  return step(port, !port, '⚓ 옛 대륙 바닷가에 항구 (⇧,)')
    + step(ship, port && !ship, `🛳️ 항구에서 여객선 건조${(state.shipyard || []).length ? ' — 건조 중' : ''}`)
    + step(done >= all, port && ship && done < all, `⛵ 신대륙 개척 (${done}/${all}) — 영지 지도(E)에서 출항${sail ? ` · 항해 중 ${Math.ceil(sail.T - sail.t)}초` : ''} · 모두 차지하면 왕국 완성`);
}
