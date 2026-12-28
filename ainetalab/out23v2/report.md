# Shorts #23 v2「AIの遍歴 第1回 チャットボット」制作レポート

状態: 動画は完成（2026-12-28）。ただし **Siri と Watson は公式「映像」を入手できず、公式の静止素材で代替**（下記）。YouTubeへのアップロード・予約・公開はしていない
リポジトリ: `asainazumasoccerd-a11y/soccer-lab-shorts` ／ ブランチ: `claude/zen-bohr-qz0vuy` ／ 成果物: `ainetalab/out23v2/`
タイトル: ChatGPTは突然生まれたわけじゃない。AIと会話できるまで60年の道のり

## 出力と計測（完成mp4を ffprobe / ffmpeg ebur128 で実測）
| 項目 | 値 |
|---|---|
| 動画 | `ainetalab-ai-history-01-chatbot-shorts-v2.mp4`（H.264 + AAC 48kHz） |
| 尺 | 50.47秒（1514コマ） |
| 解像度 | 1080×1920 |
| fps | 30 |
| 音量 | -15.2 LUFS / ピーク -2.4 dBFS / LRA 1.9 LU |
| 音声 | v1 の完成mp4の音声トラックを無加工でコピー（MD5一致）。VOICEVOX 玄野武宏 |
| 概要欄 | v1 と同一（バイト一致） |
| サムネイル | 完成mp4の6.87秒のフレームをそのまま書き出し。文字は「AI会話、60年の進化」 |

## 使用した実物素材（合計13.2秒。すべて静止画をゆっくり動かしたもので、動画素材はゼロ）
| 区間 | 時代 | 素材 | 画面の出典表示 | 出典 | 使える条件 |
|---|---|---|---|---|---|
| 7.13–9.89秒（2.76秒） | 1966 ELIZA | テレタイプ ASR-33 の写真 | 写真: Rama & Musée Bolo／テレタイプ ASR-33（当時の端末の例）CC BY-SA 2.0 fr | https://commons.wikimedia.org/wiki/File:Teletype-IMG_7287.jpg | CC BY-SA 2.0 fr（作者とライセンスの表示が必要。画面に表示済み） |
| 16.45–19.43秒（2.98秒） | 2011 Siri | 2011年10月4日の発表ページ | 画面: Apple公式プレスリリース | https://www.apple.com/newsroom/2011/10/04Apple-Launches-iPhone-4S-iOS-5-iCloud/ | 明示の許諾なし（引用としての利用） |
| 19.43–21.93秒（2.50秒） | 2011 Watson | Watson を動かした Power7 機の写真 | 写真: IBM公式サイト | https://www.ibm.com/history/watson-jeopardy | 明示の許諾なし（引用としての利用） |
| 26.15–28.12秒（1.97秒） | 2017 Transformer | 論文の図1（arXivのソースに入っている原図） | 図: 論文「Attention Is All You Need」 | https://arxiv.org/abs/1706.03762 | 論文に「出典を示せば、報道・学術目的に限り図表の転載を許可」とある |
| 33.83–36.82秒（2.99秒） | 2022 ChatGPT | 「Introducing ChatGPT」発表ページ | 画面: OpenAI公式サイト | https://openai.com/index/chatgpt/ | 明示の許諾なし（引用としての利用） |

- 切り抜きは黄色い枠と「実物」の札で図解と区別し、出典は表示中ずっと出している。左上の表示も、その間だけ「会話・画面はイメージ」から「実物の資料を引用」に変わる
- Apple と OpenAI の画面は、公式サイトから取得した HTML/CSS を手元で描画したもの（`capture.py`）。文言は書き換えていない。Apple は共通メニューを外した。どちらも**現在の表示**で、公開当時の見た目とは異なる
- 生ファイルはコミットしていない

## 映像を使えなかった理由
- **Siri**: Apple公式の紹介動画（YouTube `rNsrl86inpo`）は現在見つからない（Not Found）。検索で出たのは第三者の転載だけだったため、ルールに従い使っていない
- **Watson**: IBM公式ページの埋め込み動画（Kaltura `1_o3ni5cav`「IBM Watson Countdown to Jeopardy」）は、IBM側のアクセス制限で取得を拒否された。IBM Research公式のYouTube動画（`P18EdAKuC1U`「Watson and the Jeopardy! Challenge」）は、YouTubeのボット確認で取得できなかった。どちらも制限の回避はしていない
- 公式映像のファイルが手に入れば、`clips.js` の `src` を連番画像にして `fps` を付けると差し替えられる（差し替えは未テスト）

## 構成（v1 と同じ時刻割り。図解・年表・字幕・キャラは v1 のまま）
| 時間 | 画面 |
|---|---|
| 0–7.1秒 | AIとの自然な会話 → 「60年」と年表 |
| 7.1–16.5秒 | 1966 **実物: テレタイプ** → 言い換えて返す図解 → 相談する人たち |
| 16.5–23.8秒 | 2011 **実物: Apple発表** → **実物: Watson** → 2画面の図解で勝敗 |
| 23.8–32.0秒 | 2017 順番に読む図解 → **実物: 論文の図** → まとめて読む図解 |
| 32.0–42.7秒 | 2022 **実物: OpenAI発表** → 利用者数のグラフ |
| 42.7–50.5秒 | 「突然の進化」に× → 4段の積み重ね |

## 確認したこと
- 4並列・2コマおきの自動検査で、文字の重なり、はみ出し、出典表示のはみ出しが0件（場面が切り替わる一瞬は除外）
- 完成mp4を1.8秒ごとに並べて目視。黒画面なし。無音は末尾の2.0秒のみ
- 字幕の時刻と v1 音声のずれは1ms以内

## 公開前に見てほしいこと
- **権利**: Apple・IBM・OpenAI の素材は許諾を取っていない。論文の図の許可は「報道・学術目的」に限られ、収益化するShortsが当てはまるかは確認できていない
- **CC BY-SA**: 写真の表示義務は画面で満たすつもりの表記にした。概要欄は v1 と同一の指定なので書いていない。概要欄にもリンク付きで書くほうが確実
- **ELIZAの写真**: 当時の型の端末の例で、ELIZA を実際に動かした機体ではない。画面にも「当時の端末の例」と表示した
- **「60年」の数え方**: 1966年から2022年までは56年（v1 からの持ち越し）
- **AIの使用（改変・合成コンテンツ）**: 背景がAI生成なら、CLAUDE.md の基準では「はい」になる（v1 からの持ち越し）
- 音の試聴はしていない

## 取得したもの（コミットなし）
VOICEVOX CORE 0.16.3 一式、Noto Sans JP、yt-dlp（公式動画の取得を試したが、動画は落とせていない）、上の表の実物素材。検討だけして使わなかった公式・Commons画像も数点ある。
環境の許可ホストに `commons.wikimedia.org` `arxiv.org` `export.arxiv.org` `www.apple.com` `www.ibm.com` `cdnapisec.kaltura.com` `cfvod.kaltura.com` を追加した。Kaltura の2つは結局使えなかったので、外して問題ない。

## 再実行
生ファイルを1つのフォルダに置く: `Teletype-IMG_7287.jpg`（Commons）、`ibm-watson.jpg`（IBM公式ページの power7_watson_jeopardy.jpg）、`ModalNet-21.png`（arXivソースの Figures/）。Apple と OpenAI の画面は `capture.py` で作る。
```
python3 ainetalab/production/shorts23v2/capture.py <raw_dir>
ainetalab/production/shorts23v2/build.sh <raw_dir>
```
`shorts23v2/mix.py` は v1 から複製したまま残っているが、使っていない。
