"""VOICEVOX CORE（玄野武宏）でナレーションを生成し、字幕・映像キューのタイムラインを書き出す。

  .voicevox/venv/bin/python voice/synth.py [script.json] [narration.wav] [timeline.json]
  （引数なしは1本目: script.json → public/narration.wav, src/timeline.json）

出力:
  public/narration.wav   … 全文を1本にした音声（24kHz mono）
  src/timeline.json      … 各文・字幕チャンク・キューの開始/終了秒

字幕同期: 各文の AudioQuery のモーラ長（子音+母音、句読点ポーズ）を積算して
モーラ単位の時刻表を作り、字幕チャンク/キューの「文頭からのテキスト」のモーラ数で時刻を引く。

字幕を隠す: subs の要素を {"text": ..., "hide": true} にすると、タイミングは計算するが
画面には出さない（同じ文言を画面に大きく出す箇所で、字幕と二重表示しないため）。

句読点ポーズ: script の "pause_scale"（任意）で「、」などのポーズ長を倍率で詰める（8本目テンポ改訂で追加）。

読みの補正: script の "reading"（例 {"ChatGPT": "チャットジーピーティー"}）があれば、
合成とモーラ数計算の直前だけ置換する。台本・字幕の文言はそのまま。
"""
import io, json, re, sys, wave
from pathlib import Path

from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile

ROOT = Path(__file__).resolve().parent.parent
VV = ROOT / ".voicevox"
SR = 24000


def load_synth():
    ort = Onnxruntime.load_once(filename=str(VV / "voicevox_onnxruntime-linux-x64-1.17.3/lib/libvoicevox_onnxruntime.so.1.17.3"))
    syn = Synthesizer(ort, OpenJtalk(str(VV / "open_jtalk_dic_utf_8-1.11")))
    with VoiceModelFile.open(str(VV / "4.vvm")) as m:
        syn.load_voice_model(m)
    return syn


def clean(t: str) -> str:
    return t.replace("/", "")


def mora_count(syn, text, sid):
    text = text.strip()
    if not text:
        return 0
    return sum(len(ap.moras) for ap in syn.create_accent_phrases(text, sid))


def mora_times(q):
    """各モーラの開始時刻（秒・速度補正後）と発話終了時刻を返す。"""
    sp = q.speed_scale
    t = q.pre_phoneme_length / sp
    starts = []
    for ap in q.accent_phrases:
        for m in ap.moras:
            starts.append(t)
            t += ((m.consonant_length or 0.0) + m.vowel_length) / sp
        pm = ap.pause_mora
        if pm is not None:
            g = (lambda k: pm.get(k)) if isinstance(pm, dict) else (lambda k: getattr(pm, k))
            t += ((g("consonant_length") or 0.0) + g("vowel_length")) / sp
    return starts, t


def main():
    args = sys.argv[1:] + [None] * 3
    script_name = args[0] or "script.json"
    wav_name = args[1] or "narration.wav"
    tl_name = args[2] or "timeline.json"
    cfg = json.loads((ROOT / script_name).read_text(encoding="utf-8"))
    sid = cfg["speaker_id"]
    reading = cfg.get("reading", {})

    def yomi(x):
        for k, v in reading.items():
            x = x.replace(k, v)
        return x

    syn = load_synth()
    pcm = bytearray()
    cursor = 0.0
    out = {"fps": 30, "sentences": [], "subs": [], "cues": {}}
    for s in cfg["sentences"]:
        q = syn.create_audio_query(yomi(s["text"]), sid)
        q.speed_scale = s.get("speed_scale", cfg["speed_scale"])  # 文ごとの話速上書き（任意）
        q.pre_phoneme_length = cfg["pre_phoneme_length"]
        q.post_phoneme_length = cfg["post_phoneme_length"]
        ps = cfg.get("pause_scale", 1.0)  # 句読点ポーズの長さ倍率（任意。未指定は1.0で従来どおり）
        if ps != 1.0:
            for ap in q.accent_phrases:
                pm = ap.pause_mora
                if isinstance(pm, dict):
                    pm["vowel_length"] *= ps
                elif pm is not None:
                    pm.vowel_length *= ps
        wav = syn.synthesis(q, sid)
        with wave.open(io.BytesIO(wav)) as w:
            assert w.getframerate() == SR and w.getnchannels() == 1
            frames = w.readframes(w.getnframes())
        dur = len(frames) / 2 / SR
        starts, speech_end = mora_times(q)
        total = len(starts)
        assert mora_count(syn, yomi(s["text"]), sid) == total

        def at(prefix):
            n = mora_count(syn, yomi(prefix), sid)
            if n > total:
                raise SystemExit(f"prefix too long: {prefix}")
            return cursor + (starts[n] if n < total else speech_end)

        # 字幕チャンク: 文頭からの累積テキストで開始時刻を求める
        acc = ""
        chunk_starts = []
        subs = [c if isinstance(c, dict) else {"text": c} for c in s["subs"]]
        for c in subs:
            chunk_starts.append(at(acc))
            acc += clean(c["text"])
        # 台本の句読点・括弧を除いた形で、字幕が台本と一致しているか検査
        norm = lambda x: re.sub(r"[、。「」？]", "", x)
        if norm(acc) != norm(s["text"]):
            raise SystemExit(f"subs do not cover sentence {s['id']}: {acc} != {s['text']}")
        chunk_starts[0] = cursor + starts[0]
        end = cursor + speech_end
        for i, c in enumerate(subs):
            out["subs"].append({"text": c["text"], "hide": bool(c.get("hide")), "start": round(chunk_starts[i], 3),
                                "end": round(chunk_starts[i + 1] if i + 1 < len(subs) else end, 3)})
        for k, p in s.get("cues", {}).items():
            out["cues"][k] = round(at(p), 3)
        out["sentences"].append({"id": s["id"], "text": s["text"], "start": round(cursor + starts[0], 3),
                                 "end": round(end, 3), "wav_dur": round(dur, 3)})
        print(f"{s['id']}: {dur:.2f}s (speech_end {speech_end:.2f}s)", file=sys.stderr)
        pcm += frames
        cursor += dur
        gap = int(s["gap_after"] * SR)
        pcm += b"\x00\x00" * gap
        cursor += gap / SR
    out["audio_duration"] = round(cursor, 3)
    (ROOT / "public").mkdir(exist_ok=True)
    with wave.open(str(ROOT / "public" / wav_name), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(bytes(pcm))
    (ROOT / "src" / tl_name).write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"total {cursor:.2f}s", file=sys.stderr)


if __name__ == "__main__":
    main()
