// 支度の画面: 罠は最初ぜんぶオフ／「前回と同じ罠」で戻せる／もう一度は同じ支度のまま（2026-12-19）
// 使い方: python -m http.server 8766 --bind 127.0.0.1（リポジトリ直下）→ node tools/sim/test_picks_off.js
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const b = await chromium.launch(); const errs = [], out = path.join(__dirname, 'out'); fs.mkdirSync(out, { recursive: true }); let fail = 0;
  const ok = (c, m) => { if (!c) { fail++; console.log('  NG', m); } else console.log('  ok', m); };
  for (const [nm, w, h, touch] of [['p', 393, 852, true], ['pc', 1280, 760, false]]) {
    console.log(nm);
    const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, locale: 'ja-JP' })).newPage();
    p.on('pageerror', e => errs.push(nm + ': ' + e));
    await p.goto(process.env.GAME_URL || 'http://127.0.0.1:8766/v2/index.html');
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('wanakan-loadout', JSON.stringify({ char: 'mina', traps: ['fire', 'ice', 'bell', 'keg'] })); });
    await p.reload(); await p.waitForTimeout(400);
    const tap = async sel => { if (touch) await p.tap(sel); else await p.click(sel); await p.waitForTimeout(200); };
    const st = () => p.evaluate(() => ({ n: document.querySelectorAll('#trapGrid .pick.on').length, cnt: document.getElementById('pickCount').textContent, last: !document.getElementById('btnLastPicks').hidden, next: document.getElementById('btnNext2').disabled }));
    await tap('#btnStart'); await tap('#pick-mina'); await tap('#btnNext1');
    let s = await st(); ok(s.n === 0 && s.cnt === '0/4' && s.last && s.next, `開いたとき罠0つ・前回ボタンあり ${JSON.stringify(s)}`);
    await p.screenshot({ path: path.join(out, `picks_${nm}_0.png`) });
    await tap('#pickt-bear'); await tap('#trapDlgPick');
    s = await st(); ok(s.n === 1 && s.last, `1つ選ぶ ${JSON.stringify(s)}`);
    await tap('#btnLastPicks');
    s = await st(); ok(s.n === 4 && !s.last && !s.next, `前回と同じ罠で4つ ${JSON.stringify(s)}`);
    ok(await p.evaluate(() => ['fire', 'ice', 'bell', 'keg'].every(t => document.getElementById('pickt-' + t).classList.contains('on'))), '前回の罠そのもの');
    await p.screenshot({ path: path.join(out, `picks_${nm}_1.png`) });
    // 自分で選び直す: 1つ外して別の罠
    await tap('#pickt-keg'); await tap('#trapDlgPick'); await tap('#pickt-spring'); await tap('#trapDlgPick');
    s = await st(); ok(s.n === 4 && s.last, `選び直し ${JSON.stringify(s)}`);
    await tap('#btnNext2'); await tap('#btnBegin'); await p.waitForTimeout(500);
    ok(await p.evaluate(() => JSON.stringify(window.__wanakan.G.loadout.slice().sort())) === JSON.stringify(['bell', 'fire', 'ice', 'spring']), '選んだ罠で始まる');
    // もう一度（確認画面へ直行）は同じ支度のまま
    await p.evaluate(() => window.__wanakan.api.gameOver()); await p.waitForTimeout(800);
    await p.evaluate(() => document.getElementById('btnRetry').click()); await p.waitForTimeout(400);
    ok(await p.evaluate(() => !document.getElementById('selStep3').hidden && document.querySelectorAll('#trapGrid .pick.on').length === 4), 'もう一度は確認画面に同じ罠');
  }
  console.log('pageerror:', errs.length ? errs : 'なし');
  await b.close(); if (fail || errs.length) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
