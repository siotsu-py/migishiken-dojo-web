/* 定跡データの検証: node tests/validate.js */
const S = require('../js/engine.js');
globalThis.window = {};
require('../js/lines.js');
const D = globalThis.window.JOSEKI;
let errors = 0;
const fail = m => { errors++; console.error('NG: ' + m); };

const chapterIds = new Set(D.chapters.map(c => c.id));
const ids = new Set();
const senteChoice = new Map(); // 局面(手順) -> 先手の定跡手。レパートリーが一意であることを保証
for (const l of D.lines) {
  if (ids.has(l.id)) fail('id 重複 ' + l.id);
  ids.add(l.id);
  if (!chapterIds.has(l.chapter)) fail(l.id + ': 章が存在しない');
  if (!['success', 'counter'].includes(l.result)) fail(l.id + ': result');
  if (![1, 2, 3].includes(l.level)) fail(l.id + ': level');
  const usi = l.moves.trim().split(/\s+/);
  if (l.side && l.side !== 'gote') fail(l.id + ': side');
  const me = l.side === 'gote' ? S.W : S.B, par = me === S.B ? 1 : 0; // あなたの手は、先手なら奇数手・後手なら偶数手
  let pos = S.initial(), prev = null; const kifu = [];
  usi.forEach((u, i) => {
    const m = S.parseUsi(u);
    if (!S.isLegal(pos, m)) { fail(l.id + ': ' + (i + 1) + '手目 ' + u + ' が非合法\n' + S.toText(pos)); throw new Error('stop'); }
    if (pos.turn === me) {
      const key = (l.rep || l.side || 'sente') + ':' + usi.slice(0, i).join(' '); // rep: 別レパートリー（同じ局面で違う手を選んでよい）
      if (senteChoice.has(key) && senteChoice.get(key).u !== u) fail(l.id + ': ' + (i + 1) + '手目の先手の手が ' + senteChoice.get(key).id + ' と食い違う');
      senteChoice.set(key, { u, id: l.id });
    }
    kifu.push(S.toJapanese(pos, m, prev));
    pos = S.apply(pos, m); prev = m.to;
  });
  for (const k of Object.keys(l.notes || {})) if (+k < 0 || +k > usi.length) fail(l.id + ': notes の手数 ' + k + ' が範囲外');
  for (const k of l.keys || []) { if (k < 1 || k > usi.length) fail(l.id + ': keys ' + k + ' が範囲外'); if (k % 2 !== par) fail(l.id + ': keys ' + k + ' は相手の手番'); }
  if ((l.start || 0) >= usi.length) fail(l.id + ': start が範囲外');
  if ((l.start || 0) % 2 === par) fail(l.id + ': start はあなたの手番の局面にする');
  if (process.argv.includes('-v')) console.log(l.id + ' ' + l.title + '\n  ' + kifu.join(' ') + '\n' + S.toText(pos));
}
// 相手の形（見分け方）: 図鑑の局面が正しく判定され、全ラインが仕掛け前にいずれかの形になること
const posOf = (l, ply) => l.moves.trim().split(/\s+/).slice(0, ply).reduce((p, u) => S.apply(p, S.parseUsi(u)), S.initial());
const allPos = l => { const u = l.moves.trim().split(/\s+/); return u.map((_, i) => posOf(l, i)).concat([posOf(l, u.length)]); };
const formIds = new Set();
for (const f of D.forms) {
  if (formIds.has(f.id)) fail('form id 重複 ' + f.id);
  formIds.add(f.id);
  for (const q of f.need.concat(f.marks)) if (!(q.f >= 1 && q.f <= 9 && q.r >= 1 && q.r <= 9)) fail('form ' + f.id + ': マスの指定が不正');
  if (f.generic) continue;
  const l = D.lines.find(x => x.id === f.sample[0]);
  if (!l) { fail('form ' + f.id + ': sample のラインが無い'); continue; }
  const got = D.detectForm(S, posOf(l, f.sample[1]));
  if (got !== f) fail('form ' + f.id + ': sample 局面が ' + (got ? got.id : 'なし') + ' と判定される');
}
for (const l of D.lines) {
  if (l.noForm) continue;
  const tr = D.formTrack(S, allPos(l)), fin = tr[tr.length - 1].form;
  if (!fin || fin.generic) fail(l.id + ': 相手の形が判定できない');
  else if (process.argv.includes('-v')) console.log(l.id + ' → ' + fin.short + '（' + tr.findIndex(x => x.form === fin) + '手目〜）');
}
if (D.forms.filter(f => !f.generic).some(f => !D.lines.some(l => { const tr = D.formTrack(S, allPos(l)); return tr[tr.length - 1].form === f; }))) fail('どのラインにも現れない形がある');

// 用語集: 重複・空欄・分類のチェック
require('../js/glossary.js');
const G = globalThis.window.GLOSSARY || globalThis.GLOSSARY;
{
  const seen = new Set(), gids = new Set(G.groups.map(g => g.id));
  for (const t of G.terms) {
    for (const w of t.pat ? [t.t + '/' + t.pat] : [t.t].concat(t.also || [])) { if (seen.has(w)) fail('用語が重複: ' + w); seen.add(w); }
    if (!t.d || t.d.length < 8) fail('用語 ' + t.t + ': 説明が無い');
    if (!gids.has(t.g)) fail('用語 ' + t.t + ': 分類が不正');
    if (t.pat) { try { new RegExp(t.pat); } catch (e) { fail('用語 ' + t.t + ': pat が不正'); } }
  }
}

for (const c of D.chapters) if (!D.lines.some(l => l.chapter === c.id)) fail('章 ' + c.id + ' にラインが無い');
const hours = D.chapters.filter(c => !c.bonus).reduce((a, c) => a + c.hours, 0);
if (hours !== D.goalHours) fail('章の目安時間の合計 ' + hours + ' が目標 ' + D.goalHours + ' と一致しない');

// エンジン単体テスト
(function () {
  const p = S.initial();
  if (S.legalMoves(p).length !== 30) fail('初期局面の合法手は30のはず: ' + S.legalMoves(p).length);
  if (S.toJapanese(p, S.parseUsi('7g7f'), null) !== '▲７六歩') fail('表記');
  let q = p; for (const u of ['7g7f', '3c3d', '8h2b+']) q = S.apply(q, S.parseUsi(u));
  if (q.hands[0].B !== 1 || !S.get(q, 2, 2).p) fail('角成り・駒取り');
  if (S.isLegal(p, S.parseUsi('2h2c'))) fail('飛び越えは非合法');
})();

// やってはいけない手: 手順と手が合法で、その局面が定跡に出てきて、定跡の手とは違うこと
for (const g of D.ngs || []) {
  let pos = S.initial(), ok = true;
  for (const u of g.after.split(' ')) { const m = S.parseUsi(u); if (!S.isLegal(pos, m)) { ok = false; break; } pos = S.apply(pos, m); }
  if (!ok || !S.isLegal(pos, S.parseUsi(g.move))) { fail('ngs: 不正な手順 ' + g.after + ' / ' + g.move); continue; }
  const hit = D.lines.filter(l => (l.moves + ' ').startsWith(g.after + ' '));
  if (!hit.length) fail('ngs: 定跡に出てこない局面 ' + g.after);
  if (hit.some(l => l.moves.split(' ')[g.after.split(' ').length] === g.move)) fail('ngs: 定跡の手と同じ ' + g.move);
  if (!g.name || !g.text) fail('ngs: name/text がない ' + g.move);
}
if (errors) { console.error(errors + ' 件のエラー'); process.exit(1); }
console.log('OK: ' + D.lines.length + ' ライン / ' + D.chapters.length + ' 章 すべて合法・レパートリー一意');
