import {Composition, Still} from 'remotion';
import {Decline, DECLINE_FRAMES, DeclineThumb} from './Decline';
import {FPS, H, W} from './theme';

export const RemotionRoot = () => (
  <>
    {/* 1本目: 「空いてる？」に即答しない返し */}
    <Composition id="Decline" component={Decline} durationInFrames={DECLINE_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="DeclineThumb" component={DeclineThumb} width={W} height={H} />
  </>
);
