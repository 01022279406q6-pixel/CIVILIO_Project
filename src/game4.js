
// ── 그리기 (아이소메트릭 픽셀 아트) ─────────────────────
let showOverlay = false;
function toggleOverlay() { showOverlay = !showOverlay; document.getElementById('btn-overlay').style.borderColor = showOverlay ? '#ffd98a' : ''; toast(showOverlay ? '🛤️ 물류 경로 표시 ON' : '물류 경로 표시 OFF'); }

// 결정적 난수 (타일마다 같은 무늬)
function hash2(a, b, s = 0) { let h = (a * 374761393 + b * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round((n >> 16) * f)), g = Math.min(255, Math.round(((n >> 8) & 255) * f)), b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}
const OUTLINE = '#22170e';
function poly(g, pts, fill, stroke, lw = 1) {
  g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(); }
}
function seg(g, a, b, color, lw = 1) { g.strokeStyle = color; g.lineWidth = lw; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function quadMap(A, B, C, D) { return (s, t) => lerp2(lerp2(A, B, s), lerp2(D, C, s), t); } // A-B 아래변, D-C 윗변
const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// ── 벽·지붕 재질 (아트 픽셀 공간: 타일 반폭 16, 반높이 8) ──
const MAT = {
  stone:   '#8a867b', plaster: '#cfb58a', plank: '#7b5533', timber: '#5a3a20', darkstone: '#6d6a62',
  thatch:  '#c9a24c', terra: '#a6532e', shingle: '#6b4b31', slate: '#5d6470'
};
function wallFace(g, A, B, C, D, mat, f, seed) {
  const M = quadMap(A, B, C, D), L = dist2(A, B), Hh = dist2(A, D);
  poly(g, [A, B, C, D], shade(MAT[mat === 'timbered' ? 'plaster' : mat], f));
  if (mat === 'stone' || mat === 'darkstone') {
    const rows = Math.max(1, Math.round(Hh / 3));
    for (let i = 1; i < rows; i++) seg(g, M(0, i / rows), M(1, i / rows), shade('#4a463f', f), 0.8);
    for (let i = 0; i < rows; i++) {
      const n = Math.max(2, Math.round(L / 5));
      for (let k = 0; k < n; k++) {
        const s = (k + (i % 2 ? 0.5 : 0)) / n;
        if (s <= 0.02 || s >= 0.98) continue;
        seg(g, M(s, i / rows), M(s, (i + 1) / rows), shade('#4a463f', f), 0.8);
        if (hash2(i, k, seed) > 0.72) { const p = M(s + 0.5 / n, (i + 0.5) / rows); g.fillStyle = shade('#a7a297', f); g.fillRect(p[0] - 1, p[1] - 0.5, 2, 1); }
      }
    }
  } else if (mat === 'plank') {
    const n = Math.max(3, Math.round(L / 3));
    for (let k = 1; k < n; k++) seg(g, M(k / n, 0), M(k / n, 1), shade('#4e3420', f), 0.8);
    seg(g, M(0, 0.55), M(1, 0.55), shade('#3f2a18', f), 1.4);
  } else if (mat === 'timbered') {
    const tc = shade(MAT.timber, f);
    seg(g, M(0, 0.04), M(1, 0.04), tc, 1.6); seg(g, M(0, 0.97), M(1, 0.97), tc, 1.6);
    seg(g, M(0.02, 0), M(0.02, 1), tc, 1.6); seg(g, M(0.98, 0), M(0.98, 1), tc, 1.6);
    const n = Math.max(2, Math.round(L / 9));
    for (let k = 1; k < n; k++) seg(g, M(k / n, 0), M(k / n, 1), tc, 1.4);
    for (let k = 0; k < n; k++) if ((k + seed) % 2 === 0) seg(g, M(k / n, 0.05), M((k + 1) / n, 0.95), tc, 1.2);
  }
  poly(g, [A, B, C, D], null, OUTLINE, 1);
}
function opening(g, M, s0, t0, s1, t1, kind, f) {
  const q = [M(s0, t0), M(s1, t0), M(s1, t1), M(s0, t1)];
  if (kind === 'door') {
    poly(g, q, shade('#5a3a22', f), OUTLINE, 1);
    const Q = quadMap(...q);
    for (let k = 1; k < 3; k++) seg(g, Q(k / 3, 0), Q(k / 3, 1), shade('#3a2414', f), 0.8);
    g.fillStyle = '#d6c08a'; const p = Q(0.78, 0.45); g.fillRect(p[0] - 0.5, p[1] - 0.5, 1, 1);
  } else if (kind === 'barn') {
    poly(g, q, shade('#5e3e22', f), OUTLINE, 1);
    const Q = quadMap(...q);
    seg(g, Q(0.5, 0), Q(0.5, 1), shade('#3a2414', f), 1);
    seg(g, Q(0, 0), Q(0.5, 1), shade('#c9a66b', f * 0.8), 1); seg(g, Q(0.5, 0), Q(0, 1), shade('#c9a66b', f * 0.8), 1);
    seg(g, Q(0.5, 0), Q(1, 1), shade('#c9a66b', f * 0.8), 1); seg(g, Q(1, 0), Q(0.5, 1), shade('#c9a66b', f * 0.8), 1);
  } else if (kind === 'gate') {
    poly(g, q, '#1a130d', OUTLINE, 1);
    const Q = quadMap(...q);
    for (let k = 1; k < 4; k++) seg(g, Q(k / 4, 0), Q(k / 4, 1), '#5c5a55', 0.8);
    for (let k = 1; k < 4; k++) seg(g, Q(0, k / 4), Q(1, k / 4), '#5c5a55', 0.8);
  } else if (kind === 'glow') {
    poly(g, q, '#2a1408', OUTLINE, 1);
    const Q = quadMap(...q);
    poly(g, [Q(0.15, 0.05), Q(0.85, 0.05), Q(0.75, 0.6), Q(0.25, 0.6)], '#e8762a');
    poly(g, [Q(0.3, 0.05), Q(0.7, 0.05), Q(0.6, 0.35), Q(0.4, 0.35)], '#ffd15a');
  } else {
    poly(g, q, '#2a2119', shade(MAT.timber, f), 1.2);
    const Q = quadMap(...q);
    seg(g, Q(0.5, 0), Q(0.5, 1), shade(MAT.timber, f), 0.8);
    g.fillStyle = 'rgba(255,214,140,.35)'; const p = Q(0.25, 0.7); g.fillRect(p[0] - 0.5, p[1] - 0.5, 1, 1);
  }
}
function roofPlane(g, eL, eR, rR, rL, mat, f) {
  const M = quadMap(eL, eR, rR, rL), Hh = dist2(eL, rL), L = dist2(eL, eR);
  poly(g, [eL, eR, rR, rL], shade(MAT[mat], f));
  const rows = Math.max(2, Math.round(Hh / (mat === 'thatch' ? 2.6 : 3)));
  for (let i = 1; i < rows; i++) {
    const t = i / rows;
    seg(g, M(0, t), M(1, t), shade(MAT[mat], f * 0.7), 0.9);
    if (mat === 'thatch') seg(g, M(0, t + 0.35 / rows), M(1, t + 0.35 / rows), shade(MAT[mat], f * 1.18), 0.6);
    if (mat === 'terra' || mat === 'shingle' || mat === 'slate') {
      const n = Math.max(3, Math.round(L / 3.4));
      for (let k = 0; k < n; k++) { const s = (k + (i % 2 ? 0.5 : 0)) / n; if (s > 0.02 && s < 0.98) seg(g, M(s, t - 1 / rows), M(s, t), shade(MAT[mat], f * 0.72), 0.7); }
    }
  }
  if (mat === 'thatch') { // 들쭉날쭉한 처마
    const n = Math.max(4, Math.round(L / 2.5));
    for (let k = 0; k < n; k++) { const a = M(k / n, 0), b = M((k + 1) / n, 0), m = M((k + 0.5) / n, -0.06); poly(g, [a, b, m], shade(MAT.thatch, f * 0.75)); }
  }
  poly(g, [eL, eR, rR, rL], null, OUTLINE, 1);
}

// 상자(벽체) + 박공 지붕
function house3d(g, P, o) {
  const { u0, v0, u1, v1, zt, rise, roof, wall, ridge = 'u', over = 0.1, seed = 0 } = o;
  const z0 = o.z0 || 0;
  // 그림자
  poly(g, [P(u0 + 0.05, v1, 0), P(u1 + 0.25, v1 + 0.25, 0), P(u1 + 0.25, v0 + 0.1, 0), P(u1, v0, 0)], 'rgba(0,0,0,.22)');
  const lowerMat = o.base || null, baseH = o.baseH || 0;
  const faces = (mat, za, zb) => {
    wallFace(g, P(u0, v1, za), P(u1, v1, za), P(u1, v1, zb), P(u0, v1, zb), mat, 1.0, seed);
    wallFace(g, P(u1, v1, za), P(u1, v0, za), P(u1, v0, zb), P(u1, v1, zb), mat, 0.74, seed + 1);
  };
  if (lowerMat) { faces(lowerMat, z0, baseH); faces(wall, baseH, zt); } else faces(wall, z0, zt);
  const L = quadMap(P(u0, v1, 0), P(u1, v1, 0), P(u1, v1, zt), P(u0, v1, zt));
  const R = quadMap(P(u1, v1, 0), P(u1, v0, 0), P(u1, v0, zt), P(u1, v1, zt));
  (o.left || []).forEach(d => opening(g, L, d[1], d[2] / zt, d[3], d[4] / zt, d[0], 1.0));
  (o.right || []).forEach(d => opening(g, R, d[1], d[2] / zt, d[3], d[4] / zt, d[0], 0.74));
  if (!roof) { poly(g, [P(u0, v0, zt), P(u1, v0, zt), P(u1, v1, zt), P(u0, v1, zt)], shade(MAT[wall] || MAT.stone, 1.12), OUTLINE); return; }
  const ov = over;
  if (roof === 'pyramid') {
    const ap = P((u0 + u1) / 2, (v0 + v1) / 2, zt + rise);
    const a = P(u0 - ov, v0 - ov, zt), b = P(u1 + ov, v0 - ov, zt), c = P(u1 + ov, v1 + ov, zt), d = P(u0 - ov, v1 + ov, zt);
    roofPlane(g, a, b, ap, ap, o.roofMat, 0.6); roofPlane(g, d, a, ap, ap, o.roofMat, 0.7);
    roofPlane(g, d, c, ap, ap, o.roofMat, 1.0); roofPlane(g, c, b, ap, ap, o.roofMat, 0.75);
    return;
  }
  if (ridge === 'u') {
    const vm = (v0 + v1) / 2;
    roofPlane(g, P(u1 + ov, v0 - ov, zt), P(u0 - ov, v0 - ov, zt), P(u0 - ov, vm, zt + rise), P(u1 + ov, vm, zt + rise), roof, 0.6);
    wallFace(g, P(u1, v1, zt), P(u1, v0, zt), P(u1, vm, zt + rise), P(u1, vm, zt + rise), wall === 'stone' ? 'stone' : (wall === 'plank' ? 'plank' : 'plaster'), 0.74, seed);
    roofPlane(g, P(u0 - ov, v1 + ov, zt), P(u1 + ov, v1 + ov, zt), P(u1 + ov, vm, zt + rise), P(u0 - ov, vm, zt + rise), roof, 1.0);
  } else {
    const um = (u0 + u1) / 2;
    roofPlane(g, P(u0 - ov, v1 + ov, zt), P(u0 - ov, v0 - ov, zt), P(um, v0 - ov, zt + rise), P(um, v1 + ov, zt + rise), roof, 0.62);
    wallFace(g, P(u0, v1, zt), P(u1, v1, zt), P(um, v1, zt + rise), P(um, v1, zt + rise), wall === 'stone' ? 'stone' : (wall === 'plank' ? 'plank' : 'plaster'), 1.0, seed);
    roofPlane(g, P(u1 + ov, v1 + ov, zt), P(u1 + ov, v0 - ov, zt), P(um, v0 - ov, zt + rise), P(um, v1 + ov, zt + rise), roof, 0.8);
  }
}
function chimney(g, P, u, v, zb, zt, smoke) {
  const s = 0.13;
  wallFace(g, P(u - s, v + s, zb), P(u + s, v + s, zb), P(u + s, v + s, zt), P(u - s, v + s, zt), 'stone', 0.95, 3);
  wallFace(g, P(u + s, v + s, zb), P(u + s, v - s, zb), P(u + s, v - s, zt), P(u + s, v + s, zt), 'stone', 0.7, 4);
  poly(g, [P(u - s, v - s, zt), P(u + s, v - s, zt), P(u + s, v + s, zt), P(u - s, v + s, zt)], '#2b2520', OUTLINE);
  if (smoke) smoke.push(P(u, v, zt + 1));
}
function merlons(g, P, ua, va, ub, vb, z, n, mat = 'stone') {
  for (let k = 0; k < n; k++) {
    if (k % 2) continue;
    const t0 = k / n, t1 = (k + 1) / n;
    const u0 = ua + (ub - ua) * t0, u1 = ua + (ub - ua) * t1, v0 = va + (vb - va) * t0, v1 = va + (vb - va) * t1;
    const pu0 = Math.min(u0, u1), pu1 = Math.max(u0, u1) + (ua === ub ? 0.14 : 0), pv0 = Math.min(v0, v1), pv1 = Math.max(v0, v1) + (va === vb ? 0.14 : 0);
    house3d(g, P, { u0: pu0, v0: pv0, u1: pu1, v1: pv1, zt: z + 3, z0: z, wall: mat, roof: null });
  }
}
function cobbleLot(g, P, u0, v0, u1, v1, seed, base = '#7c7668') {
  poly(g, [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], '#5e584c');
  for (let i = 0; i < (u1 - u0) * (v1 - v0) * 26; i++) {
    const u = u0 + 0.05 + hash2(i, 1, seed) * (u1 - u0 - 0.1), v = v0 + 0.05 + hash2(i, 2, seed) * (v1 - v0 - 0.1);
    const p = P(u, v); const w = 3 + Math.floor(hash2(i, 3, seed) * 2);
    g.fillStyle = shade(base, 0.85 + hash2(i, 4, seed) * 0.3); g.fillRect(Math.round(p[0] - w / 2), Math.round(p[1] - 1), w, 2);
    g.fillStyle = '#3e3a32'; g.fillRect(Math.round(p[0] - w / 2), Math.round(p[1] + 1), w, 1);
  }
}
function dirtLot(g, P, u0, v0, u1, v1, seed) {
  poly(g, [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], '#8a6a34');
  for (let i = 0; i < (u1 - u0) * (v1 - v0) * 14; i++) {
    const p = P(u0 + hash2(i, 5, seed) * (u1 - u0), v0 + hash2(i, 6, seed) * (v1 - v0));
    g.fillStyle = hash2(i, 7, seed) > 0.5 ? '#6f5428' : '#a07e40'; g.fillRect(Math.round(p[0]), Math.round(p[1]), 2, 1);
  }
}

// ── 절차적 건물 캔버스 (사용자 이미지가 없는 건물) ──
// 반환: { cv, ax, ay, smoke: [[x,y]...], props: [{key,u,v,h}] }  ax,ay: 앞 꼭짓점(아트 픽셀)
const procCache = new Map();
const PROC_RES = 2;   // 아트 1px = 캔버스 2px (= 투영 1px) → 사용자 이미지와 밀도 맞춤
function procBuilding(type, variant = 0) {
  const key = type + ':' + variant;
  if (procCache.has(key)) return procCache.get(key);
  const s = buildingFootprint(type), W = (s.w + s.h) * 16, top = type === 'lordCastle' ? 92 : type === 'smithy' ? 70 : 52;
  const cv = mkCanvas((W + 8) * PROC_RES, ((s.w + s.h) * 8 + top + 6) * PROC_RES), g = cv.getContext('2d');
  g.scale(PROC_RES, PROC_RES);
  const ox = 4 + s.h * 16, oy = top;
  const P = (u, v, z = 0) => [ox + (u - v) * 16, oy + (u + v) * 8 - z];
  const smoke = [], props = [];
  if (type === 'house') {
    const roofs = ['thatch', 'terra', 'shingle'];
    house3d(g, P, { u0: 0.14, v0: 0.18, u1: 0.86, v1: 0.84, zt: 15, base: 'stone', baseH: 6, wall: 'timbered', roof: roofs[variant % 3], rise: 11, ridge: variant % 2 ? 'v' : 'u', seed: variant,
      left: [['door', 0.38, 0, 0.6, 9.5]], right: [['win', 0.35, 8, 0.62, 12.5]] });
    chimney(g, P, 0.62, 0.34, 16, 30, smoke);
  } else if (type === 'warehouse') {
    dirtLot(g, P, 0.05, 0.05, 1.95, 1.95, 11);
    house3d(g, P, { u0: 0.12, v0: 0.15, u1: 1.88, v1: 1.45, zt: 17, base: 'stone', baseH: 4, wall: 'plank', roof: 'terra', rise: 13, ridge: 'u', seed: 5,
      left: [['barn', 0.36, 0, 0.64, 13]], right: [['win', 0.4, 8, 0.6, 12]] });
    props.push({ key: 'p_barrel', u: 1.75, v: 1.8, h: 11 }, { key: 'p_sack', u: 0.35, v: 1.82, h: 10 }, { key: 'p_barrel2', u: 1.95, v: 1.55, h: 10 }, { key: 'p_sack', u: 0.6, v: 1.9, h: 9 });
  } else if (type === 'smithy') {
    cobbleLot(g, P, 0.05, 0.05, 2.95, 2.95, 21);
    house3d(g, P, { u0: 0.2, v0: 0.2, u1: 1.85, v1: 2.05, zt: 19, base: 'stone', baseH: 9, wall: 'timbered', roof: 'shingle', rise: 15, ridge: 'v', seed: 2,
      left: [['door', 0.15, 0, 0.38, 11], ['win', 0.58, 11, 0.82, 16]], right: [['win', 0.2, 12, 0.4, 16.5], ['win', 0.62, 12, 0.82, 16.5]] });
    // 화덕 + 큰 굴뚝
    house3d(g, P, { u0: 2.05, v0: 0.45, u1: 2.75, v1: 1.35, zt: 11, wall: 'stone', roof: null, seed: 7, left: [['glow', 0.22, 1, 0.78, 8]] });
    chimney(g, P, 2.4, 0.75, 11, 40, smoke);
    props.push({ key: 'p_anvil', u: 2.35, v: 2.0, h: 9 }, { key: 'p_ore', u: 0.55, v: 2.55, h: 9 }, { key: 'p_logs', u: 2.55, v: 2.75, h: 8 }, { key: 'p_barrel', u: 1.4, v: 2.6, h: 10 });
  } else if (type === 'printshop') {   // 인쇄소: 2층 목조 공방 + 종이 꾸러미·잉크 통
    cobbleLot(g, P, 0.05, 0.05, 1.95, 1.95, 13);
    house3d(g, P, { u0: 0.18, v0: 0.2, u1: 1.8, v1: 1.5, zt: 22, base: 'stone', baseH: 6, wall: 'timbered', roof: 'shingle', rise: 14, ridge: 'u', seed: 11,
      left: [['door', 0.4, 0, 0.62, 10], ['win', 0.1, 12, 0.3, 17], ['win', 0.72, 12, 0.92, 17]], right: [['win', 0.25, 11, 0.45, 16], ['win', 0.6, 11, 0.8, 16]] });
    chimney(g, P, 1.5, 0.45, 22, 34, smoke);
    props.push({ key: 'p_sack', u: 0.35, v: 1.85, h: 9 }, { key: 'p_barrel', u: 1.7, v: 1.8, h: 10 }, { key: 'p_barrel2', u: 1.9, v: 1.55, h: 9 });
  } else if (type === 'lordCastle') {
    cobbleLot(g, P, 0, 0, 4, 4, 31, '#8a8476');
    const T = 0.85, H = 16;
    // 뒤쪽 성벽 → 본성 → 앞쪽 성벽 순
    house3d(g, P, { u0: T / 2, v0: 0.05, u1: 4 - T / 2, v1: 0.35, zt: H, wall: 'stone', roof: null, seed: 1 });
    house3d(g, P, { u0: 0.05, v0: T / 2, u1: 0.35, v1: 4 - T / 2, zt: H, wall: 'stone', roof: null, seed: 2 });
    merlons(g, P, T / 2, 0.05, 4 - T / 2, 0.05, H, 11); merlons(g, P, 0.05, T / 2, 0.05, 4 - T / 2, H, 11);
    const tower = (u, v) => {
      house3d(g, P, { u0: u, v0: v, u1: u + T, v1: v + T, zt: 26, wall: 'stone', roof: 'pyramid', roofMat: 'terra', rise: 14, over: 0.08, seed: Math.round(u * 3 + v),
        left: [['win', 0.4, 15, 0.6, 20]], right: [['win', 0.4, 15, 0.6, 20]] });
    };
    tower(0, 0);
    // 본성(킵)
    house3d(g, P, { u0: 1.15, v0: 1.0, u1: 2.85, v1: 2.75, zt: 36, base: 'darkstone', baseH: 12, wall: 'stone', roof: 'pyramid', roofMat: 'terra', rise: 22, over: 0.12, seed: 9,
      left: [['door', 0.4, 0, 0.6, 11], ['win', 0.18, 20, 0.32, 27], ['win', 0.68, 20, 0.82, 27]], right: [['win', 0.2, 20, 0.34, 27], ['win', 0.66, 20, 0.8, 27]] });
    const flag = P(2, 1.875, 36 + 22);
    seg(g, flag, [flag[0], flag[1] - 14], '#3a2a1a', 1.2);
    poly(g, [[flag[0], flag[1] - 14], [flag[0] + 10, flag[1] - 11], [flag[0], flag[1] - 8]], '#b8322c', OUTLINE, 0.8);
    chimney(g, P, 1.45, 1.3, 30, 48, smoke);
    tower(4 - T, 0); tower(0, 4 - T);
    house3d(g, P, { u0: T / 2, v0: 3.65, u1: 4 - T / 2, v1: 3.95, zt: H, wall: 'stone', roof: null, seed: 3, left: [['gate', 0.38, 0, 0.62, 12]] });
    house3d(g, P, { u0: 3.65, v0: T / 2, u1: 3.95, v1: 4 - T / 2, zt: H, wall: 'stone', roof: null, seed: 4 });
    merlons(g, P, T / 2, 3.95 - 0.14, 4 - T / 2, 3.95 - 0.14, H, 11); merlons(g, P, 3.95 - 0.14, T / 2, 3.95 - 0.14, 4 - T / 2, H, 11);
    tower(4 - T, 4 - T);
  }
  const fp = P(s.w, s.h);
  let topRow = 0;
  { const d = g.getImageData(0, 0, cv.width, cv.height).data; outer: for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 40) { topRow = y / PROC_RES; break outer; } }
  const out = { cv, ax: fp[0], ay: fp[1], top: topRow, smoke: smoke.map(p => [p[0] - fp[0], p[1] - fp[1]]), props };
  procCache.set(key, out);
  return out;
}

// ── 나무 (잠긴 영지 숲) ──
const treeCache = [];
function treeSprite(i) {
  if (treeCache[i]) return treeCache[i];
  const cv = mkCanvas(26, 42), g = cv.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(13, 38, 9, 3.5, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#4a3220'; g.fillRect(11, 28, 4, 10); g.fillStyle = '#2e1f12'; g.fillRect(14, 28, 1, 10);
  if (i % 3 === 2) { // 활엽수
    const blobs = [[13, 18, 10], [7, 22, 6], [19, 22, 6], [13, 10, 7]];
    blobs.forEach(([x, y, r]) => { g.fillStyle = '#1d2f14'; g.beginPath(); g.arc(x, y, r + 1, 0, Math.PI * 2); g.fill(); });
    blobs.forEach(([x, y, r]) => { g.fillStyle = '#35532a'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); });
    blobs.forEach(([x, y, r]) => { g.fillStyle = '#4b7036'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.55, 0, Math.PI * 2); g.fill(); });
  } else { // 침엽수
    const layers = i % 3 ? [[30, 12], [23, 10], [16, 8], [9, 5]] : [[31, 11], [25, 9], [19, 7], [13, 5]];
    layers.forEach(([y, r]) => {
      poly(g, [[13, y - r * 1.25], [13 - r - 1, y + 1], [13 + r + 1, y + 1]], '#16240f');
      poly(g, [[13, y - r * 1.2], [13 - r, y], [13 + r, y]], '#2c4721');
      poly(g, [[13, y - r * 1.2], [13 - r, y], [13 - r * 0.2, y]], '#3d6129');
    });
  }
  return (treeCache[i] = cv);
}

// ── 지면 베이크 (영지 수가 바뀔 때만 다시 그림) ──
const BAKE_S = 2;                 // 베이크 1px = 투영 2px (= 아트 1px)
const BAKE_PAD = 40;
let groundBake = null, groundKey = '', groundReady = false;
const FOREST_TREES = ['f_pine1', 'f_pine2', 'f_pine3', 'f_round', 'f_oak', 'f_dark', 'f_pine1', 'f_pine2', 'f_round'];
const FOREST_PROPS = ['f_rock', 'f_rock2', 'f_log', 'f_stump', 'f_bush', 'f_shrub', 'f_bush'];
function groundKeyNow() { return WORLD_N + ':' + Math.max(1, Math.min(MAX_ESTATES, state.estates)) + ':' + ((state.canals && state.canals.length) || 0); }
function bakeGround() {
  const W = PROJ_W / BAKE_S + BAKE_PAD * 2, H = PROJ_H / BAKE_S + BAKE_PAD * 2 + 40;
  const cv = groundBake && groundBake.width === W ? groundBake : mkCanvas(W, H);
  const g = cv.getContext('2d');
  g.clearRect(0, 0, cv.width, cv.height);
  const CP = TILE_P / BAKE_S;   // 베이크 기준 한 칸 픽셀
  const P = (u, v) => [BAKE_PAD + u * CP, BAKE_PAD + v * CP];
  // 받침(앞쪽 흙 옆면) — 탑 뷰에서는 아래 가장자리에만 보임
  const L = P(0, ROWS), B = P(COLS, ROWS), D = 22;
  poly(g, [L, B, [B[0], B[1] + D], [L[0], L[1] + D]], '#5b3d22');
  for (let k = 1; k < 3; k++) seg(g, [L[0], L[1] + k * 7], [B[0], B[1] + k * 7], 'rgba(30,18,8,.45)', 1);
  for (let i = 0; i < 200; i++) {
    const a = lerp2(L, B, hash2(i, 9));
    g.fillStyle = hash2(i, 8) > 0.5 ? '#7a6a58' : '#3b2614'; g.fillRect(Math.round(a[0]), Math.round(a[1] + 3 + hash2(i, 7) * (D - 6)), 3, 2);
  }
  poly(g, [L, B, [B[0], B[1] + D], [L[0], L[1] + D]], null, OUTLINE, 1.5);
  // 타일 — 사용자 제공 풀밭 텍스처(위에서 본 그림)를 아이소메트릭 바닥면으로 투영해 깔고, 그 위에 명암만 얹음
  const owned = Math.max(1, Math.min(MAX_ESTATES, state.estates));
  const O = P(0, 0), grassPat = (key) => {
    const img = sprites[key]; if (!img) return null;
    const pat = g.createPattern(img, 'repeat'), k = CP / 32;      // 텍스처 32px = 1칸 (위에서 본 그림 그대로)
    pat.setTransform(new DOMMatrix([k, 0, 0, k, O[0], O[1]])); return pat;
  };
  const gA = grassPat('t_grass'), gB = grassPat('t_grass2');
  const top = [P(0, 0), P(COLS, 0), P(COLS, ROWS), P(0, ROWS)];
  poly(g, top, '#4f6629');
  if (gB) { g.globalAlpha = 1; poly(g, top, gB); }
  for (let i = 0; i < owned; i++) {               // 소유 영지: 꽃 핀 밝은 풀밭
    const o = getEstateOrigin(i);
    poly(g, [P(o.c, o.r), P(o.c + FIELD_COLS, o.r), P(o.c + FIELD_COLS, o.r + FIELD_ROWS), P(o.c, o.r + FIELD_ROWS)], gA || '#566e2c');
  }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const ei = estateIndexAt(c, r), h = hash2(c, r, 3), n = hash2(Math.floor(c / 3), Math.floor(r / 3), 11);
    const lit = ei >= 0 && ei < owned;
    const p = [P(c, r), P(c + 1, r), P(c + 1, r + 1), P(c, r + 1)];
    if (lit) {   // 넓은 얼룩(3칸 단위)으로 풀 색 변화 — 밝은 풀밭을 살짝 초록 쪽으로
      poly(g, p, `rgba(${n > 0.5 ? '40,70,20' : '60,58,18'},${0.14 + n * 0.14 + h * 0.05})`);
      if (h > 0.965) { const q = P(c + 0.6, r + 0.6); g.fillStyle = '#7d786c'; g.fillRect(Math.round(q[0]), Math.round(q[1]), 2, 1); g.fillStyle = '#3d3a33'; g.fillRect(Math.round(q[0]), Math.round(q[1]) + 1, 2, 1); }
    } else poly(g, p, `rgba(10,22,6,${ei >= 0 ? 0.34 + h * 0.08 : 0.16 + h * 0.06})`);   // 숲 바닥 · 영지 사이 길목
  }
  bakeRivers(g, P);
  // 소유 영지 경계 (은은한 격자 + 테두리)
  g.strokeStyle = 'rgba(20,30,10,.16)'; g.lineWidth = 1;
  for (let i = 0; i < owned; i++) {
    const o = getEstateOrigin(i);
    g.beginPath();
    for (let k = 0; k <= FIELD_COLS; k++) { const a = P(o.c + k, o.r), b = P(o.c + k, o.r + FIELD_ROWS); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); }
    for (let k = 0; k <= FIELD_ROWS; k++) { const a = P(o.c, o.r + k), b = P(o.c + FIELD_COLS, o.r + k); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); }
    g.stroke();
  }
  for (let i = 0; i < owned; i++) {
    const o = getEstateOrigin(i);
    poly(g, [P(o.c, o.r), P(o.c + FIELD_COLS, o.r), P(o.c + FIELD_COLS, o.r + FIELD_ROWS), P(o.c, o.r + FIELD_ROWS)], null, 'rgba(255,236,190,.35)', 1);
  }
  // 숲 (잠긴 영지 = 빽빽한 숲 · 영지 사이 길목 = 덤불·바위) — 사용자 제공 숲 시트에서 잘라낸 스프라이트
  const trees = [];
  for (let i = owned; i < MAX_ESTATES; i++) {
    const o = getEstateOrigin(i);
    for (let r = 0; r < FIELD_ROWS; r += 1.3) for (let c = 0; c < FIELD_COLS; c += 1.3) {
      const u = o.c + c + hash2(i * 100 + c * 10, r * 10, 1) * 0.9 + 0.1, v = o.r + r + hash2(i * 100 + c * 10, r * 10, 2) * 0.9 + 0.1;
      const q = hash2(c * 10, r * 10, i);
      if (q < 0.08) continue;
      trees.push([u, v, q < 0.2 ? FOREST_PROPS[Math.floor(hash2(u * 7, v * 7, 3) * FOREST_PROPS.length)] : FOREST_TREES[Math.floor(hash2(u * 10, v * 10, 7) * FOREST_TREES.length)]]);
    }
  }
  trees.sort((a, b) => a[1] - b[1]);
  const ready = FOREST_TREES.every(k => sprites[k]);
  for (const [u, v, k] of trees) {
    const p = P(u, v), img = sprites[k], a = ART[k];
    if (!img) { if (FOREST_TREES.includes(k)) { const t = treeSprite(Math.floor(hash2(u, v, 7) * 6)); g.drawImage(t, Math.round(p[0] - 13), Math.round(p[1] - 38)); } continue; }
    const big = FOREST_TREES.includes(k);
    g.fillStyle = 'rgba(12,20,6,.32)'; g.beginPath(); g.ellipse(p[0], p[1] - 1, a.span * (big ? 0.42 : 0.5), a.span * (big ? 0.18 : 0.2), 0, 0, Math.PI * 2); g.fill();
    g.drawImage(img, Math.round(p[0] - a.ax), Math.round(p[1] - a.ay + (big ? 2 : 1)));
  }
  groundBake = cv; groundKey = groundKeyNow();
  groundReady = ready && !!sprites.t_grass;
}

// ── 강 (v3.7) — 영지 사이 길목을 흐르는 물. 기슭 모양·갈대는 베이크, 물결은 매 프레임 (drawRiverFlow)
const RIVER_BANK = 0.05, RIVER_EDGE = 0.17;   // 칸 안쪽으로 들어온 모래 기슭 · 물 가장자리
function riverWobble(t, seed) { return 0.05 * Math.sin(t * 1.3 + seed * 2.1) + 0.03 * Math.sin(t * 3.7 + seed) + 0.015 * Math.sin(t * 9.1 + seed * 5); }
function riverBand(P, vertical, k, inset, seedA, seedB, len) {   // 한 줄기 강의 띠 모양 (양쪽 기슭이 따로 흔들림)
  const a = [], b = [], STEP = 0.25;
  for (let t = 0; t <= len + 1e-6; t += STEP) {
    const wa = inset > 0 ? Math.max(0.02, inset + riverWobble(t, seedA)) : 0, wb = inset > 0 ? Math.max(0.02, inset + riverWobble(t, seedB)) : 0;
    if (vertical) { a.push(P(k + wa, t)); b.push(P(k + 1 - wb, t)); }
    else { a.push(P(t, k + wa)); b.push(P(t, k + 1 - wb)); }
  }
  return a.concat(b.reverse());
}
function bakeRivers(g, P) {
  const { xs, ys } = riverLines(), lines = xs.map(k => [true, k, ROWS]).concat(ys.map(k => [false, k, COLS]));
  const layer = (inset, fill, s0) => { for (const [vt, k, len] of lines) poly(g, riverBand(P, vt, k, inset, k * 3 + s0, k * 5 + s0 + 1, len), fill); };
  layer(0, 'rgba(48,58,26,.55)', 0);           // 젖은 풀 기슭
  layer(RIVER_BANK, '#8f7c4e', 0);             // 모래·진흙
  layer(RIVER_BANK + 0.05, '#6f6440', 7);      // 물에 젖은 진흙
  layer(RIVER_EDGE, '#3f7488', 0);             // 얕은 물
  layer(RIVER_EDGE + 0.1, '#2d5a73', 0);       // 깊은 물
  layer(RIVER_EDGE + 0.22, '#244c63', 0);      // 가운데 물길
  // 갈대·돌 — 기슭에만 드문드문
  for (const [vt, k, len] of lines) for (let t = 0.3; t < len; t += 0.55) {
    const q = hash2(k * 31, Math.round(t * 10), vt ? 41 : 42);
    if (q > 0.36) continue;
    const side = hash2(k, Math.round(t * 10), 43) < 0.5, off = side ? 0.11 : 0.89;
    const [x, y] = vt ? P(k + off, t) : P(t, k + off), X = Math.round(x), Y = Math.round(y);
    if (q < 0.26) {   // 갈대 묶음
      for (let j = 0; j < 3; j++) { g.fillStyle = j === 1 ? '#7f8a3c' : '#5d6a2a'; g.fillRect(X + j * 2 - 2, Y - 4 - (j === 1 ? 2 : 0), 1, 5 + (j === 1 ? 2 : 0)); }
      g.fillStyle = '#6b4a28'; g.fillRect(X, Y - 7, 1, 2);
    } else { g.fillStyle = '#6e6a5e'; g.fillRect(X - 1, Y - 1, 3, 2); g.fillStyle = '#9a958a'; g.fillRect(X - 1, Y - 1, 2, 1); }
  }
  bakeSea(g, P);   // v3.10 옛 대륙과 신대륙 사이 바다 (강 위를 덮음)
  // 운하 (계몽 시대) — 돌로 쌓은 네모 물길. 데이터가 생기면 바로 그려짐
  for (const cn of (state.canals || [])) {
    const q = [P(cn.c, cn.r), P(cn.c + 1, cn.r), P(cn.c + 1, cn.r + 1), P(cn.c, cn.r + 1)];
    poly(g, q, '#8a8478');
    const w = [P(cn.c + 0.14, cn.r + 0.14), P(cn.c + 0.86, cn.r + 0.14), P(cn.c + 0.86, cn.r + 0.86), P(cn.c + 0.14, cn.r + 0.86)];
    poly(g, w, '#2d5a73', '#4b4639', 1);
  }
}
function drawRiverFlow(vx0, vy0, vx1, vy1) {   // 흐르는 물결 — 화면 안쪽 강만
  const { xs, ys } = riverLines(); if (!xs.length) return;
  const T = performance.now() / 1000, SPD = 0.35, GAP = 0.62;
  const u0 = vx0 / TILE_P + COLS / 2, u1 = vx1 / TILE_P + COLS / 2, v0 = vy0 / TILE_P, v1 = vy1 / TILE_P;
  ctx.lineCap = 'round';
  const streak = (vt, k, len) => {
    if (vt ? (k + 1 < u0 || k > u1) : (k + 1 < v0 || k > v1)) return;
    const a0 = Math.max(0, Math.floor(vt ? v0 : u0)), a1 = Math.min(len, Math.ceil(vt ? v1 : u1));
    const base = (T * SPD) % GAP;
    for (let t = a0 - GAP + base - (a0 % GAP); t < a1; t += GAP) {
      const i = Math.round((t - base) / GAP), h = hash2(k * 13 + (vt ? 1 : 2), i, 51);
      const lat = 0.32 + h * 0.36, L = 0.14 + hash2(k, i, 52) * 0.14;
      const tt = t + hash2(k, i, 53) * 0.3;
      if (tt < 0 || tt + L > len) continue;
      if (seaOn() && tt + L > SEA0 && tt < SEA0 + SEA_W) continue;   // 바다에 닿은 강 하구 — 물결은 바다가 그림
      const p = vt ? iso(k + lat, tt) : iso(tt, k + lat), q = vt ? iso(k + lat, tt + L) : iso(tt + L, k + lat);
      ctx.strokeStyle = h > 0.8 ? 'rgba(230,245,255,.55)' : 'rgba(160,205,225,.38)';
      ctx.lineWidth = h > 0.8 ? 2 : 1.5;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    }
  };
  for (const k of xs) streak(true, k, ROWS);
  for (const k of ys) streak(false, k, COLS);
  ctx.lineCap = 'butt';
}

// ── 길 (등급별 텍스처 · 이웃 연결) ──
// 흙길·돌길 텍스처는 위에서 본 그림이라 아이소메트릭 바닥면으로 투영, 포장도로는 이미 마름모 무늬라 그대로 사용
const ROAD_STYLE = {
  dirt:  { a: 0.17, edge: [['#4a3719', 0.07]], fill: '#a27d43', T: 90 },
  stone: { a: 0.13, edge: [['#3b3122', 0.07]], fill: '#7d786b', T: 64 },
  paved: { a: 0.08, edge: [['#24221d', 0.08], ['#a8a294', 0.045]], fill: '#8a857a', S: 0.8 }
};
const roadPatterns = new Map();
function roadPattern(g, tier) {
  const key = tier + (g === ctx ? '' : '_x');
  if (roadPatterns.has(key)) return roadPatterns.get(key);
  const img = sprites['t_' + tier];
  if (!img) return null;
  const p = g.createPattern(img, 'repeat'), st = ROAD_STYLE[tier];
  const k = st.T ? TILE_P * 1.4 / st.T : st.S;   // 탑 뷰: 위에서 본 길 텍스처를 그대로 깖
  p.setTransform(new DOMMatrix([k, 0, 0, k, 0, 0]));
  roadPatterns.set(key, p);
  return p;
}
function roadMask(c, r) {
  let m = 0;
  const has = (dc, dr) => !!getBuildingAt(c + dc, r + dr);
  if (has(1, 0)) m |= 1; if (has(0, 1)) m |= 2; if (has(-1, 0)) m |= 4; if (has(0, -1)) m |= 8;
  return m;
}
function roadRects(mask, a) {
  const b = 1 - a, rects = [[a, a, b, b]];
  if (mask & 1) rects.push([b - 0.01, a, 1.02, b]);
  if (mask & 2) rects.push([a, b - 0.01, b, 1.02]);
  if (mask & 4) rects.push([-0.02, a, a + 0.01, b]);
  if (mask & 8) rects.push([a, -0.02, b, a + 0.01]);
  return rects;
}
function roadPath(g, c, r, rects, pad) {
  g.beginPath();
  for (const [u0, v0, u1, v1] of rects) {
    const A = iso(c + u0 - pad, r + v0 - pad), B = iso(c + u1 + pad, r + v0 - pad), C = iso(c + u1 + pad, r + v1 + pad), D = iso(c + u0 - pad, r + v1 + pad);
    g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.lineTo(C.x, C.y); g.lineTo(D.x, D.y); g.closePath();
  }
}
// list: [{c, r, tier}] — 모든 길의 테두리를 먼저, 노면을 나중에 그려 이음매 없이 연결
function drawRoads(list, g = ctx) {
  const prepared = list.map(o => { const st = ROAD_STYLE[o.tier] || ROAD_STYLE.dirt; return { ...o, st, rects: roadRects(o.mask ?? roadMask(o.c, o.r), st.a) }; });
  for (let layer = 0; layer < 2; layer++)
    for (const o of prepared) { const e = o.st.edge[layer]; if (!e) continue; roadPath(g, o.c, o.r, o.rects, e[1]); g.fillStyle = e[0]; g.fill(); }
  for (const o of prepared) {
    roadPath(g, o.c, o.r, o.rects, 0);
    g.fillStyle = roadPattern(g, o.tier) || o.st.fill; g.fill();
  }
  // 바퀴 자국: 이어진 방향으로 두 줄 (흙길·돌길) — 길의 방향이 보이도록
  for (const o of prepared) {
    if (o.tier === 'paved') continue;
    const mask = o.mask ?? roadMask(o.c, o.r), ctr = iso(o.c + 0.5, o.r + 0.5), q = TILE_P / 2, off = TILE_P * 0.14;
    g.fillStyle = o.tier === 'stone' ? 'rgba(40,34,26,.28)' : 'rgba(70,46,22,.32)';
    const dirs = [[1, 0, 1], [0, 1, 2], [-1, 0, 4], [0, -1, 8]].filter(([, , bit]) => mask & bit);
    if (!dirs.length) continue;
    for (const [dx, dy] of dirs) {
      if (dx) { const x0 = Math.min(ctr.x, ctr.x + dx * q); g.fillRect(x0, ctr.y - off - 1, q, 2); g.fillRect(x0, ctr.y + off - 1, q, 2); }
      else { const y0 = Math.min(ctr.y, ctr.y + dy * q); g.fillRect(ctr.x - off - 1, y0, 2, q); g.fillRect(ctr.x + off - 1, y0, 2, q); }
    }
  }
  // 흙길 가장자리 풀 · 돌길 경계 돌
  for (const o of prepared) {
    if (o.tier === 'paved') continue;
    for (let i = 0; i < 4; i++) {
      const h1 = hash2(o.c, o.r, i + 20), h2 = hash2(o.c, o.r, i + 40);
      const side = Math.floor(hash2(o.c, o.r, i + 60) * 4), a = o.st.a, t = a + h1 * (1 - 2 * a);
      const [u, v] = [[t, a], [1 - a, t], [t, 1 - a], [a, t]][side];
      const mask = o.mask ?? roadMask(o.c, o.r);
      if ((side === 0 && mask & 8) || (side === 1 && mask & 1) || (side === 2 && mask & 2) || (side === 3 && mask & 4)) continue;
      const p = iso(o.c + u, o.r + v);
      if (o.tier === 'stone') { g.fillStyle = '#9c968a'; g.fillRect(Math.round(p.x - 3), Math.round(p.y - 2), 6, 3); g.fillStyle = '#3d382f'; g.fillRect(Math.round(p.x - 3), Math.round(p.y + 1), 6, 1); }
      else if (h2 > 0.4) { g.fillStyle = '#6c8a36'; g.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 3, 1, 3); g.fillRect(Math.round(p.x), Math.round(p.y) - 4, 1, 4); g.fillRect(Math.round(p.x) + 2, Math.round(p.y) - 2, 1, 2); }
    }
  }
}
function drawRoad(c, r) { const b = grid[r]?.[c]; drawRoads([{ c, r, tier: b && b.type === 'belt' ? roadOf(b) : roadTier }]); }

// ── 건물 그리기 ──
const ART_BUILDINGS = new Set(['farm', 'bakery', 'mine', 'market', 'house', 'smithy', 'warehouse', 'lordCastle', 'coop', 'pigsty', 'stable', 'lumber', 'sawmill', 'powdermill']);
function houseVariant(c, r) { return (c * 7 + r * 5) % 2; }
// 반환: 화면(투영) 기준 윗변 y — 배지 위치용
function drawBuildingBody(type, c, r, opts = {}) {
  const s = buildingFootprint(type);
  const front = iso(c + s.w, r + s.h);
  if (opts.dim) ctx.filter = 'brightness(.55) saturate(.35)';
  let topY;
  if (type === 'belt') { drawRoad(c, r); topY = front.y - 34; }
  else topY = drawTopBuilding(type, c, r, opts);   // 탑 뷰 (game9.js)
  if (opts.dim) ctx.filter = 'none';
  return topY;
}
// 굴뚝 연기: 굴뚝 입구에서 피어올라 바람 방향(오른쪽 위)으로 흩어짐
// 습격 중 성의 불꽃 (깜빡이는 화염 + 빛무리)
function drawFlameAt(x, y, h, seed) {
  const t = performance.now() / 1000, f = 0.75 + 0.25 * Math.sin(t * 13 + seed * 3) * Math.sin(t * 7.3 + seed);
  const glow = ctx.createRadialGradient(x, y - h * 0.3, 0, x, y - h * 0.3, h * 2.2);
  glow.addColorStop(0, `rgba(255,150,60,${0.35 * f})`); glow.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = glow; ctx.fillRect(x - h * 2.2, y - h * 2.5, h * 4.4, h * 4.4);
  const w = h * 0.42;
  const flame = (sc, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - w * sc, y); ctx.quadraticCurveTo(x - w * sc, y - h * sc * 0.6, x + Math.sin(t * 9 + seed) * w * 0.4, y - h * sc * f); ctx.quadraticCurveTo(x + w * sc, y - h * sc * 0.6, x + w * sc, y); ctx.closePath(); ctx.fill(); };
  flame(1, 'rgba(226,80,30,.85)'); flame(0.68, 'rgba(255,170,50,.9)'); flame(0.36, 'rgba(255,240,170,.95)');
}
function drawSmokeAt(x, y, sz, seed, dark) {
  const t = performance.now() / 1000;
  for (let i = 0; i < 6; i++) {
    const ph = (t * 0.32 + i / 6 + (seed % 97) * 0.0137) % 1;
    const px = x + (Math.sin(ph * 5 + seed) * 2.2 + ph * ph * 22) * sz, py = y - ph * 40 * sz;
    const rad = (1.8 + ph * 4.8) * sz;
    ctx.globalAlpha = (ph < 0.1 ? ph / 0.1 : 1 - ph * 0.9) * 0.85;
    ctx.fillStyle = dark ? '#2f2b28' : '#6f6b64'; ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = dark ? '#5a534c' : '#bdb8ac'; ctx.beginPath(); ctx.arc(px - rad * 0.3, py - rad * 0.3, rad * 0.62, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function drawSmoke(fx, fy, pts, seed) {
  const t = performance.now() / 1000;
  for (const [sx, sy] of pts) {
    for (let i = 0; i < 4; i++) {
      const ph = ((t * 0.45 + i / 4 + seed * 0.13) % 1);
      const x = fx + sx * 2 + Math.sin(ph * 5 + seed) * 4 + ph * 8, y = fy + sy * 2 - ph * 46;
      ctx.globalAlpha = (1 - ph) * 0.45;
      ctx.fillStyle = '#b9b4aa';
      const r = 2 + ph * 5; ctx.fillRect(Math.round(x - r), Math.round(y - r), Math.round(r * 2), Math.round(r * 2));
    }
  }
  ctx.globalAlpha = 1;
}
function buildIcon(type) {
  if (type === 'belt') return ART['t_' + roadTier].src;
  if (BUILDINGS[type] && BUILDINGS[type].bridge) { const a = ART[BRIDGES[BUILDINGS[type].bridge].art]; return a ? a.src : null; }
  return topIcon(type);
}

function diamondPath(c, r, w, h, inset = 0) {
  const a = iso(c + inset, r + inset), b = iso(c + w - inset, r + inset), d = iso(c + w - inset, r + h - inset), e = iso(c + inset, r + h - inset);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(d.x, d.y); ctx.lineTo(e.x, e.y); ctx.closePath();
}
function outlineDiamond(c, r, s, fill, stroke, lw = 2) {
  diamondPath(c, r, s.w, s.h, 0.02);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

const STATUS_META = {
  ok:      { color: '#7ad36b', label: '가동 중' },
  nostaff: { color: '#ff6b5e', label: '인력 부족', badge: '👤' },
  paused:  { color: '#9a9184', label: '가동 중지', badge: '⏸' },
  wait:    { color: '#ffb84d', label: '원료 대기', badge: '⏳' },
  noroute: { color: '#ff9b4d', label: '경로 없음 (시설에 보관 중)', badge: '⛔' }
};
const toScr = (x, y) => [camera.x + x * camera.zoom, camera.y + y * camera.zoom];
function screenSpace(fn) { ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); fn(); ctx.restore(); }
function drawBadgeW(px, py, text, stroke) { const [x, y] = toScr(px, py); screenSpace(() => drawBadge(x, y, text, stroke)); }
function drawBadge(x, y, text, stroke) {
  ctx.font = 'bold 12px "Galmuri11", sans-serif';
  const w = Math.max(22, ctx.measureText(text).width + 12), h = 18;
  ctx.fillStyle = 'rgba(24,19,13,.92)'; ctx.fillRect(Math.round(x - w / 2), Math.round(y), w, h);
  ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.strokeRect(Math.round(x - w / 2), Math.round(y), w, h);
  ctx.fillStyle = '#fff4cf'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + h / 2 + 0.5);
}
function drawPath(route, color, width, animate) {
  if (!route || route.length < 2) return;
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (animate) { ctx.setLineDash([8, 8]); ctx.lineDashOffset = -(performance.now() / 40) % 16; }
  ctx.beginPath();
  route.forEach((p, i) => { const q = iso(p.c + 0.5, p.r + 0.5); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); });
  ctx.stroke();
  ctx.restore();
}
function routesOf(e) {
  const b = e.b, out = [];
  if (b.type === 'farm' || b.type === 'mine') { const rr = rawRoute(b, e.c, e.r); if (rr.route) out.push({ route: rr.route, kind: b.type === 'farm' ? 'wheat' : 'ore' }); }
  if (b.type === 'bakery' || b.type === 'smithy') { const s = storageRoute(b, e.c, e.r); if (s) out.push({ route: s, kind: b.type === 'bakery' ? 'bread' : 'gear' }); }
  return out;
}

const STACK_BADGE = { farm: ['wheatStack', '🌾'], mine: ['oreStack', '⛏️'], bakery: ['breadStack', '🍞'], smithy: ['gearStack', '⚔️'], coop: ['eggStack', '🥚'], pigsty: ['meatStack', '🍖'], stable: ['horseStack', '🐴'], lumber: ['woodStack', '목재'], potatofarm: ['potatoStack', '🥔'], sheepfarm: ['woolStack', '🐑'], weaver: ['clothStack', '🧶'] , quarry: ['stoneStack', '돌'], watermill: ['flourStack', '🥣'], windmill: ['flourStack', '🥣'] };
// 운반하는 영지민
const CARRIER = { wheat: 'c_wheat', ore: 'c_ore', bread: 'c_bread', gear: 'c_gear', egg: 'c_egg', meat: 'c_meat', horse: 'c_horse', wood: 'c_logs', potato: 'c_potato', wool: 'c_wool', cloth: 'c_cloth', stone: 'c_ore', flour: 'c_wool' };   // v3.11 돌 = 돌덩이 짐 · 밀가루 = 흰 자루
function drawCarrier(it) {
  const p = isoW(it.x, it.y);
  if (it._lx !== undefined && Math.abs(p.x - it._lx) > 0.05) it._face = p.x > it._lx ? 1 : -1;
  it._lx = p.x;
  const key = CARRIER[it.kind], img = sprites[key], a = ART[key];
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 7, 3, 0, 0, Math.PI * 2); ctx.fill();
  // 말 수레: 돌길·포장도로 위에서는 말이 앞에서 끈다
  if (hasTech('horsecart') && it.kind !== 'horse' && sprites.c_horse) {
    const tc = Math.floor(it.x / TILE_SIZE), tr = Math.floor(it.y / TILE_SIZE), here = occ[tr]?.[tc]?.building;
    if (here && here.type === 'belt' && roadOf(here) !== 'dirt') {
      const ha = ART.c_horse, hk = 22 / ha.ay, f = it._face === 1 ? 1 : -1;
      ctx.save(); ctx.translate(p.x + f * 10, p.y - 1); if (f === 1) ctx.scale(-1, 1);
      ctx.imageSmoothingEnabled = true; ctx.drawImage(sprites.c_horse, -ha.ax * hk, -ha.ay * hk, sprites.c_horse.width * hk, sprites.c_horse.height * hk); ctx.restore();
    }
  }
  if (!img) { ctx.fillStyle = ITEM_COLORS[it.kind]; ctx.fillRect(p.x - 3, p.y - 12, 6, 12); return; }
  const H = it.kind === 'horse' ? 28 : 24, k = H / a.ay, bob = paused ? 0 : Math.abs(Math.sin(performance.now() / 110 + it.x * 0.05)) * 1.5;
  ctx.save(); ctx.translate(p.x, p.y - bob);
  if (it._face === 1) ctx.scale(-1, 1);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(img, -a.ax * k, -a.ay * k, img.width * k, img.height * k);
  ctx.restore();
}

let vignette = null, vignetteKey = '';
function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#15170f'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(camera.zoom * DPR, 0, 0, camera.zoom * DPR, camera.x * DPR, camera.y * DPR);
  ctx.imageSmoothingEnabled = false;
  if (groundKey !== groundKeyNow() || (!groundReady && FOREST_TREES.every(k => sprites[k]) && sprites.t_grass && sprites.t_grass2)) bakeGround();
  if (groundBake) ctx.drawImage(groundBake, -PROJ_W / 2 - BAKE_PAD * BAKE_S, -BAKE_PAD * BAKE_S, groundBake.width * BAKE_S, groundBake.height * BAKE_S);

  // 화면 안쪽만 그리기
  const vx0 = -camera.x / camera.zoom - 160, vy0 = -camera.y / camera.zoom - 200;
  const vx1 = vx0 + viewW / camera.zoom + 320, vy1 = vy0 + viewH / camera.zoom + 400;
  drawRiverFlow(vx0, vy0, vx1, vy1); drawSeaWaves(vx0, vy0, vx1, vy1);   // v3.10 바다 물결
  const visible = (c, r, w = 1, h = 1) => { const a = iso(c, r + h), b = iso(c + w, r), t = iso(c, r), f = iso(c + w, r + h); return b.x >= vx0 && a.x <= vx1 && f.y >= vy0 && t.y - 200 <= vy1; };

  // 잠긴 영지 이름
  if (camera.zoom < 0.6) {
    for (let i = state.estates; i < MAX_ESTATES; i++) {
      const o = getEstateOrigin(i), p = iso(o.c + FIELD_COLS / 2, o.r + FIELD_ROWS / 2);
      const rv = rivalAlive() && rival().idx === i;
      const t = rv ? `🏴 ${ESTATE_NAMES[i]} — 라이벌 ${rivalDef().name}${i === state.estates ? ' (다음: 결전)' : ''}` : `${isNewWorld(i) ? '🌎' : '🌲'} ${ESTATE_NAMES[i]}${i === state.estates ? (isNewWorld(i) ? ' (다음 신대륙 개척)' : ' (다음 영지전)') : ''}`;
      const [x, y] = toScr(p.x, p.y);
      screenSpace(() => {
        ctx.font = 'bold 13px "Galmuri11", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const w = ctx.measureText(t).width + 18;
        ctx.fillStyle = 'rgba(12,14,8,.78)'; ctx.fillRect(Math.round(x - w / 2), Math.round(y - 12), w, 24);
        ctx.strokeStyle = i === state.estates ? '#b08a3a' : '#3b4a2a'; ctx.lineWidth = 1.5; ctx.strokeRect(Math.round(x - w / 2), Math.round(y - 12), w, 24);
        ctx.fillStyle = i === state.estates ? '#ffcf7a' : '#b9c9a8'; ctx.fillText(t, x, y + 1);
      });
    }
  }
  // 건설 모드: 격자 강조
  const tool = state.selectedTool;
  if (tool && (BUILDINGS[tool] || tool === 'move-building')) {
    const ei = estateIndexAt(hoverTile.c, hoverTile.r);
    if (ei >= 0 && ei < state.estates) {
      const o = getEstateOrigin(ei);
      ctx.strokeStyle = 'rgba(255,240,200,.18)'; ctx.lineWidth = 1; ctx.beginPath();
      for (let k = 0; k <= FIELD_COLS; k++) { const a = iso(o.c + k, o.r), b = iso(o.c + k, o.r + FIELD_ROWS); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
      for (let k = 0; k <= FIELD_ROWS; k++) { const a = iso(o.c, o.r + k), b = iso(o.c + FIELD_COLS, o.r + k); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); }
      ctx.stroke();
    }
  }

  // 길
  drawRoads(buildingsList.filter(e => e.b.type === 'belt' && !e.b.bridge && visible(e.c, e.r)).map(e => ({ c: e.c, r: e.r, tier: roadOf(e.b) })));
  drawBridges(visible);   // v3.8 교량·가교
  drawShips();            // v3.10 항로·배·난파선
  drawRivalEstate(visible);   // v3.12 라이벌 영주 마을
  // 선택한 시설 바닥 표시 (건물 아래)
  const sel = state.selectedBuilding;
  const selB = sel ? grid[sel.r]?.[sel.c] : null;
  if (selB) {
    const s = buildingFootprint(selB.type);
    ctx.save(); outlineDiamond(sel.c, sel.r, s, 'rgba(255,217,138,.16)', null);
    ctx.setLineDash([10, 6]); ctx.lineDashOffset = -(performance.now() / 50) % 16; outlineDiamond(sel.c, sel.r, s, null, '#ffd98a', 2.5); ctx.restore();
  }

  // 깊이 정렬: 건물 + 운반 영지민
  const objs = [];
  for (const e of buildingsList) {
    if (e.b.type === 'belt') continue;
    const s = buildingFootprint(e.b.type);
    if (!visible(e.c, e.r, s.w, s.h)) continue;
    objs.push({ d: e.r + s.h - 0.05 + e.c * 1e-4, e, s });   // 탑 뷰: 아래쪽(앞)에 있을수록 나중에
  }
  for (const it of items) objs.push({ d: it.y / TILE_SIZE + 0.01, it });
  for (const u of raidUnits()) objs.push({ d: u.r + 0.02, u });
  objs.sort((a, b) => a.d - b.d);
  const labels = [];
  for (const o of objs) {
    if (o.u) { drawRaidUnit(o.u); continue; }
    if (o.it) { drawCarrier(o.it); continue; }
    const { e, s } = o, b = e.b;
    const st = facilityStatus.get(b);
    const topY = drawBuildingBody(b.type, e.c, e.r, { dim: st === 'paused' || st === 'nostaff' });
    labels.push({ e, s, st, topY });
  }

  // 물류 경로
  if (showOverlay) for (const e of buildingsList) for (const R of routesOf(e)) drawPath(R.route, ITEM_COLORS[R.kind] + 'cc', 5, true);
  if (selB) for (const R of routesOf({ b: selB, c: sel.c, r: sel.r })) drawPath(R.route, ITEM_COLORS[R.kind], 6, true);

  // 시설 라벨 (재고 · 진행 막대 · 상태) — 화면 고정 크기
  const Z = camera.zoom;
  screenSpace(() => {
    for (const L of labels) {
      const { e, s, st } = L, b = e.b;
      const cxw = iso(e.c + s.w / 2, e.r + s.h / 2).x, fw = iso(e.c + s.w, e.r + s.h);
      const [cx, top] = toScr(cxw, Math.max(L.topY, fw.y - 220)), [fx, fy] = toScr(fw.x, fw.y);
      const meta = STATUS_META[st];
      if (Z >= 0.42) {
        if (b.type === 'lordCastle') {
          drawBadge(cx, top - 24, state.starFort ? '⭐ 별 모양 요새' : '🏰 영주성', '#ffd98a');
          if (isEarlyModern() && !state.starFort && hasTech('bastion')) {   // 개축 가능 알림 (자원 충분하면 깜빡임)
            const rdy = canStarFort(), pulse = rdy ? 0.5 + 0.5 * Math.sin(performance.now() / 220) : 0;
            ctx.globalAlpha = rdy ? 0.75 + 0.25 * pulse : 0.8;
            drawBadge(cx, top - 46 - pulse * 3, rdy ? '⬆️ 요새 업그레이드 가능' : '⬆️ 요새 업그레이드 (자원 부족)', rdy ? '#ffd34a' : '#8a8070');
            ctx.globalAlpha = 1;
          }
        }
        if (STACK_BADGE[b.type]) {
          const cfg = STACK_BADGE[b.type];
          const stock = Math.max(0, Math.floor(+b[cfg[0]] || 0));
          let txt = `${cfg[1]} ${stock}`;
          if (PROCESSORS[b.type]) txt += ` · ${PROCESSORS[b.type].input === 'wheat' ? '🌾' : '⛏️'}${Math.floor(b.buffer || 0)}`;
          if (stock > 0 || Z >= 1.1) drawBadge(cx, top - 24, txt, stock >= 20 ? '#ff9b4d' : '#f2d36b');
        }
        if (b.lvl > 0) { ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillText('★'.repeat(b.lvl), cx + 1, fy - 7); ctx.fillStyle = '#ffd34a'; ctx.fillText('★'.repeat(b.lvl), cx, fy - 8); }
        if (WORKER_BUILDING_TYPES.has(b.type)) {
          const gw = Math.max(26, Math.min(56, 44 * Z)), gx = Math.round(fx - gw / 2), gy = Math.round(fy + 3);
          ctx.fillStyle = 'rgba(0,0,0,.8)'; ctx.fillRect(gx - 1, gy - 1, gw + 2, 6);
          ctx.fillStyle = b.type === 'market' ? '#ffd166' : '#8fd14f'; ctx.fillRect(gx, gy, gw * Math.max(0, Math.min(1, b.progress || 0)), 4);
          if (prioOf(b) === 2) { ctx.fillStyle = '#9fe0ff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('▲', gx - 8, gy + 2); }
        }
      }
      if (meta && meta.badge && WORKER_BUILDING_TYPES.has(b.type)) {
        const bx = Z >= 0.42 ? cx + 34 : cx, by = Z >= 0.42 ? top - 15 : top + 4, R = Z >= 0.42 ? 10 : 7;
        ctx.fillStyle = 'rgba(24,19,13,.92)'; ctx.beginPath(); ctx.arc(bx, by, R, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = meta.color; ctx.lineWidth = 2; ctx.stroke();
        if (R > 8) { ctx.font = '11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(meta.badge, bx, by + 0.5); }
      }
    }
    for (const ft of floatingTexts) {
      const [x, y] = toScr(ft.x, ft.y);
      ctx.font = 'bold 14px "Galmuri11", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / 1.0));
      ctx.strokeStyle = '#1a1815'; ctx.lineWidth = 3; ctx.strokeText(ft.text, x, y);
      ctx.fillStyle = ft.color; ctx.fillText(ft.text, x, y);
      ctx.globalAlpha = 1;
    }
  });
  drawPreview();
  drawTutorialMarks();
  drawWeather();

  // 비네트 (분위기)
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const vk = canvas.width + 'x' + canvas.height;
  if (vk !== vignetteKey) {
    vignetteKey = vk;
    vignette = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) * 0.35, canvas.width / 2, canvas.height / 2, Math.max(canvas.width, canvas.height) * 0.75);
    vignette.addColorStop(0, 'rgba(10,8,4,0)'); vignette.addColorStop(1, 'rgba(10,8,4,.55)');
  }
  ctx.fillStyle = vignette; ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawPreview() {
  const { c, r } = hoverTile;
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return;
  const tool = state.selectedTool;
  const badgeAt = (cc, rr, w, text, col) => { const p = iso(cc + w / 2, rr); drawBadgeW(p.x, p.y - 40, text, col); };
  if (tool === 'move-building' && state.selectedBuilding) {
    const moving = grid[state.selectedBuilding.r]?.[state.selectedBuilding.c];
    if (!moving) return;
    const s = buildingFootprint(moving.type);
    const ok = footprintValid(c, r, moving.type, moving);
    outlineFootprint(c, r, s, ok);
    ctx.globalAlpha = .6; drawBuildingBody(moving.type, c, r, { ghost: true }); ctx.globalAlpha = 1;
    return;
  }
  if (tool === 'autoroad') {
    const h = getBuildingAt(c, r);
    if (autoRoadSource) {
      const sb = grid[autoRoadSource.r]?.[autoRoadSource.c];
      if (sb) outlineDiamond(autoRoadSource.c, autoRoadSource.r, buildingFootprint(sb.type), 'rgba(159,224,255,.12)', '#9fe0ff', 3);
      if (h && h.building.type !== 'belt' && sb && h.building !== sb) {
        const plan = planAutoRoad(autoRoadSource, h);
        if (plan) {
          ctx.globalAlpha = .8; drawRoads(plan.newTiles.map(p => ({ c: p.c, r: p.r, tier: autoRoadTier }))); ctx.globalAlpha = 1;
          for (const p of plan.newTiles) { diamondPath(p.c, p.r, 1, 1, 0.12); ctx.fillStyle = 'rgba(159,224,255,.22)'; ctx.fill(); }
          badgeAt(c, r, 1, `${ROAD_TIERS[autoRoadTier].name} ${plan.newTiles.length}칸 · 💰${plan.newTiles.length * ROAD_TIERS[autoRoadTier].cost}${ROAD_TIERS[autoRoadTier].rock ? ` · 돌 ${plan.newTiles.length * ROAD_TIERS[autoRoadTier].rock}` : ''}`, '#9fe0ff');
        }
      }
    }
    if (h && h.building.type !== 'belt') outlineDiamond(h.c, h.r, buildingFootprint(h.building.type), null, '#ffd98a', 2);
    return;
  }
  if (tool === 'demolish') {
    const h = getBuildingAt(c, r);
    const s = h ? buildingFootprint(h.building.type) : { w: 1, h: 1 };
    outlineDiamond(h ? h.c : c, h ? h.r : r, s, 'rgba(255,60,50,.28)', '#ff5d4d', 2.5);
    return;
  }
  if (tool && BUILDINGS[tool] && BUILDINGS[tool].bridge) { drawBridgeGhost(tool, c, r); return; }
  if (tool && BUILDINGS[tool]) {
    const s = buildingFootprint(tool);
    const exB = tool === 'belt' ? getBuildingAt(c, r) : null;
    const isUp = exB && exB.building.type === 'belt' && ROAD_ORDER.indexOf(roadTier) > ROAD_ORDER.indexOf(roadOf(exB.building));
    const ok = isUp || (footprintValid(c, r, tool) && !buildBlockReason(tool));
    if (isUp) outlineDiamond(c, r, s, 'rgba(159,224,255,.18)', '#9fe0ff', 2.5); else outlineFootprint(c, r, s, ok);
    if (tool === 'belt') {
      const ex = getBuildingAt(c, r);
      if (!ex && isUnlockedTile(c, r)) { ctx.globalAlpha = .75; drawRoads([{ c, r, tier: roadTier }]); ctx.globalAlpha = 1; }
      else if (ex && ex.building.type === 'belt' && ROAD_ORDER.indexOf(roadTier) > ROAD_ORDER.indexOf(roadOf(ex.building))) {
        ctx.globalAlpha = .8; drawRoads([{ c, r, tier: roadTier }]); ctx.globalAlpha = 1;
        badgeAt(c, r, 1, `⬆ ${ROAD_TIERS[roadTier].name} ${roadCostText(roadTier, roadOf(ex.building), true)}`, '#9fe0ff');
        return;
      }
    }
    else { ctx.globalAlpha = .62; drawBuildingBody(tool, c, r, { ghost: true }); ctx.globalAlpha = 1; }
    const reason = footprintValid(c, r, tool) ? buildBlockReason(tool) : (isUnlockedTile(c, r) ? '' : '잠긴 땅');
    if (reason) badgeAt(c, r, s.w, reason, '#ff6b5e');
    return;
  }
  if (!isUnlockedTile(c, r)) return;
  const h = getBuildingAt(c, r);
  const s = h ? buildingFootprint(h.building.type) : { w: 1, h: 1 };
  outlineDiamond(h ? h.c : c, h ? h.r : r, s, h ? 'rgba(255,209,102,.12)' : null, '#ffd166', 2);
}
function outlineFootprint(c, r, s, ok) { outlineDiamond(c, r, s, ok ? 'rgba(120,255,120,.16)' : 'rgba(255,77,77,.2)', ok ? '#8dff8d' : '#ff4d4d', 2.5); }

// ── 미니맵 (탑 뷰) ──
const MINI_SC = () => Math.min(minimap.width / PROJ_W, (minimap.height - 8) / PROJ_H);
const MINI_OX = () => (minimap.width - PROJ_W * MINI_SC()) / 2;
function miniP(u, v) { const sc = MINI_SC(), p = iso(u, v); return [(p.x + PROJ_W / 2) * sc + MINI_OX(), p.y * sc + 4]; }
function drawMinimap() {
  const W = minimap.width, H = minimap.height;
  mctx.fillStyle = '#16140f'; mctx.fillRect(0, 0, W, H);
  const dia = (u, v, w, h, col) => { const a = miniP(u, v), b = miniP(u + w, v), c = miniP(u + w, v + h), d = miniP(u, v + h); mctx.fillStyle = col; mctx.beginPath(); mctx.moveTo(...a); mctx.lineTo(...b); mctx.lineTo(...c); mctx.lineTo(...d); mctx.closePath(); mctx.fill(); };
  for (let i = 0; i < MAX_ESTATES; i++) {
    const o = getEstateOrigin(i);
    dia(o.c, o.r, FIELD_COLS, FIELD_ROWS, i < state.estates ? '#536b2b' : rivalAlive() && rival().idx === i ? '#4a2420' : (i === state.estates ? '#34481f' : '#22311a'));
  }
  { const { xs, ys } = riverLines(); for (const k of xs) dia(k, 0, 1, ROWS, '#2f5f7a'); for (const k of ys) dia(0, k, COLS, 1, '#2f5f7a'); if (seaOn()) { dia(SEA0, 0, SEA_W, ROWS, '#24557a'); dia(0, SEA0, COLS, SEA_W, '#24557a'); } }   // 강 · 바다
  const col = { belt: '#c9a978', farm: '#e6c84a', bakery: '#e3874a', mine: '#9fb3c8', smithy: '#d46a6a', market: '#4fd18b', house: '#c08a5c', warehouse: '#a37a4a', lordCastle: '#ffe28a', coop: '#efe3b0', pigsty: '#e9a0a0', stable: '#a8744a', lumber: '#6b8a3a', sawmill: '#d9b27a', powdermill: '#5a5a62', printshop: '#9a86b8', potatofarm: '#7a9a3a', sheepfarm: '#efece2', weaver: '#b84a3a', townhouse: '#d8a060', drillground: '#7a6a4a', foundry: '#5a4a3a', church: '#d8d0c0', hangar: '#8a6a3a', library: '#e0c890' };
  for (const e of buildingsList) {
    const s = buildingFootprint(e.b.type);
    dia(e.c, e.r, s.w, s.h, col[e.b.type] || '#fff');
    const st = facilityStatus.get(e.b);
    if (st === 'nostaff' || st === 'noroute') { const p = miniP(e.c, e.r); mctx.fillStyle = '#ff4d4d'; mctx.fillRect(p[0] - 1, p[1], 3, 3); }
  }
  const sc = MINI_SC();
  const vx = (-camera.x / camera.zoom + PROJ_W / 2) * sc + MINI_OX(), vy = -camera.y / camera.zoom * sc + 4;
  mctx.strokeStyle = '#fff'; mctx.lineWidth = 1.5; mctx.strokeRect(vx, vy, viewW / camera.zoom * sc, viewH / camera.zoom * sc);
}

// ── 계절 (봄 → 여름 → 가을 → 겨울) ──────────────────────
//  하루 30초, 한 계절 5일(150초), 1년 10분. 게임 시간(state.time)으로 계산하므로 따로 저장하지 않는다.
//  계절마다 밀 농장 보정과 비·눈 확률이 다르고, 눈은 겨울에만 내린다.
const DAY_LEN = 30, SEASON_DAYS = 5, SEASON_LEN = DAY_LEN * SEASON_DAYS;
const SEASONS = [
  { id: 'spring', icon: '🌸', name: '봄',   farm: 1.0,  precip: 0.75, desc: '비가 자주 내림', tint: [120, 200, 120, 0.03] },
  { id: 'summer', icon: '🌞', name: '여름', farm: 1.1,  precip: 0.45, desc: '밀 농장 +10%', tint: [255, 214, 120, 0.05] },
  { id: 'autumn', icon: '🍂', name: '가을', farm: 1.25, precip: 0.6,  desc: '수확철 — 밀 농장 +25%', tint: [214, 120, 40, 0.11] },
  { id: 'winter', icon: '⛄', name: '겨울', farm: 0.8,  precip: 0.85, desc: '밀 농장 −20% · 식량 소비 +20% · 비 대신 눈', tint: [214, 228, 246, 0.16] }
];
function calendar(t = state.time || 0) {
  const day = Math.floor(t / DAY_LEN), si = Math.floor(day / SEASON_DAYS) % 4;
  return { year: Math.floor(day / (SEASON_DAYS * 4)) + 1, si, season: SEASONS[si], day: day % SEASON_DAYS + 1, prog: (t % SEASON_LEN) / SEASON_LEN };
}
function seasonsOn() { return settings.weatherOn !== false; }
function seasonFarmMult() { return seasonsOn() ? calendar().season.farm : 1; }
let lastSeasonIdx = -1;

// ── 날씨 (맑음[기본] · 비 · 눈) ─────────────────────────
//  맑음이 오래 이어지다가 가끔 비나 눈이 잠시 내린다. 효과는 가볍게:
//   비 — 밀 농장 생산 +20%, 흙길은 진흙탕이라 운반 ×0.8 (돌길·포장도로는 영향 없음)
//   눈 — 밀 농장 생산 −25%, 모든 운반 ×0.85 (흙길은 ×0.7) · 겨울에만
const WEATHER = {
  clear: { icon: '☀️', name: '맑음', farm: 1, road: { dirt: 1, stone: 1, paved: 1 }, desc: '특별한 효과 없음' },
  rain:  { icon: '🌧️', name: '비', ga: '가',   farm: 1.2, road: { dirt: 0.8, stone: 1, paved: 1 }, desc: '밀 농장 +20% · 흙길 운반 ×0.8 (진흙)' },
  snow:  { icon: '❄️', name: '눈', ga: '이',   farm: 0.75, road: { dirt: 0.7, stone: 0.85, paved: 0.85 }, desc: '밀 농장 −25% · 운반 ×0.85 (흙길 ×0.7)' }
};
const rnd = (a, b) => a + Math.random() * (b - a);
function weatherKind() { return settings.weatherOn !== false && WEATHER[state.weather] ? state.weather : 'clear'; }
function weatherFarmMult() { return WEATHER[weatherKind()].farm * seasonFarmMult(); }
function weatherRoadMult(roadKind) { return WEATHER[weatherKind()].road[roadKind] ?? 1; }
function updateWeather(dt) {
  if (!WEATHER[state.weather]) state.weather = 'clear';
  if (!Number.isFinite(state.weatherT)) state.weatherT = rnd(120, 200);
  if (settings.weatherOn === false) { state.weather = 'clear'; return; }
  const cal = calendar(), winter = cal.season.id === 'winter';
  if (cal.si !== lastSeasonIdx) {
    if (lastSeasonIdx >= 0) notify(`${cal.season.icon} ${cal.year}년 ${cal.season.name}이 왔습니다 — ${cal.season.desc}`, 'good', true);
    lastSeasonIdx = cal.si;
    // 계절이 바뀌면 맞지 않는 날씨는 바뀜 (겨울의 비 → 눈, 봄의 눈 → 비)
    if (state.weather === 'rain' && winter) state.weather = 'snow';
    else if (state.weather === 'snow' && !winter) state.weather = 'rain';
  }
  // 가을 마지막 날: 겨울 대비 예고
  const wk = `${cal.year}`;
  if (cal.season.id === 'autumn' && cal.day === SEASON_DAYS && state.winterWarned !== wk) {
    state.winterWarned = wk;
    notify(`⛄ 곧 겨울입니다 — 식량 소비 +20%, 밀 농장 −20%. 가을 수확(+25%) 동안 식량을 비축하세요.`, 'warn', true);
  }
  state.weatherT -= dt;
  if (state.weatherT > 0) return;
  if (state.weather === 'clear') {
    if (Math.random() >= cal.season.precip) { state.weatherT = rnd(50, 90); return; }   // 이번엔 맑음 유지
    state.weather = winter ? 'snow' : 'rain';
    state.weatherT = rnd(40, 75);
    const w = WEATHER[state.weather];
    notify(`${w.icon} ${w.name}${w.ga} 내리기 시작합니다 — ${w.desc}`, 'info', true);
  } else {
    notify(`☀️ ${WEATHER[state.weather].name}${WEATHER[state.weather].ga} 그치고 날이 갰습니다.`, 'info', true);
    state.weather = 'clear'; state.weatherT = rnd(80, 150);
  }
}
function setWeatherOn(v) {
  settings.weatherOn = !!v; saveSettings();
  if (!v) state.weather = 'clear';
  updateWeatherUI();
}
function updateWeatherUI() {
  const el = document.getElementById('weather-text'); if (!el) return;
  const k = weatherKind(), w = WEATHER[k];
  const t = settings.weatherOn === false ? '고정' : `${Math.max(0, Math.ceil(state.weatherT))}초`;
  const cal = calendar(), se = cal.season;
  const txt = settings.weatherOn === false ? `${w.icon} ${w.name} · 고정` : `${se.icon} ${cal.year}년 ${se.name} ${cal.day}일 · ${w.icon} ${w.name}`;
  if (el.textContent !== txt) el.textContent = txt;
  const pill = document.getElementById('weather-pill');
  const nextSe = SEASONS[(cal.si + 1) % 4], left = Math.ceil(SEASON_LEN * (1 - cal.prog));
  pill.title = settings.weatherOn === false ? '날씨·계절 변화 꺼짐 (설정에서 켤 수 있음)'
    : `${se.icon} ${se.name}: ${se.desc} · 비/눈 확률 ${Math.round(se.precip * 100)}%\n${w.icon} ${w.name}: ${w.desc}\n${k === 'clear' ? '다음 날씨 판정까지' : '그칠 때까지'} ${t}\n${nextSe.icon} ${nextSe.name}까지 ${left}초 (하루 ${DAY_LEN}초 · 계절 ${SEASON_DAYS}일)\n현재 밀 농장 생산 ×${weatherFarmMult().toFixed(2)}`;
  pill.dataset.w = k;
}

// 화면 효과 — 실제 시간으로 서서히 들어오고 빠짐
const wx = { k: 0, kind: 'rain', parts: [], flash: 0, nextFlash: 12, last: 0 };
function drawWeather() {
  const now = performance.now() / 1000, dt = Math.min(0.1, wx.last ? now - wx.last : 0); wx.last = now;
  const cur = weatherKind();
  if (cur !== 'clear' && cur !== wx.kind && wx.k < 0.05) { wx.kind = cur; wx.parts.length = 0; }
  drawSeasonTint();
  const target = cur === wx.kind ? 1 : 0;
  wx.k += (target - wx.k) * Math.min(1, dt / (target ? 2.5 : cur === 'clear' ? 2 : 0.6));   // 다른 날씨로 바뀔 땐 빨리 걷힘
  if (wx.k < 0.01) { wx.k = target ? wx.k : 0; if (!target) return; }
  const W = canvas.width, H = canvas.height, s = DPR, k = wx.k;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const snow = wx.kind === 'snow';
  // 하늘빛
  ctx.fillStyle = snow ? `rgba(222,232,246,${0.26 * k})` : `rgba(16,26,48,${0.32 * k})`;
  ctx.fillRect(0, 0, W, H);
  // 입자
  const want = Math.round((W * H) / (s * s) / (snow ? 2600 : 3000) * k);
  while (wx.parts.length < want) wx.parts.push(snow
    ? { x: Math.random() * W, y: Math.random() * H, r: rnd(1.6, 3.6) * s, v: rnd(22, 55) * s, ph: Math.random() * 6.28 }
    : { x: Math.random() * W, y: Math.random() * H, l: rnd(10, 20) * s, v: rnd(520, 760) * s });
  if (wx.parts.length > want) wx.parts.length = want;
  if (snow) {
    ctx.fillStyle = 'rgba(255,255,255,.95)';
    for (const p of wx.parts) {
      p.y += p.v * dt; p.ph += dt * 1.3; p.x += Math.sin(p.ph) * 14 * s * dt - 8 * s * dt;
      if (p.y > H + 4) { p.y = -4; p.x = Math.random() * W; } if (p.x < -4) p.x = W + 4;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), Math.ceil(p.r), Math.ceil(p.r));   // 픽셀 눈송이
    }
  } else {
    ctx.strokeStyle = `rgba(185,205,235,${0.62 * k})`; ctx.lineWidth = Math.max(1.5, 1.5 * s);
    ctx.beginPath();
    for (const p of wx.parts) {
      p.y += p.v * dt; p.x -= p.v * 0.22 * dt;
      if (p.y > H + 20) { p.y = -20; p.x = Math.random() * (W + 200); } if (p.x < -20) p.x += W + 40;
      ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.l * 0.22, p.y - p.l);
    }
    ctx.stroke();
    // 가끔 번개
    wx.nextFlash -= dt;
    if (wx.nextFlash <= 0 && k > 0.8) { wx.flash = 1; wx.nextFlash = rnd(14, 30); }
    if (wx.flash > 0) { ctx.fillStyle = `rgba(230,235,255,${0.22 * wx.flash})`; ctx.fillRect(0, 0, W, H); wx.flash = Math.max(0, wx.flash - dt * 4); }
  }
}

// 계절 색감 — 계절 끝 20% 동안 다음 계절 색으로 서서히 넘어감
function drawSeasonTint() {
  if (!seasonsOn()) return;
  const cal = calendar(), a = cal.season.tint, b = SEASONS[(cal.si + 1) % 4].tint;
  const m = Math.max(0, (cal.prog - 0.8) / 0.2), L = (i) => a[i] + (b[i] - a[i]) * m;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = `rgba(${L(0) | 0},${L(1) | 0},${L(2) | 0},${L(3).toFixed(3)})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

// ── 눈에 보이는 습격 ────────────────────────────────────
//  습격 6초 전 도적단이 숲 가장자리에서 영주성으로 걸어오고, 습격 순간 맞붙은 뒤
//  결과에 따라 쓰러지거나(격퇴) 물러난다(성벽에 막힘·약탈 후 도주). 게임 시간 기준이라 일시정지·배속을 따른다.
const raidFx = { wave: -1, bandits: [], defenders: [], result: null, resultAt: -99, wallDmg: 0 };
function raidCastle() { return buildingsList.find(e => e.b.type === 'lordCastle' && (e.b.estateIndex || 0) === 0) || buildingsList.find(e => e.b.type === 'lordCastle'); }
function spawnRaidFx() {
  const cs = raidCastle(); if (!cs) return;
  const o = getEstateOrigin(cs.b.estateIndex || 0), ri = raidInfo();
  const n = Math.max(4, Math.min(28, Math.round(ri.power / 4)));
  const gate = { c: cs.c + 2, r: cs.r + 4.6 };   // 영주성 앞(아래쪽) 문
  raidFx.wave = state.wave; raidFx.enemy = ri.name; raidFx.rival = !!ri.rival; raidFx.result = null; raidFx.bandits = []; raidFx.defenders = [];
  let side = Math.floor(Math.random() * 4);
  if (ri.rival) { const [gx, gy] = ESTATE_POSITIONS[rival().idx], [hx, hy] = ESTATE_POSITIONS[cs.b.estateIndex || 0], dx = gx - hx, dy = gy - hy; side = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0); }   // 라이벌 영지 쪽에서 옴
  for (let i = 0; i < n; i++) {
    const t = Math.random(), s = (side + (Math.random() < 0.25 ? 1 : 0)) % 4;
    const st = s === 0 ? { c: o.c + t * FIELD_COLS, r: o.r - 0.6 } : s === 1 ? { c: o.c + FIELD_COLS + 0.6, r: o.r + t * FIELD_ROWS }
             : s === 2 ? { c: o.c + t * FIELD_COLS, r: o.r + FIELD_ROWS + 0.6 } : { c: o.c - 0.6, r: o.r + t * FIELD_ROWS };
    // 성 둘레에 고르게 둘러섬
    const a = (i / n) * Math.PI * 2, tgt = { c: cs.c + 2 + Math.cos(a) * 3.1, r: cs.r + 2 + Math.sin(a) * 3.1 };
    raidFx.bandits.push({ st, tgt, ph: Math.random() * 6, dly: Math.random() * 0.25, strong: !ri.rival && ri.strong && i % 4 === 0, rk: ri.rival ? ((i * 0.618) % 1 < rivalDef().cavShare ? 'rcav' : 'rinf') : null });
  }
  const nd = Math.min(16, Math.ceil(state.army / 3)), nc = Math.min(6, Math.ceil((state.cavalry || 0) / 2));
  for (let i = 0; i < nd + nc; i++) {
    const N = Math.max(1, nd + nc), j = i < nd ? i + Math.floor(nc / 2) : i - nd < Math.floor(nc / 2) ? i - nd : i;   // 성 앞(아래쪽) 반원에 늘어섬: 보병 가운데, 기병 양 날개
    const a = Math.PI * (0.02 + 0.96 * (j + 0.5) / N), rad = i >= nd ? 4.2 : j % 2 ? 3.9 : 3.2;   // 두 줄 + 기병은 바깥
    // 초기 근대: 보병은 창병, 총병 비율만큼 화승총병으로 그림
    const foot = isEarlyModern() ? (Math.random() < (state.musket || 0) / Math.max(1, state.army - (state.cavalry || 0)) ? 'musket' : 'pike') : 'soldier';
    raidFx.defenders.push({ st: gate, tgt: { c: cs.c + 2 + Math.cos(a) * rad, r: cs.r + 2 + Math.sin(a) * rad }, ph: Math.random() * 6, cav: i >= nd, foot });
  }
}
function setRaidResult(kind, wallDmg) {
  if (raidFx.wave !== state.wave) spawnRaidFx();
  raidFx.result = kind; raidFx.resultAt = state.time; raidFx.wallDmg = wallDmg;
  const cs = raidCastle();
  if (cs && wallDmg > 0) addFloatingText(cs.c + 1, cs.r + 1, `🧱 -${wallDmg}`, '#ff9a7a');
}
const lerp = (a, b, t) => a + (b - a) * t;
function raidUnits() {
  if (!state.raidsEnabled || state.gameOver || !gameStarted || inGrace()) { if (raidFx.wave !== -1 && state.time - raidFx.resultAt > SIEGE_AFTER) raidFx.bandits = raidFx.defenders = []; }
  // 습격 직전: 도적단 생성
  if (state.raidsEnabled && !inGrace() && !state.gameOver && state.waveTimer <= SIEGE_LEAD && raidFx.wave !== state.wave) spawnRaidFx();
  const out = [];
  if (!raidFx.bandits.length) return out;
  const approaching = raidFx.result === null && raidFx.wave === state.wave;
  const after = raidFx.result !== null ? (state.time - raidFx.resultAt) / SIEGE_AFTER : -1;
  if (!approaching && (after < 0 || after > 1)) { raidFx.bandits = []; raidFx.defenders = []; return out; }
  const p = approaching ? Math.max(0, Math.min(1, 1 - state.waveTimer / SIEGE_LEAD)) : 1;
  const fight = after >= 0 && after < 0.35;            // 맞붙는 구간
  for (const b of raidFx.bandits) {
    const q = Math.max(0, Math.min(1, (p - b.dly) / (1 - b.dly)));
    let c = lerp(b.st.c, b.tgt.c, q), r = lerp(b.st.r, b.tgt.r, q), mode = q < 1 ? 'walk' : 'fight', alpha = 1;
    if (after >= 0.35) {
      const k = (after - 0.35) / 0.65;
      if (raidFx.result === 'win') { mode = 'down'; alpha = 1 - Math.max(0, k - 0.5) * 2; }
      else { mode = 'flee'; c = lerp(b.tgt.c, b.st.c, k); r = lerp(b.tgt.r, b.st.r, k); alpha = 1 - Math.max(0, k - 0.7) / 0.3; }
    } else if (fight) mode = 'fight';
    const dir = Math.sign(iso(b.tgt.c, b.tgt.r).x - iso(b.st.c, b.st.r).x) || 1;
    out.push({ c, r, kind: b.rk || (isEarlyModern() ? (raidFx.enemy === '반란군' ? 'rebel' : 'merc') : 'bandit'), mode, ph: b.ph, alpha, strong: b.strong, dir: mode === 'flee' ? -dir : dir });
  }
  // 수비병: 습격 순간부터 성문에서 나와 맞섬 (성벽이 막아내면 성벽 위에서만 버팀)
  if (after >= 0 && raidFx.result !== 'wall') {
    const k = Math.min(1, after / 0.2);
    for (const d of raidFx.defenders) {
      const lose = raidFx.result === 'lose' && after > 0.35;
      out.push({ c: lerp(d.st.c, d.tgt.c, lose ? Math.max(0, 1 - (after - 0.35) * 3) : k), r: lerp(d.st.r, d.tgt.r, lose ? Math.max(0, 1 - (after - 0.35) * 3) : k),
                 kind: d.cav ? (isEarlyModern() ? 'emcav' : 'cavalry') : (d.foot || 'soldier'), mode: fight ? 'fight' : 'walk', ph: d.ph, alpha: 1,
                 dir: (Math.sign(iso(d.tgt.c, d.tgt.r).x - iso(d.st.c, d.st.r).x) || 1) * (lose && after > 0.35 ? -1 : 1) });
    }
  }
  return out;
}
// 사용자 제공 픽셀 아트 유닛 (assets/make_units.py) — 종류별 변형은 개체마다 고정
const UNIT_ART = { bandit: ['u_bandit', 'u_bandit3', 'u_bandit2', 'u_archer'], soldier: ['u_soldier', 'u_soldier2', 'u_soldier3'], cavalry: ['u_knight', 'u_rider'],
  pike: ['u_pike', 'u_pike2', 'u_pike3'], musket: ['u_inf', 'u_inf2'], emcav: ['u_cuir', 'u_cuir2', 'u_drag', 'u_drag2'],   // 아군 화승총병 · 흉갑 기병/용기병 — [짝수] 행군 · [홀수] 교전
  merc: ['u_merc', 'u_merc2'], rebel: ['u_rebel', 'u_rebel2'], rinf: ['u_rinf', 'u_rinf2'], rcav: ['u_rcav', 'u_rcav2'] };   // v3.12 라이벌 영주: 보병 · 기사   // 초기 근대 습격: 용병단 · 반란군 — [0] 행군(총을 든 자세) · [1] 교전(조준 사격)   // 초기 근대: 창병 · 화승총병
const UNIT_H = { rinf: 28, rcav: 38, emcav: 38, merc: 28, rebel: 28, bandit: 28, soldier: 28, cavalry: 38, pike: 28, musket: 28 };
const POSED_UNITS = new Set(['merc', 'rebel', 'musket', 'emcav']);
const GUN_Y = { u_merc2: 0.7, u_rebel2: 0.7, u_inf2: 0.72, u_drag2: 0.8 };   // 조준 자세 그림의 총구 높이 (발에서 위로, 키 대비)
function drawRaidUnit(u) {
  const p = iso(u.c, u.r), t = performance.now() / 1000, x = p.x, y0 = p.y;
  const posed = POSED_UNITS.has(u.kind), act = posed && u.mode === 'fight';   // 행군/교전 자세가 따로 있는 유닛
  const list = UNIT_ART[u.kind], key = posed ? list[(u.kind === 'emcav' ? (Math.floor(Math.abs(u.ph) * 1000) % 2) * 2 : 0) + (act ? 1 : 0)] : list[Math.floor(Math.abs(u.ph) * 1000) % list.length], img = sprites[key];
  const aim = act && GUN_Y[key] != null;
  ctx.save(); ctx.globalAlpha = Math.max(0, u.alpha);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(x, y0, u.kind === 'cavalry' || u.kind === 'emcav' || u.kind === 'rcav' ? 10 : 5.5, 2.6, 0, 0, Math.PI * 2); ctx.fill();
  if (img) {
    const a = ART[key], h = UNIT_H[u.kind] * (u.strong ? 1.2 : 1), k = h / a.ay, w = img.width * k, dir = u.dir || 1;
    const walk = u.mode === 'walk' || u.mode === 'flee', ph = t * (u.kind === 'cavalry' || u.kind === 'emcav' || u.kind === 'rcav' ? 11 : 9) + u.ph;
    const bob = walk ? Math.abs(Math.sin(ph)) * (u.kind === 'cavalry' || u.kind === 'emcav' || u.kind === 'rcav' ? 2 : 1.4) : 0;
    const lunge = u.mode === 'fight' ? Math.max(0, Math.sin(t * 12 + u.ph)) * 3 : 0;
    ctx.save(); ctx.imageSmoothingEnabled = true;
    ctx.translate(x + lunge * dir, y0 - bob);
    if (u.mode === 'down') { ctx.rotate(dir * Math.PI / 2 * 0.92); ctx.translate(0, h * 0.25); ctx.filter = 'brightness(.65) saturate(.7)'; }
    else if (walk) ctx.rotate(Math.sin(ph) * 0.05);
    ctx.scale(dir, 1);
    ctx.drawImage(img, -a.ax * k, -h, w, h);
    ctx.restore();
    if (aim) {   // 조준 사격: 이따금 총구에서 불꽃과 연기
      const q = (t * 0.6 + u.ph * 0.37) % 1;
      if (q < 0.12) {
        const gx = x + dir * (w - a.ax * k + 1), gy = y0 - h * GUN_Y[key], f = 1 - q / 0.12;
        ctx.fillStyle = `rgba(255,210,110,${f})`; ctx.beginPath(); ctx.arc(gx + dir * 2, gy, 2.6 * f + 0.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(200,200,200,${0.55 * (1 - f)})`; ctx.beginPath(); ctx.arc(gx + dir * (3 + 6 * (1 - f)), gy - 2 * (1 - f), 2 + 3 * (1 - f), 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  // 맞붙을 때 불꽃
  if (u.mode === 'fight' && Math.sin(t * 14 + u.ph) > 0.85) { ctx.fillStyle = '#fff2a8'; const fx = x + 8 * (u.dir || 1); ctx.fillRect(fx, y0 - 14, 2, 2); ctx.fillRect(fx - 2, y0 - 16, 2, 2); ctx.fillRect(fx + 2, y0 - 12, 2, 2); }
  ctx.restore();
}
