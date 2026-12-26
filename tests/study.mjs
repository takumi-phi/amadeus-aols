// 出題順と記録の試験：node tests/study.mjs
import {rate, pick, cleanLog, cleanRun} from '../js/study.js';
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const C = [['a', 1], ['b', 1], ['c', 2], ['d', 2], ['e', 3]].map(([id, domain]) => ({id, domain})), DAY = 864e5, t = 1e12;
ok(pick(C, {}, 3, t).join() === 'a,c,e', '初めてのカードは領域を混ぜて出す');
ok(pick(C, {}, 9, t).length === 5, '枚数が足りなければあるだけ出す');
let l = rate({}, 'a', 0, t); ok(!pick(C, l, 4, t).includes('a') && pick(C, l, 1, t + 11 * 6e4)[0] === 'a', '「まだ」は10分後から先頭に出る');
l = rate({}, 'a', 1, t); ok(pick(C, l, 1, t + DAY)[0] === 'a', '「あいまい」は翌日に出る');
l = rate(rate({}, 'a', 2, t), 'a', 2, t); ok(l.a.n === 2 && l.a.due === t + 5 * DAY, '説明できた回数が続くと間隔が延びる');
l = rate(l, 'a', 1, t); ok(l.a.n === 0, 'あいまいに戻ると数え直す');
let x = {}; for (let i = 0; i < 9; i++) x = rate(x, 'a', 2, t); ok(x.a.due === t + 60 * DAY, '間隔は60日で止まる');
ok(pick(C, rate({}, 'a', 0, t - DAY), 1, t, 'a')[0] !== 'a', '直前の一枚を続けて出さない');
ok(pick(C.slice(0, 1), rate({}, 'a', 0, t), 1, t, 'a')[0] === 'a', '一枚しかなければ同じものを出す');
const ids = C.map(c => c.id);
ok(JSON.stringify(cleanLog({a: {r: 9, n: 0, due: 1}, b: {r: 1, n: 0, due: 1}, zz: {r: 1, n: 0, due: 1}, c: null}, ids)) === '{"b":{"r":1,"n":0,"due":1}}', '壊れた記録と、なくなったカードを捨てる');
ok(!cleanLog(null, ids).a && !cleanRun({ids: ['zz'], i: 0}, ids) && !cleanRun({ids: ['a'], i: 1}, ids) && !cleanRun(null, ids) && cleanRun({ids: ['a', 'b'], i: 1, res: [2]}, ids).i === 1, '途中のセットは、正しいものだけ再開する');
console.log(bad ? `FAIL ${bad}件` : 'ALL OK'); process.exit(bad ? 1 : 0);
