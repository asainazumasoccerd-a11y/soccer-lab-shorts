# 19本目「ワンツー」（バイザーマスコット本編2号）

キャラ（`mascot.py`）と描画・合成の土台は、18本目（ブランチ claude/brave-curie-b20e96 の production/out18）の流用。

- `film.py` 時間割、演技、カメラ。ワンツーの動きは `play()` の1つだけで、原則・手順・練習の各場面がカメラと速さ（`clock`）を変えて使い回す
- `lines.json` 台詞と字幕（`[r:赤] [b:青] [y:黄]` は色付け、`cut` は字幕を切り替える句の番号）
- `render.py` / `render.sh` 3D描画（途中から再開できる）。練習用コーンもここで作る
- `overlay.py` 視野の暗がり、ポインター、走るコースの矢印、上から見た図、字幕、サムネイル
- `voice.py` 台詞の合成、`mix.py` 効果音・伴奏・音量調整
- `check.py` 人どうしの間隔、ボールと靴の重なりの検査

```bash
bash setup.sh 作業フォルダ
```

```bash
bash build.sh 作業フォルダ
```

絵だけ直すときは、`作業フォルダ/work/frames` の該当コマを消して build.sh を再実行する。描画は1プロセスで数GB使うので、メモリ16GBでは同時3つまで。

v3：冒頭にコーチ目線の場面 `watch`（7.3秒）を追加した版。`build.sh` は `soccer-one-two-shorts-v3.mp4` と `thumbnail-v3.png` を書き出す。

v2：用語を「ワンツー」に統一した版。v2・v1 を作り直すときは、それぞれのコミットのコードを使う。
