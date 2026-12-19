# コミュラボ Shorts

制作環境は AIネタラボ（ainetalab/）の Remotion ＋ VOICEVOX CORE（玄野武宏 id=11）構成をコピーして流用。
実写・外部画像・人物なし。吹き出し・カード・図解はすべてコード描画。

## 1本目: 「空いてる？」に即答しない返し

1080×1920 / 30fps / 42.6秒 / -15 LUFS

```bash
./render.sh
```
1. `setup_voicevox.sh` … VOICEVOX CORE 0.16.2、ONNX Runtime、OpenJTalk辞書、4.vvm を `.voicevox/` に導入
2. `voice/synth.py` … `script.json`（台本・文言変更禁止）を1文ずつ合成（話速1.0）→ `public/narration.wav` と `src/timeline.json`
3. Remotion … `DeclineThumb`（サムネイル）と `Decline`（動画）をレンダリング
4. ffmpeg loudnorm 2パスで -15 LUFS / TP -1.5 dBTP に正規化

- 字幕・シーン境界・アニメーションはすべて `timeline.json`（モーラ単位の時刻）から算出し、音声と同期
- 画面に同じ文言を大きく出す箇所（誘いの吹き出し、返しの一言、まとめの一文）は `script.json` の `hide` で字幕を出さない
- セーフゾーン: 上下250px・右160px（`src/theme.ts`）
- 成果物: `out1/commulabo-decline-shorts.mp4`, `out1/thumbnail.png`, `out1/description.txt`

## 2本目: 同じ仕事を振られた時の返し

1080×1920 / 30fps / 43.5秒 / -15 LUFS

```bash
./render2.sh
```
- 台本 `script2.json`（文言変更禁止。「A」は読みだけ「エー」に補正）→ `public/narration2.wav`, `src/timeline2.json`
- Remotion: `BoundaryThumb`（サムネイル）, `Boundary`（動画）… `src/Boundary.tsx`
- 字幕を出さない箇所（同じ文言を画面に大きく出すため）: 「これもお願い」「また同じ仕事が来た」「優先順位を決めるのは相手になります」、返しの一言、「今の優先業務／対応できる時期」（カード表示）、「これが境界線です」（境界線チップ）、まとめの一文
- 成果物: `out2/commulabo-boundary-shorts.mp4`, `out2/thumbnail.png`, `out2/description.txt`, `out2/brief.md`

## 3本目: 雑談が止まる質問

1080×1920 / 30fps / 42.9秒 / -15.2 LUFS

```bash
./render3.sh
```
- 台本 `script3.json`（文言変更禁止。「2人」は読みだけ「ふたり」に補正）→ `public/narration3.wav`, `src/timeline3.json`
- Remotion: `SmallTalkThumb`（サムネイル）, `SmallTalk`（動画）… `src/SmallTalk.tsx`
- 字幕を出さない箇所（同じ文言を吹き出しで大きく出すため）: 「最近どうですか？」「まあ、普通です」「昨日、何時に帰れました？」「昨日は早かったです。今日は残業ですけど」、まとめの「質問を小さくすることです」
- 人物は頭＋胴の図形ピクトのみ（顔・身体動作なし）
- 成果物: `out3/commulabo-smalltalk-shorts.mp4`, `out3/thumbnail.png`, `out3/description.txt`, `out3/brief.md`

## 4本目: 返信を急かさない返し

1080×1920 / 30fps / 40.0秒 / -15.4 LUFS

```bash
./render4.sh
```
- 台本 `script4.json`（文言変更禁止。読みだけ「LINE」→ライン、「明日の昼」→あしたのひる、「「今すぐ答える」という」は括弧の間を詰めて合成）→ `public/narration4.wav`, `src/timeline4.json`
- Remotion: `ReplyThumb`（サムネイル）, `Reply`（動画）… `src/Reply.tsx`
- チャット画面は汎用の枠のみ（特定アプリのロゴ・配色・画面は再現しない）
- 字幕を出さない箇所（同じ文言を画面に大きく出すため）: 「相手に「今すぐ答える」という」（重りの表示）、「内容が重いか」「答える材料が揃っていないことが多いからです」（理由カード）、返しの一言、まとめの一文
- 成果物: `out4/commulabo-distance-shorts.mp4`, `out4/thumbnail.png`, `out4/description.txt`, `out4/brief.md`

## 5本目: 説明が長い人の返し

1080×1920 / 30fps / 40.0秒 / -15.2 LUFS（TP -1.2 dBFS）

```bash
./render5.sh
```
- 台本 `script5.json`（文言変更禁止。読みだけ「A」→エー、「2つ」→ふたつ。話速0.95）→ `public/narration5.wav`, `src/timeline5.json`
- Remotion: `ExplainThumb`（サムネイル）, `Explain`（動画）… `src/Explain.tsx`
- 箱（経緯／結論／理由）の並びを1つの図で動かし、経緯→結論 → 結論→理由 → 経緯を後ろに小さく、と並び替える
- 字幕を出さない箇所（同じ文言を画面に大きく出すため）: 「で、結論は？」（割り込み吹き出し）、返しの一言、まとめの一文
- 成果物: `out5/commulabo-explain-shorts.mp4`, `out5/thumbnail.png`, `out5/description.txt`, `out5/brief.md`
