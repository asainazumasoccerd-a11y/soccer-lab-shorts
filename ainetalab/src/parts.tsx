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

/** 明細カード（ラベルと金額はバー表現。サービス名は出さない） */
export const StatementCard: React.FC<{
  t: number;
  x: number;
  y: number;
  w: number;
  rows: number;
  strikes: {row: number; at: number}[];
  opacity?: number;
}> = ({t, x, y, w, rows, strikes, opacity = 1}) => {
  const rowH = 112;
  const labelW = [0.42, 0.3, 0.36, 0.26, 0.4, 0.32, 0.28, 0.38];
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: w,
        padding: '36px 44px 24px',
        borderRadius: 36,
        background: 'rgba(28,37,65,0.72)',
        border: '3px solid rgba(255,255,255,0.12)',
        opacity,
        boxSizing: 'border-box',
      }}
    >
      <div style={{display: 'flex', alignItems: 'center', gap: 18, marginBottom: 18}}>
        <div style={{width: 18, height: 54, borderRadius: 9, background: C.emerald}} />
        <div style={{fontSize: 46, fontWeight: 900, color: 'rgba(255,255,255,0.85)'}}>ご利用明細</div>
        <div style={{flex: 1}} />
        <div style={{fontSize: 34, fontWeight: 700, color: C.dim}}>毎月</div>
      </div>
      {Array.from({length: rows}).map((_, i) => {
        const s = strikes.find((k) => k.row === i);
        const p = s ? ease(t, s.at, 0.35) : 0;
        return (
          <div
            key={i}
            style={{
              position: 'relative',
              height: rowH,
              display: 'flex',
              alignItems: 'center',
              borderTop: '2px solid rgba(255,255,255,0.08)',
              opacity: s && p > 0 ? 1 - 0.45 * p : 1,
            }}
          >
            <div style={{width: 52, height: 52, borderRadius: 14, background: 'rgba(255,255,255,0.16)', marginRight: 24}} />
            <div style={{width: `${labelW[i % labelW.length] * 100}%`, height: 26, borderRadius: 13, background: 'rgba(255,255,255,0.28)'}} />
            <div style={{flex: 1}} />
            <div style={{fontSize: 40, fontWeight: 900, color: 'rgba(255,255,255,0.6)', marginRight: 14}}>¥</div>
            <div style={{width: 130, height: 26, borderRadius: 13, background: 'rgba(255,255,255,0.28)'}} />
            {s && (
              <div
                style={{
                  position: 'absolute',
                  left: -14,
                  top: rowH / 2 - 6,
                  height: 12,
                  width: `calc(${p * 100}% + 28px)`,
                  maxWidth: 'calc(100% + 28px)',
                  background: C.coral,
                  borderRadius: 6,
                  transform: 'rotate(-1.5deg)',
                  boxShadow: '0 0 18px rgba(255,90,95,0.6)',
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};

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
