"""台詞を VOICEVOX CORE で合成する。 python voice.py VOICEVOXフォルダ 出力フォルダ"""
import io, json, os, sys, wave
import numpy as np
from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile
B, OUT = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.abspath(__file__)); os.makedirs(OUT, exist_ok=True)
S = Synthesizer(Onnxruntime.load_once(filename=f"{B}/voicevox_onnxruntime-linux-x64-1.17.3/lib/libvoicevox_onnxruntime.so.1.17.3"),
                OpenJtalk(f"{B}/open_jtalk_dic_utf_8-1.11"))
for i in (4, 9, 12):                       # 玄野武宏・剣崎雌雄 / 白上虎太郎 / 雀松朱司
    S.load_voice_model(VoiceModelFile.open(f"{B}/vvms/{i}.vvm"))
get = lambda o, k: o.get(k) if isinstance(o, dict) else getattr(o, k)          # 版によって辞書のことがある
put = lambda o, k, v: o.__setitem__(k, v) if isinstance(o, dict) else setattr(o, k, v)
out = {}
for k, l in json.load(open(f"{here}/lines.json")).items():
    q = S.create_audio_query_from_kana(l["kana"], l["sp"]) if "kana" in l else S.create_audio_query(l["say"], l["sp"])
    q.speed_scale, q.pre_phoneme_length, q.post_phoneme_length = l["speed"], .02, .06
    q.intonation_scale, q.output_sampling_rate = l.get("into", 1.05), 48000
    # 句ごとの切れ目（字幕の切り替え位置に使う）
    t, brk = q.pre_phoneme_length, []
    for a in q.accent_phrases:
        for m in a.moras:
            t += ((get(m, "consonant_length") or 0) + get(m, "vowel_length")) / l["speed"]
        if a.pause_mora:
            p = get(a.pause_mora, "vowel_length") * .7
            put(a.pause_mora, "vowel_length", p)
            t += p / l["speed"]; brk.append(round(t, 3))
    w = wave.open(io.BytesIO(S.synthesis(q, l["sp"])))
    x = np.frombuffer(w.readframes(w.getnframes()), "<i2") / 32768.
    np.save(f"{OUT}/{k}.npy", x.astype("f4"))
    out[k] = dict(d=round(len(x) / 48000, 3), brk=brk)
    print(k, out[k], q.kana if hasattr(q, "kana") else "")
json.dump(out, open(f"{OUT}/voice.json", "w"))
print("total", sum(v["d"] for v in out.values()))
