# テストF：ブロックフィギュア × 落ち着いた解説（テストEのトーン調整版）

```bash
./setup.sh                              # 音声合成・書体・three.js の取得
.voicevox/venv/bin/python voice.py      # 台詞の合成
./build.sh 出力.mp4                      # 約3分半（4コア）。numpy・scipy・ffmpeg・Playwright が必要
node render.mjs --thumb thumbnail.png
./sheet.sh 0 4.3 .5 確認.png            # 指定区間のコマ一覧（全編は ./sheets.sh .6 出力フォルダ）
./check.sh 出力.mp4                      # 尺・音量・無音・黒コマ・急な明暗変化の検査
```

- `src/block.js` ブロックフィギュア本体（箱・ヒンジ軸・印刷の顔）と関節の角度の刻み。造形はテストEのまま、髪だけ簡素にした
- `src/film.js` 配色、全カットの演技、カメラ、ラベル、字幕、サムネイル
- `src/stage.js` 背景・芝・ゴール・コーンと、相手の位置・空いた側の地面表示
- `src/engine.js` 素材、輪郭線、影、ボール、時間とイージング
- `lines.json` 台詞と字幕 ／ `mix.py` 効果音と劇伴
