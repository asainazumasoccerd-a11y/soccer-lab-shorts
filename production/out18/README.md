# 18本目「受ける前の首振り」（バイザーマスコット本編1号）

- `mascot.py` キャラ本体。production/test-j の流用で、大人サイズ・コーチと保護者の服色・手の先の座標だけ追加
- `film.py` 時間割、演技、カメラ。`lines.json` 台詞と字幕（`[r:赤] [b:青] [y:黄]` は色付け）
- `render.py` / `render.sh` 3D描画（途中から再開できる）
- `overlay.py` 視野の暗がり、ポインター、上から見た図、字幕、サムネイル
- `voice.py` 台詞の合成、`mix.py` 効果音・伴奏・音量調整
- `check.py` 人どうしの間隔、ボールと靴の重なりの検査

```bash
bash setup.sh 作業フォルダ
```

```bash
bash build.sh 作業フォルダ
```

絵だけ直すときは、`作業フォルダ/work/frames` の該当コマを消して build.sh を再実行する。
