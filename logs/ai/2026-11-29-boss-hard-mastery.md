# 2026-11-29 頭目・部屋の仕掛け・裏40・罠の熟練度をストア版にも入れる

- 担当: Claude Code（クラウド）。依頼: コーディネーター経由「Steam版にも同じように取り込んで（発売の本命は Steam 版なので両方そろえる）」
- もと: スマホ版（yuruge/trap-of-lily、PR #7 → main）に、共有リンク（claude.ai Artifact）の版から取り込んだもの。そのときの差分（土台 yuruge ac76470 → リンク先の版）を、こちらの src/game.html に 3-way マージ（git merge-file）で当てた
- 衝突 7か所は手で直した（色はこちらの値のまま。連携技 noteChain はこちらに無いので外した。夜明けの sendUsage は残した）
- 入ったもの: 頭目 boss1〜8、部屋の仕掛け 7種（NEWDEV）、裏40、罠の熟練度（育成画面の「罠の熟練度」ボタン）、実績4つ。頭目の札（.stg.boss）は言語ごとに「頭目 / BOSS / 头目 / 頭目」
- 訳: 新しい文言 112件を src/lang/en.js・zh-Hans.js・zh-Hant.js に（スマホ版と同じ訳）。tools/i18n_check.py で抜け 0
- 字体: tools/make_fonts.py を流し直し（丸ゴシックと Noto に新しい字が入った。ロゴの字体は変わらないので元のまま）
- 確認:
  - 頭目 8人とも各章の最後のステージで出る、pageerror なし
  - 裏40・熟練度の画面を ja / en / zh-Hans / zh-Hant で確認、訳の抜けなし
  - tools/sim/test_lang.js index（en・zh-Hans・zh-Hant）: 訳のない文言 0、pageerror なし
  - エンディングのテスト、desktop/test/test_desktop.js（Electron）も OK
