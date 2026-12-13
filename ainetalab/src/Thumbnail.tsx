import React from 'react';
import {AbsoluteFill} from 'remotion';
import {useFonts} from './fonts';
import {Background, Chip, Fill, StatementCard, Stroked} from './parts';
import {C, FONT} from './theme';

// サムネイル: 動画フックと同じ明細図解をテンプレート描画（静止画）
export const Thumbnail: React.FC = () => {
  useFonts('AIでサブスク全洗い出し月4,000円超浮いたご利用明細毎月¥');
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background t={0} />
      <div style={{position: 'absolute', inset: 0, transform: 'rotate(-5deg) scale(1.06)', transformOrigin: '50% 55%'}}>
        <StatementCard
          t={10}
          x={80}
          y={520}
          w={920}
          rows={9}
          opacity={0.6}
          strikes={[0, 2, 3, 5, 7].map((row) => ({row, at: 0}))}
        />
      </div>
      <Fill style={{background: 'radial-gradient(ellipse 75% 30% at 50% 56%, rgba(11,19,43,0.9), rgba(11,19,43,0) 100%)'}} />
      <div style={{position: 'absolute', top: 300, width: '100%', textAlign: 'center'}}>
        <Chip bg={C.emerald} size={64} style={{boxShadow: '0 12px 40px rgba(0,0,0,0.45)'}}>
          AIでサブスク全洗い出し
        </Chip>
      </div>
      <div style={{position: 'absolute', top: 760, width: '100%', textAlign: 'center'}}>
        <Stroked size={160} color={C.yellow} stroke="#000" sw={24} style={{display: 'inline-block'}}>
          月4,000円超
        </Stroked>
      </div>
      <div style={{position: 'absolute', top: 1010, width: '100%', textAlign: 'center'}}>
        <Stroked size={250} color={C.white} stroke="#000" sw={28} style={{display: 'inline-block', transform: 'rotate(-4deg)'}}>
          浮いた
        </Stroked>
      </div>
    </AbsoluteFill>
  );
};
