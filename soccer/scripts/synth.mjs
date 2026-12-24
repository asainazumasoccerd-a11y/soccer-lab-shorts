// VOICEVOX でナレーションを合成し、字幕・シーンのタイミングを書き出す。
// 使い方: node scripts/synth.mjs episodes/01-throwin.json
//   VOICEVOX エンジン（既定 http://localhost:50021）が起動している必要がある。
// 出力:
//   public/voice/<id>.wav      … 文ごとの音声を間（ま）を入れて連結し、-15 LUFS に正規化
//   src/timing/<id>.json       … 文・字幕・シーンの開始/終了（秒）
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ENGINE = process.env.VOICEVOX_URL || 'http://localhost:50021';
const TARGET_LUFS = -15;
const epPath = path.resolve(process.argv[2] || 'episodes/01-throwin.json');
const ep = JSON.parse(fs.readFileSync(epPath, 'utf8'));

async function query(text) {
  const u = `${ENGINE}/audio_query?speaker=${ep.speaker}&text=${encodeURIComponent(text)}`;
  const r = await fetch(u, { method: 'POST' });
  if (!r.ok) throw new Error(`audio_query ${r.status}: ${text}`);
  return r.json();
}
async function synth(q) {
  const r = await fetch(`${ENGINE}/synthesis?speaker=${ep.speaker}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(q),
  });
  if (!r.ok) throw new Error(`synthesis ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}
function parseWav(buf) {
  let p = 12, fmt, data;
  while (p < buf.length) {
    const id = buf.toString('ascii', p, p + 4), size = buf.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = { ch: buf.readUInt16LE(p + 10), rate: buf.readUInt32LE(p + 12), bits: buf.readUInt16LE(p + 22) };
    if (id === 'data') data = buf.subarray(p + 8, p + 8 + size);
    p += 8 + size + (size % 2);
  }
  if (fmt.ch !== 1 || fmt.bits !== 16) throw new Error('unexpected wav format');
  return { rate: fmt.rate, pcm: data };
}
function writeWav(file, rate, pcm) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, pcm]));
}
const moraCount = (q) => q.accent_phrases.reduce((n, a) => n + a.moras.length, 0);

// 発話中の各モーラ開始時刻（無音・ポーズを含む予測値。後で実尺に合わせて伸縮）
function moraStarts(q) {
  const starts = [];
  let t = q.prePhonemeLength;
  for (const a of q.accent_phrases) {
    for (const m of a.moras) { starts.push(t); t += (m.consonant_length || 0) + m.vowel_length; }
    if (a.pause_mora) t += a.pause_mora.vowel_length;
  }
  return { starts, speechEnd: t, total: t + q.postPhonemeLength };
}

const outVoice = path.join(ROOT, 'public/voice');
const outTiming = path.join(ROOT, 'src/timing');
fs.mkdirSync(outVoice, { recursive: true });
fs.mkdirSync(outTiming, { recursive: true });

let rate = 0;
const chunks = [];
let cursor = 0;
const pushSilence = (sec) => { const n = Math.round(sec * rate) * 2; chunks.push(Buffer.alloc(n)); cursor += sec; };
const sentences = [], subs = [];

// ---- 冒頭のホイッスル（ep.whistle.file があれば実録音源、なければコード合成）----
// 標準：0.2秒の無音 → ホイッスル約0.6秒 → 0.3秒の間 → 本編（ナレーションと重ねない）
//   ep.whistle が未指定なら鳴らす。false で無効。{ lead, dur, gapAfter, peakDb } で調整
//   音量は正規化後の音声に最大値 peakDb で書き込む。既定 -3 dBFS：Remotion の書き出しで全体が約3dB下がるため、
//   mp4 上でホイッスル最大 約-6dB（ナレーション最大 約-4dB と同程度）になる。render.mjs の書き出し後チェックで確認
// 約3kHzの基音に「豆」の震え（約28Hzの周波数・振幅変調）と2倍音・少量のノイズ。立ち上がり15ms・減衰80ms
function whistleSamples(rate, dur) {
  const n = Math.round(dur * rate);
  const out = new Float64Array(n);
  let ph1 = 0, ph2 = 0, seed = 1;
  const noise = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1; };
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const trill = Math.sin(2 * Math.PI * 28 * t);
    const f = 2950 + 160 * trill;
    ph1 += 2 * Math.PI * f / rate;
    ph2 += 2 * Math.PI * 2 * f / rate;
    const env = Math.min(1, t / 0.015) * Math.min(1, (dur - t) / 0.08);
    const am = 0.78 + 0.22 * trill;
    out[i] = (Math.sin(ph1) + 0.12 * Math.sin(ph2) + 0.04 * noise()) * am * env;
  }
  const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return out.map((v) => v / peak); // 最大値 1.0 に揃える
}
// 実録音源（ep.whistle.file）を使う場合：48kHz モノラルに変換し、吹き始め（最大値の10%を超えた位置の20ms前）から
// dur 秒を切り出し、終わり80msをフェードアウトして最大値 1.0 に揃える。合成音は使わない
function whistleFromFile(file, rate, dur) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', path.resolve(ROOT, file),
    '-ac', '1', '-ar', String(rate), '-f', 's16le', '-'], { maxBuffer: 1 << 28 });
  if (r.status !== 0 || !r.stdout.length) throw new Error(`ホイッスル音源を読めない: ${file}`);
  const src = new Float64Array(r.stdout.length / 2);
  for (let i = 0; i < src.length; i++) src[i] = r.stdout.readInt16LE(i * 2) / 32768;
  const pk = src.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const onset = Math.max(0, src.findIndex((v) => Math.abs(v) > pk * 0.1) - Math.round(0.02 * rate));
  const n = Math.round(dur * rate);
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    out[i] = (src[onset + i] || 0) * Math.min(1, t / 0.005) * Math.min(1, (dur - t) / 0.08);
  }
  const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  whistleInfo = { file, onsetSec: +(onset / rate).toFixed(3), srcDurSec: +(src.length / rate).toFixed(3) };
  return out.map((v) => v / peak);
}
let whistleInfo = null;

// ---- 効果音（コード生成のみ）。ep.sfx: [{ type: 'rewind', before: 文番号, lead: 前の文の終わりからの秒, dur, peakDb }] ----
// rewind：テープの巻き戻し風。1.0→3.2kHz へ上がるさえずり（約22Hzで細かく途切れる）＋少量のノイズ。立ち上がり・減衰は短く
function rewindSamples(rate, dur) {
  const n = Math.round(dur * rate);
  const out = new Float64Array(n);
  let ph = 0, seed = 7, lp = 0;
  const noise = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff * 2 - 1; };
  for (let i = 0; i < n; i++) {
    const t = i / rate, u = t / dur;
    const f = 1000 * Math.pow(3.2, u) * (1 + 0.06 * Math.sin(2 * Math.PI * 9 * t));
    ph += 2 * Math.PI * f / rate;
    const chop = 0.55 + 0.45 * Math.sign(Math.sin(2 * Math.PI * 22 * t));
    lp += 0.08 * (noise() - lp);
    const env = Math.min(1, t / 0.03) * Math.min(1, (dur - t) / 0.12);
    out[i] = (0.8 * Math.sin(ph) + 0.25 * Math.sin(ph * 2.01) + 0.35 * lp) * chop * env;
  }
  const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return out.map((v) => v / peak);
}
const sfxPlaced = [];
const W = ep.whistle === false ? null : { lead: 0.2, dur: 0.6, gapAfter: 0.3, peakDb: -3, ...(typeof ep.whistle === 'object' ? ep.whistle : {}) };
let whistle = null;
const warnings = [];

for (let i = 0; i < ep.sentences.length; i++) {
  const s = ep.sentences[i];
  const joined = s.subs.map((x) => x.text).join('');
  if (joined !== s.text) throw new Error(`字幕の連結が本文と一致しない: ${s.text}`);
  const q = await query(s.say || s.text);
  // アクセントの調整（文言・読みは変えない）：s.kanaFix = [[変更前, 変更後]] を audio_query のカナに当てて引き直す
  if (s.kanaFix) {
    let kana = q.kana;
    for (const [a, b] of s.kanaFix) { if (!kana.includes(a)) throw new Error(`kanaFix の対象がない: ${a} / ${kana}`); kana = kana.replace(a, b); }
    const strip = (k) => k.replace(/['\/]/g, '');
    if (strip(kana) !== strip(q.kana)) throw new Error('kanaFix で読みが変わっている');
    const r = await fetch(`${ENGINE}/accent_phrases?speaker=${ep.speaker}&is_kana=true&text=${encodeURIComponent(kana)}`, { method: 'POST' });
    if (!r.ok) throw new Error(`accent_phrases ${r.status}`);
    q.accent_phrases = await r.json();
  }
  q.speedScale = ep.speedScale;
  q.prePhonemeLength = 0.08;
  q.postPhonemeLength = 0.08;
  const wav = parseWav(await synth(q));
  if (!rate) {
    rate = wav.rate;
    if (W) {
      // ホイッスルの区間は無音で確保し、正規化後に書き込む
      pushSilence(W.lead + W.dur);
      whistle = { start: W.lead, end: +(W.lead + W.dur).toFixed(3), peakDb: W.peakDb, source: W.file || 'synth' };
      // ナレーションと重ねない。間はホイッスル終了から発話開始まで（音声先頭の無音 prePhoneme 分を差し引く）
      pushSilence(Math.max(0, W.gapAfter - q.prePhonemeLength));
    }
  }

  // 効果音：前の文の終わり＋lead から dur 秒（この文の前の間の中に置き、ナレーションと重ねない）
  for (const fx of (ep.sfx || []).filter((x) => x.before === i)) {
    const st = cursor + fx.lead;
    sfxPlaced.push({ ...fx, start: +st.toFixed(3), end: +(st + fx.dur).toFixed(3) });
  }
  // 文の前の間
  let gap = i === 0 ? ep.leadIn : (ep.sentences[i - 1].scene === s.scene ? ep.gapInScene : ep.gapBetweenScenes);
  gap += s.preGap || 0;
  if (i > 0 || gap > 0) pushSilence(gap);

  const actual = wav.pcm.length / 2 / rate;
  const pred = moraStarts(q);
  const k = actual / pred.total;
  const start = cursor;
  chunks.push(wav.pcm);

  // 字幕ごとのモーラ数を求め、文中のモーラ位置から開始時刻を決める
  const total = moraCount(q);
  const counts = [];
  for (const sub of s.subs) counts.push(moraCount(await query((sub.say || sub.text).replace(/^…/, '').replace(/[「」]/g, ''))));
  const sum = counts.reduce((a, b) => a + b, 0);
  if (sum !== total) warnings.push(`モーラ数の不一致（比例配分）: ${s.text} 文=${total} 字幕計=${sum}`);
  let acc = 0;
  const subStarts = counts.map((c) => { const idx = Math.min(total - 1, Math.round(acc * total / sum)); acc += c; return idx; });
  s.subs.forEach((sub, j) => {
    const st = start + (j === 0 ? 0 : pred.starts[subStarts[j]] * k);
    const en = j === s.subs.length - 1 ? start + pred.speechEnd * k : start + pred.starts[subStarts[j + 1]] * k;
    subs.push({ sentence: i, scene: s.scene, text: sub.text, lines: sub.lines || [sub.text], show: sub.show !== false, start: +st.toFixed(3), end: +en.toFixed(3) });
  });
  sentences.push({ index: i, scene: s.scene, text: s.text,
    start: +start.toFixed(3), speechStart: +(start + q.prePhonemeLength * k).toFixed(3),
    end: +(start + actual).toFixed(3) });
  cursor += actual;
  console.log(`${(start).toFixed(2)}s–${(start + actual).toFixed(2)}s  ${s.text}`);
}
pushSilence(ep.tail);

const rawPath = path.join(outVoice, `${ep.id}.raw.wav`);
writeWav(rawPath, rate, Buffer.concat(chunks));

const finalPath = path.join(outVoice, `${ep.id}.wav`);
// 音量正規化：EBU R128 で測り、ゲイン＋リミッターで -15 LUFS に合わせる（2回まで補正）
const measureI = (f) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' });
  const mm = [...r.stderr.matchAll(/I:\s+(-?[\d.]+) LUFS/g)];
  return parseFloat(mm[mm.length - 1][1]);
};
// ホイッスルを最終音声（48kHz）に最大 peakDb で書き込む
const putWhistle = (file) => {
  const w = parseWav(fs.readFileSync(file));
  for (const fx of sfxPlaced) {
    const smp = rewindSamples(w.rate, fx.dur);
    const amp = Math.pow(10, fx.peakDb / 20) * 32767;
    const off = Math.round(fx.start * w.rate);
    smp.forEach((v, k) => w.pcm.writeInt16LE(Math.round(v * amp), (off + k) * 2));
  }
  if (!whistle) { writeWav(file, w.rate, w.pcm); return; }
  const smp = W.file ? whistleFromFile(W.file, w.rate, W.dur) : whistleSamples(w.rate, W.dur);
  const amp = Math.pow(10, W.peakDb / 20) * 32767;
  const off = Math.round(W.lead * w.rate);
  smp.forEach((v, i) => w.pcm.writeInt16LE(Math.round(v * amp), (off + i) * 2));
  writeWav(file, w.rate, w.pcm);
};
let gain = 0;
for (let pass = 0; pass < 4; pass++) {
  const inI = measureI(pass === 0 ? rawPath : finalPath);
  if (pass > 0 && Math.abs(inI - TARGET_LUFS) < 0.2) break;
  gain += TARGET_LUFS - inI;
  spawnSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', rawPath, '-af',
    `aresample=48000,volume=${gain.toFixed(2)}dB,alimiter=limit=0.89:level=false`,
    '-ar', '48000', '-ac', '1', finalPath], { stdio: 'inherit' });
  putWhistle(finalPath); // 全体（ホイッスル込み）で測り直す
}
console.log(`loudness ${measureI(finalPath).toFixed(1)} LUFS (gain ${gain.toFixed(2)} dB)`);
fs.unlinkSync(rawPath);

// シーンの区切り：シーン最初の文の音声開始より少し前から
const sceneOrder = [...new Set(ep.sentences.map((s) => s.scene))];
const scenes = {};
const totalSec = cursor;
sceneOrder.forEach((id, n) => {
  const first = sentences.find((s) => s.scene === id);
  const start = n === 0 ? 0 : Math.max(0, first.speechStart - 0.3);
  scenes[id] = { start: +start.toFixed(3) };
});
sceneOrder.forEach((id, n) => { scenes[id].end = n === sceneOrder.length - 1 ? +totalSec.toFixed(3) : scenes[sceneOrder[n + 1]].start; });

if (whistle && whistleInfo) Object.assign(whistle, whistleInfo);
const timing = { id: ep.id, title: ep.title, audio: `voice/${ep.id}.wav`, duration: +totalSec.toFixed(3), whistle, sfx: sfxPlaced, sceneOrder, scenes, sentences, subs, warnings };
fs.writeFileSync(path.join(outTiming, `${ep.id}.json`), JSON.stringify(timing, null, 2) + '\n');
console.log(`total ${totalSec.toFixed(2)}s`);
if (warnings.length) console.warn(warnings.join('\n'));
