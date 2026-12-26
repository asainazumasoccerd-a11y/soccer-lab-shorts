# テスト制作A：アニメとして自然に見える動き

セル風の3Dアニメ。three.js を Playwright の Chromium で1コマずつ描く。

```bash
npm ci
mkdir -p fonts build; F=https://raw.githubusercontent.com/google/fonts/main/ofl/zenmarugothic
curl -sSfL -o fonts/ZenMaru-Bold.ttf $F/ZenMaruGothic-Bold.ttf; curl -sSfL -o fonts/ZenMaru-Black.ttf $F/ZenMaruGothic-Black.ttf
python3 voice.py                                  # 声とタイミング（VOICEVOX が必要）
node render.mjs --events build/events.json        # 足音・キックの時刻を絵から取り出す
python3 mix.py                                    # 効果音・環境音・音楽・音量（numpy, scipy）
bash build.sh                                     # 書き出し → soccer/out-test-a/
bash sheet.sh /tmp/a.png 9 20,23,26               # 動きの確認用に連続コマを並べる
```

- `anim.js` … 緩急（溜め・行き過ぎ）、部位ごとに固さの違うバネ、自動の足運び
- `rig.js` … 人物。骨格から毎コマ形を作り、伸び縮み・髪と裾の遅れ・手描き風の顔を描く
- `world.js` … 校庭の背景、ボール、土けむり
- `film.js` … カット割り、芝居、カメラ、文字
