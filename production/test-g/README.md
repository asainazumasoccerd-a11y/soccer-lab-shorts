# テストG：統合版（選手視点の「見える／見えない」× ブロックフィギュア × 落ち着いた語り × ループ）

```bash
./setup.sh                              # 音声合成・書体・three.js の取得
.voicevox/venv/bin/python voice.py      # 台詞の合成
./build.sh 出力.mp4                      # 約2分半（4コア）。numpy・scipy・ffmpeg・Playwright が必要
node render.mjs --thumb thumbnail.png
./sheet.sh 0 4.3 .5 確認.png            # 指定区間のコマ一覧（全編は ./sheets.sh .6 出力フォルダ）
./check.sh 出力.mp4                      # 尺・音量・無音・黒コマ・急な明暗変化の検査
```

- `src/film.js` 全カットの演技、カメラ、カットイン、字幕、サムネイル。`W0` が冒頭と最後で共有する場面（ループのつなぎ）
- `src/engine.js` 素材・影・ボール・イージング。`VIS`／`SEE` が「見えている所だけ明るい」表現（全素材に共通）
- `src/block.js` ブロックフィギュア本体と関節の刻み（テストE・Fと同じ）
- `src/stage.js` 背景・芝・ゴール・コーンと、相手／味方の足元の印
- `lines.json` 台詞と字幕 ／ `mix.py` 効果音と劇伴（曲は動画の長さにちょうど収まり、終わりが冒頭へ続く）
