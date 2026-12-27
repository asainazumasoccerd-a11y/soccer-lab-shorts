# テストJ（バイザーマスコット・首振り5秒）

- `mascot.py` キャラ本体。形も変形も数式で生成（外部モデル・画像なし）。`Mascot(名前, "green"|"navy"|"red", 背番号)`
- `scene.py` 動き・カメラ・ピッチ。`--frames 41,122 --scale 50 --samples 4` で一部だけ試し描き
- `check.py` ボール・靴・床のめり込みを全フレーム検査
- `build.sh` 150フレーム描画 → mp4と静止画を `soccer/out-test-j/` へ

```bash
python3.13 -m venv venv && venv/bin/pip install -r requirements.txt
```

```bash
PY=venv/bin/python bash build.sh
```
