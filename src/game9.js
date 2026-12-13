
// ══ 탑 뷰 건물 (v3.0) ══════════════════════════════════════
// 위에서 약간 앞쪽으로 기울여 내려다본 시점(3/4 탑다운). 정사각 칸 = TILE_P(48) 투영 픽셀.
// 사용자 그림(ART['top_<종류>'])이 있으면 그것을 쓰고, 없으면 아래 '밑그림'을 코드로 그린다.
// 사용자 그림 규칙: 검은 배경 · 정사각 바닥(시설 칸 수에 맞춤) · 바닥 아래 가장자리 = 시설 앞쪽 경계
const TOP_RES = 2;                       // 밑그림 캔버스 해상도 (투영 1px = 캔버스 2px)
const topCache = new Map();
// 칸 수 → 사용자 그림 키
function topArtKey(type) {
  if (type === 'lordCastle' && state.starFort) return ART.top_starFort ? 'top_starFort' : null;
  return ART['top_' + type] ? 'top_' + type : null;
}
function topRng(seed) { let s = seed * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }

// ── 그리기 도구 (g 는 투영 px 기준으로 scale 됨) ──
function tRect(g, x, y, w, h, fill, stroke) { g.fillStyle = fill; g.fillRect(x, y, w, h); if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); } }
function tLot(g, x, y, w, h, kind, seed = 1) {
  const R = topRng(seed);
  const base = { grass: '#5d7a2e', dirt: '#9a7a48', cobble: '#7d776a', mud: '#6b5236', stone: '#6f6a60', yard: '#7c8a3c' }[kind] || '#5d7a2e';
  tRect(g, x, y, w, h, base);
  for (let i = 0; i < w * h / 18; i++) {
    const px = x + R() * w, py = y + R() * h;
    if (kind === 'cobble' || kind === 'stone') { g.fillStyle = R() > 0.5 ? '#918a7b' : '#5f5a50'; g.fillRect(Math.round(px), Math.round(py), 4, 3); }
    else if (kind === 'dirt' || kind === 'mud') { g.fillStyle = R() > 0.5 ? 'rgba(60,40,20,.35)' : 'rgba(200,170,120,.25)'; g.fillRect(Math.round(px), Math.round(py), 3, 2); }
    else { g.fillStyle = R() > 0.5 ? 'rgba(30,60,10,.35)' : 'rgba(150,180,80,.3)'; g.fillRect(Math.round(px), Math.round(py), 1, 3); }
  }
  g.strokeStyle = 'rgba(20,14,6,.55)'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}
function tFence(g, x, y, w, h, gapBottom = true) {
  g.strokeStyle = '#5a3c1c'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(x + 2, y + 2); g.lineTo(x + w - 2, y + 2); g.lineTo(x + w - 2, y + h - 2);
  if (gapBottom) { g.lineTo(x + w * 0.6, y + h - 2); g.moveTo(x + w * 0.4, y + h - 2); } else g.lineTo(x + 2, y + h - 2);
  g.lineTo(x + 2, y + h - 2); g.lineTo(x + 2, y + 2); g.stroke();
  g.fillStyle = '#3e2810';
  for (let k = 0; k <= w; k += 8) { g.fillRect(x + k - 1, y, 3, 4); g.fillRect(x + k - 1, y + h - 4, 3, 4); }
  for (let k = 0; k <= h; k += 8) { g.fillRect(x, y + k - 1, 4, 3); g.fillRect(x + w - 4, y + k - 1, 4, 3); }
}
// 집: 바닥 사각형(x,y,w,d) 위에 앞벽(높이 wh)과 지붕(높이 rise). ridge 'x' = 용마루가 가로
const ROOFS = { terra: ['#b5553a', '#8e3f2a'], thatch: ['#c9a24e', '#9c7a34'], slate: ['#5e6470', '#454a54'], shingle: ['#7a5a3a', '#5a4028'], dark: ['#4a4038', '#332c26'], blue: ['#4f6a8a', '#3a4f69'] };
function tHouse(g, x, y, w, d, o = {}) {
  const wh = o.wh ?? Math.min(12, d * 0.35), rise = o.rise ?? 10, [rc, rd] = ROOFS[o.roof || 'terra'];
  const wall = o.wall || '#e4d6b4', fy = y + d - wh;
  // 그림자
  g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + 3, y + d - 2, w, 5);
  // 앞벽
  tRect(g, x, fy, w, wh, wall, '#2a1c10');
  if (o.timber !== false) { g.fillStyle = '#5a3a20'; for (let k = 6; k < w - 3; k += 10) g.fillRect(x + k, fy, 2, wh); g.fillRect(x, fy, w, 2); }
  if (o.stoneBase) { g.fillStyle = '#7d776a'; g.fillRect(x, fy + wh - 4, w, 4); }
  // 문·창
  const dw = Math.min(8, w * 0.22);
  tRect(g, x + w / 2 - dw / 2, fy + wh - Math.min(9, wh - 2), dw, Math.min(9, wh - 2), o.door || '#4a2e16', '#1e1208');
  if (w > 26) { tRect(g, x + 5, fy + 3, 5, 4, '#2a3440'); tRect(g, x + w - 10, fy + 3, 5, 4, '#2a3440'); }
  // 지붕 (위에서 본 면) — 앞벽 위부터 뒤쪽까지 + 앞으로 rise 만큼 솟음
  const ry = y - rise, rh = fy - ry;
  if ((o.ridge || 'x') === 'x') {
    tRect(g, x - 2, ry, w + 4, rh * 0.5, rc); tRect(g, x - 2, ry + rh * 0.5, w + 4, rh * 0.5 + 1, rd);
    g.fillStyle = 'rgba(0,0,0,.22)'; for (let k = 4; k < rh; k += 4) g.fillRect(x - 2, ry + k, w + 4, 1);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x - 2, ry + rh * 0.5 - 1, w + 4, 2);
  } else {
    tRect(g, x - 2, ry, (w + 4) / 2, rh + 1, rc); tRect(g, x + w / 2, ry, (w + 4) / 2, rh + 1, rd);
    g.fillStyle = 'rgba(0,0,0,.2)'; for (let k = 4; k < w; k += 4) g.fillRect(x - 2 + k, ry, 1, rh);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + w / 2 - 1, ry, 2, rh);
  }
  g.strokeStyle = '#1e140a'; g.lineWidth = 1; g.strokeRect(x - 1.5, ry + 0.5, w + 3, rh);
  return { roofY: ry, frontY: fy };
}
function tChimney(g, x, y, smoke) { tRect(g, x, y, 6, 8, '#8a8478', '#2a241e'); tRect(g, x + 1, y + 1, 4, 3, '#1a1612'); if (smoke) smoke.push([x + 3, y]); }
function tBarrel(g, x, y) { g.fillStyle = '#6a4424'; g.beginPath(); g.ellipse(x, y, 4, 4.5, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#2a1a0c'; g.stroke(); g.fillStyle = '#8a5c30'; g.fillRect(x - 3, y - 1, 6, 1); }
function tCrate(g, x, y, s = 7) { tRect(g, x, y, s, s, '#a07440', '#3a2610'); g.strokeStyle = '#5a3c1c'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s, y + s); g.stroke(); }
function tSack(g, x, y, col = '#d8c79a') { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, 4, 3.5, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#6a5a3a'; g.stroke(); }
function tLogs(g, x, y, n = 3) { for (let i = 0; i < n; i++) { tRect(g, x, y + i * 4, 18, 4, '#7a4e28', '#2a1a0c'); g.fillStyle = '#d6b07a'; g.beginPath(); g.arc(x + 18, y + i * 4 + 2, 2, 0, Math.PI * 2); g.fill(); } }
function tCrops(g, x, y, w, h, col, dot, seed) {
  tRect(g, x, y, w, h, '#6b4a2a');
  const R = topRng(seed);
  for (let yy = y + 3; yy < y + h - 2; yy += 5) for (let xx = x + 3; xx < x + w - 2; xx += 4) { g.fillStyle = col; g.fillRect(xx, yy - 2, 3, 4); if (dot && R() > 0.6) { g.fillStyle = dot; g.fillRect(xx + 1, yy - 2, 1, 1); } }
}
function tAnimal(g, x, y, col, s = 3) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x - s, y + s - 1, s * 2, 2); g.fillStyle = col; g.beginPath(); g.ellipse(x, y, s * 1.3, s, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#2a1a10'; g.fillRect(x + s, y - 1, 1, 1); }
function tTower(g, cx, cy, r, h) {
  g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(cx + 3, cy + 3, r, r * 0.8, 0, 0, Math.PI * 2); g.fill();
  tRect(g, cx - r, cy - h, r * 2, h, '#8d877a', '#2a241e');
  g.fillStyle = '#a8a294'; g.beginPath(); g.ellipse(cx, cy - h, r, r * 0.75, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#2a241e'; g.stroke();
  g.fillStyle = '#5f5a50'; for (let a = 0; a < 8; a++) { const t = a / 8 * Math.PI * 2; g.fillRect(cx + Math.cos(t) * r * 0.8 - 1.5, cy - h + Math.sin(t) * r * 0.6 - 1.5, 3, 3); }
}
function tWall(g, x, y, w, h) { tRect(g, x, y, w, h, '#8d877a', '#2a241e'); g.fillStyle = '#5f5a50'; if (w > h) for (let k = 2; k < w; k += 6) g.fillRect(x + k, y - 2, 3, 2); else for (let k = 2; k < h; k += 6) g.fillRect(x - 2, y + k, 2, 3); }

// 시설별 밑그림. W,H: 바닥 크기(투영 px). 반환 smoke: [x,y] (바닥 왼쪽 위 기준)
function topSketch(g, type, W, H, smoke, v = 0) {
  const T = TILE_P;
  switch (type) {
    case 'farm':
      tLot(g, 0, 0, W, H, 'grass', 3); tCrops(g, 4, 4, W / 2 - 8, H / 2 - 8, '#d9b44a', null, 1); tCrops(g, W / 2 + 4, 4, W / 2 - 8, H / 2 - 8, '#d9b44a', null, 2);
      tCrops(g, 4, H / 2 + 6, W / 2 - 8, H / 2 - 10, '#d9b44a', null, 3);
      tHouse(g, W / 2 + 6, H / 2 + 8, W / 2 - 12, H / 2 - 12, { roof: 'thatch' }); tFence(g, 0, 0, W, H); break;
    case 'potatofarm':
      tLot(g, 0, 0, W, H, 'grass', 4); tCrops(g, 4, 4, W / 2 - 8, H / 2 - 8, '#3f8a2e', '#f4f0d8', 4); tCrops(g, W / 2 + 4, 4, W / 2 - 8, H / 2 - 8, '#3f8a2e', '#f4f0d8', 5);
      tCrops(g, 4, H / 2 + 6, W / 2 - 8, H / 2 - 10, '#3f8a2e', '#f4f0d8', 6);
      tHouse(g, W / 2 + 6, H / 2 + 8, W / 2 - 12, H / 2 - 12, { roof: 'terra' }); tCrate(g, W / 2 - 4, H - 14); tFence(g, 0, 0, W, H); break;
    case 'bakery': {
      tLot(g, 0, 0, W, H, 'cobble', 5);
      const h = tHouse(g, 8, 14, W - 26, H - 24, { roof: 'terra', stoneBase: true }); tChimney(g, W - 34, h.roofY + 4, smoke);
      tRect(g, W - 16, H - 30, 12, 14, '#8a8478', '#2a241e'); tRect(g, W - 13, H - 22, 6, 5, '#e0702a');  // 화덕
      tSack(g, 10, H - 6); tSack(g, 18, H - 5); break; }
    case 'mine':
      tLot(g, 0, 0, W, H, 'stone', 6);
      g.fillStyle = '#5a554c'; g.beginPath(); g.moveTo(4, H * 0.55); g.lineTo(W * 0.3, 6); g.lineTo(W * 0.7, 4); g.lineTo(W - 4, H * 0.5); g.closePath(); g.fill();
      tRect(g, W / 2 - 10, H * 0.3, 20, 16, '#1a1612', '#3a2a14'); g.fillStyle = '#6a4a28'; g.fillRect(W / 2 - 12, H * 0.3 - 2, 24, 3); g.fillRect(W / 2 - 12, H * 0.3, 3, 16); g.fillRect(W / 2 + 9, H * 0.3, 3, 16);
      g.strokeStyle = '#3a3a3a'; g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2 - 3, H * 0.3 + 16); g.lineTo(W / 2 - 3, H - 4); g.moveTo(W / 2 + 3, H * 0.3 + 16); g.lineTo(W / 2 + 3, H - 4); g.stroke();
      tRect(g, W / 2 - 6, H - 18, 12, 8, '#4a3a2a', '#1a1208'); g.fillStyle = '#7d8ea0'; g.fillRect(W / 2 - 4, H - 20, 8, 3); break;
    case 'smithy': {
      tLot(g, 0, 0, W, H, 'cobble', 7);
      const h = tHouse(g, 10, 16, W * 0.6, H * 0.55, { roof: 'shingle', stoneBase: true });
      tRect(g, W * 0.7, H * 0.25, W * 0.22, H * 0.3, '#6f6a60', '#2a241e'); tRect(g, W * 0.74, H * 0.42, W * 0.14, 8, '#ff7a2a'); tChimney(g, W * 0.78, H * 0.22, smoke);
      tRect(g, W * 0.6, H * 0.78, 12, 6, '#3a3a40', '#111'); tBarrel(g, 16, H - 10); g.fillStyle = '#7d8ea0'; g.fillRect(30, H - 14, 10, 6); break; }
    case 'market': {
      tLot(g, 0, 0, W, H, 'cobble', 8);
      const cols = [['#c0392b', '#f4e3c0'], ['#2e6ba8', '#f4e3c0'], ['#2e8a4e', '#f4e3c0'], ['#c08a2b', '#f4e3c0']];
      for (let i = 0; i < 4; i++) {
        const sx = 8 + (i % 2) * (W / 2), sy = 10 + Math.floor(i / 2) * (H / 2), sw = W / 2 - 16, sh = H / 2 - 22;
        tRect(g, sx, sy + sh, sw, 8, '#8a6a40', '#2a1a0c');           // 진열대
        for (let k = 0; k < sw; k += 6) { g.fillStyle = cols[i][(k / 6) % 2]; g.fillRect(sx + k, sy, 6, sh); }   // 줄무늬 차양
        g.strokeStyle = '#2a1a0c'; g.strokeRect(sx + 0.5, sy + 0.5, sw, sh);
        tSack(g, sx + 6, sy + sh + 12); tBarrel(g, sx + sw - 6, sy + sh + 12);
      }
      break; }
    case 'house':
      tLot(g, 0, 0, W, H, 'grass', 9 + v);
      tHouse(g, 6, 12, W - 12, H - 16, { roof: ['thatch', 'terra', 'shingle'][v % 3], ridge: v % 2 ? 'y' : 'x' }); tChimney(g, W - 16, 6, smoke); break;
    case 'warehouse':
      tLot(g, 0, 0, W, H, 'dirt', 10);
      tHouse(g, 6, 14, W - 12, H - 30, { roof: 'shingle', wall: '#9a7448', timber: false });
      tCrate(g, 8, H - 12); tCrate(g, 17, H - 12); tBarrel(g, W - 10, H - 8); tSack(g, W - 22, H - 7); break;
    case 'coop':
      tLot(g, 0, 0, W, H, 'yard', 11); tHouse(g, 6, 8, W * 0.45, H * 0.42, { roof: 'thatch', wall: '#b08a50', timber: false });
      tFence(g, 0, 0, W, H); break;
    case 'pigsty':
      tLot(g, 0, 0, W, H, 'mud', 12); tHouse(g, W * 0.5, 6, W * 0.45, H * 0.38, { roof: 'shingle', wall: '#9a7448', timber: false });
      for (let i = 0; i < 5; i++) tAnimal(g, 14 + (i * 31 % (W - 28)), H * 0.55 + (i * 17 % 26), '#e8a8a0', 4);
      tFence(g, 0, 0, W, H); break;
    case 'stable':
      tLot(g, 0, 0, W, H, 'dirt', 13); tHouse(g, 5, 8, W - 10, H * 0.42, { roof: 'shingle', wall: '#8a6440' });
      tFence(g, 0, H * 0.55, W, H * 0.45); break;
    case 'lumber':
      tLot(g, 0, 0, W, H, 'dirt', 14); tHouse(g, 6, 8, W * 0.45, H * 0.42, { roof: 'thatch', wall: '#8a6440', timber: false }); tChimney(g, W * 0.38, 6, smoke);
      tLogs(g, W * 0.55, 12, 3); tLogs(g, 8, H * 0.66, 2);
      g.fillStyle = '#c8a26a'; g.beginPath(); g.arc(W * 0.7, H * 0.7, 6, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#5a3a1a'; g.stroke(); break;
    case 'sawmill': {
      tLot(g, 0, 0, W, H, 'dirt', 15);
      tHouse(g, W * 0.45, H * 0.35, W * 0.48, H * 0.4, { roof: 'shingle', wall: '#8a6440', timber: false });
      // 풍차: 둥근 몸체 + 날개 4개
      const cx = W * 0.25, cy = H * 0.42;
      tRect(g, cx - 12, cy - 6, 24, 26, '#d8ccb0', '#2a1c10'); g.fillStyle = '#c9a24e'; g.beginPath(); g.ellipse(cx, cy - 6, 14, 10, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#2a1c10'; g.stroke();
      tLogs(g, W * 0.5, H * 0.82, 2); for (let i = 0; i < 3; i++) tRect(g, W * 0.78, H * 0.8 + i * 4, 18, 3, '#e0b878', '#5a3c1c');
      break; }
    case 'powdermill': {
      tLot(g, 0, 0, W, H, 'cobble', 16);
      const h = tHouse(g, 6, 12, W * 0.62, H * 0.55, { roof: 'terra', stoneBase: true }); tChimney(g, W * 0.48, h.roofY + 2, smoke);
      g.fillStyle = '#6a4424'; g.beginPath(); g.arc(W * 0.82, H * 0.35, 11, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#2a1a0c'; g.lineWidth = 2; g.stroke();   // 물레방아
      g.fillStyle = '#3a3a3a'; g.beginPath(); g.ellipse(W * 0.78, H * 0.78, 8, 5, 0, 0, Math.PI * 2); g.fill();   // 숯가마
      tBarrel(g, 14, H - 10); tBarrel(g, 24, H - 8); tSack(g, W * 0.5, H - 8, '#e8e8e0'); break; }
    case 'printshop': {
      tLot(g, 0, 0, W, H, 'cobble', 17);
      const h = tHouse(g, 6, 12, W - 12, H * 0.62, { roof: 'slate', stoneBase: true, wall: '#e8dcc0' }); tChimney(g, W * 0.7, h.roofY + 2, smoke);
      for (let i = 0; i < 3; i++) tRect(g, 10 + i * 9, H - 12, 7, 7, '#f4f0e0', '#6a6050'); tBarrel(g, W - 12, H - 9); break; }
    case 'sheepfarm':
      tLot(g, 0, 0, W, H, 'grass', 18); tHouse(g, 6, 8, W * 0.42, H * 0.36, { roof: 'thatch', wall: '#b08a50', timber: false });
      tFence(g, 0, 0, W, H); break;
    case 'weaver': {
      tLot(g, 0, 0, W, H, 'grass', 19);
      tHouse(g, 6, 12, W - 12, H * 0.55, { roof: 'thatch' });
      for (let i = 0; i < 3; i++) tRect(g, 10 + i * 12, H - 14, 10, 8, ['#b84a3a', '#3a6aa8', '#c8a24a'][i], '#2a1a0c');   // 직물 두루마리
      tSack(g, W - 12, H - 9, '#f2efe6'); break; }
    case 'townhouse': {
      tLot(g, 0, 0, W, H, 'cobble', 23 + v);
      tHouse(g, 4, 12, W - 8, H - 15, { roof: 'slate', stoneBase: true, wall: '#e8d8b8' }); tChimney(g, W - 13, 5, smoke);
      g.fillStyle = '#b84a3a'; g.fillRect(9, H - 9, 3, 4); g.fillRect(W - 12, H - 9, 3, 4);   // 창 커튼
      break; }
    case 'lordCastle': {
      if (state.starFort && v === 1) {   // 별 모양 요새
        tLot(g, 0, 0, W, H, 'grass', 20);
        const cx = W / 2, cy = H / 2, R1 = W * 0.48, R2 = W * 0.3;
        g.fillStyle = '#7a6a48'; g.beginPath();
        for (let k = 0; k < 10; k++) { const t = k / 10 * Math.PI * 2 - Math.PI / 2, rr = k % 2 ? R2 : R1; g.lineTo(cx + Math.cos(t) * rr, cy + Math.sin(t) * rr); }
        g.closePath(); g.fill(); g.strokeStyle = '#2a241e'; g.lineWidth = 3; g.stroke(); g.strokeStyle = '#a8a294'; g.lineWidth = 1; g.stroke();
        tLot(g, cx - R2 * 0.75, cy - R2 * 0.75, R2 * 1.5, R2 * 1.5, 'cobble', 21);
        tHouse(g, cx - 22, cy - 16, 44, 28, { roof: 'slate', stoneBase: true, wall: '#cfc6b0' });
        tTower(g, cx + 16, cy - 4, 7, 26);
        g.fillStyle = '#2e4f9a'; g.fillRect(cx + 16, cy - 46, 10, 7); g.fillStyle = '#3a2a1a'; g.fillRect(cx + 15, cy - 46, 1, 18);
        break;
      }
      tLot(g, 0, 0, W, H, 'cobble', 22);
      tWall(g, 6, 8, W - 12, 7); tWall(g, 6, 8, 7, H - 16); tWall(g, W - 13, 8, 7, H - 16);
      tHouse(g, W * 0.25, H * 0.22, W * 0.5, H * 0.42, { roof: 'slate', stoneBase: true, wall: '#cfc6b0' });
      tWall(g, 6, H - 15, W * 0.38, 7); tWall(g, W * 0.62 - 6, H - 15, W * 0.38, 7);
      tRect(g, W * 0.44, H - 18, W * 0.12, 12, '#4a2e16', '#1a1208');   // 성문
      tTower(g, 10, 12, 8, 20); tTower(g, W - 10, 12, 8, 20); tTower(g, 10, H - 10, 8, 20); tTower(g, W - 10, H - 10, 8, 20);
      g.fillStyle = '#b8342a'; g.fillRect(W / 2 + 2, H * 0.22 - 32, 9, 6); g.fillStyle = '#3a2a1a'; g.fillRect(W / 2 + 1, H * 0.22 - 32, 1, 18);
      break; }
    default:
      tLot(g, 0, 0, W, H, 'dirt', 30); tHouse(g, 6, 10, W - 12, H - 16, { roof: 'shingle' });
  }
}
function topBuilding(type, variant = 0) {
  const key = type + ':' + variant + ':' + (type === 'lordCastle' ? +!!state.starFort : 0);
  if (topCache.has(key)) return topCache.get(key);
  const s = buildingFootprint(type), W = s.w * TILE_P, H = s.h * TILE_P;
  const EX = type === 'lordCastle' ? 50 : type === 'sawmill' ? 44 : 26;   // 바닥 위로 솟는 부분 여유
  const cv = mkCanvas(W * TOP_RES, (H + EX) * TOP_RES), g = cv.getContext('2d');
  g.scale(TOP_RES, TOP_RES); g.translate(0, EX);
  const smoke = [];
  topSketch(g, type, W, H, smoke, variant);
  const out = { cv, ax: W / 2, ay: H + EX, top: 0, smoke: smoke.map(([x, y]) => [x - W / 2, y - H]) };
  topCache.set(key, out);
  return out;
}
// 그리기: 바닥 아래쪽 가운데(p)에 맞춤. 반환: 맨 윗변 y
function drawTopBuilding(type, c, r, opts = {}) {
  const s = buildingFootprint(type), p = iso(c + s.w / 2, r + s.h);
  const active = !opts.ghost && !opts.dim, seed = c * 7 + r * 3;
  if (!opts.ghost) {   // 그림자: 해가 왼쪽 위에서 비춤 → 오른쪽·아래로 살짝
    const W = s.w * TILE_P, H = s.h * TILE_P, lx = p.x - W / 2, ly = p.y - H, d = 3 + s.w;
    ctx.fillStyle = 'rgba(10,14,4,.28)'; ctx.fillRect(lx + W, ly + d, d, H); ctx.fillRect(lx + d, ly + H, W - d, d * 0.8);
  }
  if (type === 'port' && !ART.top_port) return drawPortTop(c, r, opts);   // v3.10 항구 (그림 오기 전 코드 그림)
  let ak = topArtKey(type);
  { const bb = !opts.ghost && grid[r] && grid[r][c]; if (bb && bb.type === type && (bb.lvl || 0) >= 3 && remodelArt(type) && sprites[remodelArt(type)]) ak = remodelArt(type); }   // v3.8 계몽 시대 개축 그림
  if (type === 'lordCastle' && !state.starFort && !opts.ghost && siegeActive() && ART.top_castleSiege) ak = 'top_castleSiege';
  if (ak && sprites[ak]) {
    const a = ART[ak], img = sprites[ak], k = s.w * TILE_P / a.span, w = img.width * k, h = img.height * k, x0 = p.x - a.ax * k, y0 = p.y - a.ay * k;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    const flip = (type === 'house' && (c * 7 + r * 5) % 2 === 1) || (type === 'watermill' && watermillFlip(c, r));   // 주택은 좌우 반전으로 변화 · v3.11 물레방아는 강 쪽으로
    if (flip) { ctx.save(); ctx.translate(p.x, 0); ctx.scale(-1, 1); ctx.drawImage(img, -a.ax * k, y0, w, h); ctx.restore(); }
    else ctx.drawImage(img, x0, y0, w, h);
    ctx.imageSmoothingEnabled = false;
    if (!opts.ghost) drawTopFx(ak, x0, y0, w, h, active, seed, flip);
    return y0;
  }
  const variant = type === 'house' ? (c * 7 + r * 5) % 3 : type === 'lordCastle' && state.starFort ? 1 : 0;
  const tb = topBuilding(type, variant);
  ctx.imageSmoothingEnabled = camera.zoom * DPR < 1.6;
  ctx.drawImage(tb.cv, p.x - tb.ax, p.y - tb.ay, tb.cv.width / TOP_RES, tb.cv.height / TOP_RES);
  ctx.imageSmoothingEnabled = false;
  if (!opts.ghost) tb.smoke.forEach(([sx, sy], i) => drawSmokeAt(p.x + sx, p.y + sy, 0.7, c * 7 + r * 3 + i * 11));
  if (!opts.ghost) drawSketchAnim(type, p.x - s.w * TILE_P / 2, p.y - s.h * TILE_P, s.w * TILE_P, s.h * TILE_P, active, seed);
  if (type === 'lordCastle' && !opts.ghost && siegeActive() && (state.starFort || !ART.top_castleSiege)) [[-0.3, -0.75], [0.25, -0.6], [0.05, -0.35]].forEach(([fx, fy], i) => drawFlameAt(p.x + fx * s.w * TILE_P, p.y + fy * s.h * TILE_P, 12, i * 1.7 + c));
  return p.y - tb.ay;
}
function topIcon(type) {
  const ak = topArtKey(type); if (ak) return ART[ak].src;
  try { return topBuilding(type, type === 'house' ? 1 : 0).cv.toDataURL(); } catch (e) { return null; }
}

// ── 탑 뷰 애니메이션 ──
// 사용자 그림 위 효과 위치: 그림 크기 대비 비율 (u: 가로, v: 세로)
const TOP_FX = {
  top_bakery:  [{ k: 'smoke', u: 0.46, v: 0.08 }, { k: 'smoke', u: 0.76, v: 0.17, dark: true }, { k: 'glow', u: 0.76, v: 0.46, r: 0.07 }],
  top_smithy:  [{ k: 'smoke', u: 0.48, v: 0.1, dark: true }, { k: 'sparks', u: 0.85, v: 0.49 }],
  top_house:   [{ k: 'smoke', u: 0.64, v: 0.22 }],
  top_pigsty:  [{ k: 'smoke', u: 0.22, v: 0.06 }],
  top_farm:    [{ k: 'smoke', u: 0.54, v: 0.32 }],
  top_mine:    [{ k: 'cart', u: 0.53, v0: 0.5, v1: 0.95 }],
  top_lordCastle: [{ k: 'flag', u: 0.47, v: 0.02 }],
  top_warehouse: [{ k: 'smoke', u: 0.58, v: 0.09 }],
  top_coop:      [{ k: 'critters', kind: 'chicken', n: 3, box: [0.08, 0.62, 0.45, 0.9] }],
  top_stable:    [{ k: 'smoke', u: 0.42, v: 0.13 }, { k: 'swish', u: 0.66, v: 0.42 }],
  top_lumber:    [{ k: 'smoke', u: 0.39, v: 0.12 }, { k: 'chop', u: 0.77, v: 0.7 }],
  top_sheepfarm: [{ k: 'smoke', u: 0.46, v: 0.09 }, { k: 'critters', kind: 'lamb', n: 3, box: [0.3, 0.72, 0.62, 0.9] }],
  top_weaver:    [{ k: 'smoke', u: 0.44, v: 0.04 }, { k: 'wheel', u: 0.77, v: 0.73, r: 0.045 }, { k: 'shuttle', u: 0.66, v: 0.53, d: 0.05 }, { k: 'shuttle', u: 0.81, v: 0.53, d: 0.05 }],
  top_townhouse: [{ k: 'smoke', u: 0.72, v: 0.05 }, { k: 'smoke', u: 0.17, v: 0.09 }, { k: 'fountain', u: 0.73, v: 0.69 }],
  top_sawmill:   [{ k: 'rotor' }, { k: 'chop', u: 0.6, v: 0.7 }],
  top_powdermill: [{ k: 'smoke', u: 0.55, v: 0.08 }, { k: 'smoke', u: 0.84, v: 0.3, dark: true }, { k: 'glow', u: 0.84, v: 0.41, r: 0.05 }],
  top_drillground: [{ k: 'smoke', u: 0.55, v: 0.02 }, { k: 'volley', pts: [[0.44, 0.4], [0.53, 0.39], [0.58, 0.47], [0.4, 0.5]] }],
  top_foundry:     [{ k: 'smoke', u: 0.49, v: 0.03, dark: true }, { k: 'smoke', u: 0.17, v: 0.14 }, { k: 'glow', u: 0.5, v: 0.43, r: 0.05 }, { k: 'sparks', u: 0.6, v: 0.6 }],
  top_printshop: [{ k: 'smoke', u: 0.46, v: 0.05 }, { k: 'sheets', u: 0.76, v: 0.72, u2: 0.88, v2: 0.5 }],
  top_starFort: [{ k: 'flag', u: 0.63, v: 0.24, col: '#2e4f9a' }, { k: 'fire', u: 0.9, v: 0.33, small: true }, { k: 'smoke', u: 0.62, v: 0.18 },
    { k: 'cannon', n: 0, u: 0.3, v: 0.23 }, { k: 'cannon', n: 1, u: 0.75, v: 0.23 }, { k: 'cannon', n: 2, u: 0.83, v: 0.38 }, { k: 'cannon', n: 3, u: 0.26, v: 0.5 }, { k: 'cannon', n: 4, u: 0.25, v: 0.74 }, { k: 'cannon', n: 5, u: 0.73, v: 0.74 }],
  top_castleSiege: [{ k: 'fire', u: 0.2, v: 0.17 }, { k: 'fire', u: 0.81, v: 0.17 }, { k: 'fire', u: 0.2, v: 0.54 }, { k: 'fire', u: 0.86, v: 0.52, big: true },
    { k: 'smoke', u: 0.72, v: 0.1, dark: true }, { k: 'smoke', u: 0.33, v: 0.3, dark: true }, { k: 'flag', u: 0.47, v: 0.02 }]
};
function drawTopFx(key, x0, y0, w, h, active, seed, flip) {
  const fx = TOP_FX[key]; if (!fx) return;
  const t = performance.now() / 1000, sz = w / 140;
  fx.forEach((f, i) => {
    const x = x0 + (flip ? 1 - f.u : f.u) * w, y = y0 + (f.v ?? 0) * h;
    if (f.k === 'smoke') { if (active || f.dark) drawSmokeAt(x, y, sz * 0.9, seed + i * 11, !!f.dark); }
    else if (f.k === 'glow' && active) {
      const fl = 0.6 + 0.4 * Math.sin(t * 9 + seed) * Math.sin(t * 5.3 + i), rr = f.r * w;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, rr * 2);
      gr.addColorStop(0, `rgba(255,170,60,${0.55 * fl})`); gr.addColorStop(1, 'rgba(255,120,30,0)');
      ctx.fillStyle = gr; ctx.fillRect(x - rr * 2, y - rr * 2, rr * 4, rr * 4);
    } else if (f.k === 'sparks' && active) {
      const ph = (t * 1.4 + seed * 0.1) % 1;   // 망치질 한 번마다 불똥이 튐
      if (ph < 0.45) for (let j = 0; j < 7; j++) {
        const a = -Math.PI / 2 + (j - 3) * 0.38, d = ph * 30 * sz * (0.6 + (j % 3) * 0.25);
        ctx.globalAlpha = 1 - ph / 0.45; ctx.fillStyle = j % 2 ? '#ffd36a' : '#ff8a2a';
        ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d + ph * ph * 40 * sz, 1.6 * sz, 1.6 * sz);
      }
      ctx.globalAlpha = 1;
    } else if (f.k === 'cart' && active) {   // 광차가 갱도에서 나왔다 들어감
      const q = 0.5 - 0.5 * Math.cos(t * 0.8 + seed), cy = y0 + (f.v0 + (f.v1 - f.v0) * q) * h, cw = w * 0.07;
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x - cw / 2 + 1, cy + 2, cw, cw * 0.6);
      ctx.fillStyle = '#5a3c22'; ctx.fillRect(x - cw / 2, cy - cw * 0.6, cw, cw);
      ctx.fillStyle = '#2e2e34'; ctx.fillRect(x - cw / 2 + 1, cy - cw * 0.6, cw - 2, cw * 0.4);
      ctx.strokeStyle = '#1a1008'; ctx.lineWidth = 1; ctx.strokeRect(x - cw / 2, cy - cw * 0.6, cw, cw);
    } else if (f.k === 'chop' && active) {   // 도끼질마다 나뭇조각이 튐
      const ph = (t * 1.1 + seed * 0.07) % 1;
      if (ph < 0.4) for (let j = 0; j < 5; j++) {
        const a = -Math.PI / 2 + (j - 2) * 0.55, d = ph * 26 * sz;
        ctx.globalAlpha = 1 - ph / 0.4; ctx.fillStyle = j % 2 ? '#e2c08a' : '#b88a50';
        ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d + ph * ph * 50 * sz, 2.2 * sz, 1.4 * sz);
      }
      ctx.globalAlpha = 1;
    } else if (f.k === 'wheel') {   // 물레가 돎
      const R = f.r * w, rot = active ? t * 4 : 0;
      ctx.strokeStyle = '#5a3a1c'; ctx.lineWidth = Math.max(1, sz * 0.9);
      ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.stroke();
      for (let k = 0; k < 4; k++) { const a = rot + k * Math.PI / 4; ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * R, y - Math.sin(a) * R); ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); ctx.stroke(); }
    } else if (f.k === 'shuttle' && active) {   // 베틀 북이 좌우로 오감
      const q = Math.sin(t * 5 + seed + i), sw = 3 * sz;
      ctx.fillStyle = '#c8823a'; ctx.fillRect(x + q * f.d * w - sw / 2, y - sz, sw, sz * 1.6);
    } else if (f.k === 'fountain') {   // 분수 물줄기
      for (let j = 0; j < 8; j++) {
        const ph = (t * 1.3 + j / 8) % 1, a = j / 8 * Math.PI * 2, rr = ph * 8 * sz;
        ctx.globalAlpha = 0.85 * (1 - ph); ctx.fillStyle = j % 2 ? '#bfe6ff' : '#e8f6ff';
        ctx.fillRect(x + Math.cos(a) * rr, y - Math.sin(ph * Math.PI) * 9 * sz + Math.sin(a) * rr * 0.4, 1.4 * sz, 1.4 * sz);
      }
      ctx.globalAlpha = 1;
    } else if (f.k === 'swish') {   // 말 꼬리 흔들기 (작은 털 뭉치)
      const q = Math.sin(t * 3 + seed) * 0.6;
      ctx.strokeStyle = '#3a2414'; ctx.lineWidth = 1.5 * sz; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + q * 4 * sz, y + 4 * sz, x + q * 6 * sz, y + 7 * sz); ctx.stroke();
    } else if (f.k === 'critters') {   // 병아리·새끼 양이 돌아다님
      const [u0, v0, u1, v1] = f.box, sp = active ? (f.kind === 'chicken' ? 0.9 : 0.35) : 0.04;
      for (let j = 0; j < f.n; j++) {
        const ph = seed * 0.37 + j * 2.3;
        const cx = x0 + (u0 + (u1 - u0) * (0.5 + 0.45 * Math.sin(t * sp * 0.5 + ph))) * w, cy = y0 + (v0 + (v1 - v0) * (0.5 + 0.45 * Math.sin(t * sp * 0.37 + ph * 1.7))) * h;
        const face = Math.cos(t * sp * 0.5 + ph) >= 0 ? 1 : -1, peck = active && Math.sin(t * 4 + j) > 0.7 ? 1 : 0, s = f.kind === 'chicken' ? 2.2 * sz : 3.2 * sz;
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(cx - s, cy + s * 0.8, s * 2, s * 0.5);
        ctx.fillStyle = f.kind === 'chicken' ? (j % 2 ? '#f4f0e0' : '#b8642e') : '#f2eee2';
        ctx.beginPath(); ctx.ellipse(cx, cy, s * 1.2, s * 0.9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = f.kind === 'chicken' ? '#d83a2a' : '#5a4a3a'; ctx.fillRect(cx + face * s * 0.9, cy - s * 0.9 + peck * s * 0.8, s * 0.6, s * 0.6);
      }
    } else if (f.k === 'fire') drawFlameAt(x, y, (f.big ? 16 : f.small ? 4 : 9) * sz, seed + i * 1.7);
    else if (f.k === 'cannon' && siegeActive() && f.n < Math.min(state.cannon || 0, cannonSlots())) {   // 습격 때 포대에 올린 대포만 번갈아 불을 뿜음
      const ph = (t * 0.7 + i * 0.37) % 1;
      if (ph < 0.08) { ctx.fillStyle = `rgba(255,220,120,${1 - ph / 0.08})`; ctx.beginPath(); ctx.arc(x, y, 4 * sz, 0, Math.PI * 2); ctx.fill(); }
      if (ph < 0.6) { const q = ph / 0.6; ctx.globalAlpha = 0.7 * (1 - q); ctx.fillStyle = '#d8d4cc'; ctx.beginPath(); ctx.arc(x + q * 6 * sz, y - q * 8 * sz, (2 + q * 6) * sz, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
    }
    else if (f.k === 'sheets' && active) {   // 인쇄기에서 막 찍은 종이가 건조대로 날아감
      for (let j = 0; j < 2; j++) {
        const q = (t * 0.35 + j * 0.5 + seed * 0.13) % 1, tx = x + (f.u2 - f.u) * w * q, ty = y + (f.v2 - f.v) * h * q - Math.sin(q * Math.PI) * 10 * sz;
        ctx.globalAlpha = q < 0.85 ? 1 : (1 - q) / 0.15; ctx.save(); ctx.translate(tx, ty); ctx.rotate(Math.sin(t * 6 + j) * 0.5);
        ctx.fillStyle = '#f4efe0'; ctx.fillRect(-2.4 * sz, -1.6 * sz, 4.8 * sz, 3.2 * sz); ctx.fillStyle = '#5a5246'; ctx.fillRect(-1.6 * sz, -0.8 * sz, 3.2 * sz, 0.5 * sz); ctx.fillRect(-1.6 * sz, 0.2 * sz, 2.4 * sz, 0.5 * sz);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    else if (f.k === 'volley' && active) {   // 훈련병이 번갈아 일제 사격 — 총구 불꽃과 흰 연기
      f.pts.forEach(([pu, pv], j) => {
        const ph = (t * 0.5 + j * 0.25 + seed * 0.07) % 1, px = x0 + pu * w, py = y0 + pv * h;
        if (ph < 0.06) { ctx.fillStyle = `rgba(255,220,120,${1 - ph / 0.06})`; ctx.beginPath(); ctx.arc(px, py, 2.2 * sz, 0, Math.PI * 2); ctx.fill(); }
        if (ph < 0.5) { const q = ph / 0.5; ctx.globalAlpha = 0.6 * (1 - q); ctx.fillStyle = '#e4e0d8'; ctx.beginPath(); ctx.arc(px + q * 5 * sz, py - q * 6 * sz, (1.5 + q * 4) * sz, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
      });
    }
    else if (f.k === 'rotor') {   // 풍차 날개가 천천히 돎 (일꾼 없으면 바람에 살짝 흔들리기만)
      const ro = ART[key].rotor, im = sprites[key + '_rotor']; if (!ro || !im) return;
      const cx = x0 + ro.u * w, cy = y0 + ro.v * h, d = ro.size * w / ART[key].span;
      const ang = active ? t * 0.55 + seed : Math.sin(t * 0.7 + seed) * 0.06;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.drawImage(im, -d / 2, -d / 2, d, d); ctx.restore();
    }
    else if (f.k === 'flag') {   // 깃발이 바람에 펄럭임 (기존 깃발 위에 겹쳐 그림)
      const L = w * 0.075, hh = w * 0.03;
      ctx.fillStyle = f.col || '#9c2f24'; ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k <= 6; k++) ctx.lineTo(x + L * k / 6, y + Math.sin(t * 6 - k * 0.9 + seed) * hh * 0.25 * k / 6);
      for (let k = 6; k >= 0; k--) ctx.lineTo(x + L * k / 6, y + hh + Math.sin(t * 6 - k * 0.9 + seed) * hh * 0.25 * k / 6);
      ctx.closePath(); ctx.fill(); ctx.fillStyle = '#e0b040'; ctx.fillRect(x + L * 0.3, y + hh * 0.3, L * 0.2, hh * 0.4);
    }
  });
}
// 밑그림 시설: 풍차 날개 · 가축이 돌아다님
const SKETCH_ANIMALS = {
  coop: { n: 7, cols: ['#f4f0e0', '#f4f0e0', '#c86a3a'], s: 2.3, box: [0.25, 0.55, 0.92, 0.92], speed: 0.9 },
  sheepfarm: { n: 6, cols: ['#f2efe6'], s: 4.2, box: [0.1, 0.5, 0.92, 0.92], speed: 0.35 },
  stable: { n: 3, cols: ['#7a4a28', '#4a3020', '#a8744a'], s: 5, box: [0.12, 0.65, 0.9, 0.9], speed: 0.4 }
};
function drawSketchAnim(type, lx, ly, W, H, active, seed) {
  const t = performance.now() / 1000;
  if (type === 'sawmill') {
    const cx = lx + W * 0.25, cy = ly + H * 0.42 - 4, rot = 0.5 + (active ? t * 1.6 : 0);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
    for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 2); ctx.fillStyle = '#6a4424'; ctx.fillRect(-2, -40, 4, 36); ctx.fillStyle = '#efe6cf'; ctx.fillRect(2, -38, 8, 30); ctx.strokeStyle = '#6a4424'; ctx.lineWidth = 1; ctx.strokeRect(2.5, -37.5, 7, 29); }
    ctx.fillStyle = '#3a2a1a'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    return;
  }
  const A = SKETCH_ANIMALS[type]; if (!A) return;
  const [u0, v0, u1, v1] = A.box;
  for (let i = 0; i < A.n; i++) {
    const ph = seed * 0.37 + i * 2.1, sp = active ? A.speed : 0.05;
    const u = u0 + (u1 - u0) * (0.5 + 0.45 * Math.sin(t * sp * 0.5 + ph)), v = v0 + (v1 - v0) * (0.5 + 0.45 * Math.sin(t * sp * 0.37 + ph * 1.7));
    const x = lx + u * W, y = ly + v * H, s = A.s, face = Math.cos(t * sp * 0.5 + ph) >= 0 ? 1 : -1;
    const bob = active ? Math.abs(Math.sin(t * 6 + i)) * 0.8 : 0;
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x - s, y + s - 1, s * 2, 2);
    ctx.fillStyle = A.cols[i % A.cols.length]; ctx.beginPath(); ctx.ellipse(x, y - bob, s * 1.3, s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a1a10'; ctx.fillRect(x + face * s, y - 1 - bob, 1, 1);
  }
}
