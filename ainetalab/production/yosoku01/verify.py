"""台本照合: 依頼文の台本 / 字幕 / 読み(VOICEVOXのかな) / 完成mp4の音声認識 を突き合わせ、Markdown で出力する。
使い方: python3 verify.py <work_dir> <video.mp4> <asr_model_dir> > script_check.md
asr_model_dir: k2-fsa/sherpa-onnx の sherpa-onnx-zipformer-ja-reazonspeech-2024-08-01"""
import json, subprocess, sys
import numpy as np, sherpa_onnx
import script as S
W, MP4, M = sys.argv[1:4]
TL = json.load(open(f"{W}/timeline.json"))["chunks"]
SR = 16000
pcm = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", MP4, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
a = np.frombuffer(pcm, np.float32)
m = lambda n: f"{M}/{n}-epoch-99-avg-1.onnx"
rec = sherpa_onnx.OfflineRecognizer.from_transducer(m("encoder"), m("decoder"), m("joiner"), f"{M}/tokens.txt", num_threads=4)
sents = ["".join(c["text"] for c in TL if c["sent"] == i) for i in range(len(S.SENTENCES))]
ok = "".join(sents) == S.NARRATION.replace("\n", "")
print("| 文 | 時刻(秒) | 台本＝字幕（字幕は末尾の「、。」だけ省略） | 読み（VOICEVOX） | 音声認識の結果（完成mp4） |\n|---|---|---|---|---|")
for i, t in enumerate(sents):
    c = [x for x in TL if x["sent"] == i]
    b, e = c[0]["start"], c[-1]["end"]
    st = rec.create_stream()
    pad = np.zeros(SR // 2, np.float32)
    st.accept_waveform(SR, np.concatenate([pad, a[int((b - .1) * SR):int((e + .15) * SR)], pad]))
    rec.decode_stream(st)
    print(f"| {i+1} | {b:.2f}–{e:.2f} | {t} | {'、'.join(x['kana'] for x in c).replace('_','').replace(chr(39),'').replace('/',' ')} | {st.result.text} |")
print(f"\n台本と字幕データの文字列比較: {'完全一致' if ok else '不一致'}（{len(S.NARRATION.replace(chr(10), ''))}文字、{len(TL)}字幕）")
