// 遠隔・時間差の罠（起爆樽・時限の砂時計・引き紐）を確かめる
// 使い方: python -m http.server 8767 --bind 127.0.0.1（リポジトリ直下）→ node tools/sim/test_timed.js [src|index] [ja|en|zh-Hans|zh-Hant]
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
    const W = window.__wanakan, A = W.api; A.setRun('challenge', 1); A.startRun('lily', ['remote', 'hourglass', 'pull', 'fire']); A.setPaused(true);
    const G = W.G; G.intro = null; G.phase = 1; G.foes.length = 0; G.spawnQueue = []; G.phaseBonus = 20;
    const foe = (type, x, y, hp = 400) => ({ type, hp, maxhp: hp, tx: x, ty: y, nx: x, ny: y, x, y, z: 0, prog: 0, moving: false, speed: 1.6, stun: 9, slow: 0, poison: 0, ptick: 1, fly: null, face: 1, flash: 0, dead: false, deadT: 0, seed: 0, door: [0, 4], lastDir: 1 });
    const run = (sec) => { for (let i = 0; i < sec * 60; i++) A.update(1 / 60); };
    const reset = () => { G.foes.length = 0; G.traps.clear(); G.fx = []; G.later = []; G.texts = []; G.lure = null; G.mana = 9999; G.combo = 0; G.fired = {}; G.chains = 0; };
    let row = -1, x0 = -1;
    for (let y = 1; y < 9 && row < 0; y++) for (let x = 1; x + 8 < 15; x++) { let ok = true; for (let k = 0; k < 9; k++) if (!A.canPlace(x + k, y)) ok = false; if (ok) { row = y; x0 = x; break; } }
    const h = G.hero; Object.assign(h, { tx: 1, ty: row >= 5 ? 1 : 8, nx: 1, ny: row >= 5 ? 1 : 8, x: 1, y: row >= 5 ? 1 : 8, moving: false, inv: 99 });
    const put = (x, y, t, dir = 1) => { G.springDir = dir; A.placeTrap(x, y, t); const tr = G.traps.get(x + ',' + y); if (tr) tr.cd = 0; return tr; };
    const res = { 行: `${row} x0=${x0}` };
    // 1) 起爆樽: 踏んでも爆発しない → 押すと爆発
    reset(); const rk = put(x0 + 2, row, 'remote'); let a = foe('knight', x0 + 2, row), b2 = foe('thief', x0 + 3, row); G.foes.push(a, b2);
    A.triggerAt(x0 + 2, row, a, false); run(1.2); const hp1 = a.hp;
    W.api.tapTile(x0 + 2, row); run(.6);
    res.起爆樽 = `踏んだだけの傷=${400 - hp1}（0） 押したあとの傷=${400 - a.hp}・${400 - b2.hp}（45前後） 再装填=${rk.cd > 0}`;
    // 2) 誘爆で起爆樽も爆発
    reset(); put(x0 + 1, row, 'keg'); const rk2 = put(x0 + 2, row, 'remote'); a = foe('knight', x0 + 1, row); G.foes.push(a); A.triggerAt(x0 + 1, row, a, false); run(1.5);
    res.誘爆 = `起爆樽も爆発=${rk2.cd > 0} 再装填=${rk2.cdMax.toFixed(1)}（起爆樽の8.0）`;
    // 3) 砂時計: 3秒後に5マスへ石。後から来た侵入者にも当たる
    reset(); put(x0 + 4, row, 'hourglass'); a = foe('knight', x0 + 4, row); G.foes.push(a); A.triggerAt(x0 + 4, row, a, false);
    run(2); const early = 400 - a.hp; const late = foe('thief', x0 + 5, row); G.foes.push(late); a.stun = 9; run(1.5);
    res.砂時計 = `2秒の時点の傷=${early}（0） 3.5秒後: 踏んだ騎士=${400 - a.hp}・後から来た盗賊=${400 - late.hp}（どちらも30前後） 遅くなった=${a.slow > 0}`;
    // 4) 引き紐: 侵入者のいない火柱を空で動かし、火柱の十字にいる侵入者に当たる
    reset(); put(x0, row, 'pull', 1); const fr = put(x0 + 4, row, 'fire'); a = foe('knight', x0, row); const t3 = foe('thief', x0 + 5, row); G.foes.push(a, t3);
    A.triggerAt(x0, row, a, false); run(.8);
    res.引き紐 = `火柱が動いた=${fr.cd > 0} 十字の盗賊の傷=${400 - t3.hp}（20前後）`;
    // 5) 引き紐 → 起爆樽
    reset(); put(x0, row, 'pull', 1); const rk3 = put(x0 + 3, row, 'remote'); a = foe('knight', x0, row); const t4 = foe('thief', x0 + 4, row); G.foes.push(a, t4);
    A.triggerAt(x0, row, a, false); run(1); res.引き紐で起爆 = `起爆=${rk3.cd > 0} 盗賊の傷=${400 - t4.hp}`;
    // 6) 引き紐 → トラバサミ（上に誰もいない）→ 空振り
    reset(); put(x0, row, 'pull', 1); const br = put(x0 + 2, row, 'bear'); a = foe('knight', x0, row); G.foes.push(a); A.triggerAt(x0, row, a, false); run(.5);
    res.空振り = `トラバサミは動かない=${br.cd <= 0}`;
    // 7) セシルは合成できない
    res.訳の抜け = W.missing().filter(k => /起爆|砂|紐|空振り|引いた|導火線|火薬/.test(k));
    return res;
  });
  r.合成 = await p.evaluate(() => { const W = window.__wanakan, A = W.api; A.startRun('cecil', ['remote', 'fire', 'pull', 'hourglass']); A.setPaused(true); const G = W.G; G.intro = null; G.mana = 9999;
    let x = 2, y = 2; for (; y < 9; y++) { x = [...Array(13).keys()].find(i => A.canPlace(i + 1, y)); if (x != null) { x++; break; } }
    G.springDir = 1; A.placeTrap(x, y, 'fire'); A.placeTrap(x, y, 'remote'); return `重ねた結果=${G.traps.get(x + ',' + y).type}（fusion ではない）`; });
  fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
  await p.evaluate(() => { const W = window.__wanakan, G = W.G, A = W.api; G.intro = null; G.mana = 9999; G.phaseBonus = 20; G.foes.length = 0; G.traps.clear(); G.later = []; G.fx = []; G.texts = [];
    let done = 0; for (let y = 1; y < 9 && !done; y++) for (let x = 1; x + 8 < 15 && !done; x++) { let ok = true; for (let k = 0; k < 9; k++) if (!A.canPlace(x + k, y)) ok = false; if (ok) { G.springDir = 1; A.placeTrap(x, y, 'pull'); A.placeTrap(x + 3, y, 'fire'); A.placeTrap(x + 5, y, 'remote'); A.placeTrap(x + 7, y, 'hourglass'); for (const t of G.traps.values()) t.cd = 0; done = 1; } }
    const hg = [...G.traps.values()].find(t => t.type === 'hourglass'); if (!hg) return [...G.traps.values()].map(t => t.type).join(',') + ' limit=' + W.api.stat.limit() + ' texts=' + G.texts.map(t => t.text).join('/'); hg.fuseAt = G.time + 2.2; hg.fuseLen = 3; hg.fuseTiles = [[hg.x, hg.y], [hg.x - 1, hg.y], [hg.x + 1, hg.y]];
    G.selected = 'pull'; A.setPaused(false); return 'ok'; }).then(v => console.log('board', v));
  await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(__dirname, 'out', `timed_board_${lang}.png`) });
  await p.evaluate(() => { window.__wanakan.api.setPaused(true); window.__wanakan.G.state = 'title'; });
  r.遊び方 = await p.evaluate(() => { document.querySelector('#btnHowto').click(); for (let i = 0; i < 40; i++) { if (/時間差|Delayed|延时|延時/.test(document.getElementById('helpTitle').textContent)) return document.getElementById('helpTitle').textContent; document.getElementById('helpNext').click(); } return '見つからない'; });
  await p.screenshot({ path: path.join(__dirname, 'out', `timed_help_${lang}.png`) });
  console.log(JSON.stringify(r, null, 1));
  console.log('pageerror:', errs.length ? errs : 'なし');
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
