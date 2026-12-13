import {Composition, Still} from 'remotion';
import {Main, TOTAL_FRAMES} from './Main';
import {Thumbnail} from './Thumbnail';
import {Furusato, FURUSATO_FRAMES, FurusatoThumb} from './Furusato';
import {FPS, H, W} from './theme';

export const RemotionRoot = () => (
  <>
    {/* 1本目: サブスク */}
    <Composition id="Main" component={Main} durationInFrames={TOTAL_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="Thumbnail" component={Thumbnail} width={W} height={H} />
    {/* 2本目: ふるさと納税 */}
    <Composition id="Furusato" component={Furusato} durationInFrames={FURUSATO_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="FurusatoThumb" component={FurusatoThumb} width={W} height={H} />
  </>
);
