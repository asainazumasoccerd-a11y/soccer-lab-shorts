# 14本目リメイク「コーナーキックの置き方」（マスコット版）

キャラ（`mascot.py`、変更なし）と描画・合成の土台は、19本目 v3（ブランチ claude/relaxed-dirac-n3a14g の production/out19）の流用。

- `film.py` 時間割、演技、カメラ、コーナーの寸法。1m＝3 の縮尺（ボール半径11cm、コーナーエリア半径1m、9.15m）
- `lines.json` 台詞と字幕（`[r:赤] [b:青] [g:緑] [y:黄]` は色付け、`cut` は字幕を切り替える句の番号）
- `render.py` / `render.sh` 3D描画（途中から再開できる）。コーナーアーク、旗、ゴールもここで作る
- `overlay.py` ポインター、上から見た図、条文の引用、字幕、サムネイル
- `voice.py` 台詞の合成、`mix.py` 効果音・伴奏・音量調整
- `check.py` 人どうしの間隔、ボールと靴の重なりの検査

```bash
bash setup.sh 作業フォルダ
```

```bash
bash build.sh 作業フォルダ
```

絵だけ直すときは、`作業フォルダ/work/frames` の該当コマを消して build.sh を再実行する。
