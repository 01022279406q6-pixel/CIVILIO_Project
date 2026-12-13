// ── v3.13 봉건 시대 단계 해금 ───────────────────────────
//  처음 건설 칸에는 기본 시설(길·밀 농장·빵집·철광산·대장간·시장·주택·벌목장·물레방아·풍차)만 보이고,
//  UNLOCK_TIERS(game1)의 조건을 채우면 다음 시설이 '반짝이며' 나타난다. 한 번 열린 단계는 시설을 헐어도 닫히지 않음.
//  예전 저장: 이미 그 단계의 시설을 지었거나 초기 근대 이후면 조용히 열림.
var unlockNew = {};   // 막 열린 시설 → 반짝임 끝나는 시각(performance.now)
function tierOf(type) { return UNLOCK_TIERS.find(t => t.types.includes(type)) || null; }
function tierCount(kind) { let n = 0; for (const e of buildingsList) if (kind === 'mill' ? (e.b.type === 'watermill' || e.b.type === 'windmill') : e.b.type === kind) n++; return n; }
function tierMet(T) { return T.tech ? T.tech.every(hasTech) : T.need.every(([k, n]) => tierCount(k) >= n); }
function tierOpen(T) { return eraIndex() > 0 || !!(state.unlocks && state.unlocks[T.id]); }
function buildingUnlocked(type) { const T = tierOf(type); return !T || tierOpen(T); }
function tierProgress(T) {
  if (T.tech) return T.tech.map(id => `${hasTech(id) ? '✅' : ''}${TECH_BY_ID[id].name}`);
  return T.need.map(([k, n, nm]) => { const h = Math.min(n, tierCount(k)); return `${nm.replace(/\(.*\)/, '')} <b class="${h >= n ? 'good' : 'amber'}">${h}/${n}</b>`; });
}
function tierLockText(T) { return T.tech ? `${T.tech.map(id => TECH_BY_ID[id].name).join(' · ')} 연구` : T.need.map(([, n, nm]) => `${nm} ${n}`).join(' · '); }
function unlockTick() {
  if (!state.unlocks) state.unlocks = {};
  let changed = false;
  for (const T of UNLOCK_TIERS) {
    if (state.unlocks[T.id]) continue;
    const had = T.types.some(t => buildingsList.some(e => e.b.type === t));
    if (eraIndex() > 0 || had) { state.unlocks[T.id] = true; changed = true; continue; }   // 예전 저장 · 다음 시대: 조용히 열림
    if (!tierMet(T)) continue;
    state.unlocks[T.id] = true; changed = true;
    const until = performance.now() + 45000; for (const t of T.types) unlockNew[t] = until;
    notify(`🔓 <b>${T.icon} ${T.name}</b> 단계 해금! 건설 칸에 <b>${T.types.map(t => BUILDINGS[t].name).join(' · ')}</b>이 나타났습니다.`, 'good', true);
    if (typeof playSfx === 'function') playSfx('click', 0.8);
  }
  if (changed) { initBuildMenu(); unlockSig = ''; }
  renderUnlockCard();
}
// 건설 칸 위 '다음 해금' 카드
var unlockSig = '';
function renderUnlockCard() {
  const el = document.getElementById('unlock-card'); if (!el) return;
  const next = UNLOCK_TIERS.filter(T => !tierOpen(T));
  const sig = next.map(T => T.id + ':' + tierProgress(T).join()).join('|');
  if (sig === unlockSig) return; unlockSig = sig;
  if (!next.length) { el.style.display = 'none'; return; }
  el.style.display = '';
  el.innerHTML = `<h4 style="font-size:12px;color:var(--gold);margin-bottom:4px">🔓 다음 해금 <small class="muted" style="font-weight:400">조건을 채우면 건설 칸에 새 시설이 나타남</small></h4>` + next.map(T =>
    `<div class="unl" title="${T.types.length}곳 해금"><b>${T.icon} ${T.name}</b> · ${tierProgress(T).join(' · ')}${T.tech ? ' 연구' : ''}</div>`).join('');
}
// 막 열린 시설 버튼 반짝임 (시간이 지나거나 눌러 보면 꺼짐)
function sparkleTick() {
  const now = performance.now();
  for (const [t, until] of Object.entries(unlockNew)) {
    const btn = document.getElementById('tool-' + t);
    const on = now < until && state.selectedTool !== t;
    if (btn) btn.classList.toggle('sparkle', on || btn.classList.contains('tut-glow'));
    if (!on) delete unlockNew[t];
  }
}
