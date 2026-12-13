# AIネタラボ Shorts: AIにサブスク全部洗い出させたら月4,000円超浮いた

YouTube @ainetalab 向け縦型Shorts（1080×1920 / 30fps / 40.0秒）。実写・外部画像なしで、全部 Remotion のコード描画。

## 再実行
```bash
./render.sh
```
1. `setup_voicevox.sh` … VOICEVOX CORE 0.16.2（Python）、ONNX Runtime 1.17.3、OpenJTalk辞書、4.vvm（玄野武宏 ノーマル id=11）を `.voicevox/` に入れる
2. `voice/synth.py` … `script.json` の台本を1文ずつ合成し（話速1.1）、`public/narration.wav` と `src/timeline.json` を書き出す
3. Remotion … `Main`（動画）と `Thumbnail`（静止画）をレンダリングして `out/` に出力

## 字幕・映像の同期
- AudioQuery のモーラ長（子音＋母音＋句読点ポーズ、話速補正後）を積算して、モーラ単位の時刻表を作る
- 字幕チャンク（`subs`）と映像キュー（`cues`）は「文頭からのテキスト」で指定し、そのモーラ数から時刻を引く
- シーン境界・金額の表示タイミングはすべて `timeline.json` から算出するので、台本の読みや話速が変わっても自動で追従する
- 字幕を連結した文字列が台本と一致するかを合成時に検査する

## ファイル
- `script.json` 台本（文言変更禁止）・字幕分割・キュー
- `src/Main.tsx` 4シーン＋字幕、`src/Thumbnail.tsx` サムネイル、`src/parts.tsx` 共通部品、`src/theme.ts` 色とセーフゾーン
- `out/` 成果物（mp4 / thumbnail.png / description.txt）
