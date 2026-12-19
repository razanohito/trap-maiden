// チュートリアル「はじめての夜」（4つの章）を、実際のタップとフリックで最後まで進められるか確かめる（縦持ち・横持ち・PC）
// 使い方: python -m http.server 8766 --bind 127.0.0.1（リポジトリ直下）→ node tools/sim/test_guide.js
// 2026-12-19 章立て（罠を置いてつなぐ／壁にぶつける／奈落に落とす／館の仕掛け）に合わせて作り直した
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const errs = [], out = path.join(__dirname, 'out'); fs.mkdirSync(out, { recursive: true });
  let fail = 0;
  for (const [nm, w, h, touch] of [['p', 393, 852, true], ['l', 852, 393, true], ['pc', 1280, 760, false]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, locale: process.env.LOC || 'ja-JP' })).newPage();
    p.on('pageerror', e => errs.push(nm + ': ' + e));
    await p.goto(process.env.GAME_URL || 'http://127.0.0.1:8766/v2/index.html');
    await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
    const log = [];
    const tap = async sel => { if (touch) await p.tap(sel); else await p.click(sel); await p.waitForTimeout(250); };
    await tap('#btnTrain'); await tap('.lesson[data-i="0"]'); await p.waitForTimeout(400);
    const step = () => p.evaluate(() => window.__wanakan.G.guide ? window.__wanakan.G.guide.i : -1);
    const xy = key => p.evaluate(k => { const W = window.__wanakan, g = W.G.guide, [x, y] = g[k], cv = document.getElementById('cv').getBoundingClientRect(), v = W.api.view(), s = cv.width / v.VW; return [cv.left + (x * 48 + 24 - v.VX) * s, cv.top + (y * 48 + 24 - v.VY) * s, s]; }, key);
    const tapTile = async key => { const [x, y] = await xy(key); if (touch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); await p.waitForTimeout(250); };
    const flickTile = async (key, d) => { // 実際の指の払い（PC はドラッグ）
      const [x, y] = await xy(key), [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][d];
      if (touch) { // touchscreen には払う API が無いので、CDP でタッチを送る
        const c = await p.context().newCDPSession(p), pt = (X, Y) => [{ x: X, y: Y, id: 1 }];
        await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(x, y) });
        for (let i = 1; i <= 6; i++) await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(x + dx * 7 * i, y + dy * 7 * i) });
        await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else { await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 6; i++) await p.mouse.move(x + dx * 7 * i, y + dy * 7 * i); await p.mouse.up(); }
      await p.waitForTimeout(250);
    };
    const waitStep = async (n, sec) => { for (let i = 0; i < sec * 4 && await step() < n; i++) await p.waitForTimeout(250); return step(); };
    const info = await p.evaluate(() => { const g = window.__wanakan.G.guide; return JSON.stringify({ bear: g.bear, rock: g.rock, wall: g.wall, wallDir: g.wallDir, wallHit: g.wallHit, pit: g.pit, pitDir: g.pitDir, pitHit: g.pitHit, door: g.paths.pit && g.paths.pit[0] }); });
    log.push('場所 ' + info);
    // 1章
    await tap('.slot[data-type="bear"]'); log.push('トラバサミ選択→' + await step());
    await tapTile('rock'); log.push('ちがうマス→' + await step() + '「' + await p.evaluate(() => window.__wanakan.G.msg) + '」');
    await tapTile('bear'); log.push('置く→' + await step());
    await tap('.slot[data-type="rock"]'); await tapTile('rock'); log.push('落石→' + await step());
    await p.screenshot({ path: path.join(out, `guide_${nm}_1.png`) });
    await tap('#btnGo'); log.push('迎える→' + await step());
    log.push('連続→' + await waitStep(5, 30) + ' 最大連続=' + await p.evaluate(() => window.__wanakan.G.bestCombo));
    // 2章 壁
    await p.waitForTimeout(600);
    await tap('.slot[data-type="spring"]'); log.push('跳ね床選択→' + await step());
    await p.screenshot({ path: path.join(out, `guide_${nm}_2.png`) });
    await tapTile('wall'); log.push('置く(向きは合わせ済み)→' + await step());
    await tap('#btnGo'); await p.waitForTimeout(1500);
    await p.screenshot({ path: path.join(out, `guide_${nm}_2b.png`) });
    log.push('激突→' + await waitStep(9, 40) + ' 激突数=' + await p.evaluate(() => window.__wanakan.G.slams));
    // 3章 奈落
    log.push('奈落の説明→' + await waitStep(10, 8));
    const pd = await p.evaluate(() => window.__wanakan.G.guide.pitDir), wrong = (pd + 1) % 4;
    await p.evaluate(() => { window.__wanakan.G.selected = null; }); await tap('.slot[data-type="spring"]');
    await flickTile('pit', wrong); log.push('ちがう向き→' + await step() + '「' + await p.evaluate(() => window.__wanakan.G.msg) + '」');
    await p.screenshot({ path: path.join(out, `guide_${nm}_3.png`) });
    await flickTile('pit', pd); log.push('払い直す→' + await step());
    await tap('#btnGo'); await p.waitForTimeout(1200);
    await p.screenshot({ path: path.join(out, `guide_${nm}_3b.png`) });
    log.push('奈落→' + await waitStep(13, 40) + ' 落ちた数=' + await p.evaluate(() => window.__wanakan.G.pitFalls));
    // 4章
    await p.waitForTimeout(500); await p.screenshot({ path: path.join(out, `guide_${nm}_4.png`) });
    await tapTile('ch'); log.push('シャンデリア→' + await step());
    await p.waitForTimeout(13000);
    const end = await p.evaluate(() => [...document.querySelectorAll('.overlay')].filter(o => !o.hidden).map(o => o.id).join() + ' 記録=' + localStorage.getItem('trapoflily-lessons'));
    log.push('終わり: ' + end);
    if (!/"guide":1/.test(end)) fail++;
    log.push('訳の抜け: ' + JSON.stringify(await p.evaluate(() => window.__wanakan.missing())));
    console.log(nm, log.join('\n   '));
  }
  console.log('pageerror:', errs.length ? errs : 'なし');
  await b.close();
  if (fail || errs.length) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
