# サッカー指導者ラボ Shorts 制作（Remotion + VOICEVOX）

AIネタラボと同じ方式（Remotion でコード描画、VOICEVOX でナレーション、音声の実尺から字幕・図のタイミングを決める）で作る。

## 手順
```bash
npm run setup                                   # 依存・フォント・VOICEVOX（Docker）
node scripts/synth.mjs episodes/01-throwin.json # 音声合成 → public/voice/, src/timing/
node scripts/render.mjs                         # out1/ に mp4 と thumbnail.png
node scripts/render.mjs --frames 60,300,600     # 確認用コマ（frames/）

# 2本目（オフサイド）
node scripts/synth.mjs episodes/02-offside.json
node scripts/render.mjs --ep offside            # out2/
node scripts/render.mjs --ep offside --thumb --frames 300,900

# 3本目（団子サッカー）
node scripts/synth.mjs episodes/03-dango.json
node scripts/render.mjs --ep dango               # out3/

# 4本目（ハンド）
node scripts/synth.mjs episodes/04-handball.json
node scripts/render.mjs --ep handball            # out4/

# 5本目（親の声かけ）
node scripts/synth.mjs episodes/05-parent-voice.json
node scripts/render.mjs --ep parent-voice        # out5/

# 6本目（U7ミラー対決）
node scripts/synth.mjs episodes/06-mirror.json
node scripts/render.mjs --ep mirror              # out6/

# 7本目（バックパス）
node scripts/synth.mjs episodes/07-backpass.json
node scripts/render.mjs --ep backpass            # out7/

# 8本目（1対1サイドゲート突破）
node scripts/synth.mjs episodes/08-sidegate.json
node scripts/render.mjs --ep sidegate            # out8/

# 9本目（ライン判定）
node scripts/synth.mjs episodes/09-line.json
node scripts/render.mjs --ep line                # out9/

# 10本目（2対1・ラインゴール）
node scripts/synth.mjs episodes/10-linegoal.json
node scripts/render.mjs --ep linegoal            # out10/

# 11本目（8人制のオフサイド）
node scripts/synth.mjs episodes/11-8aside-offside.json
node scripts/render.mjs --ep 8aside-offside      # out11/

# 12本目（ゴールキック）
node scripts/synth.mjs episodes/12-goalkick.json
node scripts/render.mjs --ep goalkick            # out12/

# 13本目（3対3）
node scripts/synth.mjs episodes/13-3v3.json
node scripts/render.mjs --ep 3v3                 # out13/

# 14本目（コーナーキック）
node scripts/synth.mjs episodes/14-cornerkick.json
node scripts/render.mjs --ep cornerkick          # out14/

# 15本目（ペナルティーキックのキーパー）
node scripts/synth.mjs episodes/15-penalty-gk.json
node scripts/render.mjs --ep penalty-gk          # out15/

# 16本目（練習メニュー：フリーゾーン3対3）
node scripts/synth.mjs episodes/16-freezone.json
node scripts/check-freezone.mjs                  # 動きの検査（重なり・ゾーンのルール・パスの道）
node scripts/render.mjs --ep freezone            # out16/（ファイル名に _v1 など版番号）

# 16本目 v2（3D版。three.js。既存の標準にとらわれないテスト制作）
python3 scripts/v2-voice.py                      # 声とタイミング（VOICEVOX が必要）
node scripts/v2-check.mjs                        # 動きの検査
node scripts/v2-events.mjs && python3 scripts/v2-mix.py  # 絵に合わせた効果音・音楽
bash scripts/v2-render-all.sh                     # out16/soccer-3v3-vision-shorts_v2.mp4
node scripts/v2-render.mjs --thumb               # out16/thumbnail_v2.png

# 17本目（1対1の合図は相手の足。three.js、16本目v2の発展）
python3 scripts/v17-voice.py                     # 声とタイミング（VOICEVOX が必要）
node scripts/v17-check.mjs                       # 動きの検査
node scripts/v17-events.mjs && python3 scripts/v17-mix.py
bash scripts/v17-render-all.sh                   # out17/soccer-1v1-feet-signal-shorts.mp4
node scripts/v17-render.mjs --thumb              # out17/thumbnail.png
```

## 構成
- `episodes/*.json` … 台本（文・字幕の分割・改行位置、話者、話速、間）。字幕を連結すると本文と一致することを合成時に検査する
- `scripts/synth.mjs` … 冒頭の標準「0.2秒無音 → ホイッスル約0.6秒（コード合成、mp4上で最大約-6dB）→ 0.3秒の間 → 本編」を置き（`"whistle": false` で無効）、文ごとに合成し、モーラ長から字幕の開始時刻を算出。ホイッスル込みで -15 LUFS に正規化。render.mjs が書き出し後に無音・ホイッスル・ナレーションの最大値を表示
- `src/ThrowIn.tsx` … シーン（フック／条文／セーフ例／NG例／まとめ）。字幕の文言を `cue()` で引いて音声と同じ時計で動かす
- `src/Thumbnail.tsx` … 動画と同じ図でサムネイルを描画
- `src/pitch.tsx` … 真上から見たピッチ（メートル座標）、選手・ボール、蹴った瞬間→受けた瞬間のプレー
- `src/Offside.tsx` / `src/ThumbnailOffside.tsx` … 2本目「オフサイドは、いつ決まる？」
- `src/court.tsx` / `src/Dango.tsx` / `src/ThumbnailDango.tsx` … 3本目「団子サッカーをほぐす1つのルール」（全面コート・3エリア・人数検査）
- `src/figure.tsx` / `src/Handball.tsx` / `src/ThumbnailHandball.tsx` … 4本目「ハンドは『当たった』だけじゃ反則じゃない」（正面模式図：頭＝円、胴体、腕＝線）
- `src/sideline.tsx` / `src/ParentVoice.tsx` / `src/ThumbnailParentVoice.tsx` … 5本目「試合中の親の声かけ、NGとOK」（ピッチ攻撃側の平面図＋サイドライン外の親・コーチ＋吹き出し・視線ライン）
- `src/mirrorPitch.tsx` / `src/Mirror.tsx` / `src/ThumbnailMirror.tsx` … 6本目「U7ミラー対決」（練習エリアの平面図：向かい合う2人・左右のマーカー・横移動レーン・1秒タイマー・スコア）
- `src/Backpass.tsx` / `src/ThumbnailBackpass.tsx` … 7本目「バックパス、キーパーは手で取れる？」（pitch.tsx の平面図を拡大。カメラの拡大率を場面ごとに変え、スローインの場面だけ引いてタッチラインを見せる。手＝グローブ、足＝足裏のアイコン）
- `src/sidegatePitch.tsx` / `src/SideGate.tsx` / `src/ThumbnailSideGate.tsx` … 8本目「1対1サイドゲート突破」（正面に左右2つの攻撃用の門＝エメラルド、スタート側中央にカウンター用の門＝コーラル。選手・ボールは区間ごとの直線／曲線で動かし、門の通過時刻を計算して得点を出す）
- `src/linePitch.tsx` / `src/Line.tsx` / `src/ThumbnailLine.tsx` … 9本目「このボール、もう出た？ライン判定の見方」（真上から見たタッチライン付近の拡大図。ボール22cm・ライン12cmの比率、ラインの外側の端を基準線に、かかっている部分を黄色・すき間をコーラルで表示。空中は大きめ描画＋実寸の輪郭）
- `src/linegoalPitch.tsx` / `src/LineGoal.tsx` / `src/ThumbnailLineGoal.tsx` … 10本目「2対1、パスかドリブルか選べる？ラインゴール練習」（冒頭は試合の平面図で失敗→逆再生で巻き戻し→ねらい。練習は長方形のコート：上の辺＝攻撃の得点ライン、下の辺＝守備の得点ライン。ボールの持ち主の切り替えでパスを描く）
- `src/eightPitch.tsx` / `src/EightOffside.tsx` / `src/ThumbnailEightOffside.tsx` … 11本目「8人制にオフサイドはある？」（8人制・11人制の全面コートをメートル座標で描画。カメラの拡大率を場面ごとに変え、オフサイドラインは選手配置から計算）
- `src/goalPitch.tsx` / `src/GoalKick.tsx` / `src/ThumbnailGoalKick.tsx` … 12本目「ゴールキックはどこから蹴る？」（自陣ゴール前の平面図。ゴールエリア＝エメラルド、ペナルティーエリア＝イエロー。ボールがゴールエリア内、蹴る前の相手がペナルティーエリア外にいることをコードで検査）
- `src/game3v3Pitch.tsx` / `src/ThreeV3.tsx` / `src/ThumbnailThreeV3.tsx` … 13本目「3対3、空いてる味方は見えてる？」（ミニゴール2つの小さなコート1枚で全場面を通す）
- `src/cornerPitch.tsx` / `src/CornerKick.tsx` / `src/ThumbnailCornerKick.tsx` … 14本目「コーナーキック、ボールはどこに置く？」（コーナー付近の拡大図。コーナーエリア半径1m・ボール22cm・ライン12cmの実寸比。OK/NG の位置と相手の9.15mをコードで検査）
- `src/penaltyPitch.tsx` / `src/PenaltyGk.tsx` / `src/ThumbnailPenaltyGk.tsx` … 15本目「ペナルティーキック、キーパーはどこまで出られる？」（ゴールを奥、キッカーを手前に置いた平面図＋ゴール正面図＋足とゴールラインの拡大図。足がラインに触れる・真上・後方・両足とも前をコードで検査）
- `src/freezonePitch.tsx` / `src/freezoneMotion.ts` / `src/FreeZone.tsx` / `src/ThumbnailFreeZone.tsx` … 16本目「3対3、空いてる味方をどうすれば使える？」（コートは縦20m×横15m・ゾーン幅3mの実寸比。動きを描画から分け、`scripts/check-freezone.mjs` で検査）
- 冒頭ホイッスルは 4本目から実録音源（`assets/whistle/`、SpliceSound CC0）。エピソードJSONの `whistle.file` で指定すると合成音の代わりに使う
- スタイル：ダークネイビー #0B132B、イエロー #FFE600、エメラルド #00D1B2、コーラル #FF5A5F、Noto Sans JP。セーフゾーン 上下250px・右160px
