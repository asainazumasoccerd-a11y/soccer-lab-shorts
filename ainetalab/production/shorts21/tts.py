"""#9〜#15 と同じ手順。VOICEVOX CORE で各チャンクを合成し、voice.wav と timeline.json を作る。
使い方: python3 tts.py <voicevox_dir> <work_dir>"""
import json, sys, wave, io, os
import numpy as np
from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile
import script as S

vv, work = sys.argv[1], sys.argv[2]
os.makedirs(work, exist_ok=True)
ort = Onnxruntime.load_once(filename=os.path.join(vv, "voicevox_onnxruntime-linux-x64-1.17.3/lib/libvoicevox_onnxruntime.so.1.17.3"))
syn = Synthesizer(ort, OpenJtalk(os.path.join(vv, "open_jtalk_dic_utf_8-1.11")))
with VoiceModelFile.open(os.path.join(vv, "vvms/4.vvm")) as m:
    syn.load_voice_model(m)

SR = 24000
def synth(text):
    q = syn.create_audio_query_from_kana(text[5:], S.SPEAKER_STYLE) if text.startswith("kana:") else syn.create_audio_query(text, S.SPEAKER_STYLE)
    q.speed_scale = S.SPEED
    q.pre_phoneme_length = 0.02
    q.post_phoneme_length = 0.04
    q.output_sampling_rate = SR
    wav = syn.synthesis(q, S.SPEAKER_STYLE)
    with wave.open(io.BytesIO(wav)) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    return a, q.kana

pieces, timeline, t = [], [], S.LEAD_IN
pieces.append(np.zeros(int(S.LEAD_IN * SR), np.float32))
for si, sent in enumerate(S.SENTENCES):
    if si > 0:
        gap = S.GAP_BEFORE.get(si) or (S.GAP_SCENE if si in S.SCENE_START_SENT else S.GAP_SENT)
        pieces.append(np.zeros(int(gap * SR), np.float32)); t += gap
    for ci, item in enumerate(sent):
        text = item[0]
        yomi = item[1] if len(item) > 1 else text
        if ci > 0:
            g = S.GAP_COMMA if sent[ci - 1][0].endswith("、") else S.GAP_CHUNK
            pieces.append(np.zeros(int(g * SR), np.float32)); t += g
        a, kana = synth(yomi)
        d = len(a) / SR
        timeline.append(dict(sent=si, chunk=ci, text=text, start=round(t, 3), end=round(t + d, 3), kana=kana))
        print(f"{t:6.2f}-{t+d:6.2f} {text} / {kana}")
        pieces.append(a); t += d
pieces.append(np.zeros(int(S.TAIL * SR), np.float32)); t += S.TAIL
audio = np.concatenate(pieces)
with wave.open(os.path.join(work, "voice.wav"), "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(audio, -1, 1) * 32767).astype(np.int16).tobytes())
json.dump(dict(duration=round(len(audio) / SR, 3), chunks=timeline), open(os.path.join(work, "timeline.json"), "w"), ensure_ascii=False, indent=1)
print("duration", len(audio) / SR)
