import {buildIndex, search, marks, snippet} from './search.js';
import {RATE, rate, pick, cleanLog, cleanRun} from './study.js';
export const VERSION = '0.5.0';

const $ = s => document.querySelector(s), main = $('#main');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fine = matchMedia('(hover:hover) and (pointer:fine)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const wait = ms => new Promise(r => setTimeout(r, ms));
const SEC = {learn: '学習', basis: '基礎知識', apply: '応用', source: '文献'};
const TYPE = {compare: '選択・比較', phenomenon: '現象・診断', tech: '技術'};
const EV = {lit: '文献', inf: '推論', unv: '未検証'};
const READ = {full: '本文確認', partial: '本文の一部を確認', abstract: '要旨のみ確認', none: '未読'};
const MENU = [
  ['learn', 'LEARN', '学習：問いから理解を進める'],
  ['basis', 'BASIS', '基礎知識：定義・式・限界を引く'],
  ['apply', 'APPLY', '応用：選ぶ・原因を絞る'],
  ['sources', 'SOURCES', '根拠にした公開文献'],
];
let db, index, ids, query = '', find = {sec: '', domain: '', ref: ''}, fromSearch = false, domain = '', path = [], open = false, searchTop = 0;

// 端末に残すのはカードの判定と、途中のセットだけ。保存できない端末でも、その場では動く
const KEY = 'amadeus-aols.v1', THEME = 'amadeus-aols.theme';
let log = {}, run = null, last = '', saved = true;
function load() {
  let x = {}; try { x = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { }
  log = cleanLog(x.log, ids); run = cleanRun(x.run, ids); last = ids.includes(x.last) ? x.last : '';
}
function save() { try { localStorage.setItem(KEY, JSON.stringify({log, run, last})); saved = true; } catch { saved = false; } }

const card = id => db.cards.find(c => c.id === id), source = id => db.sources.find(s => s.id === id), dom = id => db.domains.find(d => d.id === id);
const cites = (c, id) => c.links.includes(id) || c.sections.some(x => x.items?.some(i => i.src === id));
const learnCards = () => db.cards.filter(c => c.sec === 'learn');
const by = s => `${s.authors.split(',')[0]} ${s.year}`;
const link = id => { const c = card(id), s = source(id); return c ? `<a class="chip" href="#card-${c.id}"><small>${SEC[c.sec]}</small>${esc(c.name)}</a>` : `<a class="chip" href="#source-${s.id}"><small>文献</small>${esc(by(s))}</a>`; };
const links = l => l.length ? `<div class="chips">${l.map(link).join('')}</div>` : '';
const ev = e => `<span class="ev ev-${e}">${EV[e]}</span>`;
const fact = i => `<li>${ev(i.e)}<div>${esc(i.t)}${i.src ? ` <a class="cite" href="#source-${i.src}">${esc(by(source(i.src)))}・${esc(i.at)}</a>` : ''}</div></li>`;
const facts = l => `<ul class="facts">${l.map(fact).join('')}</ul>`;
const section = s => `<h2>${esc(s.h)}</h2>` + (s.items ? facts(s.items)
  : `<p class="small">${ev(s.e)}</p><div class="cmp">${s.rows.map(([n, ...v]) => `<section><h3>${esc(n)}</h3><dl>${v.map((t, i) => `<dt>${esc(s.cols[i])}</dt><dd>${esc(t)}</dd>`).join('')}</dl></section>`).join('')}</div>`);
const mark = id => log[id] ? `<span class="mk mk-${log[id].r}">${RATE[log[id].r][0]}</span>` : '';
const row = c => `<li><a href="#card-${c.id}">${esc(c.name)}${c.en ? `<small>${esc(c.en)}</small>` : ''}</a><p>${esc(c.q || c.summary)}</p><span class="tags"><span class="tag">${esc(dom(c.domain).name)}</span>${c.type ? `<span class="tag">${TYPE[c.type]}</span>` : ''}${mark(c.id)}</span></li>`;
const rows = l => l.length ? `<ul class="list cards">${l.map(row).join('')}</ul>` : '<p class="muted">この領域のカードは、まだない。</p>';

function menu() {
  const go = run ? `<div class="resume"><button class="primary" data-resume>続きから<small>${run.ids.length}枚のうち${run.i + 1}枚目</small></button><button data-drop>やめて選び直す</button></div>`
    : `<div class="counts">${[1, 3, 5].map(n => `<button class="count${n === 3 ? ' primary' : ''}" data-start="${n}"><b>${n}</b>枚</button>`).join('')}</div>`;
  return `<section class="now"><p class="lead">いまのすき間に</p>${go}<p class="small muted">途中で閉じても、続きから始められる。</p></section>
  <a class="btnl wide" href="#search"><b>SEARCH</b><span>言葉・領域・論文からカードを探す</span></a>
  <div id="menu" class="branches">${MENU.map(([id, t, d]) => `<button class="branch" data-go="${id}"><b>${t}</b><span>${d}</span></button>`).join('')}</div>`;
}
// ---- 検索 ----
const TRY = ['固溶体', '溶解度', '水素結合', '収率', 'Urwin'];
const opt = (v, t, on) => `<option value="${esc(v)}"${v === on ? ' selected' : ''}>${esc(t)}</option>`;
const lit = l => l.map(([t, on]) => on ? `<mark>${esc(t)}</mark>` : esc(t)).join('');
const searchView = () => `<h1>SEARCH</h1><div class="search"><input id="q" type="search" placeholder="言葉を入れる（日本語・英語）" aria-label="日本語か英語で全体を検索" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" value="${esc(query)}"></div>
  <div class="seg" role="group" aria-label="種類で絞る">${[['', 'すべて'], ...Object.entries(SEC)].map(([k, t]) => `<button data-sec="${k}" aria-pressed="${find.sec === k}">${t}</button>`).join('')}</div>
  <div class="two"><div><label class="fl" for="fd">対象領域</label><select id="fd">${opt('', 'すべて', find.domain)}${db.domains.map(d => opt(d.id, d.name, find.domain)).join('')}</select></div>
  <div><label class="fl" for="fr">根拠の論文</label><select id="fr">${opt('', 'すべて', find.ref)}${db.sources.map(s => opt(s.id, by(s), find.ref)).join('')}</select></div></div>
  <div id="results" class="results" aria-live="polite"></div>`;
function results() {
  const on = !!query.trim() || Object.values(find).some(Boolean), hits = search(index, query, find);
  for (const b of document.querySelectorAll('[data-sec]')) b.setAttribute('aria-pressed', b.dataset.sec === find.sec);
  $('#results').innerHTML = !on ? `<p class="muted">たとえば</p><div class="chips">${TRY.map(t => `<button data-try="${t}">${t}</button>`).join('')}</div>`
    : `<p class="small muted count-line">${hits.length}件${Object.values(find).some(Boolean) ? '　<button data-clear>絞り込みを外す</button>' : ''}</p>` + (hits.length ? hits.map(h => `<a href="#${h.type === 'source' ? 'source' : 'card'}-${h.id}" data-hit><span class="k">${SEC[h.type]}</span><span class="l">${lit(marks(h.title, query))}</span><span class="s">${lit(snippet(h, query))}</span></a>`).join('')
    : '<p class="none">見つからない。語を減らすか、別の言い方や英語でも試せる。</p>');
}

// ---- 一枚ずつの学習 ----
function study() {
  if (!run) return '<h1>STUDY</h1><p>いまは出しているカードがない。</p><p><a class="btnl" href="#menu">枚数を選ぶ</a></p>';
  if (run.i >= run.ids.length) return done();
  const c = card(run.ids[run.i]), why = c.sections.find(s => s.h === 'なぜか');
  return `<div class="prog" role="progressbar" aria-label="進み具合" aria-valuemin="0" aria-valuemax="${run.ids.length}" aria-valuenow="${run.i}">${run.ids.map((_, i) => `<i class="${i < run.i ? 'on' : i === run.i ? 'at' : ''}"></i>`).join('')}</div>
  <article class="step" id="step" tabindex="-1"><p class="kind">${esc(dom(c.domain).name)}　${run.i + 1} / ${run.ids.length}</p><h1 class="q">${esc(c.q)}</h1>
  ${open ? `<div class="ans"><p class="sum">${esc(c.a.t)}</p><p class="small">${ev(c.a.e)}</p>${why ? `<h2>なぜか</h2>${facts(why.items)}` : ''}<p><a class="btnl" href="#card-${c.id}">カード全体を読む</a></p></div>`
    : '<p class="how">頭の中で説明してみてから、答えを開く。</p>'}</article>
  ${open ? `<div class="rate" role="group" aria-label="自分の言葉で説明できたか">${RATE.map(([t, r]) => `<button data-rate="${r}"><kbd>${r + 1}</kbd>${t}</button>`).join('')}</div>` : '<div class="rate one"><button class="primary" data-open><kbd>Space</kbd>答えを開く</button></div>'}
  ${saved ? '' : '<p class="note">この端末には記録を残せない。閉じると、最初からになる。</p>'}`;
}
function done() {
  const again = run.ids.filter((_, i) => run.res[i] !== 2);
  return `<h1>ここまで</h1><p class="sum">${run.ids.length}枚を見た。</p><ul class="list cards">${run.ids.map(id => row(card(id))).join('')}</ul>
  ${again.length ? '<p class="muted">「まだ」と「あいまい」は、早めにもう一度出る。</p>' : ''}
  <div class="actions"><button class="primary" data-start="1">もう1枚</button><a class="btnl" href="#menu" data-finish>終える</a></div>`;
}
function start(n, src) { run = {ids: pick(src ? learnCards().filter(c => cites(c, src)) : learnCards(), log, n, Date.now(), last), i: 0, res: []}; open = false; save(); location.hash === '#study' ? redraw() : location.hash = 'study'; }
function answer(r) {
  const id = run.ids[run.i]; log = rate(log, id, r, Date.now()); last = id; run = {...run, i: run.i + 1, res: [...run.res, r]}; open = false;
  const keep = run; if (run.i >= run.ids.length) run = null; save(); run = keep; redraw(); // 終わったセットは保存しない
}

// ---- 一覧とカード ----
const LEAD = {learn: '問いを一つ選んで読む。一枚に論点は一つ。', basis: '理論の本文はここだけに置き、ほかのカードから参照する。', apply: '方法を選ぶ。起きている現象の原因を絞る。'};
function list(sec) {
  const l = db.cards.filter(c => c.sec === sec);
  return `<h1>${sec.toUpperCase()}</h1><p class="lead2">${LEAD[sec]}</p>${sec === 'apply' ? '<p><a class="btnl" href="#diagnose">晶析で残る不純物を診断する</a></p>' : ''}
  <label class="fl" for="dom">対象領域</label><select id="dom"><option value="">すべて（${l.length}）</option>${db.domains.map(d => `<option value="${d.id}"${d.id === domain ? ' selected' : ''}>${esc(d.name)}（${l.filter(c => c.domain === d.id).length}）</option>`).join('')}</select>
  ${domain ? `<p class="note">${esc(dom(domain).q)}。</p>` : ''}${rows(l.filter(c => !domain || c.domain === domain))}`;
}
function cardView(id) {
  const c = card(id); if (!c) return missing();
  const back = db.cards.filter(x => x.id !== id && x.links.includes(id) && !c.links.includes(x.id)).map(x => x.id), inRun = run && run.i < run.ids.length;
  return `<a class="back" href="#${fromSearch ? 'search' : inRun ? 'study' : c.sec}">‹ ${fromSearch ? '検索結果へ' : inRun ? '学習に戻る' : '一覧へ'}</a><p class="kind">${SEC[c.sec]}・${esc(dom(c.domain).name)}${c.type ? '・' + TYPE[c.type] : ''}</p><h1 class="nm">${esc(c.name)}</h1>
  ${c.q ? `<p class="ask">${esc(c.q)}</p><p class="sum">${esc(c.a.t)}</p><p class="small">${ev(c.a.e)} ${mark(id)}</p>` : `<p class="en">${esc(c.en)}</p><p class="sum">${esc(c.summary)}</p>`}
  ${c.review === 'draft' ? '<p class="note">下書き。起案者の確認はまだ済んでいない。</p>' : ''}
  ${c.sections.map(section).join('')}${c.links.length + back.length ? `<h2>つながり</h2>${links([...c.links, ...back])}` : ''}`;
}
function diagnose() {
  const f = db.flow, at = path.length ? path.at(-1).to : f.start, n = f.nodes[at], s = source(f.src);
  return `<a class="back" href="#apply">‹ 応用へ</a><h1 class="nm">不純物の診断</h1><p class="lead2">晶析しても不純物が残るとき、どこに残っているかを順に切り分ける。</p>
  ${path.length ? `<ol class="trail">${path.map((p, i) => `<li><button data-back="${i}">${p.jump ? '現象から開始' : esc(f.nodes[p.from].q)}<b>${esc(p.label)}</b></button></li>`).join('')}</ol>` : ''}
  <section class="step" id="step" tabindex="-1">${n.q ? `<p class="kind">${n.stage}</p><h2 class="q">${esc(n.q)}</h2><p class="how">${esc(n.how)}</p><div class="answers">${n.a.map(([t], i) => `<button data-answer="${i}">${esc(t)}</button>`).join('')}</div>`
    : `<p class="kind">いちばん疑わしいもの</p><h2 class="q">${esc(n.r)}</h2>${facts([n])}${links(n.links)}<div class="actions"><button data-restart>最初からやり直す</button></div>`}</section>
  <p class="note">仮説を立てるための手順で、結論ではない。複数の機構が重なることもある。手順と目安の出典は <a href="#source-${s.id}">Urwin ほか ${s.year}</a>（医薬品のモデル系4例、4 mL規模）。</p>
  ${path.length ? '' : `<h2>気づいた現象から始める</h2><ul class="list symptoms">${db.symptoms.map((x, i) => `<li><button data-symptom="${i}"><b>${esc(x.t)}</b><span>${ev('inf')}まず疑う：${esc(x.mech)}</span><span>最初の試験：${esc(x.test)}</span></button></li>`).join('')}</ul>`}`;
}
const sources = () => `<h1>SOURCES</h1><ul class="list srcs">${db.sources.map(s => `<li><a href="#source-${s.id}">${esc(s.title)}</a><p>${esc(s.authors.split(';')[0])}${s.authors.includes(';') ? ' ほか' : ''}　${s.year}　／　${READ[s.read]}</p></li>`).join('')}</ul>`;
function sourceView(id) {
  const s = source(id); if (!s) return missing();
  const used = db.cards.filter(c => cites(c, id)), q = used.filter(c => c.sec === 'learn');
  return `<a class="back" href="#${fromSearch ? 'search' : 'sources'}">‹ ${fromSearch ? '検索結果へ' : '一覧へ'}</a><p class="kind">文献</p><h1 class="nm">${esc(s.title)}</h1><p class="en">${esc(s.authors)}</p><p class="en"><i>${esc(s.journal)}</i></p><p>${esc(s.note)}</p><p class="small muted">${esc(s.access)}　／　${READ[s.read]}</p>
  <div class="actions"><a class="btnl" href="https://doi.org/${esc(s.doi)}" target="_blank" rel="noopener noreferrer">DOIを開く</a>${s.open ? `<a class="btnl" href="${esc(s.open)}" target="_blank" rel="noopener noreferrer">公開版を読む</a>` : ''}</div>${q.length ? `<h2>この論文から学ぶ</h2><div class="actions">${[...new Set([Math.min(3, q.length), q.length])].map((n, i) => `<button${i ? '' : ' class="primary"'} data-start="${n}" data-src="${id}">${n === q.length ? `全部（${n}枚）` : n + '枚'}</button>`).join('')}</div>${run && run.i < run.ids.length ? '<p class="small muted">始めると、途中のセットは入れ替わる。判定の記録は残る。</p>' : ''}` : ''}${used.length ? `<h2>この論文を使うカード（${used.length}）</h2>${rows(used)}` : ''}`;
}
const about = () => `<h1>ABOUT</h1><p>有機合成を、原料から単離・評価までの一つの工程として学ぶためのカード集。</p>
  <h2>根拠の印</h2><ul class="facts"><li>${ev('lit')}<div>出典の文献に書いてあること。該当箇所を付ける。</div></li><li>${ev('inf')}<div>文献や原理からの当てはめ。</div></li><li>${ev('unv')}<div>出典をまだ付けていないか、確かめていないこと。</div></li></ul>
  <h2>使うときの約束</h2><p>ここにあるのは公開情報と一般的な原理だけ。操作条件の推奨ではない。実際の作業は、所属先の規程、SDS、リスク評価、担当者の確認に従う。</p>
  <h2>端末に残るもの</h2><p>カードの判定（まだ・あいまい・説明できた）、次に出す時期、途中のセット、選んだ表示だけを、このブラウザの中に残す。ほかの端末とは共有されない。検索の言葉と診断の答えは残さない。どれも外へは送らない。配信元には、通常のアクセス記録が残ることがある。</p>
  <div class="actions" id="wipe"><button class="danger" data-ask>この端末の記録を消す</button></div>
  <p class="small muted">v${VERSION}　／　知識の改訂日 ${esc(db.revised)}</p>`;
const missing = () => '<h1>見つからない</h1><p>このカードはないか、名前が変わっている。</p><p><a class="btnl" href="#menu">メニューへ</a></p>';

const tabOf = (k, id) => k === 'card' ? card(id)?.sec : ({source: 'sources', study: 'learn', diagnose: 'apply'}[k] || k);
function draw(focus) {
  const [k, ...r] = (location.hash.slice(1) || 'menu').split('-'), id = r.join('-');
  if (k !== 'card' && k !== 'source') fromSearch = false; // 検索から開いたカードだけ、検索結果へ戻す
  if (k !== 'study' && k !== 'card' && k !== 'source' && run && run.i >= run.ids.length) run = null;
  const f = {menu, search: searchView, study, learn: () => list('learn'), basis: () => list('basis'), apply: () => list('apply'), card: () => cardView(id), diagnose, sources, source: () => sourceView(id), about};
  main.innerHTML = `<section class="screen${focus ? ' entering' : ''}" data-screen="${esc(k)}">${(Object.hasOwn(f, k) ? f[k] : missing)()}</section>`;
  if (k === 'search') results();
  for (const a of document.querySelectorAll('#tabs a, #find')) a.getAttribute('href') === '#' + tabOf(k, id) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  if (focus) { scrollTo(0, k === 'search' ? searchTop : 0); (k === 'search' && !query && fine.matches ? $('#q') : main).focus({preventScroll: true}); }
}
const redraw = () => { draw(); ($('#step') || main).focus({preventScroll: true}); scrollTo({top: 0}); };
// 一つを選ぶと、その枝だけが残ってから画面が替わる（A-UI-02）
async function resolve(b) {
  const box = b.parentElement; if (box.classList.contains('resolving')) return;
  box.classList.add('resolving'); b.classList.add('chosen');
  await wait(calm.matches ? 80 : 380);
  if (b.isConnected) location.hash = b.dataset.go;
}
main.addEventListener('click', e => {
  if (e.target.closest('[data-hit]')) { fromSearch = true; searchTop = scrollY; }
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.go) resolve(b);
  else if (d.start) start(+d.start, d.src);
  else if ('sec' in d) { find.sec = d.sec; results(); }
  else if (d.try) { query = $('#q').value = d.try; results(); $('#q').focus(); }
  else if ('clear' in d) { find = {sec: '', domain: '', ref: ''}; draw(); $('#q').focus(); }
  else if ('resume' in d) { open = false; location.hash = 'study'; }
  else if ('drop' in d) { run = null; save(); draw(); $('.count').focus(); }
  else if ('open' in d) { open = true; draw(); $('#step').focus({preventScroll: true}); }
  else if (d.rate) answer(+d.rate);
  else if (d.answer) { const from = path.length ? path.at(-1).to : db.flow.start, [label, to] = db.flow.nodes[from].a[d.answer]; path.push({from, label, to}); redraw(); }
  else if (d.symptom) { const s = db.symptoms[d.symptom]; path = [{jump: true, label: s.t, to: s.node}]; redraw(); }
  else if (d.back) { path = path.slice(0, +d.back); redraw(); }
  else if ('restart' in d) { path = []; redraw(); }
  else if ('ask' in d) { $('#wipe').innerHTML = '<p>判定と途中のセットがすべて消える。元に戻せない。</p><button class="danger" data-wipe>消す</button><button data-keep>やめる</button>'; $('[data-keep]').focus(); }
  else if ('keep' in d) draw();
  else if ('wipe' in d) { log = {}; run = null; last = ''; let ok = true; try { localStorage.removeItem(KEY); } catch { ok = false; } $('#wipe').innerHTML = `<p role="status">${ok ? '消した。' : '消せなかった。ブラウザの設定から消す。'}</p>`; }
});
main.addEventListener('input', e => { if (e.target.id === 'q') { query = e.target.value; searchTop = 0; results(); } });
main.addEventListener('change', e => { if (e.target.id === 'dom') { domain = e.target.value; draw(); $('#dom').focus(); } else if (e.target.id === 'fd') { find.domain = e.target.value; results(); } else if (e.target.id === 'fr') { find.ref = e.target.value; results(); } });
// 職場のPCでは、キーボードだけでも進められる。「/」はどの画面からでも検索
addEventListener('keydown', e => {
  if (!db || e.key !== '/' || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,select')) return;
  e.preventDefault(); if (location.hash === '#search') $('#q').focus(); else { location.hash = 'search'; addEventListener('hashchange', () => $('#q')?.focus(), {once: true}); }
});
addEventListener('keydown', e => {
  if (!db || !$('[data-screen=study]') || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('a,button,input,select')) return;
  if (e.key === ' ' && $('[data-open]')) { e.preventDefault(); $('[data-open]').click(); }
  else if (/^[123]$/.test(e.key)) $(`[data-rate="${e.key - 1}"]`)?.click();
});
addEventListener('hashchange', () => db && draw(true));

async function splash() {
  try { if (sessionStorage.getItem('amadeus-aols.splash')) return; sessionStorage.setItem('amadeus-aols.splash', '1'); } catch { }
  const s = $('#splash'); s.hidden = false;
  await Promise.race([wait(calm.matches ? 400 : 1900), new Promise(r => { s.addEventListener('pointerdown', r, {once: true}); addEventListener('keydown', r, {once: true}); })]);
  s.classList.add('out'); await wait(calm.matches ? 0 : 350); s.hidden = true;
}
// ---- 明るい・暗いの切り替え。選んだ表示だけを、別の鍵で端末に残す ----
const MODES = [['auto', '端末に合わせる', 'AUTO'], ['light', '明るい', 'LIGHT'], ['dark', '暗い', 'DARK']];
const night = matchMedia('(prefers-color-scheme: dark)');
let mode = 'auto';
try { const v = localStorage.getItem(THEME); if (MODES.some(([m]) => m === v)) mode = v; } catch { }
const SUN = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="4.4"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4L17 7M7 17l-1.6 1.6" stroke-linecap="round"/></svg>';
const MOON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M20 14.2A8.4 8.4 0 0 1 9.8 4a8.4 8.4 0 1 0 10.2 10.2Z" stroke-linejoin="round"/></svg>';
function theme() {
  const i = MODES.findIndex(([m]) => m === mode), dark = mode === 'auto' ? night.matches : mode === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const b = $('#theme'), next = MODES[(i + 1) % MODES.length];
  b.innerHTML = (dark ? MOON : SUN) + `<b>${mode === 'auto' ? 'AUTO' : MODES[i][2]}</b>`;
  b.title = `表示：${MODES[i][1]}。押すと「${next[1]}」に変える`;
  b.setAttribute('aria-label', b.title);
}
$('#theme').addEventListener('click', () => {
  mode = MODES[(MODES.findIndex(([m]) => m === mode) + 1) % MODES.length][0];
  try { localStorage.setItem(THEME, mode); } catch { }
  theme();
});
night.addEventListener('change', () => mode === 'auto' && theme());
theme();
$('#ver').textContent = 'v' + VERSION;
splash();
try {
  const r = await fetch('data/knowledge.json', {cache: 'no-cache'}); if (!r.ok) throw Error('knowledge.json ' + r.status);
  db = await r.json(); index = buildIndex(db); ids = learnCards().map(c => c.id); load(); draw();
} catch (e) { main.innerHTML = '<h1>起動できなかった</h1><p>通信を確かめて、開き直す。</p>'; console.error(e); }
