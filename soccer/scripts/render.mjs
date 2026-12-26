// 動画・サムネイル・確認用コマを書き出す
//   node scripts/render.mjs [--ep throwin|offside|dango|handball|parent-voice|mirror|backpass|sidegate|line|linegoal|8aside-offside|goalkick|3v3|cornerkick|penalty-gk|freezone]                 … outN/ に mp4 と thumbnail.png
//   node scripts/render.mjs [--ep offside] --frames 45,150 [--thumb] … 指定コマを PNG で書き出す（確認用）
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const EPISODES = {
  throwin: { comp: 'ThrowIn', thumb: 'ThrowInThumb', out: 'out1', file: 'soccer-throwin-shorts.mp4' },
  offside: { comp: 'Offside', thumb: 'OffsideThumb', out: 'out2', file: 'soccer-offside-shorts.mp4' },
  dango: { comp: 'Dango', thumb: 'DangoThumb', out: 'out3', file: 'soccer-dango-shorts.mp4' },
  handball: { comp: 'Handball', thumb: 'HandballThumb', out: 'out4', file: 'soccer-handball-shorts.mp4', timing: '04-handball' },
  'parent-voice': { comp: 'ParentVoice', thumb: 'ParentVoiceThumb', out: 'out5', file: 'soccer-parent-voice-shorts.mp4', timing: '05-parent-voice' },
  mirror: { comp: 'Mirror', thumb: 'MirrorThumb', out: 'out6', file: 'soccer-mirror-shorts.mp4', timing: '06-mirror' },
  backpass: { comp: 'Backpass', thumb: 'BackpassThumb', out: 'out7', file: 'soccer-backpass-shorts.mp4', timing: '07-backpass' },
  sidegate: { comp: 'SideGate', thumb: 'SideGateThumb', out: 'out8', file: 'soccer-sidegate-shorts.mp4', timing: '08-sidegate' },
  line: { comp: 'Line', thumb: 'LineThumb', out: 'out9', file: 'soccer-line-shorts.mp4', timing: '09-line' },
  linegoal: { comp: 'LineGoal', thumb: 'LineGoalThumb', out: 'out10', file: 'soccer-linegoal-shorts.mp4', timing: '10-linegoal' },
  '8aside-offside': { comp: 'EightOffside', thumb: 'EightOffsideThumb', out: 'out11', file: 'soccer-8aside-offside-shorts.mp4', timing: '11-8aside-offside' },
  goalkick: { comp: 'GoalKick', thumb: 'GoalKickThumb', out: 'out12', file: 'soccer-goalkick-shorts.mp4', timing: '12-goalkick' },
  '3v3': { comp: 'ThreeV3', thumb: 'ThreeV3Thumb', out: 'out13', file: 'soccer-3v3-shorts.mp4', timing: '13-3v3' },
  cornerkick: { comp: 'CornerKick', thumb: 'CornerKickThumb', out: 'out14', file: 'soccer-cornerkick-shorts.mp4', timing: '14-cornerkick' },
  'penalty-gk': { comp: 'PenaltyGk', thumb: 'PenaltyGkThumb', out: 'out15', file: 'soccer-penalty-gk-shorts.mp4', timing: '15-penalty-gk' },
  // 16本目から：プレビュー用ファイル名に版番号を付ける（作り直すときは v2, v3 … に上げる）
  freezone: { comp: 'FreeZone', thumb: 'FreeZoneThumb', out: 'out16', file: 'soccer-freezone-3v3-shorts_v1.mp4', thumbFile: 'thumbnail_v1.png', timing: '16-freezone' },
};
const browserExecutable = process.env.REMOTION_BROWSER
  || ['/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell'].find((p) => fs.existsSync(p))
  || null;
const args = process.argv.slice(2);
const framesArg = args.includes('--frames') ? args[args.indexOf('--frames') + 1] : null;
const EP = EPISODES[args.includes('--ep') ? args[args.indexOf('--ep') + 1] : 'throwin'];
if (!EP) throw new Error(`unknown --ep (${Object.keys(EPISODES).join(' / ')})`);
const OUT = path.join(ROOT, process.env.OUT_DIR || EP.out);

const serveUrl = await bundle({ entryPoint: path.join(ROOT, 'src/index.ts') });
const common = { serveUrl, browserExecutable, chromiumOptions: { gl: 'angle' } };
const comp = await selectComposition({ ...common, id: EP.comp });

if (framesArg) {
  const dir = process.env.FRAMES_DIR || path.join(ROOT, 'frames');
  fs.mkdirSync(dir, { recursive: true });
  const list = framesArg.split(',').map(Number);
  if (args.includes('--thumb')) {
    const th = await selectComposition({ ...common, id: EP.thumb });
    await renderStill({ ...common, composition: th, output: path.join(dir, 'thumb.png') });
  }
  for (const frame of list) {
    await renderStill({ ...common, composition: comp, frame, output: path.join(dir, `f${String(frame).padStart(4, '0')}.png`) });
  }
  console.log(`frames -> ${dir}`);
  process.exit(0);
}

fs.mkdirSync(OUT, { recursive: true });
const video = path.join(OUT, EP.file);
await renderMedia({
  ...common, composition: comp, codec: 'h264', crf: 18, audioCodec: 'aac', audioBitrate: '192k',
  concurrency: Number(process.env.CONCURRENCY) || null, pixelFormat: 'yuv420p', outputLocation: video,
  onProgress: ({ progress }) => process.stdout.write(`\r${Math.round(progress * 100)}%`),
});
console.log(`\nvideo -> ${video}`);
const thumb = await selectComposition({ ...common, id: EP.thumb });
await renderStill({ ...common, composition: thumb, output: path.join(OUT, EP.thumbFile || 'thumbnail.png') });
console.log(`thumbnail -> ${path.join(OUT, EP.thumbFile || 'thumbnail.png')}`);

// 書き出し後の音量確認
const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', video, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' });
const I = [...r.stderr.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop()?.[1];
console.log(`loudness ${I} LUFS`);
// 冒頭ホイッスルの確認（無音・ホイッスル最大値・本編の最大値）
const tj = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/timing', `${EP.timing || (comp.id === 'ThrowIn' ? '01-throwin' : comp.id === 'Offside' ? '02-offside' : '03-dango')}.json`), 'utf8'));
if (tj.whistle) {
  const peak = (ss, t) => {
    const o = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-ss', String(ss), '-t', String(t), '-i', video, '-vn', '-af', 'astats', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    return o.split('Overall')[1]?.match(/Peak level dB:\s*(-?[\d.inf]+)/)?.[1];
  };
  const w = tj.whistle, sp0 = tj.sentences[0].speechStart;
  console.log(`whistle ${w.start}-${w.end}s peak ${peak(w.start, w.end - w.start)} dB / lead silence peak ${peak(0, w.start)} dB / narration from ${sp0}s peak ${peak(sp0, tj.duration)} dB`);
}
