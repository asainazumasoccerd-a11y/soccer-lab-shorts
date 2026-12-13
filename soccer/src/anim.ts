import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

// 秒単位で扱うためのフック
export const useT = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return { t: f / fps, f, fps };
};

// 少し行き過ぎて戻るバネ。小さい要素はキビキビ（snappy）、大きい板はふわっと（soft）
export const useSpring = () => {
  const { f, fps } = useT();
  return (atSec: number, kind: 'snappy' | 'soft' | 'thud' = 'snappy') => {
    const config =
      kind === 'snappy' ? { damping: 11, stiffness: 220, mass: 0.6 }
      : kind === 'soft' ? { damping: 16, stiffness: 120, mass: 1 }
      : { damping: 9, stiffness: 260, mass: 0.8 };
    return spring({ frame: f - Math.round(atSec * fps), fps, config });
  };
};

export const lin = (t: number, a: number, b: number, from = 0, to = 1) =>
  interpolate(t, [a, b], [from, to], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
