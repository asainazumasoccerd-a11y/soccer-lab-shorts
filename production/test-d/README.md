# テストD：関節のない丸い生き物の2Dアニメ

```bash
./setup.sh                              # 音声合成と書体の取得（初回だけ）
.voicevox/venv/bin/python voice.py      # 台詞の合成（lines.json）
./build.sh 出力.mp4                      # numpy・scipy・ffmpeg・Playwright が必要。約45秒
node render.mjs --thumb thumbnail.png
```

- `src/chara.js`：キャラクター。`KIND` が見た目、`BASE` が動かせる項目
- `src/stage.js`：背景とカメラ
- `src/film.js`：全カットの芝居、文字、字幕
- `mix.py`：効果音と音楽の合成、音量合わせ
- 確認用：`./sheet.sh 開始 終了 間隔 出力.png`、`node render.mjs --sheet 設定表.jpg`
