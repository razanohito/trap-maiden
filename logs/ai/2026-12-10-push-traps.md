# 2026-12-10 決まったマスへ運ぶ罠（運び絨毯・落とし戸）

- 担当: Claude Code（クラウド）。依頼: 峻「被弾後に特定マスまで絶対に移動する系の罠はもう少し欲しい。例えばツルツル床や羽床はいい感じ」。参考は『影牢』（動画はこちらから見られなかった）。「パクリになりすぎないよう」に、名前・見た目・動きは館の世界に合わせて独自に作った
- 土台: yuruge main 7fefb79 / trap-maiden finish/release-ready f998c7c（一夜通し v2 まで入り）
- 足した罠（14・15番目。TRAP_ORDER の最後）:
  - 運び絨毯 carpet（魔力20・再装填5秒・向きあり）: 矢印の向きへ運ぶ。壁の手前、罠のあるマス、奈落で止まる（逃げる子のマスには入らない）。止まったマスの罠が連鎖で作動するので、絨毯→絨毯の乗り継ぎで角も曲がれる。倒れた体も運ぶ。carpetPath()
  - 落とし戸 chute（魔力25・再装填7秒・向きあり）: 矢印の向き5マス先（床でなければ手前の床。壁・奈落を越えてよい）の出口へ上から落とす。着地で目を回し（1秒）、出口の罠も作動。出口にいる侵入者には玉突き（戸の向きへ押し出す。fl.dir）。軽業師（noPush の頭目）は落ちない。盤面に出口の▼と点線、置く前は出口の枠。chuteSpot()
  - 熟練度: 絨毯=早い絨毯(再装填×0.6)/安い絨毯(魔力−8)、落とし戸=深い縦穴(威力×1.5)/軽い戸(再装填×0.65)
  - 遊び方に1ページ（運び絨毯と落とし戸）。初めて置いたときのひとこと。アイコンは仮に Claude が作った（石畳＋金枠、art/icon_carpet.png・icon_chute.png／Steam は art/icons/）
  - Steam: RANK_LAYOUT 3（作動回数の並びに mirror・carpet・chute）。steam/leaderboard.md も更新
- パッチ: /mnt/project-files/push-traps/patch/apply.py <game.html> [src/lang]（tr.json・icons/）。字体は yuruge=yfonts.py、trap-maiden=tools/make_fonts.py で作り直し。build 2026.12.10-a
- 確認: tools/sim/test_push.js（絨毯→火柱で止まって作動・乗り継ぎ・壁の手前・落とし戸の着地と目を回す・上からの玉突き・壁ごし）を ja/en/zh-Hans/zh-Hant、src とビルド版（両リポ）で。pageerror なし・訳の抜けなし。test_makikomi も変わらず。i18n_check 抜けなし。支度の画面（スマホ縦）で15個が並ぶのを確認
- 次: 峻さんが遊んだ感想（強さ・値段）、アイコンを Gemini などで描き直すか
