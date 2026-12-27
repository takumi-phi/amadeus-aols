// US配列の置き換えの試験（検索欄）。打鍵と日本語変換はブラウザの内部命令で模す。実機の日本語入力そのものではない。細かい場合分けは Synthesis の tests/keys.js
import {chromium} from 'playwright';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname, join} from 'node:path';
const root = new URL('..', import.meta.url).pathname, T = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png'};
const server = http.createServer(async (q, r) => { const f = q.url.split('?')[0]; try { const b = await readFile(join(root, f === '/' ? 'index.html' : f)); r.writeHead(200, {'content-type': T[extname(f)] || 'text/html'}); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; }, url = `http://127.0.0.1:${server.address().port}/`;
const b = await chromium.launch(), c = await b.newContext({viewport: {width: 1200, height: 800}, reducedMotion: 'reduce'}), p = await c.newPage(), errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.addInitScript(() => { Object.defineProperty(navigator, 'platform', {get: () => 'Win32'}); Object.defineProperty(navigator, 'userAgentData', {get: () => undefined}); });
await p.goto(url + '#search'); await p.waitForSelector('#q'); await p.waitForTimeout(1200);
const cdp = await c.newCDPSession(p), val = () => p.inputValue('#q'), clear = async () => { await p.fill('#q', ''); await p.focus('#q'); };
const key = async (code, key, shift, ime) => { await cdp.send('Input.dispatchKeyEvent', {type: ime ? 'rawKeyDown' : 'keyDown', code, key: ime ? 'Process' : key, modifiers: shift ? 8 : 0, windowsVirtualKeyCode: ime ? 229 : 0, ...(ime ? {} : {text: key})}); if (ime && key) await cdp.send('Input.imeSetComposition', {text: key, selectionStart: key.length, selectionEnd: key.length}); await cdp.send('Input.dispatchKeyEvent', {type: 'keyUp', code, key: 'Process', modifiers: shift ? 8 : 0}); await p.waitForTimeout(20); };
await clear(); await key('Digit9', ')', 1); ok(await val() === ')', '既定は切');
await p.click('.keys-sw [value=us]'); ok(await p.getAttribute('.keys-sw [value=us]', 'aria-pressed') === 'true', 'Windows では画面の下で切り替えられる');
await clear(); await key('Digit9', ')', 1); await key('Digit2', '"', 1); await key('Quote', ':', 0); ok(await val() === "(@'", '英数：US の刻印どおりに出る ' + await val());
await clear(); await key('Digit9', '）', 1, true); await key('KeyA', '）しょうせき', 0, true); await key('Digit0', '', 1, true); await cdp.send('Input.insertText', {text: '）晶析'}); await p.waitForTimeout(80); ok(await val() === '（晶析）', '日本語：確定すると US の記号になる ' + await val());
await clear(); await key('KeyA', 'しょうせき', 0, true); await cdp.send('Input.insertText', {text: '晶析'}); await p.waitForTimeout(150); ok(await val() === '晶析' && await p.locator('[data-hit]').count() > 0, '検索はこれまでどおり効く');
const seen = await p.evaluate(() => { scrollTo(0, 1e6); const e = document.querySelector('.keys-sw [value=us]'), r = e.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e && document.documentElement.scrollWidth <= innerWidth; }); ok(seen, '切り替えが隠れず、横にはみ出さない');
ok(!errs.length, 'エラー・CSP違反なし ' + errs.join(' / '));
if (process.env.SHOT) { await p.screenshot({path: process.env.SHOT}); }
await b.close(); server.close(); console.log(bad ? bad + ' 件失敗' : '全項目合格'); process.exit(bad ? 1 : 0);
