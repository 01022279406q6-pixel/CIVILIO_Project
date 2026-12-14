// ── 다국어 (v3.15) ─────────────────────────────────────
// 게임 코드는 한국어 그대로 두고, 화면에 나가는 글자(DOM 글자·툴팁·캔버스 글씨·알림창)를
// 마지막 순간에 골라 둔 언어로 바꿔 끼움. 사전(I18N_DATA)은 build.py가 src/lang/*.json에서 넣음.
//  · 글 조각(run) = 한글이 들어 있는 연속 구간. 숫자는 '#'로 바꿔 찾고, 번역문의 {0}{1}…에 다시 넣음
//  · 사전에 그대로 없으면 ① '#' 자리에 이름이 들어간 틀(예: '# 건설')로 찾고 ② 띄어쓰기 단위로 쪼개 찾음
var LANGS = [['ko', '한국어'], ['en', 'English'], ['zh', '简体中文'], ['ja', '日本語'], ['de', 'Deutsch'], ['fr', 'Français'], ['ru', 'Русский']];
var I18N = { lang: 'ko', map: null, cache: new Map(), pats: null, miss: new Map() };   // miss: 번역 못 한 조각 (점검용)
var I18N_HAN = /[가-힣]/;
var I18N_RUN = /[가-힣#0-9](?:[가-힣#0-9A-Za-z.,!?~:'’\/%+\- ]*[가-힣#0-9A-Za-z.!?%])?/g;
var I18N_NUM = /\d+(?:[.,]\d+)*/g;
var I18N_LEAD = /^(으로|에서|에게|까지|부터|처럼|보다|이나|에는|에도|로는|은|는|이|가|을|를|에|의|로|와|과|도|만|나|엔)(\s|$|[.,!?])/;
var I18N_PARTICLES = ['으로', '에서', '에게', '까지', '부터', '처럼', '보다', '이나', '은', '는', '이', '가', '을', '를', '에', '의', '로', '와', '과', '도', '만', '요'];

// 글 한 덩어리에서 번역할 조각만 뽑기 (추출기와 게임이 같은 규칙을 씀)
function i18nRuns(s) { const out = []; s.replace(I18N_RUN, m => { if (I18N_HAN.test(m)) out.push(m); return m; }); return out; }
function i18nKey(run) { return run.replace(I18N_NUM, '#'); }

function i18nFill(v, args) { return v.replace(/\{(\d)\}/g, (m, i) => args[+i] != null ? args[+i] : ''); }
function i18nExact(run) {
  const nums = []; const key = run.replace(I18N_NUM, m => { nums.push(m); return '#'; });
  const v = I18N.map.get(key);
  if (v == null) return null;
  // 숫자 자리 수가 사전과 다르면 '#'이 이름 자리였던 것 — 그대로 못 씀
  return i18nFill(v, nums);
}
function i18nPatterns() {
  if (I18N.pats) return I18N.pats;
  const pats = [];
  for (const [k, v] of I18N.map) {
    if (!k.includes('#')) continue;
    const lit = k.replace(/#/g, '');
    if ((lit.match(/[가-힣]/g) || []).length < 2) continue;
    const re = new RegExp('^' + k.split('#').map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)') + '$');
    pats.push({ re, v, len: lit.length, piece: lit.split(/\s+/).sort((a, b) => b.length - a.length)[0] });
  }
  pats.sort((a, b) => b.len - a.len);
  return (I18N.pats = pats);
}
function i18nPattern(run, depth) {
  if (depth > 2) return null;
  for (const P of i18nPatterns()) {
    if (!run.includes(P.piece)) continue;
    const m = run.match(P.re); if (!m) continue;
    const args = []; let ok = true;
    for (let i = 1; i < m.length; i++) {
      const g = m[i];
      if (!I18N_HAN.test(g)) { args.push(g); continue; }
      const t = i18nRun(g, depth + 1);
      if (I18N_HAN.test(t)) { ok = false; break; }
      args.push(t);
    }
    if (ok) return i18nFill(P.v, args);
  }
  return null;
}
function i18nStrip(w) {
  for (const p of I18N_PARTICLES) if (w.length > p.length && w.endsWith(p) && I18N_HAN.test(w[w.length - p.length - 1] || '')) { const t = i18nExact(w.slice(0, -p.length)); if (t != null) return t; }
  return null;
}
function i18nRun(run, depth = 0) {
  let t = i18nExact(run); if (t != null) return t;
  // 끝 문장부호만 다른 경우
  const tail = run.match(/[.!?:~]+$/);
  if (tail) { t = i18nExact(run.slice(0, -tail[0].length)); if (t != null) return t + tail[0]; }
  // '식량 2/15초'처럼 '/'로 이어진 조각은 나눠서 각각 번역
  if (run.includes('/') && depth < 3) {
    const tp = run.split('/').map(x => I18N_HAN.test(x) ? x.replace(x.trim(), y => i18nRun(y, depth + 1)) : x);
    if (!tp.some(x => I18N_HAN.test(x))) return tp.join('/');
  }
  t = i18nPattern(run, depth); if (t != null) return t;
  // 띄어쓰기 단위로 가장 긴 조각부터
  const w = run.split(' '), out = [];
  for (let i = 0; i < w.length;) {
    let hit = null, j;
    for (j = w.length; j > i; j--) {
      const seg = w.slice(i, j).join(' ');
      const pm = seg.match(/[:,.!?]+$/), core = pm ? seg.slice(0, -pm[0].length) : seg, tail2 = pm ? pm[0] : '';
      hit = i18nExact(core); if (hit == null) hit = i18nStrip(core);
      if (hit != null) hit += tail2;
      if (hit == null && j - i > 1 && depth < 2) hit = i18nPattern(seg, depth + 1);
      if (hit != null) break;
    }
    if (hit == null) { out.push(w[i]); i++; } else { out.push(hit); i = j; }
  }
  // 중국어·일본어는 붙여 쓰되, 번역되지 않은 한국어 조각 옆에는 띄어쓰기를 남김
  if (I18N.lang !== 'zh' && I18N.lang !== 'ja') return out.join(' ').replace(/\u200b /g, '').replace(/ \u200b/g, '');
  return out.reduce((a, b) => a + (a && (I18N_HAN.test(a.slice(-1)) || I18N_HAN.test(b[0])) ? ' ' : '') + b, '');
}
function tr(s) {
  if (I18N.lang === 'ko' || !I18N.map || typeof s !== 'string' || !I18N_HAN.test(s)) return s;
  let o = I18N.cache.get(s); if (o != null) return o;
  const spaced = I18N.lang !== 'zh' && I18N.lang !== 'ja';
  o = s.replace(I18N_RUN, (m, off) => {
    if (!I18N_HAN.test(m)) return m;
    let t = i18nRun(m);
    // '<b>길</b>을 따라…'처럼 조사로 시작하는 조각: 띄어 쓰는 언어에선 앞 낱말과 붙지 않게 한 칸 띄움
    if (spaced && off === 0 && I18N_LEAD.test(m) && /^[A-Za-z0-9À-ÿА-яЁё(]/.test(t)) t = ' ' + t;
    // '▾로 접고', '"이어하기"가'처럼 기호·닫는 따옴표 바로 뒤에 붙은 조각도 한 칸 띄움
    else if (spaced && off > 0 && /^[A-Za-z0-9À-ÿА-яЁё(]/.test(t)) {
      const p = s[off - 1], pp = off > 1 ? s[off - 2] : ' ';
      if ((/["'”’」»]/.test(p) && !/\s/.test(pp)) || /[←-⯿\ud800-\udfff]/.test(p)) t = ' ' + t;
    }
    return t;
  });
  if (I18N.cache.size > 20000) I18N.cache.clear();
  // 한국어는 '습격·기아', '겨울(눈)'처럼 붙여 쓰지만 띄어 쓰는 언어에선 답답해 보임 → 한 칸씩 띄움
  if (spaced && o !== s) o = o.replace(/([^\s·])·(?=[^\s·])/g, '$1 · ').replace(/([A-Za-zÀ-ÿА-яЁё.,])\((?=[^\s)])/g, '$1 (').replace(/\)(?=[A-Za-zÀ-ÿА-яЁё])/g, ') ');
  if (I18N_HAN.test(o) && I18N.miss.size < 2000) for (const r of i18nRuns(o)) I18N.miss.set(r, (I18N.miss.get(r) || 0) + 1);
  I18N.cache.set(s, o); return o;
}

// ── 화면 글자 바꿔 끼우기 ──
var I18N_TXT = new WeakMap(), I18N_ATT = new WeakMap();
var I18N_ATTRS = ['title', 'placeholder', 'aria-label'];
function i18nSkip(el) { return !el || el.nodeName === 'SCRIPT' || el.nodeName === 'STYLE' || el.nodeName === 'TEXTAREA' || (el.closest && el.closest('[data-noi18n]')); }
function i18nText(n) {
  const d = n.data, rec = I18N_TXT.get(n);
  if (rec && rec[1] === d && rec[2] === I18N.lang) return;
  const src = rec && rec[1] === d ? rec[0] : d;
  if (!I18N_HAN.test(src)) { if (rec) I18N_TXT.delete(n); return; }
  if (i18nSkip(n.parentNode)) return;
  const o = tr(src); I18N_TXT.set(n, [src, o, I18N.lang]); if (o !== d) n.data = o;
}
function i18nAttrs(el) {
  let recs = I18N_ATT.get(el);
  for (const a of I18N_ATTRS) {
    const v = el.getAttribute(a); if (v == null) continue;
    const rec = recs && recs[a];
    const src = rec && rec[1] === v ? rec[0] : v;
    if (rec && rec[1] === v && rec[2] === I18N.lang) continue;
    if (!I18N_HAN.test(src)) continue;
    const o = tr(src); if (!recs) I18N_ATT.set(el, recs = {}); recs[a] = [src, o, I18N.lang]; if (o !== v) el.setAttribute(a, o);
  }
}
function i18nTree(root) {
  if (!root) return;
  if (root.nodeType === 3) return i18nText(root);
  if (root.nodeType !== 1 || i18nSkip(root)) return;
  i18nAttrs(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => n.nodeType === 1 && i18nSkip(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  let n; while ((n = w.nextNode())) n.nodeType === 3 ? i18nText(n) : i18nAttrs(n);
}
var i18nObs = null;
function i18nWatch() {
  if (i18nObs || typeof MutationObserver === 'undefined') return;
  i18nObs = new MutationObserver(list => {
    if (I18N.lang === 'ko') return;
    for (const m of list) {
      if (m.type === 'characterData') i18nText(m.target);
      else if (m.type === 'attributes') i18nAttrs(m.target);
      else for (const n of m.addedNodes) i18nTree(n);
    }
  });
  i18nObs.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: I18N_ATTRS });
}
// 캔버스 글씨 · 알림창
(function () {
  if (typeof CanvasRenderingContext2D === 'undefined') return;
  const C = CanvasRenderingContext2D.prototype;
  for (const f of ['fillText', 'strokeText', 'measureText']) {
    const o = C[f]; C[f] = function (t, ...a) { return o.call(this, I18N.lang !== 'ko' && typeof t === 'string' ? tr(t) : t, ...a); };
  }
  for (const f of ['alert', 'confirm', 'prompt']) {
    const o = window[f]; if (typeof o !== 'function') continue;
    window[f] = function (t, ...a) { return o.call(window, tr(String(t == null ? '' : t)), ...a); };
  }
})();

function i18nDetect() {
  const ok = l => LANGS.some(L => L[0] === l);
  try { const q = new URLSearchParams(location.search).get('lang'); if (q && ok(q)) return q; } catch {}
  try { const s = localStorage.getItem('kingdomBuilder.lang'); if (s && ok(s)) return s; } catch {}
  for (const l of (navigator.languages || [navigator.language || 'ko'])) {
    const b = String(l).toLowerCase().slice(0, 2);
    if (ok(b)) return b;
  }
  return 'en';
}
// 아이콘·숫자가 앞뒤에 붙던 틀('# #년 …')이 화면에선 아이콘이 따로 떨어져 나오는 경우를 위해
// 맨 앞/뒤 '#'를 뗀 틀도 만들어 둠 (번역문에서도 그 자리 {n}을 떼고 번호를 당김)
function i18nVariants(map) {
  const add = [];
  for (const [k, v] of map) {
    const n = (k.match(/#/g) || []).length; if (!n) continue;
    if (/^# ?/.test(k) && /^\{0\}\s?/.test(v) && !v.slice(3).includes('{0}')) {
      const k2 = k.replace(/^# ?/, ''), v2 = v.replace(/^\{0\}\s?/, '').replace(/\{(\d)\}/g, (m, i) => '{' + (i - 1) + '}');
      if (I18N_HAN.test(k2) && !map.has(k2)) add.push([k2, v2]);
    }
    const last = '{' + (n - 1) + '}';
    if (/ ?#$/.test(k) && v.trimEnd().endsWith(last) && v.indexOf(last) === v.lastIndexOf(last)) {
      const k2 = k.replace(/ ?#$/, ''), v2 = v.trimEnd().slice(0, -last.length).trimEnd();
      if (I18N_HAN.test(k2) && !map.has(k2) && v2) add.push([k2, v2]);
    }
  }
  for (const [k, v] of add) if (!map.has(k)) map.set(k, v);
}
function setLang(l, save = true) {
  if (!LANGS.some(L => L[0] === l)) l = 'ko';
  I18N.lang = l; I18N.cache.clear(); I18N.pats = null;
  I18N.map = l === 'ko' ? null : new Map(I18N_DATA.keys.map((k, i) => [k, I18N_DATA[l][i]]).filter(e => e[1]));
  if (I18N.map) i18nVariants(I18N.map);
  document.documentElement.lang = ({ zh: 'zh-CN' })[l] || l;
  if (save) try { localStorage.setItem('kingdomBuilder.lang', l); } catch {}
  // 이미 그려진 글자를 원문으로 되돌린 뒤 다시 번역
  const back = root => { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) { const r = I18N_TXT.get(n); if (r && r[1] === n.data) { n.data = r[0]; I18N_TXT.delete(n); } }
      else { const r = I18N_ATT.get(n); if (r) { for (const a in r) if (n.getAttribute(a) === r[a][1]) n.setAttribute(a, r[a][0]); I18N_ATT.delete(n); } }
    } };
  back(document.documentElement);
  if (l !== 'ko') i18nTree(document.documentElement);
  i18nWatch();
  document.querySelectorAll('select.lang-pick').forEach(s => { s.value = l; });
  const sl = document.getElementById('start-lang'); if (sl && !sl.firstChild) sl.innerHTML = '🌐 ' + langPickerHTML();
}
function langPickerHTML(extra = '') {
  return `<select class="lang-pick" data-noi18n ${extra} onchange="pickLang(this.value)" aria-label="Language">${LANGS.map(([c, n]) => `<option value="${c}" ${c === I18N.lang ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
}
function pickLang(l) {
  setLang(l);
  // 직접 그리는 패널들 다시 그리기
  try { if (typeof initBuildMenu === 'function' && typeof gameStarted !== 'undefined' && gameStarted) initBuildMenu(); } catch {}
  try { if (typeof unlockSig !== 'undefined') unlockSig = ''; } catch {}
}
if (typeof module !== 'undefined' && module.exports) module.exports = { i18nRuns, i18nKey, I18N_RUN, I18N_HAN };
