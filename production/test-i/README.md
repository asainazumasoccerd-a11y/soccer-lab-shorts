# テストI 制作コード（テストHのアニメ風・5秒）

テストHの人物・動き・カメラ（`../test-h/`）を読み込み、質感だけをセル塗り＋輪郭線にして Eevee で描く。

1. `../test-h/README.md` の「用意」と「作る順番」2〜4を行う（布の計算は `hero_L hero_S opp_S` だけでよい。`solve` は全員分、`hero_M` と `hero_S` を先に）
2. GPUのない環境では `libegl1 mesa-vulkan-drivers` を入れる
3. `TESTH_WORK=/tmp/test-h/ ./render_all.sh 出力.mp4`

| ファイル | 役割 |
|---|---|
| toon.py | 材質の置き換え、輪郭線、髪の房、背景の塗り分け、描画 |
| comp.py | 背景のぼかし、人物の層の合成、照明のにじみ |
