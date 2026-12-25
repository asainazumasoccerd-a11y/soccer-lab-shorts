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

## 5本目: 説明が長い人の返し（改訂: 答え先出し構成）

1080×1920 / 30fps / 41.4秒 / -15.4 LUFS（TP -1.2 dBFS）

```bash
./render5.sh
```
- 視聴継続率の実測（冒頭の状況説明がスワイプ離脱の主因）を受けて、答えを先に出す構成に改訂
- 構成: 答え（0秒〜）→ 場面と理由（経緯から話す→聞き手が迷う→「で、結論は？」）→ 並び替え → まとめ・CTA → シリーズ表記と次回予告
- 台本 `script5.json`（読みだけ「A」→エー、「2つ」→ふたつ、「#5」→だいごかい。話速0.95、文頭の無音0秒）→ `public/narration5.wav`, `src/timeline5.json`
- 0フレーム目から「結論はAです。理由は2つあります」の吹き出しを表示し、音声も0.0秒から始まる
- CTAは利益で書く（「登録すると 次の返しも見逃さない」）。「登録お願いします」は使わない
- Remotion: `ExplainThumb`（サムネイル）, `Explain`（動画）… `src/Explain.tsx`
- 字幕を出さない箇所（同じ文言を画面に大きく出すため）: 返しの一言、「で、結論は？」、まとめの一文、CTA、シリーズ表記・次回予告
- 成果物: `out5/commulabo-explain-shorts.mp4`, `out5/thumbnail.png`, `out5/description.txt`, `out5/brief.md`

## 6本目: 断る前に言う一言

1080×1920 / 30fps / 45.1秒 / -15 LUFS

```bash
./render6.sh
```
- 構成: 答え先出し（0秒〜）→ 場面圧縮（即「できません」で扉が閉じる／分からないまま引き受けて期限を越える）→ 条件確認（「いつまでに」「どこまで」の箱が開く）→ 3択と条件を添えて断る → 締め → シリーズ表記と次回予告
- 台本 `script6.json`（文言変更禁止。読みだけ「#6」→だいろっかい、「質問攻め」→しつもんぜめ。冒頭の1文のみ話速1.1、他は0.95）→ `public/narration6.wav`, `src/timeline6.json`
- `voice/synth.py` に文ごとの話速上書き（`sentences[].speed_scale`、任意）を追加。1〜5本目の台本には影響なし
- Remotion: `BeforeDeclineThumb`（サムネイル）, `BeforeDecline`（動画）… `src/BeforeDecline.tsx`
- 字幕を出さない箇所（同じ文言を画面に大きく出すため）: 冒頭の一言、3択の行、まとめの一文、シリーズ表記・次回予告
- 成果物: `out6/commulabo-before-declining-shorts.mp4`, `out6/thumbnail.png`, `out6/description.txt`, `out6/brief.md`

## 7本目: 質問攻めにならない聞き返し

1080×1920 / 30fps / 38.0秒 / -15.4 LUFS（TP -1.1 dBFS）（テンポ改訂後。改訂前は42.6秒）

```bash
./render7.sh
```
- 構成: 答え先出し（0秒〜「聞き返しは1回に1つ」）→ 場面圧縮（質問の吹き出しが3つ並び、相手の答えが短くなる）→ 返し（1つに絞る→答えが返る→次の質問が決まる）→ 締め → シリーズ表記と次回予告
- 台本 `script7.json`（文言変更禁止。読みだけ「1回」→いっかい、「1つ」→ひとつ、「#7」→だいななかい、「質問攻め」→しつもんぜめ。話速は冒頭文1.12、本文0.91、末尾2文1.45。文間は最小0.15秒、0.6秒以上の間には必ず図の動きを入れる）→ `public/narration7.wav`, `src/timeline7.json`
- 図解の動きは `src/OneQuestion.tsx` の SPEED（ばね1.5倍速）で共通部品より速くしている
- Remotion: `OneQuestionThumb`（サムネイル）, `OneQuestion`（動画）… `src/OneQuestion.tsx`
- 字幕を出さない箇所（同じ文言を画面に大きく出すため）: 冒頭文、3つの質問、「まず1つだけ聞いていいですか」「期限はどうなっていますか」、まとめの一文、シリーズ表記・次回予告
- 成果物: `out7/commulabo-question-shorts.mp4`, `out7/thumbnail.png`, `out7/description.txt`, `out7/brief.md`

## 8本目: 謝りすぎない謝り方

1080×1920 / 30fps / 34.2秒 / -15.5 LUFS（TP -1.2 dBFS）（テンポ改訂後。改訂前は38.0秒）

```bash
./render8.sh
```
- 構成: 答え先出し（0秒〜「謝るのは1回だけ」）→ 場面圧縮（「すみません」の吹き出しが積み上がり、原因・対策が「？」のまま相手が「大丈夫です…」）→ 返し（謝罪1回→原因→対策の3つの箱）→ 締め（配分のバー）→ シリーズ表記と次回予告
- 台本 `script8.json`（文言変更禁止。読みだけ「1回」→いっかい、「1つ」→ひとつ、「#8」→だいはっかい。話速は冒頭文1.12、本文0.92、末尾2文1.45。句読点ポーズ0.75倍（`pause_scale`）。文間は最小0.12秒）→ `public/narration8.wav`, `src/timeline8.json`
- Remotion: `ApologyThumb`（サムネイル）, `Apology`（動画）… `src/Apology.tsx`（部品・字幕は7本目と同じ。SPEEDはばね1.8倍速）
- `voice/synth.py` に句読点ポーズの倍率（`pause_scale`、任意）を追加。1〜7本目の台本には影響なし
- 字幕を出さない箇所（同じ文言を画面に大きく出すため）: 冒頭文、「大丈夫です」、s5の台詞（3つの箱）、「謝罪1回、原因1つ、対策1つ」、まとめの2文、シリーズ表記・次回予告
- 成果物: `out8/commulabo-apology-shorts.mp4`, `out8/thumbnail.png`, `out8/description.txt`, `out8/brief.md`

## 9本目: 頼みごとを断られにくくする一言

1080×1920 / 30fps / 34.1秒 / -15.2 LUFS（TP -1.0 dBFS）

```bash
./render9.sh
```
- 構成: 答え先出し（0秒〜「30分だけ／お願いできますか」）→ 場面圧縮（「ちょっと手伝って」→「？」の重りと「時間？」「作業量？」で相手が「…」）→ 返し（範囲のバーを数字で切る→範囲（30分）＋代替（来週でもOK）の2つの箱）→ 締め → シリーズ表記と次回予告
- 台本 `script9.json`（文言変更禁止。読みだけ「30分」→さんじゅっぷん、「#9」→だいきゅうかい。話速は冒頭文1.12、本文0.88、末尾2文1.3。句読点ポーズ0.75倍。台本が8本目より短いため、34秒に届くよう文間を長めにし、間には必ず図の動きを入れる）→ `public/narration9.wav`, `src/timeline9.json`
- Remotion: `RequestThumb`（サムネイル）, `Request`（動画）… `src/Request.tsx`（部品・字幕・SPEEDは8本目と同じ）
- 字幕を出さない箇所（同じ文言を画面に大きく出すため）: 冒頭文、「ちょっと手伝って」と、s4の台詞（2つの箱）、まとめの一文、シリーズ表記・次回予告
- 成果物: `out9/commulabo-request-shorts.mp4`, `out9/thumbnail.png`, `out9/description.txt`, `out9/brief.md`

## 10本目: 相手が怒っている時の最初の一言（交渉術シリーズ #1）

1080×1920 / 30fps / 34.1秒 / -15.6 LUFS（TP -1.3 dBFS）

```bash
./render10.sh
```
- 構成: 肩書き＋答え先出し（0秒〜「元保険会社の示談交渉担当が解説」「事実を1つだけ確認させてください」）→ 場面圧縮（謝り続ける自分に矛先が集中）→ 返し（分かった落ち度＝謝る／分からない分＝事実確認）→ 締め（矢印が人から事実へ）→ シリーズ表記と次回予告
- 台本 `script10.json`（文言変更禁止。読みだけ「#1」→だいいっかい、「1つ」→ひとつ、「怒りの」→いかりの。話速は冒頭2文1.12、本文0.97、末尾2文1.3）→ `public/narration10.wav`, `src/timeline10.json`
- Remotion: `AngerThumb`（サムネイル）, `Anger`（動画）… `src/Anger.tsx`
- 肩書きの札（`Credential`）は交渉術シリーズの共通の軸。冒頭とサムネイルで最大の文字にする
- 成果物: `out10/commulabo-negotiation1-shorts.mp4`, `out10/thumbnail.png`, `out10/description.txt`, `out10/brief.md`

## 11本目: 「上司に確認します」が交渉を止める理由（交渉術シリーズ #2）

1080×1920 / 30fps / 34.3秒 / -15.1 LUFS（TP -1.2 dBFS）

```bash
./render11.sh
```
- 構成: 肩書き＋答え先出し（0秒〜「決められる範囲と期限を先に言う」）→ 場面圧縮（相手側に「範囲？」「期限？」の空白、交渉の矢印が止まる）→ 返し（決められる範囲＝自分で判断／超える分＝確認＋期限）→ 締め（空白が埋まり矢印が動き直す）→ シリーズ表記と次回予告
- 台本 `script11.json`（文言変更禁止。読みだけ「#2」→だいにかい、「○○」→まるまる。話速は冒頭文1.12、2文目1.03、本文0.92、末尾2文1.3）→ `public/narration11.wav`, `src/timeline11.json`
- Remotion: `BossCheckThumb`（サムネイル）, `BossCheck`（動画）… `src/BossCheck.tsx`
- 成果物: `out11/commulabo-negotiation2-shorts.mp4`, `out11/thumbnail.png`, `out11/description.txt`, `out11/brief.md`
