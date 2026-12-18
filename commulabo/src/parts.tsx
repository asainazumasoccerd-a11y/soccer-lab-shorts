import React from 'react';
import {Easing, interpolate, spring} from 'remotion';
import {C, CW, FONT, FPS, SAFE} from './theme';

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** t0 から d 秒かけて 0→1（イーズアウト） */
export const ease = (t: number, t0: number, d = 0.3) =>
  interpolate(t, [t0, t0 + d], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

/** t0 で弾むように 0→1 */
export const pop = (t: number, t0: number, damping = 11) =>
  spring({frame: Math.round((t - t0) * FPS), fps: FPS, config: {damping, stiffness: 200, mass: 0.8}});

/** シーンの表示率（フェードイン/アウト） */
export const sceneVis = (t: number, start: number, end: number, fade = 0.25) =>
  Math.min(ease(t, start, fade), 1 - ease(t, end - fade, fade));

export const Fill: React.FC<{style?: React.CSSProperties; children?: React.ReactNode}> = ({style, children}) => (
  <div style={{position: 'absolute', inset: 0, fontFamily: FONT, ...style}}>{children}</div>
);

/** 背景: ダークネイビー＋ドットグリッド＋グロー */
export const Background: React.FC<{t: number}> = ({t}) => (
  <Fill style={{background: C.navy}}>
    <Fill
      style={{
        backgroundImage: 'radial-gradient(rgba(255,255,255,0.07) 2px, transparent 2px)',
        backgroundSize: '44px 44px',
        backgroundPosition: `0 ${(t * 8) % 44}px`,
      }}
    />
    <Fill style={{background: 'radial-gradient(ellipse 70% 45% at 45% 40%, rgba(0,209,178,0.10), transparent 70%)'}} />
  </Fill>
);

/** 縁取り付きテキスト（paint-order で塗りの外側に縁） */
export const Stroked: React.FC<{
  children: React.ReactNode;
  size: number;
  color: string;
  stroke: string;
  sw: number;
  weight?: number;
  style?: React.CSSProperties;
}> = ({children, size, color, stroke, sw, weight = 900, style}) => (
  <div
    style={{
      fontSize: size,
      fontWeight: weight,
      color,
      WebkitTextStroke: `${sw}px ${stroke}`,
      paintOrder: 'stroke fill',
      lineHeight: 1.1,
      letterSpacing: '-0.02em',
      whiteSpace: 'nowrap',
      ...style,
    }}
  >
    {children}
  </div>
);

export const Chip: React.FC<{bg: string; color?: string; size?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({
  bg,
  color = C.navy,
  size = 40,
  children,
  style,
}) => (
  <div
    style={{
      display: 'inline-block',
      background: bg,
      color,
      fontSize: size,
      fontWeight: 900,
      padding: `${size * 0.22}px ${size * 0.6}px`,
      borderRadius: size * 0.5,
      lineHeight: 1.2,
      whiteSpace: 'nowrap',
      ...style,
    }}
  >
    {children}
  </div>
);

export const contentBox = {left: SAFE.left, width: CW};
