import { continueRender, delayRender, staticFile } from 'remotion';

// AIネタラボと共通のパレット
export const C = {
  navy: '#0B132B',
  navy2: '#1C2541',
  navy3: '#3A506B',
  yellow: '#FFE600',
  emerald: '#00D1B2',
  coral: '#FF5A5F',
  white: '#FFFFFF',
  mute: '#9FB0C8',
  pitch: '#0F3B45',
  pitch2: '#11444F',
};

export const W = 1080;
export const H = 1920;
// セーフゾーン：上下 250px、右 160px を避ける
export const SAFE = { top: 250, bottom: H - 250, left: 70, right: W - 160 };
export const CX = (SAFE.left + SAFE.right) / 2; // 495

export const FONT = 'NotoSansJP';

let loaded = false;
export const ensureFont = () => {
  if (loaded || typeof document === 'undefined') return;
  loaded = true;
  const h = delayRender('font');
  const face = new FontFace(FONT, `url(${staticFile('fonts/NotoSansJP.ttf')}) format('truetype')`, { weight: '100 900' });
  face.load().then((f) => { document.fonts.add(f); continueRender(h); }).catch((e) => { console.error(e); continueRender(h); });
};
