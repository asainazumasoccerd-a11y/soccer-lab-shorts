import {Composition, Still} from 'remotion';
import {Boundary, BOUNDARY_FRAMES, BoundaryThumb} from './Boundary';
import {SmallTalk, SMALLTALK_FRAMES, SmallTalkThumb} from './SmallTalk';
import {Decline, DECLINE_FRAMES, DeclineThumb} from './Decline';
import {FPS, H, W} from './theme';

export const RemotionRoot = () => (
  <>
    {/* 1本目: 「空いてる？」に即答しない返し */}
    <Composition id="Decline" component={Decline} durationInFrames={DECLINE_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="DeclineThumb" component={DeclineThumb} width={W} height={H} />
    {/* 2本目: 同じ仕事を振られた時の返し */}
    <Composition id="Boundary" component={Boundary} durationInFrames={BOUNDARY_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="BoundaryThumb" component={BoundaryThumb} width={W} height={H} />
    {/* 3本目: 雑談が止まる質問 */}
    <Composition id="SmallTalk" component={SmallTalk} durationInFrames={SMALLTALK_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="SmallTalkThumb" component={SmallTalkThumb} width={W} height={H} />
  </>
);
