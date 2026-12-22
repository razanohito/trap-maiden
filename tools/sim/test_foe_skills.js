// 罠封じの侵入者（杭打ち騎士・封じ手の盗賊・踏ん張り兵）を確かめる
// 使い方: python -m http.server 8767 --bind 127.0.0.1（リポジトリ直下）→ node tools/sim/test_foe_skills.js [src|index] [ja|en|zh-Hans|zh-Hant]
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
    const W = window.__wanakan, A = W.api; const res = {}; let ok = true; const chk = (name, cond, info) => { res[name] = (cond ? 'OK ' : 'NG ') + info; if (!cond) ok = false; };
    // 1) 出す数
    const plan = (mode, n, opt) => { A.setRun(mode, opt.stage || n); return JSON.stringify(A.skillPlan(n, opt)); };
    chk('出す数', plan('stage', 6, { stage: 20 }) === '{}' && plan('stage', 6, { stage: 21 }) === '{"knight":1}' && plan('stage', 7, { stage: 26 }) === '{"knight":1,"thief":1}' && plan('stage', 8, { stage: 31 }) === '{"knight":2,"thief":2,"heavy":2}' && plan('stage', 10, { stage: 40 }) === '{"knight":3,"thief":3,"heavy":3}' && plan('stage', 4, { stage: 1, hard: true }) === '{"knight":1}' && plan('challenge', 5, {}) === '{}' && plan('challenge', 8, {}) === '{"knight":1,"thief":1,"heavy":1}',
      [plan('stage', 6, { stage: 21 }), plan('stage', 8, { stage: 31 }), plan('stage', 10, { stage: 40 }), plan('challenge', 9, {})].join(' '));
    A.setRun('challenge', 1); A.startRun('lily', ['bear', 'spring', 'rock', 'fire']); A.setPaused(true);
    const G = W.G; G.intro = null; G.phase = 1; G.foes.length = 0; G.spawnQueue = []; G.phaseBonus = 20; G.skillPlan = {};
    const foe = (type, x, y, skill, hp = 400) => { const f = { type, hp, maxhp: hp, tx: x, ty: y, nx: x, ny: y, x, y, z: 0, prog: 0, moving: false, speed: 1.6, stun: 0, slow: 0, poison: 0, ptick: 1, fly: null, face: 1, flash: 0, dead: false, deadT: 0, seed: 0, door: [x - 3, y], lastDir: 1 }; if (skill) { f.skill = skill; f.sk = { charge: 0, chargeMax: 1, next: 0, used: false, target: null }; } G.foes.push(f); return f; };
    const run = (sec) => { for (let i = 0; i < sec * 60; i++) A.update(1 / 60); };
    const reset = () => { G.foes.length = 0; G.traps.clear(); G.fx = []; G.later = []; G.texts = []; G.lure = null; G.mana = 9999; G.combo = 0; G.fired = {}; G.stakes = []; G.up.limit = 20; };
    let row = -1, x0 = -1;
    const COLS = W.mt.COLS; for (let y = 2; y < 9 && row < 0; y++) for (let x = 2; x + 7 < COLS; x++) { let ok2 = true; for (let k = -1; k < 7; k++) if (!A.canPlace(x + k, y)) ok2 = false; if (ok2) { row = y; x0 = x; break; } }
    const h = G.hero; Object.assign(h, { tx: 1, ty: row >= 5 ? 1 : 8, nx: 1, ny: row >= 5 ? 1 : 8, x: 1, y: row >= 5 ? 1 : 8, moving: false, inv: 99 });
    const put = (x, y, t, dir = 1) => { G.springDir = dir; A.placeTrap(x, y, t); const tr = G.traps.get(x + ',' + y); if (tr) tr.cd = 0; return tr; };
    res.場所 = `row=${row} x0=${x0}`;
    // 2) 杭打ち騎士: 構え1.2秒 → 杭。3x3に置けない。倒すと抜ける
    reset(); put(x0 + 1, row, 'bear'); let a = foe('knight', x0, row, 'stake'); a.stun = 0;
    const pre = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (A.canPlace(x0 + dx, row + dy) && !G.traps.has((x0 + dx) + ',' + (row + dy))) pre.push([x0 + dx, row + dy]);
    run(.1); const charging = a.sk.charge > 0; run(1.3);
    const st = G.stakes.length, cant = pre.every(([x, y]) => !A.canPlace(x, y)) && A.canPlace(x0 + 3, row);
    const before = G.traps.size; A.placeTrap(x0 - 1, row, 'rock'); const blocked = G.traps.size === before;
    A.placeTrap(x0 + 1, row, 'bear'); const keepBear = G.traps.has((x0 + 1) + ',' + row); // 杭の内の罠は撤去もできない
    a.hp = 1; G.hitSrc = 'rock'; A.hitFoe ? A.hitFoe(a, 50) : null; G.hitSrc = null; run(.1);
    chk('杭打ち', charging && st === 1 && cant && blocked && keepBear && G.stakes.length === 0, `構え=${charging} 杭=${st} 3x3置けない=${cant} 置くのを断る=${blocked} 撤去できない=${keepBear} 倒すと抜ける=${G.stakes.length === 0}`);
    // 3) 構えている間に罠を当てると阻止
    reset(); put(x0 + 1, row, "bear"); put(x0, row, "bear"); if (!G.traps.get(x0 + ',' + row)) return res; a = foe('knight', x0, row, 'stake');
    run(.3); G.traps.get(x0 + ',' + row).cd = 0; A.triggerAt(x0, row, a, false); run(1.5);
    chk('阻止', G.stakes.length === 0 && a.sk.used === false && a.sk.next > G.time - 2, `杭=${G.stakes.length} 次に狙う=${(a.sk.next - G.time).toFixed(1)}秒後`);
    // 4) 封じ手の盗賊: よく働いた罠を封印 → 踏んでも作動しない → 12秒で解ける / 倒すと解ける
    reset(); const t1 = put(x0 + 1, row, 'fire'), t2 = put(x0 - 1, row, 'rock'); t1.hits = 5; t2.hits = 1; a = foe('thief', x0, row, 'seal'); a.speed = 0.0001;
    run(1.4); const sealed1 = !!t1.seal, sealed2 = !!t2.seal;
    const k = foe('knight', x0 + 1, row, null); G.fired = {}; A.triggerAt(x0 + 1, row, k, false); const fired = (G.fired.fire || 0);
    run(12); const freed = !t1.seal;
    chk('封印', sealed1 && !sealed2 && fired === 0 && freed, `ねらい=火柱(よく作動)${sealed1} 落石${sealed2} 封印中の作動=${fired} 12秒で解ける=${freed}`);
    reset(); const t3 = put(x0 + 1, row, 'bear'); a = foe('thief', x0, row, 'seal'); a.speed = .0001; run(1.4); const s3 = !!t3.seal;
    A.placeTrap(x0 + 1, row, 'bear'); const keep3 = G.traps.has((x0 + 1) + ',' + row);
    a.hp = 1; A.hitFoe(a, 50); run(.1);
    chk('封印を倒して解く', s3 && keep3 && !t3.seal, `封印=${s3} 撤去できない=${keep3} 倒すと解ける=${!t3.seal}`);
    // 5) 踏ん張り兵: 盾の内（自分と隣）は跳ね床で飛ばない。外は飛ぶ。6秒で切れる
    reset(); a = foe('heavy', x0 + 3, row, 'anchor'); a.speed = .0001; run(1.1); const on = a.anchorT > G.time;
    put(x0 + 2, row, 'spring', 0); const n1 = foe('knight', x0 + 2, row, null); n1.speed = .0001; A.triggerAt(x0 + 2, row, n1, false); run(.6); const stay = Math.round(n1.y) === row && Math.round(n1.x) === x0 + 2;
    put(x0 + 6, row, 'spring', 0); const n2 = foe('knight', x0 + 6, row, null); n2.speed = .0001; A.triggerAt(x0 + 6, row, n2, false); run(.6); const flew = Math.round(n2.y) !== row;
    run(6); G.traps.get((x0 + 2) + ',' + row).cd = 0; n1.stun = 0; A.triggerAt(x0 + 2, row, n1, false); run(.6); const after = Math.round(n1.y) !== row;
    chk('踏ん張り', on && stay && flew && after, `盾=${on} 隣は飛ばない=${stay} 離れていれば飛ぶ=${flew} 6秒後は飛ぶ=${after}`);
    // 6) ステージ31の夜をそのまま流して、能力持ちが計画どおり出るか
    A.setRun('stage', 31); A.startRun('lily', ['bear', 'spring', 'rock', 'fire']); A.setPaused(true); const G2 = W.G; G2.intro = null;
    const want = JSON.stringify(G2.skillPlan), wantN = Object.fromEntries(Object.entries(G2.skillPlan).map(([t, n]) => [t, Math.min(n, G2.phaseQ.flat().filter(q => q === t).length)])); A.setPaused(false); A.beginDefense(); A.setPaused(true); const seen = new Set();
    for (let i = 0; i < 60 * 200 && G2.state === 'play'; i++) { A.update(1 / 60); for (const f of G2.foes) if (f.skill) seen.add(f); G2.hero.inv = 9999; G2.hero.hp = 9; }
    const cnt = {}; for (const f of seen) cnt[f.skill] = (cnt[f.skill] || 0) + 1;
    chk('ステージ31で出る数', (cnt.stake || 0) === wantN.knight && (cnt.seal || 0) === wantN.thief && (cnt.anchor || 0) === wantN.heavy, `計画=${want} 来る数で頭打ち=${JSON.stringify(wantN)} 出た=${JSON.stringify(cnt)}`);
    res.訳の抜け = W.missing().filter(k => /杭|封|踏ん張り|阻止|置けない|飛ばない/.test(k));
    res.全体 = ok ? 'OK' : 'NG';
    return res;
  });
  console.log(JSON.stringify(r, null, 1));
  console.log('pageerror:', errs.length ? errs : 'なし');
  await b.close();
  if (r.全体 !== 'OK' || errs.length) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
