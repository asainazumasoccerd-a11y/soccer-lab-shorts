# テストB：セル風3Dアニメ

```bash
npm i
F=https://raw.githubusercontent.com/google/fonts/main/ofl; mkdir -p fonts
curl -sSfL -o fonts/Potta.ttf $F/pottaone/PottaOne-Regular.ttf
curl -sSfL -o fonts/Maru.ttf $F/mplusrounded1c/MPLUSRounded1c-Black.ttf
curl -sSfL -o fonts/Reggae.ttf $F/reggaeone/ReggaeOne-Regular.ttf
python3 voice.py        # VOICEVOX を localhost:50021 で起動しておく
./build.sh 出力.mp4      # numpy・scipy・ffmpeg・Playwright が必要。約1分半
node render.mjs --thumb thumbnail.png
./sheet.sh 0 4.3 .5 確認.png   # 指定区間のコマ一覧
```

- `src/engine.js` キャラクター（体・顔・髪の遅れ）、セル塗り、輪郭線、イージング
- `src/stage.js` 背景、芝、ゴール、コーン
- `src/film.js` 全カットの演技、カメラ、コマ打ち、描き文字、字幕、サムネイル
- `lines.json` 台詞と字幕 ／ `mix.py` 効果音と劇伴（絵のタイミングに合わせて合成）
