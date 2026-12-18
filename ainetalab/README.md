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

---

# 2本目: ふるさと納税、AIに上限を聞いたら危なかった話

1080×1920 / 30fps / 39.5秒。デザイン・字幕・VOICEVOX導入は1本目と共通（`parts.tsx` / `theme.ts` / `fonts.ts` / `setup_voicevox.sh` / `voice/synth.py`）。

```bash
./render2.sh
```
- `script2.json` 台本（文言変更禁止）・字幕分割・キュー → `voice/synth.py script2.json narration2.wav timeline2.json`
- `src/Furusato.tsx` 4シーン（フック／問題／分担図／CTA）＋字幕＋サムネイル（`FurusatoThumb`）
- 最後に ffmpeg loudnorm（2パス）で **-15 LUFS / TP -1.5 dBTP** に正規化（映像はコピー、再エンコードなし）
- 成果物: `out2/ainetalab-furusato-shorts.mp4`, `out2/thumbnail.png`, `out2/description.txt`

---

# 3本目: ChatGPTを解約してGeminiに動画制作のハブを任せてみた

1080×1920 / 30fps / 45.0秒。デザイン・字幕・VOICEVOX導入は1・2本目と共通。

```bash
./render3.sh
```
- `script3.json` 台本（文言変更禁止）・字幕分割・キュー → `voice/synth.py script3.json narration3.wav timeline3.json`
  - 話速 1.05（約45秒に収めるため）。`reading` で合成時の読みだけ補正（ChatGPT→チャットジーピーティー、Premium Lite→プレミアムライト）。字幕の文言は台本のまま
- `src/GeminiHub.tsx` 4シーン（フック／理由: Geminiハブ図→料金カード／役割分担3ブロック／CTA）＋字幕＋サムネイル（`GeminiHubThumb`）。サービス名は文字表記のみ（ロゴ画像なし）
- loudnorm 2パスで -15 LUFS に正規化
- 成果物: `out3/ainetalab-gemini-hub-shorts.mp4`, `out3/thumbnail.png`, `out3/description.txt`

---

# 4本目: AIに予約を任せたら、最後の画面で止まった話

1080×1920 / 30fps / 42.0秒。デザイン・字幕・VOICEVOX導入は1〜3本目と共通。

```bash
./render4.sh
```
- `script4.json` 台本（文言変更禁止）・字幕分割・キュー → `voice/synth.py script4.json narration4.wav timeline4.json`（話速 1.1）
- `src/Reservation.tsx` 4シーン（フック: スマホ画面＋チェックリスト／順調: 進行ステップ＋店比較カード3枚→空きあり→予約画面へ／停止: 自動操作チェック画面＋「ここで停止」→手で確定ボタン／学び: AI＝比較・下準備、人間＝ログイン・確定＋チャンネル登録）＋字幕＋サムネイル（`ReservationThumb`）
- 店名・サービス名は出さない（A店/B店/C店の汎用表記）。チェック画面も特定サービスを模さない汎用図
- loudnorm 2パスで -15 LUFS に正規化
- 成果物: `out4/ainetalab-reservation-shorts.mp4`, `out4/thumbnail.png`, `out4/description.txt`

---

# 5本目: レシート家計簿アプリ、作ったのに止まってる理由

1080×1920 / 30fps / 42.0秒。デザイン・字幕・VOICEVOX導入は1〜4本目と共通。

```bash
./render5.sh
```
- `script5.json` 台本（文言変更禁止）・字幕分割・キュー → `voice/synth.py script5.json narration5.wav timeline5.json`（話速 1.1、`reading` で API→エーピーアイ の読みだけ補正）
- `src/Receipt.tsx` 4シーン（フック: 撮るだけ家計簿＋レシート→AI→表／仕組み: 写真→AI読み取り→表の3ステップ、店名・金額・品目が表の行へ→入力の手間ほぼゼロ／停止: 記録なしの行＋記録ストップ→APIキー＋期限切れ→作った仕組みのチェックリストに「鍵の更新」✕／学び: 作る＋気づく仕組み＝完成、直すかどうか→相談中、チャンネル登録）＋字幕＋サムネイル（`ReceiptThumb`）
- レシートは架空の汎用図（文字は「レシート」「合計」のみ、店名・金額はバー表現）
- シーン尺は音声実尺から算出（台本の分量に合わせ、仕組み≈5〜13秒、停止≈13〜26秒、学び≈26秒〜）
- loudnorm 2パスで -15 LUFS に正規化
- 成果物: `out5/ainetalab-receipt-shorts.mp4`, `out5/thumbnail.png`, `out5/description.txt`

---

# 5本目 作り直し（完成品版）: レシート家計簿、止まってたけど直しました

1080×1920 / 30fps / 44.8秒。旧5本目（`out5/`、失敗談のみ・非公開）を「失敗 → 直し方 → 完成品はこちら」の構成で作り直した版。デザイン・字幕・VOICEVOX導入は1〜5本目と共通。

```bash
./render5b.sh
```
- `script5b.json` 台本（文言変更禁止）・字幕分割・キュー → `voice/synth.py script5b.json narration5b.wav timeline5b.json`（話速 1.1、`reading` で Gemini→ジェミニ、API→エーピーアイ の読みだけ補正）
- `src/ReceiptRemake.tsx` 6シーン（フック「止まってました」＋レシート→表（途中から記録なし）／金額・カロリー・純アルコール量の3項目カード／APIキー期限切れで記録停止＋気づく仕組みなし／Claude API→Gemini API乗り換え＋無料枠、複数項目でもGeminiの結果をそのまま採用するルーティング図／完成品: スマホで撮る→通知「¥1,944を登録」→家計簿の行（店名は●●●●の伏せ字）＋飲食ログのカロリー・純アルコール列／締め「気づく仕組みまで含めて完成」）＋字幕＋サムネイル（`ReceiptRemakeThumb`）
- レシート・表・スマホは架空の汎用図（`Receipt.tsx` の部品を export して流用）。サービス名は文字表記のみ（ロゴなし）。飲食ログの数値は説明用の例
- 尺は音声実尺（39.1秒）＋締め約5.6秒
- loudnorm 2パスで -15 LUFS に正規化
- 成果物: `out5b/ainetalab-receipt-remake-shorts.mp4`, `out5b/thumbnail.png`, `out5b/description.txt`
