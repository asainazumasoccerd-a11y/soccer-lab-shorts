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
