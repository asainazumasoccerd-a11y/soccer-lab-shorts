import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { Chip, Txt } from './parts';
import { Player, Tag } from './mirrorPitch';
import { Ball, Gate } from './sidegatePitch';

// サムネイル：動画と同じ平面図（正面の左右2つの門＋守備が右に寄り、攻撃が空いた左の門へ）
export const ThumbnailSideGate: React.FC = () => {
  ensureFont();
  const gy = 1100, xL = 250, xR = 740;
  const a = { x: 495, y: 1520 }, d = { x: 640, y: 1290 };
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <rect x={SAFE.left} y={1000} width={SAFE.right - SAFE.left} height={640} rx={24} fill={C.pitch} />
        <Gate x={xL} y={gy} half={95} color={C.emerald} on={1} hi={1} />
        <Gate x={xR} y={gy} half={95} color={C.emerald} on={1} />
        <path d={`M ${a.x - 40} ${a.y - 40} Q 300 1460 ${xL} ${gy + 70}`} fill="none" stroke={C.yellow} strokeWidth={14} strokeDasharray="24 16" strokeLinecap="round" />
        <path d={`M ${xL} ${gy + 40} L ${xL - 26} ${gy + 88} L ${xL + 26} ${gy + 92} Z`} fill={C.yellow} />
        <Player p={d} team="blue" dir={125} r={52} />
        <Player p={a} team="yellow" dir={-125} r={52} />
        <Ball p={{ x: a.x - 52, y: a.y - 62 }} />
        <Tag p={{ x: d.x + 30, y: d.y + 100 }} text="寄った" on={1} color="#7FA8FF" size={44} />
        <Tag p={{ x: xL, y: gy - 72 }} text="空いた" on={1} color={C.emerald} size={44} />
      </svg>
      <div style={{ position: 'absolute', left: SAFE.left, top: 285 }}>
        <Chip bg={C.emerald} size={64}>少年サッカー</Chip>
      </div>
      <div style={{ position: 'absolute', left: SAFE.left - 8, top: 390 }}>
        <Txt size={132} stroke={24} strokeColor="#000">1対1突破</Txt>
        <Txt size={170} color={C.yellow} stroke={32} strokeColor="#000" style={{ lineHeight: 1.08, marginTop: 14 }}>相手の逆を</Txt>
        <Txt size={170} color={C.yellow} stroke={32} strokeColor="#000" style={{ lineHeight: 1.08 }}>取る</Txt>
      </div>
    </AbsoluteFill>
  );
};
