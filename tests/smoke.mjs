// 画面の試験：node tests/smoke.mjs（公開版は URL=https://… node tests/smoke.mjs）
import http from 'node:http'; import {readFileSync, existsSync} from 'node:fs'; import path from 'node:path'; import {chromium} from 'playwright';
const ROOT = path.resolve(import.meta.dirname, '..'), T = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json'};
const srv = http.createServer((q, r) => { const u = new URL(q.url, 'http://x').pathname, f = path.join(ROOT, u === '/' ? 'index.html' : u); if (!f.startsWith(ROOT + path.sep) || !existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', T[path.extname(f)] || 'text/plain'); r.end(readFileSync(f)); });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = process.env.URL || `http://127.0.0.1:${srv.address().port}/`;
const db = JSON.parse(readFileSync(path.join(ROOT, 'data/knowledge.json'), 'utf8')), KEY = 'amadeus-aols.v1';
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const b = await chromium.launch(), ctx = await b.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, locale: 'ja-JP', colorScheme: 'dark'}), p = await ctx.newPage(), errs = [], reqs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
p.on('request', q => { reqs.push(q.url()); if (!q.url().startsWith(url) && !/^(blob|data):/.test(q.url())) errs.push('外部 ' + q.url()); });
const go = async h => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForSelector(`[data-screen="${h.split('-')[0]}"]`); };
const store = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
const contrast = pg => pg.evaluate(() => {
  const px = s => s.match(/[\d.]+/g).map(Number), lum = c => { const f = v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const over = (c, bg) => c.length < 4 || c[3] === 1 ? c : c.map((v, i) => v * c[3] + bg[i] * (1 - c[3]));
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const bg = px(getComputedStyle(document.body).backgroundColor), bad = [];
  const back = e => { for (let n = e; n; n = n.parentElement) { const c = px(getComputedStyle(n).backgroundColor); if (c.length < 4 || c[3] > 0) return over(c, bg); } return bg; };
  for (const e of document.querySelectorAll('body *')) {
    const s = getComputedStyle(e), t = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (!t || !e.offsetHeight || s.visibility === 'hidden' || +s.opacity === 0) continue;
    const r = ratio(over(px(s.color), back(e)), back(e)), need = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && +s.fontWeight >= 700) ? 3 : 4.5;
    if (r < need) bad.push(`${e.className || e.tagName}「${e.textContent.trim().slice(0, 10)}」${r.toFixed(1)}`);
  }
  return [...new Set(bad)];
});
const fit = async n => {
  const out = [];
  for (const w of [320, 390, 768, 1280]) { await p.setViewportSize({width: w, height: 844}); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) out.push(`幅${w}で${o}pxはみ出す`);
    out.push(...await p.evaluate(() => [...document.querySelectorAll('button,.tabs a,.chip,.btnl,.back,.brand,.foot a,input,select')].filter(e => e.offsetHeight && (e.offsetHeight < 43.5 || /INPUT|SELECT/.test(e.tagName) && parseFloat(getComputedStyle(e).fontSize) < 16)).map(e => '小さい：' + (e.id || e.textContent.trim())))); }
  await p.setViewportSize({width: 390, height: 844}); ok(!out.length, `${n}：はみ出しなし・44px・16px ${[...new Set(out)].join(' / ')}`);
};

await p.goto(url); ok(await p.isVisible('#splash'), '起動演出が出る'); await p.locator('#splash').click(); await p.waitForSelector('#splash', {state: 'hidden'});
await p.waitForSelector('.branch'); await fit('MENU');
ok(await p.evaluate(() => document.querySelector('.counts').getBoundingClientRect().bottom < innerHeight / 2), '枚数の選択が画面の上半分にある');

// 学習：問い → 答え → 判定 → 中断 → 続き → 終わり
await p.click('[data-start="3"]'); await p.waitForSelector('[data-screen=study]');
const q1 = await p.textContent('h1.q'); ok(!await p.locator('.ans').count() && !await p.locator('[data-rate]').count(), '先に問いだけが出る'); await fit('問い');
await p.click('[data-open]'); ok(await p.locator('.ans .ev').count() >= 2 && await p.locator('[data-rate]').count() === 3, '答えに根拠の印が付き、判定が3つ出る'); await fit('答え');
await p.click('text=カード全体を読む'); await p.waitForSelector('[data-screen=card]'); await p.click('.back'); await p.waitForSelector('[data-screen=study]'); ok(await p.textContent('h1.q') === q1, 'カード全体を読んでも、同じ問いに戻る');
await p.click('[data-rate="0"]'); const q2 = await p.textContent('h1.q'); ok(q2 !== q1 && !await p.locator('.ans').count(), '判定すると次の問いへ進む');
await p.reload(); await p.waitForSelector('[data-screen=study]'); ok(await p.textContent('h1.q') === q2, '閉じて開き直しても続きから始まる');
await go('menu'); ok((await p.textContent('[data-resume]')).includes('2枚目'), 'メニューに「続きから」が出る'); await fit('続きから');
await p.click('[data-resume]'); await p.waitForSelector('[data-screen=study]');
for (const r of [1, 2]) { await p.click('[data-open]'); await p.click(`[data-rate="${r}"]`); }
ok((await p.textContent('h1')) === 'ここまで' && await p.locator('.mk').count() === 3, '終わりに、見た3枚と判定が並ぶ'); await fit('終わり');
const s1 = await store(); ok(Object.keys(s1).sort().join() === 'last,log,run' && Object.keys(s1.log).length === 3 && s1.run === null && Object.values(s1.log).every(v => Object.keys(v).join() === 'r,n,due'), '残すのは判定と時期だけ');
await p.click('[data-start="1"]'); ok(!Object.keys(s1.log).includes((await store()).run.ids[0]), 'もう1枚は、まだ見ていないものから出る');
await go('menu'); await p.click('[data-drop]'); ok(await p.locator('.counts').count() === 1 && (await store()).run === null, '途中のセットをやめられる');

// 検索：どの画面からも開け、絞り込め、結果へ戻れる
await go('learn'); await p.click('#find'); await p.waitForSelector('[data-screen=search]'); ok(await p.isVisible('#q') && await p.locator('[data-try]').count() > 2 && !await p.locator('[data-hit]').count(), 'どの画面からも検索を開ける'); await fit('検索');
await p.fill('#q', 'クエンチ'); ok((await p.locator('[data-hit]').first().textContent()).includes('反応を止める前'), '別名で見つかる');
await p.fill('#q', '<img src=x onerror=alert(1)>'); ok((await p.textContent('#results')).includes('見つからない') && !await p.locator('#results img').count(), '該当なしを伝え、記号を実行しない');
await p.fill('#q', '溶解度'); const n0 = await p.locator('[data-hit]').count(); ok(n0 > 5 && await p.locator('[data-hit] .s mark').count() > 3, '一致した所に印が付く'); await fit('検索結果');
await p.click('[data-sec=learn]'); await p.selectOption('#fr', 'R05'); const n1 = await p.locator('[data-hit]').count(); ok(n1 > 0 && n1 < n0 && (await p.locator('[data-hit] .k').allTextContents()).every(t => t === '学習'), '種類と論文で絞れる'); await fit('絞り込み');
await p.locator('[data-hit]').first().click(); await p.waitForSelector('[data-screen=card]'); await p.click('.back'); await p.waitForSelector('[data-screen=search]'); ok(await p.inputValue('#q') === '溶解度' && await p.locator('[data-hit]').count() === n1, 'カードから検索結果へ戻ると、言葉と絞り込みが残る');
await p.click('[data-clear]'); ok(await p.locator('[data-hit]').count() === n0, '絞り込みを外せる');
await p.fill('#q', '貧溶媒晶析'); await p.locator('[data-hit]').first().click(); await p.waitForSelector('h1.nm'); ok((await p.textContent('h1.nm')) === '貧溶媒晶析', '検索からカードへ移る');
ok(!reqs.some(u => /貧|%E8%B2%A7/i.test(u)) && !/貧|%E8/.test(p.url()) && await p.evaluate(() => !JSON.stringify([{...localStorage}, {...sessionStorage}]).includes('貧')), '検索語が URL・通信・保存先に残らない');

// 論文から学ぶ
await go('source-R03'); const all3 = db.cards.filter(c => c.sec === 'learn' && (c.links.includes('R03') || c.sections.some(s => s.items?.some(i => i.src === 'R03')))).map(c => c.id);
await p.locator('[data-src]').last().click(); await p.waitForSelector('[data-screen=study]'); ok((await store()).run.ids.slice().sort().join() === all3.sort().join(), `論文のカード${all3.length}枚だけで学べる`); await go('menu'); await p.click('[data-drop]');

// 全カード・一覧・文献
for (const c of db.cards) { await go('card-' + c.id); await p.waitForFunction(n => document.querySelector('h1.nm')?.textContent === n, c.name); const n = await p.locator('.facts li, .cmp section').count(), want = c.sections.flatMap(s => s.items || s.rows).length; if (n !== want) ok(false, `${c.name}：${want}件のうち${n}件しか出ない`); }
ok(true, `カード${db.cards.length}枚がすべて開く`);
await go('card-l-saturated'); await fit('学習カード'); ok((await p.textContent('.note')).includes('下書き'), '未確認のカードに下書きと出る');
await go('card-a-purify'); await fit('比較カード'); await go('card-b-partition'); await fit('基礎知識カード');
for (const s of ['learn', 'basis', 'apply']) { await go(s); ok(await p.locator('.list.cards li').count() === db.cards.filter(c => c.sec === s).length, `${s} に全件が並ぶ`); await fit(s); }
await go('learn'); await p.selectOption('#dom', 'workup'); ok(await p.locator('.list.cards li').count() === db.cards.filter(c => c.sec === 'learn' && c.domain === 'workup').length, '対象領域で絞れる'); await p.selectOption('#dom', '');
await go('source-R02'); ok(await p.locator('a[href^="https://doi.org/"]').count() === 1, '文献からDOIへ行ける'); await fit('文献'); await go('sources'); await fit('SOURCES');

// 診断
await go('diagnose'); await fit('診断'); const choose = t => p.locator('.answers button', {hasText: t}).click();
await choose('満たしていない'); await choose('見えない'); await choose('それ以下'); await choose('均一'); await choose('出なかった');
ok((await p.textContent('.step h2')) === '完全固溶体', '判別を最後までたどれる'); await p.locator('.trail button').nth(2).click(); ok((await p.textContent('.step .kind')) === 'Stage 4', '途中の段へ戻れる');
await go('nothing').catch(() => {}); ok((await p.textContent('#main')).includes('見つからない'), '存在しない画面でも止まらない');

// 記録を消す・壊れた記録
await go('about'); await fit('ABOUT'); await p.click('[data-ask]'); await p.click('[data-keep]'); ok(!!await store(), '消すのをやめられる'); await p.click('[data-ask]'); await p.click('[data-wipe]'); ok(await store() === null, '端末の記録を消せる');
await p.evaluate(k => localStorage.setItem(k, '{"log":{"l-ph":{"r":"x"}},"run":{"ids":["zz"],"i":7}}'), KEY); await go('menu'); await p.reload(); await p.waitForSelector('.counts'); ok(true, '壊れた記録でも開ける');

// 明るい・暗いの切り替え
await go('menu'); ok(await p.getAttribute('html', 'data-theme') === 'dark' && (await p.textContent('#theme')) === 'AUTO', '端末の設定（暗い）に従う');
ok(!(await contrast(p)).length, `暗い表示：文字が背景から浮く ${(await contrast(p)).join(' / ')}`);
await p.click('#theme'); ok(await p.getAttribute('html', 'data-theme') === 'light' && (await p.textContent('#theme')) === 'LIGHT', '押すと明るい表示になる');
for (const h of ['menu', 'search', 'learn', 'card-l-alpha', 'diagnose', 'sources', 'about']) { await go(h); const c = await contrast(p); if (c.length) ok(false, `明るい表示の ${h}：${c.join(' / ')}`); }
ok(true, '明るい表示：どの画面でも文字が背景から浮く'); await go('menu'); await fit('明るい表示');
ok((await p.evaluate(() => getComputedStyle(document.querySelector('.bar')).backgroundColor)).includes('246'), 'ヘッダーの帯も明るくなる');
await p.reload(); await p.waitForSelector('.branch'); ok(await p.getAttribute('html', 'data-theme') === 'light', '開き直しても、選んだ表示のまま');
ok(await p.evaluate(() => localStorage.getItem('amadeus-aols.theme')) === 'light' && !JSON.stringify(await store() || {}).includes('light'), 'カードの記録とは別の鍵に残す');
await p.click('#theme'); ok(await p.getAttribute('html', 'data-theme') === 'dark' && (await p.textContent('#theme')) === 'DARK', 'もう一度押すと暗い表示になる');
await p.click('#theme'); ok(await p.getAttribute('html', 'data-theme') === 'dark' && (await p.textContent('#theme')) === 'AUTO', '三度目で端末に合わせる状態に戻る');
await p.emulateMedia({colorScheme: 'light'});
ok(await p.waitForFunction(() => document.documentElement.dataset.theme === 'light', null, {timeout: 3000}).then(() => true, () => false), '端末の設定が変わると、その場で従う');
await p.emulateMedia({colorScheme: 'dark'});

// 職場PC：キーボードだけ、動きを減らす設定、保存できないブラウザ
const c2 = await b.newContext({viewport: {width: 1280, height: 800}, reducedMotion: 'reduce', colorScheme: 'light'}), k = await c2.newPage(); k.on('pageerror', e => errs.push(e.message));
await k.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('blocked'); }; Storage.prototype.getItem = () => { throw new Error('blocked'); }; });
await k.goto(url); await k.keyboard.press('Escape'); await k.waitForSelector('#splash', {state: 'hidden'});
await k.waitForSelector('.branch'); await k.keyboard.press('/'); await k.waitForSelector('[data-screen=search]'); await k.waitForFunction(() => document.activeElement?.id === 'q'); await k.keyboard.type('DSC'); ok(await k.locator('[data-hit]').count() > 2 && await k.inputValue('#q') === 'DSC', '「/」ですぐ検索できる'); await k.goBack(); await k.waitForSelector('.counts');
await k.locator('[data-start="1"]').focus(); await k.keyboard.press('Enter'); await k.waitForSelector('[data-screen=study]'); ok((await k.textContent('.note')).includes('記録を残せない'), '保存できないブラウザでは、そう伝える');
ok(await k.getAttribute('html', 'data-theme') === 'light' && (await k.textContent('#theme')) === 'AUTO', '保存できないブラウザでも、端末の設定（明るい）に従う');
await k.keyboard.press('Space'); await k.waitForSelector('.ans'); await k.keyboard.press('3'); ok((await k.textContent('h1')) === 'ここまで', 'キーボードだけで一枚終えられる');
ok(await k.evaluate(() => getComputedStyle(document.querySelector('.screen')).animationName) === 'none', '動きを減らす設定に従う');
ok(!errs.length, '画面のエラー・外部通信なし ' + errs.join(' / '));
await b.close(); srv.close(); console.log(bad ? `FAIL ${bad}件` : 'ALL OK'); process.exit(bad ? 1 : 0);
