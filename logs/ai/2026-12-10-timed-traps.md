# 2026-12-10 遠くから・時間差で動かす罠（起爆樽・時限の砂時計・引き紐）

- 担当: Claude Code（クラウド）。依頼: 峻「遠隔トラップや時間差などの特殊ギミック」→ Claude が出した3案に「作って」
- 土台: yuruge main d9431ca / trap-maiden finish/release-ready 023ffad（運び絨毯・落とし戸まで入り）
- 足した罠（16〜18番目。TRAP_ORDER の最後。セシルの合成には使えない NOFUSE）:
  - 起爆樽 remote（魔力30・再装填8秒）: 踏まれても爆発しない。盤面の樽をタップすると即爆発（火薬樽と同じ3x3、逃げる子も巻き込む）。ほかの爆発で誘爆、引き紐でも起爆。近くに侵入者がいると赤い輪が速く点滅。tapRemote()/detonate()
  - 時限の砂時計 hourglass（魔力25・再装填7秒）: 踏んだ侵入者を3秒遅くし、3秒後にそのマスと上下左右の5マスへ石（落石と同じ傷）。盤面に残り秒数と落ちるマス。hourglassT()
  - 引き紐 pull（魔力15・再装填5秒・向きあり）: 矢印の先5マスまでで一番近い罠を作動させる。上に侵入者がいれば普通に作動、いなくても落石・火柱・振り子刃・火薬樽・起爆樽・鈴・砂時計・引き紐は動く（PULL_OK）。それ以外は「空振り」。盤面に点線の紐と引く先の枠。pullTarget()/pullFire()
  - 熟練度: 起爆樽=強い火薬(威力×1.3)/短い導火線(再装填×0.7)、砂時計=早い砂(×0.6)/重い石(威力×1.3)、引き紐=長い紐(+2マス)/安い紐(魔力−5)
  - 遊び方に1ページ（遠くから・時間差で動かす罠）、初めて置いたときのひとこと、4言語
  - アイコンは峻さんのブラウザの Gemini で作った（前回の絨毯・落とし戸・火薬樽を見本に同じ画風）。元画像は /mnt/project-files/timed-traps/gemini/、Steam は art-src/icons/gemini_*.png
  - Steam: RANK_LAYOUT 4（作動回数に remote・hourglass・pull）。steam/leaderboard.md も更新
- パッチ: /mnt/project-files/timed-traps/patch/apply.py <game.html> [src/lang]（tr.json・icons/）。build 2026.12.10-b
- 確認: tools/sim/test_timed.js（踏んでも0・タップで45・誘爆・砂時計3秒後に踏んだ子と後から来た子に30・引き紐で空の火柱・引き紐で起爆・トラバサミは空振り・合成不可・訳の抜け）を両リポの src とビルド版、ja/en/zh-Hans/zh-Hant で。pageerror なし。test_push・test_makikomi も変わらず。i18n_check 抜けなし
- 次: 峻さんが遊んだ感想（強さ・値段）
