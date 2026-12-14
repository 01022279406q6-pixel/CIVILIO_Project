// 스모크 테스트: 빌드 결과물(public/ 웹 빌드 + build/kingdom_single.html 단일 파일)을
// 헤드리스 브라우저로 열어 새 게임·핵심 시스템·저장/불러오기가 오류 없이 동작하는지 확인합니다.
// 사용: python3 build.py && node tests/smoke.js
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.png': 'image/png', '.json': 'application/json' };

function serve(dir) {
  return new Promise(res => {
    const srv = http.createServer((q, r) => {
      let f = path.join(dir, decodeURIComponent(q.url.split('?')[0]));
      if (!f.startsWith(dir)) { r.writeHead(403); return r.end(); }
      if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
      if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, '127.0.0.1', () => res(srv));
  });
}

const failures = [];
const check = (name, ok, info = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${info ? ' — ' + info : ''}`); if (!ok) failures.push(name); };

async function run(browser, label, url, ctxOpts = {}) {
  console.log(`\n── ${label} (${url})`);
  const ctx = await browser.newContext({ locale: 'ko-KR', ...ctxOpts }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(url); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('text=새 게임'); await p.waitForTimeout(800);
  const r = await p.evaluate(() => {
    const out = {};
    out.started = gameStarted && buildingsList.length > 5;
    out.tutorial = tut.step === 0; endTutorial(false);
    out.sprites = Object.values(ART).filter(a => a && typeof a.src === 'string' && a.src.length > 20).length;
    state.gold = 5000; state.wood = 500; state.pop = 30;
    const o = getEstateOrigin(0); let placed = 0;
    for (const t of ['house', 'farm', 'coop']) { let ok = false; for (let dr = -8; dr < 12 && !ok; dr++) for (let dc = -8; dc < 12 && !ok; dc++) ok = placeBuilding(o.c + dc, o.r + dr, t, 0, true, true); placed += ok ? 1 : 0; }
    out.placed = placed;
    for (let i = 0; i < 600; i++) update(0.1); // 60초 진행
    out.produced = state.counters.produced.wheat;
    state.wave = 10; out.strongRaid = raidInfo().strong === true || raidInfo().power > 0;
    const save = JSON.stringify(createSavePayload()); out.saveSize = save.length;
    return out;
  });
  check('새 게임 시작', r.started); check('튜토리얼 표시', r.tutorial); check('스프라이트 로드', r.sprites > 20, `${r.sprites}개`);
  check('시설 건설', r.placed === 3, `${r.placed}/3`); check('60초 시뮬레이션 생산', r.produced > 0, `밀 ${r.produced}`);
  check('습격 계산', r.strongRaid); check('저장 데이터 생성', r.saveSize > 500, `${r.saveSize}B`);
  await p.evaluate(() => writeSlot(SAVE_KEY_AUTO));
  await p.reload(); await p.waitForTimeout(500);
  const cont = await p.isVisible('#btn-continue');
  check('이어하기 버튼', cont);
  if (cont) { await p.click('#btn-continue'); await p.waitForTimeout(500); check('불러오기 후 진행', await p.evaluate(() => gameStarted && buildingsList.length > 5)); }
  const ul = await p.evaluate(() => {   // v3.13 단계 해금
    const R = {}, saved = { ...state.unlocks }, tech = { ...state.tech };
    state.unlocks = {}; state.tech = {}; Object.assign(state, { gold: 1e5, wood: 2000, stone: 500 });
    for (const t of ['coop', 'pigsty', 'stable', 'quarry', 'monastery']) for (const e of buildingsList.filter(x => x.b.type === t)) removeBuilding(e.c, e.r);
    unlockTick(); initBuildMenu();
    R.hidden = ['coop', 'quarry', 'monastery'].every(t => !buildingUnlocked(t) && document.getElementById('tool-' + t).classList.contains('slot-empty') && !document.getElementById('tool-' + t).textContent.includes(BUILDINGS[t].name));
    R.basic = ['farm', 'bakery', 'watermill', 'windmill', 'lumber', 'house'].every(buildingUnlocked);
    R.block = !!buildBlockReason('coop') && (() => { const s = findFreeSpot(0, 'coop'); return !placeBuilding(s.c, s.r, 'coop', 0, false, true); })();
    while (tierCount('farm') < 3) { const s = findFreeSpot(0, 'farm'); placeBuilding(s.c, s.r, 'farm', 0, true, true); }
    unlockTick(); R.notYet = !buildingUnlocked('pigsty');   // 방앗간이 아직 없음
    { const s = findFreeSpot(0, 'windmill'); placeBuilding(s.c, s.r, 'windmill', 0, true, true); }
    unlockTick(); R.livestock = ['coop', 'pigsty', 'stable'].every(buildingUnlocked) && !document.getElementById('tool-stable').classList.contains('slot-empty');
    state.tech.storage = true; unlockTick(); R.monWait = !buildingUnlocked('monastery'); state.tech.writing = true; unlockTick(); R.mon = buildingUnlocked('monastery');
    R.card = document.getElementById('unlock-card').textContent.includes('석재');
    { const card = document.getElementById('unlock-card'), tab = document.getElementById('unlock-tab'), h0 = card.offsetHeight;
      setUnlockCard('fold'); R.fold = card.offsetHeight > 0 && card.offsetHeight < h0 && !card.textContent.includes('석재 ·');
      setUnlockCard('hide'); R.hide = card.style.display === 'none' && tab.style.display !== 'none' && settings.unlockCard === 'hide';
      tab.click(); R.reopen = card.style.display !== 'none' && tab.style.display === 'none' && unlockCardMode() === 'open'; }
    state.tech = { ...tech, storage: true, writing: true }; state.unlocks = { livestock: true, stonework: true, monastic: true, ...saved }; unlockTick(); initBuildMenu();
    return R;
  });
  check('v3.13: 단계 해금 — 빈칸 · 기본 시설 · 축산(밀 농장 3·방앗간·빵집) · 수도원(기초 연구 2) · 해금 카드(접기·치우기)', Object.values(ul).every(Boolean), JSON.stringify(ul));
  const fe = await p.evaluate(() => {   // v3.11 봉건 시대 개편
    const R = {}, st = (c, r) => new Set([`${c},${r}`]);
    Object.assign(state, { gold: 1e5, wood: 2000, stone: 500, flour: 0 });
    const o = getEstateOrigin(0), rc = o.c - 1;
    R.river = isRiverTile(rc, o.r + 5); R.inland = !footprintValid(o.c + 8, o.r + 8, 'watermill');
    let wm = null; for (let rr = o.r + 1; rr < o.r + 19 && !wm; rr++) if (placeBuilding(rc, rr, 'watermill', 0, false, true)) wm = { c: rc, r: rr };
    R.wm = !!wm; R.flip = !!(wm && watermillFlip(wm.c, wm.r));
    { const t0 = state.tech.reformation; state.tech.reformation = true; R.chBlocked = /수도원/.test(buildBlockReason('church')); state.tech.reformation = t0; }
    const m1 = findFreeSpot(0, 'monastery'); R.mon1 = placeBuilding(m1.c, m1.r, 'monastery', 0, false, true); R.mon2 = !findFreeSpot(0, 'monastery');
    const q = findFreeSpot(0, 'quarry'); R.quarry = placeBuilding(q.c, q.r, 'quarry', 0, false, true);
    // 방앗간 사용료 · 빵집 밀가루 1 → 빵 1
    const w = findFreeSpot(0, 'windmill'); placeBuilding(w.c, w.r, 'windmill', 0, false, true);
    const wb = grid[w.r][w.c]; wb.buffer = 2; const g0 = state.gold; productionTick(wb, w.c, w.r, 5.1, st(w.c, w.r)); R.fee = state.gold - g0; R.flour = wb.flourStack;
    const bk = findFreeSpot(0, 'bakery'); placeBuilding(bk.c, bk.r, 'bakery', 0, false, true);
    const bb = grid[bk.r][bk.c]; bb.altBuf = 1; bb.buffer = 0; productionTick(bb, bk.c, bk.r, 4.1, st(bk.c, bk.r)); R.bread = bb.breadStack === 1 && bb.altBuf === 0;
    // 장원 지대
    state.rentSnap = producedValue() - 1000; const g1 = state.gold; collectRent(); R.rent = state.gold - g1;
    // 기병 금화: 마구간 1곳마다 -10
    const c0 = cavGold(), sb = findFreeSpot(0, 'stable'); if (sb) placeBuilding(sb.c, sb.r, 'stable', 0, true, true); R.cav = [c0 - cavGold(), CAVALRY.gear > 2];
    // 돌길 = 돌 1 · 성벽 수리 = 돌
    setRoadTier('stone', true); const s0 = state.stone, bt = findFreeSpot(0, 'belt'); placeBuilding(bt.c, bt.r, 'belt', 0, false, true); R.road = s0 - state.stone; setRoadTier('dirt', true);
    state.wallHp = 500; state.stone = REPAIR_STONE; repairWall(true); R.repair = state.stone === 0 && state.wallHp > 500;
    // 건설 검색
    openBuildSearch(); const inp = document.getElementById('build-search'); inp.value = 'ㅊㅅㅈ'; inp.dispatchEvent(new Event('input'));
    R.search = [...document.querySelectorAll('#build-buttons .bbtn:not(.sfound)')].map(b => b.dataset.tool).join();
    inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); R.closed = inp.style.display === 'none' && !document.querySelector('#build-buttons .sfound');
    R.collar = TECH_BY_ID.horsecart.name; R.monMult = monasteryMult() >= 1;
    state.stone = 500;
    return R;
  });
  check('v3.11: 물레방아(강가) · 수도원(영지당 1) · 채석장 · 방앗간 사용료 · 밀가루 빵 · 장원 지대 · 기병 금화 · 돌길·수리 · 검색 · 말 목사리',
    fe.river && fe.inland && fe.chBlocked && fe.wm && fe.flip && fe.mon1 && fe.mon2 && fe.quarry && fe.fee === 1 && fe.flour === 2 && fe.bread && fe.rent === 100 && fe.cav[0] === 10 && fe.cav[1] && fe.road === 1 && fe.repair && fe.search === 'quarry' && fe.closed && fe.collar === '말 목사리' && fe.monMult, JSON.stringify(fe));
  const rvl = await p.evaluate(() => {   // v3.12 라이벌 영주
    const R = {}, w0 = state.wave, army0 = state.army, est0 = state.estates;
    R.def = rivalDef().idx === 8 && rivalAlive();
    state.wave = 14; R.notRaid = !isRivalWave(14) && isRivalWave(15) && !isRivalWave(20) && isRivalWave(25);
    state.wave = 15; const ri = raidInfo(); R.raid = ri.rival && ri.name.includes('볼드윈') && ri.power >= Math.round(48 * 1.3 * 0.7);
    state.wave = 10; R.exp1 = !!expBlock(); state.wave = 20; state.army = 400; const p0 = rivalPow(); R.exp2 = expBlock() === ''; launchExpedition(); R.expWin = rivalPow() < p0; R.expCD = !!expBlock();
    state.estates = 8; R.final = rivalFinalNext(); R.chance = rivalBattleChance(1e6) === 1 && rivalBattleChance(1) === 0;
    state.estates = est0; state.wave = w0; state.army = army0; state.rival = null; rival();
    return R;
  });
  check('v3.12: 라이벌 영주 — 침공 웨이브 · 라이벌 습격 · 기습 원정(전투력) · 결전 판정', rvl.def && rvl.notRaid && rvl.raid && rvl.exp1 && rvl.exp2 && rvl.expWin && rvl.expCD && rvl.final && rvl.chance, JSON.stringify(rvl));
  const era = await p.evaluate(() => { const r0 = [WORLD_N, eraStage()]; settings.cheat = true; cheatNextEra(); const r1 = [state.era, WORLD_N, grid.length, MAX_ESTATES];
    writeSlot(SAVE_KEY_AUTO); settings.cheat = false; saveSettings(); return { r0, r1 }; });
  check('시대 전환 (봉건 3×3 → 초기 근대 4×4)', era.r0[0] === 3 && era.r1[0] === 'early_modern' && era.r1[1] === 4 && era.r1[2] === 87 && era.r1[3] === 16, JSON.stringify(era));
  await p.reload(); await p.click('#btn-continue'); await p.waitForTimeout(400);
  const ld = await p.evaluate(() => [state.era, WORLD_N, state.estates, gameStarted]);
  check('4×4 저장 불러오기', ld[0] === 'early_modern' && ld[1] === 4 && ld[2] === 9, JSON.stringify(ld));
  const em = await p.evaluate(() => {
    const menu = [...document.querySelectorAll('#build-buttons .bbtn')].map(x => x.dataset.tool);
    for (const t of TECHS) if (t.minEra || !t.era) state.tech[t.id] = true;
    Object.assign(state, { gold: 20000, bread: 100, gear: 50, powder: 40, plank: 400, ore: 500, army: 10, musket: 0, cavalry: 0, pop: 120, popCap: 200 });
    const m = recruitMusket(true); buildStarFort();
    return { menu: ['sawmill', 'powdermill', 'printshop'].every(k => menu.includes(k)), m, fort: state.starFort && wallMax() === 2000, pow: armyPower() };
  });
  check('초기 근대: 제재소·화약 공방·인쇄소 · 화승총병 · 별 모양 요새', em.menu && em.m && em.fort && em.pow > 11, JSON.stringify(em));
  const em3 = await p.evaluate(() => {
    const base = armyPower(); state.cannon = 3; const r0 = raidInfo();
    Object.assign(state, { unrest: 70 }); const r1 = raidInfo(); const mood70 = mood(); state.unrest = 10; const r2 = raidInfo();   // v3.10.3: 민심 표시 = 100 - 불만
    state.gold = 99999; hireMercs(); const hired = armyPower() - base;
    const s = findFreeSpot(0, 'drillground'), placed = !!(s && placeBuilding(s.c, s.r, 'drillground', 0, false, true));
    return { mood70, moodTxt: /민심 \+2/.test(BUILDINGS.church.desc) && moodSign(-1.5) === '+1.5', cannons: r0.cannons, rebels: r1.name, merc: r2.name, hired, placed, menu: ['drillground', 'foundry'].every(k => BUILD_ORDER.includes(k)), slots: cannonSlots() };
  });
  check('v3.6: 포대 · 민심(반란군/용병단) · 용병 고용 · 훈련장', em3.mood70 === 30 && em3.moodTxt && em3.cannons === 3 && em3.rebels === '반란군' && em3.merc === '용병단' && em3.hired > 0 && em3.placed && em3.menu && em3.slots === 6, JSON.stringify(em3));
  const rv = await p.evaluate(() => {
    const { xs, ys } = riverLines(), c0 = xs[0], r0 = ys[0];
    return { lines: xs.length + ys.length, river: isRiverTile(c0, 5) && isRiverTile(5, r0), notEstate: !isRiverTile(5, 5), flow: JSON.stringify(riverFlow(c0, 5)), canals: Array.isArray(state.canals), dig: canDigCanal(c0 - 1, 5), track: !!(typeof BGM_TRACKS !== 'undefined' && BGM_TRACKS.enlightenment) };
  });
  check('v3.7: 영지 사이 강 · 운하 자리(잠김) · 계몽 시대 BGM', rv.lines >= 2 && rv.river && rv.notEstate && rv.flow === '{"du":0,"dv":1}' && rv.canals && rv.dig === false && rv.track, JSON.stringify(rv));
  const br = await p.evaluate(() => {
    const k = riverLines().xs[0], r = 5;
    Object.assign(state, { gold: 99999, ore: 999, wood: 999, plank: 999 });
    placeBuilding(k - 1, r, 'belt', 0, true, true); placeBuilding(k + 1, r, 'belt', 0, true, true);
    const noStone = placeBuilding(k, r, 'bridge_stone', 0, false, true);
    grid[r][k - 1].road = 'paved'; grid[r][k + 1].road = 'paved';
    const stone = placeBuilding(k, r, 'bridge_stone', 0, false, true), building = !isRoadCell(grid[r][k]);
    bridgeTick(200); const done = isRoadCell(grid[r][k]);
    placeBuilding(k - 1, 9, 'belt', 0, true, true); placeBuilding(k + 1, 9, 'belt', 0, true, true);
    const pont = placeBuilding(k, 9, 'bridge_pontoon', 0, false, true), slow = bridgeSpeed(grid[9][k]);
    const cross = placeBuilding(k, riverLines().ys[0], 'bridge_pontoon', 0, false, true);
    state.tech.reformation = true; advanceEra(true); initBuildMenu();
    const menu = ['church', 'hangar', 'library'].every(t => document.getElementById('tool-' + t));
    const f = buildingsList.find(e => e.b.type !== 'belt' && e.b.type !== 'lordCastle'); if (f) f.b.lvl = 2;
    for (const id of ['agri_rev', 'electricity', 'civil_eng']) state.tech[id] = true;
    const up = !!(f && canUpgradeNow(f.b) && upgradeBuilding(f.b, true) && f.b.lvl === 3);
    if (!buildingsList.some(e => e.b.type === 'monastery')) { const sm = findFreeSpot(0, 'monastery'); placeBuilding(sm.c, sm.r, 'monastery', 0, true, true); }   // v3.11 성당은 수도원 다음
    const s = findFreeSpot(0, 'church'), ch = !!(s && placeBuilding(s.c, s.r, 'church', 0, false, true));
    return { era: state.era, noStone, stone, building, done, pont, slow, cross, menu, up, ch, ships: canOperateShip('liner', 0) };
  });
  check('v3.8: 교량(포장도로·공사·완공) · 가교(느림) · 계몽 시대 개축·성당 · 선박은 바다 영지만', br.era === 'enlightenment' && !br.noStone && br.stone && br.building && br.done && br.pont && br.slow === 0.5 && !br.cross && br.menu && br.up && br.ch && !br.ships, JSON.stringify(br));
  const tt = await p.evaluate(() => {
    openModal('tech'); setTechTab('early_modern');
    const nodes = document.querySelectorAll('#modal-tech .tnode').length, lines = document.querySelectorAll('#modal-tech .ttree path').length;
    const eraIds = eraTechs('early_modern').map(t => t.id).sort().join();
    closeModal();
    const t = buildingsList.find(e => e.b.type === 'farm'); const lockMsg = t ? (t.b.lvl = 2, delete state.tech.agri_rev, !!upgradeTechMissing(t.b)) : null;
    const s = findFreeSpot(0, 'townhouse'); let grand = null;
    if (s && placeBuilding(s.c, s.r, 'townhouse', 0, true, true)) { const b = grid[s.r][s.c]; b.lvl = 3; recalcPopCap(); grand = bName(b); }
    return { nodes, lines, eraIds, lockMsg, grand, title: document.title, bridgeLock: (delete state.tech.civil_eng, !!bridgeBlockReason('stone', riverLines().xs[0], 30).includes('토목')) };
  });
  check('v3.9: 스킬 트리 · 계몽 시대 진입 연구 · 개축 연구 조건 · 최고급 주택 · Civilio', tt.nodes >= 16 && tt.lines > 10 && tt.eraIds === 'electricity,longnav,reformation' && tt.lockMsg === true && tt.grand === '최고급 주택' && tt.title.startsWith('Civilio') && tt.bridgeLock, JSON.stringify(tt));
  const sea = await p.evaluate(() => {
    const R = {}, rnd = Math.random;
    R.era = state.era; R.size = `${COLS}x${ROWS}`;
    R.gap = getEstateOrigin(16).c - (getEstateOrigin(9).c + FIELD_COLS);
    R.seaTile = isSeaTile(SEA0 + 2, 30) && !isRiverTile(SEA0 + 2, 30) && isRiverTile(riverLines().xs[0], 30);
    R.bridgeSea = bridgeBlockReason('pontoon', SEA0, 30) !== '';
    state.estates = 16; ensureCastles(); R.next = colonyNext(); R.noWar = !warEligible();
    state.tech.longnav = true;
    const o = getEstateOrigin(9); let port = false;
    for (let rr = o.r + 12; rr < o.r + 19 && !port; rr++) port = placeBuilding(o.c + FIELD_COLS - 2, rr, 'port', 0, true, true);
    R.port = port && !!hubPort(); R.inland = !footprintValid(o.c + 8, o.r + 15, 'port');
    Object.assign(state, { gold: 1e6, plank: 5000, cloth: 500, ore: 5000, powder: 500, bread: 5000, pop: 600, army: 0 });
    const hp = hubPort(); R.build = buildShip('liner', hp.c, hp.r); seaTick(100); R.liner = fleet().liner;
    R.elig = colonizeEligible();
    Math.random = () => 0.99; startColony(); R.sailing = state.voyages.length;
    seaTick(200); R.estates = state.estates; R.colonyPort = colonyPorts().length; seaTick(200); R.idle = idleShips('liner');
    const o16 = getEstateOrigin(16); depositGood('wheat', o16.c + 3, o16.r + 3); R.colonyDeposit = state.colonyStock.wheat === 1;
    state.colonyStock.wheat = 40; const w0 = state.wheat; seaTick(0.1); seaTick(100); seaTick(100); R.traded = Math.round(state.wheat - w0);
    R.bl = colonyBlockers().join('|'); Math.random = () => 0.01; startColony(); R.v2 = state.voyages.length; seaTick(30); R.fl = JSON.stringify([fleet(), state.wrecks.length, state.estates]); R.sunk = fleet().liner === 0 && state.wrecks.length === 1 && state.estates === 17;
    Math.random = rnd;
    openModal('overview'); R.card = document.getElementById('modal-overview').textContent.includes('신대륙 개척'); closeModal();
    { const m0 = getMaxPopCap(), s = findFreeSpot(0, 'townhouse'); placeBuilding(s.c, s.r, 'townhouse', 0, true, true); recalcPopCap(); const m1 = getMaxPopCap(); grid[s.r][s.c].lvl = 3; recalcPopCap(); R.townCap = [m1 - m0, getMaxPopCap() - m0].join(); }   // v3.10.2
    renderEraQuest(true); R.quest = document.getElementById('era-quest').textContent.includes('신대륙 개척');
    R.names = ESTATE_NAMES[16] + '/' + ESTATE_NAMES[24];
    try { for (const t of ['bridge_pontoon', 'bridge_stone']) drawBridgeGhost(t, 5, 5); R.ghost = true; } catch (e) { R.ghost = e.message; }   // v3.10.1 가교 미리보기 멈춤
    R.techs = ['chronometer', 'copper', 'watt', 'social_contract'].every(id => TECH_BY_ID[id] && TECH_BY_ID[id].minEra === 'enlightenment');
    R.renamed = [TECH_BY_ID.electricity.name, TECH_BY_ID.reformation.name, TECH_BY_ID.labor.name, TECH_BY_ID.conscription.name].join();
    const g = Array.from({ length: ROWS - SEA_EXTRA }, () => Array(COLS - SEA_EXTRA).fill(null)); g[90][90] = { type: 'farm', dir: 0 }; g[30][87] = { type: 'belt', dir: 0, bridge: 'pontoon' };
    const pl = { grid: g, items: [], state: {} }; migrateSeaGap(pl);
    R.migrate = pl.grid.length === ROWS && pl.grid[0].length === COLS && pl.grid[94][94] && pl.grid[94][94].type === 'farm' && !pl.grid[30][87];
    return R;
  });
  check('v3.10: 바다(5칸) · 항구 · 여객선 · 신대륙 개척 · 항로 교역 · 침몰 · 저장 이전 · 연구명', sea.size === '113x113' && sea.gap === 5 && sea.seaTile && sea.bridgeSea && sea.next && sea.noWar && sea.port && sea.inland
    && sea.build && sea.liner === 1 && sea.elig && sea.sailing === 1 && sea.estates === 17 && sea.colonyPort === 1 && sea.idle === 1 && sea.colonyDeposit && sea.traded >= 40 && sea.sunk && sea.card
    && sea.ghost === true && sea.townCap === '15,40' && sea.quest && sea.names === '신대륙 영지 1/신대륙 영지 9' && sea.techs && sea.renamed === '증기 기관 보급,종교 관용,길드 제도,봉건 징집' && sea.migrate, JSON.stringify(sea));
  const lg = await p.evaluate(async () => {   // v3.15 다국어
    const HAN = /[가-힣]/, txt = sel => (document.querySelector(sel) || {}).innerText || '';
    const r = { langs: Object.keys(I18N_DATA).filter(k => k !== 'keys').sort().join(',') };
    for (const l of ['en', 'de', 'ja']) {
      setLang(l, false); initBuildMenu(); openModal('settings'); await new Promise(f => setTimeout(f, 50));
      r[l] = !HAN.test((txt('#build-buttons') + txt('#modal-settings')).replace('한국어', '')) && document.documentElement.lang.startsWith(l) && !!document.querySelector('#modal-settings select.lang-pick');
      closeModal();
    }
    setLang('en', false); r.search = buildMatches('bakery', 'bakery') && buildMatches('dirt', 'belt');
    setLang('ko', false); initBuildMenu(); r.back = /시설 건설/.test(document.body.innerText) && !buildMatches('bakery', 'farm');
    return r;
  });
  check('v3.15: 다국어 — 7개 언어 · 영어/독일어/일본어 화면에 한글 없음 · 번역 이름 검색 · 한국어 복귀', lg.langs === 'de,en,fr,ja,ru,zh' && lg.en && lg.de && lg.ja && lg.search && lg.back, JSON.stringify(lg));
  check('페이지 오류 없음', errs.length === 0, errs.slice(0, 3).join(' | '));
  await ctx.close();
}

(async () => {
  for (const f of ['public/index.html', 'build/kingdom_single.html']) if (!fs.existsSync(path.join(ROOT, f))) { console.error(`${f} 없음 — 먼저 python3 build.py`); process.exit(1); }
  const srv = await serve(path.join(ROOT, 'public')), port = srv.address().port;
  const browser = await chromium.launch();
  try {
    await run(browser, '웹 빌드', `http://127.0.0.1:${port}/`, { viewport: { width: 1600, height: 900 } });
    await run(browser, '모바일 웹 빌드', `http://127.0.0.1:${port}/`, { ...devices['Pixel 7'] });
    await run(browser, '단일 파일(아티팩트)', 'file://' + path.join(ROOT, 'build/kingdom_single.html'), { viewport: { width: 1280, height: 800 } });
  } finally { await browser.close(); srv.close(); }
  console.log(failures.length ? `\n❌ 실패 ${failures.length}건: ${failures.join(', ')}` : '\n✅ 모든 스모크 테스트 통과');
  process.exit(failures.length ? 1 : 0);
})();
