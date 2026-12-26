# テストE：ブロックフィギュア × 熱血アニメ演出

```bash
./setup.sh                              # 音声合成・書体・three.js の取得
.voicevox/venv/bin/python voice.py      # 台詞の合成
./build.sh 出力.mp4                      # 約2分。numpy・scipy・ffmpeg・Playwright が必要
node render.mjs --thumb thumbnail.png
./sheet.sh 0 4.3 .5 確認.png            # 指定区間のコマ一覧（全編は ./sheets.sh .45 出力フォルダ）
./check.sh 出力.mp4                      # 尺・音量・無音・黒コマ・点滅の検査
```

- `src/block.js` ブロックフィギュア本体（箱・ヒンジ軸・髪パーツ・印刷の顔）、関節の角度の刻み、接地
- `src/engine.js` 樹脂風の素材、輪郭線、影、ボール、時間とイージング
- `src/film.js` 全カットの演技、カメラ、カットイン、「見る」演出、描き文字、字幕、サムネイル
- `src/stage.js` 背景・芝・ゴール・コーン（テストCと同じ）
- `lines.json` 台詞と字幕 ／ `mix.py` 効果音と劇伴
