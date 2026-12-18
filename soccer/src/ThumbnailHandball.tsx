import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, SAFE, ensureFont } from './theme';
import { Chip, Txt } from './parts';
import { BallF, Figure, WIDE, along, joints, silhouetteX, toWorld } from './figure';

// サムネイル：動画と同じ正面模式図（腕を広げた選手とボール）をテンプレート描画
export const ThumbnailHandball: React.FC = () => {
  ensureFont();
  const f = { x: 495, y: 1428, s: 0.8 };
  const j = joints(WIDE);
  const hit = toWorld(along(j.r.e, j.r.h, 0.55), f.x, f.y, f.s);
  const sil = silhouetteX(WIDE);
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <rect x={f.x + sil.min * f.s} y={f.y - 262 * f.s} width={(sil.max - sil.min) * f.s} height={112 * f.s} rx={16}
          fill={C.coral} fillOpacity={0.22} stroke={C.coral} strokeWidth={6} />
        <Figure pose={WIDE} x={f.x} y={f.y} s={f.s} armHi={{ l: C.coral, r: C.coral }} />
        <BallF x={hit.x + 4} y={hit.y - 46} r={38} />
      </svg>
      <div style={{ position: 'absolute', left: SAFE.left, top: 285 }}>
        <Chip bg={C.emerald} size={64}>少年サッカー</Chip>
      </div>
      <div style={{ position: 'absolute', left: SAFE.left - 8, top: 372 }}>
        <Txt size={140} stroke={24} strokeColor="#000">ハンド</Txt>
        <Txt size={182} color={C.yellow} stroke={30} strokeColor="#000" style={{ lineHeight: 1.04, marginTop: 6 }}>当たった</Txt>
        <Txt size={182} color={C.yellow} stroke={30} strokeColor="#000" style={{ lineHeight: 1.04 }}>だけじゃ</Txt>
        <Txt size={124} stroke={22} strokeColor="#000" style={{ marginTop: 8 }}>反則じゃない</Txt>
      </div>
    </AbsoluteFill>
  );
};
