import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { Chip, Stamp, Txt } from './parts';
import { Adult, Ball, Bubble, Dot, Field, Pos, bubbleW } from './sideline';

// サムネイル：動画と同じ平面図（ボールを持った子・サイドライン外の親）で
// 「シュート！」（コーラル・×）と「ナイスチャレンジ！」（エメラルド・○）を対比する
export const ThumbnailParentVoice: React.FC = () => {
  ensureFont();
  const DY = 230; // 動画の盤面を下へずらし、上に文字を置く
  const parent: Pos = { x: 150, y: 1290 };
  const head: Pos = { x: 158, y: 1222 };
  const child: Pos = { x: 720, y: 1235 };
  const ng = { x: 90, y: 735, size: 84, text: 'シュート！' };
  const ok = { x: 90, y: 1000, size: 64, text: 'ナイスチャレンジ！' };
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <g transform={`translate(0 ${DY})`}>
          <Field />
          <Dot p={{ x: 640, y: 960 }} team="blue" />
          <Dot p={child} team="yellow" r={40} />
          <Ball p={{ x: child.x - 4, y: child.y - 58 }} r={18} />
          <Adult p={parent} label="親" scale={1.15} />
          <Bubble x={ng.x} y={ng.y} text={ng.text} size={ng.size} fill={C.coral} color={C.white} p={1} tail={{ x: ng.x + 40, y: ng.y + 175 }} />
          <Stamp ok={false} x={ng.x + bubbleW(ng.text, ng.size) + 80} y={ng.y + 66} r={62} p={1} />
          <Bubble x={ok.x} y={ok.y} text={ok.text} size={ok.size} fill={C.emerald} color={C.navy} p={1} tail={head} />
          <Stamp ok x={ok.x + bubbleW(ok.text, ok.size) + 82} y={ok.y + 52} r={52} p={1} />
        </g>
      </svg>
      <div style={{ position: 'absolute', left: SAFE.left, top: 285 }}>
        <Chip bg={C.emerald} size={64}>少年サッカー</Chip>
      </div>
      <div style={{ position: 'absolute', left: SAFE.left - 8, top: 382 }}>
        <Txt size={150} stroke={26} strokeColor="#000">親の声かけ</Txt>
        <Txt size={196} color={C.yellow} stroke={32} strokeColor="#000" style={{ lineHeight: 1.08, marginTop: 4 }}>NGとOK</Txt>
      </div>
    </AbsoluteFill>
  );
};
