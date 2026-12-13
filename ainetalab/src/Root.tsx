import {Composition, Still} from 'remotion';
import {Main, TOTAL_FRAMES} from './Main';
import {Thumbnail} from './Thumbnail';
import {FPS, H, W} from './theme';

export const RemotionRoot = () => (
  <>
    <Composition id="Main" component={Main} durationInFrames={TOTAL_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="Thumbnail" component={Thumbnail} width={W} height={H} />
  </>
);
