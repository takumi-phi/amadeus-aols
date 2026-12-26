// 出題の順番と、自己判定の記録。画面には触れない（tests/study.mjs で試す）
const DAY = 864e5;
export const RATE = [['まだ', 0], ['あいまい', 1], ['説明できた', 2]];
const STEP = [2, 5, 12, 30, 60]; // 「説明できた」が続いた回数ごとの、次に出すまでの日数

// 記録は {カードid: {r: 判定, n: 続けて説明できた回数, due: 次に出す時刻}} だけ
export function rate(log, id, r, now) {
  const n = r === 2 ? (log[id]?.n || 0) + 1 : 0;
  const due = now + (r === 0 ? 10 * 6e4 : r === 1 ? DAY : STEP[Math.min(n, STEP.length) - 1] * DAY);
  return {...log, [id]: {r, n, due}};
}
// もう一度見る時期のもの → 初めてのもの（領域が続かないように混ぜる）→ 時期の早いもの
export function pick(cards, log, count, now, last) {
  const due = cards.filter(c => log[c.id] && log[c.id].due <= now).sort((a, b) => log[a.id].due - log[b.id].due);
  const later = cards.filter(c => log[c.id] && log[c.id].due > now).sort((a, b) => log[a.id].due - log[b.id].due);
  const groups = [...new Set(cards.map(c => c.domain))].map(d => cards.filter(c => c.domain === d && !log[c.id]));
  const fresh = []; while (groups.some(g => g.length)) for (const g of groups) if (g.length) fresh.push(g.shift());
  const all = [...due, ...fresh, ...later];
  if (all.length > count && all[0]?.id === last) all.push(all.shift()); // 直前の一枚を続けて出さない
  return all.slice(0, count).map(c => c.id);
}
// 保存された値は壊れていることがある。実在するカードの、正しい形の記録だけを残す
export function cleanLog(x, ids) {
  const out = {}; if (!x || typeof x !== 'object') return out;
  for (const id of ids) { const v = Object.hasOwn(x, id) && x[id]; if (v && [0, 1, 2].includes(v.r) && Number.isInteger(v.n) && v.n >= 0 && Number.isFinite(v.due)) out[id] = {r: v.r, n: v.n, due: v.due}; }
  return out;
}
export function cleanRun(x, ids) {
  if (!x || !Array.isArray(x.ids) || !x.ids.length || !x.ids.every(i => ids.includes(i)) || !Number.isInteger(x.i) || x.i < 0 || x.i >= x.ids.length) return null;
  return {ids: x.ids, i: x.i, res: Array.isArray(x.res) ? x.res.filter(r => [0, 1, 2].includes(r)).slice(0, x.i) : []};
}
