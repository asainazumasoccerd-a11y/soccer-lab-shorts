# テストH 制作コード（受ける前の首振り・実写寄せ）

3DCGを Blender（Cycles）で描き、カメラの癖（ボケ・ブレ・粒子・にじみ）を足して1本にする。生成動画・実写・外部の音源は使わない。

## 用意
作業場所を決める（例 `/tmp/test-h`）。以下、そこへ `h/` と `voice/` をコピーした前提。

```bash
export TESTH_WORK=/tmp/test-h/ TESTH_BVH=/tmp/cmu-mocap/data/
mkdir -p $TESTH_WORK/{cache,exr,ref} && cp -r h voice $TESTH_WORK && cd $TESTH_WORK
```

```bash
python3 -m venv venv && venv/bin/pip install bpy==5.3.1 numpy scipy pillow opencv-python-headless OpenEXR matplotlib
```

| もの | 入手先 | 置き場所 |
|---|---|---|
| MPFB2（人体の生成） | github.com/makehumancommunity/mpfb2（30c159e） | Blenderの拡張フォルダ `~/.config/blender/5.3/extensions/user_default/mpfb` へリンク |
| MakeHuman データ 1.1.1 | Ubuntu の `makehuman-data_1.1.1-1_all.deb` | 展開して `venv/bin/python h/npz2obj.py <展開先>/usr/share/makehuman/data mh` |
| CMU モーションキャプチャ（BVH） | github.com/una-dinosauria/cmu-mocap | `$TESTH_BVH` |
| 書体 Oswald、Zen Kaku Gothic New | github.com/google/fonts（OFL） | `fonts/num.ttf`、`fonts/Z-Bold.ttf`、`fonts/Z-Black.ttf` |
| VOICEVOX CORE | `voice/setup.sh` が取得 | `voice/.voicevox/` |

## 作る順番
1. 声：`voice/.voicevox/venv/bin/python voice/voice.py`
2. 各ショットのコマ数：`cache/len.json`（下の値）
3. 動き：`venv/bin/python h/takes.py solve hero_M hero_S hero_L hero_P opp_M opp_S mate_W mate_K passer coach_P`、続けて `venv/bin/python h/balls.py`
4. 布の計算：`venv/bin/python h/takes.py bake <同じ名前>`（4つに分けて並行すると約10分）
5. 描画：`h/render_all.sh`（4コアCPUで数時間。止まっても同じコマンドで続きから）
6. 仕上げ：`h/finish.sh 出力.mp4`
7. サムネイル：`venv/bin/python h/thumb.py 出力.png`
8. 検査：`h/check.sh 出力.mp4`

`cache/len.json`：
```json
{"A":132,"B":63,"C":66,"D":78,"E":57,"F":33,"F2":60,"G":147,"H":72,"I":78,"J":66,"K":81,"L":72,"N1":33,"N":86,"O":66}
```

## ファイル
| ファイル | 役割 |
|---|---|
| anim.py / bvh.py | 実測の動きを読み込み、つなぎ、首振りなどを足す |
| takes.py / balls.py | 各場面の演技とボールの軌道 |
| cast.py / chars.py | 人物5人、ユニフォーム、髪 |
| bake.py | 布の計算と頂点の保存 |
| world.py | 芝、空、照明、ゴール、町並み |
| shots.py | カット割りとカメラ |
| render.py | 1コマずつ描く |
| post.py / edit.py | 色、粒子、字幕、尺 |
| mix.py | 声、効果音、曲 |
