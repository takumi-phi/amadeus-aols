// US配列の外付けキーボードを、JIS配列に固定された Windows で使うための置き換え。Synthesis と AOLS で同じものを使う。直すときは両方を直す。
// 押したキーの位置（code）から US の記号を決める。日本語入力中は途中で触れないので、確定した直後に、記号キーで打った分だけを直す。
// 既定は切。Windows でだけ画面の一番下に切り替えを出し、選んだ値は同じ配信元のアプリで共有する。
(() => {
  const KEY = 'amadeus.keys', root = document.documentElement, win = /Win/.test(navigator.userAgentData?.platform || navigator.platform || '');
  const read = () => { try { return localStorage.getItem(KEY) === 'us'; } catch { return false; } };
  let on = read(), box = null, busy = false;
  // 位置：[JIS の記号, Shift+JIS, US の記号, Shift+US]。半角/全角キーは Windows が先に受け取るので扱えない
  const MAP = {Digit2: ['2', '"', '2', '@'], Digit3: ['3', '#', '3', '#'], Digit4: ['4', '$', '4', '$'], Digit5: ['5', '%', '5', '%'], Digit6: ['6', '&', '6', '^'], Digit7: ['7', "'", '7', '&'], Digit8: ['8', '(', '8', '*'], Digit9: ['9', ')', '9', '('], Digit0: ['0', '', '0', ')'],
    Minus: ['-', '=', '-', '_'], Equal: ['^', '~', '=', '+'], BracketLeft: ['@', '`', '[', '{'], BracketRight: ['[', '{', ']', '}'], Backslash: [']', '}', '\\', '|'], Semicolon: [';', '+', ';', ':'], Quote: [':', '*', "'", '"']};
  const FULL = {'"': '”＂“', "'": '’＇‘', '[': '「［', ']': '」］', '`': '｀‘', '~': '～〜', '\\': '￥＼', '': '０0～〜~'}, wide = c => FULL[c]?.[0] ?? String.fromCharCode(c.charCodeAt(0) + 0xFEE0);
  const forms = c => c === '' ? FULL[''] : c + (FULL[c] || wide(c));
  const HALF = '\\$#%&_^{}|=+*@\'"', field = t => t instanceof HTMLTextAreaElement || (t instanceof HTMLInputElement && /^(text|search|url|email|tel|password)$/.test(t.type));
  const half = t => !!t.closest('.tex-box,[data-half]'); // LaTeX を書く欄では、記号を半角にする
  const place = (t, a, b, s) => { // ⌘/Ctrl+Z が効くよう、打ったのと同じ扱いで書き換える
    busy = true; try { t.setSelectionRange(a, b); const want = t.value.slice(0, a) + s + t.value.slice(b); document.execCommand('insertText', false, s); if (t.value !== want && !(t.maxLength >= 0 && want.length > t.maxLength)) { t.value = want; t.setSelectionRange(a + s.length, a + s.length); t.dispatchEvent(new InputEvent('input', {bubbles: true, inputType: 'insertText', data: s})); } } finally { busy = false; }
  };

  let keys = [], composing = false, now = '', tail = false, zero = null, jobs = [];
  const settle = () => { // Shift+0 は JIS では空きの位置。何も出なかったら、US の ) を足す
    if (!zero) return; const z = zero; zero = null; if (z.value !== z.t.value || z.data !== now) { keys.push(z.k); return; }
    if (composing) tail = true; else if (document.activeElement === z.t) place(z.t, z.t.selectionStart, z.t.selectionEnd, half(z.t) ? ')' : '）');
  };
  const flush = () => { // 確定した文章の記号を直す。次の変換が始まっていたら、それが終わるまで待つ
    if (composing || !jobs.length) return; const l = jobs; jobs = [];
    for (const {t, at, from, to} of l) { if (document.activeElement !== t || t.value.slice(at, at + from.length) !== from) continue; const a = t.selectionStart, b = t.selectionEnd, d = to.length - from.length, end = at + from.length, mv = p => p >= end ? p + d : p; place(t, at, end, to); t.setSelectionRange(mv(a), mv(b)); }
  };
  const mend = (t, data) => {
    const c = [...data], done = new Set(), left = [], h = half(t);
    for (const k of keys) { const i = k.jis === '' ? c.findLastIndex((x, i) => !done.has(i) && k.from.includes(x)) : c.findIndex((x, i) => !done.has(i) && k.from.includes(x)); if (i < 0) { left.push(k); continue; } done.add(i); if (h && HALF.includes(k.us)) c[i] = k.us; else if (k.jis !== k.us) c[i] = c[i].charCodeAt(0) < 128 && k.jis !== '' ? k.us : wide(k.us); }
    keys = left.filter(k => performance.now() - k.at < 60).slice(-1); // 次の変換を始めた打鍵だけを残す
    let to = c.join(''); if (tail) { to += h ? ')' : '）'; tail = false; }
    if (to === data) return; const p = t.selectionStart, at = t.value.slice(p - data.length, p) === data ? p - data.length : t.value.lastIndexOf(data); if (at >= 0) { jobs.push({t, at, from: data, to}); setTimeout(flush); }
  };
  addEventListener('keydown', e => {
    const t = e.target; if (!on || busy || !e.isTrusted || !field(t) || t.readOnly || e.ctrlKey || e.altKey || e.metaKey) return;
    settle(); const m = MAP[e.code], jis = m?.[e.shiftKey ? 1 : 0], us = m?.[e.shiftKey ? 3 : 2];
    if (e.isComposing || e.keyCode === 229 || e.key === 'Process') {
      if (/^(Key|Digit|Minus|Equal|Bracket|Backslash|Semicolon|Quote|Comma|Period|Slash|Intl|Backspace)/.test(e.code)) tail = false;
      if (!m || /[0-9]/.test(us)) return; const k = {jis, us, from: forms(jis), at: performance.now()}; if (jis === '') zero = {t, k, data: now, value: t.value}; else keys.push(k); return;
    }
    if (!m || jis === us || (jis === '' ? e.key === ')' : e.key !== jis)) return; // 端末がすでに US 配列なら何もしない
    e.preventDefault(); e.stopImmediatePropagation(); // アプリには、初めから US の記号が押されたように伝える
    if (t.dispatchEvent(new KeyboardEvent('keydown', {key: us, code: e.code, shiftKey: e.shiftKey, repeat: e.repeat, bubbles: true, cancelable: true, composed: true}))) place(t, t.selectionStart, t.selectionEnd, us);
  }, true);
  addEventListener('keyup', e => { if (e.code === 'Digit0') setTimeout(settle); }, true);
  addEventListener('compositionstart', () => { composing = true; now = ''; }, true);
  addEventListener('compositionupdate', e => { now = e.data; }, true);
  addEventListener('compositionend', e => { settle(); composing = false; now = ''; if (on && field(e.target)) { mend(e.target, e.data || ''); setTimeout(flush); } keys = keys.slice(-1); tail = false; }, true);
  addEventListener('input', e => { if (on && !busy && !composing && !e.isComposing && e.isTrusted && keys.length && field(e.target) && e.data) mend(e.target, e.data); }, true); // 変換を経ずに記号だけ入ったとき
  addEventListener('focusout', () => { keys = []; zero = null; tail = false; }, true);

  const paint = () => box?.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String((b.value === 'us') === on)));
  const pick = v => { on = v; keys = []; try { localStorage.setItem(KEY, v ? 'us' : 'os'); } catch {} paint(); };
  addEventListener('storage', e => { if (e.key === KEY || e.key === null) { on = read(); paint(); } });
  addEventListener('DOMContentLoaded', () => {
    if (!win) return; box = document.createElement('div'); box.className = 'keys-sw'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'キーボードの配列'); box.append('キーボード');
    Object.assign(box.style, {display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '12px 16px 20px', fontSize: '12px', color: 'var(--muted)'});
    for (const [v, s, h] of [['os', '端末どおり', '記号を置き換えない'], ['us', 'US配列', 'JIS配列の Windows に、US配列のキーボードをつないだとき']]) { const b = document.createElement('button'); b.type = 'button'; b.value = v; b.textContent = s; b.title = h; Object.assign(b.style, {minHeight: '44px', padding: '0 14px', fontSize: '12px'}); b.addEventListener('click', e => { e.stopPropagation(); pick(v === 'us'); }); box.append(b); }
    const css = new CSSStyleSheet(); css.replaceSync('.keys-sw button{border:1px solid var(--line);border-radius:8px;background:var(--panel,transparent);color:inherit;cursor:pointer}.keys-sw button[aria-pressed=true]{border-color:var(--accent);color:var(--fg)}@media print{.keys-sw{display:none!important}}'); document.adoptedStyleSheets = [...document.adoptedStyleSheets, css];
    document.body.append(box); paint();
  });
})();
