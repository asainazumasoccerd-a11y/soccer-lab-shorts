// 動画・サムネイル・確認用コマを書き出す
//   node scripts/render.mjs                 … out1/ に mp4 と thumbnail.png
//   node scripts/render.mjs --frames 45,150 … 指定コマを PNG で書き出し、一覧画像を作る（確認用）
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, process.env.OUT_DIR || 'out1');
const browserExecutable = process.env.REMOTION_BROWSER
  || ['/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell'].find((p) => fs.existsSync(p))
  || null;
const args = process.argv.slice(2);
const framesArg = args.includes('--frames') ? args[args.indexOf('--frames') + 1] : null;

const serveUrl = await bundle({ entryPoint: path.join(ROOT, 'src/index.ts') });
const common = { serveUrl, browserExecutable, chromiumOptions: { gl: 'angle' } };
const comp = await selectComposition({ ...common, id: 'ThrowIn' });

if (framesArg) {
  const dir = process.env.FRAMES_DIR || path.join(ROOT, 'frames');
  fs.mkdirSync(dir, { recursive: true });
  const list = framesArg.split(',').map(Number);
  for (const frame of list) {
    await renderStill({ ...common, composition: comp, frame, output: path.join(dir, `f${String(frame).padStart(4, '0')}.png`) });
  }
  console.log(`frames -> ${dir}`);
  process.exit(0);
}

fs.mkdirSync(OUT, { recursive: true });
const video = path.join(OUT, 'soccer-throwin-shorts.mp4');
await renderMedia({
  ...common, composition: comp, codec: 'h264', crf: 18, audioCodec: 'aac', audioBitrate: '192k',
  pixelFormat: 'yuv420p', outputLocation: video,
  onProgress: ({ progress }) => process.stdout.write(`\r${Math.round(progress * 100)}%`),
});
console.log(`\nvideo -> ${video}`);
const thumb = await selectComposition({ ...common, id: 'ThrowInThumb' });
await renderStill({ ...common, composition: thumb, output: path.join(OUT, 'thumbnail.png') });
console.log(`thumbnail -> ${path.join(OUT, 'thumbnail.png')}`);

// 書き出し後の音量確認
const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', video, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' });
const I = [...r.stderr.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop()?.[1];
console.log(`loudness ${I} LUFS`);
