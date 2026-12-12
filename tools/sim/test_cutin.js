// チェイン表示（N CHAIN!）と決めカットインを確かめる
// 使い方: python -m http.server 8767 --bind 127.0.0.1（リポジトリ直下）→ node tools/sim/test_cutin.js [src|index] [ja|en|zh-Hans|zh-Hant] [char] [w] [h] [shot.png]
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright');
const which = process.argv[2] || 'src', lang = process.argv[3] || 'ja', char = process.argv[4] || 'lily';
const vw = +(process.argv[5] || 1280), vh = +(process.argv[6] || 800), shot = process.argv[7];
const url = process.env.GAME_URL || (which === 'index' ? 'http://127.0.0.1:8767/index.html' : 'http://127.0.0.1:8767/src/game.html');
(async () => {
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const loc = { ja: 'ja-JP', en: 'en-US', 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW' }[lang] || 'ja-JP';
  const mobile = vw < 900;
  const p = await (await b.newContext({ locale: loc, viewport: { width: vw, height: vh }, deviceScaleFactor: 2, hasTouch: mobile, isMobile: mobile })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('trapoflily-lang', document.documentElement.lang || 'ja'); }); await p.reload();
  await p.waitForTimeout(800);
  const setup = await p.evaluate(([char]) => {
    const W = window.__wanakan, A = W.api; A.setRun('challenge', 1); A.startRun(char, ['bear', 'rock', 'keg', 'ice']); A.setPaused(true);
    const G = W.G; G.intro = null; G.phase = 1; G.foes.length = 0; G.spawnQueue = []; G.phaseBonus = 20; G.mana = 9999;
    const foe = (type, x, y, hp) => ({ type, hp, maxhp: hp, tx: x, ty: y, nx: x, ny: y, x, y, z: 0, prog: 0, moving: false, speed: 1.6, stun: 9, slow: 0, poison: 0, ptick: 1, fly: null, face: 1, flash: 0, dead: false, deadT: 0, seed: 0, door: [0, 4], lastDir: 1 });
    const run = sec => { for (let i = 0; i < sec * 60; i++) A.update(1 / 60); };
    const spots = []; for (let y = 1; y < 9; y++) for (let x = 2; x < 13; x++) if (A.canPlace(x, y) && spots.length < 4 && !spots.some(([a, c]) => Math.abs(a - x) + Math.abs(c - y) < 3)) spots.push([x, y]);
    const res = {};
    // 1) 3人を同じ連続のうちに倒す → カットイン
    const put = (x, y, t) => { A.placeTrap(x, y, t); const tr = G.traps.get(x + ',' + y); if (tr) tr.cd = 0; };
    spots.slice(0, 3).forEach(([x, y]) => put(x, y, 'bear'));
    for (const [x, y] of spots.slice(0, 3)) G.foes.push(foe('knight', x, y, 1));
    G.foes.push(foe('thief', spots[3][0], spots[3][1], 9999)); // 4人目は残す → まだ出ない
    spots.slice(0, 3).forEach(([x, y], i) => { A.triggerAt(x, y, G.foes[i], false); run(.3); });
    res.残りがいる間 = `cutin=${!!G.cutin}（false） combo=${G.combo}`;
    G.foes[3].dead = true; run(.05);
    res.倒し切った = `cutin=${!!(G.cutin)}（true） wipe=${G.cutin && G.cutin.wipe} line=${G.cutin && G.cutin.line} n=${G.cutin && G.cutin.n}`;
    return res;
  }, [char]);
  // 実時間でゆっくりになっているか（0.3倍）
  const slow = await p.evaluate(() => new Promise(r => { const G = window.__wanakan.G; window.__wanakan.api.setPaused(false); const t0 = G.time, r0 = performance.now(); setTimeout(() => r(`${((G.time - t0) / ((performance.now() - r0) / 1000)).toFixed(2)}倍の速さ（0.3前後）`), 300); }));
  await p.evaluate(() => { const G = window.__wanakan.G; window.__wanakan.api.setPaused(true); if (G.cutin) G.cutin.t = .45; });
  await p.waitForTimeout(150);
  if (shot) await p.screenshot({ path: shot });
  // タップで飛ばす
  const box = await p.locator('canvas#cv, #cv').first().boundingBox().catch(() => null);
  const skip = await p.evaluate(async () => { const W = window.__wanakan, G = W.G; W.api.setPaused(false); const cv = document.querySelector('#cv') || document.querySelector('canvas'); const r = cv.getBoundingClientRect(); cv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1, isPrimary: true })); await new Promise(z => setTimeout(z, 250)); return `タップ後 cutin=${!!G.cutin}（false） 罠が増えていない=${G.traps.size}（3）`; });
  // Esc で飛ばしても一時停止にならない
  await p.evaluate(() => { const W = window.__wanakan, G = W.G; W.api.setPaused(false); G.cutin = { t: .2, key: 'portrait_lily', art: 'lily', wipe: true, n: 3, line: 'x' }; });
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  const esc = await p.evaluate(() => `Esc後 cutin=${!!window.__wanakan.G.cutin}（false） 一時停止の画面=${!document.querySelector('#ovPause').hidden}（false）`);
  // 設定で切る
  const off = await p.evaluate(() => { const W = window.__wanakan, A = W.api, G = W.G; document.querySelector('#cutinBtns [data-v="0"]').click(); const v = localStorage.getItem('trapoflily-cutin');
    G.cutin = null; G.cutDone = false; G.cutinT = -99; G.combo = 5; G.lastHit = G.time; G.chainStart = G.time - 1; G.killLog = [G.time, G.time, G.time]; G.foes.forEach(f => f.dead = true); A.update(1 / 60);
    const r = `保存=${v}（0） 切ったら出ない=${!G.cutin}`; document.querySelector('#cutinBtns [data-v="1"]').click(); return r; });
  // 15 CHAIN
  const big = await p.evaluate(() => { const W = window.__wanakan, A = W.api, G = W.G; G.cutin = null; G.cutDone = false; G.cutinT = -99; G.killLog = []; G.combo = 15; G.lastHit = G.time; G.foes = []; A.update(1 / 60); return `15 CHAIN で出る=${!!G.cutin && !G.cutin.wipe}`; });
  console.log(JSON.stringify(Object.assign(setup, { slow, skip, esc, off, big, errs }), null, 1));
  await b.close();
})();
