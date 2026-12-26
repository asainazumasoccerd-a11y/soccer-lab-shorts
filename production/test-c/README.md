# テストC：熱血少年サッカーアニメ風（テストBの作り直し）

```bash
npm i
F=https://raw.githubusercontent.com/google/fonts/main/ofl; mkdir -p fonts
curl -sSfL -o fonts/Potta.ttf $F/pottaone/PottaOne-Regular.ttf
curl -sSfL -o fonts/Maru.ttf $F/mplusrounded1c/MPLUSRounded1c-Black.ttf
curl -sSfL -o fonts/Reggae.ttf $F/reggaeone/ReggaeOne-Regular.ttf
python3 voice.py        # VOICEVOX 0.26.2 を localhost:50021 で起動しておく
./build.sh 出力.mp4      # numpy・scipy・ffmpeg・Playwright が必要。約2分半
node render.mjs --thumb thumbnail.png
./sheet.sh 0 4.3 .5 確認.png   # 指定区間のコマ一覧
./check.sh 出力.mp4      # 尺・音量・無音・黒コマ・点滅の検査
```

- `src/engine.js` キャラクター（体・顔・髪の遅れ）、3段の影、ふち光、太い輪郭線
- `src/stage.js` 背景、芝、ゴール、コーン、「視界が開ける」地面の演出
- `src/film.js` 全カットの演技、カメラ、カットイン、集中線、描き文字、字幕、サムネイル
- `lines.json` 台詞と字幕 ／ `mix.py` 効果音と劇伴（絵のタイミングに合わせて合成）
