// 罠改良（残虐・巧妙・匠・創造）と熟練度の演出を確かめる
// 使い方: python -m http.server 8767 --bind 127.0.0.1（リポジトリ直下）→ node tools/sim/test_mastery.js [src|index] [ja|en|zh-Hans|zh-Hant] [phone]
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright');
const path = require('path'), fs = require('fs');
const which = process.argv[2] || 'src', lang = process.argv[3] || 'ja', phone = process.argv[4] === 'phone';
const url = process.env.GAME_URL || (which === 'index' ? 'http://127.0.0.1:8767/index.html' : 'http://127.0.0.1:8767/src/game.html');
(async () => {
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const loc = { ja: 'ja-JP', en: 'en-US', 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW' }[lang] || 'ja-JP';
  const p = await (await b.newContext({ locale: loc, viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: 1, hasTouch: phone })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(url); await p.evaluate(() => localStorage.clear()); await p.reload();
  const r = await p.evaluate(() => {
    const W = window.__wanakan, A = W.api; A.setRun('challenge', 1); A.startRun('lily', ['bear', 'ice', 'fire', 'cage']); A.setPaused(true);
    const G = W.G, M = W.mt, mastery = M.m, { mLureStep, mDirs, mUp, mLv, COLS } = M; G.intro = null; G.phase = 1; G.foes.length = 0; G.spawnQueue = []; G.phaseBonus = 20;
    const foe = (type, x, y, hp = 400) => ({ type, hp, maxhp: hp, tx: x, ty: y, nx: x, ny: y, x, y, z: 0, prog: 0, moving: false, speed: 1.6, stun: 0, slow: 0, poison: 0, ptick: 1, fly: null, face: 1, flash: 0, dead: false, deadT: 0, seed: 0, door: [0, 4], lastDir: 1 });
    const run = (sec) => { for (let i = 0; i < sec * 60; i++) A.update(1 / 60); };
    const reset = () => { G.foes.length = 0; G.traps.clear(); G.fx = []; G.later = []; G.texts = []; G.lure = null; G.mana = 9999; G.combo = 0; G.fired = {}; G.chains = 0; };
    let row = -1, x0 = -1;
    for (let y = 1; y < 9 && row < 0; y++) for (let x = 1; x + 8 < 15; x++) { let ok = true; for (let k = 0; k < 9; k++) if (!A.canPlace(x + k, y)) ok = false; if (ok) { row = y; x0 = x; break; } }
    const h = G.hero; Object.assign(h, { tx: 1, ty: row >= 5 ? 1 : 8, nx: 1, ny: row >= 5 ? 1 : 8, x: 1, y: row >= 5 ? 1 : 8, moving: false, inv: 99 });
    const put = (x, y, t, dir = 1) => { G.springDir = dir; A.placeTrap(x, y, t); const tr = G.traps.get(x + ',' + y); if (tr) tr.cd = 0; return tr; };
    const setUp = (type, n, up) => { mastery.n[type] = n; mastery.up[type] = up; };
    const res = { 行: `${row} x0=${x0}` };
    const bearHit = () => { reset(); put(x0 + 2, row, 'bear'); const a = foe('knight', x0 + 2, row); G.foes.push(a); A.triggerAt(x0 + 2, row, a, false); return a; };
    // 1) 残虐: Lv1 と 残虐2 のトラバサミの傷
    setUp('bear', 0, []); const a0 = bearHit(); const base = 400 - a0.hp, cd0 = G.traps.get((x0 + 2) + ',' + row).cdMax;
    setUp('bear', 35, ['cruel', 'cruel']); const a1 = bearHit(); const cruel = 400 - a1.hp;
    res.残虐 = `Lv1=${base} 残虐2=${cruel}（約${(base * 1.12).toFixed(1)}） 状態異常なし=${!(a1.shock > 0)}`;
    // 2) 匠: 再装填
    setUp('bear', 35, ['craft', 'craft']); bearHit(); const cd2 = G.traps.get((x0 + 2) + ',' + row).cdMax;
    res.匠 = `再装填 ${cd0.toFixed(2)} → ${cd2.toFixed(2)}（×${(cd2 / cd0).toFixed(3)}、0.884 のはず）`;
    // 3) 創造: トラバサミ=感電
    setUp('bear', 70, ['create', 'create', 'create']); const a3 = bearHit();
    res.創造_感電 = `傷=${400 - a3.hp}（${base}+6前後） 感電=${a3.shock > 0} 足止め=${a3.stun.toFixed(2)}`;
    // 4) 創造: 氷床=冷凍（滑ったあとも残る）
    setUp('ice', 12, ['create']); reset(); put(x0 + 2, row, 'ice'); let a = foe('knight', x0 + 2, row); a.lastDir = 1; G.foes.push(a); A.triggerAt(x0 + 2, row, a, false);
    res.創造_冷凍 = `冷凍=${(a.frozen || 0).toFixed(2)} 足止め=${a.stun.toFixed(2)} 飛んでいる=${!!a.fly}`;
    run(1.5); res.冷凍のあと = `x=${a.x.toFixed(1)}（滑った） 遅い=${a.slow > 0}`;
    // 5) 創造: 火柱=炎上
    setUp('fire', 12, ['create']); reset(); put(x0 + 2, row, 'fire'); a = foe('knight', x0 + 2, row); a.stun = 9; const a2 = foe('thief', x0 + 3, row); a2.stun = 9; G.foes.push(a, a2); A.triggerAt(x0 + 2, row, a, false);
    const hpA = a.hp; run(1.2); res.創造_炎上 = `燃えた=${a.pburn === true} 火の傷のあと=${hpA - a.hp}（7前後） 十字の盗賊も=${a2.pburn === true}`;
    // 6) 創造: 檻（ダメージなし）=感電
    setUp('cage', 12, ['create']); reset(); put(x0 + 2, row, 'cage'); a = foe('knight', x0 + 2, row); G.foes.push(a); A.triggerAt(x0 + 2, row, a, false);
    res.創造_檻 = `感電=${a.shock > 0} 傷=${400 - a.hp}`;
    // 7) 巧妙: 横の罠をつい踏む（確率）と、同じ近さなら必ず
    const lureTry = (n) => { setUp('bear', [0, 12, 35, 70, 120][n], Array(n).fill('clever')); let hit = 0;
      for (let i = 0; i < 400; i++) { reset(); put(x0 + 3, row + (row >= 5 ? -1 : 1), 'bear'); const g = foe('knight', x0 + 3, row); g.tx = x0 + 3; G.foes.push(g);
        G.field = new Array(G.field.length).fill(9); G.field[(x0 + 4) + row * COLS] = 8; G.field[(x0 + 3) + row * COLS] = 9; G.field[(x0 + 3) + (row + (row >= 5 ? -1 : 1)) * COLS] = 9;
        if (mLureStep(g, 9, 8) >= 0) hit++; }
      return Math.round(hit / 4) + '%'; };
    res.巧妙_横道 = `巧妙0=${lureTry(0)} 1=${lureTry(1)} 4=${lureTry(4)}（0・15・60 前後）`;
    setUp('bear', 12, ['clever']); reset(); put(x0 + 3, row + (row >= 5 ? -1 : 1), 'bear'); const g = foe('knight', x0 + 3, row); G.foes.push(g);
    G.field = new Array(G.field.length).fill(9); G.field[(x0 + 4) + row * COLS] = 8; G.field[(x0 + 3) + (row + (row >= 5 ? -1 : 1)) * COLS] = 8;
    let tie = 0; for (let i = 0; i < 50; i++) if (mLureStep(g, 9, 8) >= 0) tie++; res.巧妙_同じ近さ = `${tie}/50（50）`;
    // 8) ダメージの無い罠は残虐を選べない／無限の夜では効かない
    res.選べる系統 = `檻=${mDirs('cage').join(',')} トラバサミ=${mDirs('bear').join(',')}`;
    A.setRun('endless', 1); res.無限の夜 = `残虐の数=${mUp('bear', 'cruel')} Lv=${mLv('bear')}`; A.setRun('challenge', 1);
    // 9) 熟練度の演出: Lv5 の罠で光の輪
    setUp('bear', 120, []); const a9 = bearHit(); res.演出 = `光の輪=${G.fx.some(f => f.type === 'mring' && f.lv === 5)}`;
    return res;
  });
  fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
  // 罠改良の画面
  await p.evaluate(() => { const W = window.__wanakan, mastery = W.mt.m; W.api.setPaused(true); W.G.state = 'title';
    Object.assign(mastery.n, { bear: 120, fire: 40, ice: 13, cage: 75, spring: 3 }); mastery.up = { bear: ['cruel', 'create', 'craft'], cage: ['clever'] }; mastery.pick = { bear: 0 }; W.mt.saveMastery(); });
  await p.evaluate(() => { const M = window.__wanakan.mt; M.openGrow('title'); M.setGrowTab('mastery'); });
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(__dirname, 'out', `mastery_grid_${lang}${phone ? '_phone' : ''}.png`) });
  await p.click('#mst-bear'); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(__dirname, 'out', `mastery_dlg_${lang}${phone ? '_phone' : ''}.png`) });
  const ui = await p.evaluate(() => { const mastery = window.__wanakan.mt.m;
    const d = document.querySelector('#upDlg'), rows = [...d.querySelectorAll('.uprow')];
    const btn = rows[3].querySelector('.mopt.mk-clever'); btn.click();
    const after = mastery.up.bear.slice();
    const card = d.querySelector('.dlgcard').getBoundingClientRect(), over = [...d.querySelectorAll('.mopt small, .mopt b')].filter(e => e.scrollWidth > e.clientWidth + 1).length;
    return { 窓が出た: !d.hidden, 行: rows.length, 選んだあと: after.join(','), 窓の大きさ: `${Math.round(card.width)}x${Math.round(card.height)} 画面=${innerWidth}x${innerHeight}`, はみ出し: over };
  });
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  ui.閉じた = await p.evaluate(() => document.querySelector('#upDlg').hidden && !document.querySelector('#ovGrow').hidden);
  r.画面 = ui;
  r.訳の抜け = await p.evaluate(() => window.__wanakan.missing().filter(k => /改良|残虐|巧妙|匠|創造|冷凍|感電|気絶|炎上|奥義|つい踏む|再装填|熟練/.test(k)));
  console.log(JSON.stringify(r, null, 1));
  console.log('pageerror:', errs.length ? errs : 'なし');
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
