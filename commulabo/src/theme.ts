export const C = {
  navy: '#0B132B',
  navy2: '#1C2541',
  navy3: '#3A506B',
  yellow: '#FFE600',
  emerald: '#00D1B2',
  coral: '#FF5A5F',
  white: '#FFFFFF',
  dim: 'rgba(255,255,255,0.55)',
};
export const FONT = '"Noto Sans JP", sans-serif';
export const W = 1080;
export const H = 1920;
export const FPS = 30;
// セーフゾーン: 上下250px・右160pxを避ける。左は余白50px。
export const SAFE = {top: 250, bottom: H - 250, left: 50, right: W - 160 - 30};
export const CX = (SAFE.left + SAFE.right) / 2; // 470
export const CW = SAFE.right - SAFE.left; // 840
