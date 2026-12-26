// 知識データの検査：node tests/data.mjs
import {readFileSync} from 'node:fs';
import {buildIndex, search, marks, snippet} from '../js/search.js';
const db = JSON.parse(readFileSync(new URL('../data/knowledge.json', import.meta.url), 'utf8'));
let bad = 0; const ok = (list, m) => { list = [].concat(list).filter(Boolean); console.log((list.length ? 'FAIL ' : 'PASS ') + m + (list.length ? '：' + list.join('、') : '')); if (list.length) bad++; };
const ids = [...db.cards, ...db.sources].map(x => x.id), has = new Set(ids), src = new Set(db.sources.map(s => s.id)), dm = new Set(db.domains.map(d => d.id));
const learn = db.cards.filter(c => c.sec === 'learn'), items = db.cards.flatMap(c => [...(c.a ? [c.a] : []), ...c.sections.flatMap(s => s.items || [])].map(i => ({...i, card: c.id})));
ok(ids.filter((x, i) => ids.indexOf(x) !== i), 'idが重ならない');
ok(db.cards.filter(c => !['learn', 'basis', 'apply'].includes(c.sec) || !dm.has(c.domain) || !['draft', 'approved'].includes(c.review) || !c.name || !c.sections.length).map(c => c.id), 'セクション・領域・確認状態・名前がそろう');
ok(learn.filter(c => !c.q || !c.a?.t || !['使う場面', 'なぜか', '限界'].every(h => c.sections.some(s => s.h === h))).map(c => c.id), '学習カードに問い・答え・使う場面・なぜか・限界がある');
ok(db.cards.filter(c => c.sec !== 'learn' && !(c.en && c.summary)).map(c => c.id), '基礎知識と応用に英語名と要約がある');
ok(db.cards.filter(c => c.sec === 'apply' && !['compare', 'phenomenon', 'tech'].includes(c.type)).map(c => c.id), '応用に種類がある');
ok([...dm].filter(d => !learn.some(c => c.domain === d)), 'どの領域にも学習カードがある');
ok(db.cards.flatMap(c => c.links.filter(l => !has.has(l)).map(l => c.id + '→' + l)), 'つながりの先が実在する');
ok(learn.filter(c => !c.links.some(l => ids.includes(l) && !l.startsWith('l-'))).map(c => c.id), '学習カードから基礎知識・応用・文献へ行ける');
ok(items.filter(i => !['lit', 'inf', 'unv'].includes(i.e)).map(i => i.card), '根拠の印がある');
ok(db.cards.flatMap(c => c.sections.filter(s => s.rows && (!['inf', 'unv'].includes(s.e) || s.rows.some(r => r.length !== s.cols.length + 1))).map(() => c.id)), '比較の表がそろい、印がある');
ok(items.filter(i => i.e === 'lit' && !(src.has(i.src) && i.at)).map(i => i.card + '「' + i.t.slice(0, 12) + '」'), '「文献」には出典と該当箇所がある');
ok(items.filter(i => i.e !== 'lit' && i.src).map(i => i.card), '推論・未検証に出典を付けて文献に見せない');
ok(items.filter(i => i.src && db.sources.find(s => s.id === i.src)?.read === 'abstract' && !/要旨/.test(i.at)).map(i => i.card), '要旨しか読んでいない文献は、該当箇所を要旨とする');
ok(db.sources.filter(s => !/^10\.\d{4,}\/\S+$/.test(s.doi) || s.open && !s.open.startsWith('https://') || !['full', 'partial', 'abstract', 'none'].includes(s.read)).map(s => s.id), '文献のDOI・リンク・読了状態が正しい');
const N = db.flow.nodes, seen = new Set(), walk = (k, trail = []) => { if (!N[k]) return ok([k], '診断の行き先が実在する'); if (trail.includes(k)) return ok([k], '診断が循環しない'); seen.add(k); (N[k].a || []).forEach(([, to]) => walk(to, [...trail, k])); };
walk(db.flow.start);
ok(Object.keys(N).filter(k => !seen.has(k)), '診断のすべての段に着ける');
ok(Object.entries(N).filter(([, n]) => n.q ? !(n.how && n.stage && n.a.length > 1) : !(n.r && n.t && n.e && n.links.every(l => has.has(l)))).map(([k]) => k), '診断の問いと結果がそろう');
// 計算を含むカードの数値を、式から計算し直す
const near = (a, b, d) => Math.abs(a - b) <= d, body = id => JSON.stringify(db.cards.find(c => c.id === id));
ok([[[1.63, 1.352, 0.06, 0.044], [6.43, 1.091, 0.453, 0.415], [0.8, 1.09, 0.069, 0.063], [2.51, 1.075, 0.27, 0.251]].every(([s, ka, ki, a]) => near(ki / ka, a, 0.001) && near((100 - s) / ka + s / ki, 100, 3)) && /0\.415/.test(body('l-alpha')) ? '' : 'α',
  [[.99, .012], [.95, .122]].every(([p, a]) => { const s = 1 - p, l = (.1 - .8 * s) / .2; return near((s / l) / (p / (1 - l)), a, .001); }) && /0\.012/.test(body('l-limit')) ? '' : 'αの上限',
  near(1 - 1.17 / 2.51, 0.53, 0.005) && /0\.53/.test(body('l-half')) ? '' : '減少率',
  near(366 * 0.9, 329, 0.5) && near(1 - 181 / 329.4, 0.45, 0.002) && near(1 - 181 / 366, 0.51, 0.006) && /0\.45/.test(body('l-dilution')) ? '' : '希釈',
  near(100 / 500, 0.2, 1e-9) && near((100 / 300) ** 2, 0.11, 0.002) && /約11%/.test(body('l-extract')) ? '' : '抽出',
  near(0.95 * 0.7, 0.665, 1e-9) && near(0.9 * 0.85, 0.765, 1e-9) && /0\.665/.test(body('l-yield')) && /0\.765/.test(body('l-yield')) ? '' : '収率',
  near(100 / (1 + 10 ** -2), 99, 0.1) && near(100 / (1 + 10 ** -1), 91, 0.2) ? '' : 'pKa',
  near(1.98720425e-3 * 298.15 * Math.LN10, 1.4, 0.05) && near(8.314462618e-3 * 298.15 * Math.LN10, 5.7, 0.05) ? '' : 'ΔΔG‡'], 'カードの計算が合う');
const ix = buildIndex(db), top = q => search(ix, q)[0]?.id;
for (const [q, id] of [['貧溶媒晶析', 't-antisolvent'], ['pmi', 'b-metrics'], ['スケールアップ', 'l-scale'], ['logD', 'b-partition'], ['Urwin', 'R02'], ['クエンチ', 'l-quench'], ['希釈線', 'b-dilution'], ['Mack', 'R05']]) ok(top(q) === id ? [] : [String(top(q))], `検索「${q}」→ ${id}`);
const has2 = (m, t) => m.some(([s, on]) => on && s === t);
ok([search(ix, 'Moynihan').length > 10 ? '' : '著者名でカードが出ない', search(ix, '', {}).length ? '空で全件が出る' : '', search(ix, '', {ref: 'R05'}).every(d => d.refs.includes('R05')) && search(ix, '', {ref: 'R05'}).length > 5 ? '' : '論文で絞れない',
  search(ix, '溶解度', {sec: 'learn', domain: 'process'}).every(d => d.type === 'learn' && d.domain === 'process') ? '' : '重ねて絞れない',
  has2(marks('メタセタモール', 'めたせた'), 'メタセタ') && has2(marks('ＤＳＣとろ過', 'dsc 濾過'), 'ＤＳＣ') && has2(marks('ＤＳＣとろ過', 'dsc 濾過'), 'ろ過') ? '' : '元の字のまま印が付かない',
  ix.every(d => ['溶解度', '不純物'].every(w => { const t = snippet(d, w); return t.length && [...t.map(x => x[0]).join('')].length <= 74; })) ? '' : '抜粋が長い'].filter(Boolean), '検索の絞り込み・抜粋・印');
ok(db.sources.filter(s => !learn.some(c => c.links.includes(s.id))).map(s => s.id), 'どの文献にも学習カードがある');
console.log(bad ? `FAIL ${bad}件` : 'ALL OK'); process.exit(bad ? 1 : 0);
