// v2（3D版）の書き出し。--frames 0,30,… で確認用コマ（FRAMES_DIR）、--thumb でサムネイル、なしで out16/ に mp4
import path from 'node:path'; import fs from 'node:fs';
import { bundle } from '@remotion/bundler'; import { renderMedia, renderStill, selectComposition, openBrowser } from '@remotion/renderer';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), a = process.argv.slice(2);
const val = (k) => (a.includes(k) ? a[a.indexOf(k) + 1] : null);
const browserExecutable = ['/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell'].find((p) => fs.existsSync(p)) || null;
const serveUrl = await bundle({ entryPoint: path.join(ROOT, 'src/index.ts') });
const o = { serveUrl, browserExecutable, chromiumOptions: { gl: 'swangle' }, logLevel: 'error', timeoutInMilliseconds: 120000 };
const comp = await selectComposition({ ...o, id: val('--comp') || 'FilmV2' });
if (a.includes('--thumb')) { await renderStill({ ...o, composition: await selectComposition({ ...o, id: 'ThumbV2' }), imageFormat: 'png', output: path.join(ROOT, 'out16/thumbnail_v2.png') }); } else if (val('--frames')) {
  const dir = process.env.FRAMES_DIR; fs.mkdirSync(dir, { recursive: true }); const list = val('--frames').split(',').map(Number), n = 3; const b = await openBrowser('chrome', { browserExecutable, chromiumOptions: o.chromiumOptions, logLevel: 'error' });
  await Promise.all(Array.from({ length: n }, async (_, k) => { for (let i = k; i < list.length; i += n) await renderStill({ ...o, puppeteerInstance: b, composition: comp, frame: list[i], scale: Number(val('--scale') || 1), imageFormat: 'jpeg', output: path.join(dir, `f${String(list[i]).padStart(4, '0')}.jpg`) }); }));
  await b.close({ silent: true });
} else {
  const range = val('--range')?.split('-').map(Number); let last = -1;
  await renderMedia({ ...o, composition: comp, codec: 'h264', crf: 17, imageFormat: 'jpeg', jpegQuality: 95, pixelFormat: 'yuv420p', audioCodec: 'aac', audioBitrate: '192k', concurrency: Number(process.env.CONCURRENCY) || 3, frameRange: range ?? null, outputLocation: path.join(ROOT, val('--out') || 'out16/soccer-3v3-vision-shorts_v2.mp4'), onProgress: ({ progress }) => { const p = Math.floor(progress * 20) * 5; if (p !== last) console.log(`${(last = p)}%`); } });
}
process.exit(0);
