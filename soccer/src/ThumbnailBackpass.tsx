import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { Chip, Txt } from './parts';
import { GOAL_Y, MID_X, PX, PitchTop, Player, Ball, toX, toY } from './pitch';

// サムネイル：動画と同じ平面図（自陣ペナルティーエリア、キーパーへのバックパス）をテンプレート描画
const Z = 1.45;
const BASE_Y = 1130;
const scr = (d: number, w: number) => ({ x: MID_X + (toX(w) - MID_X) * Z, y: BASE_Y + (toY(d) - GOAL_Y) * Z });

export const ThumbnailBackpass: React.FC = () => {
  ensureFont();
  const gk = scr(8, 0), mate = scr(24, -10), ball = scr(13, -3.2);
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <defs><clipPath id="thClip"><rect x={SAFE.left} y={1060} width={SAFE.right - SAFE.left} height={1660 - 1060} rx={18} /></clipPath></defs>
        <g clipPath="url(#thClip)">
          <rect x={SAFE.left} y={1060} width={SAFE.right - SAFE.left} height={600} fill={C.navy2} />
          <g transform={`translate(${MID_X} ${BASE_Y}) scale(${Z}) translate(${-MID_X} ${-GOAL_Y})`}>
            <PitchTop />
            <rect x={toX(-20.16)} y={GOAL_Y} width={40.32 * PX} height={16.5 * PX} fill={C.yellow} opacity={0.08} />
          </g>
          <line x1={mate.x} y1={mate.y} x2={gk.x} y2={gk.y + 30} stroke={C.white} strokeWidth={8} strokeDasharray="20 16" strokeLinecap="round" opacity={0.7} />
          <Player {...mate} team="yellow" label="4" r={50} />
          <Player {...gk} team="yellow" label="GK" r={56} ring={1} ringColor={C.yellow} />
          <Ball {...ball} r={24} />
        </g>
      </svg>
      <div style={{ position: 'absolute', left: SAFE.left, top: 285 }}>
        <Chip bg={C.emerald} size={64}>少年サッカー</Chip>
      </div>
      <div style={{ position: 'absolute', left: SAFE.left - 8, top: 390 }}>
        <Txt size={168} stroke={26} strokeColor="#000">バックパス</Txt>
        <Txt size={176} color={C.yellow} stroke={30} strokeColor="#000" style={{ lineHeight: 1.06, marginTop: 14 }}>手で</Txt>
        <Txt size={176} color={C.yellow} stroke={30} strokeColor="#000" style={{ lineHeight: 1.06 }}>取れる？</Txt>
      </div>
    </AbsoluteFill>
  );
};
