// 日英横断検索。端末の中だけで動く。検索語は URL にも保存先にも残さない
export const norm = s => String(s ?? '').normalize('NFKC').toLowerCase()
  .replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)) // カタカナ→ひらがな
  .replace(/ろ過/g, '濾過').replace(/[‐‑–—−-]/g, ' ').replace(/\s+/g, ' ').trim();
const words = s => s.items ? [s.h, ...s.items.map(i => i.t)] : [s.h, ...s.cols, ...s.rows.flat()];

export function buildIndex(db) {
  return [
    ...db.cards.map(c => ({type: c.sec, id: c.id, title: c.name, sub: c.q || c.en,
      a: norm([c.name, c.en].join(' ')), b: norm((c.aliases || []).join(' ')),
      c: norm([c.q, c.a?.t, c.summary, db.domains.find(d => d.id === c.domain)?.name, ...c.sections.flatMap(words)].join(' '))})),
    ...db.sources.map(s => ({type: 'source', id: s.id, title: s.title, sub: `${s.authors} ${s.year}`,
      a: norm(s.title), b: norm([s.id, s.authors, s.year, s.doi].join(' ')), c: norm([s.journal, s.note].join(' '))})),
  ];
}
// すべての語を含むものだけを、題名＞別名＞本文の順に並べる
export function search(index, query) {
  const words = norm(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  return index.map(d => {
    let score = 0;
    for (const w of words) { const s = (d.a.includes(w) && 6) + (d.b.includes(w) && 4) + (d.c.includes(w) && 1); if (!s) return null; score += s; }
    return {...d, score};
  }).filter(Boolean).sort((x, y) => y.score - x.score);
}
