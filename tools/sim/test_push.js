// 決まったマスへ運ぶ罠（運び絨毯・落とし戸）を確かめる
// 使い方: python -m http.server 8767 --bind 127.0.0.1（リポジトリ直下）→ node tools/sim/test_push.js [src|index] [ja|en|zh-Hans|zh-Hant]
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright');
const path = require('path'), fs = require('fs');
const which = process.argv[2] || 'src', lang = process.argv[3] || 'ja';
const url = process.env.GAME_URL || (which === 'index' ? 'http://127.0.0.1:8767/index.html' : 'http://127.0.0.1:8767/src/game.html');
(async () => {
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const loc = { ja: 'ja-JP', en: 'en-US', 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW' }[lang] || 'ja-JP';
  const p = await (await b.newContext({ locale: loc, viewport: { width: 1280, height: 800 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(url); await p.evaluate(() => localStorage.clear()); await p.reload();
  const r = await p.evaluate(() => {
    const W = window.__wanakan, A = W.api; A.setRun('challenge', 1); A.startRun('lily', ['carpet', 'chute', 'bear', 'fire']); A.setPaused(true);
    const G = W.G; G.intro = null; G.phase = 1; G.foes.length = 0; G.spawnQueue = []; G.phaseBonus = 20;
    const foe = (type, x, y, hp = 400) => ({ type, hp, maxhp: hp, tx: x, ty: y, nx: x, ny: y, x, y, z: 0, prog: 0, moving: false, speed: 1.6, stun: 9, slow: 0, poison: 0, ptick: 1, fly: null, face: 1, flash: 0, dead: false, deadT: 0, seed: 0, door: [0, 4], lastDir: 1 });
    const run = (sec) => { for (let i = 0; i < sec * 60; i++) A.update(1 / 60); };
    const reset = () => { G.foes.length = 0; G.traps.clear(); G.fx = []; G.later = []; G.texts = []; G.lure = null; G.mana = 9999; G.combo = 0; G.fired = {}; G.chains = 0; G.crashes = 0; };
    let row = -1, x0 = -1;
    for (let y = 1; y < 9 && row < 0; y++) for (let x = 1; x + 8 < 15; x++) { let ok = true; for (let k = 0; k < 9; k++) if (!A.canPlace(x + k, y)) ok = false; if (ok) { row = y; x0 = x; break; } }
    const h = G.hero; Object.assign(h, { tx: 1, ty: row >= 5 ? 1 : 8, nx: 1, ny: row >= 5 ? 1 : 8, x: 1, y: row >= 5 ? 1 : 8, moving: false, inv: 99 });
    const put = (x, y, t, dir = 1) => { G.springDir = dir; A.placeTrap(x, y, t); const tr = G.traps.get(x + ',' + y); if (tr) tr.cd = 0; return tr; };
    const res = { 行: `${row} x0=${x0}` };
    // 1) 運び絨毯 → 4マス先の火柱の上で止まって作動
    reset(); put(x0, row, 'carpet'); put(x0 + 4, row, 'fire');
    let a = foe('knight', x0, row); G.foes.push(a); A.triggerAt(x0, row, a, false); run(1.2);
    res.絨毯から火柱 = `止まった=${Math.round(a.x)}（${x0 + 4}） 火柱の作動=${G.fired.fire || 0}（1） 連鎖=${G.chains}（1）`;
    // 2) 乗り継ぎ: 絨毯 → 絨毯 → トラバサミ
    reset(); put(x0, row, 'carpet'); put(x0 + 3, row, 'carpet'); put(x0 + 7, row, 'bear');
    a = foe('knight', x0, row); G.foes.push(a); A.triggerAt(x0, row, a, false); run(2);
    res.乗り継ぎ = `止まった=${Math.round(a.x)}（${x0 + 7}） 絨毯の作動=${G.fired.carpet}（2） トラバサミ=${G.fired.bear || 0}（1）`;
    // 3) 罠がなければ壁の手前まで
    reset(); put(x0, row, 'carpet');
    a = foe('knight', x0, row); G.foes.push(a); A.triggerAt(x0, row, a, false); const goal = a.fly && a.fly.tx;
    let wx = x0; while (A.isFloor(wx + 1, row) && !(wx + 1 === h.tx && row === h.ty)) wx++;
    res.壁まで = `運ぶ先=${goal}（${wx}）`;
    // 4) 落とし戸: 5マス先の出口に落ちてきて、出口のトラバサミが作動し、目を回す
    reset(); put(x0, row, 'chute'); put(x0 + 5, row, 'bear');
    a = foe('knight', x0, row); G.foes.push(a); A.triggerAt(x0, row, a, false);
    A.update(1 / 60); const mid = { x: a.x, z: Math.round(a.z) }; run(.6);
    res.落とし戸 = `直後の位置=${mid.x} 高さ=${mid.z}（高い） 着地=${Math.round(a.x)}（${x0 + 5}） トラバサミ=${G.fired.bear || 0}（1） 目を回す=${a.dizzy > 0}`;
    // 5) 出口にいる侵入者にぶつかる
    reset(); put(x0, row, 'chute'); const t2 = foe('thief', x0 + 5, row); G.foes.push(t2);
    a = foe('knight', x0, row); G.foes.push(a); A.triggerAt(x0, row, a, false); run(1);
    res.上からぶつかる = `玉突き=${G.crashes}（1以上） 盗賊の傷=${400 - t2.hp}`;
    // 6) 壁ごし: 縦に壁をはさむ所を探す
    reset(); let found = null;
    for (let y = 1; y < 9 && !found; y++) for (let x = 1; x < 13 && !found; x++) if (A.canPlace(x, y) && !A.isFloor(x + 1, y) && [2, 3, 4, 5].some(i => A.isFloor(x + i, y))) found = [x, y];
    if (found) { const [fx, fy] = found; put(fx, fy, 'chute'); a = foe('knight', fx, fy); G.foes.push(a); A.triggerAt(fx, fy, a, false); run(1); res.壁ごし = `踏んだ=${fx},${fy} 着地=${Math.round(a.x)},${Math.round(a.y)}（壁の向こう）`; } else res.壁ごし = '試せる場所なし';
    res.訳の抜け = W.missing().filter(k => /絨毯|落とし戸|運ぶ|落ちて|縦穴|軽い戸/.test(k));
    return res;
  });
  fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
  // 盤面の見た目: 絨毯・落とし戸と、出口の印
  await p.evaluate(() => { const W = window.__wanakan, G = W.G, A = W.api; G.foes.length = 0; G.traps.clear(); G.later = []; G.fx = []; G.texts = [];
    let done = 0; for (let y = 1; y < 9 && done < 2; y++) for (let x = 1; x + 6 < 15 && done < 2; x++) { let ok = true; for (let k = 0; k < 7; k++) if (!A.canPlace(x + k, y)) ok = false; if (ok) { G.springDir = 1; A.placeTrap(x, y, done ? 'chute' : 'carpet'); if (!done) A.placeTrap(x + 4, y, 'fire'); else A.placeTrap(x + 5, y, 'bear'); for (const t of G.traps.values()) t.cd = 0; done++; y += 1; break; } }
    G.selected = 'carpet'; A.setPaused(false); });
  await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(__dirname, 'out', `push_board_${lang}.png`) });
  await p.evaluate(() => { window.__wanakan.api.setPaused(true); window.__wanakan.G.state = 'title'; });
  const help = await p.evaluate(() => { document.querySelector('#btnHowto').click(); for (let i = 0; i < 40; i++) { if (/絨毯|Carpet|地毯/.test(document.getElementById('helpTitle').textContent)) return document.getElementById('helpTitle').textContent; document.getElementById('helpNext').click(); } return '見つからない'; });
  await p.screenshot({ path: path.join(__dirname, 'out', `push_help_${lang}.png`) });
  r.遊び方 = help;
  console.log(JSON.stringify(r, null, 1));
  console.log('pageerror:', errs.length ? errs : 'なし');
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
