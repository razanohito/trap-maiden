// 装飾品（頭目の落とし物）と、子ごとの育ち方を確かめる
// 使い方: python -m http.server 8766 --bind 127.0.0.1（リポジトリ直下）→ node tools/sim/test_gear.js [src|index（v2/index.html）] [ja|en|zh-Hans|zh-Hant]
//   Chrome が無い環境では CHROMIUM=/path/to/chromium を付ける
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const page = process.argv[2] === 'index' ? 'v2/index.html' : 'src/game.html';
const LANG = process.argv[3] || 'ja';
(async () => {
  const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM, headless: true } : { channel: 'chrome', headless: true });
  const p = await (await b.newContext({ viewport: { width: 1100, height: 900 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto('http://127.0.0.1:8766/' + page);
  await p.evaluate(l => { localStorage.clear(); localStorage.setItem('trapoflily-lang', l); }, LANG); await p.reload();
  const r = await p.evaluate(LANG => {
    const ok = [], bad = [], check = (name, cond, info) => (cond ? ok : bad).push(name + (info !== undefined ? ' → ' + JSON.stringify(info) : ''));
    const X = window.__wanakan, A = X.api, $ = q => document.querySelector(q);
    const LO = ['bear', 'spring', 'rock', 'fire'];
    A.openGrow('ovTitle'); A.setGrowTab('gear');
    check('装飾品タブが出る', !!$('#gearWho') && !!$('#gearPath') && document.querySelectorAll('.gearcard').length === 8);
    check('まだ倒していない頭目の装飾品は押せない', [...document.querySelectorAll('.gearcard')].every(b => b.disabled));
    check('枠は1つから', A.gearSlots() === 1);
    [1, 2, 3].forEach(A.beatBoss); A.setGrowTab('gear');
    check('倒した頭目の装飾品は押せる', !$('#gear-bell').disabled && !$('#gear-ring').disabled && $('#gear-mark').disabled);
    $('#gear-bell').click();
    check('押すと身につける', JSON.stringify(A.gearOf('lily')) === '["bell"]', A.gearOf('lily'));
    $('#gear-ring').click();
    check('枠が1つなら入れ替わる', JSON.stringify(A.gearOf('lily')) === '["ring"]', A.gearOf('lily'));
    $('#gearc-mina').click(); $('#gear-ring').click();
    check('ほかの子に付けると、元の子からは外れる', JSON.stringify(A.gearOf('mina')) === '["ring"]' && A.gearOf('lily').length === 0, [A.gearOf('lily'), A.gearOf('mina')]);
    A.beatBoss(4); A.setGrowTab('gear');
    check('4つ集めると枠が2つ', A.gearSlots() === 2);
    $('#gear-bell').click();
    check('2つ目の枠に入る', JSON.stringify(A.gearOf('mina')) === '["ring","bell"]', A.gearOf('mina'));
    $('#gear-bell').click();
    check('もう一度押すと外す', JSON.stringify(A.gearOf('mina')) === '["ring"]', A.gearOf('mina'));
    $('#gear-bell').click();
    for (let i = 0; i < 8; i++) A.bondAdd('mina');
    check('なじみ8でLv2', A.bondLv('mina') === 2, A.bondLv('mina'));
    check('負けず嫌いのLv2は威力+1・設置+1', JSON.stringify(A.pathUps('mina')) === '{"power":1,"arm":1}', A.pathUps('mina'));
    A.setGrowTab('gear'); $('#gearp-1').click();
    check('しぶとい子に変えると魔力+1・体力+1', JSON.stringify(A.pathUps('mina')) === '{"regen":1,"hp":1}', A.pathUps('mina'));
    for (let i = 0; i < 7; i++) A.bondAdd('mina');
    check('なじみ15でLv3（魔力+2・体力+1）', JSON.stringify(A.pathUps('mina')) === '{"regen":2,"hp":1}', A.pathUps('mina'));
    A.setRun('stage', 1); A.startRun('mina', LO, true);
    check('ステージ1のミーナ: 体力 3+1(鈴)+1(育ち方)=5', A.stat.maxHp() === 5, A.stat.maxHp());
    check('ステージ1のミーナ: 速さ +2段階', X.G.up.speed === 2, X.G.up.speed);
    check('ステージ1のミーナ: 魔力の回復 +2段階', X.G.up.regen === 2, X.G.up.regen);
    A.beatBoss(8); A.gearToggle('noel', 'clock');
    A.setRun('stage', 1); A.startRun('noel', LO, true);
    check('止まり時計で連続の受付が4秒', Math.abs(A.comboWin() - 4) < 1e-9, A.comboWin());
    A.setRun('challenge', 1); A.startRun('mina', LO, true);
    check('チャレンジでは効かない', A.stat.maxHp() === 3 && A.comboWin() === 3.5, [A.stat.maxHp(), A.comboWin()]);
    A.setRun('endless', 1); A.startRun('noel', LO, true);
    check('無限の夜では効かない', A.comboWin() === 3.5, A.comboWin());
    const sv = JSON.parse(localStorage.getItem('trapoflily-gear'));
    check('保存される', sv && sv.wear.mina && sv.bond.mina === 15 && sv.path.mina === 1, sv);
    A.setRun('stage', 1); A.setSelChar('mina'); A.renderConfirm();
    check('支度の画面に育ち方と装飾品が出る', LANG !== 'ja' || /しぶとい子/.test($('#selConfirm').textContent), $('#selConfirm').textContent.slice(-60));
    if (LANG !== 'ja') {
      const JP = LANG === 'en' ? /[぀-ヿ㐀-鿿]+/g : /[぀-ゟ゠-ヺ]+/g; A.setGrowTab('gear');
      const left = ($('#ovGrow').textContent.match(JP) || []).slice(0, 20); check('装飾品の画面に日本語が残らない', !left.length, left);
    }
    return { ok, bad };
  }, LANG);
  // ステージをクリアすると、その子のなじみが1つ増える
  await p.evaluate(() => { const A = window.__wanakan.api; A.setGrowTab('up'); A.setRun('stage', 1); A.startRun('cecil', ['bear', 'spring', 'rock', 'fire'], true); const G = window.__wanakan.G; G.intro = null; A.beginDefense(); G.phase = 3; G.spawnQueue = []; G.foes.length = 0; });
  await p.waitForTimeout(4200);
  const bond = await p.evaluate(() => window.__wanakan.api.bondN('cecil'));
  (bond === 1 ? r.ok : r.bad).push('ステージをクリアするとなじみが1つ増える → ' + bond);
  console.log(`[${LANG}] OK ${r.ok.length}`); r.ok.forEach(x => console.log('  ✓ ' + x));
  console.log(`[${LANG}] NG ${r.bad.length}`); r.bad.forEach(x => console.log('  ✗ ' + x));
  if (errs.length) console.log('page errors:', errs);
  await b.close();
  process.exit(r.bad.length || errs.length ? 1 : 0);
})();
