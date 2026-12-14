// 쓰는 법: cd tools/i18n && npm i && node extract.js ../../src keys.json  →  python3 mt.py <언어> (새 조각만 기계 번역)  →  python3 merge.py
// 화면에 나가는 한국어 조각(run)을 모두 뽑음 — 규칙은 src/i18n.js 의 i18nRuns 와 같음
const fs = require('fs'), path = require('path'), acorn = require('acorn'), walk = require('acorn-walk');
const { i18nRuns, i18nKey } = require(path.resolve(process.argv[2], 'i18n.js'));
const src = process.argv[2], keys = new Map();
const ent = s => s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
function addText(s, file) {
  s = s.replace(/<[^>]*>/g, tag => { for (const m of tag.matchAll(/(?:title|placeholder|aria-label)\s*=\s*(["'])(.*?)\1/g)) addText(m[2], file); return '\n'; });
  s = ent(s);
  for (const r of i18nRuns(s)) { const k = i18nKey(r); if (!keys.has(k)) keys.set(k, { n: 0, f: new Set() }); const e = keys.get(k); e.n++; e.f.add(file); }
}
for (const f of fs.readdirSync(src).filter(f => /^game\d+\.js$/.test(f))) {
  const code = fs.readFileSync(path.join(src, f), 'utf8');
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', allowHashBang: true });
  const skip = [];
  walk.full(ast, n => {
    // 패치노트는 최근 PATCH_TR(3)개만 번역
    if (n.type === 'VariableDeclarator' && n.id.name === 'PATCH_NOTES') n.init.elements.slice(3).forEach(e => skip.push([e.start, e.end]));
    if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'console') skip.push([n.start, n.end]);
  });
  const sk = n => skip.some(([a, b]) => n.start >= a && n.end <= b);
  walk.full(ast, n => {
    if (sk(n)) return;
    if (n.type === 'Literal' && typeof n.value === 'string') addText(n.value, f);
    if (n.type === 'TemplateLiteral') addText(n.quasis.map(q => q.value.cooked ?? q.value.raw).join('#'), f);
  });
}
for (const f of ['body.html', 'head.html']) addText(fs.readFileSync(path.join(src, f), 'utf8').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ''), f);
const arr = [...keys].map(([k, e]) => ({ k, n: e.n, f: [...e.f].join(',') })).sort((a, b) => a.k < b.k ? -1 : 1);
fs.writeFileSync(process.argv[3], JSON.stringify(arr, null, 0));
console.log('keys', arr.length, 'chars', arr.reduce((s, e) => s + e.k.length, 0));
