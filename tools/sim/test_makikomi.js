// 巻き込みコンボ（誘爆・引火・吹き飛ぶ体・連なり玉突き）と、ダメージ以外の罠（離れて鳴る鈴・さかさ鏡）を確かめる
// 使い方: python -m http.server 8766 --bind 127.0.0.1（リポジトリ直下）→ node tools/sim/test_makikomi.js [src|index] [ja|en|zh-Hans|zh-Hant]
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright');
const path = require('path'), fs = require('fs');
const which = process.argv[2] || 'src', lang = process.argv[3] || 'ja';
const url = process.env.GAME_URL || (which === 'index' ? 'http://127.0.0.1:8766/v2/index.html' : 'http://127.0.0.1:8766/src/game.html');
(async () => {
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const loc = { ja: 'ja-JP', en: 'en-US', 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW' }[lang] || 'ja-JP';
  const p = await (await b.newContext({ locale: loc, viewport: { width: 1280, height: 800 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(url); await p.evaluate(() => localStorage.clear()); await p.reload();
  const r = await p.evaluate(() => {
    const W = window.__wanakan, A = W.api; A.setRun('challenge', 1); A.startRun('lily', ['keg', 'fire', 'spring', 'mirror']); A.setPaused(true);
    const G = W.G; G.intro = null; G.phase = 1; G.foes.length = 0; G.spawnQueue = []; G.phaseBonus = 20; G.up.limit = 20;
    const foe = (type, x, y, hp = 400) => ({ type, hp, maxhp: hp, tx: x, ty: y, nx: x, ny: y, x, y, z: 0, prog: 0, moving: false, speed: 1.6, stun: 9, slow: 0, poison: 0, ptick: 1, fly: null, face: 1, flash: 0, dead: false, deadT: 0, seed: 0, door: [0, 4], lastDir: 1 });
    const run = (sec) => { for (let i = 0; i < sec * 60; i++) A.update(1 / 60); };
    const reset = () => { G.foes.length = 0; G.traps.clear(); G.fx = []; G.later = []; G.texts = []; G.lure = null; G.mana = 9999; G.combo = 0; };
    const texts = () => G.texts.map(t => t.text).join(' / ');
    // 横に9マス床が続く行を探す（逃げる子の行は避けて、逃げる子は遠くへ）
    let row = -1, x0 = -1;
    for (let y = 1; y < 9 && row < 0; y++) for (let x = 1; x + 8 < 15; x++) { let ok = true; for (let k = 0; k < 9; k++) if (!A.canPlace(x + k, y)) ok = false; if (ok) { row = y; x0 = x; break; } }
    const h = G.hero; Object.assign(h, { tx: 1, ty: row >= 5 ? 1 : 8, nx: 1, ny: row >= 5 ? 1 : 8, x: 1, y: row >= 5 ? 1 : 8, moving: false, inv: 99 });
    const put = (x, y, t, dir = 1) => { G.springDir = dir; A.placeTrap(x, y, t); const tr = G.traps.get(x + ',' + y); if (tr) tr.cd = 0; return tr; };
    const res = { 行: `${row} x0=${x0}` };
    // 1) 誘爆: 樽を3つ並べ、1つ目を踏ませる → 3連爆
    reset(); put(x0 + 1, row, 'keg'); put(x0 + 2, row, 'keg'); put(x0 + 3, row, 'keg');
    let a = foe('knight', x0 + 1, row); a.lastDir = 0; G.foes.push(a); A.triggerAt(x0 + 1, row, a, false); let seen = ''; for (let i = 0; i < 120; i++) { A.update(1 / 60); seen += texts(); }
    res.誘爆 = `誘爆の数=${G.chainBlasts || 0}（2が正しい） 樽の再装填=${[1, 2, 3].map(k => G.traps.get(x0 + k + ',' + row).cd > 0).join(',')} 文字=${[...new Set(seen.match(/誘爆！|3連爆！|Chain Blast!|3-Chain Blast!|殉爆！|3连爆！|3連爆！/g))]}`;
    // 2) 引火: 火柱の十字に樽 → 爆発
    reset(); G.chainBlasts = 0; put(x0 + 2, row, 'fire'); put(x0 + 3, row, 'keg');
    a = foe('knight', x0 + 2, row); const b2 = foe('thief', x0 + 4, row); G.foes.push(a, b2); A.triggerAt(x0 + 2, row, a, false); run(1.5);
    res.引火 = `誘爆の数=${G.chainBlasts}（1） 盗賊の傷=${400 - b2.hp}（45前後なら爆風が届いた）`;
    // 3) 吹き飛ぶ体: 倒れた侵入者のとなりで樽 → 体が飛んで、先の侵入者にぶつかる（玉突き）
    reset(); G.crashes = 0; put(x0 + 1, row, 'keg');
    const body = foe('knight', x0 + 2, row, 1); G.foes.push(body); body.hp = 0; body.down = 3; body.downT = 0; body.stun = 0;
    const tgt = foe('knight', x0 + 4, row); G.foes.push(tgt);
    a = foe('thief', x0 + 1, row); G.foes.push(a); A.triggerAt(x0 + 1, row, a, false);
    run(.85); res.吹き飛ぶ体 = `体が飛んだ=${!!body.fly || Math.round(body.x) !== x0 + 2}`; run(1.2);
    res.吹き飛ぶ体 += ` 体の位置=${Math.round(body.x)}（${x0 + 2}より右） 玉突き=${G.crashes}（1以上） 先の騎士が動いた=${Math.round(tgt.x) !== x0 + 4}`;
    // 4) 連なり玉突き: 跳ね床で飛ばした侵入者 → A → B
    reset(); G.crashes = 0; G.crashChain = 0; put(x0, row, 'spring', 1);
    const s1 = foe('knight', x0, row), c1 = foe('knight', x0 + 2, row), c2 = foe('knight', x0 + 4, row); G.foes.push(s1, c1, c2);
    A.triggerAt(x0, row, s1, false); let seen2 = ''; for (let i = 0; i < 120; i++) { A.update(1 / 60); seen2 += texts(); }
    res.連なり玉突き = `玉突き=${G.crashes} 最大の連なり=${G.crashChain || 0}（3なら3連玉突き） 文字=${[...new Set(seen2.match(/\d連玉突き！|\d-Chain Collision!|\d连撞球！|\d連撞球！/g))]}`;
    // 5) 跳ね床で倒れた体も飛ぶ
    reset(); put(x0, row, 'spring', 1); const bd2 = foe('knight', x0, row, 1); bd2.hp = 0; bd2.down = 3; bd2.downT = 0; G.foes.push(bd2);
    A.triggerAt(x0, row, bd2, false); run(1); res.跳ね床で体 = `位置=${Math.round(bd2.x)}（${x0 + 3}が正しい） 倒れたまま=${bd2.down > 0 || bd2.dead}`;
    // 6) 離れて鳴る鈴: 右向きに置くと4マス先で鳴る
    reset(); A.startRun('lily', ['bell', 'mirror', 'bear', 'fire']); A.setPaused(true);
    const G2 = W.G; G2.intro = null; G2.phase = 1; G2.foes.length = 0; G2.spawnQueue = []; G2.mana = 9999; G2.phaseBonus = 20;
    Object.assign(G2.hero, { tx: 1, ty: row >= 5 ? 1 : 8, nx: 1, ny: row >= 5 ? 1 : 8, x: 1, y: row >= 5 ? 1 : 8, moving: false, inv: 99 });
    G2.springDir = 1; A.placeTrap(x0, row, 'bell'); G2.traps.get(x0 + ',' + row).cd = 0;
    a = foe('knight', x0, row); G2.foes.push(a); A.triggerAt(x0, row, a, false);
    res.鈴 = `鳴った場所=${G2.lure && [G2.lure.x, G2.lure.y].join(',')}（${x0 + 4},${row} が正しい） 踏んだ場所=${x0},${row}`;
    // 7) さかさ鏡: 踏むと遠ざかる。後ろの侵入者と鉢合わせ
    G2.lure = null; G2.foes.length = 0; G2.traps.clear(); G2.later = []; G2.texts = [];
    const mx = x0 + 4; G2.springDir = 1; A.placeTrap(mx, row, 'mirror'); G2.traps.get(mx + ',' + row).cd = 0;
    const m1 = foe('knight', mx, row), m2 = foe('knight', mx + 1, row); m1.stun = 0; m2.stun = 0; m1.lastDir = 3; m2.lastDir = 3; G2.foes.push(m1, m2);
    const hd = (f) => { const fd = G2.runField || G2.field, c = fd.length / 10; return fd[f.tx + f.ty * c]; }; // 逃げる子までの歩く距離（直線ではなく、通路をたどった距離）
    A.triggerAt(mx, row, m1, false);
    res.さかさ鏡 = `さかさの残り=${m1.rev}`;
    let bumped = false; for (let i = 0; i < 180 && !bumped; i++) { A.update(1 / 60); if (G2.bumps) bumped = true; }
    res.さかさ鏡 += ` 鉢合わせ=${G2.bumps || 0}（1以上） 文字=${G2.texts.map(t => t.text).filter(t => /鉢合わせ|Head-on|迎面/.test(t)).join(',')}`;
    G2.foes.length = 0; const m3 = foe('knight', mx, row); m3.stun = 0; G2.foes.push(m3); G2.traps.get(mx + ',' + row).cd = 0; A.triggerAt(mx, row, m3, false);
    A.update(1 / 60); const e0 = hd(m3); const hq = { tx: G2.hero.tx, ty: G2.hero.ty, nx: G2.hero.tx, ny: G2.hero.ty, x: G2.hero.tx, y: G2.hero.ty }; for (let i = 0; i < 150; i++) { Object.assign(G2.hero, hq, { moving: false }); A.update(1 / 60); } res.さかさ鏡 += ` 逃げる子との距離 ${e0}→${hd(m3)}（増えれば遠ざかった）`;
    // 鈴が鳴っている間も、さかさまの侵入者は逃げる子から遠ざかる（鈴の場所を逃げる子の向こうに）
    G2.foes.length = 0; const m4 = foe('knight', mx, row); m4.stun = 0; G2.foes.push(m4); G2.traps.get(mx + ',' + row).cd = 0; A.triggerAt(mx, row, m4, false);
    G2.hero.inv = 99; A.update(1 / 60); const f0 = hd(m4); let worst = 0; const hp0 = { tx: G2.hero.tx, ty: G2.hero.ty, nx: G2.hero.tx, ny: G2.hero.ty, x: G2.hero.tx, y: G2.hero.ty }; for (let i = 0; i < 150; i++) { Object.assign(G2.hero, hp0, { moving: false }); G2.lure = { x: G2.hero.tx, y: G2.hero.ty === 1 ? 8 : 1, t: 3 }; A.update(1 / 60); worst = Math.min(worst, hd(m4) - f0); }
    res.さかさ鏡 += ` 鈴の間も遠ざかる=${hd(m4) >= f0}（${f0}→${hd(m4)}）`;
    return res;
  });
  // 遊び方の新しいページと練習
  await p.evaluate(() => { const W = window.__wanakan; W.G.state = 'title'; });
  fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
  const shots = {};
  for (const [id, re] of [['boom', /誘爆|Chain Blasts|殉爆/], ['bell', /踏む所|switch and ring|踩的地方/], ['mirror', /さかさ鏡（|Reversal \(|颠倒镜（|顛倒鏡（/]]) {
    shots[id] = await p.evaluate((src) => { document.querySelector('#btnHowto').click(); const re = new RegExp(src); for (let i = 0; i < 30; i++) { if (re.test(document.getElementById('helpTitle').textContent)) return document.getElementById('helpTitle').textContent; document.getElementById('helpNext').click(); } return '見つからない'; }, re.source);
    await p.screenshot({ path: path.join(__dirname, 'out', `makikomi_help_${id}_${lang}.png`) });
    await p.evaluate(() => document.getElementById('helpClose').click());
  }
  r.遊び方 = shots;
  r.練習 = await p.evaluate(() => { window.__wanakan.api.showTrain(); return [...document.querySelectorAll('#lessonList .lesson b')].map(b => b.textContent).slice(-2).join(' | '); });
  await p.screenshot({ path: path.join(__dirname, 'out', `makikomi_train_${lang}.png`) });
  console.log(JSON.stringify(r, null, 1));
  console.log('pageerror:', errs.length ? errs : 'なし');
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
