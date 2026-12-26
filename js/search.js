// 日英横断検索。端末の中だけで動く。検索語は URL にも保存先にも残さない
const one = c => c.normalize('NFKC').toLowerCase().replace(/[\u30a1-\u30f6]/g, k => String.fromCharCode(k.charCodeAt(0) - 0x60)) // カタカナ→ひらがな
  .replace(/[‐‑–—−-]/g, ' ');
export const norm = s => one(String(s ?? '').normalize('NFKC')).replace(/ろ過/g, '濾過').replace(/\s+/g, ' ').trim();
const lines = s => s.items ? s.items.map(i => i.t) : s.rows.map(r => r.join('　'));

export function buildIndex(db) {
  const src = id => db.sources.find(s => s.id === id), by = id => { const s = src(id); return s ? `${s.authors.split(',')[0]} ${s.year}` : ''; };
  return [
    ...db.cards.map(c => {
      const refs = [...new Set([...c.links.filter(src), ...c.sections.flatMap(s => (s.items || []).map(i => i.src).filter(Boolean))])];
      const text = [c.q, c.a?.t, c.summary, ...c.sections.flatMap(lines)].filter(Boolean);
      return {type: c.sec, id: c.id, domain: c.domain, refs, title: c.name, sub: c.q || c.summary, text,
        a: norm([c.name, c.en].join(' ')), b: norm((c.aliases || []).join(' ')),
        c: norm([...text, db.domains.find(d => d.id === c.domain)?.name, ...c.sections.map(s => s.h), ...refs.map(by)].join(' '))};
    }),
    ...db.sources.map(s => ({type: 'source', id: s.id, domain: '', refs: [s.id], title: s.title, sub: `${s.authors} ${s.year}`, text: [s.note],
      a: norm(s.title), b: norm([s.id, s.authors, s.year, s.doi].join(' ')), c: norm([s.journal, s.note].join(' '))})),
  ];
}
const split = q => norm(q).split(' ').filter(Boolean);
// すべての語を含むものだけを、題名＞別名＞本文の順に並べる。語がなければ、絞り込みだけを効かせる
export function search(index, query, {sec = '', domain = '', ref = ''} = {}) {
  const words = split(query);
  if (!words.length && !sec && !domain && !ref) return [];
  return index.filter(d => (!sec || d.type === sec) && (!domain || d.domain === domain) && (!ref || d.refs.includes(ref))).map(d => {
    let score = 0;
    for (const w of words) { const s = (d.a.includes(w) && 6) + (d.b.includes(w) && 4) + (d.c.includes(w) && 1); if (!s) return null; score += s; }
    return {...d, score};
  }).filter(Boolean).sort((x, y) => y.score - x.score);
}
// 元の文字のまま、一致した所を分けて返す：[[文字列, 一致したか], …]
export function marks(text, query) {
  const raw = [...String(text ?? '')], flat = [], at = [];
  raw.forEach((ch, i) => { for (const k of one(ch)) { flat.push(k); at.push(i); } });
  const s = flat.join('').replace(/ろ過/g, '濾過'), on = raw.map(() => false);
  for (const w of split(query)) for (let p = s.indexOf(w); p >= 0; p = s.indexOf(w, p + w.length)) for (let k = p; k < p + w.length; k++) on[at[k]] = true;
  const out = []; raw.forEach((ch, i) => { const l = out.at(-1); l && l[1] === on[i] ? l[0] += ch : out.push([ch, on[i]]); });
  return out;
}
// 一致した所のまわりだけを抜き出す。本文になければ、カードの問い（要約）を出す
export function snippet(d, query, size = 72) {
  const words = split(query), n = t => words.filter(w => norm(t).includes(w)).length;
  const best = words.length ? d.text.reduce((x, t) => n(t) > n(x) ? t : x, '') : '', t = best || d.sub;
  const chars = [...t]; if (chars.length <= size) return marks(t, query);
  let p = 0; for (const [s, hit] of marks(t, query)) { if (hit) break; p += [...s].length; }
  if (p >= chars.length) p = 0;
  const from = Math.max(0, Math.min(p - 20, chars.length - size)), to = Math.min(chars.length, from + size);
  return marks((from ? '…' : '') + chars.slice(from, to).join('') + (to < chars.length ? '…' : ''), query);
}
